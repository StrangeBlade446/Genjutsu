"""Privacy-preserving keystroke & mouse behavioral feature extraction (zero content)."""

from __future__ import annotations

import math
from typing import Any

import numpy as np

_FORBIDDEN_TEXT_FIELDS = {
    "char",
    "character",
    "text",
    "typed",
    "typed_string",
    "password",
    "otp",
    "secret",
    "value",
    "key_char",
    "message",
}

_VALID_KEY_CLASSES = {
    "alpha",
    "digit_top",
    "digit_numpad",
    "shift_left",
    "shift_right",
    "ctrl_left",
    "ctrl_right",
    "alt_left",
    "alt_right",
    "enter_main",
    "enter_numpad",
    "backspace",
    "delete",
    "space",
    "punctuation",
    "navigation",
    "wasd_key",
    "arrow_key",
    "caps_lock",
    "shortcut",
    "other",
}

# Provisional engineering-prior weights (renormalized dynamically when groups are unavailable/disabled).
# Never presented as universal validated percentages.
PROVISIONAL_FEATURE_GROUPS: dict[str, dict[str, Any]] = {
    "temporal_dynamics": {
        "label": "Temporal Keystroke Dynamics",
        "prior_weight": 0.48,
        "subweights": {
            "dwell": 0.15,
            "flight_digraph": 0.20,
            "rollover_rhythm": 0.13,
        },
        "default_enabled": True,
    },
    "correction_behavior": {
        "label": "Typing & Correction Behavior",
        "prior_weight": 0.14,
        "subweights": {
            "typing_speed": 0.05,
            "speed_backspace": 0.05,
            "backspace_delete": 0.04,
        },
        "default_enabled": True,
    },
    "modifier_preferences": {
        "label": "Modifier-Key Preferences",
        "prior_weight": 0.09,
        "subweights": {
            "shift_lr": 0.05,
            "ctrl_lr": 0.02,
            "alt_lr": 0.02,
        },
        "default_enabled": True,
    },
    "alternative_keys": {
        "label": "Alternative Key Preferences",
        "prior_weight": 0.08,
        "subweights": {
            "enter_main_numpad": 0.03,
            "digit_row_numpad": 0.03,
            "arrow_wasd": 0.02,
        },
        "default_enabled": True,
    },
    "mouse_behavior": {
        "label": "Mouse & Touchpad Behavior",
        "prior_weight": 0.13,
        "subweights": {
            "trajectory_movement": 0.07,
            "click_scroll": 0.04,
            "touchpad_gestures": 0.02,
        },
        "default_enabled": True,
    },
    "linguistic_stylometry": {
        "label": "Optional Linguistic Stylometry",
        "prior_weight": 0.08,
        "subweights": {
            "english_variants": 0.04,
            "hinglish_expressive": 0.04,
        },
        "default_enabled": False,
    },
    "keypress_force": {
        "label": "Physical Keypress Force",
        "prior_weight": 0.00,
        "subweights": {},
        "default_enabled": False,
        "note": "Ordinary keyboards do not expose keypress force; never inferred from dwell duration.",
    },
}


def compute_renormalized_weights(
    available_groups: set[str],
    *,
    stylometry_enabled: bool = False,
) -> dict[str, float]:
    """Renormalize eligible group prior weights to sum to 1.0."""
    active: dict[str, float] = {}
    for g_key, spec in PROVISIONAL_FEATURE_GROUPS.items():
        if g_key == "keypress_force":
            continue
        if g_key == "linguistic_stylometry" and not stylometry_enabled:
            continue
        if g_key in available_groups and spec["prior_weight"] > 0:
            active[g_key] = float(spec["prior_weight"])

    total = sum(active.values())
    if total <= 0:
        return {}
    return {k: round(v / total, 4) for k, v in active.items()}


