"""Consented behavioral enrollment, adaptive calibration & verification scoring for Cadence 2.0."""

from __future__ import annotations

import math
import time
from typing import Any

import numpy as np

from backend.cadence.features import (
    PROVISIONAL_FEATURE_GROUPS,
    compute_renormalized_weights,
    detect_synthetic_input_anomaly,
    extract_cadence_features,
)
from backend.cadence.stylometry import (
    compare_stylometry,
    extract_stylometry_features,
    merge_stylometry_profiles,
)
from backend.vault.store import VaultStore

MIN_ENROLLMENT_SAMPLES = 3
MIN_ENROLLMENT_KEY_EVENTS = 30
MIN_PROBE_EVENTS = 12
CROSS_SESSION_CALIBRATION_TARGET = 3

# Sensitivity floors & provisional engineering-prior weights grouped by research family
_FEATURE_SPECS: dict[str, dict[str, Any]] = {
    "dwell_median_ms": {"floor_scale": 14.0, "weight": 1.5, "group": "temporal_dynamics", "label": "Key hold dwell time (ms)"},
    "dwell_iqr_ms": {"floor_scale": 12.0, "weight": 0.75, "group": "temporal_dynamics", "label": "Dwell spread IQR (ms)"},
    "flight_median_ms": {"floor_scale": 20.0, "weight": 1.6, "group": "temporal_dynamics", "label": "Inter-key flight time (ms)"},
    "flight_iqr_ms": {"floor_scale": 18.0, "weight": 0.8, "group": "temporal_dynamics", "label": "Flight spread IQR (ms)"},
    "rollover_ratio": {"floor_scale": 0.12, "weight": 1.1, "group": "temporal_dynamics", "label": "Key rollover overlap ratio"},
    "pause_burst_ratio": {"floor_scale": 0.12, "weight": 0.85, "group": "temporal_dynamics", "label": "Hesitation pause ratio"},
    "typing_cpm_est": {"floor_scale": 45.0, "weight": 1.0, "group": "correction_behavior", "label": "Typing speed (CPM)"},
    "correction_latency_median_ms": {"floor_scale": 35.0, "weight": 0.8, "group": "correction_behavior", "label": "Correction latency (ms)", "requires": "correction_count"},
    "backspace_delete_ratio": {"floor_scale": 0.18, "weight": 0.9, "group": "correction_behavior", "label": "Backspace vs Delete ratio", "requires": "correction_count"},
    "error_correction_rate": {"floor_scale": 0.05, "weight": 0.85, "group": "correction_behavior", "label": "Correction frequency"},
    "left_shift_ratio": {"floor_scale": 0.14, "weight": 1.8, "group": "modifier_preferences", "label": "Left vs Right Shift preference", "requires": "shift_count"},
    "left_ctrl_ratio": {"floor_scale": 0.16, "weight": 1.25, "group": "modifier_preferences", "label": "Left vs Right Ctrl preference", "requires": "ctrl_count"},
    "left_alt_ratio": {"floor_scale": 0.16, "weight": 1.15, "group": "modifier_preferences", "label": "Left vs Right Alt preference", "requires": "alt_count"},
    "numpad_digit_ratio": {"floor_scale": 0.14, "weight": 1.7, "group": "alternative_keys", "label": "Numpad vs top-row digit usage", "requires": "digit_count"},
    "numpad_enter_ratio": {"floor_scale": 0.16, "weight": 1.3, "group": "alternative_keys", "label": "Numpad Enter vs main Enter", "requires": "enter_count"},
    "wasd_arrow_ratio": {"floor_scale": 0.16, "weight": 1.0, "group": "alternative_keys", "label": "WASD vs Arrow preference", "requires": "wasd_arrow_count"},
    "mouse_speed_median_px_s": {"floor_scale": 160.0, "weight": 1.0, "group": "mouse_behavior", "label": "Cursor median speed", "requires": "move_count"},
    "mouse_speed_p90_px_s": {"floor_scale": 300.0, "weight": 0.85, "group": "mouse_behavior", "label": "Cursor burst speed (p90)", "requires": "move_count"},
    "mouse_accel_median_px_s2": {"floor_scale": 450.0, "weight": 0.85, "group": "mouse_behavior", "label": "Cursor acceleration", "requires": "move_count"},
    "mouse_curvature_mean": {"floor_scale": 0.25, "weight": 1.0, "group": "mouse_behavior", "label": "Cursor path curvature", "requires": "move_count"},
    "click_dwell_median_ms": {"floor_scale": 25.0, "weight": 1.0, "group": "mouse_behavior", "label": "Click hold duration (ms)", "requires": "click_count"},
    "drag_ratio": {"floor_scale": 0.18, "weight": 0.8, "group": "mouse_behavior", "label": "Drag motion ratio", "requires": "move_count"},
    "touchpad_gesture_ratio": {"floor_scale": 0.18, "weight": 0.75, "group": "mouse_behavior", "label": "Touchpad gesture ratio", "requires": "touchpad_count"},
    "shortcut_cadence_ratio": {"floor_scale": 0.06, "weight": 0.85, "group": "modifier_preferences", "label": "Shortcut usage rate"},
}


