"""Biometric, cryptographic, and security validation tests for GENJUTSU Cadence 2.0 & Cadence Lock."""

from __future__ import annotations

import time

from fastapi.testclient import TestClient

from backend.app import create_app
from backend.cadence import (
    compute_renormalized_weights,
    evaluate_biometric_partitions,
    extract_stylometry_features,
)
from backend.config import load_settings


def _make_key_events(
    *,
    dwell: float = 95.0,
    flight: float = 135.0,
    shift_side: str = "shift_left",
    count: int = 36,
    jitter: float = 6.0,
) -> list[dict]:
    events = []
    ts = 1000.0
    for i in range(count):
        offset = ((i % 5) - 2) * jitter
        kc = shift_side if i % 10 == 0 else "alpha"
        d = max(15.0, dwell + offset)
        f = flight + offset
        events.append(
            {
                "key_class": kc,
                "dwell_ms": d,
                "flight_ms": f if i > 0 else None,
                "down_ts": ts,
                "is_shortcut": False,
            }
        )
        ts += d + max(20.0, f)
    return events


def _client(tmp_path) -> TestClient:
    settings = load_settings()
    settings.vault.directory = str(tmp_path / "vault")
    settings.privacy.temp_dir = str(tmp_path / "tmp")
    return TestClient(create_app(settings))


def test_weight_renormalization_and_stylometry_privacy():
    w_no_style = compute_renormalized_weights(
        {"temporal_dynamics", "correction_behavior", "modifier_preferences", "mouse_behavior"},
        stylometry_enabled=False,
    )
    assert "linguistic_stylometry" not in w_no_style
    assert abs(sum(w_no_style.values()) - 1.0) < 0.01

    w_with_style = compute_renormalized_weights(
        {"temporal_dynamics", "correction_behavior", "modifier_preferences", "mouse_behavior", "linguistic_stylometry"},
        stylometry_enabled=True,
    )
    assert "linguistic_stylometry" in w_with_style
    assert abs(sum(w_with_style.values()) - 1.0) < 0.01

    style = extract_stylometry_features("arre bro haan I will send u the colour file pls!!")
    assert style["hinglish_prefs"]["arey_arre"] == 0.0  # 'arre' is variant_b
    assert style["hinglish_prefs"]["haan_haa"] == 1.0  # 'haan' is variant_a
    assert style["english_prefs"]["color_colour"] == 0.0  # 'colour' is variant_b
    assert style["metrics"]["abbreviation_ratio"] > 0


def test_enrollment_calibration_anti_poisoning_and_rollback(tmp_path):
    client = _client(tmp_path)
    samples = [{"key_events": _make_key_events(), "mouse_events": []} for _ in range(3)]

    enr = client.post(
        "/api/cadence/enroll",
        json={
            "consented": True,
            "samples": samples,
            "stylometry_consented": True,
            "style_texts": ["haan bro okay I will check the colour"],
        },
    )
    assert enr.status_code == 200
    assert enr.json()["calibration_status"] == "PROVISIONAL"
    assert enr.json()["stylometry_enabled"] is True

    # Unauthorized calibration update must fail (anti-poisoning)
    bad_cal = client.post(
        "/api/cadence/calibrate",
        json={"authorized": False, "key_events": _make_key_events()},
    )
    assert bad_cal.status_code == 400

    # Authorized updates advance PROVISIONAL -> CALIBRATED at cross_session_count >= 3
    for _ in range(2):
        ok_cal = client.post(
            "/api/cadence/calibrate",
            json={"authorized": True, "key_events": _make_key_events()},
        )
        assert ok_cal.status_code == 200
    assert ok_cal.json()["profile"]["calibration_status"] == "CALIBRATED"
    assert ok_cal.json()["profile"]["model_version"] == 3

    # Rollback restores previous version
    rb = client.post("/api/cadence/rollback")
    assert rb.status_code == 200
    assert rb.json()["profile"]["model_version"] == 2

    # Separate deletion of linguistic profile
    del_style = client.delete("/api/cadence/stylometry")
    assert del_style.status_code == 200
    assert del_style.json()["profile"]["stylometry_enabled"] is False


