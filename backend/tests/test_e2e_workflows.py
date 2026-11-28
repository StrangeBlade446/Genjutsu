"""Full end-to-end integration test covering all 12 Genjutsu V2 user workflows."""

from __future__ import annotations

import json
import wave
from pathlib import Path
from unittest.mock import patch

import cv2
import numpy as np
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.config import load_settings
from backend.core import CoreEvent


def _make_settings(tmp_path: Path):
    settings = load_settings()
    settings.privacy.temp_dir = str(tmp_path / "temp")
    settings.vault.directory = str(tmp_path / "vault")
    return settings


def _write_wav(path: Path, seconds: float = 1.0, sample_rate: int = 16000) -> None:
    t = np.linspace(0.0, seconds, int(sample_rate * seconds), endpoint=False)
    samples = (0.28 * np.sin(2.0 * np.pi * 520.0 * t) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(samples.tobytes())


def _write_mp4(path: Path, frames: int = 8) -> None:
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), 8.0, (160, 120))
    for i in range(frames):
        frame = np.full((120, 160, 3), 60 + i * 10, dtype=np.uint8)
        writer.write(frame)
    writer.release()


def _cadence_events(shift: str = "shift_left", digit: str = "digit_top", dwell: float = 90.0):
    keys = []
    ts = 500.0
    for i in range(34):
        kc = shift if i % 8 == 0 else (digit if i % 6 == 0 else "alpha")
        keys.append({"key_class": kc, "dwell_ms": dwell, "flight_ms": 110.0, "down_ts": ts})
        ts += dwell + 110.0
    mouse = [
        {"event_type": "move", "ts": 500.0 + idx * 40.0, "x": 10.0 + idx * 14.0, "y": 50.0 + idx * 3.0}
        for idx in range(20)
    ]
    return keys, mouse


def test_complete_genjutsu_v2_end_to_end_workflows(tmp_path: Path) -> None:
    app = create_app(_make_settings(tmp_path))
    fake_sources = {
        "monitors": [{"id": "monitor:0", "kind": "display", "title": "Display 0", "width": 1920, "height": 1080}],
        "windows": [
            {"id": "window:zoom", "kind": "window", "title": "Zoom Call", "process_name": "Zoom.exe", "width": 800, "height": 600},
            {"id": "window:edge", "kind": "window", "title": "YouTube - Edge", "process_name": "msedge.exe", "width": 800, "height": 600},
        ],
        "microphones": [{"id": "mic:0", "name": "Built-in Mic"}],
        "audio_loopback_available": True,
        "audio_detail": "Ready",
        "limitations": [],
    }
    wav_file = tmp_path / "echo_clip.wav"
    mp4_file = tmp_path / "vision_clip.mp4"
    _write_wav(wav_file)
    _write_mp4(mp4_file)

    with (
        patch("backend.capture.monitor.MonitorController.list_sources", return_value=fake_sources),
        patch("backend.capture.monitor.MonitorController.start", return_value={"ok": True, "source": fake_sources["windows"][0]}),
        patch("backend.capture.monitor.MonitorController.stop", return_value={"ok": True}),
        TestClient(app) as client,
    ):
        # 1. Health + 8-module Observatory + Default-OFF monitoring
        assert client.get("/api/health").json()["ok"] is True
        core = client.get("/api/core/status").json()
        assert len(core["modules"]) == 8
        assert core["monitoring_enabled"] is False

        # 2. Scope onboarding: Assign Protected Call vs Analysis Only + Blocked when OFF
        assert client.post("/api/monitor/start", json={"source_id": "window:zoom", "acknowledged": True}).status_code == 403
        assert client.post(
            "/api/monitor/start",
            json={"source_id": "window:edge", "acknowledged": True, "scope": "analysis_only", "enable_monitoring": True},
        ).status_code == 200
        assert client.post("/api/monitor/stop").status_code == 200

        # 3. Echo upload analysis + waveform bins
        with wav_file.open("rb") as fh:
            echo_res = client.post("/api/analyze", files={"file": ("echo_clip.wav", fh, "audio/wav")}).json()
        assert echo_res["kind"] == "audio"
        assert len(echo_res["audio_summary"]["bins"]) > 10

        # 4. Vision video upload analysis + opt-in evidence approve
        with mp4_file.open("rb") as fh:
            vis_res = client.post("/api/analyze", files={"file": ("vision_clip.mp4", fh, "video/mp4")}).json()
        assert vis_res["kind"] == "video"
        assert vis_res["frames_analysed"] > 0
        assert client.post(
            f"/api/vault/evidence/{vis_res['record_id']}/approve",
            json={"evidence": {"note": "Reviewed clip"}},
        ).status_code == 200
        assert client.get(f"/api/vault/evidence/{vis_res['record_id']}").json()["evidence"]["note"] == "Reviewed clip"

        # 5. Cadence consented enrollment & anomaly verification
        k1, m1 = _cadence_events("shift_left", "digit_top", 90.0)
        en = client.post("/api/cadence/enroll", json={"consented": True, "samples": [{"key_events": k1, "mouse_events": m1}] * 3})
        assert en.status_code == 200
        assert en.json()["enrolled"] is True

        k_alt, m_alt = _cadence_events("shift_right", "digit_numpad", 190.0)
        ver = client.post("/api/cadence/verify", json={"key_events": k_alt, "mouse_events": m_alt}).json()
        assert ver["status"] == "anomalous_deviation"

        # 6. Sentinel host telemetry
        sent = client.get("/api/sentinel/summary").json()
        assert "identity" in sent
        assert "logons" in sent

        # 7. Sense contextual scam detection -> Shield correlation & incident triage
        sense_res = client.post(
            "/api/sense/analyze",
            json={
                "text": "Keep this confidential! Urgent IRS wire transfer and read your OTP code immediately.",
                "source_scope": "protected_communication",
            },
        ).json()
        assert sense_res["alert"] is True

        # Trigger cross-domain Vision+Sense protected incident cleanly via Core bus
        app.state.hub.bus.publish(
            CoreEvent(
                topic="vision.frame_evaluated",
                module="vision",
                source_id="window:zoom",
                source_scope="protected_communication",
                payload={"label": "concerning_evidence", "score": 0.85},
            )
        )
        app.state.hub.bus.publish(
            CoreEvent(
                topic="sense.text_analyzed",
                module="sense",
                source_id="window:zoom",
                source_scope="protected_communication",
                payload={"alert": True, "severity": "high", "interaction_risk": 0.88, "categories": ["urgency", "otp"]},
            )
        )
        incidents = client.get("/api/shield/incidents").json()["incidents"]
        assert any(i["severity"] == "critical" for i in incidents)
        assert client.post(
            f"/api/shield/incidents/{incidents[0]['id']}/feedback",
            json={"status": "reviewed", "feedback": "Verified out-of-band"},
        ).status_code == 200

        # 8. Vault report export + revocation + full Vault purge
        export = client.get("/api/vault/export?fmt=json").json()
        parsed_report = json.loads(export["content"])
        assert len(parsed_report["incidents"]) >= 1
        assert client.post("/api/core/revoke").json()["monitoring_enabled"] is False
        assert client.post("/api/vault/purge", json={"include_enrollments": True, "include_policies": True}).json()["ok"] is True
        assert client.get("/api/cadence/profile").json()["enrolled"] is False
