from __future__ import annotations

import threading
import time
from collections import deque
from typing import Any, Callable

import numpy as np


def _open_mss():
    import mss

    factory = getattr(mss, "MSS", None) or mss.mss
    return factory()


class MonitorController:
    """Authorised screen + loopback capture with bounded in-memory buffers."""

    def __init__(
        self,
        *,
        on_frame: Callable[[np.ndarray, float], None] | None = None,
        on_audio: Callable[[np.ndarray, int, float], None] | None = None,
        on_mic_audio: Callable[[np.ndarray, int, float], None] | None = None,
        capture_mic: bool = False,
        frame_interval_ms: int = 750,
        audio_chunk_seconds: float = 4.0,
        sample_rate: int = 16000,
    ) -> None:
        self.on_frame = on_frame
        self.on_audio = on_audio
        self.on_mic_audio = on_mic_audio
        self.capture_mic = capture_mic
        self.frame_interval_ms = frame_interval_ms
        self.audio_chunk_seconds = audio_chunk_seconds
        self.sample_rate = sample_rate
        self.active = False
        self.source: dict[str, Any] | None = None
        self.status = "idle"
        self.last_error: str | None = None
        self.frames_captured = 0
        self.audio_chunks = 0
        self.mic_chunks = 0
        self._stop = threading.Event()
        self._threads: list[threading.Thread] = []
        self._frame_buf: deque[tuple[float, np.ndarray]] = deque(maxlen=8)
        self._audio_buf: deque[tuple[float, np.ndarray]] = deque(maxlen=8)

    def list_sources(self) -> dict[str, Any]:
        monitors = []
        windows = []
        try:
            with _open_mss() as sct:
                for i, mon in enumerate(sct.monitors):
                    monitors.append(
                        {
                            "id": f"monitor:{i}",
                            "kind": "display",
                            "title": f"Display {i}" + (" (virtual all)" if i == 0 else ""),
                            "width": mon.get("width"),
                            "height": mon.get("height"),
                        }
                    )
        except Exception as exc:  # noqa: BLE001
            self.last_error = f"Screen enumeration failed: {exc}"
        try:
            import ctypes
            from ctypes import wintypes

            user32 = ctypes.windll.user32
            EnumWindows = user32.EnumWindows
            IsWindowVisible = user32.IsWindowVisible
            GetWindowTextLengthW = user32.GetWindowTextLengthW
            GetWindowTextW = user32.GetWindowTextW
            GetWindowRect = user32.GetWindowRect

            proto = ctypes.WINFUNCTYPE(ctypes.c_bool, wintypes.HWND, wintypes.LPARAM)

            def callback(hwnd, _lparam):
                if not IsWindowVisible(hwnd):
                    return True
                length = GetWindowTextLengthW(hwnd)
                if length <= 0:
                    return True
                buf = ctypes.create_unicode_buffer(length + 1)
                GetWindowTextW(hwnd, buf, length + 1)
                title = buf.value.strip()
                if not title:
                    return True
                rect = wintypes.RECT()
                GetWindowRect(hwnd, ctypes.byref(rect))
                w = rect.right - rect.left
                h = rect.bottom - rect.top
                if w < 80 or h < 80:
                    return True
                windows.append(
                    {
                        "id": f"window:{int(hwnd)}",
                        "kind": "window",
                        "title": title[:120],
                        "process_name": _window_process_name(hwnd),
                        "width": w,
                        "height": h,
                    }
                )
                return True

            EnumWindows(proto(callback), 0)
        except Exception:
            pass
        audio_ok = False
        audio_detail = "WASAPI loopback via the soundcard package."
        microphones: list[dict[str, Any]] = []
        try:
            import soundcard as sc

            sp = sc.default_speaker()
            if sp is not None:
                _ = sc.get_microphone(sp.id, include_loopback=True)
                audio_ok = True
                audio_detail = f"WASAPI loopback ready ({sp.name})."
            else:
                audio_detail = "No default audio playback device found."
            for idx, mic in enumerate(sc.all_microphones(include_loopback=False)):
                microphones.append({"id": f"mic:{idx}", "name": getattr(mic, "name", f"Microphone {idx}")})
        except Exception as exc:  # noqa: BLE001
            audio_detail = f"System audio loopback unavailable: {exc}"
        return {
            "monitors": monitors,
            "windows": windows[:40],
            "microphones": microphones,
            "audio_loopback_available": audio_ok,
            "audio_detail": audio_detail,
            "limitations": [
                "Prototype capture uses MSS (GDI/BitBlt), not Windows Graphics Capture.",
                "Screen capture sees composited desktop pixels, not the original media bitstream.",
                "Overlays, subtitles, and unrelated windows can enter the sampled frames.",
                "Browser process capture cannot isolate an individual browser tab reliably without extension/OS support.",
                "Protected content is not bypassed.",
            ],
        }

    def start(self, source_id: str) -> dict[str, Any]:
        if self.active:
            return {"ok": False, "error": "Monitoring is already on."}
        sources = self.list_sources()
        chosen = None
        for item in sources["monitors"] + sources["windows"]:
            if item["id"] == source_id:
                chosen = item
                break
        if chosen is None:
            return {"ok": False, "error": "Unknown capture source."}
        self.source = chosen
        self.active = True
        self.status = "starting"
        self.last_error = None
        self._stop.clear()
        self._threads = [
            threading.Thread(target=self._video_loop, name="tw-video", daemon=True),
            threading.Thread(target=self._audio_loop, name="tw-audio", daemon=True),
        ]
        if self.capture_mic:
            self._threads.append(
                threading.Thread(target=self._mic_loop, name="tw-mic", daemon=True)
            )
        for t in self._threads:
            t.start()
        self.status = "running"
        return {"ok": True, "source": chosen, "audio_loopback_available": sources["audio_loopback_available"]}

    def stop(self) -> dict[str, Any]:
        self._stop.set()
        self.active = False
        self.status = "stopping"
        for t in self._threads:
            t.join(timeout=2.5)
        self._threads = []
        self._frame_buf.clear()
        self._audio_buf.clear()
        self.status = "idle"
        return {"ok": True}

    def snapshot(self) -> dict[str, Any]:
        return {
            "active": self.active,
            "status": self.status,
            "source": self.source,
            "frames_captured": self.frames_captured,
            "audio_chunks": self.audio_chunks,
            "last_error": self.last_error,
        }

    def _video_loop(self) -> None:
        try:
            import mss  # noqa: F401
        except Exception as exc:  # noqa: BLE001
            self.last_error = f"Screen capture backend missing: {exc}"
            self.status = "degraded"
            return
        monitor_index = 1
        hwnd = None
        if self.source and self.source["id"].startswith("monitor:"):
            monitor_index = int(self.source["id"].split(":")[1])
        elif self.source and self.source["id"].startswith("window:"):
            hwnd = int(self.source["id"].split(":")[1])
        interval = max(0.2, self.frame_interval_ms / 1000.0)
        try:
            with _open_mss() as sct:
                while not self._stop.is_set():
                    started = time.time()
                    try:
                        if hwnd is not None:
                            raw = _grab_window(hwnd)
                        else:
                            mon = sct.monitors[monitor_index]
                            shot = sct.grab(mon)
                            # Keep standard OpenCV BGR channel order (BGRA -> BGR)
                            raw = np.asarray(shot)[:, :, :3].astype(np.uint8, copy=True)
                        if raw is not None and raw.size > 0:
                            self.frames_captured += 1
                            self._frame_buf.append((started, raw))
                            if self.on_frame:
                                self.on_frame(raw, started)
                    except Exception as exc:  # noqa: BLE001
                        msg = str(exc)
                        if "BitBlt" in msg:
                            self.last_error = (
                                "Screen BitBlt unavailable in locked or non-interactive Windows session."
                            )
                        else:
                            self.last_error = f"Capture frame failed: {msg}"
                        self.status = "degraded"
                    elapsed = time.time() - started
                    self._stop.wait(max(0.05, interval - elapsed))
        except Exception as exc:  # noqa: BLE001
            self.last_error = str(exc)
            self.status = "degraded"

    def _audio_loop(self) -> None:
        try:
            import soundcard as sc
        except Exception as exc:  # noqa: BLE001
            self.last_error = f"Loopback capture unavailable: {exc}"
            return
        try:
            speaker = sc.default_speaker()
            if speaker is None:
                self.last_error = "No default speaker for WASAPI loopback."
                return
            mic = sc.get_microphone(speaker.id, include_loopback=True)
        except Exception as exc:  # noqa: BLE001
            self.last_error = f"WASAPI loopback device initialization failed: {exc}"
            return
        frames = int(self.audio_chunk_seconds * self.sample_rate)
        try:
            with mic.recorder(samplerate=self.sample_rate, channels=1) as rec:
                while not self._stop.is_set():
                    data = rec.record(numframes=frames)
                    ts = time.time()
                    wave = np.asarray(data, dtype=np.float32).reshape(-1)
                    self.audio_chunks += 1
                    self._audio_buf.append((ts, wave))
                    if self.on_audio:
                        self.on_audio(wave, self.sample_rate, ts)
        except Exception as exc:  # noqa: BLE001
            self.last_error = f"WASAPI loopback failed: {exc}"

    def _mic_loop(self) -> None:
        try:
            import soundcard as sc
        except Exception:  # noqa: BLE001
            return
        try:
            mic = sc.default_microphone()
            if mic is None:
                return
        except Exception:  # noqa: BLE001
            return
        frames = int(self.audio_chunk_seconds * self.sample_rate)
        try:
            with mic.recorder(samplerate=self.sample_rate, channels=1) as rec:
                while not self._stop.is_set():
                    data = rec.record(numframes=frames)
                    ts = time.time()
                    wave = np.asarray(data, dtype=np.float32).reshape(-1)
                    self.mic_chunks += 1
                    if self.on_mic_audio:
                        self.on_mic_audio(wave, self.sample_rate, ts)
                    elif self.on_audio:
                        self.on_audio(wave, self.sample_rate, ts)
        except Exception as exc:  # noqa: BLE001
            self.last_error = f"Microphone capture failed: {exc}"


