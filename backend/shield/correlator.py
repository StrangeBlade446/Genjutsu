"""Cross-module correlation engine maintaining 4 independent risk domains."""

from __future__ import annotations

import threading
import time
from typing import Any

from backend.core.event_bus import CoreEvent, EventBus
from backend.core.permissions import SourceScope
from backend.vault.store import VaultStore


class ShieldCorrelator:
    """Correlates independent Vision/Echo, Sense, Cadence, and Sentinel signals cleanly."""

    def __init__(
        self,
        *,
        vault: VaultStore,
        bus: EventBus,
        cooldown_seconds: float = 30.0,
    ) -> None:
        self.vault = vault
        self.bus = bus
        self.cooldown_seconds = cooldown_seconds
        self._lock = threading.RLock()
        self._last_fired: dict[str, float] = {}

        # Four strictly independent domains (never blindly averaged)
        self.media_risk: dict[str, Any] = {
            "score": 0.0,
            "status": "idle",
            "source_id": None,
            "source_scope": None,
            "signals": [],
            "updated_at": None,
        }
        self.interaction_risk: dict[str, Any] = {
            "score": 0.0,
            "status": "idle",
            "categories": [],
            "source_id": None,
            "source_scope": None,
            "alerts_suppressed": False,
            "updated_at": None,
        }
        self.behavioral_consistency: dict[str, Any] = {
            "consistency_score": None,
            "status": "not_enrolled",
            "confidence": "none",
            "top_deviations": [],
            "updated_at": None,
        }
        self.device_risk: dict[str, Any] = {
            "score": 0.0,
            "status": "idle",
            "logons_available": False,
            "failed_count": 0,
            "rdp_or_reconnect_count": 0,
            "audit_cleared_count": 0,
            "remote_tools_count": 0,
            "updated_at": None,
        }

    # ------------------------------------------------------------------
    # Signal Ingestion
    # ------------------------------------------------------------------

    def ingest_event(self, event: CoreEvent) -> list[dict[str, Any]]:
        topic = event.topic
        payload = event.payload or {}
        now = time.time()
        with self._lock:
            if topic.startswith("vision.") or topic.startswith("echo."):
                self._update_media_domain(event, payload, now)
            elif topic.startswith("sense."):
                self._update_interaction_domain(event, payload, now)
            elif topic.startswith("cadence."):
                self._update_behavioral_domain(event, payload, now)
            elif topic.startswith("sentinel."):
                self._update_device_domain(payload, now)
            return self.evaluate_correlations()

    def _update_media_domain(
        self, event: CoreEvent, payload: dict[str, Any], now: float
    ) -> None:
        label = str(payload.get("label") or "")
        overall = payload.get("overall")
        if not label and isinstance(overall, dict):
            label = str(overall.get("label") or "")
        score = float(payload.get("score") or 0.0)
        if score == 0.0 and label == "concerning_evidence":
            score = 0.78
        elif label == "disagreement":
            score = max(score, 0.45)

        if label == "concerning_evidence":
            status = (
                "informational"
                if event.source_scope == SourceScope.ANALYSIS_ONLY.value
                else "elevated"
            )
        elif label == "disagreement":
            status = "advisory"
        elif label == "no_concerning_evidence":
            status = "clear"
        else:
            status = "idle"

        signals = list(self.media_risk.get("signals") or [])
        signals.append(
            {
                "module": event.module,
                "label": label,
                "score": score,
                "source_scope": event.source_scope,
                "ts": now,
            }
        )
        self.media_risk = {
            "score": round(score, 3),
            "status": status,
            "source_id": event.source_id or self.media_risk.get("source_id"),
            "source_scope": event.source_scope or self.media_risk.get("source_scope"),
            "signals": signals[-10:],
            "updated_at": now,
        }

    def _update_interaction_domain(
        self, event: CoreEvent, payload: dict[str, Any], now: float
    ) -> None:
        score = float(payload.get("interaction_risk") or 0.0)
        if score == 0.0 and payload.get("alert"):
            score = 0.8 if payload.get("severity") == "high" else 0.62
        suppressed = bool(
            payload.get("alerts_suppressed")
            or event.source_scope == SourceScope.ANALYSIS_ONLY.value
        )
        if suppressed:
            status = "suppressed_analysis_only"
        elif score >= 0.7:
            status = "high"
        elif score >= 0.45:
            status = "advisory"
        else:
            status = "clear"
        self.interaction_risk = {
            "score": round(score, 3),
            "status": status,
            "categories": list(payload.get("categories") or []),
            "source_id": event.source_id or "sense:text",
            "source_scope": event.source_scope or SourceScope.PROTECTED_COMMUNICATION.value,
            "alerts_suppressed": suppressed,
            "updated_at": now,
        }

    def _update_behavioral_domain(
        self, event: CoreEvent, payload: dict[str, Any], now: float
    ) -> None:
        if event.topic == "cadence.deleted":
            self.behavioral_consistency = {
                "consistency_score": None,
                "status": "not_enrolled",
                "confidence": "none",
                "top_deviations": [],
                "updated_at": now,
            }
            return
        if event.topic == "cadence.enrolled":
            self.behavioral_consistency = {
                "consistency_score": 1.0,
                "status": "consistent",
                "confidence": "baseline_ready",
                "top_deviations": [],
                "updated_at": now,
            }
            return
        status = str(payload.get("status") or "insufficient_data")
        self.behavioral_consistency = {
            "consistency_score": payload.get("consistency_score"),
            "status": status,
            "confidence": str(payload.get("confidence") or "low"),
            "top_deviations": list(payload.get("top_deviations") or []),
            "updated_at": now,
        }

    def _update_device_domain(self, payload: dict[str, Any], now: float) -> None:
        failed = int(payload.get("failed_count") or 0)
        rdp = int(payload.get("rdp_or_reconnect_count") or 0)
        cleared = int(payload.get("audit_cleared_count") or 0)
        remote_tools = int(payload.get("remote_tools_count") or 0)

        score = 0.0
        if cleared > 0:
            score += 0.55
        if rdp > 0:
            score += 0.35
        if failed >= 5:
            score += 0.35
        elif failed >= 2:
            score += 0.15
        if remote_tools > 0:
            score += 0.15
        score = round(min(1.0, score), 3)

        status = (
            "elevated"
            if score >= 0.6
            else ("advisory" if score >= 0.25 else "clear")
        )
        self.device_risk = {
            "score": score,
            "status": status,
            "logons_available": bool(payload.get("logons_available", True)),
            "failed_count": failed,
            "rdp_or_reconnect_count": rdp,
            "audit_cleared_count": cleared,
            "remote_tools_count": remote_tools,
            "updated_at": now,
        }

    # ------------------------------------------------------------------
    # Source Muting & Correlation Rules
    # ------------------------------------------------------------------

    def muted_sources(self) -> list[str]:
        raw = self.vault.get_preference("shield_muted_sources", [])
        return list(raw) if isinstance(raw, list) else []

    def set_source_muted(self, source_id: str, muted: bool) -> list[str]:
        current = set(self.muted_sources())
        if muted:
            current.add(source_id)
        else:
            current.discard(source_id)
        updated = sorted(current)
        self.vault.set_preference("shield_muted_sources", updated)
        return updated

    def _can_emit(self, key: str, source_id: str | None) -> bool:
        if source_id and source_id in self.muted_sources():
            return False
        now = time.time()
        last = self._last_fired.get(key)
        if last is not None and (now - last) < self.cooldown_seconds:
            return False
        self._last_fired[key] = now
        return True

    def evaluate_correlations(self) -> list[dict[str, Any]]:
        """Evaluate non-linear cross-domain security hypotheses."""
        created: list[dict[str, Any]] = []
        with self._lock:
            m_score = float(self.media_risk["score"])
            m_scope = self.media_risk.get("source_scope")
            m_src = self.media_risk.get("source_id")

            i_score = float(self.interaction_risk["score"])
            i_scope = self.interaction_risk.get("source_scope")
            i_suppressed = bool(self.interaction_risk.get("alerts_suppressed"))

            b_status = self.behavioral_consistency["status"]
            b_conf = self.behavioral_consistency.get("confidence")

            d_score = float(self.device_risk["score"])

            # Rule 1: Protected communication + synthetic media + financial/scam pressure
            if (
                m_scope == SourceScope.PROTECTED_COMMUNICATION.value
                and i_scope == SourceScope.PROTECTED_COMMUNICATION.value
                and not i_suppressed
                and m_score >= 0.55
                and i_score >= 0.45
                and self._can_emit("corr:impersonation_coercion", m_src)
            ):
                created.append(
                    self._record_incident(
                        severity="critical",
                        title="Potential impersonation & financial coercion on protected call",
                        source_id=m_src,
                        domains={"mediaManipulationRisk": m_score, "interactionRisk": i_score},
                        evidence=[
                            {"domain": "media", "score": m_score, "detail": "Synthetic audio/video concern"},
                            {
                                "domain": "interaction",
                                "score": i_score,
                                "categories": self.interaction_risk.get("categories", []),
                            },
                        ],
                        explanation=(
                            "Protected communication shows BOTH media manipulation signals and urgent "
                            "transfer/credential pressure phrases. Stop and verify identity independently."
                        ),
                        recommended_actions=[
                            "End or pause the active call before executing any transfer.",
                            "Call the person back at a previously known trusted phone number.",
                            "Never share OTP codes or approve MFA prompts during an active call.",
                        ],
                    )
                )

            # Rule 2: Analysis-only synthetic media -> strictly informational notice, never scam panic
            elif (
                m_scope == SourceScope.ANALYSIS_ONLY.value
                and m_score >= 0.55
                and self._can_emit(f"info:analysis_only:{m_src}", m_src)
            ):
                created.append(
                    self._record_incident(
                        severity="informational",
                        title="Informational: Synthetic media indicator on analysis-only source",
                        source_id=m_src,
                        domains={"mediaManipulationRisk": m_score},
                        evidence=[
                            {"domain": "media", "scope": m_scope, "score": m_score},
                        ],
                        explanation=(
                            "Media authenticity detectors noticed synthetic artifacts on an analysis-only source. "
                            "Communication scam alarms remain suppressed by your scope policy."
                        ),
                        recommended_actions=[
                            "Inspect frame/segment breakdown in Vision or Echo if desired.",
                        ],
                    )
                )

            # Rule 3: Sentinel remote/logon anomaly + Cadence behavioral shift
            if (
                d_score >= 0.35
                and b_status == "anomalous_deviation"
                and b_conf in {"medium", "high"}
                and self._can_emit("corr:sentinel_cadence", "host:session")
            ):
                created.append(
                    self._record_incident(
                        severity="high",
                        title="Windows logon/remote anomaly paired with Cadence shift",
                        source_id="host:session",
                        domains={
                            "deviceRisk": d_score,
                            "behavioralConsistency": self.behavioral_consistency.get("consistency_score"),
                        },
                        evidence=[
                            {
                                "domain": "device",
                                "rdp_or_reconnect": self.device_risk["rdp_or_reconnect_count"],
                                "failed_logons": self.device_risk["failed_count"],
                                "audit_cleared": self.device_risk["audit_cleared_count"],
                            },
                            {
                                "domain": "behavioral",
                                "top_deviations": self.behavioral_consistency.get("top_deviations", [])[:3],
                            },
                        ],
                        explanation=(
                            "Unusual Windows Security logon/remote activity coincided with a measurable shift "
                            "from the enrolled keystroke/mouse baseline. Verify active session identity via independent 2FA."
                        ),
                        recommended_actions=[
                            "Inspect recent Windows logon types & remote IPs in Sentinel.",
                            "Confirm physical keyboard user vs remote session holder before sensitive actions.",
                            "Rotate credentials or lock workstation manually if an unknown RDP session is present.",
                        ],
                    )
                )

            # Rule 4: Strong Sense coercion / scam alert on protected communication
            elif (
                not i_suppressed
                and i_scope == SourceScope.PROTECTED_COMMUNICATION.value
                and i_score >= 0.50
                and self._can_emit("sense:protected_coercion", self.interaction_risk.get("source_id"))
            ):
                created.append(
                    self._record_incident(
                        severity="high" if i_score >= 0.70 else "advisory",
                        title="Social-engineering / financial coercion pattern detected",
                        source_id=self.interaction_risk.get("source_id"),
                        domains={"interactionRisk": i_score},
                        evidence=[
                            {
                                "domain": "interaction",
                                "categories": self.interaction_risk.get("categories", []),
                                "score": i_score,
                            }
                        ],
                        explanation=(
                            "Protected conversation includes strong urgency, secrecy, OTP, or unsafe payment rail indicators."
                        ),
                        recommended_actions=[
                            "Verify the request via an independent official phone number or portal.",
                        ],
                    )
                )

        return created

    def _record_incident(
        self,
        *,
        severity: str,
        title: str,
        source_id: str | None,
        domains: dict[str, Any],
        evidence: list[dict[str, Any]],
        explanation: str,
        recommended_actions: list[str],
    ) -> dict[str, Any]:
        inc = self.vault.upsert_incident(
            severity=severity,
            title=title,
            source_id=source_id,
            domains=domains,
            evidence=evidence,
            explanation=explanation,
            recommended_actions=recommended_actions,
        )
        self.bus.publish(
            CoreEvent(
                topic="shield.incident_created",
                module="shield",
                severity=severity,
                source_id=source_id,
                payload=inc,
            )
        )
        return inc

    def domains_snapshot(self) -> dict[str, Any]:
        with self._lock:
            return {
                "domains": {
                    "mediaManipulationRisk": dict(self.media_risk),
                    "interactionRisk": dict(self.interaction_risk),
                    "behavioralConsistency": dict(self.behavioral_consistency),
                    "deviceRisk": dict(self.device_risk),
                },
                "muted_sources": self.muted_sources(),
                "correlation_policy": "Four domains stay independent; alerts trigger only on correlated evidence or strong single-domain risk inside permitted scopes.",
            }
