"""Consented behavioral enrollment, adaptive calibration & verification scoring for Cadence 2.0."""

from __future__ import annotations

import math
import time
from typing import Any

import numpy as np

from backend.cadence.ensemble import (
    FEATURE_SPECS,
    MultiModelVerifier,
    calibrate_thresholds_from_partitions,
    learn_personalized_weights,
)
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
_FEATURE_SPECS = FEATURE_SPECS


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
                "model_maturity": "not_enrolled",
                "learned_weights": {},
                "feature_reliability": {},
                "validated_threshold": None,
                "validation_report": None,
                "drift_streak": 0,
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
            "model_maturity": prof.get("model_maturity", "provisional"),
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
            "learned_weights": prof.get("learned_weights", {}),
            "feature_reliability": prof.get("feature_reliability", {}),
            "validated_threshold": prof.get("validated_threshold"),
            "validation_report": prof.get("validation_report"),
            "drift_streak": prof.get("drift_streak", 0),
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
        sample_vectors = [e["vector"] for e in extracted][-24:]
        sample_counts = [e["counts"] for e in extracted][-24:]
        weight_learning = learn_personalized_weights(sample_vectors, sample_counts)
        habits = self._summarize_habits(medians, aggregate_counts)

        profile_payload = {
            "version": 4,
            "model_version": 1,
            "calibration_status": "PROVISIONAL",
            "model_maturity": "provisional",
            "cross_session_count": 1,
            "medians": medians,
            "scales": scales,
            "counts": aggregate_counts,
            "sample_vectors": sample_vectors,
            "sample_counts": sample_counts,
            "habits": habits,
            "prior_weights": prior_weights,
            "learned_weights": weight_learning["learned_weights"],
            "feature_reliability": weight_learning["feature_reliability"],
            "effective_weights": effective_weights,
            "available_groups": sorted(avail_groups),
            "validated_threshold": None,
            "validation_report": None,
            "drift_streak": 0,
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

        synth = detect_synthetic_input_anomaly(key_events)
        if synth["suspected"]:
            raise ValueError(synth["reason"] or "Synthetic input rejected from profile calibration.")

        old_prof = dict(enrolled["profile"])
        prev_snapshot = {k: v for k, v in old_prof.items() if k != "previous_profile"}

        # Anti-poisoning & drift guard: only high-confidence CONSISTENT sessions may adapt the baseline
        probe_check = self.verify_session(user_sid=user_sid, key_events=key_events, mouse_events=mouse_events, style_text=style_text)
        sim_val = probe_check.get("consistency_score")
        drift_streak = int(old_prof.get("drift_streak", 0))
        if probe_check.get("outcome") != "CONSISTENT" or (isinstance(sim_val, float) and sim_val < 0.68):
            drift_streak += 1
            maturity = "recalibration_required" if drift_streak >= 2 else "drift_suspected"
            old_prof["drift_streak"] = drift_streak
            old_prof["model_maturity"] = maturity
            self.vault.save_cadence_enrollment(
                user_sid=user_sid,
                consented=True,
                sample_count=enrolled["sample_count"],
                keyboard_events_count=enrolled["keyboard_events_count"],
                mouse_events_count=enrolled["mouse_events_count"],
                profile_payload=old_prof,
            )
            raise ValueError(
                f"Session did not meet high-confidence CONSISTENT criteria ({maturity}); baseline preserved without poisoning."
            )
        drift_streak = 0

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
        sample_vectors = list(old_prof.get("sample_vectors", []))
        sample_counts = list(old_prof.get("sample_counts", []))
        sample_vectors.append(obs["vector"])
        sample_counts.append(obs["counts"])
        sample_vectors = sample_vectors[-24:]
        sample_counts = sample_counts[-24:]
        weight_learning = learn_personalized_weights(sample_vectors, sample_counts)

        if old_prof.get("validated_threshold") is not None:
            maturity = "validated"
        elif cross_sessions >= CROSS_SESSION_CALIBRATION_TARGET:
            maturity = "validation_pending"
        else:
            maturity = "calibration_in_progress"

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
            "model_maturity": maturity,
            "drift_streak": drift_streak,
            "cross_session_count": cross_sessions,
            "medians": new_medians,
            "scales": new_scales,
            "counts": old_counts,
            "sample_vectors": sample_vectors,
            "sample_counts": sample_counts,
            "learned_weights": weight_learning["learned_weights"],
            "feature_reliability": weight_learning["feature_reliability"],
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

    def validate_profile_thresholds(
        self,
        *,
        user_sid: str,
        genuine_samples: list[dict[str, Any]],
        impostor_samples: list[dict[str, Any]],
        target_far: float = 0.01,
    ) -> dict[str, Any]:
        """Calibrate threshold & learn between-user feature separation on held-out partitions."""
        enrolled = self.vault.load_cadence_enrollment(user_sid)
        if not enrolled:
            raise ValueError("Enroll a Cadence profile before running threshold validation.")

        prof = dict(enrolled["profile"])
        g_ext = [extract_cadence_features(s.get("key_events") or [], s.get("mouse_events") or []) for s in genuine_samples]
        i_ext = [extract_cadence_features(s.get("key_events") or [], s.get("mouse_events") or []) for s in impostor_samples]

        # Learn personalized weights incorporating between-user separation
        weight_learning = learn_personalized_weights(
            list(prof.get("sample_vectors", [])) + [e["vector"] for e in g_ext],
            list(prof.get("sample_counts", [])) + [e["counts"] for e in g_ext],
            impostor_vectors=[e["vector"] for e in i_ext],
        )

        verifier = MultiModelVerifier(prof.get("sample_vectors", []))
        g_scores: list[float] = []
        i_scores: list[float] = []
        for e in g_ext:
            avail = _compute_group_availability(e["counts"], False)
            res = verifier.score_probe(
                probe_vec=e["vector"],
                probe_counts=e["counts"],
                probe_quality=e["quality"],
                baseline_medians=prof["medians"],
                baseline_scales=prof["scales"],
                weights_map=weight_learning["learned_weights"],
                available_groups=avail,
                stylometry_enabled=False,
            )
            g_scores.append(res["biometric_similarity"])

        for e in i_ext:
            avail = _compute_group_availability(e["counts"], False)
            res = verifier.score_probe(
                probe_vec=e["vector"],
                probe_counts=e["counts"],
                probe_quality=e["quality"],
                baseline_medians=prof["medians"],
                baseline_scales=prof["scales"],
                weights_map=weight_learning["learned_weights"],
                available_groups=avail,
                stylometry_enabled=False,
            )
            i_scores.append(res["biometric_similarity"])

        report = calibrate_thresholds_from_partitions(
            genuine_scores=g_scores,
            impostor_scores=i_scores,
            target_far=target_far,
        )
        if report.get("valid"):
            prof["learned_weights"] = weight_learning["learned_weights"]
            prof["feature_reliability"] = weight_learning["feature_reliability"]
            prof["validated_threshold"] = report["selected_threshold"]
            prof["validation_report"] = report
            prof["model_maturity"] = "validated"
            self.vault.save_cadence_enrollment(
                user_sid=user_sid,
                consented=True,
                sample_count=enrolled["sample_count"],
                keyboard_events_count=enrolled["keyboard_events_count"],
                mouse_events_count=enrolled["mouse_events_count"],
                profile_payload=prof,
            )
        return report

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

    def validate_profile_thresholds(
        self,
        *,
        user_sid: str,
        genuine_samples: list[dict[str, Any]],
        impostor_samples: list[dict[str, Any]],
        target_far: float = 0.01,
    ) -> dict[str, Any]:
        """Calibrate threshold & learn between-user feature separation on held-out partitions."""
        enrolled = self.vault.load_cadence_enrollment(user_sid)
        if not enrolled:
            raise ValueError("Enroll a Cadence profile before running threshold validation.")

        prof = dict(enrolled["profile"])
        g_ext = [extract_cadence_features(s.get("key_events") or [], s.get("mouse_events") or []) for s in genuine_samples]
        i_ext = [extract_cadence_features(s.get("key_events") or [], s.get("mouse_events") or []) for s in impostor_samples]

        # Learn personalized weights incorporating between-user separation
        weight_learning = learn_personalized_weights(
            list(prof.get("sample_vectors", [])) + [e["vector"] for e in g_ext],
            list(prof.get("sample_counts", [])) + [e["counts"] for e in g_ext],
            impostor_vectors=[e["vector"] for e in i_ext],
        )

        verifier = MultiModelVerifier(prof.get("sample_vectors", []))
        g_scores: list[float] = []
        i_scores: list[float] = []
        for e in g_ext:
            avail = _compute_group_availability(e["counts"], False)
            res = verifier.score_probe(
                probe_vec=e["vector"],
                probe_counts=e["counts"],
                probe_quality=e["quality"],
                baseline_medians=prof["medians"],
                baseline_scales=prof["scales"],
                weights_map=weight_learning["learned_weights"],
                available_groups=avail,
                stylometry_enabled=False,
            )
            g_scores.append(res["biometric_similarity"])

        for e in i_ext:
            avail = _compute_group_availability(e["counts"], False)
            res = verifier.score_probe(
                probe_vec=e["vector"],
                probe_counts=e["counts"],
                probe_quality=e["quality"],
                baseline_medians=prof["medians"],
                baseline_scales=prof["scales"],
                weights_map=weight_learning["learned_weights"],
                available_groups=avail,
                stylometry_enabled=False,
            )
            i_scores.append(res["biometric_similarity"])

        report = calibrate_thresholds_from_partitions(
            genuine_scores=g_scores,
            impostor_scores=i_scores,
            target_far=target_far,
        )
        if report.get("valid"):
            prof["learned_weights"] = weight_learning["learned_weights"]
            prof["feature_reliability"] = weight_learning["feature_reliability"]
            prof["validated_threshold"] = report["selected_threshold"]
            prof["validation_report"] = report
            prof["model_maturity"] = "validated"
            self.vault.save_cadence_enrollment(
                user_sid=user_sid,
                consented=True,
                sample_count=enrolled["sample_count"],
                keyboard_events_count=enrolled["keyboard_events_count"],
                mouse_events_count=enrolled["mouse_events_count"],
                profile_payload=prof,
            )
        return report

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

    def validate_profile_thresholds(
        self,
        *,
        user_sid: str,
        genuine_samples: list[dict[str, Any]],
        impostor_samples: list[dict[str, Any]],
        target_far: float = 0.01,
    ) -> dict[str, Any]:
        """Calibrate threshold & learn between-user feature separation on held-out partitions."""
        enrolled = self.vault.load_cadence_enrollment(user_sid)
        if not enrolled:
            raise ValueError("Enroll a Cadence profile before running threshold validation.")

        prof = dict(enrolled["profile"])
        g_ext = [extract_cadence_features(s.get("key_events") or [], s.get("mouse_events") or []) for s in genuine_samples]
        i_ext = [extract_cadence_features(s.get("key_events") or [], s.get("mouse_events") or []) for s in impostor_samples]

        # Learn personalized weights incorporating between-user separation
        weight_learning = learn_personalized_weights(
            list(prof.get("sample_vectors", [])) + [e["vector"] for e in g_ext],
            list(prof.get("sample_counts", [])) + [e["counts"] for e in g_ext],
            impostor_vectors=[e["vector"] for e in i_ext],
        )

        verifier = MultiModelVerifier(prof.get("sample_vectors", []))
        g_scores: list[float] = []
        i_scores: list[float] = []
        for e in g_ext:
            avail = _compute_group_availability(e["counts"], False)
            res = verifier.score_probe(
                probe_vec=e["vector"],
                probe_counts=e["counts"],
                probe_quality=e["quality"],
                baseline_medians=prof["medians"],
                baseline_scales=prof["scales"],
                weights_map=weight_learning["learned_weights"],
                available_groups=avail,
                stylometry_enabled=False,
            )
            g_scores.append(res["biometric_similarity"])

        for e in i_ext:
            avail = _compute_group_availability(e["counts"], False)
            res = verifier.score_probe(
                probe_vec=e["vector"],
                probe_counts=e["counts"],
                probe_quality=e["quality"],
                baseline_medians=prof["medians"],
                baseline_scales=prof["scales"],
                weights_map=weight_learning["learned_weights"],
                available_groups=avail,
                stylometry_enabled=False,
            )
            i_scores.append(res["biometric_similarity"])

        report = calibrate_thresholds_from_partitions(
            genuine_scores=g_scores,
            impostor_scores=i_scores,
            target_far=target_far,
        )
        if report.get("valid"):
            prof["learned_weights"] = weight_learning["learned_weights"]
            prof["feature_reliability"] = weight_learning["feature_reliability"]
            prof["validated_threshold"] = report["selected_threshold"]
            prof["validation_report"] = report
            prof["model_maturity"] = "validated"
            self.vault.save_cadence_enrollment(
                user_sid=user_sid,
                consented=True,
                sample_count=enrolled["sample_count"],
                keyboard_events_count=enrolled["keyboard_events_count"],
                mouse_events_count=enrolled["mouse_events_count"],
                profile_payload=prof,
            )
        return report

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
        weights_map = profile.get("learned_weights") or {k: float(s["weight"]) for k, s in _FEATURE_SPECS.items()}
        avail_groups = _compute_group_availability(
            observed["counts"],
            bool(profile.get("stylometry_enabled") and profile.get("stylometry_profile") and style_text),
        )

        # Optional Linguistic Stylometry fusion (capped at 8% prior, never overpowers timing)
        stylometry_res = None
        stylometry_sim: float | None = None
        if (
            profile.get("stylometry_enabled")
            and profile.get("stylometry_profile")
            and style_text
        ):
            probe_style = extract_stylometry_features(style_text)
            stylometry_res = compare_stylometry(profile["stylometry_profile"], probe_style)
            if stylometry_res.get("available") and isinstance(stylometry_res.get("similarity"), float):
                stylometry_sim = float(stylometry_res["similarity"])

        verifier = MultiModelVerifier(profile.get("sample_vectors", []))
        threshold = float(profile.get("validated_threshold") or 0.68)
        ensemble_res = verifier.score_probe(
            probe_vec=observed["vector"],
            probe_counts=observed["counts"],
            probe_quality=observed["quality"],
            baseline_medians=medians,
            baseline_scales=scales,
            weights_map=weights_map,
            available_groups=avail_groups,
            stylometry_enabled=bool(stylometry_sim is not None),
            stylometry_score=stylometry_sim,
            threshold=threshold,
        )

        final_consistency = round(float(ensemble_res["biometric_similarity"]), 3)
        timing_consistency = round(
            float(ensemble_res["model_scores"].get("robust_mad", final_consistency)),
            3,
        )
        anomaly = round(1.0 - final_consistency, 3)

        outcome = ensemble_res["outcome"]
        if outcome == "CONSISTENT":
            status = "consistent"
            explanation = "Observed keystroke & mouse dynamics match the enrolled operator profile."
        elif outcome == "INCONCLUSIVE":
            status = "mild_drift"
            explanation = (
                "Evidence is borderline or uncertain (fatigue, hardware change, or limited observations possible)."
            )
        else:
            status = "anomalous_deviation"
            explanation = (
                "Significant deviation from enrolled typing/pointer dynamics. Treat as an advisory signal — "
                "re-authenticate independently rather than assuming compromise alone."
            )

        top_devs = [d for d in ensemble_res["top_deviations"] if d["z_score"] >= 1.2][:8]
        coverage = (1 if k_n >= 25 else 0) + (1 if m_n >= 15 else 0)
        confidence = "high" if coverage == 2 and k_n >= 40 else ("medium" if k_n >= 20 else "low")

        return {
            "status": status,
            "outcome": outcome,
            "enrolled": True,
            "calibration_status": profile.get("calibration_status", "PROVISIONAL"),
            "model_maturity": profile.get("model_maturity", "provisional"),
            "consistency_score": final_consistency,
            "biometric_similarity": final_consistency,
            "evidence_sufficiency": ensemble_res["evidence_sufficiency"],
            "model_uncertainty": ensemble_res["model_uncertainty"],
            "family_scores": ensemble_res["family_scores"],
            "model_scores": ensemble_res["model_scores"],
            "effective_weights": ensemble_res["effective_weights"],
            "timing_consistency": timing_consistency,
            "stylometry_comparison": stylometry_res,
            "anomaly_score": anomaly,
            "mean_robust_z": round(
                sum(d["z_score"] for d in ensemble_res["top_deviations"]) / max(len(ensemble_res["top_deviations"]), 1),
                3,
            ),
            "confidence": confidence,
            "counts": observed["counts"],
            "quality": observed["quality"],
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