def _window_process_name(hwnd: int) -> str | None:
    try:
        import ctypes
        from ctypes import wintypes

        import psutil

        pid = wintypes.DWORD()
        ctypes.windll.user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        if pid.value:
            return psutil.Process(int(pid.value)).name()
    except Exception:  # noqa: BLE001
        return None
    return None


def _grab_window(hwnd: int) -> np.ndarray | None:
    """Best-effort window pixels in BGR order via PrintWindow/BitBlt. Not Graphics Capture."""
    import ctypes
    from ctypes import wintypes

    user32 = ctypes.windll.user32
    gdi32 = ctypes.windll.gdi32
    if user32.IsIconic(hwnd):
        return None
    rect = wintypes.RECT()
    if not user32.GetWindowRect(hwnd, ctypes.byref(rect)):
        return None
    width = rect.right - rect.left
    height = rect.bottom - rect.top
    if width <= 0 or height <= 0:
        return None
    hwnd_dc = user32.GetWindowDC(hwnd)
    if not hwnd_dc:
        return None
    src_dc = None
    bmp = None
    try:
        src_dc = gdi32.CreateCompatibleDC(hwnd_dc)
        bmp = gdi32.CreateCompatibleBitmap(hwnd_dc, width, height)
        if not src_dc or not bmp:
            return None
        gdi32.SelectObject(src_dc, bmp)
        PW_RENDERFULLCONTENT = 2
        user32.PrintWindow(hwnd, src_dc, PW_RENDERFULLCONTENT)

        class BITMAPINFOHEADER(ctypes.Structure):
            _fields_ = [
                ("biSize", wintypes.DWORD),
                ("biWidth", ctypes.c_long),
                ("biHeight", ctypes.c_long),
                ("biPlanes", wintypes.WORD),
                ("biBitCount", wintypes.WORD),
                ("biCompression", wintypes.DWORD),
                ("biSizeImage", wintypes.DWORD),
                ("biXPelsPerMeter", ctypes.c_long),
                ("biYPelsPerMeter", ctypes.c_long),
                ("biClrUsed", wintypes.DWORD),
                ("biClrImportant", wintypes.DWORD),
            ]

        class BITMAPINFO(ctypes.Structure):
            _fields_ = [("bmiHeader", BITMAPINFOHEADER)]

        bmi = BITMAPINFO()
        bmi.bmiHeader.biSize = ctypes.sizeof(BITMAPINFOHEADER)
        bmi.bmiHeader.biWidth = width
        bmi.bmiHeader.biHeight = -height
        bmi.bmiHeader.biPlanes = 1
        bmi.bmiHeader.biBitCount = 32
        buf = ctypes.create_string_buffer(width * height * 4)
        gdi32.GetDIBits(src_dc, bmp, 0, height, buf, ctypes.byref(bmi), 0)
        arr = np.frombuffer(buf, dtype=np.uint8).reshape((height, width, 4))
        # Keep BGR channel order consistent with OpenCV & video preprocessor
        return arr[:, :, :3].copy()
    finally:
        if bmp:
            gdi32.DeleteObject(bmp)
        if src_dc:
            gdi32.DeleteDC(src_dc)
        user32.ReleaseDC(hwnd, hwnd_dc)
