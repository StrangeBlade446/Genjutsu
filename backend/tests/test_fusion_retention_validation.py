import time
from pathlib import Path

import numpy as np
import pytest

from backend.alerts.cooldowns import AlertGate, AlertRecord
from backend.detectors.audio.preprocess import is_silence, pad_or_trim, resample_linear, window_audio
from backend.detectors.fusion import DetectorResult, fuse_authenticity
from backend.detectors.video.preprocess import temporal_anomaly_score
from backend.privacy.retention import RetentionManager
from backend.uploads.validation import MediaValidationError, validate_upload


def test_fusion_unavailable_is_not_authentic():
    results = [
        DetectorResult(model_id="a", status="unavailable", decision="unable_to_determine"),
        DetectorResult(model_id="b", status="failed", error="boom"),
    ]
    fused = fuse_authenticity(results, "video")
    assert fused.label == "unable_to_determine"
    assert fused.successful_inferences == 0
    assert "not an authenticity all-clear" in fused.explanation.lower() or "not an authenticity" in fused.explanation.lower()


def test_fusion_does_not_average_disagreement():
    results = [
        DetectorResult(
            model_id="a",
            status="ok",
            decision="concerning_evidence",
            raw_score=0.9,
            threshold=0.6,
        ),
        DetectorResult(
            model_id="b",
            status="ok",
            decision="no_concerning_evidence",
            raw_score=0.1,
            threshold=0.6,
        ),
    ]
    fused = fuse_authenticity(results, "audio")
    assert fused.label == "disagreement"
    assert fused.successful_inferences == 2


def test_fusion_single_detector_is_labelled():
    results = [
        DetectorResult(model_id="a", status="ok", decision="no_concerning_evidence", raw_score=0.2),
    ]
    fused = fuse_authenticity(results, "video")
    assert fused.agreement == "single_detector"
    assert "one detector" in fused.explanation


def test_retention_expires_old_files(tmp_path: Path):
    mgr = RetentionManager(tmp_path, max_age_seconds=900)
    old = tmp_path / "old.wav"
    old.write_bytes(b"abc")
    new = tmp_path / "new.wav"
    new.write_bytes(b"def")
    past = time.time() - 901
    os_utime = old.stat()
    import os

    os.utime(old, (past, past))
    deleted = mgr.expire_once()
    assert any("old.wav" in p for p in deleted)
    assert new.exists()
    assert not old.exists()
    assert os_utime is not None


def test_retention_caps_at_15_minutes(tmp_path: Path):
    mgr = RetentionManager(tmp_path, max_age_seconds=10_000)
    assert mgr.max_age_seconds == 900


def test_validate_upload_rejects_bad_type(tmp_path: Path):
    f = tmp_path / "note.txt"
    f.write_text("hi")
    with pytest.raises(MediaValidationError):
        validate_upload(f, max_bytes=1000)


def test_validate_upload_accepts_wav(tmp_path: Path):
    f = tmp_path / "clip.wav"
    f.write_bytes(b"RIFF")
    meta = validate_upload(f, max_bytes=1000)
    assert meta["kind"] == "audio"


def test_alert_cooldown():
    gate = AlertGate(cooldown_seconds=20)
    a = AlertRecord(ts=100, kind="video", severity="caution", title="t", message="m", evidence=[])
    assert gate.emit(a, key="video") is not None
    b = AlertRecord(ts=110, kind="video", severity="caution", title="t", message="m", evidence=[])
    assert gate.emit(b, key="video") is None
    c = AlertRecord(ts=121, kind="video", severity="caution", title="t", message="m", evidence=[])
    assert gate.emit(c, key="video") is not None


def test_audio_windows_and_silence():
    silent = np.zeros(16000, dtype=np.float32)
    assert is_silence(silent)
    wave = np.linspace(-0.2, 0.2, 32000).astype(np.float32)
    windows = window_audio(wave, 16000, 4.0)
    assert len(windows) >= 1
    assert all(len(w) == 64000 for w in windows)
    trimmed = pad_or_trim(np.ones(10, dtype=np.float32), 20)
    assert trimmed.shape == (20,)
    resampled = resample_linear(wave, 16000, 8000)
    assert resampled.dtype == np.float32


def test_temporal_heuristic_handles_no_faces():
    frames = [np.zeros((64, 64, 3), dtype=np.uint8) for _ in range(4)]
    score, detail, n = temporal_anomaly_score(frames)
    assert score is None
    assert n == 0
    assert "face" in detail.lower()
