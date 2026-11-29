"""API routes for Genjutsu Shield (Module F): 3-domain correlation & incident triage."""

from __future__ import annotations

from typing import TYPE_CHECKING

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from backend.shield import ShieldCorrelator

if TYPE_CHECKING:
    from backend.app import Hub


class IncidentFeedbackBody(BaseModel):
    status: str = Field(pattern="^(open|reviewed|false_positive|muted)$")
    feedback: str | None = Field(default=None, max_length=1000)


class MuteSourceBody(BaseModel):
    source_id: str = Field(min_length=1)
    muted: bool = True


def build_shield_router(hub: Hub) -> APIRouter:
    router = APIRouter()
    shield = ShieldCorrelator(
        vault=hub.vault,
        bus=hub.bus,
        cooldown_seconds=float(hub.settings.alerts.cooldown_seconds),
    )
    hub.shield = shield

    for prefix in ("vision.", "echo.", "cadence.", "sentinel.", "mirage."):
        hub.bus.subscribe(prefix, shield.ingest_event)

    @router.get("/api/shield/domains")
    def shield_domains():
        snap = shield.domains_snapshot()
        open_count = sum(1 for i in hub.vault.list_incidents(limit=200) if i["status"] == "open")
        return {**snap, "open_incidents_count": open_count}

    @router.get("/api/shield/incidents")
    def shield_incidents(limit: int = Query(default=100, ge=1, le=250)):
        return {
            "incidents": hub.vault.list_incidents(limit=limit),
            "domains": shield.domains_snapshot()["domains"],
            "muted_sources": shield.muted_sources(),
        }

    @router.post("/api/shield/incidents/{incident_id}/feedback")
    def shield_incident_feedback(incident_id: str, body: IncidentFeedbackBody):
        updated = hub.vault.update_incident_status(
            incident_id,
            body.status,
            feedback=body.feedback,
        )
        if not updated:
            raise HTTPException(404, "Incident not found.")
        return {"ok": True, "incident": hub.vault.get_incident(incident_id)}

    @router.post("/api/shield/mute")
    def shield_mute(body: MuteSourceBody):
        muted_list = shield.set_source_muted(body.source_id, body.muted)
        return {"ok": True, "muted_sources": muted_list}

    @router.get("/api/shield/export")
    def shield_export(fmt: str = Query(default="json", pattern="^(json|markdown)$")):
        return {"format": fmt, "content": hub.vault.export_report(fmt=fmt)}

    return router
