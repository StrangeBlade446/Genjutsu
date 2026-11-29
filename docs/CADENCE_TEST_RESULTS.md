# Cadence 2.0 Automated Test Results

## Backend Pytest Suite
Command: `python -m pytest backend/tests/test_cadence.py backend/tests/test_cadence_lock.py backend/tests/test_cadence_hardening.py -v`
- **Result**: `14 passed` (`test_cadence.py`: 3, `test_cadence_lock.py`: 5, `test_cadence_hardening.py`: 6).
- **Verified Coverage**:
  - Key repeat filtering, missing keyup exclusion, AltGr/layout tracking, digraph/trigraph/acceleration features.
  - Personalized weight learning with rare-feature and collinear-redundancy damping.
  - Multi-model ensemble (`robust_mad`, `mahalanobis_diag`, `one_class_svm`, `isolation_forest`) and `INCONCLUSIVE` vs `INCONSISTENT` separation.
  - Threshold calibration with Wilson 95% confidence intervals and minimum-detectable FAR reporting.
  - Cross-SID challenge binding, single-use replay, quantized timing replay across challenges, synthetic input rejection, profile-poisoning blocking, and audit log.
  - DPAPI folder encryption (`Target B`) and recovery key unlock.

## Frontend Verification
Commands in `frontend/`: `npx tsc --noEmit`, `npm run test`, `npm run build`
- **TypeScript**: `0` errors.
- **Vitest**: `15` test files passed, `57` tests passed (including `cadence.test.tsx` and `accessibility.test.tsx`).
- **Vite Build**: Production bundle built in `9.02s`.

## Environment Notes
- Executed on Windows (`win32`, Python `3.11.9`, Node/Vite). Kernel-mode application blocking and TPM hardware-attestation tests are not executed in this user-space environment and are documented as platform boundaries.
