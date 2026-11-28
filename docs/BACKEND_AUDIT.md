# GENJUTSU — Backend Detection Audit & Calibration Report

**Audit Date:** 2026-11-28  
**Host Runtime:** Windows 11/10 x64 (`The-Thousand-Sunny`), Python 3.11.9, PyTorch `2.14.1+cpu` (CUDA available: `False`), Transformers `5.20.0`, OpenCV `4.14.0`, `faster-whisper`, `av==18.1.0`, `mss==10.2.0`, `SoundCard==0.4.6`.

---

## 1. Executive Summary of Existing Detection Backends

Three existing detection pipelines were audited with real model weights cached locally in the Hugging Face hub cache (excluded from Git via `.gitignore`):

| Subsystem | Registered Engines | Execution Device | Observed Latency | Baseline Status | Post-Repair Status |
|---|---|---|---|---|---|
| **Audio Spoof & ASR** | `wav2vec2_deepfake_v2`, `whisper_tiny_en` (`wav2vec2_xlsr_asvspoof` optional, `aasist_asvspoof2019` unavailable) | CPU (`torch 2.14.1+cpu`) | ~0.71s per 4s window (Wav2Vec2); ~1.3s load (Whisper) | Failed on non-16kHz input, `.m4a` decode (`soundfile` absent), registry missed HF cache | **Repaired & Verified** (`test_audio_backend.py`: 4/4 passed) |
| **Video Deepfake** | `vit_deepfake_v2` (`vit_real_vs_fake` optional, `temporal_face_consistency` heuristic, `xception_ffpp` unavailable) | CPU | ~0.79s/frame (real MP4); ~0.49s load | `AnalysisPipeline` crashed (`build_state()` TypeError); blank frames evaluated; single-face only; temp leak on validation failure | **Repaired & Verified** (`test_video_backend.py`: 3/3 passed) |
| **On-Screen Capture** | `MonitorController` (`mss` GDI/BitBlt + Win32 `PrintWindow` + WASAPI loopback) | CPU + Win32 | 200–750ms configurable sampling | RGB/BGR channel inversion bug; `speaker.recorder()` AttributeError crashed WASAPI audio; GDI handle leak risk | **Repaired & Verified** (`test_capture_backend.py`: 3/3 passed) |

---

## 2. Detailed Module Findings & Repairs

### 2.1 Audio Detection Backend (`backend/detectors/audio/preprocess.py`, `runtime.py`, `model_registry.py`)

- **Model Weights Verified:**
  - `MelodyMachine/Deepfake-audio-detection-V2` (`wav2vec2_deepfake_v2`, 360.78 MB `model.safetensors`, labels `{0: 'fake', 1: 'real'}`).
  - `Systran/faster-whisper-tiny` (`whisper_tiny_en`, CTranslate2 int8).
  - `aasist_asvspoof2019` (`SpeechAntiSpoofingBenchmarks/AASIST`): Network definition exists in `backend/detectors/audio/aasist_net.py`, weights are NOT bundled (`unavailable`, never fabricated).
- **Defects Identified & Fixed:**
  1. **`soundfile` missing / `.m4a` incompatibility:** `load_mono_pcm` previously imported `soundfile` exclusively. Added automatic PyAV (`av`) resampled mono decoding + FFmpeg/stdlib `wave` fallback supporting `.wav`, `.mp3`, `.m4a`, `.flac`, `.ogg`, `.mp4`, raising clean `MediaValidationError` on corrupted files.
  2. **Non-16kHz Sample Rate Crash:** Passing `44100 Hz` or `48000 Hz` waveforms caused `Wav2Vec2FeatureExtractor` to raise `ValueError`. Fixed `_infer_wav2vec` and `transcribe` to automatically call `resample_linear(..., target_sr)` and zero-pad short clips (<1600 samples) safely.
  3. **HF Cache Discovery Gap:** `ModelRegistry.refresh_installed()` scanned only `models/hub`, reporting `weights_missing` even when models were cached in `~/.cache/huggingface/hub`. Fixed `_hf_cache_roots()` to inspect `HF_HUB_CACHE`, `HF_HOME`, and `~/.cache/huggingface/hub` with snapshot weight verification.
  4. **Segment-Level & Latency Tracking:** Added per-window timestamps/scores (`segments`) and `latency_ms` to `DetectorResult`.
