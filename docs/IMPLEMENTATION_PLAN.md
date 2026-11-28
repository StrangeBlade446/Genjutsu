# Genjutsu V2 — Implementation Plan & Milestones

1. **Stage 1 & 2 — Repository Audit & Protected Baseline:** Recorded SHA-256 baseline (`docs/LANDING_BASELINE.json`) for all 15 landing-page, canvas, CSS, and asset files; configured `.gitignore` and `dev/genjutsu-complete-integration`.
2. **Stage 3A — Audio Backend Repair:** Added PyAV/FFmpeg multi-format audio loader (`preprocess.py`), non-16kHz resampling & padding in `runtime.py`, and HuggingFace local cache resolution (`model_registry.py`).
3. **Stage 3B — Video Backend & Pipeline Repair:** Resolved `AnalysisPipeline` `build_state` mismatch, eliminated temp folder leaks on validation errors, cached Haar cascades, and added multi-face + blank-frame gating.
4. **Stage 3C — Live Capture Repair & Audit:** Fixed BGR->RGB channel inversion in `MonitorController` & `_grab_window`, repaired WASAPI loopback (`get_microphone(..., include_loopback=True)`), added GDI resource cleanup and headless session honesty (`docs/BACKEND_AUDIT.md`).
5. **Stage 4A & 4B — Vault (Module G) & Core (Module H):** Built DPAPI-protected `VaultCrypto` + WAL `VaultStore`, read-only Windows SID lookup, `EventBus`, `ScopeManager` (default OFF), and isolated `CoreOrchestrator`.
6. **Stage 5 & 6 — Scoped Vision & Echo API:** Wired `/api/core/*`, `/api/scope/*`, and `/api/vault/*` into `backend/app.py`; enforced source scoping on `/api/monitor/start`, `Hub.on_frame`, and `Hub.on_audio`.
7. **Stage 7 — Cadence (Module C):** Built zero-plaintext keystroke/pointer kinematics & diagonal Mahalanobis verification (`backend/cadence/`, `/api/cadence/*`).
8. **Stage 8 — Sentinel (Module E):** Built `wevtutil qe Security` XML logon analyzer & read-only process/network/persistence inspection (`backend/sentinel/`, `/api/sentinel/*`).
9. **Stage 9 & 10 — Sense (Module D) & Shield (Module F):** Built rule/sensitivity wrapper + 4-domain Shield correlator (`/api/sense/*`, `/api/shield/*`).
10. **Stage 11 & 12 — Unified 10-Page UI & Desktop Wrapper:** Unified Obsidian Dark / Porcelain Light workspace across all 10 functional routes behind untouched radial/sidebar nav; enhanced `electron/main.cjs`.
11. **Stage 13 & 14 — E2E Verification & Documentation:** Completed end-to-end FastAPI test workflows (`test_e2e_workflows.py`) and complete documentation suite.