def detect_synthetic_input_anomaly(key_events: list[dict[str, Any]]) -> dict[str, Any]:
    """Flag robotic zero-variance, quantized, or impossibly fast keystroke sequences."""
    clean = [k for k in sanitize_key_events(key_events) if not k.get("is_repeat")]
    if len(clean) < 10:
        return {"suspected": False, "reason": None, "indicators": []}
    dwells = [k["dwell_ms"] for k in clean if not k.get("missing_keyup")]
    flights = [abs(k["flight_ms"]) for k in clean if k["flight_ms"] is not None]
    dwell_std = float(np.std(dwells)) if len(dwells) >= 6 else 999.0
    flight_std = float(np.std(flights)) if len(flights) >= 6 else 999.0
    mean_flight = float(np.mean(flights)) if flights else 999.0
    indicators: list[str] = []

    if dwell_std < 0.8:
        indicators.append("near_zero_dwell_variance")
    if len(flights) >= 6 and flight_std < 1.0 and mean_flight < 15.0:
        indicators.append("robotic_sub_15ms_flight")
    if len(dwells) >= 12 and len({round(d, 1) for d in dwells}) <= 2:
        indicators.append("quantized_identical_dwells")

    ts = [k["down_ts"] for k in clean if k["down_ts"] > 0]
    if len(ts) >= 15 and (max(ts) - min(ts)) > 50.0:
        cpm = len(clean) / max((max(ts) - min(ts)) / 60000.0, 1e-3)
        if cpm > 1400.0:
            indicators.append("inhuman_sustained_cpm")

    if indicators:
        return {
            "suspected": True,
            "reason": "Synthetic or automated keystroke timing indicators detected: " + ", ".join(indicators),
            "indicators": indicators,
        }
    return {"suspected": False, "reason": None, "indicators": []}


class CadenceTelemetryError(ValueError):
    """Raised when incoming Cadence telemetry contains forbidden plaintext fields."""


