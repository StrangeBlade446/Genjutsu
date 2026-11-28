"""Genjutsu Cadence (Module C): consented behavioral biometrics without content capture."""

from backend.cadence.features import (
    CadenceTelemetryError,
    extract_cadence_features,
    sanitize_key_events,
    sanitize_mouse_events,
)
from backend.cadence.model import (
    MIN_ENROLLMENT_KEY_EVENTS,
    MIN_ENROLLMENT_SAMPLES,
    MIN_PROBE_EVENTS,
    CadenceEngine,
)

__all__ = [
    "CadenceEngine",
    "CadenceTelemetryError",
    "MIN_ENROLLMENT_KEY_EVENTS",
    "MIN_ENROLLMENT_SAMPLES",
    "MIN_PROBE_EVENTS",
    "extract_cadence_features",
    "sanitize_key_events",
    "sanitize_mouse_events",
]
