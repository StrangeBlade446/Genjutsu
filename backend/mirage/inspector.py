"""Dynamic HTML/DOM inspection, Mode B isolation boundary, and explainable verdicts."""

from __future__ import annotations

import os
import re
from html.parser import HTMLParser
from typing import Any
from urllib.parse import urljoin, urlsplit

from backend.financial_risk.engine import analyse_transcript
from backend.mirage.url_analyzer import analyze_static_url

SENSITIVE_INPUT_TOKENS = (
    "password",
    "passcode",
    "otp",
    "pin",
    "cvv",
    "card",
    "ssn",
    "seed",
    "mnemonic",
    "recovery",
)

EXECUTABLE_DOWNLOAD_EXTS = (".exe", ".msi", ".bat", ".cmd", ".ps1", ".vbs", ".scr", ".hta")


class _PassiveHTMLInspector(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.in_title = False
        self.title_parts: list[str] = []
        self.text_parts: list[str] = []
        self.forms: list[dict[str, Any]] = []
        self._current_form: dict[str, Any] | None = None
        self.links: list[str] = []
        self.external_scripts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        if t == "title":
            self.in_title = True
        elif t == "form":
            self._current_form = {
                "action": attr_map.get("action", ""),
                "method": (attr_map.get("method") or "get").upper(),
                "inputs": [],
                "has_password": False,
                "sensitive_fields": [],
            }
        elif t == "input" and self._current_form is not None:
            itype = (attr_map.get("type") or "text").lower()
            iname = attr_map.get("name") or attr_map.get("placeholder") or itype
            self._current_form["inputs"].append({"type": itype, "name": iname})
            if itype == "password":
                self._current_form["has_password"] = True
            joined = f"{itype} {iname}".lower()
            for tok in SENSITIVE_INPUT_TOKENS:
                if tok in joined and tok not in self._current_form["sensitive_fields"]:
                    self._current_form["sensitive_fields"].append(tok)
        elif t == "a" and attr_map.get("href"):
            self.links.append(attr_map["href"])
        elif t == "script" and attr_map.get("src"):
            self.external_scripts.append(attr_map["src"])

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t == "title":
            self.in_title = False
        elif t == "form" and self._current_form is not None:
            self.forms.append(self._current_form)
            self._current_form = None

    def handle_data(self, data: str) -> None:
        cleaned = re.sub(r"\s+", " ", data).strip()
        if not cleaned:
            return
        if self.in_title:
            self.title_parts.append(cleaned)
        else:
            self.text_parts.append(cleaned)


def inspect_html_document(
    html: str,
    *,
    page_url: str,
    brand_claimed: str | None = None,
    official_domain: str | None = None,
) -> dict[str, Any]:
    """Passively extract DOM forms, credential requests, downloads, and social-engineering signals."""
    parser = _PassiveHTMLInspector()
    parser.feed(html or "")

    page_host = (urlsplit(page_url).hostname or "").lower()
    page_title = " ".join(parser.title_parts).strip() or "Untitled Page"
    visible_text = " ".join(parser.text_parts).strip()

    form_findings: list[dict[str, Any]] = []
    has_password_field = False
    sensitive_fields: list[str] = []
    cross_origin_form_actions: list[str] = []

    for form in parser.forms:
        resolved_action = urljoin(page_url, form["action"]) if form["action"] else page_url
        action_host = (urlsplit(resolved_action).hostname or "").lower()
        mismatch = bool(action_host and page_host and action_host != page_host)
        if form["has_password"]:
            has_password_field = True
        for sf in form["sensitive_fields"]:
            if sf not in sensitive_fields:
                sensitive_fields.append(sf)
        if mismatch:
            cross_origin_form_actions.append(resolved_action)
        form_findings.append(
            {
                "action": resolved_action,
                "action_host": action_host,
                "method": form["method"],
                "has_password": form["has_password"],
                "sensitive_fields": form["sensitive_fields"],
                "cross_origin_mismatch": mismatch,
            }
        )

    suspicious_downloads = [
        lnk
        for lnk in parser.links
        if any(lnk.lower().split("?")[0].endswith(ext) for ext in EXECUTABLE_DOWNLOAD_EXTS)
    ]

    social_engineering = analyse_transcript(f"{page_title}. {visible_text}").as_dict()
    brand_domain_mismatch = bool(
        brand_claimed and official_domain and page_host and not page_host.endswith(official_domain.lower())
    )

    return {
        "page_title": page_title,
        "visible_text_excerpt": visible_text[:400],
        "forms": form_findings,
        "has_password_field": has_password_field,
        "sensitive_fields_requested": sensitive_fields,
        "cross_origin_form_actions": cross_origin_form_actions,
        "suspicious_download_links": suspicious_downloads,
        "external_scripts": parser.external_scripts,
        "brand_claimed": brand_claimed,
        "official_domain": official_domain,
        "brand_domain_mismatch": brand_domain_mismatch,
        "social_engineering": social_engineering,
    }


def derive_mirage_verdict(
    *,
    static_res: dict[str, Any],
    dom_res: dict[str, Any] | None = None,
    redirect_chain: list[str] | None = None,
    download_attempts: list[dict[str, Any]] | None = None,
    mode: str = "static",
) -> dict[str, Any]:
    """Combine independent phishing signals into an explainable verdict without fake percentages."""
    if not static_res.get("valid"):
        return {
            "verdict": "Analysis unavailable",
            "indicators": static_res.get("indicators", []),
            "evidence_summary": static_res.get("error") or "Invalid or unsupported URL.",
            "reputation_note": "URL could not be parsed safely.",
        }

    indicators: list[dict[str, str]] = list(static_res.get("indicators", []))

    if redirect_chain and len(redirect_chain) > 1:
        indicators.append(
            {
                "signal": "redirect_chain",
                "severity": "medium",
                "evidence": " -> ".join(redirect_chain),
                "explanation": "URL redirects through intermediate hops before reaching its final destination.",
            }
        )

    if dom_res:
        if dom_res.get("has_password_field"):
            indicators.append(
                {
                    "signal": "password_field_present",
                    "severity": "medium",
                    "evidence": "HTML <input type='password'> detected",
                    "explanation": "Page solicits password credentials.",
                }
            )
        if dom_res.get("sensitive_fields_requested"):
            indicators.append(
                {
                    "signal": "sensitive_field_request",
                    "severity": "high",
                    "evidence": ", ".join(dom_res["sensitive_fields_requested"]),
                    "explanation": "Page requests sensitive tokens, payment card details, or seed phrases.",
                }
            )
        if dom_res.get("cross_origin_form_actions"):
            indicators.append(
                {
                    "signal": "cross_origin_form_action",
                    "severity": "high",
                    "evidence": ", ".join(dom_res["cross_origin_form_actions"]),
                    "explanation": "Form submits credentials to a different host than the displayed page.",
                }
            )
        if dom_res.get("brand_domain_mismatch"):
            indicators.append(
                {
                    "signal": "brand_domain_mismatch",
                    "severity": "high",
                    "evidence": f"Claims '{dom_res['brand_claimed']}' on non-official host",
                    "explanation": "Displayed brand identity does not match the hosting domain.",
                }
            )
        if dom_res.get("suspicious_download_links") or download_attempts:
            indicators.append(
                {
                    "signal": "unexpected_executable_download",
                    "severity": "high",
                    "evidence": ", ".join(
                        dom_res.get("suspicious_download_links")
                        or [d.get("filename", "executable") for d in (download_attempts or [])]
                    ),
                    "explanation": "Page attempts or links to an executable download.",
                }
            )
        se = dom_res.get("social_engineering") or {}
        if se.get("alert") or se.get("severity") in {"caution", "danger"}:
            indicators.append(
                {
                    "signal": "social_engineering_language",
                    "severity": "high" if se.get("severity") == "danger" else "medium",
                    "evidence": se.get("reason") or "Urgency/coercion phrasing detected",
                    "explanation": "Page copy uses high-pressure urgency or credential/payment coercion.",
                }
            )

    high_count = sum(1 for ind in indicators if ind.get("severity") == "high")
    total_count = len(indicators)

    if high_count >= 2 or (high_count >= 1 and total_count >= 3):
        verdict = "Likely phishing"
    elif total_count >= 1:
        verdict = "Suspicious"
    elif mode == "static":
        verdict = "No suspicious indicators detected"
    else:
        verdict = "No suspicious indicators detected"

    summary = (
        f"{verdict}: {total_count} indicator(s) observed ({high_count} high-severity)."
        if total_count
        else "No suspicious static or behavioral indicators observed in inspected evidence."
    )

    return {
        "verdict": verdict,
        "indicators": indicators,
        "evidence_summary": summary,
        "reputation_note": "Absence of flagged indicators or clean reputation does not guarantee a link is safe.",
    }


def check_live_isolation_availability() -> dict[str, Any]:
    """Live isolated browsing is enabled ONLY when a dedicated disposable VM runtime is configured."""
    vm_endpoint = os.environ.get("MIRAGE_ISOLATED_VM_ENDPOINT", "").strip()
    if vm_endpoint:
        return {
            "available": True,
            "runtime": "disposable_vm",
            "reason": "Configured disposable VM endpoint.",
        }
    return {
        "available": False,
        "runtime": None,
        "reason": (
            "Live isolated VM browsing is disabled on this host because no disposable VM sandbox "
            "is configured. Genjutsu never falls back to an unsandboxed host browser. Use static "
            "URL analysis or Mode A (Local Phishing Simulator)."
        ),
    }


def analyze_mirage_url(
    url: str,
    *,
    resolve_dns: bool = False,
    opt_in_reputation: bool = False,
) -> dict[str, Any]:
    """Run Mode A/Static analysis on a submitted URL without touching untrusted network hosts."""
    static_res = analyze_static_url(url, resolve_dns=resolve_dns)
    verdict_info = derive_mirage_verdict(static_res=static_res, mode="static")

    reputation_status: dict[str, Any] = {
        "queried": False,
        "opt_in": opt_in_reputation,
        "provider": None,
        "disclosure": "External reputation lookup is disabled (privacy-first default).",
    }
    if opt_in_reputation:
        if not static_res.get("public_network_allowed", True) or not static_res.get("valid"):
            reputation_status = {
                "queried": False,
                "opt_in": True,
                "provider": None,
                "disclosure": "Skipped external lookup: private, local, or invalid URLs are never transmitted.",
            }
        else:
            reputation_status = {
                "queried": False,
                "opt_in": True,
                "provider": "offline_local_only",
                "disclosure": "Opt-in noted, but no external threat-intel provider API key is configured in local-only mode.",
            }

    return {
        "mode": "static",
        "submitted_url": url,
        "static_analysis": static_res,
        "reputation": reputation_status,
        **verdict_info,
    }


def investigate_live_isolated(url: str) -> dict[str, Any]:
    """Enforce SSRF/DNS/scheme guards and refuse live navigation unless disposable VM isolation exists."""
    static_res = analyze_static_url(url, resolve_dns=True)
    if not static_res.get("valid"):
        return {
            "mode": "live_isolated",
            "blocked": True,
            "verdict": "Analysis unavailable",
            "error": static_res.get("error") or "Invalid or unsupported URL scheme.",
            "static_analysis": static_res,
        }

    if not static_res.get("public_network_allowed", False):
        return {
            "mode": "live_isolated",
            "blocked": True,
            "verdict": "Analysis unavailable",
            "error": static_res.get("network_block_reason") or "Blocked private/local network destination.",
            "static_analysis": static_res,
        }

    iso = check_live_isolation_availability()
    if not iso["available"]:
        return {
            "mode": "live_isolated",
            "blocked": True,
            "verdict": "Analysis unavailable",
            "error": iso["reason"],
            "static_analysis": static_res,
        }

    return {
        "mode": "live_isolated",
        "blocked": True,
        "verdict": "Analysis unavailable",
        "error": "Disposable VM transport adapter not connected in this environment.",
        "static_analysis": static_res,
    }
