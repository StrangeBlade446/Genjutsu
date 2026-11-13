from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Literal

Severity = Literal["informational", "caution", "high_risk", "critical_risk"]
Category = Literal[
    "credential_theft",
    "suspicious_payment",
    "urgency_coercion",
    "remote_access",
    "account_verification",
    "impersonation",
]


@dataclass
class Evidence:
    category: Category
    phrase: str
    span: str


@dataclass
class FinancialRiskResult:
    severity: Severity
    categories: list[Category]
    evidence: list[Evidence]
    reason: str
    protective_advice_detected: bool
    window_text: str
    alert: bool

    def as_dict(self) -> dict:
        return {
            "severity": self.severity,
            "categories": list(self.categories),
            "evidence": [
                {"category": e.category, "phrase": e.phrase, "span": e.span} for e in self.evidence
            ],
            "reason": self.reason,
            "protective_advice_detected": self.protective_advice_detected,
            "window_text": self.window_text,
            "alert": self.alert,
        }


_WORD = r"[A-Za-z0-9+\-]+"

PROTECTIVE_PATTERNS = [
    re.compile(r"\bnever share\b.{0,60}\b(otp|one[-\s]?time password|pin|password|code)\b", re.I),
    re.compile(r"\b(do not|don't|dont) share\b.{0,60}\b(otp|one[-\s]?time password|pin|password|code)\b", re.I),
    re.compile(r"\b(will never|won't|will not) ask\b.{0,40}\b(otp|pin|password|code)\b", re.I),
    re.compile(r"\bno one (from the bank|official) will ask\b", re.I),
    re.compile(r"\bignore (this|that) (call|message|email)\b", re.I),
]

# Dangerous credential requests may alert without a second indicator.
CREDENTIAL_REQUEST = [
    re.compile(r"\b(tell me|share|send|give|read (me )?|what's|whats)\b.{0,40}\b(otp|one[-\s]?time password|one time password|pin|password|cvv|verification code)\b", re.I),
    re.compile(r"\b(otp|one[-\s]?time password|one time password|atm pin|banking pin|cvv)\b.{0,30}\b(now|please|quickly)\b", re.I),
    re.compile(r"\bsend the code\b", re.I),
]

INDICATORS: list[tuple[Category, re.Pattern[str], str]] = [
    ("credential_theft", re.compile(r"\b(otp|one[-\s]?time password|one time password)\b", re.I), "OTP"),
    ("credential_theft", re.compile(r"\b(atm pin|banking pin|cvv|netbanking password)\b", re.I), "banking secret"),
    ("credential_theft", re.compile(r"\b(password|passcode|pin)\b", re.I), "password/PIN"),
    ("suspicious_payment", re.compile(r"\b(upi|bank account|account number|routing number|iban)\b", re.I), "payment rail"),
    ("suspicious_payment", re.compile(r"\b(transfer|wire|payment|refund)\b", re.I), "payment action"),
    ("suspicious_payment", re.compile(r"\b(cryptocurrency|crypto|bitcoin|usdt|wallet address)\b", re.I), "crypto"),
    ("urgency_coercion", re.compile(r"\b(urgent|immediately|right now|act now|within \d+ minutes)\b", re.I), "urgency"),
    ("account_verification", re.compile(r"\b(kyc|verify your account|account (will be )?blocked|suspended account)\b", re.I), "account verification"),
    ("remote_access", re.compile(r"\b(remote access|screen sharing|screen share|anydesk|teamviewer|ultraviewer|install this app)\b", re.I), "remote access"),
    ("impersonation", re.compile(r"\b(i am (calling )?from (the )?(bank|microsoft|google|irs|income tax|kyc department)|this is the fraud department)\b", re.I), "impersonation"),
]

ORDINARY_SINGLETONS = {
    "password/PIN",
    "payment action",
    "payment rail",
    "urgency",
}


