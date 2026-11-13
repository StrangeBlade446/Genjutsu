from __future__ import annotations

import threading
import time
from collections import deque
from typing import Callable

import numpy as np

from backend.detectors.audio.preprocess import is_silence, resample_linear, window_audio
from backend.detectors.fusion import fuse_authenticity
from backend.financial_risk.engine import analyse_transcript
from backend.state import AppState


class MonitorSession:
    def __init__(self, state: AppState, broadcast: Callable[[dict], None]) -> None:
        self.state = state
        self.broadcast = broadcast
        self._stop = threading.Event()
        self._threads: list[threading.Thread] = []
        self._frames: deque[np.ndarray] = deque(maxlen=8)
        self._audio: deque[np.ndarray] = deque(maxlen=4)
        self._lock = threading.Lock()

    def start(self, source: str = "primary") -> None:
        if self.state.live.monitoring:
            return
        self._stop.clear()
        self.state.live.monitoring = True
        self.state.live.capture_kind = "mss_monitor"
        self.state.live.capture_source = source
        self.state.live.capture_error = None
        video = threading.Thread(target=self._video_loop, name="tw-video", daemon=True)
        audio = threading.Thread(target=self._audio_loop, name="tw-audio", daemon=True)
        infer = threading.Thread(target=self._infer_loop, name="tw-infer", daemon=True)
        stats = threading.Thread(target=self._stats_loop, name="tw-stats", daemon=True)
        self._threads = [video, audio, infer, stats]
        for t in self._threads:
            t.start()
        self.broadcast({"type": "monitoring", "on": True})

    def stop(self) -> None:
        self._stop.set()
        self.state.live.monitoring = False
        self.state.live.audio_loopback = "idle"
        for t in self._threads:
            t.join(timeout=2.0)
        self._threads = []
        with self._lock:
            self._frames.clear()
            self._audio.clear()
        self.state.retention.expire_once()
        self.broadcast({"type": "monitoring", "on": False})

    def _video_loop(self) -> None:
        try:
            import mss
        except Exception as exc:  # noqa: BLE001
            self.state.live.capture_error = f"Screen capture unavailable: {exc}"
            return
        interval = max(0.2, self.state.settings.capture.frame_interval_ms / 1000.0)
        try:
            with mss.mss() as sct:
                monitors = sct.monitors
                idx = 1 if len(monitors) > 1 else 0
                source = self.state.live.capture_source or "primary"
                if source.isdigit() and int(source) < len(monitors):
                    idx = int(source)
                mon = monitors[idx]
                self.state.live.capture_source = f"mss:{idx}"
                while not self._stop.is_set():
                    raw = sct.grab(mon)
                    frame = np.array(raw)[:, :, :3]
                    with self._lock:
                        self._frames.append(frame)
                    time.sleep(interval)
        except Exception as exc:  # noqa: BLE001
            self.state.live.capture_error = str(exc)
            self.state.live.monitoring = False

    def _audio_loop(self) -> None:
        try:
            import soundcard as sc
        except Exception as exc:  # noqa: BLE001
            self.state.live.audio_loopback = f"unavailable:{exc}"
            return
        sr = self.state.settings.media.audio_sample_rate
        seconds = self.state.settings.capture.audio_chunk_seconds
        try:
            speaker = sc.default_speaker()
            mic = sc.get_microphone(speaker.id, include_loopback=True)
            self.state.live.audio_loopback = f"wasapi:{speaker.name}"
            with mic.recorder(samplerate=sr, channels=1) as rec:
                while not self._stop.is_set():
                    data = rec.record(numframes=int(sr * seconds))
                    wave = np.asarray(data, dtype=np.float32).reshape(-1)
                    if wave.size and not is_silence(wave):
                        with self._lock:
                            self._audio.append(wave)
        except Exception as exc:  # noqa: BLE001
            self.state.live.audio_loopback = f"error:{exc}"

    def _infer_loop(self) -> None:
        while not self._stop.wait(1.2):
            with self._lock:
                frames = list(self._frames)
                audio = list(self._audio)
                self._audio.clear()
            if frames:
                vres = self.state.runtime.infer_video_frames(frames[-4:])
                fusion = fuse_authenticity(vres, "video")
                self.state.live.video_fusion = fusion.as_dict()
                self.state.live.frames_analysed += len(frames[-4:])
                self._maybe_alert("video", fusion.label, fusion.explanation)
            if audio:
                wave = np.concatenate(audio)
                sr = self.state.settings.media.audio_sample_rate
                windows = window_audio(wave, sr, self.state.settings.media.audio_window_seconds)
                ares = self.state.runtime.infer_audio_windows(windows, sr)
                fusion = fuse_authenticity(ares, "audio")
                self.state.live.audio_fusion = fusion.as_dict()
                self.state.live.audio_windows += len(windows)
                self._maybe_alert("audio", fusion.label, fusion.explanation)
                if self.state.settings.transcription.enabled and not is_silence(wave):
                    tr = self.state.runtime.transcribe(wave, sr)
                    if tr.get("status") == "ok" and tr.get("text"):
                        fin = analyse_transcript(tr["text"])
                        self.state.live.financial = fin.as_dict()
                        if self.state.settings.privacy.transcript_preview:
                            self.state.live.transcript_preview = tr["text"][:280]
                        else:
                            self.state.live.transcript_preview = ""
                        if fin.alert:
                            rec = self.state.alerts.emit(
                                __import__("backend.alerts.cooldowns", fromlist=["AlertRecord"]).AlertRecord(
                                    ts=time.time(),
                                    kind="financial",
                                    severity=fin.severity,
                                    title="Financial-risk alert",
                                    message=fin.reason,
                                    evidence=[e.phrase for e in fin.evidence],
                                    category=fin.categories[0] if fin.categories else None,
                                )
                            )
                            if rec:
                                self.state.store.add_event(
                                    kind="financial",
                                    severity=fin.severity,
                                    title=rec.title,
                                    message=rec.message,
                                    category=rec.category,
                                )
            self.broadcast({"type": "live", "status": _live_payload(self.state)})

    def _stats_loop(self) -> None:
        try:
            import psutil
        except Exception:  # noqa: BLE001
            return
        while not self._stop.wait(2.0):
            self.state.live.cpu_percent = psutil.cpu_percent(interval=None)
            self.state.live.ram_percent = psutil.virtual_memory().percent

    def _maybe_alert(self, kind: str, label: str, message: str) -> None:
        if label != "concerning_evidence":
            return
        from backend.alerts.cooldowns import AlertRecord

        rec = self.state.alerts.emit(
            AlertRecord(
                ts=time.time(),
                kind=kind,
                severity="caution",
                title=f"{kind.capitalize()} authenticity alert",
                message=message,
                evidence=[],
            )
        )
        if rec:
            self.state.store.add_event(
                kind=kind,
                severity="caution",
                title=rec.title,
                message=rec.message,
            )


def _live_payload(state: AppState) -> dict:
    live = state.live
    return {
        "monitoring": live.monitoring,
        "capture_kind": live.capture_kind,
        "capture_source": live.capture_source,
        "capture_error": live.capture_error,
        "audio_loopback": live.audio_loopback,
        "video": live.video_fusion,
        "audio": live.audio_fusion,
        "financial": live.financial,
        "transcript_preview": live.transcript_preview,
        "cpu_percent": live.cpu_percent,
        "ram_percent": live.ram_percent,
        "frames_analysed": live.frames_analysed,
        "audio_windows": live.audio_windows,
        "retention_seconds": state.settings.privacy.max_retention_seconds,
    }
