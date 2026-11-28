"""API routes for Genjutsu Cadence (Module C): consented behavioral biometrics."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.cadence import CadenceEngine, CadenceTelemetryError
from backend.core import CoreEvent

if TYPE_CHECKING:
    from backend.app import Hub


class CadenceSampleBody(BaseModel):
    key_events: list[dict[str, Any]] = Field(default_factory=list)
    mouse_events: list[dict[str, Any]] = Field(default_factory=list)


class CadenceEnrollBody(BaseModel):
    consented: bool = False
    samples: list[CadenceSampleBody] = Field(default_factory=list)


class CadenceVerifyBody(BaseModel):
    key_events: list[dict[str, Any]] = Field(default_factory=list)
    mouse_events: list[dict[str, Any]] = Field(default_factory=list)


def build_cadence_router(hub: Hub) -> APIRouter:
    router = APIRouter()
    engine = CadenceEngine(hub.vault)
    hub.cadence = engine

    @router.get("/api/cadence/profile")
    def cadence_profile():
        status = engine.get_profile_status(hub.identity.user_sid)
        return {**status, "account_name": hub.identity.account_name}

    @router.post("/api/cadence/enroll")
    def cadence_enroll(body: CadenceEnrollBody):
        try:
            res = engine.enroll_from_samples(
                user_sid=hub.identity.user_sid,
                consented=body.consented,
                samples=[s.model_dump() for s in body.samples],
            )
        except CadenceTelemetryError as exc:
            raise HTTPException(400, str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

        hub.orchestrator.set_module_state(
            "cadence",
            "active",
            f"Baseline enrolled ({res['keyboard_events_count']} key events)",
        )
        hub.bus.publish(
            CoreEvent(
                topic="cadence.enrolled",
                module="cadence",
                payload={"sample_count": res["sample_count"], "habits": res["habits"]},
            )
        )
        return {"ok": True, **res}

    @router.post("/api/cadence/verify")
    def cadence_verify(body: CadenceVerifyBody):
        try:
            res = engine.verify_session(
                user_sid=hub.identity.user_sid,
                key_events=body.key_events,
                mouse_events=body.mouse_events,
            )
        except CadenceTelemetryError as exc:
            raise HTTPException(400, str(exc)) from exc

        hub.last_cadence_result = res
        severity = "warning" if res["status"] == "anomalous_deviation" else "info"
        hub.orchestrator.set_module_state(
            "cadence",
            "active" if res["enrolled"] else "idle",
            f"Cadence check: {res['status']}",
            metrics={"consistency_score": res.get("consistency_score")},
        )
        hub.bus.publish(
            CoreEvent(
                topic="cadence.verified",
                module="cadence",
                severity=severity,
                payload={
                    "status": res["status"],
                    "consistency_score": res.get("consistency_score"),
                    "confidence": res.get("confidence"),
                    "top_deviations": res.get("top_deviations", []),
                },
            )
        )
        return res

    @router.delete("/api/cadence/profile")
    def cadence_delete():
        deleted = engine.delete_profile(hub.identity.user_sid)
        hub.last_cadence_result = None
        hub.orchestrator.set_module_state("cadence", "idle", "Cadence baseline cleared")
        hub.bus.publish(
            CoreEvent(
                topic="cadence.deleted",
                module="cadence",
                payload={"deleted": deleted},
            )
        )
        return {"ok": True, "deleted": deleted}

    return router
