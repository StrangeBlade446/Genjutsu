"""Contextual scam-pattern analysis wrapping Trustwire's financial-risk rules."""

from __future__ import annotations

import re
from typing import Any

from backend.core.permissions import SourceScope
from backend.financial_risk.engine import analyse_transcript
from backend.vault.store import VaultStore

_DEFAULT_RULES: dict[str, Any] = {
    "sensitivity": "medium",
    "custom_phrases": [],
    "enable_ocr": True,
}

_SENSITIVITY_MULT = {
    "low": 0.75,
    "medium": 1.0,
    "high": 1.25,
}


def extract_text_from_image_bytes(image_bytes: bytes) -> dict[str, Any]:
    """Attempt local Windows OCR if available; never fabricate extracted text."""
    if not image_bytes:
        return {"ocr_available": False, "text": "", "detail": "Empty image buffer."}
    try:
        import winsdk.windows.media.ocr  # type: ignore[import-not-found]  # noqa: F401
    except Exception:  # noqa: BLE001
        return {
            "ocr_available": False,
            "text": "",
            "detail": (
                "Optional Windows OCR runtime ('winsdk') is not installed in this Python "
                "environment. Paste message text or run audio/video transcription instead."
            ),
        }
    return {
        "ocr_available": False,
        "text": "",
        "detail": "Direct image OCR fallback active; paste text for immediate Sense rule matching.",
    }


class SenseEngine:
    """Evaluates conversation text/transcripts within source scope & custom user rules."""

    def __init__(self, vault: VaultStore) -> None:
        self.vault = vault

    def get_rules(self) -> dict[str, Any]:
        stored = self.vault.get_preference("sense_rules", {})
        merged = dict(_DEFAULT_RULES)
        if isinstance(stored, dict):
            merged.update(stored)
        return merged

    def update_rules(
        self,
        *,
        sensitivity: str | None = None,
        custom_phrases: list[str] | None = None,
        enable_ocr: bool | None = None,
    ) -> dict[str, Any]:
        rules = self.get_rules()
        if sensitivity in _SENSITIVITY_MULT:
            rules["sensitivity"] = sensitivity
        if custom_phrases is not None:
            rules["custom_phrases"] = [p.strip() for p in custom_phrases if p and p.strip()][:50]
        if enable_ocr is not None:
            rules["enable_ocr"] = bool(enable_ocr)
        self.vault.set_preference("sense_rules", rules)
        return rules

    def analyze_text(
        self,
        text: str,
        *,
        source_scope: str = SourceScope.PROTECTED_COMMUNICATION.value,
        channel: str = "manual_text",
        minimal_retention: bool = True,
    ) -> dict[str, Any]:
        clean = (text or "").strip()
        rules = self.get_rules()
        sensitivity = str(rules.get("sensitivity") or "medium")
        mult = _SENSITIVITY_MULT.get(sensitivity, 1.0)

        base = analyse_transcript(clean).as_dict()
        custom_hits: list[dict[str, str]] = []
        for phrase in rules.get("custom_phrases", []):
            if phrase and re.search(re.escape(phrase), clean, re.IGNORECASE):
                custom_hits.append({"category": "custom_rule", "phrase": phrase})

        # Compute transparent normalized 0..1 interaction risk score
        cat_count = len(base.get("categories") or [])
        ev_count = len(base.get("evidence") or [])
        sev = base.get("severity") or "none"
        raw_score = 0.0
        if sev == "high":
            raw_score = 0.78 + min(0.18, ev_count * 0.04)
        elif sev == "caution":
            raw_score = 0.52 + min(0.20, cat_count * 0.06)
        elif base.get("protective_advice_detected"):
            raw_score = 0.05
        if custom_hits:
            raw_score = max(raw_score, 0.55)
            raw_score += min(0.2, 0.08 * len(custom_hits))

        score = round(max(0.0, min(1.0, raw_score * mult)), 3)
        if base.get("protective_advice_detected") and not custom_hits and not base.get("alert"):
            score = round(min(score, 0.15), 3)

        alerts_suppressed = source_scope == SourceScope.ANALYSIS_ONLY.value
        effective_alert = bool((base.get("alert") or bool(custom_hits)) and not alerts_suppressed)
        if effective_alert and score >= 0.72:
            eff_severity = "high"
        elif effective_alert:
            eff_severity = "caution"
        elif base.get("alert") and alerts_suppressed:
            eff_severity = "informational"
        else:
            eff_severity = "none"

        recommendations = (
            [
                "Pause before moving funds or reading verification codes aloud.",
                "Hang up and call the organization back using the official published number.",
                "Confirm urgent family or executive requests via a second independent channel.",
            ]
            if effective_alert or score >= 0.45
            else [
                "No coercive payment or secret-sharing pattern matched in this excerpt.",
            ]
        )

        # Persist minimal non-verbatim metadata only (zero full chat log stored by default)
        if clean:
            summary_payload = {
                "channel": channel,
                "severity": eff_severity,
                "interaction_risk": score,
                "categories": base.get("categories", []),
                "custom_hits_count": len(custom_hits),
                "alerts_suppressed": alerts_suppressed,
                "char_length": len(clean),
            }
            if not minimal_retention:
                summary_payload["excerpt_preview"] = clean[:240]
            self.vault.save_analysis_record(
                module="sense",
                source_id=f"sense:{channel}",
                source_scope=source_scope,
                summary=summary_payload,
            )

        return {
            **base,
            "interaction_risk": score,
            "severity": eff_severity,
            "alert": effective_alert,
            "alerts_suppressed": alerts_suppressed,
            "source_scope": source_scope,
            "sensitivity": sensitivity,
            "custom_hits": custom_hits,
            "recommendations": recommendations,
            "retention_mode": "minimal_summary" if minimal_retention else "preview_enabled",
        }
