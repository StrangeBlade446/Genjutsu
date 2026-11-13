from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

from backend.uploads.validation import MediaValidationError


def ffmpeg_bin() -> str:
    found = shutil.which("ffmpeg")
    if found:
        return found
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as exc:  # noqa: BLE001
        raise MediaValidationError(
            "FFmpeg is not installed. Install FFmpeg or the imageio-ffmpeg package."
        ) from exc


def ffprobe_bin() -> str:
    found = shutil.which("ffprobe")
    if found:
        return found
    ffmpeg = Path(ffmpeg_bin())
    candidate = ffmpeg.with_name("ffprobe.exe" if ffmpeg.suffix.lower() == ".exe" else "ffprobe")
    if candidate.exists():
        return str(candidate)
    raise MediaValidationError("FFprobe is not available.")


def probe_media(path: Path, timeout: int = 30) -> dict:
    cmd = [
        ffprobe_bin(),
        "-v",
        "error",
        "-show_format",
        "-show_streams",
        "-of",
        "json",
        str(path),
    ]
    try:
        completed = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
            creationflags=_no_window_flags(),
        )
    except subprocess.TimeoutExpired as exc:
        raise MediaValidationError("Media probe timed out.") from exc
    if completed.returncode != 0:
        raise MediaValidationError("Unable to inspect media file.")
    try:
        payload = json.loads(completed.stdout or "{}")
    except json.JSONDecodeError as exc:
        raise MediaValidationError("Invalid media metadata.") from exc
    fmt = payload.get("format") or {}
    duration = float(fmt.get("duration") or 0)
    streams = payload.get("streams") or []
    has_video = any(s.get("codec_type") == "video" for s in streams)
    has_audio = any(s.get("codec_type") == "audio" for s in streams)
    return {
        "duration_seconds": duration,
        "has_video": has_video,
        "has_audio": has_audio,
        "format_name": fmt.get("format_name"),
        "size_bytes": int(fmt.get("size") or path.stat().st_size),
    }


def _no_window_flags() -> int:
    try:
        import subprocess as sp

        return getattr(sp, "CREATE_NO_WINDOW", 0)
    except Exception:  # noqa: BLE001
        return 0
