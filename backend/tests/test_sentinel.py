"""Unit & host integration tests for Module E (Genjutsu Sentinel)."""

from __future__ import annotations

import subprocess
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.app import create_app
from backend.config import load_settings
from backend.sentinel import (
    inspect_network_connections,
    inspect_persistence_items,
    inspect_processes,
    parse_security_events_xml,
    query_security_logons,
    sentinel_endpoint_summary,
)

_SAMPLE_SECURITY_XML = """
<Event xmlns='http://schemas.microsoft.com/win/2004/08/events/event'>
  <System>
    <EventID>4624</EventID>
    <TimeCreated SystemTime='2026-11-28T10:15:30.123456Z'/>
    <EventRecordID>1001</EventRecordID>
    <Computer>WIN-SEC-01</Computer>
  </System>
  <EventData>
    <Data Name='TargetUserSid'>S-1-5-21-1001</Data>
    <Data Name='TargetUserName'>operator</Data>
    <Data Name='TargetDomainName'>WORKGROUP</Data>
    <Data Name='LogonType'>10</Data>
    <Data Name='IpAddress'>203.0.113.45</Data>
    <Data Name='WorkstationName'>REMOTE-LAPTOP</Data>
    <Data Name='LogonProcessName'>User32</Data>
  </EventData>
</Event>
<Event xmlns='http://schemas.microsoft.com/win/2004/08/events/event'>
  <System>
    <EventID>4625</EventID>
    <TimeCreated SystemTime='2026-11-28T10:14:00.000Z'/>
    <EventRecordID>1000</EventRecordID>
    <Computer>WIN-SEC-01</Computer>
  </System>
  <EventData>
    <Data Name='TargetUserName'>operator</Data>
    <Data Name='TargetDomainName'>WORKGROUP</Data>
    <Data Name='LogonType'>2</Data>
    <Data Name='IpAddress'>-</Data>
    <Data Name='SubStatus'>0xc000006a</Data>
  </EventData>
</Event>
<Event xmlns='http://schemas.microsoft.com/win/2004/08/events/event'>
  <System>
    <EventID>4778</EventID>
    <TimeCreated SystemTime='2026-11-28T10:16:00.000Z'/>
    <EventRecordID>1002</EventRecordID>
    <Computer>WIN-SEC-01</Computer>
  </System>
  <EventData>
    <Data Name='AccountName'>operator</Data>
    <Data Name='SessionName'>RDP-Tcp#0</Data>
    <Data Name='ClientAddress'>203.0.113.45</Data>
  </EventData>
</Event>
<Event xmlns='http://schemas.microsoft.com/win/2004/08/events/event'>
  <System>
    <EventID>4779</EventID>
    <TimeCreated SystemTime='2026-11-28T10:17:00.000Z'/>
    <EventRecordID>1003</EventRecordID>
    <Computer>WIN-SEC-01</Computer>
  </System>
  <EventData>
    <Data Name='SessionName'>RDP-Tcp#0</Data>
  </EventData>
</Event>
<Event xmlns='http://schemas.microsoft.com/win/2004/08/events/event'>
  <System>
    <EventID>1102</EventID>
    <TimeCreated SystemTime='2026-11-28T10:18:00.000Z'/>
    <EventRecordID>1004</EventRecordID>
    <Computer>WIN-SEC-01</Computer>
  </System>
  <EventData>
    <Data Name='SubjectUserName'>admin</Data>
  </EventData>
</Event>
"""


def test_parse_security_events_xml_handles_logon_types_and_flags() -> None:
    events = parse_security_events_xml(_SAMPLE_SECURITY_XML)
    assert len(events) == 5

    rdp = events[0]
    assert rdp["event_id"] == 4624
    assert rdp["logon_type"] == "10"
    assert "RemoteInteractive" in rdp["logon_type_label"]
    assert rdp["is_remote"] is True
    assert "remote_desktop_session" in rdp["anomaly_flags"]
    assert "external_or_network_ip" in rdp["anomaly_flags"]

    failed = events[1]
    assert failed["event_id"] == 4625
    assert failed["outcome"] == "failed"
    assert failed["sub_status"] == "0xc000006a"
    assert "failed_logon" in failed["anomaly_flags"]

    reconn = events[2]
    assert reconn["event_id"] == 4778
    assert reconn["is_remote"] is True

    disconn = events[3]
    assert disconn["event_id"] == 4779

    cleared = events[4]
    assert cleared["event_id"] == 1102
    assert cleared["severity"] == "high"
    assert "security_log_cleared" in cleared["anomaly_flags"]


def test_query_security_logons_degrades_honestly_on_privilege_denial() -> None:
    denied = subprocess.CompletedProcess(
        args=["wevtutil"],
        returncode=5,
        stdout="",
        stderr="Failed to open event log. Access is denied.",
    )
    with patch("subprocess.run", return_value=denied):
        res = query_security_logons(max_events=20)
    assert res["available"] is False
    assert "Access is denied" in res["degraded_reason"]
    assert res["events"] == []


def test_real_windows_host_sentinel_telemetry() -> None:
    procs = inspect_processes(limit=25)
    assert procs["total_count"] > 5
    net = inspect_network_connections(limit=25)
    assert "summary" in net
    pers = inspect_persistence_items()
    assert "summary" in pers
    summary = sentinel_endpoint_summary()
    assert "logons" in summary
    assert "processes_summary" in summary


def test_sentinel_api_routes_work(tmp_path: Path) -> None:
    settings = load_settings()
    settings.privacy.temp_dir = str(tmp_path / "temp")
    settings.vault.directory = str(tmp_path / "vault")
    app = create_app(settings)
    with TestClient(app) as client:
        res = client.get("/api/sentinel/summary")
        assert res.status_code == 200
        body = res.json()
        assert "identity" in body
        assert "logons" in body
        assert "processes_summary" in body
        assert client.get("/api/sentinel/persistence").status_code == 200