def _compute_group_availability(counts: dict[str, int], stylometry_enabled: bool) -> set[str]:
    avail = {"temporal_dynamics", "correction_behavior"}
    if counts.get("shift_count", 0) > 0 or counts.get("ctrl_count", 0) > 0 or counts.get("alt_count", 0) > 0:
        avail.add("modifier_preferences")
    if counts.get("digit_count", 0) > 0 or counts.get("enter_count", 0) > 0 or counts.get("wasd_arrow_count", 0) > 0:
        avail.add("alternative_keys")
    if counts.get("move_count", 0) > 0 or counts.get("click_count", 0) > 0 or counts.get("touchpad_count", 0) > 0:
        avail.add("mouse_behavior")
    if stylometry_enabled:
        avail.add("linguistic_stylometry")
    return avail


def evaluate_biometric_partitions(
    *,
    genuine_scores: list[float],
    impostor_scores: list[float],
    threshold: float = 0.68,
) -> dict[str, Any]:
    """Compute held-out FAR, FRR, approximate EER, and ROC-AUC on separate test partitions."""
    if not genuine_scores or not impostor_scores:
        return {"valid": False, "reason": "Need both genuine and impostor held-out scores."}

    g = np.asarray(genuine_scores, dtype=np.float64)
    imp = np.asarray(impostor_scores, dtype=np.float64)
    frr = float(np.mean(g < threshold))
    far = float(np.mean(imp >= threshold))

    # Sweep thresholds for EER & ROC-AUC
    grid = np.linspace(0.0, 1.0, 101)
    best_diff = 2.0
    eer = 0.5
    eer_thresh = threshold
    tprs: list[float] = []
    fprs: list[float] = []
    for t in grid:
        cur_far = float(np.mean(imp >= t))
        cur_frr = float(np.mean(g < t))
        tprs.append(1.0 - cur_frr)
        fprs.append(cur_far)
        if abs(cur_far - cur_frr) < best_diff:
            best_diff = abs(cur_far - cur_frr)
            eer = (cur_far + cur_frr) / 2.0
            eer_thresh = float(t)

    # Sort by FPR ascending for trapezoidal AUC
    pairs = sorted(zip(fprs, tprs, strict=False))
    auc = 0.0
    for (x0, y0), (x1, y1) in zip(pairs, pairs[1:], strict=False):
        auc += (x1 - x0) * (y0 + y1) / 2.0

    return {
        "valid": True,
        "threshold": threshold,
        "far": round(far, 4),
        "frr": round(frr, 4),
        "eer": round(eer, 4),
        "eer_threshold": round(eer_thresh, 3),
        "roc_auc": round(max(0.0, min(1.0, auc)), 4),
        "genuine_count": len(genuine_scores),
        "impostor_count": len(impostor_scores),
    }


