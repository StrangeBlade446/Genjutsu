"""Unit and API tests for Module F (Genjutsu Shield) 3-domain correlation."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from backend.app import create_app
from backend.config import load_settings
from backend.core import CoreEvent, EventBus, SourceScope
from backend.shield import ShieldCorrelator
from backend.vault import VaultStore


def _make_settings(tmp_path: Path):
    settings = load_settings()
    settings.privacy.temp_dir = str(tmp_path / "temp")
    settings.vault.directory = str(tmp_path / "vault")
    return settings


def test_shield_3_domain_correlation_and_scope_respect(tmp_path: Path) -> None:
    vault = VaultStore(tmp_path / "vault")
    try:
        bus = EventBus()
        shield = ShieldCorrelator(vault=vault, bus=bus, cooldown_seconds=0.0)

        # Analysis-only synthetic media -> informational notice only
        inc_info = shield.ingest_event(
            CoreEvent(
                topic="vision.frame_evaluated",
                module="vision",
                source_id="win:yt",
                source_scope=SourceScope.ANALYSIS_ONLY.value,
                payload={"label": "concerning_evidence", "score": 0.85},
            )
        )
        assert len(inc_info) == 1
        assert inc_info[0]["severity"] == "informational"

        # Protected communication: both Echo & Vision synthetic cues -> critical dual-media alert
        shield.ingest_event(
            CoreEvent(
                topic="echo.audio_evaluated",
                module="echo",
                source_id="win:call",
                source_scope=SourceScope.PROTECTED_COMMUNICATION.value,
                payload={"label": "concerning_evidence", "score": 0.82},
            )
        )
        inc_crit = shield.ingest_event(
            CoreEvent(
                topic="vision.frame_evaluated",
                module="vision",
                source_id="win:call",
                source_scope=SourceScope.PROTECTED_COMMUNICATION.value,
                payload={"label": "concerning_evidence", "score": 0.84},
            )
        )
        assert any(i["severity"] == "critical" for i in inc_crit)

        # Sentinel remote RDP session + Cadence anomalous deviation -> high correlated warning
        shield.ingest_event(
            CoreEvent(
                topic="sentinel.summary_refreshed",
                module="sentinel",
                payload={"failed_count": 6, "rdp_or_reconnect_count": 2, "audit_cleared_count": 0, "remote_tools_count": 0},
            )
        )
        inc_sec = shield.ingest_event(
            CoreEvent(
                topic="cadence.verified",
                module="cadence",
                payload={"status": "anomalous_deviation", "consistency_score": 0.28, "confidence": "high"},
            )
        )
        assert any("Windows logon/remote anomaly" in i["title"] for i in inc_sec)

        domains = shield.domains_snapshot()["domains"]
        assert set(domains.keys()) == {
            "mediaManipulationRisk",
            "behavioralConsistency",
            "deviceRisk",
        }
    finally:
        vault.close()


def test_shield_api_triage_and_mute_workflow(tmp_path: Path) -> None:
    app = create_app(_make_settings(tmp_path))
    with TestClient(app) as client:
        # Sense routes should be completely removed
        assert client.get("/api/sense/rules").status_code in {404, 405}

        app.state.hub.bus.publish(
            CoreEvent(
                topic="echo.audio_evaluated",
                module="echo",
                source_id="win:zoom",
                source_scope="protected_communication",
                payload={"label": "concerning_evidence", "score": 0.86},
            )
        )
        incidents = client.get("/api/shield/incidents").json()["incidents"]
        assert len(incidents) >= 1
        inc_id = incidents[0]["id"]

        fb = client.post(
            f"/api/shield/incidents/{inc_id}/feedback",
            json={"status": "false_positive", "feedback": "Calibration test audio"},
        )
        assert fb.status_code == 200
        assert fb.json()["incident"]["status"] == "false_positive"

        mute = client.post("/api/shield/mute", json={"source_id": "win:zoom", "muted": True})
        assert mute.status_code == 200
        assert "win:zoom" in mute.json()["muted_sources"]
