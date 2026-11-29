"""API routes for GENJUTSU MIRAGE — Isolated Phishing Link Investigation."""

from __future__ import annotations

import time
import uuid
from typing import TYPE_CHECKING, Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.core.event_bus import CoreEvent
from backend.core.permissions import SourceScope
from backend.mirage import (
    analyze_mirage_url,
    check_live_isolation_availability,
    extract_urls_from_text,
    investigate_live_isolated,
    list_scenarios,
    run_simulation,
)

if TYPE_CHECKING:
    from backend.app import Hub


class MirageAnalyzeBody(BaseModel):
    url: str | None = None
    urls: list[str] | None = None
    message_text: str | None = None
    opt_in_reputation: bool = False
    resolve_dns: bool = False
    publish_to_shield: bool = False
    correlation_id: str | None = None


class MirageSimulateBody(BaseModel):
    scenario_id: str = Field(min_length=1)
    publish_to_shield: bool = False


class MirageLiveBody(BaseModel):
    url: str = Field(min_length=1)


class MirageSaveEvidenceBody(BaseModel):
    report: dict[str, Any] = Field(default_factory=dict)


def _publish_finding(hub: Hub, report: dict[str, Any], correlation_id: str | None = None) -> None:
    verdict = report.get("verdict", "")
    if verdict not in {"Likely phishing", "Suspicious"}:
        return
    label = "concerning_evidence" if verdict == "Likely phishing" else "disagreement"
    hub.bus.publish(
        CoreEvent(
            topic="mirage.finding",
            module="mirage",
            source_id=f"mirage:{report.get('scenario_id') or 'url'}",
            source_scope=SourceScope.PROTECTED_COMMUNICATION.value,
            payload={
                "label": label,
                "verdict": verdict,
                "score": 0.82 if verdict == "Likely phishing" else 0.52,
                "url": report.get("submitted_url"),
                "correlation_id": correlation_id,
                "indicators": report.get("indicators", []),
                "summary": report.get("evidence_summary"),
                "ts": time.time(),
            },
        )
    )


def build_mirage_router(hub: Hub) -> APIRouter:
    router = APIRouter()
    iso = check_live_isolation_availability()
    hub.orchestrator.set_module_state(
        "mirage",
        "ready",
        "Static analyzer & Mode A simulator ready"
        + ("; live VM isolation active" if iso["available"] else "; live VM isolation disabled"),
    )

    @router.get("/api/mirage/capabilities")
    def mirage_capabilities():
        return {
            "mode_a_simulator": True,
            "mode_b_live_isolated": check_live_isolation_availability(),
            "opt_in_reputation_supported": True,
            "batch_supported": True,
        }

    @router.get("/api/mirage/scenarios")
    def mirage_scenarios():
        return {"scenarios": list_scenarios()}

    @router.post("/api/mirage/simulate")
    def mirage_simulate(body: MirageSimulateBody):
        try:
            report = run_simulation(body.scenario_id)
        except ValueError as exc:
            raise HTTPException(404, str(exc)) from exc

        record = hub.vault.save_analysis_record(
            module="mirage",
            source_id=f"mirage:sim:{body.scenario_id}",
            source_scope=SourceScope.ANALYSIS_ONLY.value,
            summary={
                "mode": "simulator",
                "scenario_id": body.scenario_id,
                "verdict": report["verdict"],
                "url": report["submitted_url"],
            },
        )
        report["record_id"] = record["id"]
        if body.publish_to_shield:
            _publish_finding(hub, report)
        return report

    @router.post("/api/mirage/analyze")
    def mirage_analyze(body: MirageAnalyzeBody):
        targets: list[str] = []
        if body.url and body.url.strip():
            targets.append(body.url.strip())
        if body.urls:
            targets.extend([u.strip() for u in body.urls if u and u.strip()])
        if body.message_text:
            targets.extend(extract_urls_from_text(body.message_text))

        # Deduplicate while preserving order
        seen: set[str] = set()
        unique_targets: list[str] = []
        for t in targets:
            if t not in seen:
                seen.add(t)
                unique_targets.append(t)

        if not unique_targets:
            raise HTTPException(400, "Provide a URL, URL list, or message containing HTTP(S) links.")

        results = [
            analyze_mirage_url(
                target,
                resolve_dns=body.resolve_dns,
                opt_in_reputation=body.opt_in_reputation,
            )
            for target in unique_targets[:20]
        ]

        primary = results[0]
        record = hub.vault.save_analysis_record(
            module="mirage",
            source_id="mirage:static",
            source_scope=SourceScope.ANALYSIS_ONLY.value,
            summary={
                "mode": "static",
                "count": len(results),
                "verdict": primary["verdict"],
                "url": primary["submitted_url"],
            },
        )
        primary["record_id"] = record["id"]
        if body.publish_to_shield:
            for item in results:
                _publish_finding(hub, item, correlation_id=body.correlation_id)

        return {
            "primary": primary,
            "batch_results": results,
            "count": len(results),
        }

    @router.post("/api/mirage/live")
    def mirage_live(body: MirageLiveBody):
        res = investigate_live_isolated(body.url)
        if res.get("blocked"):
            raise HTTPException(403, detail=res)
        return res

    @router.post("/api/mirage/save-evidence")
    def mirage_save_evidence(body: MirageSaveEvidenceBody):
        report = body.report or {}
        record_id = str(report.get("record_id") or "")
        if not record_id:
            rec = hub.vault.save_analysis_record(
                module="mirage",
                source_id=f"mirage:{report.get('mode', 'static')}",
                source_scope=SourceScope.ANALYSIS_ONLY.value,
                summary={
                    "verdict": report.get("verdict"),
                    "url": report.get("submitted_url"),
                },
            )
            record_id = rec["id"]

        ok = hub.vault.approve_flagged_evidence(
            record_id,
            {
                "module": "mirage",
                "mode": report.get("mode"),
                "submitted_url": report.get("submitted_url"),
                "final_url": report.get("final_url"),
                "verdict": report.get("verdict"),
                "indicators": report.get("indicators", []),
                "evidence_summary": report.get("evidence_summary"),
                "saved_at": time.time(),
                "evidence_uid": str(uuid.uuid4())[:8],
            },
        )
        if not ok:
            raise HTTPException(404, "Analysis record not found in Vault.")
        return {"ok": True, "record_id": record_id}

    return router
