"""API routes for Genjutsu Sentinel (Module E): read-only Windows host & logon telemetry."""

from __future__ import annotations

from typing import TYPE_CHECKING

from fastapi import APIRouter, Query

from backend.core import CoreEvent
from backend.sentinel import (
    inspect_network_connections,
    inspect_persistence_items,
    inspect_processes,
    query_security_logons,
    sentinel_endpoint_summary,
)

if TYPE_CHECKING:
    from backend.app import Hub


def build_sentinel_router(hub: Hub) -> APIRouter:
    router = APIRouter()

    @router.get("/api/sentinel/summary")
    def sentinel_summary():
        ok, data, err = hub.orchestrator.run_isolated(
            "sentinel",
            sentinel_endpoint_summary,
            fallback={
                "logons": {"available": False, "degraded_reason": "Sentinel probe error", "events": [], "summary": {}},
                "processes_summary": {"total_count": 0, "remote_tools_count": 0, "remote_tools": []},
                "network_summary": {"available": False, "total": 0, "listening": 0, "external_established": 0, "remote_admin_ports": 0},
                "persistence_summary": {"run_entries_count": 0, "startup_files_count": 0},
                "policy_note": "Sentinel is strictly read-only.",
            },
        )
        res = dict(data or {})
        res["identity"] = hub.identity.as_dict()
        res["isolated_ok"] = ok
        if err:
            res["error"] = err
        hub.last_sentinel_summary = res
        hub.bus.publish(
            CoreEvent(
                topic="sentinel.summary_refreshed",
                module="sentinel",
                severity="warning" if res.get("logons", {}).get("summary", {}).get("failed_burst_detected") else "info",
                payload={
                    "logons_available": res.get("logons", {}).get("available"),
                    "failed_count": res.get("logons", {}).get("summary", {}).get("failed_count", 0),
                    "remote_tools_count": res.get("processes_summary", {}).get("remote_tools_count", 0),
                },
            )
        )
        return res

    @router.get("/api/sentinel/logons")
    def sentinel_logons(limit: int = Query(default=80, ge=1, le=200)):
        ok, data, err = hub.orchestrator.run_isolated(
            "sentinel",
            lambda: query_security_logons(max_events=limit),
            fallback={"available": False, "degraded_reason": "Unable to inspect Security logs.", "events": [], "summary": {}},
        )
        res = dict(data or {})
        if err:
            res["error"] = err
        res["isolated_ok"] = ok
        return res

    @router.get("/api/sentinel/processes")
    def sentinel_processes(limit: int = Query(default=120, ge=1, le=300)):
        return inspect_processes(limit=limit)

    @router.get("/api/sentinel/network")
    def sentinel_network(limit: int = Query(default=120, ge=1, le=300)):
        return inspect_network_connections(limit=limit)

    @router.get("/api/sentinel/persistence")
    def sentinel_persistence():
        return inspect_persistence_items()

    return router
