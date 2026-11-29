# Cadence 2.0 Evaluation & Honest Status

## Implemented & Verified
- Provisional engineering-prior feature group weights and dynamic renormalization (`backend/cadence/features.py`).
- `PROVISIONAL` -> `CALIBRATED` lifecycle, cross-session authorized updates, synthetic-input anti-poisoning, and single-step rollback (`backend/cadence/model.py`).
- Opt-in `Enhanced Identity — Linguistic Stylometry` with English/Hinglish variant pairs and zero raw text storage (`backend/cadence/stylometry.py`).
- Randomized biometric challenge engine with TTL, single-use replay protection, and accuracy verification (`backend/cadence/challenges.py`).
- Backend-enforced `CadenceLockService`, PBKDF2-HMAC-SHA256 recovery key, DPAPI-encrypted folders (`Target B`), and gated Windows app launcher (`Target C`) (`backend/cadence/lock.py`).
- Frontend `CadenceLockScreen.tsx`, `CadencePage.tsx`, and `App.tsx` lock gate.

## Provisional & Empirical Note
- **Provisional Priors**: The feature group weights (48% Temporal, 14% Correction, 9% Modifiers, 8% Alternative Keys, 13% Mouse/Touchpad, 8% Optional Stylometry) are engineering priors, not empirically calibrated population constants.
- **No Fabricated Accuracy Claims**: Real-world FAR/FRR/EER benchmarks require multi-user longitudinal datasets outside this local repository scope; no synthetic or fabricated accuracy percentages are claimed.
- **Platform Boundary**: `Target C` application protection is a gated launcher in user space rather than a kernel-mode execution blocker.
