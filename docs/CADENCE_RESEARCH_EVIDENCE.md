# GENJUTSU Cadence 2.0 — Research Evidence Matrix

| Research Source | Domain | Key Verified Findings Applied | Limitations / Constraints |
| :--- | :--- | :--- | :--- |
| **Aalto University 136M Keystrokes Dataset** (Dhakal et al., CHI 2018) | Large-scale free-text typing | Inter-key intervals (flight), key hold durations (dwell), rollover/overlap, and pause bursts distinguish typing styles at scale. | Lab/web crowd-sourced sentences differ from multi-day workstation drift. |
| **CMU Keystroke Dynamics Benchmark** (Killourhy & Maxion, DSN 2009) | Keystroke timing & anomaly detectors | Robust distance metrics (scaled Manhattan / MAD-normalized distances) outperform naive Euclidean baselines on small sample counts. | Fixed short-password benchmark; free-text requires longer probes. |
| **TypeNet** (Acien et al., IEEE TIFS 2021) | Free-text keystroke biometrics | Longer sequences improve cross-session verification reliability; dwell + flight timing remains informative across different texts. | Deep sequence models require large multi-session user corpora before outperforming robust statistical baselines. |
| **Balabit Mouse Dynamics Challenge** (2016) | Cursor & pointer dynamics | Trajectory speed, acceleration, curvature, click hold, and drag ratios provide complementary non-keyboard signals. | Mouse dynamics alone degrade on trackpad-only sessions or brief UI clicks. |
| **NIST SP 800-63B-4** | Digital identity & authentication | Biometrics are probabilistic and require liveness/anti-spoofing, rate limiting, and non-biometric recovery/fallback rather than acting as raw encryption keys. | Behavioral biometrics do not satisfy standalone high-assurance (AAL3) cryptographic proof. |

> [!NOTE]
> The initial group weights in Cadence 2.0 (48% Temporal, 14% Correction, 9% Modifiers, 8% Alternative Keys, 13% Mouse/Touchpad, 8% Optional Stylometry, 0% Physical Force) are **provisional engineering priors** and are dynamically renormalized when features are unavailable or unconsented. They are never presented as universal validated accuracies.
