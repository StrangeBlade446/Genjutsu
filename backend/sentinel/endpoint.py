"""Read-only Windows process, socket, and persistence telemetry for Genjutsu Sentinel."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

import psutil

from backend.sentinel.logons import query_security_logons

_REMOTE_TOOL_NAMES = {
    "anydesk",
    "teamviewer",
    "rustdesk",
    "mstsc",
    "screenconnect",
    "ultravnc",
    "tightvnc",
    "tvnserver",
    "parsec",
    "splashtop",
    "quickassist",
    "remoting_host",
}

_SENSITIVE_PORTS = {
    22: "SSH",
    445: "SMB",
    3389: "RDP",
    5900: "VNC",
    5985: "WinRM HTTP",
    5986: "WinRM HTTPS",
}


def inspect_processes(*, limit: int = 120) -> dict[str, Any]:
    """Read-only process inventory with parent mapping and remote-tool indicators."""
    raw: list[dict[str, Any]] = []
    name_by_pid: dict[int, str] = {}
    remote_tools: list[dict[str, Any]] = []

    for proc in psutil.process_iter(
        ["pid", "ppid", "name", "username", "exe", "memory_info", "create_time"]
    ):
        try:
            info = proc.info
            pid = int(info["pid"])
            name = info.get("name") or f"pid:{pid}"
            name_by_pid[pid] = name
            mem = info.get("memory_info")
            rss_mb = round(mem.rss / 1024 / 1024, 1) if mem else 0.0
            lower = name.lower()
            matched_tool = next((t for t in _REMOTE_TOOL_NAMES if t in lower), None)
            entry = {
                "pid": pid,
                "ppid": info.get("ppid"),
                "name": name,
                "username": info.get("username"),
                "exe": info.get("exe"),
                "rss_mb": rss_mb,
                "create_time": info.get("create_time"),
                "category": "remote_access_tool" if matched_tool else "process",
                "remote_tool_tag": matched_tool,
            }
            if matched_tool:
                remote_tools.append(entry)
            raw.append(entry)
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue

    for entry in raw:
        ppid = entry.get("ppid")
        entry["parent_name"] = name_by_pid.get(int(ppid), "-") if ppid is not None else "-"

    raw.sort(key=lambda x: x["rss_mb"], reverse=True)
    return {
        "total_count": len(raw),
        "remote_tools_count": len(remote_tools),
        "remote_tools": remote_tools,
        "processes": raw[: max(1, min(limit, 300))],
        "note": "Read-only process visibility. Presence of remote tools or unsigned paths alone does not imply compromise.",
    }


def inspect_network_connections(*, limit: int = 120) -> dict[str, Any]:
    """Read-only active/listening IPv4/IPv6 connections via psutil."""
    pid_names: dict[int, str] = {}
    for proc in psutil.process_iter(["pid", "name"]):
        try:
            pid_names[int(proc.info["pid"])] = proc.info.get("name") or ""
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue

    degraded_reason: str | None = None
    try:
        conns = psutil.net_connections(kind="inet")
    except psutil.AccessDenied as exc:
        return {
            "available": False,
            "degraded_reason": f"Network socket table restricted: {exc}",
            "connections": [],
            "summary": {"total": 0, "listening": 0, "external_established": 0, "remote_admin_ports": 0},
        }
    except Exception as exc:  # noqa: BLE001
        degraded_reason = str(exc)
        conns = []

    items: list[dict[str, Any]] = []
    listening = 0
    external_est = 0
    remote_admin_ports = 0

    for c in conns:
        laddr = f"{c.laddr.ip}:{c.laddr.port}" if c.laddr else "-"
        raddr = f"{c.raddr.ip}:{c.raddr.port}" if c.raddr else "-"
        r_ip = c.raddr.ip if c.raddr else ""
        l_port = c.laddr.port if c.laddr else 0
        r_port = c.raddr.port if c.raddr else 0
        is_external = bool(r_ip and r_ip not in {"127.0.0.1", "::1", "0.0.0.0", "::"})
        port_tag = _SENSITIVE_PORTS.get(l_port) or _SENSITIVE_PORTS.get(r_port)
        if c.status == "LISTEN":
            listening += 1
        elif c.status == "ESTABLISHED" and is_external:
            external_est += 1
        if port_tag:
            remote_admin_ports += 1
        items.append(
            {
                "pid": c.pid,
                "process_name": pid_names.get(int(c.pid), "-") if c.pid else "-",
                "status": c.status,
                "local_addr": laddr,
                "remote_addr": raddr,
                "is_external": is_external,
                "service_tag": port_tag,
            }
        )

    items.sort(
        key=lambda x: (
            0 if x["service_tag"] else (1 if x["is_external"] else 2),
            x["process_name"],
        )
    )
    return {
        "available": True,
        "degraded_reason": degraded_reason,
        "connections": items[: max(1, min(limit, 300))],
        "summary": {
            "total": len(items),
            "listening": listening,
            "external_established": external_est,
            "remote_admin_ports": remote_admin_ports,
        },
    }


def inspect_persistence_items() -> dict[str, Any]:
    """Read-only Windows Run keys and Startup folder inventory."""
    run_entries: list[dict[str, str]] = []
    startup_files: list[dict[str, str]] = []
    errors: list[str] = []

    if sys.platform == "win32":
        import winreg

        targets = [
            ("HKCU", winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Run"),
            ("HKCU", winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\RunOnce"),
            ("HKLM", winreg.HKEY_LOCAL_MACHINE, r"Software\Microsoft\Windows\CurrentVersion\Run"),
            ("HKLM", winreg.HKEY_LOCAL_MACHINE, r"Software\Microsoft\Windows\CurrentVersion\RunOnce"),
        ]
        for hive_label, hive, subkey in targets:
            try:
                with winreg.OpenKey(hive, subkey, 0, winreg.KEY_READ) as key:
                    idx = 0
                    while True:
                        try:
                            val_name, val_data, _ = winreg.EnumValue(key, idx)
                            run_entries.append(
                                {
                                    "hive": hive_label,
                                    "key": subkey,
                                    "name": str(val_name),
                                    "command": str(val_data),
                                }
                            )
                            idx += 1
                        except OSError:
                            break
            except FileNotFoundError:
                continue
            except PermissionError:
                errors.append(f"Access denied reading {hive_label}\\{subkey}")
            except OSError as exc:
                errors.append(f"{hive_label}\\{subkey}: {exc}")

    startup_dirs = [
        Path.home() / "AppData/Roaming/Microsoft/Windows/Start Menu/Programs/Startup",
        Path("C:/ProgramData/Microsoft/Windows/Start Menu/Programs/StartUp"),
    ]
    for sdir in startup_dirs:
        try:
            if sdir.exists():
                for item in sdir.iterdir():
                    if item.name.lower() == "desktop.ini":
                        continue
                    startup_files.append({"directory": str(sdir), "name": item.name})
        except OSError as exc:
            errors.append(f"Startup folder {sdir}: {exc}")

    return {
        "run_entries": run_entries,
        "startup_files": startup_files,
        "errors": errors,
        "summary": {
            "run_entries_count": len(run_entries),
            "startup_files_count": len(startup_files),
        },
    }


def sentinel_endpoint_summary() -> dict[str, Any]:
    """Combined read-only Sentinel summary across logons, processes, network, and persistence."""
    logons = query_security_logons(max_events=40)
    procs = inspect_processes(limit=80)
    net = inspect_network_connections(limit=80)
    pers = inspect_persistence_items()
    return {
        "logons": logons,
        "processes_summary": {
            "total_count": procs["total_count"],
            "remote_tools_count": procs["remote_tools_count"],
            "remote_tools": procs["remote_tools"],
        },
        "network_summary": net["summary"] | {"available": net["available"]},
        "persistence_summary": pers["summary"],
        "policy_note": "Sentinel is strictly read-only and never auto-terminates processes or blocks connections.",
    }
