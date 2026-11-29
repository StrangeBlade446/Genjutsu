# Cadence 2.0 Adaptive Calibration & Anti-Poisoning

## Lifecycle States
Implemented in `backend/cadence/model.py`:
- **`PROVISIONAL`**: Created after first-run enrollment (3 rounds, 30+ key events). Uses provisional engineering-prior feature weights and conservative anomaly bounds.
- **`CALIBRATED`**: Reached automatically after cross-session authorized updates (`calibration_sessions_count >= 3`) when sessions pass both behavioral verification and anti-poisoning checks.

## Cross-Session Baseline Adaptation
`CadenceEngine.update_profile_from_authorized_session`:
1. Only runs after an **authorized** verification/unlock session (never on failed or unverified attempts).
2. Evaluates `detect_synthetic_input_anomaly` to reject robotic or pasted timing (e.g., near-zero dwell/flight variance or impossible typing speeds).
3. Verifies that the session consistency score meets the conservative anti-poisoning threshold so an impostor or extreme outlier cannot gradually drift the baseline.
4. Snapshots the previous baseline into `profile_history` before applying an exponential moving update (`alpha = 0.2`), enabling single-step rollback.

## Model Rollback
`POST /api/cadence/rollback` invokes `CadenceEngine.rollback_profile()`, restoring the immediately preceding baseline snapshot from `profile_history` and re-encrypting the profile in the Vault.
