"""Personalized feature weighting, multi-model verification, and calibrated threshold selection."""

from __future__ import annotations

import math
from typing import Any

import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
from sklearn.svm import OneClassSVM

from backend.cadence.features import PROVISIONAL_FEATURE_GROUPS, compute_renormalized_weights

# Canonical feature specification with engineering priors & observation requirements
FEATURE_SPECS: dict[str, dict[str, Any]] = {
    "dwell_median_ms": {"floor_scale": 14.0, "weight": 1.5, "group": "temporal_dynamics", "label": "Key hold dwell time (ms)"},
    "dwell_iqr_ms": {"floor_scale": 12.0, "weight": 0.75, "group": "temporal_dynamics", "label": "Dwell spread IQR (ms)"},
    "flight_median_ms": {"floor_scale": 20.0, "weight": 1.6, "group": "temporal_dynamics", "label": "Inter-key flight time (ms)"},
    "flight_iqr_ms": {"floor_scale": 18.0, "weight": 0.8, "group": "temporal_dynamics", "label": "Flight spread IQR (ms)"},
    "keydown_to_keydown_median_ms": {"floor_scale": 22.0, "weight": 1.1, "group": "temporal_dynamics", "label": "Keydown-to-keydown latency (ms)"},
    "keyup_to_keyup_median_ms": {"floor_scale": 24.0, "weight": 0.95, "group": "temporal_dynamics", "label": "Keyup-to-keyup latency (ms)"},
    "digraph_latency_median_ms": {"floor_scale": 22.0, "weight": 1.0, "group": "temporal_dynamics", "label": "Digraph latency (ms)"},
    "trigraph_latency_median_ms": {"floor_scale": 40.0, "weight": 0.9, "group": "temporal_dynamics", "label": "Trigraph latency (ms)"},
    "typing_acceleration_ms": {"floor_scale": 25.0, "weight": 0.65, "group": "temporal_dynamics", "label": "Typing acceleration (ms)"},
    "rollover_ratio": {"floor_scale": 0.12, "weight": 1.1, "group": "temporal_dynamics", "label": "Key rollover overlap ratio"},
    "pause_burst_ratio": {"floor_scale": 0.12, "weight": 0.85, "group": "temporal_dynamics", "label": "Hesitation pause ratio"},
    "typing_cpm_est": {"floor_scale": 45.0, "weight": 1.0, "group": "correction_behavior", "label": "Typing speed (CPM)"},
    "correction_latency_median_ms": {"floor_scale": 35.0, "weight": 0.8, "group": "correction_behavior", "label": "Correction latency (ms)", "requires": "correction_count"},
    "editing_pause_ratio": {"floor_scale": 0.18, "weight": 0.65, "group": "correction_behavior", "label": "Editing pause ratio", "requires": "correction_count"},
    "backspace_delete_ratio": {"floor_scale": 0.18, "weight": 0.9, "group": "correction_behavior", "label": "Backspace vs Delete ratio", "requires": "correction_count"},
    "error_correction_rate": {"floor_scale": 0.05, "weight": 0.85, "group": "correction_behavior", "label": "Correction frequency"},
    "left_shift_ratio": {"floor_scale": 0.14, "weight": 1.8, "group": "modifier_preferences", "label": "Left vs Right Shift preference", "requires": "shift_count"},
    "caps_lock_ratio": {"floor_scale": 0.15, "weight": 0.85, "group": "modifier_preferences", "label": "Caps Lock vs Shift preference", "requires": "caps_count"},
    "left_ctrl_ratio": {"floor_scale": 0.16, "weight": 1.25, "group": "modifier_preferences", "label": "Left vs Right Ctrl preference", "requires": "ctrl_count"},
    "left_alt_ratio": {"floor_scale": 0.16, "weight": 1.15, "group": "modifier_preferences", "label": "Left vs Right Alt preference", "requires": "alt_count"},
    "shortcut_cadence_ratio": {"floor_scale": 0.06, "weight": 0.85, "group": "modifier_preferences", "label": "Shortcut usage rate"},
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
    "key_to_mouse_transition_ms": {"floor_scale": 120.0, "weight": 0.75, "group": "mouse_behavior", "label": "Key-to-mouse transition (ms)", "requires": "k_to_m_count"},
}

