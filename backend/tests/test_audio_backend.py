from __future__ import annotations

import struct
import subprocess
import wave
from pathlib import Path

import numpy as np
import pytest

from backend.config import load_settings
from backend.detectors.audio.preprocess import is_silence, load_mono_pcm, resample_linear, window_audio
from backend.detectors.model_registry import ModelRegistry
from backend.detectors.runtime import InferenceRuntime
from backend.media_probe import ffmpeg_bin
from backend.uploads.validation import MediaValidationError


def _write_pcm16_wav(path: Path, samples: np.ndarray, sr: int = 16000) -> None:
    clipped = np.clip(samples, -1.0, 1.0)
    pcm = (clipped * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def test_registry_discovers_cached_models():
    settings = load_settings()
    reg = ModelRegistry(settings)
    cards = {c["id"]: c for c in reg.list_cards()}
    assert cards["whisper_tiny_en"]["installed"] is True
    assert cards["temporal_face_consistency"]["installed"] is True
    assert "modality" in cards["whisper_tiny_en"]
    assert "size_mb" in cards["whisper_tiny_en"]


def test_audio_load_formats_and_corrupt(tmp_path: Path):
    sr = 22050
    t = np.linspace(0, 1.2, int(sr * 1.2), endpoint=False)
    tone = (0.25 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)

    wav_path = tmp_path / "tone.wav"
    _write_pcm16_wav(wav_path, tone, sr=sr)

    loaded, out_sr = load_mono_pcm(wav_path, sample_rate=16000)
    assert out_sr == 16000
    assert loaded.dtype == np.float32
    assert abs(loaded.size - 19200) <= 64

    # Convert to .m4a and .mp3 via ffmpeg to verify non-WAV container decoding
    m4a_path = tmp_path / "tone.m4a"
    mp3_path = tmp_path / "tone.mp3"
    subprocess.run([ffmpeg_bin(), "-y", "-i", str(wav_path), "-c:a", "aac", str(m4a_path)], capture_output=True, check=True)
    subprocess.run([ffmpeg_bin(), "-y", "-i", str(wav_path), str(mp3_path)], capture_output=True, check=True)

    m4a_wave, m4a_sr = load_mono_pcm(m4a_path, sample_rate=16000)
    mp3_wave, mp3_sr = load_mono_pcm(mp3_path, sample_rate=16000)
    assert m4a_sr == 16000 and m4a_wave.size > 8000
    assert mp3_sr == 16000 and mp3_wave.size > 8000

    # Corrupted file raises clean MediaValidationError
    bad_path = tmp_path / "corrupt.wav"
    bad_path.write_bytes(b"corrupt_header_not_audio_" + struct.pack("<I", 999999))
    with pytest.raises(MediaValidationError):
        load_mono_pcm(bad_path, sample_rate=16000)


def test_audio_inference_handles_resampling_short_and_silence():
    settings = load_settings()
    reg = ModelRegistry(settings)
    rt = InferenceRuntime(reg)
    cards = {c["id"]: c for c in reg.list_cards()}
    if not cards["wav2vec2_deepfake_v2"]["installed"]:
        pytest.skip("wav2vec2_deepfake_v2 not cached locally")

    rt.load("wav2vec2_deepfake_v2")

    # 1) 44100 Hz input auto-resamples without failing
    w44 = (0.2 * np.sin(2 * np.pi * 220 * np.linspace(0, 1.5, 66150))).astype(np.float32)
    res44 = rt.infer_audio_windows([w44], 44100)
    w2v = next(r for r in res44 if r.model_id == "wav2vec2_deepfake_v2")
    assert w2v.status == "ok"
    assert w2v.raw_score is not None and 0.0 <= w2v.raw_score <= 1.0
    assert w2v.latency_ms is not None and w2v.latency_ms >= 0.0

    # 2) Very short recording (0.01s = 160 samples) pads safely instead of crashing Conv1d
    w_short = (0.15 * np.sin(2 * np.pi * 300 * np.linspace(0, 0.01, 160))).astype(np.float32)
    res_short = rt.infer_audio_windows([w_short], 16000)
    w2v_short = next(r for r in res_short if r.model_id == "wav2vec2_deepfake_v2")
    assert w2v_short.status == "ok"

    # 3) Silence gate skips inference before calling model
    silent = np.zeros(16000, dtype=np.float32)
    assert is_silence(silent) is True

    # 4) Missing AASIST remains honestly unavailable (not simulated)
    aasist = next(r for r in res44 if r.model_id == "aasist_asvspoof2019")
    assert aasist.status == "unavailable"
    assert aasist.raw_score is None


def test_whisper_transcribes_and_handles_non_16k():
    settings = load_settings()
    reg = ModelRegistry(settings)
    rt = InferenceRuntime(reg)
    cards = {c["id"]: c for c in reg.list_cards()}
    if not cards["whisper_tiny_en"]["installed"]:
        pytest.skip("whisper_tiny_en not cached locally")
    rt.load("whisper_tiny_en")
    w48 = np.zeros(48000, dtype=np.float32)
    tr = rt.transcribe(w48, 48000)
    assert tr["status"] == "ok"
    assert tr["text"] == ""
