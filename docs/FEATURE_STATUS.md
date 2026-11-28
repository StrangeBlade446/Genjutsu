# Genjutsu V2 — Feature Status Matrix

| Subsystem / Capability | Status | Verification Evidence | Honest Limitations & Scope Notes |
| :--- | :--- | :--- | :--- |
| **Vault DPAPI Crypto & SQLite Store** | Implemented & Tested | `backend/tests/test_vault.py` (Windows DPAPI verified) | Non-Windows hosts fall back cleanly with warning banner |
| **Core Identity, EventBus & ScopeManager** | Implemented & Tested | `backend/tests/test_core_permissions.py` | Browser windows cannot isolate background tabs |
| **Vision (Image / Video Deepfake & Capture)** | Implemented & Tested | `test_video_backend.py`, `test_capture_backend.py` | GDI/BitBlt capture fails cleanly when desktop locked/headless |
| **Echo (Audio Deepfake, Waveform & Loopback/Mic)** | Implemented & Tested | `test_audio_backend.py`, `test_vision_echo_scope.py` | Wav2Vec2 scores can be sensitive on non-speech noise |
| **Cadence (Consented Keystroke & Mouse Biometrics)** | Implemented & Tested | `backend/tests/test_cadence.py` | Requires >= 30 key events to enroll; strictly non-punitive |
| **Sense (Financial Coercion & Scam Rules)** | Implemented & Tested | `test_financial_risk.py`, `test_sense_shield.py` | Image OCR degrades honestly without optional `winsdk` |
| **Sentinel (Windows Logons, Processes, Sockets, Run)** | Implemented & Tested | `backend/tests/test_sentinel.py` (real host run) | Security Event Log degrades cleanly if privilege denied; Sysmon optional |
| **Shield (4-Domain Correlation & Triage)** | Implemented & Tested | `test_sense_shield.py`, `test_e2e_workflows.py` | Uses statistical + rule-based correlation |
| **10-Page React + Vite Frontend** | Built & Tested | `npm run test` (10 passed), `tsc -b && vite build` | Protected Landing Page preserved 100% unchanged |
| **Windows Electron Desktop Wrapper** | Updated & Built | `frontend/electron/main.cjs` spawns/stops Uvicorn | NSIS `.exe` packager not configured in `package.json` |
