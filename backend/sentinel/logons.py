"""Windows Security Event Log (`wevtutil qe Security`) XML parser & collector."""

from __future__ import annotations

import subprocess
import sys
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Any

LOGON_TYPES: dict[str, str] = {
    "0": "System",
    "2": "Interactive (Console)",
    "3": "Network (SMB / Auth)",
    "4": "Batch",
    "5": "Service",
    "7": "Unlock",
    "8": "NetworkCleartext",
    "9": "NewCredentials",
    "10": "RemoteInteractive (RDP)",
    "11": "CachedInteractive",
    "12": "CachedRemoteInteractive",
    "13": "CachedUnlock",
}

_SECURITY_QUERY = (
    "*[System[(EventID=4624 or EventID=4625 or EventID=4778 or EventID=4779 or EventID=1102)]]"
)


def _strip_ns(tag: str) -> str:
    return tag.split("}", 1)[-1] if "}" in tag else tag


def _parse_iso_ts(raw: str) -> float | None:
    if not raw:
        return None
    try:
        cleaned = raw.replace("Z", "+00:00")
        if "." in cleaned:
            head, tail = cleaned.split(".", 1)
            tz_idx = max(tail.find("+"), tail.find("-"))
            if tz_idx != -1:
                frac = tail[:tz_idx][:6]
                tz = tail[tz_idx:]
                cleaned = f"{head}.{frac}{tz}"
            else:
                cleaned = f"{head}.{tail[:6]}"
        return datetime.fromisoformat(cleaned).timestamp()
    except Exception:  # noqa: BLE001
        return None


def parse_security_events_xml(xml_text: str) -> list[dict[str, Any]]:
    """Parse raw `wevtutil qe Security /f:xml` output into structured logon records."""
    text = (xml_text or "").strip()
    if not text:
        return []
    wrapped = f"<Events>{text}</Events>"
    root = ET.fromstring(wrapped)
    events: list[dict[str, Any]] = []

    for ev in root:
        if _strip_ns(ev.tag) != "Event":
            continue
        sys_el = None
        data_el = None
        for child in ev:
            name = _strip_ns(child.tag)
            if name == "System":
                sys_el = child
            elif name == "EventData":
                data_el = child
        if sys_el is None:
            continue

        event_id = 0
        record_id = ""
        computer = ""
        time_created = ""
        for item in sys_el:
            iname = _strip_ns(item.tag)
            if iname == "EventID" and item.text:
                try:
                    event_id = int(item.text.strip())
                except ValueError:
                    event_id = 0
            elif iname == "EventRecordID" and item.text:
                record_id = item.text.strip()
            elif iname == "Computer" and item.text:
                computer = item.text.strip()
            elif iname == "TimeCreated":
                time_created = item.attrib.get("SystemTime", "")

        fields: dict[str, str] = {}
        if data_el is not None:
            for d in data_el:
                if _strip_ns(d.tag) == "Data":
                    key = d.attrib.get("Name")
                    if key:
                        fields[key] = (d.text or "").strip()

        logon_type_code = fields.get("LogonType", "")
        logon_type_label = LOGON_TYPES.get(logon_type_code, logon_type_code or "Session")
        account = fields.get("TargetUserName") or fields.get("SubjectUserName") or "Unknown"
        domain = fields.get("TargetDomainName") or fields.get("SubjectDomainName") or ""
        full_account = f"{domain}\\{account}" if domain and domain != "-" else account
        source_ip = fields.get("IpAddress") or fields.get("ClientAddress") or "-"
        if source_ip in {"-", "", "::1", "127.0.0.1"}:
            ip_remote = False
        else:
            ip_remote = True

        anomaly_flags: list[str] = []
        severity = "info"
        outcome = "success"
        if event_id == 4625:
            outcome = "failed"
            severity = "warning"
            anomaly_flags.append("failed_logon")
        elif event_id == 1102:
            outcome = "audit_cleared"
            severity = "high"
            anomaly_flags.append("security_log_cleared")
        elif event_id == 4778:
            outcome = "reconnected"
            anomaly_flags.append("session_reconnected")
        elif event_id == 4779:
            outcome = "disconnected"

        is_remote = (
            logon_type_code in {"3", "8", "10", "12"}
            or event_id in {4778, 4779}
            or ip_remote
        )
        if logon_type_code in {"10", "12"} or event_id == 4778:
            anomaly_flags.append("remote_desktop_session")
            severity = "advisory" if severity == "info" else severity
        if ip_remote:
            anomaly_flags.append("external_or_network_ip")

        ts = _parse_iso_ts(time_created)
        hour_utc = (
            datetime.fromtimestamp(ts, tz=timezone.utc).hour
            if ts is not None
            else None
        )

        events.append(
            {
                "event_id": event_id,
                "record_id": record_id,
                "timestamp_utc": time_created,
                "timestamp": ts,
                "computer": computer,
                "account": full_account,
                "target_sid": fields.get("TargetUserSid") or fields.get("SubjectUserSid") or "",
                "logon_type": logon_type_code,
                "logon_type_label": logon_type_label,
                "outcome": outcome,
                "source_ip": source_ip,
                "workstation": fields.get("WorkstationName") or "-",
                "session_name": fields.get("SessionName") or "-",
                "process_name": fields.get("LogonProcessName") or fields.get("ProcessName") or "-",
                "sub_status": fields.get("SubStatus") or fields.get("Status") or "",
                "is_remote": is_remote,
                "anomaly_flags": anomaly_flags,
                "severity": severity,
                "hour_utc": hour_utc,
            }
        )

    return events


