from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from backend.alerts.cooldowns import AlertGate
from backend.config import Settings, load_settings
from backend.detectors.model_registry import ModelRegistry
from backend.detectors.runtime import InferenceRuntime
from backend.privacy.retention import RetentionManager
from backend.storage.db import EventStore


@dataclass
class LiveStatus:
    monitoring: bool = False
    capture_kind: str | None = None
    capture_source: str | None = None
    capture_error: str | None = None
    audio_loopback: str = "idle"
    video_fusion: dict[str, Any] | None = None
    audio_fusion: dict[str, Any] | None = None
    financial: dict[str, Any] | None = None
    transcript_preview: str = ""
    cpu_percent: float | None = None
    ram_percent: float | None = None
    frames_analysed: int = 0
    audio_windows: int = 0


@dataclass
class AppState:
    settings: Settings
    registry: ModelRegistry
    runtime: InferenceRuntime
    retention: RetentionManager
    store: EventStore
    alerts: AlertGate
    live: LiveStatus = field(default_factory=LiveStatus)
    ws_clients: list = field(default_factory=list)
    monitor: Any = None
    jobs: dict[str, dict] = field(default_factory=dict)


def build_state(settings: Settings | None = None) -> AppState:
    settings = settings or load_settings()
    registry = ModelRegistry(settings)
    runtime = InferenceRuntime(registry, device=settings.models.device)
    retention = RetentionManager(settings.temp_path(), settings.privacy.max_retention_seconds)
    store = EventStore(settings.temp_path().parent / "trustwire-events.sqlite")
    alerts = AlertGate(settings.alerts.cooldown_seconds)
    return AppState(
        settings=settings,
        registry=registry,
        runtime=runtime,
        retention=retention,
        store=store,
        alerts=alerts,
    )
