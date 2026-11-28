# Genjutsu Cadence (Module C) — Technical Reference

## Overview

`backend/cadence/` implements consented behavioral authentication telemetry across keyboard timing/physical-location habits and pointer kinematics.

## Strict Zero-Content Privacy Guarantee

`backend/cadence/features.py` validates every inbound telemetry dictionary through `sanitize_key_events`. Any payload containing plaintext or sensitive field names (`char`, `character`, `text`, `typed`, `password`, `otp`, `secret`, `value`, `key_char`, `message`) raises `CadenceTelemetryError` (`HTTP 400`). The React frontend (`frontend/src/pages/CadencePage.tsx`) reads only `KeyboardEvent.code` and high-resolution timestamps (`performance.now()`), masking rendered characters immediately.

## Extracted Feature Dimensions (`extract_cadence_features`)

- **Temporal Typing Dynamics:** `dwell_median_ms`, `dwell_iqr_ms`, `flight_median_ms`, `flight_iqr_ms`, `rollover_ratio` (negative inter-key flight overlap), `pause_burst_ratio` (`>= 650ms` gaps), `typing_cpm_est`.
- **Physical Key Location & Handedness:** `left_shift_ratio`, `left_ctrl_ratio`, `left_alt_ratio`, `numpad_digit_ratio` (Numpad vs top-row numerals), `numpad_enter_ratio`, `backspace_delete_ratio`, `error_correction_rate`, `shortcut_cadence_ratio`.
- **Mouse Kinematics:** `mouse_speed_median_px_s`, `mouse_speed_p90_px_s`, `mouse_accel_median_px_s2`, `mouse_curvature_mean`, `click_dwell_median_ms`, `double_click_gap_median_ms`, `drag_ratio`, `scroll_rate_per_min`.

## Statistical Enrollment & Scoring (`CadenceEngine`)

- **Enrollment:** Requires `consented=True`, at least `MIN_ENROLLMENT_SAMPLES = 3` rounds, and `MIN_ENROLLMENT_KEY_EVENTS = 30` key timing events. Stores only median + robust MAD-scaled feature spreads encrypted inside `VaultStore` (`cadence_enrollments` table with AAD `cadence:<user_sid>`).
- **Verification:** Rejects thin probes (`< 12` events) honestly with `status: "insufficient_data"`. Active sessions compute weighted diagonal Mahalanobis RMS distance (`rms_z`) only across key classes actually present in both baseline and probe, mapping smoothly into `consistency_score` in `[0.0, 1.0]`:
  - `consistent` (`>= 0.72`)
  - `mild_drift` (`0.48 .. 0.72`)
  - `anomalous_deviation` (`< 0.48`, accompanied by explicit `top_deviations`)
- **Non-Punitive Policy:** Cadence never triggers OS lockout, credential wiping, or session termination.
