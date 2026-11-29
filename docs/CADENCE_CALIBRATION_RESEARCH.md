# Cadence Calibration Research & Scientific Framework

## 1. Grounded Research Foundations
- **Keystroke & Mouse Literature**:
  - Aalto 136M Keystrokes & CMU Keystroke Dynamics Benchmark: establish that dwell time, flight/digraph/trigraph latencies, and rollover vary across users while exhibiting within-session and cross-session drift.
  - TypeNet & Balabit Mouse Dynamics: support separating timing, pointer kinematics, and habit modalities and evaluating on user-disjoint / session-disjoint partitions.
  - NIST SP 800-63B-4: behavioral biometrics serve as a risk/assurance signal rather than a standalone cryptographic secret; recovery and platform-backed authentication remain mandatory.

## 2. Distinction of Evidence
- **Provisional Engineering Priors**: Initial group weights (48% Temporal, 14% Correction, 9% Modifiers, 8% Alternative Keys, 13% Mouse/Touchpad, 8% Optional Stylometry, 0% Physical Keypress Force) in `backend/cadence/features.py`.
- **Personally Learned Weights**: `learn_personalized_weights` (`backend/cadence/ensemble.py`) adapts feature weights from within-user stability, observation sufficiency, collinear redundancy damping, and between-user separation.
- **Multi-Model Verification**: Combines family-wise Robust Median/MAD (with geometric-mean mismatch penalty), Regularized Diagonal Mahalanobis, One-Class SVM (`sklearn.svm.OneClassSVM`), and Isolation Forest (`sklearn.ensemble.IsolationForest`).
- **Model Maturity Lifecycle**: `not_enrolled` -> `provisional` -> `calibration_in_progress` -> `validation_pending` -> `validated` (or `drift_suspected` / `recalibration_required`).
