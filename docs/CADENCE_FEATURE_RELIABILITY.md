# Cadence Feature Reliability & Quality Control

## 1. Feature Extraction & Quality Controls (`backend/cadence/features.py`)
- **Temporal**: `dwell_median_ms`, `dwell_iqr_ms`, `flight_median_ms`, `flight_iqr_ms`, `keydown_to_keydown_median_ms`, `keyup_to_keyup_median_ms`, `digraph_latency_median_ms`, `trigraph_latency_median_ms`, `typing_acceleration_ms`, `rollover_ratio`, `pause_burst_ratio`.
- **Editing & Habits**: `typing_cpm_est`, `correction_latency_median_ms`, `editing_pause_ratio`, `backspace_delete_ratio`, `error_correction_rate`, `left_shift_ratio`, `caps_lock_ratio`, `left_ctrl_ratio`, `left_alt_ratio`, `shortcut_cadence_ratio`, `numpad_digit_ratio`, `numpad_enter_ratio`, `wasd_arrow_ratio`.
- **Pointer**: `mouse_speed_median_px_s`, `mouse_speed_p90_px_s`, `mouse_accel_median_px_s2`, `mouse_curvature_mean`, `click_dwell_median_ms`, `double_click_gap_median_ms`, `drag_ratio`, `scroll_rate_per_min`, `touchpad_gesture_ratio`, `key_to_mouse_transition_ms`.
- **Quality Control**: Key repeats (`is_repeat=True`) are filtered; missing keyups (`missing_keyup=True` or `dwell_ms <= 0`) are excluded from dwell medians and tracked in `missing_event_rate`; `altgr`, `ime_composed`, and `layout` metadata are recorded; IQR outlier contamination and `data_sufficiency` (`insufficient`, `marginal`, `sufficient`) are computed per session.

## 2. Availability-Aware Weighting (`backend/cadence/ensemble.py`)
- Rare or absent features (e.g., `caps_lock_ratio` with 0 observations) are damped by `obs_quality` and excluded when `requires` counts are zero.
- Unavailable modalities (mouse, numpad, stylometry) are excluded and eligible group weights renormalized to sum to `1.0`—never treated as an identity mismatch.
- Collinear features (`|r| > 0.85` across >= 4 sessions) are damped to avoid double-counting correlated timing signals.
