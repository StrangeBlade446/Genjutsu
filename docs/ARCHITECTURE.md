# Genjutsu V2 — System Architecture

GENJUTSU operates as a local-first Windows Human Trust Firewall structured around 8 decoupled subsystems bridged by an in-process thread-safe Core `EventBus` and backed by a Windows DPAPI-protected SQLite Vault.

## Subsystem Map

| Module | Package | Purpose | Primary Output |
| :--- | :--- | :--- | :--- |
| **Core (H)** | `backend/core/` | Windows session identity, `EventBus`, `ScopeManager`, `CoreOrchestrator` | Health matrix, bus events, capture gating |
| **Vault (G)** | `backend/vault/` | `CryptProtectData` master key wrapper + WAL SQLite storage | Profiles, encrypted enrollments, opt-in evidence |
| **Vision (A)** | `backend/detectors/video/`, `backend/capture/` | Face crop (Haar), ViT deepfake, temporal face consistency, GDI/PrintWindow capture | Frame manipulation indicators & segments |
| **Echo (B)** | `backend/detectors/audio/` | PyAV/FFmpeg mono decoding, AASIST-L, Wav2Vec2 Deepfake v2, Whisper tiny.en, WASAPI loopback/mic | Waveform bins, speech synthesis signals, transcripts |
| **Cadence (C)** | `backend/cadence/` | Non-content keystroke timing/location + pointer kinematics enrollment & robust-z comparison | Behavioral consistency / drift feedback |
| **Sense (D)** | `backend/sense/`, `backend/financial_risk/` | Urgency, OTP, secrecy, unsafe payment rail rules + custom keyword sensitivity | `interactionRisk` score + calm guidance |
| **Sentinel (E)** | `backend/sentinel/` | Read-only `wevtutil qe Security` logons (`4624/4625/4778/4779/1102`), `psutil` processes/sockets, `winreg` persistence | Host & session risk indicators |
| **Shield (F)** | `backend/shield/` | Independent 4-domain state tracking + cross-domain correlation + alert cooldown/muting | Correlated incidents & reversible triage |

## Request & Event Flow

```text
  [Scoped Screen/Audio / File Upload / Cadence Pad / Sense Text / Sentinel Poll]
                                      │
                                      ▼
                     [Module Isolated Evaluation + ScopeGate]
                                      │
                                      ▼
                    [EventBus (backend/core/event_bus.py)]
                      ├──► WebSocket /ws -> React Observatory UI
                      ├──► VaultStore (metadata only; media TTL <= 900s)
                      └──► ShieldCorrelator (4 independent risk domains)
```

## Fault Isolation & Graceful Degradation

- Every module execution runs through `CoreOrchestrator.run_isolated` or explicit error boundaries so an exception or missing privilege (e.g., non-elevated Security Event Log access, uncached model weights, locked headless GDI BitBlt) degrades only that module cleanly to `degraded` or `unavailable` without interrupting peer defenses.
- Missing neural weights are never substituted with fabricated clear verdicts; fusion reports `unable_to_determine`.
