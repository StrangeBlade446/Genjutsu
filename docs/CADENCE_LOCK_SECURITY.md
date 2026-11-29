# Cadence Lock Security & Enforcement Boundaries

- **Backend-Enforced Gate**: Protected APIs (`folders`, `apps`, `validate`, `evaluate`, `audit`) check `_require_unlocked_if_enabled` via `X-Genjutsu-Session`. `CadenceLockScreen.tsx` never exposes similarity scores or thresholds.
- **Separated Outcomes**: `CadenceLockService.attempt_unlock` distinguishes `CONSISTENT`, `INCONCLUSIVE`, `INCONSISTENT`, `FAILED_INTEGRITY` (paste, replay, expired/mismatched challenge, synthetic input), and `RECOVERY_REQUIRED` (cooldown or `recalibration_required`).
- **Challenge Session Binding**: Challenges bind `bound_user_sid`, enforce TTL expiry, reject single-use replays, and detect exact quantized timing sequence replays across challenges (`_trace_fingerprint`).
- **Cryptography & Platform Limits**:
  - Recovery keys use salted PBKDF2-HMAC-SHA256 (`120,000` iterations).
  - Protected Folders (`Target B`) use `VaultCrypto` DPAPI-backed authenticated encryption—never derived from typing patterns.
  - Protected Applications (`Target C`) operate as a user-space gated launcher (`ProtectedAppManager`), not a kernel-mode execution blocker.
