"""Integration tests verifying Vision/Echo analysis pipelines and Core source-scoped monitoring."""

from __future__ import annotations

import wave
from pathlib import Path
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.config import load_settings
from backend.detectors.fusion import DetectorResult


def _make_settings(tmp_path: Path):
    settings = load_settings()
    settings.privacy.temp_dir = str(tmp_path / "temp")
    settings.vault.directory = str(tmp_path / "vault")
    return settings


def _write_test_wav(path: Path, seconds: float = 1.2, sample_rate: int = 16000) -> None:
    t = np.linspace(0.0, seconds, int(sample_rate * seconds), endpoint=False)
    samples = (0.3 * np.sin(2.0 * np.pi * 440.0 * t) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(samples.tobytes())


def test_monitoring_off_by_default_and_source_scopes_enforced(tmp_path: Path) -> None:
    app = create_app(_make_settings(tmp_path))
    fake_sources = {
        "monitors": [{"id": "monitor:0", "kind": "display", "title": "Display 0", "width": 1280, "height": 720}],
        "windows": [
            {"id": "window:101", "kind": "window", "title": "Zoom Meeting", "process_name": "Zoom.exe", "width": 800, "height": 600},
            {"id": "window:102", "kind": "window", "title": "YouTube - Edge", "process_name": "msedge.exe", "width": 800, "height": 600},
            {"id": "window:103", "kind": "window", "title": "KeePass Vault", "process_name": "KeePass.exe", "width": 600, "height": 400},
        ],
        "microphones": [{"id": "mic:0", "name": "Test Mic"}],
        "audio_loopback_available": True,
        "audio_detail": "Mocked WASAPI loopback",
        "limitations": [],
    }
    with (
        patch("backend.capture.monitor.MonitorController.list_sources", return_value=fake_sources),
        patch("backend.capture.monitor.MonitorController.start", return_value={"ok": True, "source": fake_sources["windows"][0]}),
        patch("backend.capture.monitor.MonitorController.stop", return_value={"ok": True}),
        TestClient(app) as client,
    ):
        # 1. Monitoring must default OFF on startup
        status = client.get("/api/status").json()
        assert status["monitoring_enabled"] is False

        # 2. Attempting to start capture while monitoring is OFF is blocked (403)
        denied = client.post(
            "/api/monitor/start",
            json={"source_id": "window:101", "acknowledged": True, "scope": "protected_communication"},
        )
        assert denied.status_code == 403

        # 3. Attempting to enable & capture excluded KeePass password window is blocked
        pw_denied = client.post(
            "/api/monitor/start",
            json={
                "source_id": "window:103",
                "acknowledged": True,
                "scope": "protected_communication",
                "enable_monitoring": True,
            },
        )
        assert pw_denied.status_code == 403

        # 4. Analysis-only YouTube Edge source starts with browser limitation notice & suppressed scam alerts
        yt_ok = client.post(
            "/api/monitor/start",
            json={"source_id": "window:102", "acknowledged": True, "scope": "analysis_only"},
        )
        assert yt_ok.status_code == 200
        yt_body = yt_ok.json()
        assert yt_body["scope"] == "analysis_only"
        assert yt_body["alerts_enabled"] is False
        assert yt_body["browser_limitation"] is not None

        # Setting active source policy to IGNORED stops monitor automatically
        ign = client.post(
            "/api/scope/policies",
            json={
                "source_id": "window:102",
                "source_type": "window",
                "label": "YouTube - Edge",
                "scope": "ignored",
                "process_name": "msedge.exe",
            },
        )
        assert ign.status_code == 200

        # 5. Hub.on_audio suppresses financial panic alerts in analysis_only scope
        hub = app.state.hub
        hub.scope.set_source_policy(
            source_id="window:102",
            source_type="window",
            label="YouTube - Edge",
            scope="analysis_only",
            process_name="msedge.exe",
        )
        hub.active_source_id = "window:102"
        hub.active_process_name = "msedge.exe"
        hub.active_source_scope = "analysis_only"
        hub._last_audio_infer = 0.0
        with (
            patch.object(
                hub.runtime,
                "infer_audio_windows",
                return_value=[
                    DetectorResult(
                        model_id="wav2vec2_deepfake_v2",
                        status="ok",
                        decision="concerning_evidence",
                        raw_score=0.85,
                        threshold=0.65,
                        detail="high synthetic",
                    )
                ],
            ),
            patch.object(hub.runtime, "transcribe") as tr_mock,
        ):
            wave_arr = np.full(16000, 0.25, dtype=np.float32)
            hub.on_audio(wave_arr, 16000, 100.0)
            import time

            time.sleep(0.25)
            tr_mock.assert_not_called()
            alerts = client.get("/api/alerts").json()["alerts"]
            assert any(a["severity"] == "informational" for a in alerts)
            assert not any(a["kind"] == "financial" for a in alerts)

        # 6. Emergency stop clears active monitoring
        stop = client.post("/api/core/emergency-stop")
        assert stop.status_code == 200
        assert stop.json()["monitoring_enabled"] is False


def test_audio_upload_returns_waveform_and_persists_vault_record(tmp_path: Path) -> None:
    app = create_app(_make_settings(tmp_path))
    wav_path = tmp_path / "echo_probe.wav"
    _write_test_wav(wav_path)
    with TestClient(app) as client:
        with wav_path.open("rb") as fh:
            resp = client.post(
                "/api/analyze",
                files={"file": ("echo_probe.wav", fh, "audio/wav")},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["kind"] == "audio"
        assert data["audio_summary"] is not None
        assert len(data["audio_summary"]["bins"]) > 10
        assert data["media_sha256"]
        assert data["record_id"]

        records = client.get("/api/vault/records?module=echo").json()["records"]
        assert any(r["id"] == data["record_id"] for r in records)
