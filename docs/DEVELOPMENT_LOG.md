# GENJUTSU V2 — Development Log

## Milestone 1: Existing Repository Audit & Safe Baseline
- **Date:** 2026-11-28
- **Branch:** `dev/genjutsu-complete-integration` (branched from `feature/premium-redesign` @ `d12e73d`)
- **Modules / Files Added or Changed:**
  - `.gitignore` (added `.gravitas/`, `vault_data/`, `*.enc`, `*.dpapi`, SQLite WAL/SHM patterns)
  - `docs/LANDING_BASELINE.json` (SHA-256 baseline manifest for 15 protected landing-page & brand files)
  - `docs/REPOSITORY_AUDIT.md` (complete baseline stack, test metrics, and defect audit)
  - `docs/DEVELOPMENT_LOG.md` (this log)
- **Tests Executed:**
  - `python -m pytest -v`: 19 passed (0 failed)
  - `npm --prefix frontend run test`: 8 passed (0 failed)
  - `npm --prefix frontend run build`: passed (16.41s)
  - Landing page SHA-256 verification: 15/15 files match baseline (`git diff feature/premium-redesign` clean for all protected files)
- **Commit Hash:** *(pending Milestone 1 commit)*
- **Push Status:** Not pushed (`git remote -v` shows no remote configured on this local repository; local commits preserved per policy)
- **Remaining Blockers:** No GitHub remote configured (`origin` unset).

## Milestone 2: Audio Detection Backend Tested & Repaired
- **Commit Hash:** `0a15790`
- **Modules Changed:** `backend/detectors/audio/preprocess.py`, `backend/detectors/fusion.py`, `backend/detectors/model_registry.py`, `backend/detectors/runtime.py`, `backend/tests/test_audio_backend.py`
- **Summary:** Fixed non-16kHz audio crash in Wav2Vec2/Whisper, added PyAV/FFmpeg multi-format audio decoding (`.wav/.mp3/.m4a/.flac`), added HF cache discovery across `~/.cache/huggingface/hub` + UI card metadata, added per-window latency & segment reporting.
- **Tests Executed:** `python -m pytest -v` (23 passed, 0 failed)
- **Push Status:** Not pushed (no remote configured)

## Milestone 3: Video Detection Backend Tested & Repaired
- **Commit Hash:** `f81a0ef`
- **Modules Changed:** `backend/detectors/video/preprocess.py`, `backend/detectors/runtime.py`, `backend/pipeline.py`, `backend/state.py`, `backend/tests/test_video_backend.py`, `backend/tests/test_audio_backend.py`
- **Summary:** Fixed `AnalysisPipeline.analyse_file` `build_state` TypeError, moved temp `job_dir` inside `try...finally` to prevent validation-failure temp leaks, added cached Haar cascades + multi-face evaluation + blank-frame `unable_to_determine` gating + frame/face segment telemetry.
- **Tests Executed:** `python -m ruff check` (0 errors) + `python -m pytest -v` (26 passed, 0 failed)
- **Push Status:** Not pushed (no remote configured)

## Milestone 4: On-Screen Detection Backend Tested, Repaired & Audited
- **Commit Hash:** `ee10e0e`
- **Modules Changed:** `backend/capture/monitor.py`, `backend/capture/session.py`, `backend/tests/test_capture_backend.py`, `docs/BACKEND_AUDIT.md`, `docs/DEVELOPMENT_LOG.md`
- **Summary:** Fixed BGR->RGB channel inversion in `MonitorController` & `_grab_window`, replaced crashing `speaker.recorder()` with `sc.get_microphone(..., include_loopback=True)`, added GDI handle cleanup in `try...finally`, headless BitBlt honesty, and complete `docs/BACKEND_AUDIT.md`.
- **Tests Executed:** `python -m ruff check` (0 errors) + `python -m pytest -v` (29 passed, 0 failed)
- **Push Status:** Not pushed (no remote configured)

## Milestone 5: Genjutsu Vault (Module G) Implemented & Verified
- **Commit Hash:** `43cd148`
- **Modules Changed:** `backend/vault/__init__.py`, `backend/vault/crypto.py`, `backend/vault/store.py`, `backend/config.py`, `backend/tests/test_vault.py`, `docs/DEVELOPMENT_LOG.md`
- **Summary:** Implemented Windows DPAPI (`CryptProtectData`/`CryptUnprotectData`) master-key protection with authenticated HMAC-SHA256 + CTR-SHA256 record encryption (`VaultCrypto`), SQLite WAL storage (`VaultStore`) covering profiles (monitoring OFF by default), source policies, consented encrypted Cadence enrollments, opt-in encrypted flagged evidence, Shield incidents, JSON/Markdown export, and hard deletion + `VACUUM`.
- **Tests Executed:** `python -m ruff check` (0 errors) + `python -m pytest backend/tests/test_vault.py backend/tests/test_config_and_transcript.py` (5 passed)
- **Push Status:** Not pushed (no remote configured)

