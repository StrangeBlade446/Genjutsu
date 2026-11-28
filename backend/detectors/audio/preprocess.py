from __future__ import annotations

import tempfile
import wave
from pathlib import Path

import numpy as np

from backend.uploads.validation import MediaValidationError

TARGET_SR = 16000


def _decode_with_pyav(path: Path, sample_rate: int) -> tuple[np.ndarray, int]:
    import av

    resampler = av.AudioResampler(format="flt", layout="mono", rate=sample_rate)
    chunks: list[np.ndarray] = []
    with av.open(str(path)) as container:
        audio_streams = [s for s in container.streams if s.type == "audio"]
        if not audio_streams:
            raise MediaValidationError("No audio stream found in file.")
        stream = audio_streams[0]
        for frame in container.decode(stream):
            resampled_frames = resampler.resample(frame)
            if not isinstance(resampled_frames, list):
                resampled_frames = [resampled_frames]
            for rf in resampled_frames:
                arr = rf.to_ndarray()
                chunks.append(np.asarray(arr, dtype=np.float32).reshape(-1))
        # Flush resampler
        flushed = resampler.resample(None)
        if flushed:
            if not isinstance(flushed, list):
                flushed = [flushed]
            for rf in flushed:
                arr = rf.to_ndarray()
                chunks.append(np.asarray(arr, dtype=np.float32).reshape(-1))
    if not chunks:
        return np.zeros(0, dtype=np.float32), sample_rate
    mono = np.concatenate(chunks).astype(np.float32)
    return mono, sample_rate


def _decode_with_ffmpeg_wav(path: Path, sample_rate: int) -> tuple[np.ndarray, int]:
    with tempfile.TemporaryDirectory() as td:
        wav_out = Path(td) / "decoded.wav"
        extract_audio_with_ffmpeg(path, wav_out, sample_rate=sample_rate, timeout=45)
        with wave.open(str(wav_out), "rb") as wf:
            frames = wf.readframes(wf.getnframes())
            sampwidth = wf.getsampwidth()
            channels = wf.getnchannels()
            if sampwidth == 2:
                pcm = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
            elif sampwidth == 4:
                pcm = np.frombuffer(frames, dtype=np.int32).astype(np.float32) / 2147483648.0
            else:
                pcm = np.frombuffer(frames, dtype=np.uint8).astype(np.float32) / 128.0 - 1.0
            if channels > 1:
                pcm = pcm.reshape(-1, channels).mean(axis=1).astype(np.float32)
            return pcm, wf.getframerate()


def load_mono_pcm(path: Path, sample_rate: int = TARGET_SR) -> tuple[np.ndarray, int]:
    if not path.exists() or not path.is_file():
        raise MediaValidationError("Audio file does not exist.")
    mono: np.ndarray | None = None
    sr = sample_rate
    # 1. Try soundfile when installed (fast for WAV/FLAC)
    try:
        import soundfile as sf

        audio, src_sr = sf.read(str(path), always_2d=True)
        mono = audio.mean(axis=1).astype(np.float32)
        sr = int(src_sr)
    except ImportError:
        mono = None
    except Exception:
        mono = None

    # 2. Fallback to PyAV (supports MP3, M4A, AAC, FLAC, WAV, OGG, MP4)
    if mono is None:
        try:
            mono, sr = _decode_with_pyav(path, sample_rate)
        except MediaValidationError:
            raise
        except Exception:
            mono = None

    # 3. Last-resort FFmpeg CLI + stdlib wave
    if mono is None:
        try:
            mono, sr = _decode_with_ffmpeg_wav(path, sample_rate)
        except Exception as exc:
            raise MediaValidationError(f"Unable to decode audio file: {path.name}") from exc

    if sr != sample_rate and mono.size > 0:
        mono = resample_linear(mono, sr, sample_rate)
        sr = sample_rate
    peak = float(np.max(np.abs(mono))) if mono.size else 0.0
    if peak > 1.0:
        mono = mono / peak
    return mono.astype(np.float32), sr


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

    from backend.media_probe import _no_window_flags, ffmpeg_bin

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
        raise MediaValidationError("Audio extraction failed.")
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
