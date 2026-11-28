"""API routes for Genjutsu Core orchestration, source-aware scope policies, and Vault."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

if TYPE_CHECKING:
    from backend.app import Hub


class MonitoringToggleBody(BaseModel):
    enabled: bool


class SourcePolicyBody(BaseModel):
    source_id: str = Field(min_length=1)
    source_type: str = "window"
    label: str = Field(min_length=1)
    scope: str = Field(pattern="^(protected_communication|analysis_only|ignored)$")
    process_name: str | None = None
    window_title: str | None = None
    video_capture_allowed: bool = True
    audio_capture_allowed: bool = True
    mic_capture_allowed: bool = False


class PurgeVaultBody(BaseModel):
    include_enrollments: bool = False
    include_policies: bool = False


class ApproveEvidenceBody(BaseModel):
    evidence: dict[str, Any] = Field(default_factory=dict)


def build_core_vault_router(hub: Hub) -> APIRouter:
    router = APIRouter()

    # ------------------------------------------------------------------
    # Core Orchestration & Emergency Controls
    # ------------------------------------------------------------------

    @router.get("/api/core/status")
    def core_status():
        return hub.orchestrator.system_summary()

    @router.post("/api/core/emergency-stop")
    def emergency_stop():
        if hub.monitor and hub.monitor.active:
            hub.monitor.stop()
        stop_info = hub.scope.emergency_stop()
        hub.live_status = {"video": "idle", "audio": "idle", "financial": "idle"}
        hub.retention.clear_all()
        hub.orchestrator.set_module_state("vision", "idle", "Stopped via emergency stop")
        hub.orchestrator.set_module_state("echo", "idle", "Stopped via emergency stop")
        hub.emit_threadsafe({"type": "monitor", "snapshot": {"active": False, "status": "idle"}})
        hub.emit_threadsafe({"type": "core_emergency_stop", **stop_info})
        return {"ok": True, **stop_info}

    @router.post("/api/core/revoke")
    def revoke_all_permissions():
        if hub.monitor and hub.monitor.active:
            hub.monitor.stop()
        info = hub.scope.revoke_all_permissions()
        hub.live_status = {"video": "idle", "audio": "idle", "financial": "idle"}
        hub.retention.clear_all()
        hub.emit_threadsafe({"type": "monitor", "snapshot": {"active": False, "status": "idle"}})
        return {"ok": True, **info}

    # ------------------------------------------------------------------
    # Source-Aware Scope & Capture Permissions
    # ------------------------------------------------------------------

    @router.get("/api/scope/state")
    def scope_state():
        return {
            "identity": hub.identity.as_dict(),
            "monitoring_enabled": hub.scope.monitoring_enabled(),
            "echo_mic_enabled": hub.scope.global_mic_enabled(),
            "policies": hub.scope.list_policies(),
            "scope_definitions": {
                "protected_communication": "Analyze video/audio + enable contextual scam/impersonation warnings.",
                "analysis_only": "Analyze media authenticity only; suppress scam/panic alerts.",
                "ignored": "Never monitor, capture, or inspect this source.",
            },
        }

    @router.put("/api/scope/monitoring")
    def set_monitoring(body: MonitoringToggleBody):
        enabled = hub.scope.set_monitoring_enabled(body.enabled)
        if not enabled and hub.monitor and hub.monitor.active:
            hub.monitor.stop()
            hub.live_status = {"video": "idle", "audio": "idle", "financial": "idle"}
            hub.emit_threadsafe({"type": "monitor", "snapshot": {"active": False, "status": "idle"}})
        return {"ok": True, "monitoring_enabled": enabled}

    @router.put("/api/scope/mic")
    def set_mic_permission(body: MonitoringToggleBody):
        enabled = hub.scope.set_global_mic_enabled(body.enabled)
        return {"ok": True, "echo_mic_enabled": enabled}

    @router.post("/api/scope/policies")
    def upsert_policy(body: SourcePolicyBody):
        policy = hub.scope.set_source_policy(
            source_id=body.source_id,
            source_type=body.source_type,
            label=body.label,
            scope=body.scope,
            process_name=body.process_name,
            window_title=body.window_title,
            video_capture_allowed=body.video_capture_allowed,
            audio_capture_allowed=body.audio_capture_allowed,
            mic_capture_allowed=body.mic_capture_allowed,
        )
        if (
            policy["scope"] == "ignored"
            and hub.monitor
            and hub.monitor.active
            and hub.active_source_id == body.source_id
        ):
            hub.monitor.stop()
            hub.live_status = {"video": "idle", "audio": "idle", "financial": "idle"}
            hub.emit_threadsafe({"type": "monitor", "snapshot": {"active": False, "status": "idle"}})
        return {"ok": True, "policy": policy}

    @router.delete("/api/scope/policies/{source_id}")
    def delete_policy(source_id: str):
        removed = hub.vault.delete_source_policy(source_id)
        if not removed:
            raise HTTPException(404, "Source policy not found.")
        return {"ok": True, "source_id": source_id}

    # ------------------------------------------------------------------
    # Encrypted Local Vault Management
    # ------------------------------------------------------------------

    @router.get("/api/vault/status")
    def vault_status():
        return hub.vault.status()

    @router.get("/api/vault/records")
    def vault_records(
        module: str | None = None,
        limit: int = Query(default=100, ge=1, le=500),
    ):
        return {"records": hub.vault.list_analysis_records(module=module, limit=limit)}

    @router.post("/api/vault/evidence/{record_id}/approve")
    def approve_evidence(record_id: str, body: ApproveEvidenceBody):
        ok = hub.vault.approve_flagged_evidence(record_id, body.evidence)
        if not ok:
            raise HTTPException(404, "Analysis record not found.")
        return {"ok": True, "record_id": record_id, "flagged_saved": True}

    @router.get("/api/vault/evidence/{record_id}")
    def get_evidence(record_id: str):
        ev = hub.vault.get_flagged_evidence(record_id)
        if ev is None:
            raise HTTPException(404, "No user-approved evidence stored for this record.")
        return {"record_id": record_id, "evidence": ev}

    @router.delete("/api/vault/evidence/{record_id}")
    def revoke_evidence(record_id: str):
        if not hub.vault.revoke_flagged_evidence(record_id):
            raise HTTPException(404, "Analysis record not found.")
        return {"ok": True, "record_id": record_id, "flagged_saved": False}

    @router.delete("/api/vault/records/{record_id}")
    def delete_record(record_id: str):
        if not hub.vault.delete_analysis_record(record_id):
            raise HTTPException(404, "Analysis record not found.")
        return {"ok": True, "record_id": record_id}

    @router.get("/api/vault/export")
    def export_vault_report(
        fmt: str = Query(default="json", pattern="^(json|markdown)$"),
        include_evidence: bool = False,
    ):
        content = hub.vault.export_report(fmt=fmt, include_evidence=include_evidence)
        return {"format": fmt, "content": content}

    @router.post("/api/vault/purge")
    def purge_vault(body: PurgeVaultBody):
        deleted = hub.vault.purge_all(
            include_enrollments=body.include_enrollments,
            include_policies=body.include_policies,
        )
        hub.retention.clear_all()
        hub.store.clear_events()
        return {"ok": True, "deleted": deleted}

    return router