CORE_TIMING_KEYS = [
    "dwell_median_ms",
    "dwell_iqr_ms",
    "flight_median_ms",
    "flight_iqr_ms",
    "keydown_to_keydown_median_ms",
    "keyup_to_keyup_median_ms",
    "digraph_latency_median_ms",
    "trigraph_latency_median_ms",
    "rollover_ratio",
    "pause_burst_ratio",
    "typing_cpm_est",
    "error_correction_rate",
]


def wilson_ci(successes: int, total: int, z: float = 1.96) -> tuple[float, float]:
    """95% Wilson score confidence interval for binomial rates (FAR / FRR)."""
    if total <= 0:
        return (0.0, 1.0)
    p = successes / total
    denom = 1.0 + (z * z) / total
    center = (p + (z * z) / (2.0 * total)) / denom
    half = (z * math.sqrt((p * (1.0 - p) + (z * z) / (4.0 * total)) / total)) / denom
    return (round(max(0.0, center - half), 4), round(min(1.0, center + half), 4))


def learn_personalized_weights(
    genuine_vectors: list[dict[str, float]],
    genuine_counts: list[dict[str, int]],
    impostor_vectors: list[dict[str, float]] | None = None,
) -> dict[str, Any]:
    """
    Learn per-feature reliability weights from genuine sessions (+ optional impostor reference).
    Prevents rare features from receiving inflated weights and damps collinear redundancy.
    """
    prior_weights = {k: float(s["weight"]) for k, s in FEATURE_SPECS.items()}
    if len(genuine_vectors) < 2:
        return {
            "learned_weights": dict(prior_weights),
            "prior_weights": prior_weights,
            "feature_reliability": {},
            "weight_source": "provisional_priors",
        }

    # Build matrix for redundancy correlation check
    keys = list(FEATURE_SPECS.keys())
    mat = np.array([[float(v.get(k, 0.0)) for k in keys] for v in genuine_vectors], dtype=np.float64)
    redundancy: dict[str, float] = {k: 1.0 for k in keys}
    if len(genuine_vectors) >= 4:
        for idx, k in enumerate(keys):
            col = mat[:, idx]
            if np.std(col) < 1e-6:
                continue
            max_corr = 0.0
            for jdx in range(idx):
                other = mat[:, jdx]
                if np.std(other) < 1e-6:
                    continue
                corr = abs(float(np.corrcoef(col, other)[0, 1]))
                if not math.isnan(corr):
                    max_corr = max(max_corr, corr)
            if max_corr > 0.85:
                # Damp redundant feature contribution smoothly
                redundancy[k] = round(max(0.35, 1.0 - (max_corr - 0.85) * 3.0), 4)

    learned: dict[str, float] = {}
    reliability_report: dict[str, dict[str, Any]] = {}
    for k, spec in FEATURE_SPECS.items():
        req = spec.get("requires")
        vals = []
        obs_total = 0
        for v, c in zip(genuine_vectors, genuine_counts, strict=False):
            if req:
                cnt = int(c.get(req, 0))
                if cnt <= 0:
                    continue
                obs_total += cnt
            else:
                obs_total += int(c.get("keyboard_events", 0))
            vals.append(float(v.get(k, 0.0)))

        availability = len(vals) / max(len(genuine_vectors), 1)
        if len(vals) < 2:
            # Insufficient observations: keep conservative damped prior
            w = round(float(spec["weight"]) * max(0.35, availability), 4)
            learned[k] = w
            reliability_report[k] = {
                "prior_weight": float(spec["weight"]),
                "learned_weight": w,
                "stability": 0.5,
                "separation": 0.0,
                "redundancy_factor": redundancy[k],
                "availability": round(availability, 3),
                "observations": obs_total,
            }
            continue

        arr = np.asarray(vals, dtype=np.float64)
        med = float(np.median(arr))
        mad = float(np.median(np.abs(arr - med))) * 1.4826
        scale = max(mad, float(spec["floor_scale"]))
        stability = 1.0 / (1.0 + (mad / max(float(spec["floor_scale"]), 1e-3)))

        separation = 0.5
        if impostor_vectors:
            imp_vals = [float(iv.get(k, 0.0)) for iv in impostor_vectors if k in iv]
            if len(imp_vals) >= 2:
                imp_arr = np.asarray(imp_vals, dtype=np.float64)
                imp_med = float(np.median(imp_arr))
                imp_mad = float(np.median(np.abs(imp_arr - imp_med))) * 1.4826
                fisher = abs(med - imp_med) / max(scale + imp_mad, 1e-3)
                separation = min(1.5, 0.4 + 0.5 * fisher)

        obs_quality = min(1.0, obs_total / (6.0 if req else 40.0))
        multiplier = (0.45 + 0.65 * stability) * (0.65 + 0.35 * separation) * obs_quality * redundancy[k]
        w = round(max(0.15, min(float(spec["weight"]) * 1.6, float(spec["weight"]) * multiplier)), 4)
        learned[k] = w
        reliability_report[k] = {
            "prior_weight": float(spec["weight"]),
            "learned_weight": w,
            "stability": round(stability, 4),
            "separation": round(separation, 4),
            "redundancy_factor": redundancy[k],
            "availability": round(availability, 3),
            "observations": obs_total,
        }

    return {
        "learned_weights": learned,
        "prior_weights": prior_weights,
        "feature_reliability": reliability_report,
        "weight_source": "personalized_learned",
    }


