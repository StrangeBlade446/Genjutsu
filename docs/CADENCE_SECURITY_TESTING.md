# Cadence 2.0 Security Testing

## Automated Backend Verification (`backend/tests/test_cadence.py`, `backend/tests/test_cadence_lock.py`)
Verified `8 passed` via `python -m pytest backend/tests/test_cadence.py backend/tests/test_cadence_lock.py -q`:
- **Challenge Replay & TTL**: Verifies single-use challenge consumption rejects replay attempts and expired challenges are rejected.
- **Paste & Synthetic Timing Defense**: Verifies robotic/zero-variance timing and mismatched challenge paragraphs are rejected.
- **Progressive Cooldown**: Verifies 3 consecutive failed unlock attempts trigger `cooldown_active` (`401`).
- **Recovery Key Unlock**: Verifies recovery key setup, hash-only persistence, constant-time unlock, and cooldown reset.
- **Protected Folder Encryption (`Target B`)**: Verifies DPAPI-backed encryption into `.cadence_vault`, source removal, and authenticated decryption/restoration.
- **Stylometry Consent & Deletion**: Verifies stylometry defaults to disabled, requires consent, and can be deleted independently of the timing baseline.
- **Model Rollback**: Verifies `rollback_profile` restores the prior baseline snapshot.

## Automated Frontend Verification (`frontend/src/__tests__/cadence.test.tsx`)
Verified via `npm run test` (`15 test files passed, 57 tests passed`):
- Physical key class mapping (`ShiftLeft`, `Numpad5`, `Backspace`, etc.) without plaintext character storage.
- Live kinematics calculation (`computeLiveCadenceStats`).
- Consent-gated unenrolled and `PROVISIONAL` enrolled states.
- `CadenceLockScreen` anti-paste notice, recovery key button, and zero leaked similarity scores/thresholds.
