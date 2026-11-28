"""Unit tests for Module G (Genjutsu Vault) DPAPI crypto and SQLite store."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

from backend.config import load_settings
from backend.vault import VaultCrypto, VaultIntegrityError, VaultStore


def test_vault_crypto_encrypt_decrypt_roundtrip_and_tamper_detection(tmp_path: Path) -> None:
    crypto = VaultCrypto(tmp_path / "vault")
    if sys.platform == "win32":
        assert crypto.dpapi_active is True
        assert crypto.protection_mode == "windows_dpapi"
        assert (tmp_path / "vault" / "vault.key.dpapi").exists()

    payload = {"user_sid": "S-1-5-21-test", "dwell_mean_ms": 94.5}
    token = crypto.encrypt_json(payload, aad="cadence:S-1-5-21-test")
    assert token.startswith("GV1:")
    assert "dwell_mean_ms" not in token
    assert crypto.decrypt_json(token, aad="cadence:S-1-5-21-test") == payload

    # Wrong AAD must fail integrity verification
    with pytest.raises(VaultIntegrityError):
        crypto.decrypt_json(token, aad="cadence:other-user")

    # Tampered ciphertext byte must fail authentication
    corrupt = token[:-2] + ("A" if token[-2] != "A" else "B") + token[-1]
    with pytest.raises(VaultIntegrityError):
        crypto.decrypt_json(corrupt, aad="cadence:S-1-5-21-test")

    # Reloading from the DPAPI keyfile on disk recovers the exact master key
    reloaded = VaultCrypto(tmp_path / "vault")
    assert reloaded.decrypt_json(token, aad="cadence:S-1-5-21-test") == payload


def test_vault_store_policies_cadence_evidence_and_purge(tmp_path: Path) -> None:
    store = VaultStore(tmp_path / "vault_store")
    try:
        profile = store.upsert_profile(
            "S-1-5-21-1001",
            r"HOST\operator",
            "GENJUTSU-HOST",
        )
        # Monitoring must be OFF by default on first setup
        assert profile["monitoring_enabled"] is False
        assert store.set_monitoring_enabled("S-1-5-21-1001", True) is True
        assert store.get_profile("S-1-5-21-1001")["monitoring_enabled"] is True

        # Source policies
        store.upsert_source_policy(
            source_id="win:1234",
            source_type="window",
            label="Zoom Meeting",
            scope="protected_communication",
            process_name="Zoom.exe",
            mic_capture_allowed=True,
        )
        assert store.get_source_policy("win:1234")["scope"] == "protected_communication"

        # Cadence enrollment requires consent and stores encrypted vector
        with pytest.raises(ValueError):
            store.save_cadence_enrollment(
                user_sid="S-1-5-21-1001",
                consented=False,
                sample_count=10,
                keyboard_events_count=80,
                mouse_events_count=20,
                profile_payload={"dwell_mean": 92.0},
            )
        saved = store.save_cadence_enrollment(
            user_sid="S-1-5-21-1001",
            consented=True,
            sample_count=5,
            keyboard_events_count=140,
            mouse_events_count=60,
            profile_payload={"dwell_mean": 92.0, "left_shift_ratio": 0.85},
        )
        assert saved["consented"] is True
        assert saved["profile"]["left_shift_ratio"] == pytest.approx(0.85)

        # Analysis record + explicit user-approved flagged evidence
        rec = store.save_analysis_record(
            module="echo",
            source_id="win:1234",
            source_scope="protected_communication",
            summary={"label": "inconclusive", "risk_score": 0.48},
            media_sha256="abc123",
        )
        assert rec["flagged_saved"] is False
        assert store.get_flagged_evidence(rec["id"]) is None
        assert store.approve_flagged_evidence(
            rec["id"], {"window_start_sec": 4.0, "detector": "wav2vec2_deepfake_v2"}
        )
        assert store.get_flagged_evidence(rec["id"])["detector"] == "wav2vec2_deepfake_v2"

        # Incident + Markdown/JSON report export
        store.upsert_incident(
            severity="advisory",
            title="Synthetic voice signal during call",
            domains={"media": 0.72, "interaction": 0.65},
            evidence=[{"module": "echo", "detail": "synthetic frame cluster"}],
            explanation="Verify caller over secondary channel.",
            recommended_actions=["Call back on saved number"],
            source_id="win:1234",
        )
        report = json.loads(store.export_report(fmt="json"))
        assert len(report["incidents"]) == 1
        md = store.export_report(fmt="markdown")
        assert "Synthetic voice signal during call" in md

        # Purge wipes incidents/records/enrollments and preserves policies unless requested
        purged = store.purge_all(include_enrollments=True, include_policies=False)
        assert purged["analysis_records"] == 1
        assert purged["cadence_enrollments"] == 1
        assert len(store.list_source_policies()) == 1
        assert store.load_cadence_enrollment("S-1-5-21-1001") is None
    finally:
        store.close()


def test_settings_expose_vault_path_and_temp_retention_cap() -> None:
    settings = load_settings()
    assert settings.privacy.max_retention_seconds <= 900
    assert settings.vault_path().name == "vault_data"
