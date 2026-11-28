# GENJUTSU V2 — Human Trust Firewall

**GENJUTSU** (*Beyond the Human Interface*) is a local-first Windows Human Trust Firewall combining multimodal deepfake detection, conversational social-engineering defense, consented behavioral cadence verification, Windows host telemetry, independent multi-domain risk correlation, and DPAPI-encrypted local storage.

## Core Subsystems (8 Modules)

1. **Genjutsu Vision (Module A):** Live scoped screen/window capture + uploaded MP4/WEBM/MOV/MKV inspection via Haar face extraction, `ViT Deepfake v2`, and temporal face consistency (`backend/detectors/video/`, `backend/capture/`).
2. **Genjutsu Echo (Module B):** Multi-format audio inspection (`.wav/.mp3/.m4a/.flac/.ogg`), `AASIST-L` + `Wav2Vec2 Deepfake v2`, acoustic waveform telemetry, WASAPI loopback + explicit opt-in microphone capture, and local `Whisper tiny.en` transcription (`backend/detectors/audio/`).
3. **Genjutsu Cadence (Module C):** Consented non-content keystroke timing/handedness & mouse kinematics (`dwell`, `flight`, `L/R Shift/Ctrl/Alt`, top-row vs numpad digits) with zero plaintext capture and non-punitive anomaly explanations (`backend/cadence/`).
4. **Genjutsu Sense (Module D):** Contextual social-engineering rules (urgency, secrecy, OTP/PIN coercion, unsafe payment rails), custom user trigger phrases, sensitivity calibration, and scope-aware suppression (`backend/sense/`).
5. **Genjutsu Sentinel (Module E):** Strictly read-only Windows Security Event Log inspection (`wevtutil qe Security` IDs `4624/4625/4778/4779/1102`), process/parent inspection, network sockets, and startup persistence (`backend/sentinel/`).
6. **Genjutsu Shield (Module F):** Maintains 4 independent domains (`mediaManipulationRisk`, `interactionRisk`, `behavioralConsistency`, `deviceRisk`) with correlated alerts, cooldowns, source muting, and reversible triage (`backend/shield/`).
7. **Genjutsu Vault (Module G):** Windows DPAPI (`CryptProtectData`) master-key protection paired with authenticated SHA-256 CTR + HMAC-SHA256 SQLite storage (`vault_data/genjutsu_vault.sqlite`), <= 900s temp retention, JSON/Markdown exports, and `VACUUM` purge (`backend/vault/`).
8. **Genjutsu Core (Module H):** Active Windows user/SID binding, thread-safe pub/sub `EventBus`, fault-isolated `CoreOrchestrator`, and `ScopeManager` enforcing `PROTECTED COMMUNICATION`, `ANALYSIS ONLY`, and `IGNORED` policies (`backend/core/`).

## Quick Launch (Windows)

```powershell
# Launch local FastAPI backend (127.0.0.1:8765) and open browser
python launch.py

# Or start React dev server + Electron desktop shell
cd frontend
npm run electron:dev
```

See [docs/SETUP.md](docs/SETUP.md), [docs/USER_GUIDE.md](docs/USER_GUIDE.md), and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full instructions.