class CadenceEngine:
    """Manages consented enrollment, adaptive calibration & verification."""

    def __init__(self, vault: VaultStore) -> None:
        self.vault = vault

    def get_profile_status(self, user_sid: str) -> dict[str, Any]:
        enrolled = self.vault.load_cadence_enrollment(user_sid)
        if not enrolled:
            return {
                "enrolled": False,
                "consented": False,
                "calibration_status": "NOT_ENROLLED",
                "cross_session_count": 0,
                "model_version": 0,
                "stylometry_enabled": False,
                "user_sid": user_sid,
                "sample_count": 0,
                "keyboard_events_count": 0,
                "mouse_events_count": 0,
                "habits": [],
                "prior_weights": {
                    k: v["prior_weight"] for k, v in PROVISIONAL_FEATURE_GROUPS.items()
                },
                "effective_weights": {},
                "requirements": {
                    "min_samples": MIN_ENROLLMENT_SAMPLES,
                    "min_keyboard_events": MIN_ENROLLMENT_KEY_EVENTS,
                    "cross_session_target": CROSS_SESSION_CALIBRATION_TARGET,
                },
            }
        prof = enrolled["profile"]
        return {
            "enrolled": True,
            "consented": enrolled["consented"],
            "consent_timestamp": enrolled["consent_timestamp"],
            "calibration_status": prof.get("calibration_status", "PROVISIONAL"),
            "cross_session_count": prof.get("cross_session_count", 1),
            "model_version": prof.get("model_version", 1),
            "has_previous_version": bool(prof.get("previous_profile")),
            "stylometry_enabled": bool(prof.get("stylometry_enabled", False)),
            "stylometry_summary": prof.get("stylometry_profile") or None,
            "user_sid": user_sid,
            "sample_count": enrolled["sample_count"],
            "keyboard_events_count": enrolled["keyboard_events_count"],
            "mouse_events_count": enrolled["mouse_events_count"],
            "habits": prof.get("habits", []),
            "baseline_medians": prof.get("medians", {}),
            "prior_weights": prof.get("prior_weights", {}),
            "effective_weights": prof.get("effective_weights", {}),
            "available_groups": prof.get("available_groups", []),
            "updated_at": enrolled["updated_at"],
            "requirements": {
                "min_samples": MIN_ENROLLMENT_SAMPLES,
                "min_keyboard_events": MIN_ENROLLMENT_KEY_EVENTS,
                "cross_session_target": CROSS_SESSION_CALIBRATION_TARGET,
            },
        }

    def enroll_from_samples(
        self,
        *,
        user_sid: str,
        consented: bool,
        samples: list[dict[str, Any]],
        stylometry_consented: bool = False,
        style_texts: list[str] | None = None,
        min_samples: int = MIN_ENROLLMENT_SAMPLES,
        min_keyboard_events: int = MIN_ENROLLMENT_KEY_EVENTS,
    ) -> dict[str, Any]:
        if not consented:
            raise ValueError("Explicit consent is required before building a Cadence behavioral baseline.")
        if len(samples) < min_samples:
            raise ValueError(
                f"At least {min_samples} guided enrollment samples are required (got {len(samples)})."
            )

        extracted = [
            extract_cadence_features(
                s.get("key_events") or [],
                s.get("mouse_events") or [],
            )
            for s in samples
        ]
        total_keys = sum(e["counts"]["keyboard_events"] for e in extracted)
        total_mouse = sum(e["counts"]["mouse_events"] for e in extracted)
        if total_keys < min_keyboard_events:
            raise ValueError(
                f"Need at least {min_keyboard_events} non-content key timing events for enrollment (got {total_keys})."
            )

        medians: dict[str, float] = {}
        scales: dict[str, float] = {}
        aggregate_counts: dict[str, int] = {}
        for k_name in extracted[0]["counts"]:
            aggregate_counts[k_name] = sum(e["counts"].get(k_name, 0) for e in extracted)

        for feat, spec in _FEATURE_SPECS.items():
            req_count_key = spec.get("requires")
            if req_count_key:
                vals = [
                    e["vector"][feat]
                    for e in extracted
                    if e["counts"].get(req_count_key, 0) > 0
                ]
            else:
                vals = [e["vector"][feat] for e in extracted]

            if not vals:
                medians[feat] = float(extracted[0]["vector"].get(feat, 0.0))
                scales[feat] = float(spec["floor_scale"])
                continue
            arr = np.asarray(vals, dtype=np.float64)
            med = float(np.median(arr))
            mad = float(np.median(np.abs(arr - med))) * 1.4826
            medians[feat] = round(med, 4)
            scales[feat] = round(max(float(spec["floor_scale"]), mad), 4)

        stylometry_profile = None
        if stylometry_consented and style_texts:
            style_feats = [extract_stylometry_features(t) for t in style_texts if (t or "").strip()]
            if style_feats:
                stylometry_profile = merge_stylometry_profiles(style_feats)

        avail_groups = _compute_group_availability(aggregate_counts, stylometry_consented)
        effective_weights = compute_renormalized_weights(
            avail_groups,
            stylometry_enabled=stylometry_consented and bool(stylometry_profile),
        )
        prior_weights = {
            k: v["prior_weight"] for k, v in PROVISIONAL_FEATURE_GROUPS.items()
        }
        habits = self._summarize_habits(medians, aggregate_counts)

        profile_payload = {
            "version": 3,
            "model_version": 1,
            "calibration_status": "PROVISIONAL",
            "cross_session_count": 1,
            "medians": medians,
            "scales": scales,
            "counts": aggregate_counts,
            "habits": habits,
            "prior_weights": prior_weights,
            "effective_weights": effective_weights,
            "available_groups": sorted(avail_groups),
            "stylometry_enabled": bool(stylometry_consented),
            "stylometry_profile": stylometry_profile,
            "previous_profile": None,
        }
        saved = self.vault.save_cadence_enrollment(
            user_sid=user_sid,
            consented=True,
            sample_count=len(samples),
            keyboard_events_count=total_keys,
            mouse_events_count=total_mouse,
            profile_payload=profile_payload,
        )
        return {
            "enrolled": True,
            "consented": True,
            "calibration_status": "PROVISIONAL",
            "cross_session_count": 1,
            "model_version": 1,
            "stylometry_enabled": bool(stylometry_consented),
            "user_sid": user_sid,
            "sample_count": saved["sample_count"],
            "keyboard_events_count": saved["keyboard_events_count"],
            "mouse_events_count": saved["mouse_events_count"],
            "habits": habits,
            "baseline_medians": medians,
            "effective_weights": effective_weights,
            "available_groups": sorted(avail_groups),
        }

    def update_profile_from_authorized_session(
        self,
        *,
        user_sid: str,
        authorized: bool,
        key_events: list[dict[str, Any]],
        mouse_events: list[dict[str, Any]],
        style_text: str | None = None,
    ) -> dict[str, Any]:
        """Adapt profile ONLY from independently authorized genuine sessions (anti-poisoning)."""
        if not authorized:
            raise ValueError("Independent authorization is required before updating the Cadence model.")
        enrolled = self.vault.load_cadence_enrollment(user_sid)
        if not enrolled:
            raise ValueError("No enrolled Cadence baseline found to calibrate.")

        obs = extract_cadence_features(key_events, mouse_events)
        if obs["counts"]["keyboard_events"] < MIN_PROBE_EVENTS:
            raise ValueError(f"Need at least {MIN_PROBE_EVENTS} key events for calibration update.")

        old_prof = dict(enrolled["profile"])
        prev_snapshot = {k: v for k, v in old_prof.items() if k != "previous_profile"}

        new_medians = dict(old_prof["medians"])
        new_scales = dict(old_prof["scales"])
        old_counts = dict(old_prof.get("counts", {}))
        alpha = 0.25  # bounded EMA prevents sudden drift/poisoning

        for feat, spec in _FEATURE_SPECS.items():
            req_key = spec.get("requires")
            if req_key and obs["counts"].get(req_key, 0) == 0:
                continue
            obs_v = float(obs["vector"].get(feat, 0.0))
            base_v = float(new_medians.get(feat, obs_v))
            updated_v = (1.0 - alpha) * base_v + alpha * obs_v
            new_medians[feat] = round(updated_v, 4)
            # Update scale with stability floor
            diff = abs(obs_v - base_v)
            new_scales[feat] = round(
                max(float(spec["floor_scale"]), 0.75 * float(new_scales.get(feat, spec["floor_scale"])) + 0.25 * diff),
                4,
            )

        for k, v in obs["counts"].items():
            old_counts[k] = old_counts.get(k, 0) + int(v)

        cross_sessions = int(old_prof.get("cross_session_count", 1)) + 1
        cal_status = "CALIBRATED" if cross_sessions >= CROSS_SESSION_CALIBRATION_TARGET else "PROVISIONAL"
        stylo_enabled = bool(old_prof.get("stylometry_enabled", False))
        stylo_profile = old_prof.get("stylometry_profile")
        if stylo_enabled and style_text and style_text.strip():
            sf = extract_stylometry_features(style_text)
            if stylo_profile:
                stylo_profile = merge_stylometry_profiles([stylo_profile, sf])
            else:
                stylo_profile = sf

        avail_groups = _compute_group_availability(old_counts, stylo_enabled and bool(stylo_profile))
        effective_weights = compute_renormalized_weights(
            avail_groups,
            stylometry_enabled=stylo_enabled and bool(stylo_profile),
        )
        new_version = int(old_prof.get("model_version", 1)) + 1

        new_prof = {
            **old_prof,
            "model_version": new_version,
            "calibration_status": cal_status,
            "cross_session_count": cross_sessions,
            "medians": new_medians,
            "scales": new_scales,
            "counts": old_counts,
            "habits": self._summarize_habits(new_medians, old_counts),
            "effective_weights": effective_weights,
            "available_groups": sorted(avail_groups),
            "stylometry_profile": stylo_profile,
            "previous_profile": prev_snapshot,
            "last_calibrated_at": time.time(),
        }
        self.vault.save_cadence_enrollment(
            user_sid=user_sid,
            consented=True,
            sample_count=enrolled["sample_count"] + 1,
            keyboard_events_count=enrolled["keyboard_events_count"] + obs["counts"]["keyboard_events"],
            mouse_events_count=enrolled["mouse_events_count"] + obs["counts"]["mouse_events"],
            profile_payload=new_prof,
        )
        return self.get_profile_status(user_sid)

    def rollback_profile(self, user_sid: str) -> dict[str, Any]:
        """Restore the previous calibrated profile version if available."""
        enrolled = self.vault.load_cadence_enrollment(user_sid)
        if not enrolled or not enrolled["profile"].get("previous_profile"):
            raise ValueError("No previous Cadence model version available for rollback.")
        prev = enrolled["profile"]["previous_profile"]
        self.vault.save_cadence_enrollment(
            user_sid=user_sid,
            consented=enrolled["consented"],
            sample_count=max(1, enrolled["sample_count"] - 1),
            keyboard_events_count=enrolled["keyboard_events_count"],
            mouse_events_count=enrolled["mouse_events_count"],
            profile_payload=prev,
        )
        return self.get_profile_status(user_sid)

    def set_stylometry_consent(
        self,
        *,
        user_sid: str,
        enabled: bool,
        style_texts: list[str] | None = None,
    ) -> dict[str, Any]:
        """Enable/disable Enhanced Identity stylometry separately from timing consent."""
        enrolled = self.vault.load_cadence_enrollment(user_sid)
        if not enrolled:
            raise ValueError("Enroll a base Cadence timing profile first.")
        prof = dict(enrolled["profile"])
        prof["stylometry_enabled"] = bool(enabled)
        if not enabled:
            prof["stylometry_profile"] = None
        elif style_texts:
            feats = [extract_stylometry_features(t) for t in style_texts if (t or "").strip()]
            if feats:
                prof["stylometry_profile"] = merge_stylometry_profiles(feats)

        avail_groups = _compute_group_availability(
            prof.get("counts", {}),
            bool(enabled and prof.get("stylometry_profile")),
        )
        prof["available_groups"] = sorted(avail_groups)
        prof["effective_weights"] = compute_renormalized_weights(
            avail_groups,
            stylometry_enabled=bool(enabled and prof.get("stylometry_profile")),
        )
        self.vault.save_cadence_enrollment(
            user_sid=user_sid,
            consented=enrolled["consented"],
            sample_count=enrolled["sample_count"],
            keyboard_events_count=enrolled["keyboard_events_count"],
            mouse_events_count=enrolled["mouse_events_count"],
            profile_payload=prof,
        )
        return self.get_profile_status(user_sid)

    def delete_linguistic_profile(self, user_sid: str) -> dict[str, Any]:
        return self.set_stylometry_consent(user_sid=user_sid, enabled=False)

    def verify_session(
        self,
        *,
        user_sid: str,
        key_events: list[dict[str, Any]],
        mouse_events: list[dict[str, Any]],
        style_text: str | None = None,
        min_probe_events: int = MIN_PROBE_EVENTS,
    ) -> dict[str, Any]:
        enrolled = self.vault.load_cadence_enrollment(user_sid)
        if not enrolled:
            return {
                "status": "not_enrolled",
                "enrolled": False,
                "consistency_score": None,
                "anomaly_score": None,
                "confidence": "none",
                "explanation": "No local Cadence behavioral baseline is enrolled for this Windows profile.",
                "top_deviations": [],
                "observed_habits": [],
                "policy_note": "Behavioral telemetry never locks accounts automatically.",
            }

        spoof = detect_synthetic_input_anomaly(key_events)
        if spoof["suspected"]:
            return {
                "status": "anomalous_deviation",
                "enrolled": True,
                "consistency_score": 0.0,
                "anomaly_score": 1.0,
                "confidence": "high",
                "synthetic_input_suspected": True,
                "explanation": spoof["reason"],
                "top_deviations": [],
                "observed_habits": [],
                "policy_note": "Synthetic or automated keystroke timing rejected.",
            }

        observed = extract_cadence_features(key_events, mouse_events)
        k_n = observed["counts"]["keyboard_events"]
        m_n = observed["counts"]["mouse_events"]
        if k_n < min_probe_events and m_n < min_probe_events:
            return {
                "status": "insufficient_data",
                "enrolled": True,
                "consistency_score": None,
                "anomaly_score": None,
                "confidence": "low",
                "counts": observed["counts"],
                "explanation": (
                    f"Insufficient session events ({k_n} keyboard, {m_n} mouse; need >= {min_probe_events}) "
                    "to evaluate behavioral consistency reliably."
                ),
                "top_deviations": [],
                "observed_habits": observed["habits"],
                "policy_note": "Behavioral signal only; insufficient data is never flagged as an anomaly.",
            }

        profile = enrolled["profile"]
        medians = profile["medians"]
        scales = profile["scales"]
        base_counts = profile.get("counts", {})

        deviations: list[dict[str, Any]] = []
        weighted_z_sq_sum = 0.0
        weight_total = 0.0

        for feat, spec in _FEATURE_SPECS.items():
            req_key = spec.get("requires")
            if req_key:
                if observed["counts"].get(req_key, 0) == 0 or base_counts.get(req_key, 0) == 0:
                    continue
            elif k_n == 0:
                continue

            obs_val = float(observed["vector"].get(feat, 0.0))
            base_val = float(medians.get(feat, obs_val))
            scale = max(float(scales.get(feat, spec["floor_scale"])), 1e-4)
            z = abs(obs_val - base_val) / scale
            capped_z = min(z, 8.0)
            w = float(spec["weight"])
            weighted_z_sq_sum += w * (capped_z * capped_z)
            weight_total += w
            deviations.append(
                {
                    "feature": feat,
                    "label": spec["label"],
                    "baseline": round(base_val, 3),
                    "observed": round(obs_val, 3),
                    "z_score": round(z, 2),
                }
            )

        if weight_total <= 0.0:
            return {
                "status": "insufficient_data",
                "enrolled": True,
                "consistency_score": None,
                "anomaly_score": None,
                "confidence": "low",
                "counts": observed["counts"],
                "explanation": "No overlapping keyboard/mouse feature dimensions between baseline and session.",
                "top_deviations": [],
                "observed_habits": observed["habits"],
                "policy_note": "Behavioral signal only; never triggers automatic lockout.",
            }

        rms_z = math.sqrt(weighted_z_sq_sum / weight_total)
        timing_consistency = round(float(math.exp(-0.34 * max(0.0, rms_z - 0.25))), 3)
        timing_consistency = max(0.0, min(1.0, timing_consistency))

        # Optional Linguistic Stylometry fusion (capped at 8% prior, never overpowers timing)
        stylometry_res = None
        final_consistency = timing_consistency
        if (
            profile.get("stylometry_enabled")
            and profile.get("stylometry_profile")
            and style_text
        ):
            probe_style = extract_stylometry_features(style_text)
            stylometry_res = compare_stylometry(profile["stylometry_profile"], probe_style)
            if stylometry_res.get("available") and isinstance(stylometry_res.get("similarity"), float):
                final_consistency = round(
                    0.92 * timing_consistency + 0.08 * stylometry_res["similarity"],
                    3,
                )

        anomaly = round(1.0 - final_consistency, 3)

        if final_consistency >= 0.72:
            status = "consistent"
            explanation = "Observed keystroke & mouse dynamics match the enrolled operator profile."
        elif final_consistency >= 0.48:
            status = "mild_drift"
            explanation = "Moderate behavioral drift relative to baseline (fatigue, hardware change, or alternate posture possible)."
        else:
            status = "anomalous_deviation"
            explanation = (
                "Significant deviation from enrolled typing/pointer dynamics. Treat as an advisory signal — "
                "re-authenticate independently rather than assuming compromise alone."
            )

        deviations.sort(key=lambda d: d["z_score"], reverse=True)
        top_devs = [d for d in deviations if d["z_score"] >= 1.2][:5]
        coverage = (1 if k_n >= 25 else 0) + (1 if m_n >= 15 else 0)
        confidence = "high" if coverage == 2 and k_n >= 40 else ("medium" if k_n >= 20 else "low")

        return {
            "status": status,
            "enrolled": True,
            "calibration_status": profile.get("calibration_status", "PROVISIONAL"),
            "consistency_score": final_consistency,
            "timing_consistency": timing_consistency,
            "stylometry_comparison": stylometry_res,
            "anomaly_score": anomaly,
            "mean_robust_z": round(rms_z, 3),
            "confidence": confidence,
            "counts": observed["counts"],
            "explanation": explanation,
            "top_deviations": top_devs,
            "observed_habits": observed["habits"],
            "baseline_habits": profile.get("habits", []),
            "policy_note": "Behavioral cadence is non-punitive and never locks the system automatically.",
        }

    def delete_profile(self, user_sid: str) -> bool:
        return self.vault.delete_cadence_enrollment(user_sid)

    @staticmethod
    def _summarize_habits(medians: dict[str, float], counts: dict[str, int]) -> list[str]:
        habits: list[str] = [
            f"Median dwell {medians['dwell_median_ms']:.0f} ms / flight {medians['flight_median_ms']:.0f} ms"
        ]
        if counts.get("shift_count", 0) > 0:
            r = medians["left_shift_ratio"]
            habits.append(
                f"{'Left' if r >= 0.5 else 'Right'} Shift dominant ({round(max(r, 1.0 - r) * 100)}%)"
            )
        if counts.get("digit_count", 0) > 0:
            r = medians["numpad_digit_ratio"]
            habits.append(
                f"{'Numpad' if r >= 0.5 else 'Top-row'} digits ({round(max(r, 1.0 - r) * 100)}%)"
            )
        if counts.get("ctrl_count", 0) > 0:
            r = medians["left_ctrl_ratio"]
            habits.append(
                f"{'Left' if r >= 0.5 else 'Right'} Ctrl preference ({round(max(r, 1.0 - r) * 100)}%)"
            )
        if counts.get("move_count", 0) > 0:
            habits.append(
                f"Pointer median {medians['mouse_speed_median_px_s']:.0f} px/s, click {medians['click_dwell_median_ms']:.0f} ms"
            )
        return habits
