"""Source-aware monitoring policies, permission enforcement, and emergency stop."""

from __future__ import annotations

import time
from enum import StrEnum
from typing import Any

from backend.core.event_bus import CoreEvent, EventBus
from backend.core.identity import WindowsIdentity
from backend.vault.store import VaultStore

_BROWSER_PROCESSES = {
    "chrome.exe",
    "msedge.exe",
    "firefox.exe",
    "brave.exe",
    "opera.exe",
    "vivaldi.exe",
    "arc.exe",
}

_SENSITIVE_EXCLUDED_PROCESSES = {
    "keepass.exe",
    "keepassxc.exe",
    "1password.exe",
    "bitwarden.exe",
}


class SourceScope(StrEnum):
    PROTECTED_COMMUNICATION = "protected_communication"
    ANALYSIS_ONLY = "analysis_only"
    IGNORED = "ignored"


class ScopeManager:
    """Enforces default-OFF monitoring and per-source monitoring scope boundaries."""

    def __init__(
        self,
        vault: VaultStore,
        identity: WindowsIdentity,
        bus: EventBus,
    ) -> None:
        self.vault = vault
        self.identity = identity
        self.bus = bus
        self.vault.upsert_profile(
            identity.user_sid,
            identity.account_name,
            identity.hostname,
        )

    def monitoring_enabled(self) -> bool:
        profile = self.vault.get_profile(self.identity.user_sid)
        return bool(profile and profile.get("monitoring_enabled", False))

    def set_monitoring_enabled(self, enabled: bool) -> bool:
        self.vault.set_monitoring_enabled(self.identity.user_sid, bool(enabled))
        self.bus.publish(
            CoreEvent(
                topic="core.monitoring_toggled",
                module="core",
                payload={"enabled": bool(enabled), "user_sid": self.identity.user_sid},
            )
        )
        return self.monitoring_enabled()

    def global_mic_enabled(self) -> bool:
        return bool(self.vault.get_preference("echo_mic_enabled", False))

    def set_global_mic_enabled(self, enabled: bool) -> bool:
        self.vault.set_preference("echo_mic_enabled", bool(enabled))
        self.bus.publish(
            CoreEvent(
                topic="core.mic_permission_changed",
                module="core",
                payload={"enabled": bool(enabled)},
            )
        )
        return self.global_mic_enabled()

    def set_source_policy(
        self,
        *,
        source_id: str,
        source_type: str,
        label: str,
        scope: SourceScope | str,
        process_name: str | None = None,
        window_title: str | None = None,
        video_capture_allowed: bool = True,
        audio_capture_allowed: bool = True,
        mic_capture_allowed: bool = False,
    ) -> dict[str, Any]:
        scope_val = SourceScope(scope).value
        if process_name and process_name.lower() in _SENSITIVE_EXCLUDED_PROCESSES:
            scope_val = SourceScope.IGNORED.value
            video_capture_allowed = False
            audio_capture_allowed = False
            mic_capture_allowed = False
        is_ignored = scope_val == SourceScope.IGNORED.value
        policy = self.vault.upsert_source_policy(
            source_id=source_id,
            source_type=source_type,
            label=label,
            scope=scope_val,
            process_name=process_name,
            window_title=window_title,
            video_capture_allowed=False if is_ignored else video_capture_allowed,
            audio_capture_allowed=False if is_ignored else audio_capture_allowed,
            mic_capture_allowed=False if is_ignored else mic_capture_allowed,
        )
        policy["browser_limitation"] = self.browser_limitation_note(process_name or label)
        self.bus.publish(
            CoreEvent(
                topic="core.scope_updated",
                module="core",
                source_id=source_id,
                source_scope=scope_val,
                payload=policy,
            )
        )
        return policy

    def get_source_policy(self, source_id: str) -> dict[str, Any] | None:
        return self.vault.get_source_policy(source_id)

    def list_policies(self) -> list[dict[str, Any]]:
        policies = self.vault.list_source_policies()
        for pol in policies:
            pol["browser_limitation"] = self.browser_limitation_note(
                pol.get("process_name") or pol.get("label")
            )
        return policies

    def resolve_scope(
        self,
        source_id: str | None,
        *,
        process_name: str | None = None,
        default_scope: SourceScope = SourceScope.IGNORED,
    ) -> SourceScope:
        if process_name and process_name.lower() in _SENSITIVE_EXCLUDED_PROCESSES:
            return SourceScope.IGNORED
        if source_id:
            policy = self.vault.get_source_policy(source_id)
            if policy:
                return SourceScope(policy["scope"])
        return default_scope

    def evaluate_capture(
        self,
        source_id: str,
        *,
        source_type: str = "window",
        process_name: str | None = None,
        require_mic: bool = False,
    ) -> dict[str, Any]:
        if not self.monitoring_enabled():
            return {
                "allowed": False,
                "video_allowed": False,
                "audio_allowed": False,
                "mic_allowed": False,
                "scope": SourceScope.IGNORED.value,
                "alerts_enabled": False,
                "reason": "Global live monitoring is OFF (enable monitoring explicitly first).",
                "browser_limitation": self.browser_limitation_note(process_name),
            }

        policy = self.vault.get_source_policy(source_id)
        scope = self.resolve_scope(
            source_id,
            process_name=process_name or (policy["process_name"] if policy else None),
            default_scope=SourceScope.ANALYSIS_ONLY if policy is None and source_type == "upload" else SourceScope.IGNORED,
        )
        if policy is None and source_type != "upload":
            return {
                "allowed": False,
                "video_allowed": False,
                "audio_allowed": False,
                "mic_allowed": False,
                "scope": SourceScope.IGNORED.value,
                "alerts_enabled": False,
                "reason": "Source is not enrolled in an allowlisted monitoring scope.",
                "browser_limitation": self.browser_limitation_note(process_name),
            }

        if scope == SourceScope.IGNORED:
            return {
                "allowed": False,
                "video_allowed": False,
                "audio_allowed": False,
                "mic_allowed": False,
                "scope": SourceScope.IGNORED.value,
                "alerts_enabled": False,
                "reason": "Source scope is set to IGNORED or belongs to a sensitive excluded app.",
                "browser_limitation": self.browser_limitation_note(process_name),
            }

        video_allowed = bool(policy.get("video_capture_allowed", True)) if policy else True
        audio_allowed = bool(policy.get("audio_capture_allowed", True)) if policy else True
        mic_allowed = bool(
            self.global_mic_enabled()
            and policy is not None
            and policy.get("mic_capture_allowed", False)
            and audio_allowed
        )
        if require_mic and not mic_allowed:
            return {
                "allowed": False,
                "video_allowed": video_allowed,
                "audio_allowed": audio_allowed,
                "mic_allowed": False,
                "scope": scope.value,
                "alerts_enabled": scope == SourceScope.PROTECTED_COMMUNICATION,
                "reason": "Microphone capture requires explicit global and per-source opt-in.",
                "browser_limitation": self.browser_limitation_note(process_name),
            }
        if not video_allowed and not audio_allowed:
            return {
                "allowed": False,
                "video_allowed": False,
                "audio_allowed": False,
                "mic_allowed": False,
                "scope": scope.value,
                "alerts_enabled": False,
                "reason": "Both video and audio detection are disabled for this app in Monitoring Scope.",
                "browser_limitation": self.browser_limitation_note(process_name),
            }

        return {
            "allowed": True,
            "video_allowed": video_allowed,
            "audio_allowed": audio_allowed,
            "mic_allowed": mic_allowed,
            "scope": scope.value,
            "alerts_enabled": scope == SourceScope.PROTECTED_COMMUNICATION,
            "reason": (
                "Protected live communication monitoring active."
                if scope == SourceScope.PROTECTED_COMMUNICATION
                else "Analysis-only scope active; scam/panic warnings suppressed."
            ),
            "browser_limitation": self.browser_limitation_note(
                process_name or (policy.get("process_name") if policy else None)
            ),
        }

    @staticmethod
    def should_trigger_scam_alerts(scope: SourceScope | str) -> bool:
        return SourceScope(scope) == SourceScope.PROTECTED_COMMUNICATION

    @staticmethod
    def browser_limitation_note(process_or_label: str | None) -> str | None:
        if not process_or_label:
            return None
        lower = process_or_label.lower()
        if any(proc.removesuffix(".exe") in lower for proc in _BROWSER_PROCESSES):
            return (
                "Browser limitation: Windows window capture sees only the visible foreground "
                "browser tab, cannot isolate background browser tabs reliably, and shares "
                "host loopback audio across browser tabs."
            )
        return None

    def emergency_stop(self) -> dict[str, Any]:
        self.vault.set_monitoring_enabled(self.identity.user_sid, False)
        self.vault.set_preference("echo_mic_enabled", False)
        ts = time.time()
        self.bus.publish(
            CoreEvent(
                topic="core.emergency_stop",
                module="core",
                severity="warning",
                payload={"timestamp": ts, "user_sid": self.identity.user_sid},
            )
        )
        return {
            "monitoring_enabled": False,
            "echo_mic_enabled": False,
            "stopped_at": ts,
        }

    def revoke_all_permissions(self) -> dict[str, Any]:
        stop_info = self.emergency_stop()
        removed = 0
        for pol in self.vault.list_source_policies():
            if self.vault.delete_source_policy(pol["source_id"]):
                removed += 1
        self.bus.publish(
            CoreEvent(
                topic="core.permissions_revoked",
                module="core",
                severity="info",
                payload={"removed_policies": removed},
            )
        )
        return {**stop_info, "removed_policies": removed}