def sanitize_key_events(events: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Validate and strip telemetry so zero typed characters or secrets ever enter storage."""
    clean: list[dict[str, Any]] = []
    for raw in events:
        if not isinstance(raw, dict):
            continue
        forbidden = _FORBIDDEN_TEXT_FIELDS.intersection(k.lower() for k in raw)
        if forbidden:
            raise CadenceTelemetryError(
                f"Cadence rejects plaintext content fields ({sorted(forbidden)})."
            )
        key_class = str(raw.get("key_class") or "other").lower()
        if key_class not in _VALID_KEY_CLASSES:
            key_class = "other"
        raw_dwell = raw.get("dwell_ms")
        missing_keyup = bool(raw.get("missing_keyup", False)) or raw_dwell is None or float(raw_dwell) <= 0.0
        dwell_ms = 0.0 if missing_keyup else max(1.0, min(float(raw_dwell), 2500.0))
        flight_ms = raw.get("flight_ms")
        down_ts = float(raw.get("down_ts") or 0.0)
        is_shortcut = bool(raw.get("is_shortcut", False))
        clean.append(
            {
                "key_class": key_class,
                "dwell_ms": dwell_ms,
                "missing_keyup": missing_keyup,
                "is_repeat": bool(raw.get("is_repeat", False)),
                "ime_composed": bool(raw.get("ime_composed", False)),
                "altgr": bool(raw.get("altgr", False)),
                "layout": str(raw.get("layout") or "").strip()[:16] or None,
                "flight_ms": (
                    max(-1500.0, min(float(flight_ms), 10000.0))
                    if flight_ms is not None
                    else None
                ),
                "down_ts": down_ts,
                "is_shortcut": is_shortcut,
            }
        )
    return clean


def sanitize_mouse_events(events: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Normalize cursor/click/scroll behavioral kinematics."""
    clean: list[dict[str, Any]] = []
    for raw in events:
        if not isinstance(raw, dict):
            continue
        ev_type = str(raw.get("event_type") or "move").lower()
        ts = float(raw.get("ts") or 0.0)
        clean.append(
            {
                "event_type": ev_type,
                "ts": ts,
                "x": float(raw.get("x") or 0.0),
                "y": float(raw.get("y") or 0.0),
                "button_down": bool(raw.get("button_down", False)),
                "click_dwell_ms": (
                    max(5.0, min(float(raw["click_dwell_ms"]), 3000.0))
                    if raw.get("click_dwell_ms") is not None
                    else None
                ),
                "double_click_gap_ms": (
                    max(20.0, min(float(raw["double_click_gap_ms"]), 2000.0))
                    if raw.get("double_click_gap_ms") is not None
                    else None
                ),
                "scroll_delta": float(raw.get("scroll_delta") or 0.0),
            }
        )
    return clean


def _median_iqr(values: list[float], default_med: float = 0.0) -> tuple[float, float]:
    if not values:
        return default_med, 0.0
    arr = np.asarray(values, dtype=np.float64)
    med = float(np.median(arr))
    q75, q25 = np.percentile(arr, [75, 25]) if arr.size > 1 else (med, med)
    return round(med, 3), round(float(q75 - q25), 3)


def extract_cadence_features(
    key_events: list[dict[str, Any]],
    mouse_events: list[dict[str, Any]],
) -> dict[str, Any]:
    """Compute privacy-preserving timing, handedness, kinematic, and quality vector."""
    raw_keys = sanitize_key_events(key_events)
    repeat_filtered = sum(1 for k in raw_keys if k.get("is_repeat"))
    keys = [k for k in raw_keys if not k.get("is_repeat")]
    mouse = sanitize_mouse_events(mouse_events)

    missing_keyup_count = sum(1 for k in keys if k.get("missing_keyup"))
    dwells = [k["dwell_ms"] for k in keys if not k.get("missing_keyup") and k["dwell_ms"] > 0.0]
    flights = [k["flight_ms"] for k in keys if k["flight_ms"] is not None]
    if not flights and len(keys) >= 2:
        sorted_k = sorted((k for k in keys if k["down_ts"] > 0), key=lambda x: x["down_ts"])
        for prev, curr in zip(sorted_k, sorted_k[1:], strict=False):
            gap = (curr["down_ts"] - prev["down_ts"]) - prev["dwell_ms"]
            if -1000.0 <= gap <= 5000.0:
                flights.append(gap)

    # Keydown-to-keydown, keyup-to-keyup, digraph, trigraph, and typing acceleration
    sorted_ts_k = sorted((k for k in keys if k["down_ts"] > 0), key=lambda x: x["down_ts"])
    kd_kd: list[float] = []
    ku_ku: list[float] = []
    digraphs: list[float] = []
    trigraphs: list[float] = []
    for i in range(1, len(sorted_ts_k)):
        p, c = sorted_ts_k[i - 1], sorted_ts_k[i]
        dd = c["down_ts"] - p["down_ts"]
        if 0.0 < dd <= 5000.0:
            kd_kd.append(dd)
            digraphs.append(dd)
        if not p.get("missing_keyup") and not c.get("missing_keyup"):
            uu = (c["down_ts"] + c["dwell_ms"]) - (p["down_ts"] + p["dwell_ms"])
            if 0.0 < uu <= 5000.0:
                ku_ku.append(uu)
        if i >= 2:
            t_span = c["down_ts"] - sorted_ts_k[i - 2]["down_ts"]
            if 0.0 < t_span <= 8000.0:
                trigraphs.append(t_span)

    if len(kd_kd) >= 6:
        mid = len(kd_kd) // 2
        typing_accel = round(float(np.median(kd_kd[mid:]) - np.median(kd_kd[:mid])), 3)
    else:
        typing_accel = 0.0

    dwell_med, dwell_iqr = _median_iqr(dwells, default_med=95.0)
    flight_med, flight_iqr = _median_iqr(flights, default_med=130.0)
    kd_kd_med, _ = _median_iqr(kd_kd, default_med=flight_med + dwell_med)
    ku_ku_med, _ = _median_iqr(ku_ku, default_med=flight_med + dwell_med)
    digraph_med, _ = _median_iqr(digraphs, default_med=kd_kd_med)
    trigraph_med, _ = _median_iqr(trigraphs, default_med=digraph_med * 2.0)

    total_keys = len(keys)
    rollover_ratio = (
        round(sum(1 for f in flights if f < 0.0) / len(flights), 4)
        if flights
        else 0.0
    )
    pause_burst_ratio = (
        round(sum(1 for f in flights if f >= 650.0) / len(flights), 4)
        if flights
        else 0.0
    )

    timestamps = [k["down_ts"] for k in keys if k["down_ts"] > 0]
    if len(timestamps) >= 2 and (max(timestamps) - min(timestamps)) > 50.0:
        span_min = (max(timestamps) - min(timestamps)) / 60000.0
        cpm = total_keys / max(span_min, 1e-3)
    elif total_keys > 0 and (dwell_med + max(flight_med, 10.0)) > 0:
        cpm = 60000.0 / max(dwell_med + max(flight_med, 10.0), 40.0)
    else:
        cpm = 0.0

    def _ratio(count_a: int, count_b: int) -> tuple[float, int]:
        total = count_a + count_b
        if total == 0:
            return 0.5, 0
        return round(count_a / total, 4), total

    l_shift = sum(1 for k in keys if k["key_class"] == "shift_left")
    r_shift = sum(1 for k in keys if k["key_class"] == "shift_right")
    l_ctrl = sum(1 for k in keys if k["key_class"] == "ctrl_left")
    r_ctrl = sum(1 for k in keys if k["key_class"] == "ctrl_right")
    l_alt = sum(1 for k in keys if k["key_class"] == "alt_left")
    r_alt = sum(1 for k in keys if k["key_class"] == "alt_right")
    num_top = sum(1 for k in keys if k["key_class"] == "digit_top")
    num_pad = sum(1 for k in keys if k["key_class"] == "digit_numpad")
    ent_main = sum(1 for k in keys if k["key_class"] == "enter_main")
    ent_pad = sum(1 for k in keys if k["key_class"] == "enter_numpad")
    bsp = sum(1 for k in keys if k["key_class"] == "backspace")
    dele = sum(1 for k in keys if k["key_class"] == "delete")
    wasd_n = sum(1 for k in keys if k["key_class"] == "wasd_key")
    arrow_n = sum(1 for k in keys if k["key_class"] == "arrow_key")
    caps_n = sum(1 for k in keys if k["key_class"] == "caps_lock")
    shortcuts = sum(1 for k in keys if k["is_shortcut"] or k["key_class"] == "shortcut")
    corr_latencies = [
        k["flight_ms"]
        for k in keys
        if k["key_class"] in {"backspace", "delete"} and k["flight_ms"] is not None
    ]
    corr_latency_med, _ = _median_iqr(corr_latencies, default_med=0.0)
    editing_pause_ratio = (
        round(sum(1 for f in corr_latencies if f >= 650.0) / len(corr_latencies), 4)
        if corr_latencies
        else 0.0
    )

    shift_ratio, shift_n = _ratio(l_shift, r_shift)
    caps_lock_ratio, _ = _ratio(caps_n, shift_n)
    ctrl_ratio, ctrl_n = _ratio(l_ctrl, r_ctrl)
    alt_ratio, alt_n = _ratio(l_alt, r_alt)
    numpad_digit_ratio, digit_n = _ratio(num_pad, num_top)
    numpad_enter_ratio, enter_n = _ratio(ent_pad, ent_main)
    backspace_ratio, corr_n = _ratio(bsp, dele)
    wasd_arrow_ratio, wasd_arrow_n = _ratio(wasd_n, arrow_n)
    touchpad_n = sum(1 for m in mouse if m["event_type"] == "touchpad_gesture")

    # Mouse kinematics
    moves = sorted(
        (m for m in mouse if m["event_type"] == "move"),
        key=lambda x: x["ts"],
    )
    speeds: list[float] = []
    accels: list[float] = []
    curvatures: list[float] = []
    prev_vx, prev_vy, prev_speed, prev_t = None, None, None, None
    for a, b in zip(moves, moves[1:], strict=False):
        dt = max((b["ts"] - a["ts"]) / 1000.0, 1e-4)
        dx = b["x"] - a["x"]
        dy = b["y"] - a["y"]
        dist = math.hypot(dx, dy)
        speed = min(dist / dt, 15000.0)
        speeds.append(speed)
        if prev_speed is not None and prev_t is not None:
            acc = min(abs(speed - prev_speed) / max(dt, 1e-3), 80000.0)
            accels.append(acc)
        vx, vy = dx, dy
        if prev_vx is not None and prev_vy is not None:
            norm1 = math.hypot(prev_vx, prev_vy)
            norm2 = math.hypot(vx, vy)
            if norm1 > 1e-3 and norm2 > 1e-3:
                cos_t = max(-1.0, min(1.0, (prev_vx * vx + prev_vy * vy) / (norm1 * norm2)))
                curvatures.append(math.acos(cos_t))
        prev_vx, prev_vy, prev_speed, prev_t = vx, vy, speed, b["ts"]

    click_dwells = [m["click_dwell_ms"] for m in mouse if m["click_dwell_ms"] is not None]
    dbl_gaps = [m["double_click_gap_ms"] for m in mouse if m["double_click_gap_ms"] is not None]
    drag_ratio = (
        round(sum(1 for m in moves if m["button_down"]) / len(moves), 4)
        if moves
        else 0.0
    )
    scrolls = [m for m in mouse if m["event_type"] == "scroll" or abs(m["scroll_delta"]) > 0]
    m_timestamps = [m["ts"] for m in mouse if m["ts"] > 0]
    if len(m_timestamps) >= 2 and (max(m_timestamps) - min(m_timestamps)) > 50.0:
        m_span_min = (max(m_timestamps) - min(m_timestamps)) / 60000.0
        scroll_rate = len(scrolls) / max(m_span_min, 1e-3)
    else:
        scroll_rate = float(len(scrolls))

    speed_med, _ = _median_iqr(speeds, default_med=0.0)
    speed_p90 = round(float(np.percentile(speeds, 90)), 3) if speeds else 0.0
    accel_med, _ = _median_iqr(accels, default_med=0.0)
    curv_mean = round(float(np.mean(curvatures)), 4) if curvatures else 0.0
    click_dwell_med, _ = _median_iqr(click_dwells, default_med=0.0)
    dbl_gap_med, _ = _median_iqr(dbl_gaps, default_med=0.0)

    # Keyboard-to-mouse transition latency
    k_to_m: list[float] = []
    if timestamps and m_timestamps:
        sorted_m_ts = sorted(m_timestamps)
        for kt in sorted(timestamps):
            nxt = next((mt for mt in sorted_m_ts if mt > kt and (mt - kt) <= 5000.0), None)
            if nxt is not None:
                k_to_m.append(nxt - kt)
    key_to_mouse_med, _ = _median_iqr(k_to_m, default_med=0.0)

    # Outlier contamination across dwells via 1.5*IQR rule
    outlier_rate = 0.0
    if len(dwells) >= 6 and dwell_iqr > 0:
        q75, q25 = np.percentile(dwells, [75, 25])
        lo, hi = q25 - 1.5 * dwell_iqr, q75 + 1.5 * dwell_iqr
        outlier_rate = round(sum(1 for d in dwells if d < lo or d > hi) / len(dwells), 4)

    missing_event_rate = round(missing_keyup_count / max(total_keys, 1), 4)
    sufficiency = (
        "sufficient"
        if total_keys >= 20 and missing_event_rate <= 0.25
        else ("marginal" if total_keys >= 10 else "insufficient")
    )

    vector = {
        "dwell_median_ms": dwell_med,
        "dwell_iqr_ms": dwell_iqr,
        "flight_median_ms": flight_med,
        "flight_iqr_ms": flight_iqr,
        "keydown_to_keydown_median_ms": kd_kd_med,
        "keyup_to_keyup_median_ms": ku_ku_med,
        "digraph_latency_median_ms": digraph_med,
        "trigraph_latency_median_ms": trigraph_med,
        "typing_acceleration_ms": typing_accel,
        "rollover_ratio": rollover_ratio,
        "pause_burst_ratio": pause_burst_ratio,
        "typing_cpm_est": round(cpm, 2),
        "left_shift_ratio": shift_ratio,
        "caps_lock_ratio": caps_lock_ratio if (caps_n + shift_n) > 0 else 0.0,
        "left_ctrl_ratio": ctrl_ratio,
        "left_alt_ratio": alt_ratio,
        "numpad_digit_ratio": numpad_digit_ratio,
        "numpad_enter_ratio": numpad_enter_ratio,
        "backspace_delete_ratio": backspace_ratio,
        "correction_latency_median_ms": corr_latency_med,
        "editing_pause_ratio": editing_pause_ratio,
        "error_correction_rate": round(corr_n / max(total_keys, 1), 4),
        "wasd_arrow_ratio": wasd_arrow_ratio,
        "shortcut_cadence_ratio": round(shortcuts / max(total_keys, 1), 4),
        "mouse_speed_median_px_s": speed_med,
        "mouse_speed_p90_px_s": speed_p90,
        "mouse_accel_median_px_s2": accel_med,
        "mouse_curvature_mean": curv_mean,
        "click_dwell_median_ms": click_dwell_med,
        "double_click_gap_median_ms": dbl_gap_med,
        "drag_ratio": drag_ratio,
        "scroll_rate_per_min": round(scroll_rate, 2),
        "touchpad_gesture_ratio": round(touchpad_n / max(len(mouse), 1), 4),
        "key_to_mouse_transition_ms": key_to_mouse_med,
    }

    counts = {
        "keyboard_events": total_keys,
        "mouse_events": len(mouse),
        "shift_count": shift_n,
        "caps_count": caps_n,
        "ctrl_count": ctrl_n,
        "alt_count": alt_n,
        "digit_count": digit_n,
        "enter_count": enter_n,
        "wasd_arrow_count": wasd_arrow_n,
        "correction_count": corr_n,
        "move_count": len(moves),
        "click_count": len(click_dwells),
        "scroll_count": len(scrolls),
        "touchpad_count": touchpad_n,
        "k_to_m_count": len(k_to_m),
    }

    quality = {
        "observation_count": total_keys + len(mouse),
        "keyboard_observations": total_keys,
        "mouse_observations": len(mouse),
        "repeat_filtered_count": repeat_filtered,
        "missing_event_rate": missing_event_rate,
        "outlier_contamination": outlier_rate,
        "data_sufficiency": sufficiency,
        "device_support": {
            "keyboard": total_keys > 0,
            "mouse": len(moves) > 0 or len(click_dwells) > 0,
            "touchpad": touchpad_n > 0,
            "keypress_force": False,
        },
        "layout_flags": {
            "ime_detected": any(k.get("ime_composed") for k in keys),
            "altgr_detected": any(k.get("altgr") for k in keys),
            "layouts": sorted({k["layout"] for k in keys if k.get("layout")}),
        },
    }

    habits: list[str] = []
    if shift_n >= 1:
        habits.append(
            f"{'Left' if shift_ratio >= 0.5 else 'Right'} Shift preference ({round(max(shift_ratio, 1 - shift_ratio) * 100)}%)"
        )
    if digit_n >= 1:
        habits.append(
            f"{'Numpad' if numpad_digit_ratio >= 0.5 else 'Top-row'} digits ({round(max(numpad_digit_ratio, 1 - numpad_digit_ratio) * 100)}%)"
        )
    if total_keys >= 5:
        habits.append(f"Dwell ~{dwell_med:.0f} ms, flight ~{flight_med:.0f} ms")
    if speeds:
        habits.append(f"Cursor median {speed_med:.0f} px/s, drag ratio {drag_ratio:.2f}")

    return {"vector": vector, "counts": counts, "habits": habits, "quality": quality}
