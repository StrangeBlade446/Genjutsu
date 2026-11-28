from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
import pytest

from backend.config import load_settings
from backend.detectors.model_registry import ModelRegistry
from backend.detectors.runtime import InferenceRuntime
from backend.detectors.video.preprocess import detect_faces_bgr, sample_video_frames, temporal_anomaly_score
from backend.pipeline import AnalysisPipeline
from backend.privacy.retention import RetentionManager
from backend.uploads.validation import MediaValidationError


def _make_synthetic_mp4(path: Path, frames: int = 8, fps: float = 4.0) -> None:
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(path), fourcc, fps, (320, 240))
    for i in range(frames):
        img = np.zeros((240, 320, 3), dtype=np.uint8)
        cv2.rectangle(img, (40 + i * 8, 40), (140 + i * 8, 160), (200, 180, 160), -1)
        cv2.circle(img, (90 + i * 8, 90), 20, (50, 90, 210), -1)
        writer.write(img)
    writer.release()


def test_video_blank_frames_are_unable_to_determine():
    settings = load_settings()
    reg = ModelRegistry(settings)
    rt = InferenceRuntime(reg)
    cards = {c["id"]: c for c in reg.list_cards()}
    if not cards["vit_deepfake_v2"]["installed"]:
        pytest.skip("vit_deepfake_v2 not cached locally")
    rt.load("vit_deepfake_v2")

    blank = [np.zeros((240, 320, 3), dtype=np.uint8) for _ in range(3)]
    res = rt.infer_video_frames(blank)
    vit = next(r for r in res if r.model_id == "vit_deepfake_v2")
    assert vit.status == "ok"
    assert vit.decision == "unable_to_determine"
    assert "blank" in vit.detail.lower()


def test_video_sampling_and_pipeline_cleanup(tmp_path: Path):
    mp4 = tmp_path / "sample.mp4"
    _make_synthetic_mp4(mp4, frames=8, fps=4.0)
    frames, meta = sample_video_frames(mp4, max_frames=6, target_fps=2.0)
    assert len(frames) >= 2
    assert meta["sampled"] == len(frames)

    settings = load_settings()
    settings.privacy.temp_dir = str(tmp_path / "temp_jobs")
    reg = ModelRegistry(settings)
    rt = InferenceRuntime(reg)
    ret = RetentionManager(Path(settings.privacy.temp_dir), 900)
    pipe = AnalysisPipeline(settings, rt, ret)

    cards = {c["id"]: c for c in reg.list_cards()}
    if cards["vit_deepfake_v2"]["installed"]:
        rt.load("vit_deepfake_v2")

    out = pipe.analyse_file(mp4, "sample.mp4")
    assert out["kind"] == "video"
    assert out["frames_analysed"] >= 2
    assert out["overall"]["label"] in {
        "no_concerning_evidence",
        "concerning_evidence",
        "unable_to_determine",
        "disagreement",
    }
    # Temp job dir cleaned up immediately
    jobs_dir = Path(settings.privacy.temp_dir) / "jobs"
    assert not jobs_dir.exists() or list(jobs_dir.iterdir()) == []

    # Invalid file cleans up job dir without leaking
    bad = tmp_path / "bad.txt"
    bad.write_text("not video")
    with pytest.raises(MediaValidationError):
        pipe.analyse_file(bad, "bad.txt")
    assert not jobs_dir.exists() or list(jobs_dir.iterdir()) == []


def test_video_inference_real_sample_when_available():
    real_mp4 = Path(r"C:\Users\Administrator\Desktop\data\video\real\PXL_20260510_182301919.mp4")
    if not real_mp4.exists():
        pytest.skip("Desktop sample MP4 not present")
    settings = load_settings()
    reg = ModelRegistry(settings)
    rt = InferenceRuntime(reg)
    cards = {c["id"]: c for c in reg.list_cards()}
    if not cards["vit_deepfake_v2"]["installed"]:
        pytest.skip("vit_deepfake_v2 not cached locally")
    rt.load("vit_deepfake_v2")

    frames, _ = sample_video_frames(real_mp4, max_frames=4, target_fps=1.0)
    faces = detect_faces_bgr(frames[0])
    assert len(faces) >= 1
    res = rt.infer_video_frames(frames)
    vit = next(r for r in res if r.model_id == "vit_deepfake_v2")
    assert vit.status == "ok"
    assert vit.latency_ms is not None and vit.latency_ms > 0
    assert len(vit.segments) == len(frames)
    score, detail, n = temporal_anomaly_score(frames)
    assert n >= 3 and score is not None
