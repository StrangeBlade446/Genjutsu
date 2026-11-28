"""Module health tracking and fault-isolated Core orchestration."""

from __future__ import annotations

import threading
import time
from collections.abc import Callable
from dataclasses import asdict, dataclass, field
from typing import Any, TypeVar

from backend.core.event_bus import CoreEvent, EventBus
from backend.core.identity import WindowsIdentity
from backend.core.permissions import ScopeManager

T = TypeVar("T")

_GENJUTSU_MODULES = (
    "vision",
    "echo",
    "cadence",
    "sense",
    "sentinel",
    "shield",
    "vault",
    "core",
)


@dataclass
class ModuleHealth:
    name: str
    status: str = "idle"
    message: str = "Ready"
    last_updated: float = field(default_factory=time.time)
    metrics: dict[str, Any] = field(default_factory=dict)

    def as_dict(self) -> dict[str, Any]:
        return asdict(self)


class CoreOrchestrator:
    """Supervises module isolation, health status, and clean shutdown."""

    def __init__(
        self,
        *,
        identity: WindowsIdentity,
        bus: EventBus,
        scope_manager: ScopeManager,
    ) -> None:
        self.identity = identity
        self.bus = bus
        self.scope = scope_manager
        self._lock = threading.RLock()
        self._modules: dict[str, ModuleHealth] = {
            name: ModuleHealth(name=name) for name in _GENJUTSU_MODULES
        }
        self._modules["core"].status = "active"
        self._modules["core"].message = f"Bound to {identity.account_name}"
        self._modules["vault"].status = "active"
        self._modules["vault"].message = "Local Vault initialized"
        self._shutdown_hooks: list[Callable[[], None]] = []

    def set_module_state(
        self,
        module: str,
        status: str,
        message: str,
        *,
        metrics: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        with self._lock:
            entry = self._modules.get(module) or ModuleHealth(name=module)
            entry.status = status
            entry.message = message
            entry.last_updated = time.time()
            if metrics is not None:
                entry.metrics = dict(metrics)
            self._modules[module] = entry
            snapshot = entry.as_dict()
        self.bus.publish(
            CoreEvent(
                topic="core.module_health",
                module=module,
                severity="warning" if status in {"degraded", "error"} else "info",
                payload=snapshot,
            )
        )
        return snapshot

    def run_isolated(
        self,
        module: str,
        fn: Callable[[], T],
        *,
        fallback: T | None = None,
    ) -> tuple[bool, T | None, str | None]:
        """Execute a module step without propagating unexpected errors across Core."""
        try:
            result = fn()
            self.set_module_state(module, "active", "Completed normally")
            return True, result, None
        except Exception as exc:  # noqa: BLE001
            err = f"{type(exc).__name__}: {exc}"
            self.set_module_state(module, "degraded", err)
            return False, fallback, err

    def register_shutdown_hook(self, hook: Callable[[], None]) -> None:
        with self._lock:
            self._shutdown_hooks.append(hook)

    def shutdown(self) -> list[str]:
        errors: list[str] = []
        with self._lock:
            hooks = list(self._shutdown_hooks)
        for hook in hooks:
            try:
                hook()
            except Exception as exc:  # noqa: BLE001
                errors.append(f"{type(exc).__name__}: {exc}")
        self.set_module_state("core", "idle", "Orchestrator shutdown complete")
        return errors

    def system_summary(self) -> dict[str, Any]:
        with self._lock:
            modules = {name: m.as_dict() for name, m in self._modules.items()}
        return {
            "identity": self.identity.as_dict(),
            "monitoring_enabled": self.scope.monitoring_enabled(),
            "echo_mic_enabled": self.scope.global_mic_enabled(),
            "policies_count": len(self.scope.list_policies()),
            "modules": modules,
            "recent_events": self.bus.recent(limit=25),
        }