- **Empirical Calibration & Limitations:**
  - Real smartphone outdoor/ambient MP4 tracks (`PXL_20260510_182301919.mp4` RMS `0.0036`, `PXL_20260517_052558779.mp4` RMS `0.0634`, etc.) yielded `wav2vec2_deepfake_v2` scores of `0.963–1.0` when non-speech ambient wind/music entered the window. This confirms the documented `configs/models.yaml` warning: *Wav2Vec2 V2 is trained on speech corpora; background music, non-speech noise, and codec shifts elevate false-positive spoof scores and scores are NOT calibrated probabilities.*
  - Silence gating (`rms < 0.008`) successfully bypasses silent frames (`0.0036` RMS skipped cleanly by `pipeline.py`).

### 2.2 Video Detection Backend (`backend/detectors/video/preprocess.py`, `runtime.py`, `pipeline.py`, `state.py`)

- **Model Weights Verified:**
  - `prithivMLmods/Deep-Fake-Detector-v2-Model` (`vit_deepfake_v2`, 327.32 MB `model.safetensors`, labels `{0: 'Realism', 1: 'Deepfake'}`).
  - `temporal_face_consistency`: OpenCV Farneback optical flow + frame difference (`0.1-heuristic`, untuned).
  - `xception_ffpp`: Optional local checkpoint `models/xception_ffpp.pth` (`unavailable` when absent).
- **Defects Identified & Fixed:**
  1. **`AnalysisPipeline.analyse_file` `TypeError`:** Called `build_state(self.settings)`, while `build_state()` accepted 0 args. Updated `build_state(settings: Settings | None = None)`.
  2. **Temporary Upload Retention Leak:** `run_analysis()` created `job_dir` and copied files before entering `try...finally`, leaving orphaned temp media on `MediaValidationError`. Moved upload validation & probing inside `try...finally`.
  3. **Blank-Frame False Inference:** Pure black (`std < 2.0`) frames previously ran through ViT returning score `0.5978`. Added uniform-frame gating returning `unable_to_determine` (`"Blank or uniform frames; no visual content to evaluate."`).
  4. **Multi-Face & Per-Frame Provenance:** Added cached Haar cascade singletons (`haarcascade_frontalface_default.xml` + `alt2` fallback), `detect_faces_bgr(max_faces=3)` tracking bounding boxes, face counts, per-face scores, and `latency_ms` in `DetectorResult.segments`.
- **Empirical Calibration & Limitations:**
  - On real Pixel 9a smartphone video clips (`4/4` faces/crops sampled at 1.0 FPS), `vit_deepfake_v2` scored `0.515–0.725` (close to the `0.65` uncalibrated threshold due to mobile compression/motion), while `temporal_face_consistency` scored `1.0` at 1.0 FPS because 1-second temporal spacing creates large optical flow (`mean_flow=5.7 px`) from normal camera/head movement. Fusion correctly refuses to average these incompatible signals and emits `disagreement` when they conflict.

### 2.3 On-Screen Detection Backend (`backend/capture/monitor.py`, `session.py`)

- **Defects Identified & Fixed:**
  1. **BGR vs RGB Channel Swap:** `MonitorController._video_loop` and `_grab_window` applied `[:, :, ::-1]` (BGR->RGB) before passing frames to `runtime.infer_video_frames()`, whose `bgr_to_rgb_resized()` applies `cv2.COLOR_BGR2RGB` — flipping red and blue channels on every live captured frame. Removed the extra reversal so all internal frames stay standard BGR.
  2. **WASAPI Loopback `AttributeError`:** `MonitorController._audio_loop` called `speaker.recorder(...)`, which does not exist on `soundcard._Speaker` (`hasattr(speaker, 'recorder') == False`). Replaced with `sc.get_microphone(speaker.id, include_loopback=True).recorder(...)` (matching `session.py`).
  3. **GDI Handle Safety:** Added `IsIconic(hwnd)` guard and `try...finally` cleanup for `DeleteObject`, `DeleteDC`, and `ReleaseDC` in `_grab_window`.
  4. **Headless/Locked Desktop Honesty:** In non-interactive/locked Windows sessions where GDI `BitBlt` is blocked by the OS (`"Windows graphics function failed... BitBlt"`), `MonitorController` reports a clear degraded state (`"Screen BitBlt unavailable in locked or non-interactive Windows session."`) rather than silently pretending to capture pixels.

---

## 3. Baseline vs Repaired Verification

- **Before repairs:** `AnalysisPipeline` crashed (`TypeError`), `load_mono_pcm` raised `RuntimeError`, 44.1 kHz audio crashed Wav2Vec2, `ModelRegistry` missed all cached HF models, and live WASAPI capture threw `AttributeError`.
- **After repairs:** All 29 backend tests (`pytest -v`) and 0 Ruff errors pass across audio, video, capture, fusion, retention, and financial risk.
