from __future__ import annotations

from pathlib import Path

import numpy as np

TARGET_SR = 16000


def load_mono_pcm(path: Path, sample_rate: int = TARGET_SR) -> tuple[np.ndarray, int]:
    try:
        import soundfile as sf
    except ImportError as exc:  # pragma: no cover
        raise RuntimeError("soundfile is not installed.") from exc
    audio, sr = sf.read(str(path), always_2d=True)
    mono = audio.mean(axis=1).astype(np.float32)
    if sr != sample_rate:
        mono = resample_linear(mono, sr, sample_rate)
        sr = sample_rate
    peak = float(np.max(np.abs(mono))) if mono.size else 0.0
    if peak > 1.0:
        mono = mono / peak
    return mono, sr


def resample_linear(wave: np.ndarray, src_sr: int, dst_sr: int) -> np.ndarray:
    if src_sr == dst_sr or wave.size == 0:
        return wave.astype(np.float32)
    duration = wave.size / float(src_sr)
    dst_n = max(1, int(round(duration * dst_sr)))
    x_old = np.linspace(0.0, 1.0, num=wave.size, endpoint=False)
    x_new = np.linspace(0.0, 1.0, num=dst_n, endpoint=False)
    return np.interp(x_new, x_old, wave).astype(np.float32)


def extract_audio_with_ffmpeg(src: Path, dst: Path, sample_rate: int = TARGET_SR, timeout: int = 60) -> Path:
    import subprocess

    from backend.media_probe import ffmpeg_bin, _no_window_flags

    dst.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg_bin(),
        "-y",
        "-i",
        str(src),
        "-ac",
        "1",
        "-ar",
        str(sample_rate),
        "-vn",
        str(dst),
    ]
    completed = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        timeout=timeout,
        check=False,
        creationflags=_no_window_flags(),
    )
    if completed.returncode != 0 or not dst.exists():
        raise RuntimeError("Audio extraction failed.")
    return dst


def window_audio(wave: np.ndarray, sample_rate: int, seconds: float = 4.0) -> list[np.ndarray]:
    if wave.size == 0:
        return []
    win = max(1, int(seconds * sample_rate))
    if wave.size <= win:
        return [pad_or_trim(wave, win)]
    hops = max(1, win // 2)
    out = []
    start = 0
    while start < wave.size:
        chunk = wave[start : start + win]
        if chunk.size < win * 0.4 and out:
            break
        out.append(pad_or_trim(chunk, win))
        start += hops
        if len(out) >= 16:
            break
    return out


def pad_or_trim(wave: np.ndarray, length: int) -> np.ndarray:
    if wave.size >= length:
        return wave[:length]
    out = np.zeros(length, dtype=np.float32)
    out[: wave.size] = wave
    return out


def is_silence(wave: np.ndarray, rms_threshold: float = 0.008) -> bool:
    if wave.size == 0:
        return True
    rms = float(np.sqrt(np.mean(np.square(wave))))
    return rms < rms_threshold