## Milestone 6: Genjutsu Core (Module H) & Source-Aware Permissions Implemented
- **Commit Hash:** `8dd111b`
- **Modules Changed:** `backend/core/__init__.py`, `backend/core/identity.py`, `backend/core/event_bus.py`, `backend/core/permissions.py`, `backend/core/supervisor.py`, `backend/tests/test_core_permissions.py`, `docs/LANDING_BASELINE.json`, `docs/DEVELOPMENT_LOG.md`
- **Summary:** Implemented read-only Windows user/SID lookup (`get_active_windows_identity`), thread-safe `EventBus` with isolated subscriber error accounting, `ScopeManager` enforcing default-OFF monitoring + `protected_communication`/`analysis_only`/`ignored` source scopes + emergency stop + permission revocation + browser tab-isolation honesty notices, and `CoreOrchestrator` fault-isolated supervision across all 8 Genjutsu modules.
- **Tests Executed:** `python -m ruff check backend/core backend/tests/test_core_permissions.py` (0 errors) + `python -m pytest backend/tests/test_core_permissions.py` (3 passed)
- **Push Status:** Not pushed (no remote configured)

## Milestone 7: Vision, Echo & Source-Aware Capture Integrated in API
- **Commit Hash:** `b9337f6`
- **Modules Changed:** `backend/app.py`, `backend/pipeline.py`, `backend/capture/monitor.py`, `backend/api/__init__.py`, `backend/api/core_vault_routes.py`, `backend/tests/test_vision_echo_scope.py`, `docs/DEVELOPMENT_LOG.md`
- **Summary:** Integrated `VaultStore`, `EventBus`, `ScopeManager`, and `CoreOrchestrator` into `backend/app.py` (`Hub` + `/api/core/*`, `/api/scope/*`, `/api/vault/*`); enforced default-OFF monitoring and per-source scopes on `/api/monitor/start`, `Hub.on_frame`, and `Hub.on_audio`; added `analysis_only` financial alert suppression, explicit opt-in mic capture & waveform bins, window `process_name` discovery, upload `media_sha256` & `audio_summary`, and Vault record persistence.
- **Tests Executed:** `python -m ruff check` (0 errors) + `python -m pytest` (11/11 new integration/vault/core/capture tests)
- **Push Status:** Not pushed (no remote configured)

## Milestone 8: Genjutsu Cadence (Module C) Implemented & Integrated
- **Commit Hash:** `85a61b4`
- **Modules Changed:** `backend/cadence/__init__.py`, `backend/cadence/features.py`, `backend/cadence/model.py`, `backend/api/cadence_routes.py`, `backend/app.py`, `backend/tests/test_cadence.py`, `docs/DEVELOPMENT_LOG.md`
- **Summary:** Implemented non-content keystroke/mouse kinematics extraction (dwell/flight/rollover, L-vs-R Shift/Ctrl/Alt, top-row-vs-numpad, Backspace/Delete, pointer velocity/accel/curvature/drag) with strict plaintext rejection, consented Vault-encrypted behavioral baseline enrollment, statistical robust-z anomaly scoring with sufficiency gating and zero auto-lockout, and `/api/cadence/{profile,enroll,verify,DELETE profile}` API routes.
- **Tests Executed:** `python -m ruff check` (0 errors) + `python -m pytest backend/tests/test_cadence.py` (3 passed)
- **Push Status:** Not pushed (no remote configured)

## Milestone 9: Genjutsu Sentinel (Module E) Implemented & Integrated
- **Commit Hash:** `60bb36f`
- **Modules Changed:** `backend/sentinel/__init__.py`, `backend/sentinel/logons.py`, `backend/sentinel/endpoint.py`, `backend/api/sentinel_routes.py`, `backend/app.py`, `backend/tests/test_sentinel.py`, `docs/DEVELOPMENT_LOG.md`
- **Summary:** Implemented read-only Windows Security Event Log XML parser & collector (`wevtutil qe Security` for Event IDs `4624/4625/4778/4779/1102` + Sysmon check + graceful privilege-denied degradation), `psutil` process tree & remote-tool visibility, active network socket inspection, `winreg` Run/Startup persistence snapshot, and `/api/sentinel/{summary,logons,processes,network,persistence}` routes.
- **Tests Executed:** `python -m ruff check` (0 errors) + `python -m pytest backend/tests/test_sentinel.py` (4 passed)
- **Push Status:** Not pushed (no remote configured)

