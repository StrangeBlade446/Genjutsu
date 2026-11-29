# Genjutsu Cadence — Security Baseline Audit (Phase 0)

## 1. Audited Architecture Inventory
- **Backend Feature Extraction** (`backend/cadence/features.py`):
  - Extracts 24 scalar behavioral features across timing, editing/correction, modifier preferences, alternative keys, and mouse/touchpad kinematics.
  - Includes basic synthetic-input anomaly checks (zero-variance dwell/flight, impossible CPM).
- **Backend Model & Calibration** (`backend/cadence/model.py`):
  - Uses a single median/MAD statistical distance scorer with fixed engineering-prior weights (`_FEATURE_SPECS`) and group renormalization (`compute_renormalized_weights`).
  - Supports `PROVISIONAL` -> `CALIBRATED` transition after 3 authorized updates, `profile_history` rollback, and optional `stylometry.py` fusion.
- **Backend Challenge Engine & Lock** (`backend/cadence/challenges.py`, `backend/cadence/lock.py`, `backend/api/cadence_routes.py`):
  - Single-use challenges from an 8-paragraph corpus (`CHALLENGE_CORPUS`) with 180s TTL and Levenshtein completion check.
  - `CadenceLockService` enforces app lock, PBKDF2-HMAC-SHA256 recovery, progressive 3-strike cooldown, DPAPI folder vault (`Target B`), and gated Windows `.exe` launcher (`Target C`).
- **Frontend Workspace & Lock Gate** (`frontend/src/pages/CadencePage.tsx`, `frontend/src/components/CadenceLockScreen.tsx`, `frontend/src/App.tsx`):
  - Visible multi-round registration pad with 3 reference paragraphs, anti-paste, and lock screen without score/threshold leakage.

## 2. Identified Vulnerabilities & Gaps
1. **Static Global Weights**: Fixed engineering priors do not learn which features reliably separate the enrolled user from impostors or account for per-feature cross-session stability and redundancy.
2. **Single-Model Scoring & Uncalibrated Thresholds**: Only one median/MAD heuristic is used, with hardcoded policy thresholds (`0.66`, `0.72`, `0.76`) rather than held-out ROC/EER/FAR/FRR calibration.
3. **Conflated Outcomes**: Missing/insufficient evidence (`INCONCLUSIVE`) is not cleanly separated from material behavioral mismatch (`INCONSISTENT`), input-integrity failure (`FAILED_INTEGRITY`), and `RECOVERY_REQUIRED`.
4. **Incomplete Model Maturity Lifecycle**: Lacks `calibration_in_progress`, `validation_pending`, `validated`, `drift_suspected`, and `recalibration_required` states.
5. **Missing Feature Tracks & Quality Telemetry**: Lacks digraph/trigraph latency, keyup-to-keyup latency, typing acceleration, caps-lock ratio, scroll kinematics, keyboard-to-mouse transition latency, and per-track quality/outlier/repeat/IME/AltGr handling.
6. **Non-Adaptive Challenge Generator**: `ChallengeManager` picks uniformly from 8 static sentences without adapting to active feature families, assurance level, or session binding.
7. **No Automated Adversarial & Ablation Evaluation**: No reproducible benchmark measuring FAR, FRR, EER, ROC-AUC, confidence intervals, or resistance to identical-sentence, matched-WPM, imitation, replay, synthetic, poisoning, and legitimate-drift scenarios.

## 3. Platform & Security Boundaries
- **OS Compromise**: User-space browser/FastAPI keystroke hooks cannot defend against a compromised Windows kernel or malicious local accessibility/input-injection driver.
- **Target C Launcher**: Without a kernel minifilter or elevated Windows policy, external `.exe` protection is a gated launcher rather than an OS-wide execution blocker.
- **Recovery & Cryptography**: Variable typing biometrics are never used as cryptographic keys; DPAPI + PBKDF2-HMAC-SHA256 protect local secrets and recovery.