class MultiModelVerifier:
    """
    Combines:
      1. Family-wise robust median/MAD distance
      2. Regularized diagonal Mahalanobis distance
      3. One-Class SVM (when >= 5 genuine sessions exist)
      4. Isolation Forest (when >= 6 genuine sessions exist)
    Separates biometric similarity, evidence sufficiency, model uncertainty, and decision outcome.
    """

    def __init__(self, genuine_vectors: list[dict[str, float]]) -> None:
        self.genuine_vectors = genuine_vectors
        self.scaler: StandardScaler | None = None
        self.ocsvm: OneClassSVM | None = None
        self.iforest: IsolationForest | None = None
        self._diag_means: np.ndarray | None = None
        self._diag_stds: np.ndarray | None = None
        self._fit_models()

    def _fit_models(self) -> None:
        if len(self.genuine_vectors) < 3:
            return
        x = np.array([[float(v.get(k, 0.0)) for k in CORE_TIMING_KEYS] for v in self.genuine_vectors], dtype=np.float64)
        self._diag_means = np.median(x, axis=0)
        raw_std = np.std(x, axis=0)
        floors = np.array([float(FEATURE_SPECS[k]["floor_scale"]) for k in CORE_TIMING_KEYS], dtype=np.float64)
        self._diag_stds = np.maximum(raw_std, floors * 0.75)

        if len(self.genuine_vectors) >= 5:
            self.scaler = StandardScaler()
            xs = self.scaler.fit_transform(x)
            self.ocsvm = OneClassSVM(kernel="rbf", gamma="scale", nu=0.12)
            self.ocsvm.fit(xs)

        if len(self.genuine_vectors) >= 6:
            self.iforest = IsolationForest(n_estimators=64, contamination=0.08, random_state=42)
            self.iforest.fit(x)

    def score_probe(
        self,
        *,
        probe_vec: dict[str, float],
        probe_counts: dict[str, int],
        probe_quality: dict[str, Any],
        baseline_medians: dict[str, float],
        baseline_scales: dict[str, float],
        weights_map: dict[str, float],
        available_groups: set[str],
        stylometry_enabled: bool,
        stylometry_score: float | None = None,
        integrity_ok: bool = True,
        integrity_reason: str | None = None,
        threshold: float = 0.68,
    ) -> dict[str, Any]:
        if not integrity_ok:
            return {
                "outcome": "FAILED_INTEGRITY",
                "biometric_similarity": 0.0,
                "evidence_sufficiency": "insufficient",
                "model_uncertainty": 1.0,
                "family_scores": {},
                "model_scores": {},
                "explanation": integrity_reason or "Input integrity validation failed.",
            }

        # 1. Family-wise robust Median/MAD scoring
        group_weights = compute_renormalized_weights(available_groups, stylometry_enabled=stylometry_enabled)
        family_dists: dict[str, list[tuple[float, float]]] = {}
        deviations: list[dict[str, Any]] = []

        for k, spec in FEATURE_SPECS.items():
            grp = spec["group"]
            if grp not in available_groups:
                continue
            req = spec.get("requires")
            if req and int(probe_counts.get(req, 0)) <= 0:
                continue
            scale = max(float(baseline_scales.get(k, spec["floor_scale"])), float(spec["floor_scale"]))
            base_val = float(baseline_medians.get(k, probe_vec.get(k, 0.0)))
            cur_val = float(probe_vec.get(k, 0.0))
            z = abs(cur_val - base_val) / scale
            w = float(weights_map.get(k, spec["weight"]))
            family_dists.setdefault(grp, []).append((z, w))
            deviations.append({
                "feature": k,
                "label": spec["label"],
                "z_score": round(z, 3),
                "baseline": round(base_val, 3),
                "observed": round(cur_val, 3),
            })

        family_scores: dict[str, float] = {}
        weighted_sum = 0.0
        log_geom_sum = 0.0
        used_gw = 0.0
        for grp, pairs in family_dists.items():
            if not pairs:
                continue
            gw = float(group_weights.get(grp, 0.1))
            w_sum = sum(w for _, w in pairs)
            rms_z = math.sqrt(sum((min(z, 8.0) ** 2) * w for z, w in pairs) / max(w_sum, 1e-6))
            fam_sim = math.exp(-0.45 * max(0.0, rms_z - 0.35))
            family_scores[grp] = round(fam_sim, 4)
            weighted_sum += fam_sim * gw
            log_geom_sum += gw * math.log(max(fam_sim, 1e-4))
            used_gw += gw

        if stylometry_enabled and stylometry_score is not None and "linguistic_stylometry" in group_weights:
            gw = float(group_weights["linguistic_stylometry"])
            fam_s = max(1e-4, float(stylometry_score))
            family_scores["linguistic_stylometry"] = round(fam_s, 4)
            weighted_sum += fam_s * gw
            log_geom_sum += gw * math.log(fam_s)
            used_gw += gw

        if used_gw > 0:
            arith_sim = weighted_sum / used_gw
            geom_sim = math.exp(log_geom_sum / used_gw)
            mad_similarity = 0.65 * arith_sim + 0.35 * geom_sim
        else:
            mad_similarity = 0.0
        model_scores: dict[str, float] = {"robust_mad": round(mad_similarity, 4)}

        # 2. Regularized Diagonal Mahalanobis
        x_probe = np.array([[float(probe_vec.get(k, 0.0)) for k in CORE_TIMING_KEYS]], dtype=np.float64)
        if self._diag_means is not None and self._diag_stds is not None:
            d_vec = np.abs(x_probe[0] - self._diag_means) / self._diag_stds
            mahal_dist = float(np.sqrt(np.mean(np.square(d_vec))))
            mahal_sim = math.exp(-0.42 * max(0.0, mahal_dist - 0.35))
            model_scores["mahalanobis_diag"] = round(mahal_sim, 4)

        # 3. One-Class SVM
        if self.ocsvm is not None and self.scaler is not None:
            xs_p = self.scaler.transform(x_probe)
            dec = float(self.ocsvm.decision_function(xs_p)[0])
            svm_sim = 1.0 / (1.0 + math.exp(-2.2 * dec))
            model_scores["one_class_svm"] = round(svm_sim, 4)

        # 4. Isolation Forest
        if self.iforest is not None:
            dec_if = float(self.iforest.decision_function(x_probe)[0])
            if_sim = 1.0 / (1.0 + math.exp(-6.0 * dec_if))
            model_scores["isolation_forest"] = round(if_sim, 4)

        # Calibrated fusion across available models
        fusion_weights = {"robust_mad": 0.50, "mahalanobis_diag": 0.25, "one_class_svm": 0.15, "isolation_forest": 0.10}
        fused_num = sum(model_scores[m] * fusion_weights[m] for m in model_scores)
        fused_den = sum(fusion_weights[m] for m in model_scores)
        fused_sim = round(fused_num / max(fused_den, 1e-6), 4)

        # Uncertainty = model disagreement + low observation penalty
        vals = list(model_scores.values())
        model_spread = float(np.std(vals)) if len(vals) > 1 else 0.12
        obs_penalty = 0.0 if probe_quality.get("data_sufficiency") == "sufficient" else 0.18
        uncertainty = round(min(1.0, model_spread * 1.5 + obs_penalty), 4)

        sufficiency = str(probe_quality.get("data_sufficiency", "insufficient"))
        if sufficiency == "insufficient":
            outcome = "INCONCLUSIVE"
        elif fused_sim >= threshold and uncertainty <= 0.35:
            outcome = "CONSISTENT"
        elif fused_sim >= (threshold - 0.08) or uncertainty > 0.35:
            outcome = "INCONCLUSIVE"
        else:
            outcome = "INCONSISTENT"

        deviations.sort(key=lambda d: d["z_score"], reverse=True)
        return {
            "outcome": outcome,
            "biometric_similarity": fused_sim,
            "evidence_sufficiency": sufficiency,
            "model_uncertainty": uncertainty,
            "family_scores": family_scores,
            "model_scores": model_scores,
            "effective_weights": group_weights,
            "top_deviations": deviations[:8],
        }


