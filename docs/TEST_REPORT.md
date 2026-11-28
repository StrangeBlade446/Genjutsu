# Genjutsu V2 — Test & Verification Report

## Verified Toolchain Checks (Executed 2026-11-28)

| Check Command | Scope | Result | Timing / Metrics |
| :--- | :--- | :--- | :--- |
| `python -m ruff check backend` | All Python backend packages & tests | **PASS (0 errors)** | Clean across all files |
| `python -m pytest -v` | 13 test modules (unit + real weights + real host + FastAPI E2E) | **48 passed, 0 failed** | `45.16s` |
| `npm run test` (`vitest run`) | `frontend/src/__tests__/api.test.ts` | **10 passed, 0 failed** | `1.07s` |
| `npx tsc --noEmit` | Full TypeScript strict compilation | **PASS (0 errors)** | Clean |
| `npm run build` (`tsc -b && vite build`) | Production React bundle (11 code-split routes) | **PASS** | `9.01s`, `2044` modules |
| `node -c electron/main.cjs` | Electron desktop wrapper syntax & startup harness | **PASS (exit 0)** | Valid CommonJS |
| Landing Page SHA-256 Parity Check | 15 protected files vs `docs/LANDING_BASELINE.json` | **15 / 15 MATCH** | Zero modifications |

## Test Suite Breakdown (`48/48` Backend + `10/10` Frontend)

- `backend/tests/test_audio_backend.py` (4 passed): WAV/M4A multi-format decoding, corrupt rejection, real `Wav2Vec2 Deepfake v2` + `Whisper tiny.en` inference, 44.1 kHz resampling.
- `backend/tests/test_cadence.py` (3 passed): Consent gate, zero-plaintext field rejection, same-owner consistency vs handedness/numpad shift anomaly scoring, API roundtrip.
- `backend/tests/test_capture_backend.py` (3 passed): Window handle lookup, GDI/PrintWindow & MSS source mocking, BGR channel preservation, WASAPI loopback initialization.
- `backend/tests/test_config_and_transcript.py` (2 passed): YAML config overrides & transcript sliding windows.
- `backend/tests/test_core_permissions.py` (3 passed): Default-OFF monitoring, `PROTECTED_COMMUNICATION`/`ANALYSIS_ONLY`/`IGNORED`, password manager exclusion, emergency stop & isolation boundary, real Windows identity SID lookup.
- `backend/tests/test_e2e_workflows.py` (1 passed): End-to-end verification across health, Observatory, Scope gating, Echo upload waveform, Vision upload + opt-in evidence Vault storage, Cadence enroll/verify, Sentinel telemetry, Sense scam rules, Shield correlation/triage, JSON export, revocation, and purge.
- `backend/tests/test_financial_risk.py` (7 passed): Financial coercion rules, protective speech clearing, severity escalation.
- `backend/tests/test_fusion_retention_validation.py` (10 passed): Agreement fusion semantics, <= 900s retention expiry, magic-byte upload checks.
- `backend/tests/test_sense_shield.py` (3 passed): Custom rules, `analysis_only` alert suppression, 4-domain Shield independence, impersonation & Sentinel+Cadence correlations, reversible triage & source muting.
- `backend/tests/test_sentinel.py` (4 passed): `wevtutil qe Security` XML parsing (`4624/4625/4778/4779/1102`), privilege-denial honest degradation, real host `psutil`/socket/`winreg` summary & HTTP routes.
- `backend/tests/test_vault.py` (3 passed): Windows DPAPI `CryptProtectData` roundtrip, AAD/ciphertext tamper failure, encrypted enrollments, opt-in evidence, JSON/Markdown export, `VACUUM` purge.
- `backend/tests/test_video_backend.py` (3 passed): Synthetic & recorded `.mp4` frame sampling, Haar multi-face evaluation, blank-frame `unable_to_determine` gating, temp cleanup.
- `backend/tests/test_vision_echo_scope.py` (2 passed): Scoped capture enforcement, browser tab-isolation notice, `analysis_only` financial alert suppression, Echo waveform persistence.
