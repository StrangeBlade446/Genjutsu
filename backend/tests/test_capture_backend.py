from __future__ import annotations

import time

import numpy as np

from backend.capture.monitor import MonitorController
from backend.config import load_settings
from backend.detectors.fusion import fuse_authenticity
from backend.detectors.model_registry import ModelRegistry
from backend.detectors.runtime import InferenceRuntime
from backend.detectors.video.preprocess import bgr_to_rgb_resized


def test_monitor_sources_and_invalid_start():
    ctrl = MonitorController()
    sources = ctrl.list_sources()
    assert isinstance(sources["monitors"], list)
    assert isinstance(sources["windows"], list)
    assert isinstance(sources["audio_loopback_available"], bool)
    assert any("Graphics Capture" in lim for lim in sources["limitations"])

    bad = ctrl.start("monitor:99999")
    assert bad["ok"] is False


def test_monitor_bgr_channel_order_preserved():
    # Pure Blue in BGR is [255, 0, 0]; bgr_to_rgb_resized must output RGB [0, 0, 255].
    bgr = np.zeros((16, 16, 3), dtype=np.uint8)
    bgr[:, :, 0] = 255
    rgb = bgr_to_rgb_resized(bgr, 16)
    assert int(rgb[0, 0, 0]) == 0
    assert int(rgb[0, 0, 2]) == 255


def test_monitor_lifecycle_and_callback_integration(monkeypatch):
    frames_seen = []
    audio_seen = []

    class DummyShot:
        def __init__(self):
            # BGRA buffer (blue=255, green=10, red=20, alpha=255)
            arr = np.zeros((120, 160, 4), dtype=np.uint8)
            arr[:, :, 0] = 255
            arr[:, :, 1] = 10
            arr[:, :, 2] = 20
            arr[:, :, 3] = 255
            self._arr = arr

        def __array__(self, dtype=None, copy=None):
            arr = self._arr.astype(dtype) if dtype else self._arr
            return arr.copy() if copy else arr

    class DummySct:
        monitors = [{"width": 160, "height": 120}, {"width": 160, "height": 120}]

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def grab(self, mon):
            return DummyShot()

    class DummyRec:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def record(self, numframes):
            time.sleep(0.05)
            return np.ones((numframes, 1), dtype=np.float32) * 0.05

    class DummyMic:
        def recorder(self, samplerate, channels):
            return DummyRec()

    class DummySpeaker:
        id = "dummy-spk"
        name = "Dummy Speaker"

    import backend.capture.monitor as mon_mod

    monkeypatch.setattr(mon_mod, "_open_mss", lambda: DummySct())
    import soundcard as sc

    monkeypatch.setattr(sc, "default_speaker", lambda: DummySpeaker())
    monkeypatch.setattr(sc, "get_microphone", lambda sid, include_loopback=True: DummyMic())

    settings = load_settings()
    reg = ModelRegistry(settings)
    rt = InferenceRuntime(reg)

    ctrl = MonitorController(
        on_frame=lambda f, ts: frames_seen.append(f),
        on_audio=lambda w, sr, ts: audio_seen.append(w),
        frame_interval_ms=200,
        audio_chunk_seconds=0.25,
    )
    res = ctrl.start("monitor:1")
    assert res["ok"] is True
    time.sleep(0.45)
    ctrl.stop()

    assert ctrl.active is False
    assert ctrl.status == "idle"
    assert len(ctrl._threads) == 0
    assert len(ctrl._frame_buf) == 0
    assert len(ctrl._audio_buf) == 0
    assert len(frames_seen) >= 1
    assert len(audio_seen) >= 1
    # Verify frame was captured in BGR order (B=255, G=10, R=20)
    assert tuple(int(v) for v in frames_seen[0][0, 0]) == (255, 10, 20)

    # Integrate captured frame with real video inference stack
    vr = rt.infer_video_frames(frames_seen[:1])
    fused = fuse_authenticity(vr, "video")
    assert fused.label in {
        "no_concerning_evidence",
        "concerning_evidence",
        "unable_to_determine",
        "disagreement",
    }
