# Cadence 2.0 Recovery & Lockout Prevention

## Purpose
Behavioral biometrics naturally drift due to fatigue, injury, posture, or switching keyboards. Cadence Lock never permanently locks a user out of Genjutsu or their encrypted folders.

## High-Entropy Recovery Key
Implemented in `CadenceLockService` (`backend/cadence/lock.py`):
- **Setup**: `POST /api/cadence/lock/recovery/setup` generates a random high-entropy key (`secrets.token_urlsafe`), displays it **once** to the user, and stores only its salted PBKDF2-HMAC-SHA256 hash (`600,000` iterations).
- **Unlock**: `POST /api/cadence/lock/recovery/unlock` verifies the recovery key in constant time (`hmac.compare_digest`), clears any active progressive cooldown, unlocks the Genjutsu session, and allows unlocking protected folders or launching protected apps.
- **Non-Punitive Fallback**: Users can always switch to the Recovery Key form directly from `CadenceLockScreen.tsx`.
