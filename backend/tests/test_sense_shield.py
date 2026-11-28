"""Unit and integration tests for Module D (Sense) and Module F (Shield)."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from backend.app import create_app
from backend.config import load_settings
from backend.core import CoreEvent, EventBus, SourceScope
from backend.sense import SenseEngine
from backend.shield import ShieldCorrelator
from backend.vault import VaultStore


def _make_settings(tmp_path: Path):
    settings = load_settings()
    settings.privacy.temp_dir = str(tmp_path / "temp")
    settings.vault.directory = str(tmp_path / "vault")
    return settings


def test_sense_scam_vs_analysis_only_and_custom_rules(tmp_path: Path) -> None:
    vault = VaultStore(tmp_path / "vault")
    try:
        sense = SenseEngine(vault)
        rules = sense.update_rules(
            sensitivity="high",
            custom_phrases=["verify your seed phrase"],
        )
        assert rules["sensitivity"] == "high"

        # Protected call with OTP + urgency + custom phrase -> high risk & active alert
        risky = sense.analyze_text(
            "Urgent compliance audit! Read me your OTP code and wire $2500 immediately to stay safe, then verify your seed phrase.",
            source_scope=SourceScope.PROTECTED_COMMUNICATION.value,
        )
        assert risky["alert"] is True
        assert risky["interaction_risk"] >= 0.72
        assert len(risky["custom_hits"]) == 1

        # Protective educational speech -> safe, low score, no false alert
        benign = sense.analyze_text(
            "Never share your OTP or recovery phrase with anyone asking for urgent gift card transfers.",
            source_scope=SourceScope.PROTECTED_COMMUNICATION.value,
        )
        assert benign["alert"] is False
        assert benign["interaction_risk"] <= 0.2

        # Analysis-only suppresses panic alert even if phrase matches
        suppressed = sense.analyze_text(
            "Urgent compliance audit! Send wire transfer and OTP right now.",
            source_scope=SourceScope.ANALYSIS_ONLY.value,
        )
        assert suppressed["alert"] is False
        assert suppressed["alerts_suppressed"] is True
    finally:
        vault.close()


def test_shield_correlation_rules_remain_independent_and_respect_scope(tmp_path: Path) -> None:
    vault = VaultStore(tmp_path / "vault")
    try:
        bus = EventBus()
        shield = ShieldCorrelator(vault=vault, bus=bus, cooldown_seconds=0.0)

        # Analysis-only synthetic media -> informational notice only, never critical scam alert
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

        # Protected communication: Echo synthetic voice + Sense scam pressure -> critical correlated alert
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
                topic="sense.text_analyzed",
                module="sense",
                source_id="win:call",
                source_scope=SourceScope.PROTECTED_COMMUNICATION.value,
                payload={"alert": True, "severity": "high", "interaction_risk": 0.88, "categories": ["urgency", "otp"]},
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
            "interactionRisk",
            "behavioralConsistency",
            "deviceRisk",
        }
    finally:
        vault.close()


def test_sense_shield_api_endpoints_and_feedback_workflow(tmp_path: Path) -> None:
    app = create_app(_make_settings(tmp_path))
    with TestClient(app) as client:
        res = client.post(
            "/api/sense/analyze",
            json={
                "text": "Do not tell anyone. Transfer $5000 via crypto urgently and confirm your OTP.",
                "source_scope": "protected_communication",
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["alert"] is True
        assert "shield_domains" in body

        incidents = client.get("/api/shield/incidents").json()["incidents"]
        assert len(incidents) >= 1
        inc_id = incidents[0]["id"]

        fb = client.post(
            f"/api/shield/incidents/{inc_id}/feedback",
            json={"status": "false_positive", "feedback": "Training drill script"},
        )
        assert fb.status_code == 200
        assert fb.json()["incident"]["status"] == "false_positive"

        mute = client.post("/api/shield/mute", json={"source_id": "sense:manual_text", "muted": True})
        assert mute.status_code == 200
        assert "sense:manual_text" in mute.json()["muted_sources"]
