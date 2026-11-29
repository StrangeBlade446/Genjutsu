# Cadence Attack Resistance & Adversarial Evaluation

## Controlled Fixture Results (`backend/cadence/experiments.py`)
Executed deterministically with `seed=2026` (25 held-out genuine sessions, 30 independent/matched-WPM/imitation impostor probes):

| Experiment | Mechanism | Observed Result |
| :--- | :--- | :--- |
| **Matched-WPM & Imitation** | Multi-family RMS + geometric-mean blend + Mahalanobis/OCSVM/IForest | `full_eligible_system` ROC-AUC `0.9827`, EER `0.0533` |
| **Recorded Timing Replay** | `_trace_fingerprint` quantized timing sequence hash across challenges | `recorded_replay_rejected: true` (`FAILED_INTEGRITY`) |
| **Synthetic / Automated Input** | `detect_synthetic_input_anomaly` (zero-variance, quantized dwells, >1400 CPM) | `synthetic_input_flagged: true` (`FAILED_INTEGRITY`) |
| **Profile Poisoning** | `update_profile_from_authorized_session` requires `CONSISTENT` & `>= 0.68` | `profile_poisoning_blocked: true` (baseline preserved, `drift_suspected`) |
| **Legitimate Fatigue Variation** | Moderate dwell/flight drift with preserved modifier/pointer habits | `fatigue_variation_outcome: "CONSISTENT"` |

## Honest Limitations
- Software keystroke hooks in user space cannot defeat a compromised OS kernel or hardware keystroke injector.
- Manual imitation resistance is probabilistic, not absolute; sensitive resources require recovery/cryptographic authentication.