def calibrate_thresholds_from_partitions(
    *,
    genuine_scores: list[float],
    impostor_scores: list[float],
    target_far: float = 0.01,
) -> dict[str, Any]:
    """
    Select operating threshold from held-out genuine vs independent impostor scores
    without leaking test data, reporting Wilson 95% confidence intervals and minimum detectable FAR.
    """
    if not genuine_scores or not impostor_scores:
        return {"valid": False, "reason": "Need both held-out genuine and independent impostor scores."}

    g = np.asarray(genuine_scores, dtype=np.float64)
    imp = np.asarray(impostor_scores, dtype=np.float64)
    grid = np.linspace(0.30, 0.98, 69)

    chosen_t = 0.72
    best_frr = 1.0
    for t in grid:
        far_t = float(np.mean(imp >= t))
        frr_t = float(np.mean(g < t))
        if far_t <= target_far and frr_t < best_frr:
            best_frr = frr_t
            chosen_t = float(t)

    # EER sweep
    best_diff = 2.0
    eer = 0.5
    eer_t = chosen_t
    tprs, fprs = [], []
    for t in np.linspace(0.0, 1.0, 101):
        cfar = float(np.mean(imp >= t))
        cfrr = float(np.mean(g < t))
        tprs.append(1.0 - cfrr)
        fprs.append(cfar)
        if abs(cfar - cfrr) < best_diff:
            best_diff = abs(cfar - cfrr)
            eer = (cfar + cfrr) / 2.0
            eer_t = float(t)

    pairs = sorted(zip(fprs, tprs, strict=False))
    auc = sum((x1 - x0) * (y0 + y1) / 2.0 for (x0, y0), (x1, y1) in zip(pairs, pairs[1:], strict=False))

    fa_count = int(np.sum(imp >= chosen_t))
    fr_count = int(np.sum(g < chosen_t))
    far = fa_count / len(imp)
    frr = fr_count / len(g)
    min_detectable_far = round(1.0 / len(imp), 6)

    return {
        "valid": True,
        "selected_threshold": round(chosen_t, 3),
        "target_far": target_far,
        "far": round(far, 4),
        "far_ci_95": wilson_ci(fa_count, len(imp)),
        "frr": round(frr, 4),
        "frr_ci_95": wilson_ci(fr_count, len(g)),
        "eer": round(eer, 4),
        "eer_threshold": round(eer_t, 3),
        "roc_auc": round(max(0.0, min(1.0, auc)), 4),
        "genuine_count": len(g),
        "impostor_count": len(imp),
        "min_detectable_far": min_detectable_far,
        "uncertainty_note": (
            f"With {len(imp)} independent impostor probes, minimum detectable FAR is {min_detectable_far:.4%}; "
            "0.01% FAR claims require >= 10,000 independent impostor trials."
            if len(imp) < 10_000
            else None
        ),
    }
