"""Genjutsu Core (Module H): identity binding, event bus, source scopes, and supervision."""

from backend.core.event_bus import CoreEvent, EventBus
from backend.core.identity import WindowsIdentity, get_active_windows_identity
from backend.core.permissions import ScopeManager, SourceScope
from backend.core.supervisor import CoreOrchestrator, ModuleHealth

__all__ = [
    "CoreEvent",
    "CoreOrchestrator",
    "EventBus",
    "ModuleHealth",
    "ScopeManager",
    "SourceScope",
    "WindowsIdentity",
    "get_active_windows_identity",
]
