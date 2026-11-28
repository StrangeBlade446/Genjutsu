"""Unit tests for Module C (Genjutsu Cadence): consent, zero-content guard, habits, and drift."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.cadence import CadenceEngine, CadenceTelemetryError
from backend.config import load_settings
from backend.vault import VaultStore


def _build_session_events(
    *,
    count: int = 36,
    dwell_ms: float = 92.0,
    flight_ms: float = 115.0,
    shift_class: str = "shift_left",
    digit_class: str = "digit_top",
    enter_class: str = "enter_main",
    mouse_speed: float = 420.0,
) -> tuple[list[dict], list[dict]]:
    keys: list[dict] = []
    ts = 1000.0
    for i in range(count):
        if i % 9 == 0:
            kc = shift_class
        elif i % 7 == 0:
            kc = digit_class
        elif i == count - 1:
            kc = enter_class
        elif i % 11 == 0:
            kc = "ctrl_left"
        elif i % 15 == 0:
            kc = "backspace"
        else:
            kc = "alpha"
        jitter = ((i % 5) - 2) * 3.0
        keys.append(
            {
                "key_class": kc,
                "dwell_ms": dwell_ms + jitter,
                "flight_ms": flight_ms + jitter,
                "down_ts": ts,
                "is_shortcut": kc == "ctrl_left",
            }
        )
        ts += dwell_ms + max(15.0, flight_ms) + jitter

    mouse: list[dict] = []
    mx, my = 100.0, 200.0
    mts = 1000.0
    dt_sec = 0.05
    step = mouse_speed * dt_sec
    for idx in range(25):
        mx += step
        my += step * (0.25 if idx % 2 == 0 else -0.15)
        mouse.append(
            {
                "event_type": "move",
                "ts": mts,
                "x": mx,
                "y": my,
                "button_down": False,
            }
        )
        mts += dt_sec * 1000.0
    mouse.append(
        {
            "event_type": "click",
            "ts": mts + 50.0,
            "x": mx,
            "y": my,
            "click_dwell_ms": 85.0,
        }
    )
    return keys, mouse


def test_cadence_rejects_plaintext_fields_and_requires_consent(tmp_path: Path) -> None:
    vault = VaultStore(tmp_path / "vault")
    try:
        engine = CadenceEngine(vault)
        sid = "S-1-5-21-CADENCE"

        # Without consent -> ValueError
        k1, m1 = _build_session_events()
        with pytest.raises(ValueError, match="consent"):
            engine.enroll_from_samples(
                user_sid=sid,
                consented=False,
                samples=[{"key_events": k1, "mouse_events": m1}] * 3,
            )

        # Sending plaintext characters/passwords -> rejected strictly
        bad_keys = [{"key_class": "alpha", "dwell_ms": 80, "text": "hunter2"}] * 30
        with pytest.raises(CadenceTelemetryError, match="rejects plaintext"):
            engine.enroll_from_samples(
                user_sid=sid,
                consented=True,
                samples=[{"key_events": bad_keys, "mouse_events": []}] * 3,
            )

        # Insufficient probe data returns insufficient_data cleanly
        assert engine.verify_session(user_sid=sid, key_events=[], mouse_events=[])["status"] == "not_enrolled"
    finally:
        vault.close()


def test_cadence_distinguishes_consistent_vs_anomalous_typing_habits(tmp_path: Path) -> None:
    vault = VaultStore(tmp_path / "vault")
    try:
        engine = CadenceEngine(vault)
        sid = "S-1-5-21-OWNER"
        samples = []
        for idx in range(4):
            k, m = _build_session_events(
                count=35,
                dwell_ms=88.0 + idx * 2.0,
                flight_ms=110.0 + idx * 3.0,
                shift_class="shift_left",
                digit_class="digit_top",
                enter_class="enter_main",
                mouse_speed=400.0 + idx * 15.0,
            )
            samples.append({"key_events": k, "mouse_events": m})

        enrolled = engine.enroll_from_samples(user_sid=sid, consented=True, samples=samples)
        assert enrolled["enrolled"] is True
        assert any("Left Shift" in h for h in enrolled["habits"])
        assert any("Top-row" in h for h in enrolled["habits"])

        # Genuine operator session -> high consistency, zero false alarm
        gen_k, gen_m = _build_session_events(
            count=36,
            dwell_ms=91.0,
            flight_ms=114.0,
            shift_class="shift_left",
            digit_class="digit_top",
            enter_class="enter_main",
            mouse_speed=415.0,
        )
        same_res = engine.verify_session(user_sid=sid, key_events=gen_k, mouse_events=gen_m)
        assert same_res["status"] == "consistent"
        assert same_res["consistency_score"] >= 0.72

        # Different physical habit (Right Shift, Numpad digits, Numpad Enter, much slower cadence)
        alt_k, alt_m = _build_session_events(
            count=36,
            dwell_ms=168.0,
            flight_ms=265.0,
            shift_class="shift_right",
            digit_class="digit_numpad",
            enter_class="enter_numpad",
            mouse_speed=1250.0,
        )
        alt_res = engine.verify_session(user_sid=sid, key_events=alt_k, mouse_events=alt_m)
        assert alt_res["status"] == "anomalous_deviation"
        assert alt_res["consistency_score"] < 0.48
        deviated_features = {d["feature"] for d in alt_res["top_deviations"]}
        assert "left_shift_ratio" in deviated_features
        assert "numpad_digit_ratio" in deviated_features

        # Insufficient probe events -> does not score as anomalous
        tiny_res = engine.verify_session(user_sid=sid, key_events=alt_k[:4], mouse_events=[])
        assert tiny_res["status"] == "insufficient_data"
        assert tiny_res["consistency_score"] is None

        # Delete enrollment removes profile
        assert engine.delete_profile(sid) is True
        assert engine.get_profile_status(sid)["enrolled"] is False
    finally:
        vault.close()


def test_cadence_api_endpoints_roundtrip(tmp_path: Path) -> None:
    settings = load_settings()
    settings.privacy.temp_dir = str(tmp_path / "temp")
    settings.vault.directory = str(tmp_path / "vault")
    app = create_app(settings)
    samples = []
    for _ in range(3):
        k, m = _build_session_events(count=32, shift_class="shift_left", digit_class="digit_top")
        samples.append({"key_events": k, "mouse_events": m})

    with TestClient(app) as client:
        assert client.get("/api/cadence/profile").json()["enrolled"] is False

        bad = client.post("/api/cadence/enroll", json={"consented": False, "samples": samples})
        assert bad.status_code == 400

        ok = client.post("/api/cadence/enroll", json={"consented": True, "samples": samples})
        assert ok.status_code == 200
        assert ok.json()["enrolled"] is True

        k_probe, m_probe = _build_session_events(
            count=32, dwell_ms=175.0, flight_ms=260.0, shift_class="shift_right", digit_class="digit_numpad"
        )
        ver = client.post("/api/cadence/verify", json={"key_events": k_probe, "mouse_events": m_probe})
        assert ver.status_code == 200
        assert ver.json()["status"] == "anomalous_deviation"

        deleted = client.delete("/api/cadence/profile")
        assert deleted.status_code == 200
        assert client.get("/api/cadence/profile").json()["enrolled"] is False
