"""Consented behavioral enrollment & verification scoring for Genjutsu Cadence."""

from __future__ import annotations

import math
from typing import Any

import numpy as np

from backend.cadence.features import extract_cadence_features
from backend.vault.store import VaultStore

MIN_ENROLLMENT_SAMPLES = 3
MIN_ENROLLMENT_KEY_EVENTS = 30
MIN_PROBE_EVENTS = 12

# Sensitivity floors prevent noise while catching genuine physical habit shifts
_FEATURE_SPECS: dict[str, dict[str, Any]] = {
    "dwell_median_ms": {"floor_scale": 14.0, "weight": 1.35, "label": "Key hold dwell time (ms)"},
    "dwell_iqr_ms": {"floor_scale": 12.0, "weight": 0.75, "label": "Dwell spread IQR (ms)"},
    "flight_median_ms": {"floor_scale": 20.0, "weight": 1.35, "label": "Inter-key flight time (ms)"},
    "flight_iqr_ms": {"floor_scale": 18.0, "weight": 0.75, "label": "Flight spread IQR (ms)"},
    "rollover_ratio": {"floor_scale": 0.12, "weight": 1.1, "label": "Key rollover overlap ratio"},
    "pause_burst_ratio": {"floor_scale": 0.12, "weight": 0.8, "label": "Hesitation pause ratio"},
    "typing_cpm_est": {"floor_scale": 45.0, "weight": 1.0, "label": "Typing speed (CPM)"},
    "left_shift_ratio": {"floor_scale": 0.14, "weight": 1.8, "label": "Left vs Right Shift preference", "requires": "shift_count"},
    "left_ctrl_ratio": {"floor_scale": 0.16, "weight": 1.25, "label": "Left vs Right Ctrl preference", "requires": "ctrl_count"},
    "left_alt_ratio": {"floor_scale": 0.16, "weight": 1.15, "label": "Left vs Right Alt preference", "requires": "alt_count"},
    "numpad_digit_ratio": {"floor_scale": 0.14, "weight": 1.7, "label": "Numpad vs top-row digit usage", "requires": "digit_count"},
    "numpad_enter_ratio": {"floor_scale": 0.16, "weight": 1.3, "label": "Numpad Enter vs main Enter", "requires": "enter_count"},
    "backspace_delete_ratio": {"floor_scale": 0.18, "weight": 0.9, "label": "Backspace vs Delete ratio", "requires": "correction_count"},
    "error_correction_rate": {"floor_scale": 0.05, "weight": 0.8, "label": "Correction frequency"},
    "shortcut_cadence_ratio": {"floor_scale": 0.06, "weight": 0.85, "label": "Shortcut usage rate"},
    "mouse_speed_median_px_s": {"floor_scale": 160.0, "weight": 1.0, "label": "Cursor median speed", "requires": "move_count"},
    "mouse_speed_p90_px_s": {"floor_scale": 300.0, "weight": 0.85, "label": "Cursor burst speed (p90)", "requires": "move_count"},
    "mouse_accel_median_px_s2": {"floor_scale": 450.0, "weight": 0.85, "label": "Cursor acceleration", "requires": "move_count"},
    "mouse_curvature_mean": {"floor_scale": 0.25, "weight": 1.0, "label": "Cursor path curvature", "requires": "move_count"},
    "click_dwell_median_ms": {"floor_scale": 25.0, "weight": 1.0, "label": "Click hold duration (ms)", "requires": "click_count"},
    "drag_ratio": {"floor_scale": 0.18, "weight": 0.8, "label": "Drag motion ratio", "requires": "move_count"},
}


class CadenceEngine:
    """Manages consented enrollment and live/session consistency verification."""

    def __init__(self, vault: VaultStore) -> None:
        self.vault = vault

    def get_profile_status(self, user_sid: str) -> dict[str, Any]:
        enrolled = self.vault.load_cadence_enrollment(user_sid)
        if not enrolled:
            return {
                "enrolled": False,
                "consented": False,
                "user_sid": user_sid,
                "sample_count": 0,
                "keyboard_events_count": 0,
                "mouse_events_count": 0,
                "habits": [],
                "requirements": {
                    "min_samples": MIN_ENROLLMENT_SAMPLES,
                    "min_keyboard_events": MIN_ENROLLMENT_KEY_EVENTS,
                },
            }
        prof = enrolled["profile"]
        return {
            "enrolled": True,
            "consented": enrolled["consented"],
            "consent_timestamp": enrolled["consent_timestamp"],
            "user_sid": user_sid,
            "sample_count": enrolled["sample_count"],
            "keyboard_events_count": enrolled["keyboard_events_count"],
            "mouse_events_count": enrolled["mouse_events_count"],
            "habits": prof.get("habits", []),
            "baseline_medians": prof.get("medians", {}),
            "updated_at": enrolled["updated_at"],
            "requirements": {
                "min_samples": MIN_ENROLLMENT_SAMPLES,
                "min_keyboard_events": MIN_ENROLLMENT_KEY_EVENTS,
            },
        }

    def enroll_from_samples(
        self,
        *,
        user_sid: str,
        consented: bool,
        samples: list[dict[str, Any]],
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
                medians[feat] = float(extracted[0]["vector"][feat])
                scales[feat] = float(spec["floor_scale"])
                continue
            arr = np.asarray(vals, dtype=np.float64)
            med = float(np.median(arr))
            mad = float(np.median(np.abs(arr - med))) * 1.4826
            medians[feat] = round(med, 4)
            scales[feat] = round(max(float(spec["floor_scale"]), mad), 4)

        habits = self._summarize_habits(medians, aggregate_counts)
        profile_payload = {
            "version": 2,
            "medians": medians,
            "scales": scales,
            "counts": aggregate_counts,
            "habits": habits,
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
            "user_sid": user_sid,
            "sample_count": saved["sample_count"],
            "keyboard_events_count": saved["keyboard_events_count"],
            "mouse_events_count": saved["mouse_events_count"],
            "habits": habits,
            "baseline_medians": medians,
        }

    def verify_session(
        self,
        *,
        user_sid: str,
        key_events: list[dict[str, Any]],
        mouse_events: list[dict[str, Any]],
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

            obs_val = float(observed["vector"][feat])
            base_val = float(medians[feat])
            scale = max(float(scales[feat]), 1e-4)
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
        # Diagonal Mahalanobis RMS scaling: <= 1.2 consistent, 1.2..2.4 mild drift, >= 2.4 anomalous
        consistency = round(float(math.exp(-0.34 * max(0.0, rms_z - 0.25))), 3)
        consistency = max(0.0, min(1.0, consistency))
        anomaly = round(1.0 - consistency, 3)

        if consistency >= 0.72:
            status = "consistent"
            explanation = "Observed keystroke & mouse dynamics match the enrolled operator profile."
        elif consistency >= 0.48:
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
            "consistency_score": consistency,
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
