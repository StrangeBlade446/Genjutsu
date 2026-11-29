# Cadence Lock Architecture

## Overview
Cadence Lock (`backend/cadence/lock.py`, `backend/api/cadence_routes.py`, `frontend/src/components/CadenceLockScreen.tsx`) provides passwordless behavioral unlock for Genjutsu and locally protected resources.

## Randomized Biometric Challenge Engine
Implemented in `backend/cadence/challenges.py`:
- **Dynamic Prompts**: `ChallengeManager.issue_challenge()` selects from `CHALLENGE_CORPUS` (and optional `STYLE_PROMPTS` when stylometry is enabled).
- **Short TTL & Single-Use**: Challenges expire after their configured TTL (`expires_at`) and are invalidated immediately on consumption to prevent replay attacks.
- **Anti-Paste & Synthetic Input Detection**:
  - Frontend `CadenceLockScreen.tsx` blocks `onPaste`, `onDrop`, and `ctrl/cmd+v` in the challenge textarea.
  - Backend `verify_challenge_accuracy` enforces minimum character/word fidelity against the issued paragraph.
  - Backend `detect_synthetic_input_anomaly` rejects zero-variance or impossibly uniform keystroke timings.

## Progressive Cooldown & No Score Leakage
- Failed unlock attempts increment an in-memory failure counter and enforce progressive cooldowns after 3 consecutive failures (`401` with `cooldown_active`).
- `CadenceLockScreen.tsx` intentionally withholds internal `consistency_score` values and decision thresholds from the lock UI.

## Backend-Enforced Application Gate
`App.tsx` checks `fetchCadenceLockState()` on startup. When `lockState.locked` is `true`, `CadenceLockScreen` blocks access to workspace routes until `/api/cadence/lock/unlock` or `/api/cadence/lock/recovery/unlock` succeeds and issues a valid session token (`X-Cadence-Session`).
