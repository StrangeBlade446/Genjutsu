"""Unit tests for Module H (Genjutsu Core): identity, event bus, scope manager, isolation."""

from __future__ import annotations

from pathlib import Path

from backend.core import (
    CoreEvent,
    CoreOrchestrator,
    EventBus,
    ScopeManager,
    SourceScope,
    WindowsIdentity,
    get_active_windows_identity,
)
from backend.vault import VaultStore


def _test_identity() -> WindowsIdentity:
    return WindowsIdentity(
        user_sid="S-1-5-21-9999",
        account_name=r"TESTPC\analyst",
        username="analyst",
        domain="TESTPC",
        hostname="TESTPC",
        is_local_admin=False,
        platform="win32",
    )


def test_scope_manager_defaults_off_and_enforces_scopes(tmp_path: Path) -> None:
    vault = VaultStore(tmp_path / "vault")
    try:
        bus = EventBus()
        identity = _test_identity()
        scope = ScopeManager(vault, identity, bus)

        # Monitoring MUST default to OFF on setup
        assert scope.monitoring_enabled() is False
        assert scope.global_mic_enabled() is False

        scope.set_source_policy(
            source_id="win:zoom",
            source_type="window",
            label="Zoom Workplace",
            scope=SourceScope.PROTECTED_COMMUNICATION,
            process_name="Zoom.exe",
            mic_capture_allowed=True,
        )
        scope.set_source_policy(
            source_id="win:youtube",
            source_type="window",
            label="YouTube - Microsoft Edge",
            scope=SourceScope.ANALYSIS_ONLY,
            process_name="msedge.exe",
        )
        scope.set_source_policy(
            source_id="win:notes",
            source_type="window",
            label="Private Notes",
            scope=SourceScope.IGNORED,
            process_name="notepad.exe",
        )
        # Sensitive password manager forced to IGNORED even if caller requests analysis
        pw_pol = scope.set_source_policy(
            source_id="win:1pass",
            source_type="window",
            label="1Password",
            scope=SourceScope.PROTECTED_COMMUNICATION,
            process_name="1Password.exe",
        )
        assert pw_pol["scope"] == SourceScope.IGNORED.value

        # Even allowlisted sources are denied when monitoring is OFF
        blocked_off = scope.evaluate_capture("win:zoom", process_name="Zoom.exe")
        assert blocked_off["allowed"] is False

        scope.set_monitoring_enabled(True)

        # Unlisted window stays IGNORED / blocked
        unlisted = scope.evaluate_capture("win:unknown", process_name="calc.exe")
        assert unlisted["allowed"] is False

        # Protected communication enables monitoring + scam alerts, denies mic without global opt-in
        zoom_eval = scope.evaluate_capture("win:zoom", process_name="Zoom.exe", require_mic=False)
        assert zoom_eval["allowed"] is True
        assert zoom_eval["alerts_enabled"] is True
        assert zoom_eval["mic_allowed"] is False

        zoom_mic_denied = scope.evaluate_capture("win:zoom", process_name="Zoom.exe", require_mic=True)
        assert zoom_mic_denied["allowed"] is False

        scope.set_global_mic_enabled(True)
        zoom_mic_ok = scope.evaluate_capture("win:zoom", process_name="Zoom.exe", require_mic=True)
        assert zoom_mic_ok["allowed"] is True
        assert zoom_mic_ok["mic_allowed"] is True

        # Analysis-only suppresses scam alerts and flags browser limitation honestly
        yt_eval = scope.evaluate_capture("win:youtube", process_name="msedge.exe")
        assert yt_eval["allowed"] is True
        assert yt_eval["alerts_enabled"] is False
        assert yt_eval["browser_limitation"] is not None

        # Ignored source never runs capture
        notes_eval = scope.evaluate_capture("win:notes", process_name="notepad.exe")
        assert notes_eval["allowed"] is False

        # Emergency stop & revocation
        stop = scope.emergency_stop()
        assert stop["monitoring_enabled"] is False
        assert scope.evaluate_capture("win:zoom", process_name="Zoom.exe")["allowed"] is False
        revoked = scope.revoke_all_permissions()
        assert revoked["removed_policies"] == 4
    finally:
        vault.close()


def test_event_bus_and_orchestrator_isolate_failures(tmp_path: Path) -> None:
    vault = VaultStore(tmp_path / "vault")
    try:
        bus = EventBus()
        seen: list[str] = []

        def broken_listener(_ev: CoreEvent) -> None:
            raise RuntimeError("boom")

        def healthy_listener(ev: CoreEvent) -> None:
            seen.append(ev.topic)

        bus.subscribe("core.", broken_listener)
        bus.subscribe("*", healthy_listener)

        scope = ScopeManager(vault, _test_identity(), bus)
        orch = CoreOrchestrator(identity=_test_identity(), bus=bus, scope_manager=scope)

        ok, value, err = orch.run_isolated(
            "sentinel",
            lambda: (_ for _ in ()).throw(PermissionError("Access denied")),
            fallback={"events": []},
        )
        assert ok is False
        assert value == {"events": []}
        assert "PermissionError" in (err or "")
        assert bus.subscriber_errors >= 1
        assert "core.module_health" in seen
        summary = orch.system_summary()
        assert summary["modules"]["sentinel"]["status"] == "degraded"
        assert summary["modules"]["core"]["status"] == "active"
        assert orch.shutdown() == []
    finally:
        vault.close()


def test_real_windows_identity_lookup() -> None:
    ident = get_active_windows_identity()
    assert ident.username
    assert ident.user_sid
    assert ident.hostname
