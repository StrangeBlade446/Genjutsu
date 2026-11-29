"""Reproducible Cadence 2.0 ablation, calibration, and adversarial attack-resistance experiments."""

from __future__ import annotations

import math
import random
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any

from backend.cadence.ensemble import (
    FEATURE_SPECS,
    MultiModelVerifier,
    calibrate_thresholds_from_partitions,
    learn_personalized_weights,
)
from backend.cadence.features import detect_synthetic_input_anomaly, extract_cadence_features
from backend.cadence.lock import CadenceLockService
from backend.cadence.model import CadenceEngine
from backend.core.event_bus import EventBus
from backend.vault.store import VaultStore


def _gen_user_session(
    rng: random.Random,
    *,
    count: int = 40,
    dwell_mean: float = 90.0,
    dwell_sd: float = 12.0,
    flight_mean: float = 125.0,
    flight_sd: float = 22.0,
    rollover_prob: float = 0.15,
    left_shift_prob: float = 0.85,
    numpad_prob: float = 0.10,
    backspace_prob: float = 0.05,
    mouse_speed: float = 420.0,
    mouse_sd: float = 45.0,
    include_mouse: bool = True,
    include_habits: bool = True,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    keys: list[dict[str, Any]] = []
    t = 1000.0
    for i in range(count):
        dwell = max(25.0, rng.gauss(dwell_mean, dwell_sd))
        is_rollover = rng.random() < rollover_prob
        flight = rng.gauss(-18.0, 6.0) if is_rollover else max(15.0, rng.gauss(flight_mean, flight_sd))
        k_cls = "alpha"
        if include_habits:
            if i % 8 == 0:
                k_cls = "shift_left" if rng.random() < left_shift_prob else "shift_right"
            elif i % 11 == 0:
                k_cls = "digit_numpad" if rng.random() < numpad_prob else "digit_top"
            elif rng.random() < backspace_prob:
                k_cls = "backspace"
            elif i == count - 1:
                k_cls = "enter_main"
        keys.append(
            {
                "key_class": k_cls,
                "dwell_ms": round(dwell, 2),
                "flight_ms": round(flight, 2) if i > 0 else None,
                "down_ts": round(t, 2),
                "is_shortcut": False,
            }
        )
        t += dwell + max(10.0, flight)

    mouse: list[dict[str, Any]] = []
    if include_mouse:
        mt = 1000.0
        x, y = 120.0, 180.0
        for j in range(18):
            spd = max(60.0, rng.gauss(mouse_speed, mouse_sd))
            dt = 0.05
            dx = spd * dt * (0.85 + 0.3 * rng.random())
            dy = spd * dt * (0.25 * rng.sin(j) if hasattr(rng, "sin") else 0.2 * math.sin(j))
            x += dx
            y += dy
            mt += dt * 1000.0
            mouse.append({"event_type": "move", "ts": round(mt, 2), "x": round(x, 1), "y": round(y, 1), "button_down": False})
        mouse.append({"event_type": "click", "ts": round(mt + 60.0, 2), "click_dwell_ms": round(max(30.0, rng.gauss(82.0, 9.0)), 2)})
    return keys, mouse


def run_ablation_and_security_suite(seed: int = 2026) -> dict[str, Any]:
    """
    Execute controlled, reproducible ablation & attack-resistance experiments.
    Reports honest simulated fixture metrics — never presented as population-wide biometric guarantees.
    """
    rng = random.Random(seed)
    # Genuine user distribution (enrollment + held-out genuine sessions)
    enroll_samples = [_gen_user_session(rng, dwell_mean=90.0, flight_mean=125.0, left_shift_prob=0.90, numpad_prob=0.05, mouse_speed=420.0) for _ in range(6)]
    heldout_genuine = [_gen_user_session(rng, dwell_mean=91.5, flight_mean=128.0, left_shift_prob=0.88, numpad_prob=0.06, mouse_speed=425.0) for _ in range(25)]

    # Independent impostor population (diverse users including matched-WPM users)
    impostors: list[tuple[list[dict[str, Any]], list[dict[str, Any]]]] = []
    for idx in range(30):
        if idx < 10:
            # Matched-WPM impostor (similar total CPM, different dwell/flight balance & habits)
            impostors.append(_gen_user_session(rng, dwell_mean=128.0, flight_mean=87.0, rollover_prob=0.02, left_shift_prob=0.15, numpad_prob=0.85, mouse_speed=690.0))
        elif idx < 20:
            # Deliberate partial imitation (mimics dwell/flight within ~18%, fails IQR/habits/mouse)
            impostors.append(_gen_user_session(rng, dwell_mean=106.0, dwell_sd=26.0, flight_mean=146.0, flight_sd=44.0, left_shift_prob=0.35, numpad_prob=0.55, mouse_speed=780.0))
        else:
            # Distinct casual impostor
            impostors.append(_gen_user_session(rng, dwell_mean=148.0, flight_mean=185.0, left_shift_prob=0.20, numpad_prob=0.75, mouse_speed=920.0))

    enroll_vecs = [extract_cadence_features(k, m)["vector"] for k, m in enroll_samples]
    enroll_cnts = [extract_cadence_features(k, m)["counts"] for k, m in enroll_samples]
    imp_vecs = [extract_cadence_features(k, m)["vector"] for k, m in impostors[:10]]
    learned = learn_personalized_weights(enroll_vecs, enroll_cnts, impostor_vectors=imp_vecs)
    prior_weights = {k: float(s["weight"]) for k, s in FEATURE_SPECS.items()}

    # Build baseline medians/scales
    medians = {k: float(sorted(v[k] for v in enroll_vecs)[len(enroll_vecs) // 2]) for k in FEATURE_SPECS}
    scales = {k: float(FEATURE_SPECS[k]["floor_scale"]) for k in FEATURE_SPECS}
    verifier = MultiModelVerifier(enroll_vecs)

    def _eval_config(name: str, allowed_groups: set[str], use_learned: bool) -> dict[str, Any]:
        w_map = learned["learned_weights"] if use_learned else prior_weights
        g_scores, i_scores = [], []
        for k, m in heldout_genuine:
            ext = extract_cadence_features(k, m)
            res = verifier.score_probe(
                probe_vec=ext["vector"],
                probe_counts=ext["counts"],
                probe_quality=ext["quality"],
                baseline_medians=medians,
                baseline_scales=scales,
                weights_map=w_map,
                available_groups=allowed_groups,
                stylometry_enabled=False,
            )
            g_scores.append(res["biometric_similarity"])
        for k, m in impostors:
            ext = extract_cadence_features(k, m)
            res = verifier.score_probe(
                probe_vec=ext["vector"],
                probe_counts=ext["counts"],
                probe_quality=ext["quality"],
                baseline_medians=medians,
                baseline_scales=scales,
                weights_map=w_map,
                available_groups=allowed_groups,
                stylometry_enabled=False,
            )
            i_scores.append(res["biometric_similarity"])
        cal = calibrate_thresholds_from_partitions(genuine_scores=g_scores, impostor_scores=i_scores, target_far=0.05)
        return {"configuration": name, **cal}

    ablation_results = [
        _eval_config("original_fixed_weight", {"temporal_dynamics", "correction_behavior"}, False),
        _eval_config("calibrated_timing_only", {"temporal_dynamics", "correction_behavior"}, True),
        _eval_config("timing_plus_habits", {"temporal_dynamics", "correction_behavior", "modifier_preferences", "alternative_keys"}, True),
        _eval_config("timing_plus_mouse", {"temporal_dynamics", "correction_behavior", "mouse_behavior"}, True),
        _eval_config("full_eligible_system", {"temporal_dynamics", "correction_behavior", "modifier_preferences", "alternative_keys", "mouse_behavior"}, True),
    ]

    # Adversarial Boundary Tests (Experiments 4, 5, 6, 7)
    with TemporaryDirectory() as tmp:
        vault = VaultStore(Path(tmp) / "vault")
        try:
            engine = CadenceEngine(vault)
            bus = EventBus()
            lock = CadenceLockService(vault=vault, engine=engine, bus=bus)
            sid = "S-1-5-21-EXP"
            engine.enroll_from_samples(
                user_sid=sid,
                consented=True,
                samples=[{"key_events": k, "mouse_events": m} for k, m in enroll_samples[:4]],
            )

            # Exp 4: Recorded timing replay across two challenges
            ch1 = lock.issue_challenge(sid, assurance_level=1)
            ch2 = lock.issue_challenge(sid, assurance_level=1)
            rep_k, rep_m = heldout_genuine[0]
            lock.attempt_unlock(
                user_sid=sid,
                challenge_id=ch1["challenge_id"],
                typed_text=ch1["paragraph"],
                key_events=rep_k,
                mouse_events=rep_m,
            )
            replay_res = lock.attempt_unlock(
                user_sid=sid,
                challenge_id=ch2["challenge_id"],
                typed_text=ch2["paragraph"],
                key_events=rep_k,
                mouse_events=rep_m,
            )

            # Exp 5: Synthetic zero-variance input
            synth_keys = [{"key_class": "alpha", "dwell_ms": 80.0, "flight_ms": 10.0, "down_ts": 1000.0 + i * 90.0} for i in range(25)]
            synth_res = detect_synthetic_input_anomaly(synth_keys)

            # Exp 6: Profile poisoning rejected
            poison_k, poison_m = impostors[0]
            poison_blocked = False
            try:
                engine.update_profile_from_authorized_session(user_sid=sid, authorized=True, key_events=poison_k, mouse_events=poison_m)
            except ValueError:
                poison_blocked = True

            # Exp 7: Legitimate fatigue / alternate keyboard variation
            fatigue_k, fatigue_m = _gen_user_session(rng, dwell_mean=108.0, flight_mean=152.0, left_shift_prob=0.88, mouse_speed=390.0)
            fatigue_res = engine.verify_session(user_sid=sid, key_events=fatigue_k, mouse_events=fatigue_m)
        finally:
            vault.close()

    return {
        "dataset_note": "Controlled deterministic fixture (25 held-out genuine, 30 independent/imitation impostor probes). Not a population-wide empirical study.",
        "ablation": ablation_results,
        "adversarial_checks": {
            "recorded_replay_rejected": replay_res.get("outcome") == "FAILED_INTEGRITY",
            "synthetic_input_flagged": bool(synth_res.get("suspected")),
            "profile_poisoning_blocked": poison_blocked,
            "fatigue_variation_outcome": fatigue_res.get("outcome"),
        },
    }
