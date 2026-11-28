"""Read-only active Windows session identity lookup (no credential collection)."""

from __future__ import annotations

import csv
import ctypes
import getpass
import io
import os
import socket
import subprocess
import sys
from dataclasses import asdict, dataclass
from typing import Any


@dataclass(frozen=True)
class WindowsIdentity:
    user_sid: str
    account_name: str
    username: str
    domain: str
    hostname: str
    is_local_admin: bool
    platform: str

    def as_dict(self) -> dict[str, Any]:
        return asdict(self)


def _check_local_admin() -> bool:
    if sys.platform != "win32":
        return bool(hasattr(os, "geteuid") and os.geteuid() == 0)
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:  # noqa: BLE001
        return False


def get_active_windows_identity() -> WindowsIdentity:
    """Resolve the active local Windows username, domain, hostname, and SID."""
    hostname = socket.gethostname() or "UNKNOWN-HOST"
    username = getpass.getuser() or os.environ.get("USERNAME", "unknown")
    domain = os.environ.get("USERDOMAIN", hostname)
    account_name = f"{domain}\\{username}" if domain else username
    user_sid = f"LOCAL-{domain}-{username}".upper()

    if sys.platform == "win32":
        try:
            proc = subprocess.run(
                ["whoami", "/user", "/fo", "csv", "/nh"],
                capture_output=True,
                text=True,
                timeout=3,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                rows = list(csv.reader(io.StringIO(proc.stdout.strip())))
                if rows and len(rows[0]) >= 2:
                    parsed_account = rows[0][0].strip()
                    parsed_sid = rows[0][1].strip()
                    if parsed_account:
                        account_name = parsed_account
                        if "\\" in parsed_account:
                            domain, username = parsed_account.split("\\", 1)
                    if parsed_sid:
                        user_sid = parsed_sid
        except Exception:  # noqa: BLE001
            pass

    return WindowsIdentity(
        user_sid=user_sid,
        account_name=account_name,
        username=username,
        domain=domain,
        hostname=hostname,
        is_local_admin=_check_local_admin(),
        platform=sys.platform,
    )
