"""Randomized Biometric Challenge Engine with expiry, replay protection, and accuracy checks."""

from __future__ import annotations

import secrets
import time
from typing import Any

# Versioned corpus covering digraphs, trigraphs, uppercase, digits, punctuation, and natural flow
CHALLENGE_CORPUS: list[str] = [
    "The little fox crossed 27 quiet streets before returning home. Every journey begins with a single decision.",
    "Bright lanterns flickered along Pier 14 while 83 ships waited calmly for the morning tide.",
    "Maya packed 19 notebooks, 4 blue pens, and two warm sweaters before catching the 6:45 express train.",
    "Silent pine forests above Valley 92 hold crisp winter air; hikers verify every trail marker twice.",
    "During Tuesday's 3:15 briefing, engineers reviewed 48 telemetry logs and flagged zero hardware faults.",
    "Cold rain tapped against Window 5 as the night watchman checked 12 heavy brass locks in sequence.",
    "Quick silver clouds drifted past Summit 64 while local stations recorded steady 18-knot winds.",
    "Every careful craftsman measures 36 millimeters twice, notes any shift, and keeps tools neatly aligned.",
]

STYLE_PROMPTS: list[str] = [
    "Write a short informal reply to a friend who is running 15 minutes late.",
    "Write a casual Hinglish or English message asking a friend whether they are joining today.",
    "Write a quick 1-2 sentence note explaining why you are rescheduling a coffee meetup.",
]


def _levenshtein(a: str, b: str) -> int:
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, start=1):
        curr = [i]
        for j, cb in enumerate(b, start=1):
            cost = 0 if ca == cb else 1
            curr.append(min(curr[-1] + 1, prev[j] + 1, prev[j - 1] + cost))
        prev = curr
    return prev[-1]


def verify_challenge_accuracy(
    expected_text: str,
    typed_text: str,
    *,
    min_similarity: float = 0.82,
) -> tuple[bool, float, str | None]:
    """Verify paragraph completion accuracy so wrong text cannot pass on timing alone."""
    exp = " ".join((expected_text or "").strip().split())
    act = " ".join((typed_text or "").strip().split())
    if not exp:
        return True, 1.0, None
    if not act:
        return False, 0.0, "Challenge paragraph was not completed."
    dist = _levenshtein(exp, act)
    sim = max(0.0, 1.0 - (dist / max(len(exp), len(act), 1)))
    if sim < min_similarity:
        return (
            False,
            round(sim, 4),
            f"Challenge text accuracy {round(sim * 100)}% is below required {round(min_similarity * 100)}%.",
        )
    return True, round(sim, 4), None


class ChallengeManager:
    """Issues unpredictable single-use challenges with TTL expiry and optional style prompt."""

    def __init__(self, ttl_seconds: float = 180.0) -> None:
        self.ttl_seconds = ttl_seconds
        self._active: dict[str, dict[str, Any]] = {}

    def issue_challenge(
        self,
        *,
        assurance_level: int = 1,
        stylometry_enabled: bool = False,
        user_sid: str | None = None,
        available_groups: list[str] | None = None,
        model_maturity: str = "provisional",
    ) -> dict[str, Any]:
        now = time.time()
        # Prune expired challenges
        expired = [cid for cid, c in self._active.items() if c["expires_at"] < now]
        for cid in expired:
            self._active.pop(cid, None)

        # Adaptive selection: prioritize digit/punctuation-rich prompts when modifier/alt-key groups are active
        pool = list(CHALLENGE_CORPUS)
        if available_groups and ("alternative_keys" in available_groups or "modifier_preferences" in available_groups):
            rich = [p for p in pool if any(ch.isdigit() for ch in p) and any(ch in ";:,." for ch in p)]
            if rich:
                pool = rich

        paragraph = secrets.choice(pool)
        if assurance_level >= 3 or model_maturity in {"drift_suspected", "recalibration_required"}:
            second = secrets.choice([p for p in pool if p != paragraph] or pool)
            paragraph = f"{paragraph} {second}"

        challenge_id = secrets.token_urlsafe(16)
        style_prompt = secrets.choice(STYLE_PROMPTS) if stylometry_enabled else None
        record = {
            "challenge_id": challenge_id,
            "paragraph": paragraph,
            "style_prompt": style_prompt,
            "assurance_level": assurance_level,
            "stylometry_required": stylometry_enabled,
            "bound_user_sid": user_sid,
            "model_maturity": model_maturity,
            "created_at": now,
            "expires_at": now + self.ttl_seconds,
            "used": False,
        }
        self._active[challenge_id] = record
        return dict(record)

    def consume_challenge(
        self,
        challenge_id: str,
        *,
        user_sid: str | None = None,
    ) -> tuple[dict[str, Any] | None, str | None]:
        rec = self._active.get(challenge_id)
        if not rec:
            return None, "Invalid or unknown challenge ID."
        if rec.get("bound_user_sid") and user_sid and rec["bound_user_sid"] != user_sid:
            return None, "Challenge session binding mismatch."
        if rec["used"]:
            return None, "Challenge replay rejected: this challenge has already been used."
        if time.time() > rec["expires_at"]:
            self._active.pop(challenge_id, None)
            return None, "Challenge expired. Request a fresh typing challenge."
        rec["used"] = True
        return rec, None