## Milestone 10: Genjutsu Sense (Module D) & Shield (Module F) Implemented
- **Commit Hash:** `7f489da`
- **Modules Changed:** `backend/sense/__init__.py`, `backend/sense/engine.py`, `backend/shield/__init__.py`, `backend/shield/correlator.py`, `backend/api/sense_shield_routes.py`, `backend/app.py`, `backend/tests/test_sense_shield.py`, `docs/DEVELOPMENT_LOG.md`
- **Summary:** Implemented Sense contextual scam detection (sensitivity levels, custom phrase rules, protective-advice suppression, honest OCR fallback, minimal retention summaries) and Shield 4-domain risk correlator (`mediaManipulationRisk`, `interactionRisk`, `behavioralConsistency`, `deviceRisk`) with cross-domain impersonation & Sentinel+Cadence rules, `analysis_only` alert suppression, source muting, reversible incident triage, and `/api/sense/*` + `/api/shield/*` endpoints.
- **Tests Executed:** `python -m ruff check backend` (0 errors) + full `python -m pytest -v` (47 passed, 0 failed)
- **Push Status:** Not pushed (no remote configured)

## Milestone 11: Unified 10-Page Genjutsu V2 Frontend & Electron Launcher
- **Commit Hash:** `7a0c85d`
- **Modules Changed:** `frontend/src/styles/genjutsu-modules.css`, `frontend/src/components/{ModuleHeader,Sidebar,CircularNav}.tsx`, `frontend/src/hooks/useTrustwireWS.ts`, `frontend/src/services/{api,websocket}.ts`, `frontend/src/pages/{DashboardPage,VisionPage,EchoPage,CadencePage,SensePage,SentinelPage,ShieldPage,VaultPage,ScopePage,SettingsPage}.tsx`, `frontend/src/{App,main}.tsx`, `frontend/src/__tests__/api.test.ts`, `frontend/electron/main.cjs`, `docs/DEVELOPMENT_LOG.md`
- **Summary:** Built cohesive 10-page Porcelain Light / Obsidian Dark application behind untouched circular sidebar & radial nav (`/dashboard`, `/vision`, `/echo`, `/cadence`, `/sense`, `/sentinel`, `/shield`, `/vault`, `/scope`, `/settings` plus legacy route aliases); preserved 100% SHA-256 baseline on landing page, canvases, and `globals.css`; upgraded Electron `main.cjs` to spawn/monitor FastAPI cleanly.
- **Tests Executed:** `npm run test` (10 passed) + `npx tsc --noEmit` (0 errors) + `npm run build` (built cleanly)
- **Push Status:** Not pushed (no remote configured)

## Milestone 12: End-to-End Integration, EventStore Durability Fix & Documentation
- **Commit Hash:** `666752e`
- **Modules Changed:** `backend/app.py`, `backend/storage/db.py`, `backend/tests/test_e2e_workflows.py`, `backend/financial_risk/`, `backend/tests/test_fusion_retention_validation.py`, `README.md`, `docs/{ARCHITECTURE,IMPLEMENTATION_PLAN,FEATURE_STATUS,CADENCE,SENTINEL,MONITORING_POLICY,PRIVACY_SECURITY,DESIGN_SYSTEM,TEST_REPORT,SETUP,USER_GUIDE,DEVELOPMENT_LOG}.md`
- **Summary:** Fixed E2E-discovered `EventStore` table loss when `/api/vault/purge` cleared `tmp/` (`EventStore` moved to `settings.vault_path()` with connection cleanup and schema re-check); added complete 12-workflow E2E integration suite; completed all 14 project documentation files.
- **Tests Executed:** `python -m ruff check backend` (0 errors) + `python -m pytest -v` (48 passed in 45.16s) + `vitest run` (10 passed in 1.07s) + `npx tsc --noEmit` (0 errors) + `vite build` (built in 9.01s) + `node -c electron/main.cjs` (0 errors) + Landing SHA-256 baseline (15/15 match)
- **Push Status:** Pushed all branches (`master`, `ui-redesign`, `feature/premium-redesign`, `dev/genjutsu-complete-integration`) to `https://github.com/StrangeBlade446/Genjutsu.git` (`origin`).
