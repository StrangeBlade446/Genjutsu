# GENJUTSU — Repository Audit & Safe Baseline

**Audit Timestamp:** 2026-11-28  
**Base Branch:** `feature/premium-redesign` (`d12e73d`)  
**Development Branch:** `dev/genjutsu-complete-integration`  
**Host Environment:** Windows (Administrator / `The-Thousand-Sunny`), Python 3.11.9, PyTorch 2.14.1+cpu (CUDA: False), Transformers 5.20.0, OpenCV 4.14.0, Node.js + Vite 6.0.6, Electron 45.3.2.

---

## 1. Repository Stack & Entry Points

| Layer | Technology | Entry Point | Status |
|---|---|---|---|
| **Backend API** | FastAPI + Uvicorn + Pydantic v2 | `backend/app.py:create_app` (via `launch.py`), legacy `backend/main.py:app` | **Split/Broken** (`app.py` and `main.py` diverge; `AnalysisPipeline` fails on file upload) |
| **ML Inference** | PyTorch CPU, Transformers, `faster-whisper`, OpenCV Haar + Farneback | `backend/detectors/runtime.py`, `model_registry.py`, `fusion.py` | **Partial** (`faster-whisper-tiny` cached; HuggingFace cache path mismatch; ViT/Wav2Vec2 weights missing locally) |
| **Screen & Audio Capture** | `mss` (GDI/BitBlt), Win32 `PrintWindow`, `soundcard` WASAPI loopback | `backend/capture/monitor.py`, `backend/capture/session.py` | **Defects Found** (RGB/BGR channel swap in `monitor.py`; `speaker.recorder()` AttributeError) |
| **Financial / Scam Engine** | Deterministic regex & negation-aware rules | `backend/financial_risk/engine.py` | **Working** (7 unit tests pass) |
| **Privacy & Storage** | Ephemeral `RetentionManager` (900s cap), SQLite `EventStore` | `backend/privacy/retention.py`, `backend/storage/db.py` | **Working with defect** (`pipeline.py` leaks `job_dir` if `validate_upload`/`probe_media` raises) |
| **Frontend UI** | React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3.4, Motion 14, GSAP, Three.js | `frontend/src/App.tsx`, `LandingPage.tsx`, `CircularNav.tsx`, `Sidebar.tsx` | **Mixed** (Landing page polished & protected; inner pages have mixed dark/light theme & missing V2 modules) |
| **Desktop Shell** | Electron 45.3.2 | `frontend/electron/main.cjs` | **Minimal stub** (does not yet spawn Python backend) |

---

## 2. Baseline Verification Metrics (Before Modifications)

- **Backend `pytest` (`backend/tests/`):** 19 collected, **19 passed** (`test_config_and_transcript.py`: 2, `test_financial_risk.py`: 7, `test_fusion_retention_validation.py`: 10).
- **Frontend `vitest` (`frontend/src/__tests__/api.test.ts`):** 1 file, **8 passed**.
- **Frontend Production Build (`npm --prefix frontend run build`):** Succeeded in 16.41s (`dist/` generated cleanly).
- **`ruff check backend`:** 14 lint issues identified in baseline backend code.

---

## 3. Verified Baseline Defects & Gaps

1. **`backend/pipeline.py` `AnalysisPipeline.analyse_file` Crash:** Calls `build_state(self.settings)`, but `backend/state.py:build_state()` accepts 0 parameters (`TypeError` on `/api/analyze`).
2. **`backend/pipeline.py` Temp Leak:** `job_dir` is created and uploaded file copied before `try...finally`, leaving orphaned files on disk when `validate_upload` or `probe_media` raises `MediaValidationError`.
3. **`backend/capture/monitor.py` Channel Swap Bug:** `_video_loop` and `_grab_window` reverse BGRA->BGR->RGB (`[:, :, ::-1]`), while `backend/detectors/video/preprocess.py` expects BGR and applies `cv2.COLOR_BGR2RGB`, flipping R and B channels for live ViT frames.
4. **`backend/capture/monitor.py` Audio Loopback Bug:** Calls `speaker.recorder(...)`, whereas `soundcard._Speaker` has `hasattr(sp, 'recorder') == False`; requires `sc.get_microphone(speaker.id, include_loopback=True)`.
5. **`backend/detectors/model_registry.py` Cache Discovery Gap:** Only scans `models/hub`, ignoring the active Hugging Face cache (`~/.cache/huggingface/hub` / `HF_HOME`) where `Systran/faster-whisper-tiny` is already stored.
6. **Backend Route Divergence:** `backend/app.py` serves the UI contract (`/api/analyze`, `/api/monitor/start`, `/api/monitor/stop`, `/api/capture/sources`, `/api/settings`, `/api/financial/preview`, `/ws`) while `backend/main.py` exposes older endpoints (`/api/analyse`, `/api/monitor`, `/ws/live`).
7. **Missing Genjutsu V2 Modules:**
   - **Cadence** (keystroke/mouse behavioral enrollment & verification) — absent.
   - **Sentinel** (Windows logon/session/process/network/RDP/persistence inspection) — absent (Windows Security Event Log `wevtutil qe Security` verified accessible on this host; Sysmon not installed).
   - **Sense** (expanded multi-source social-engineering & optional OCR engine) — partial (`financial_risk` only).
   - **Shield** (4-domain correlation without blind score averaging) — absent.
   - **Vault** (DPAPI-encrypted local storage for profiles & approved evidence) — absent (only plain SQLite `EventStore` exists).
   - **Core & Source-Aware Scope** (OFF by default, `PROTECTED COMMUNICATION` / `ANALYSIS ONLY` / `IGNORED`, browser limitation handling, isolated health supervisor) — partial.

---

## 4. Landing Page Preservation Manifest

Baseline SHA-256 checksums for all immutable landing-page and branding files are recorded in `docs/LANDING_BASELINE.json`. No landing-page files were modified during audit.
