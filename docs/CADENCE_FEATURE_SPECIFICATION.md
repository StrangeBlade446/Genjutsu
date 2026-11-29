# Cadence 2.0 Feature Specification

## Overview
Cadence 2.0 captures behavioral biometrics from consented typing and pointer interactions without recording plaintext keystrokes, passwords, or OTPs during standard behavioral monitoring.

## Provisional Engineering-Prior Feature Groups
Defined in `backend/cadence/features.py` (`PROVISIONAL_FEATURE_GROUPS`):

| Group | Prior Weight | Features & Signals | Status |
| :--- | :--- | :--- | :--- |
| Temporal Rhythm & Dynamics | 48% | `dwell_median_ms`, `dwell_iqr_ms`, `flight_median_ms`, `flight_iqr_ms`, `pause_rate`, `burst_rate`, `digraph_latency_ms` | Implemented (Provisional Prior) |
| Correction Signature | 14% | `backspace_rate`, `delete_rate`, `consecutive_correction_max`, `correction_latency_median_ms` | Implemented (Provisional Prior) |
| Modifier Habits | 9% | `left_shift_ratio`, `left_ctrl_ratio`, `left_alt_ratio`, `caps_lock_ratio` | Implemented (Provisional Prior) |
| Alternative Key Preferences | 8% | `numpad_digit_ratio`, `numpad_enter_ratio`, `wasd_ratio`, `arrow_ratio` | Implemented (Provisional Prior) |
| Mouse / Touchpad Kinematics | 13% | `mouse_speed_median_px_s`, `mouse_click_rate`, `touchpad_gesture_ratio` | Implemented (Provisional Prior) |
| Optional Linguistic Stylometry | 8% | English/Hinglish variant pairs, `emoji_rate`, `laughter_rate`, `punctuation_burst_rate` | Implemented (Opt-in, Disabled by Default) |
| Physical Keypress Force | 0% | N/A | Excluded (Unsupported on standard PC keyboards) |

## Dynamic Weight Renormalization
`compute_renormalized_weights(available_groups, stylometry_enabled)` redistributes weights across whichever feature groups are present in a session:
- If the user has no mouse/touchpad events in a typing-only challenge, the 13% mouse weight is renormalized across the active groups so total active weight remains `1.0`.
- If Enhanced Identity (Linguistic Stylometry) is disabled (default), the 8% stylometry weight is excluded and renormalized across the remaining active groups.

## Raw Keystroke Sanitization
`mapPhysicalKeyClass` in `frontend/src/pages/CadencePage.tsx` and `backend/cadence/features.py` map physical `KeyboardEvent.code` values to abstract classes (`alpha`, `digit_top`, `digit_numpad`, `shift_left`, `shift_right`, `backspace`, `delete`, `enter_main`, `enter_numpad`, `wasd_key`, `arrow_key`, etc.) before transmission.
