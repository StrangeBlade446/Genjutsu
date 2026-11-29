"""GENJUTSU Cadence 2.0 — Biometric features, adaptive calibration, stylometry & challenges."""

from backend.cadence.challenges import (
    CHALLENGE_CORPUS,
    STYLE_PROMPTS,
    ChallengeManager,
    verify_challenge_accuracy,
)
from backend.cadence.features import (
    PROVISIONAL_FEATURE_GROUPS,
    CadenceTelemetryError,
    compute_renormalized_weights,
    detect_synthetic_input_anomaly,
    extract_cadence_features,
    sanitize_key_events,
    sanitize_mouse_events,
)
from backend.cadence.model import (
    MIN_ENROLLMENT_KEY_EVENTS,
    MIN_ENROLLMENT_SAMPLES,
    MIN_PROBE_EVENTS,
    CadenceEngine,
    evaluate_biometric_partitions,
)
from backend.cadence.stylometry import (
    check_style_response_quality,
    compare_stylometry,
    extract_stylometry_features,
    merge_stylometry_profiles,
)

__all__ = [
    "CHALLENGE_CORPUS",
    "CadenceEngine",
    "CadenceTelemetryError",
    "ChallengeManager",
    "MIN_ENROLLMENT_KEY_EVENTS",
    "MIN_ENROLLMENT_SAMPLES",
    "MIN_PROBE_EVENTS",
    "PROVISIONAL_FEATURE_GROUPS",
    "STYLE_PROMPTS",
    "check_style_response_quality",
    "compare_stylometry",
    "compute_renormalized_weights",
    "detect_synthetic_input_anomaly",
    "evaluate_biometric_partitions",
    "extract_cadence_features",
    "extract_stylometry_features",
    "merge_stylometry_profiles",
    "sanitize_key_events",
    "sanitize_mouse_events",
    "verify_challenge_accuracy",
]