def test_cadence_lock_security_anti_spoofing_and_recovery(tmp_path):
    client = _client(tmp_path)
    samples = [{"key_events": _make_key_events(), "mouse_events": []} for _ in range(3)]
    assert client.post("/api/cadence/enroll", json={"consented": True, "samples": samples}).status_code == 200

    # Cannot enable app lock before recovery setup
    no_rec = client.put("/api/cadence/lock/policy", json={"enabled": True})
    assert no_rec.status_code == 400

    rec = client.post("/api/cadence/lock/recovery/setup")
    assert rec.status_code == 200
    recovery_code = rec.json()["recovery_code"]

    assert client.put("/api/cadence/lock/policy", json={"enabled": True}).status_code == 200

    # Direct API requests while locked must be blocked with 401
    assert client.get("/api/cadence/folders").status_code == 401
    assert client.get("/api/cadence/apps").status_code == 401

    # Issue challenge & verify paste rejection + zero threshold leakage
    ch = client.post("/api/cadence/lock/challenge", json={"assurance_level": 1}).json()
    pasted = client.post(
        "/api/cadence/lock/unlock",
        json={
            "challenge_id": ch["challenge_id"],
            "typed_text": ch["paragraph"],
            "key_events": _make_key_events(),
            "paste_detected": True,
        },
    )
    assert pasted.status_code == 401
    assert "consistency_score" not in pasted.text

    # Synthetic robotic injection (zero variance, 5ms flight) rejected
    ch2 = client.post("/api/cadence/lock/challenge", json={"assurance_level": 1}).json()
    bot_keys = [
        {"key_class": "alpha", "dwell_ms": 50.0, "flight_ms": 5.0, "down_ts": 100.0 + i * 55.0}
        for i in range(15)
    ]
    bot = client.post(
        "/api/cadence/lock/unlock",
        json={"challenge_id": ch2["challenge_id"], "typed_text": ch2["paragraph"], "key_events": bot_keys},
    )
    assert bot.status_code == 401

    # Replay of consumed challenge rejected
    replay = client.post(
        "/api/cadence/lock/unlock",
        json={"challenge_id": ch2["challenge_id"], "typed_text": ch2["paragraph"], "key_events": _make_key_events()},
    )
    assert replay.status_code == 401

    # Wrong text rejected even with genuine timing
    ch3 = client.post("/api/cadence/lock/challenge", json={"assurance_level": 1}).json()
    wrong_txt = client.post(
        "/api/cadence/lock/unlock",
        json={"challenge_id": ch3["challenge_id"], "typed_text": "completely wrong words", "key_events": _make_key_events()},
    )
    assert wrong_txt.status_code == 401

    # 3+ failures trigger progressive cooldown
    ch_cool = client.post("/api/cadence/lock/challenge", json={"assurance_level": 1}).json()
    cooled = client.post(
        "/api/cadence/lock/unlock",
        json={"challenge_id": ch_cool["challenge_id"], "typed_text": ch_cool["paragraph"], "key_events": _make_key_events()},
    )
    assert cooled.status_code == 401
    assert cooled.json()["detail"]["status"] == "cooldown_active"

    # Recovery key clears cooldown & unlocks safely
    rec_unlock = client.post("/api/cadence/lock/recovery/unlock", json={"recovery_code": recovery_code})
    assert rec_unlock.status_code == 200
    assert rec_unlock.json()["authenticated"] is True

    # Genuine unlock now succeeds and issues session token
    ch4 = client.post("/api/cadence/lock/challenge", json={"assurance_level": 1}).json()
    ok = client.post(
        "/api/cadence/lock/unlock",
        json={"challenge_id": ch4["challenge_id"], "typed_text": ch4["paragraph"], "key_events": _make_key_events()},
    )
    assert ok.status_code == 200
    token = ok.json()["session_token"]
    assert client.get("/api/cadence/folders", headers={"X-Genjutsu-Session": token}).status_code == 200

    # Logout re-locks
    assert client.post("/api/cadence/lock/logout", headers={"X-Genjutsu-Session": token}).status_code == 200
    assert client.get("/api/cadence/folders", headers={"X-Genjutsu-Session": token}).status_code == 401


def test_protected_folders_and_apps_honesty(tmp_path):
    client = _client(tmp_path)
    assert client.post("/api/cadence/lock/recovery/setup").status_code == 200

    src_dir = tmp_path / "secret_docs"
    src_dir.mkdir()
    (src_dir / "note.txt").write_text("confidential cadence test", encoding="utf-8")

    prot = client.post(
        "/api/cadence/folders/protect",
        json={"source_dir": str(src_dir), "label": "Secret Docs", "assurance_level": 2},
    )
    assert prot.status_code == 200
    folder_id = prot.json()["folder_id"]
    assert (src_dir / "note.txt").exists()  # originals untouched

    dest_dir = tmp_path / "restored_docs"
    unlk = client.post(
        f"/api/cadence/folders/{folder_id}/unlock",
        json={"destination_dir": str(dest_dir)},
    )
    assert unlk.status_code == 200
    assert (dest_dir / "note.txt").read_text(encoding="utf-8") == "confidential cadence test"

    # Honest app protection mode
    app_reg = client.post(
        "/api/cadence/apps",
        json={"name": "Notepad", "exe_path": "C:\\Windows\\System32\\notepad.exe", "requested_mode": "os_enforced_applocker"},
    )
    assert app_reg.status_code == 200
    assert app_reg.json()["mode"] == "protected_launcher"


def test_biometric_partition_evaluation_metrics():
    metrics = evaluate_biometric_partitions(
        genuine_scores=[0.88, 0.82, 0.79, 0.91, 0.74],
        impostor_scores=[0.21, 0.35, 0.42, 0.18, 0.30],
        threshold=0.68,
    )
    assert metrics["valid"] is True
    assert metrics["far"] == 0.0
    assert metrics["frr"] == 0.0
    assert metrics["roc_auc"] == 1.0
