# Genjutsu Sentinel (Module E) — Windows Host & Logon Telemetry

## Scope & Safety Contract

`backend/sentinel/` provides strictly read-only host observability bound to Windows Security logs and OS process/network inspection. It never modifies firewall rules, kills processes, removes persistence entries, or fabricates events when telemetry is restricted.

## Real Data Sources

1. **Windows Security Event Log (`backend/sentinel/logons.py`):**
   - Queries `wevtutil qe Security /f:xml /rd:true` for Event IDs `4624` (Logon), `4625` (Failed Logon), `4778` (Session Reconnect), `4779` (Session Disconnect), and `1102` (Audit Log Cleared).
   - Maps `LogonType` (`2` Interactive, `3` Network, `7` Unlock, `10` RemoteInteractive/RDP, `11`/`12` Cached), SID, source IP/port, workstation, and `SubStatus`.
   - Probes optional Sysmon availability via `wevtutil gl Microsoft-Windows-Sysmon/Operational`.
   - When Windows raises access denial (`returncode != 0`), returns `available: false`, `events: []`, and explicit `degraded_reason`.

2. **Process & Network Socket Inventory (`backend/sentinel/endpoint.py`):**
   - `inspect_processes` uses `psutil.process_iter` to build PID/PPID parent visibility, RSS footprint, and informational tagging for remote-support binaries (e.g., `anydesk`, `teamviewer`, `mstsc`, `rustdesk`). Presence alone is never flagged as malware.
   - `inspect_network_connections` inspects active IPv4/IPv6 sockets via `psutil.net_connections(kind="inet")`, tagging external established links and admin ports (`22`, `445`, `3389`, `5900`, `5985`, `5986`).
   - `inspect_persistence_items` reads HKCU/HKLM `Run` / `RunOnce` keys (`winreg`) and Start Menu `Startup` folders cleanly.
