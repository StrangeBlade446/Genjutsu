"""API routes for Genjutsu Sense (Module D) and Genjutsu Shield (Module F)."""

from __future__ import annotations

from typing import TYPE_CHECKING, Annotated

from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field

from backend.core import CoreEvent
from backend.sense import SenseEngine, extract_text_from_image_bytes
from backend.shield import ShieldCorrelator

if TYPE_CHECKING:
    from backend.app import Hub


class SenseAnalyzeBody(BaseModel):
    text: str = Field(default="", max_length=20000)
    source_scope: str = Field(
        default="protected_communication",
        pattern="^(protected_communication|analysis_only)$",
    )
    channel: str = "manual_text"
    minimal_retention: bool = True


class SenseRulesPatchBody(BaseModel):
    sensitivity: str | None = Field(default=None, pattern="^(low|medium|high)$")
    custom_phrases: list[str] | None = None
    enable_ocr: bool | None = None


class IncidentFeedbackBody(BaseModel):
    status: str = Field(pattern="^(open|reviewed|false_positive|muted)$")
    feedback: str | None = Field(default=None, max_length=1000)


class MuteSourceBody(BaseModel):
    source_id: str = Field(min_length=1)
    muted: bool = True


def build_sense_shield_router(hub: Hub) -> APIRouter:
    router = APIRouter()
    sense = SenseEngine(hub.vault)
    shield = ShieldCorrelator(
        vault=hub.vault,
        bus=hub.bus,
        cooldown_seconds=float(hub.settings.alerts.cooldown_seconds),
    )
    hub.sense = sense
    hub.shield = shield

    for prefix in ("vision.", "echo.", "sense.", "cadence.", "sentinel."):
        hub.bus.subscribe(prefix, shield.ingest_event)

    # ------------------------------------------------------------------
    # Genjutsu Sense
    # ------------------------------------------------------------------

    @router.post("/api/sense/analyze")
    def sense_analyze(body: SenseAnalyzeBody):
        res = sense.analyze_text(
            body.text,
            source_scope=body.source_scope,
            channel=body.channel,
            minimal_retention=body.minimal_retention,
        )
        hub.orchestrator.set_module_state(
            "sense",
            "active",
            f"Interaction risk {res['interaction_risk']:.2f} ({res['severity']})",
            metrics={"interaction_risk": res["interaction_risk"]},
        )
        hub.bus.publish(
            CoreEvent(
                topic="sense.text_analyzed",
                module="sense",
                source_id=f"sense:{body.channel}",
                source_scope=body.source_scope,
                severity=res["severity"] if res["severity"] in {"high", "caution"} else "info",
                payload=res,
            )
        )
        hub.orchestrator.set_module_state(
            "shield",
            "active",
            f"Domains correlated ({len(hub.vault.list_incidents(limit=100))} incidents)",
        )
        return {**res, "shield_domains": shield.domains_snapshot()["domains"]}

    @router.post("/api/sense/ocr")
    async def sense_ocr(file: Annotated[UploadFile, File()]):
        data = await file.read()
        if len(data) > 10 * 1024 * 1024:
            raise HTTPException(400, "Screenshot exceeds 10 MB OCR limit.")
        ocr = extract_text_from_image_bytes(data)
        analysis = None
        if ocr["ocr_available"] and ocr["text"]:
            analysis = sense.analyze_text(ocr["text"], channel="ocr_screenshot")
        return {**ocr, "analysis": analysis}

    @router.get("/api/sense/rules")
    def get_sense_rules():
        return sense.get_rules()

    @router.put("/api/sense/rules")
    def put_sense_rules(body: SenseRulesPatchBody):
        return sense.update_rules(
            sensitivity=body.sensitivity,
            custom_phrases=body.custom_phrases,
            enable_ocr=body.enable_ocr,
        )

    # ------------------------------------------------------------------
    # Genjutsu Shield
    # ------------------------------------------------------------------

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