def _sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return [p for p in parts if p]


def _is_protective_sentence(sentence: str) -> bool:
    return any(p.search(sentence) for p in PROTECTIVE_PATTERNS)


def _negated(span_start: int, text: str) -> bool:
    window = text[max(0, span_start - 48) : span_start].lower()
    return bool(re.search(r"\b(never|not|don't|dont|do not|won't|cannot|can't)\b", window))


def analyse_transcript(text: str) -> FinancialRiskResult:
    """Score a short English transcript window for financial-scam patterns.

    A single ordinary word (transfer, password, bank) does not alert.
    Protective advice that mentions OTP/PIN does not alert.
    Direct OTP/PIN requests may alert on their own.
    """
    original = (text or "").strip()
    if not original:
        return FinancialRiskResult(
            severity="informational",
            categories=[],
            evidence=[],
            reason="Empty transcript window.",
            protective_advice_detected=False,
            window_text="",
            alert=False,
        )

    protective = False
    evidence: list[Evidence] = []
    categories: set[Category] = set()
    credential_request = False

    for sentence in _sentences(original):
        if _is_protective_sentence(sentence):
            protective = True
            continue
        for pattern in CREDENTIAL_REQUEST:
            match = pattern.search(sentence)
            if match:
                credential_request = True
                evidence.append(
                    Evidence("credential_theft", "credential request", match.group(0))
                )
                categories.add("credential_theft")
        for category, pattern, label in INDICATORS:
            for match in pattern.finditer(sentence):
                if _negated(match.start(), sentence):
                    continue
                evidence.append(Evidence(category, label, match.group(0)))
                categories.add(category)

    # Deduplicate evidence by (category, phrase)
    uniq: list[Evidence] = []
    seen: set[tuple[str, str]] = set()
    for item in evidence:
        key = (item.category, item.phrase)
        if key in seen:
            continue
        seen.add(key)
        uniq.append(item)
    evidence = uniq

    if protective and not credential_request and categories <= {"credential_theft"}:
        return FinancialRiskResult(
            severity="informational",
            categories=[],
            evidence=[],
            reason="Protective advice detected; no scam-instruction pattern.",
            protective_advice_detected=True,
            window_text=original,
            alert=False,
        )

    if not evidence:
        return FinancialRiskResult(
            severity="informational",
            categories=[],
            evidence=[],
            reason="No concerning financial-scam indicators in this window.",
            protective_advice_detected=protective,
            window_text=original,
            alert=False,
        )

    phrases = {e.phrase for e in evidence}
    only_ordinary = phrases <= ORDINARY_SINGLETONS and not credential_request
    if only_ordinary and len(categories) < 2:
        return FinancialRiskResult(
            severity="informational",
            categories=sorted(categories),
            evidence=evidence,
            reason="Ordinary financial or security terms without a scam combination.",
            protective_advice_detected=protective,
            window_text=original,
            alert=False,
        )

    severity: Severity = "caution"
    if credential_request:
        severity = "high_risk"
    if credential_request and (
        "suspicious_payment" in categories
        or "urgency_coercion" in categories
        or "account_verification" in categories
        or "remote_access" in categories
    ):
        severity = "critical_risk"
    elif len(categories) >= 3:
        severity = "high_risk" if severity != "critical_risk" else severity
    elif len(categories) >= 2:
        severity = "caution" if not credential_request else severity
        if "remote_access" in categories and "credential_theft" in categories:
            severity = "critical_risk"

    reason_bits = [e.phrase for e in evidence]
    reason = "Matched: " + ", ".join(reason_bits)
    if credential_request:
        reason = "Direct request for a banking secret. " + reason

    return FinancialRiskResult(
        severity=severity,
        categories=sorted(categories),
        evidence=evidence,
        reason=reason,
        protective_advice_detected=protective,
        window_text=original,
        alert=severity in {"caution", "high_risk", "critical_risk"},
    )