def _check_sysmon_available() -> bool:
    if sys.platform != "win32":
        return False
    try:
        proc = subprocess.run(
            ["wevtutil", "gl", "Microsoft-Windows-Sysmon/Operational"],
            capture_output=True,
            text=True,
            timeout=3,
            check=False,
        )
        return proc.returncode == 0
    except Exception:  # noqa: BLE001
        return False


def query_security_logons(
    *,
    max_events: int = 80,
    xml_override: str | None = None,
) -> dict[str, Any]:
    """Collect real Windows Security log events, degrading honestly if privileges lack."""
    sysmon_available = _check_sysmon_available()
    if xml_override is not None:
        events = parse_security_events_xml(xml_override)[:max_events]
        return _summarize_logon_events(events, available=True, sysmon_available=sysmon_available)

    if sys.platform != "win32":
        return {
            "available": False,
            "degraded_reason": "Windows Security Event Log is only available on Windows hosts.",
            "sysmon_available": False,
            "events": [],
            "summary": {"total": 0, "success_count": 0, "failed_count": 0, "remote_count": 0, "audit_cleared_count": 0},
        }

    try:
        proc = subprocess.run(
            [
                "wevtutil",
                "qe",
                "Security",
                "/f:xml",
                "/rd:true",
                f"/c:{max(1, min(max_events, 200))}",
                f"/q:{_SECURITY_QUERY}",
            ],
            capture_output=True,
            text=True,
            timeout=6,
            check=False,
        )
    except Exception as exc:  # noqa: BLE001
        return {
            "available": False,
            "degraded_reason": f"Failed to invoke Windows Event Log query: {exc}",
            "sysmon_available": sysmon_available,
            "events": [],
            "summary": {"total": 0, "success_count": 0, "failed_count": 0, "remote_count": 0, "audit_cleared_count": 0},
        }

    if proc.returncode != 0:
        err = (proc.stderr or proc.stdout or "Access denied").strip()
        return {
            "available": False,
            "degraded_reason": f"Security Event Log unavailable ({err}). Run elevated or check Event Log Readers group.",
            "sysmon_available": sysmon_available,
            "events": [],
            "summary": {"total": 0, "success_count": 0, "failed_count": 0, "remote_count": 0, "audit_cleared_count": 0},
        }

    try:
        events = parse_security_events_xml(proc.stdout)
    except ET.ParseError as exc:
        return {
            "available": False,
            "degraded_reason": f"Security Event Log XML parse error: {exc}",
            "sysmon_available": sysmon_available,
            "events": [],
            "summary": {"total": 0, "success_count": 0, "failed_count": 0, "remote_count": 0, "audit_cleared_count": 0},
        }

    return _summarize_logon_events(events, available=True, sysmon_available=sysmon_available)


def _summarize_logon_events(
    events: list[dict[str, Any]],
    *,
    available: bool,
    sysmon_available: bool,
) -> dict[str, Any]:
    failed_count = sum(1 for e in events if e["event_id"] == 4625)
    success_count = sum(1 for e in events if e["event_id"] == 4624)
    remote_count = sum(1 for e in events if e["is_remote"])
    cleared_count = sum(1 for e in events if e["event_id"] == 1102)
    rdp_count = sum(
        1 for e in events if e["logon_type"] in {"10", "12"} or e["event_id"] == 4778
    )

    burst_warning = failed_count >= 5
    return {
        "available": available,
        "degraded_reason": None if sysmon_available else "Optional Sysmon channel not installed (Security Log active).",
        "sysmon_available": sysmon_available,
        "events": events,
        "summary": {
            "total": len(events),
            "success_count": success_count,
            "failed_count": failed_count,
            "remote_count": remote_count,
            "rdp_or_reconnect_count": rdp_count,
            "audit_cleared_count": cleared_count,
            "failed_burst_detected": burst_warning,
        },
    }
