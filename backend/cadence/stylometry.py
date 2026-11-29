"""Optional Enhanced Identity — Linguistic Stylometry (disabled by default)."""

from __future__ import annotations

import re
from typing import Any

# Variant pairs: key = canonical pair name, value = (variant_a_tokens, variant_b_tokens)
ENGLISH_VARIANT_PAIRS: dict[str, tuple[set[str], set[str]]] = {
    "color_colour": ({"color", "colors"}, {"colour", "colours"}),
    "favorite_favourite": ({"favorite", "favorites"}, {"favourite", "favourites"}),
    "organize_organise": ({"organize", "organized"}, {"organise", "organised"}),
    "okay_ok_k": ({"okay"}, {"ok", "k"}),
    "because_coz": ({"because"}, {"coz", "cuz", "bc"}),
    "you_u": ({"you", "your"}, {"u", "ur"}),
    "please_pls": ({"please"}, {"pls", "plz"}),
}

HINGLISH_VARIANT_PAIRS: dict[str, tuple[set[str], set[str]]] = {
    "arey_arre": ({"arey", "are"}, {"arre", "areyyy", "areyy"}),
    "haan_haa": ({"haan", "han"}, {"haa", "hann", "haaann"}),
    "nahi_nhi": ({"nahi", "na"}, {"nhi", "nai", "naa"}),
    "kya_kia": ({"kya"}, {"kia"}),
    "acha_achha": ({"acha"}, {"achha", "accha"}),
    "bro_bhai": ({"bro"}, {"bhai", "bhaiya"}),
    "hai_h": ({"hai", "hain"}, {"h", "hainn"}),
}

ABBREVIATION_TOKENS = {
    "ok", "k", "u", "ur", "pls", "plz", "coz", "cuz", "bc", "btw",
    "brb", "idk", "tbh", "omg", "nhi", "h", "msg", "tmrw", "rn",
}

_ELONGATION_RE = re.compile(r"([a-zA-Z])\1{2,}")
_INFORMAL_PUNCT_RE = re.compile(r"([!?])\1+|\.{3,}")
_EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")


def check_style_response_quality(text: str, *, min_words: int = 4) -> tuple[bool, str | None]:
    """Ensure open-response text has enough real tokens without requiring rigid phrasing."""
    tokens = re.findall(r"[A-Za-z0-9']+", text or "")
    if len(tokens) < min_words:
        return False, f"Write at least {min_words} words in your natural style."
    unique_ratio = len({t.lower() for t in tokens}) / max(len(tokens), 1)
    if unique_ratio < 0.35 and len(tokens) >= 6:
        return False, "Response appears repetitive; write a natural short reply."
    return True, None


def extract_stylometry_features(text: str) -> dict[str, Any]:
    """Extract aggregated English/Hinglish & expressive ratios; discards raw text."""
    raw = text or ""
    tokens = [t.lower() for t in re.findall(r"[A-Za-z0-9']+", raw)]
    n_tok = max(len(tokens), 1)

    eng_prefs: dict[str, float] = {}
    for pair_name, (set_a, set_b) in ENGLISH_VARIANT_PAIRS.items():
        ca = sum(1 for t in tokens if t in set_a)
        cb = sum(1 for t in tokens if t in set_b)
        if ca + cb > 0:
            eng_prefs[pair_name] = round(ca / (ca + cb), 4)

    hinglish_prefs: dict[str, float] = {}
    hinglish_hits = 0
    for pair_name, (set_a, set_b) in HINGLISH_VARIANT_PAIRS.items():
        ca = sum(1 for t in tokens if t in set_a)
        cb = sum(1 for t in tokens if t in set_b)
        hinglish_hits += ca + cb
        if ca + cb > 0:
            hinglish_prefs[pair_name] = round(ca / (ca + cb), 4)

    elongations = sum(1 for t in tokens if _ELONGATION_RE.search(t))
    abbrevs = sum(1 for t in tokens if t in ABBREVIATION_TOKENS)
    informal_punct = len(_INFORMAL_PUNCT_RE.findall(raw))
    emojis = len(_EMOJI_RE.findall(raw))

    return {
        "token_count": len(tokens),
        "english_prefs": eng_prefs,
        "hinglish_prefs": hinglish_prefs,
        "metrics": {
            "elongation_ratio": round(elongations / n_tok, 4),
            "abbreviation_ratio": round(abbrevs / n_tok, 4),
            "informal_punct_rate": round(informal_punct / n_tok, 4),
            "emoji_rate": round(emojis / n_tok, 4),
            "hinglish_mix_ratio": round(hinglish_hits / n_tok, 4),
        },
    }


def merge_stylometry_profiles(samples: list[dict[str, Any]]) -> dict[str, Any]:
    """Aggregate multiple consented stylometry samples into one encrypted-ready profile."""
    if not samples:
        return {}
    merged_eng: dict[str, list[float]] = {}
    merged_hin: dict[str, list[float]] = {}
    metric_lists: dict[str, list[float]] = {}

    for s in samples:
        for k, v in (s.get("english_prefs") or {}).items():
            merged_eng.setdefault(k, []).append(float(v))
        for k, v in (s.get("hinglish_prefs") or {}).items():
            merged_hin.setdefault(k, []).append(float(v))
        for k, v in (s.get("metrics") or {}).items():
            metric_lists.setdefault(k, []).append(float(v))

    return {
        "english_prefs": {k: round(sum(vs) / len(vs), 4) for k, vs in merged_eng.items()},
        "hinglish_prefs": {k: round(sum(vs) / len(vs), 4) for k, vs in merged_hin.items()},
        "metrics": {k: round(sum(vs) / len(vs), 4) for k, vs in metric_lists.items()},
        "sample_count": len(samples),
    }


def compare_stylometry(enrolled: dict[str, Any], probe: dict[str, Any]) -> dict[str, Any]:
    """Compare probe stylometric habits against enrolled profile; returns similarity [0, 1]."""
    if not enrolled or not probe or probe.get("token_count", 0) < 3:
        return {"available": False, "similarity": None, "reason": "Insufficient text tokens."}

    diffs: list[float] = []
    for k, base_val in (enrolled.get("metrics") or {}).items():
        if k in (probe.get("metrics") or {}):
            diffs.append(abs(float(base_val) - float(probe["metrics"][k])))

    for section in ("english_prefs", "hinglish_prefs"):
        base_sec = enrolled.get(section) or {}
        probe_sec = probe.get(section) or {}
        for k, bv in base_sec.items():
            if k in probe_sec:
                diffs.append(abs(float(bv) - float(probe_sec[k])))

    if not diffs:
        return {"available": False, "similarity": None, "reason": "No overlapping stylometric features."}

    mean_diff = sum(diffs) / len(diffs)
    similarity = round(max(0.0, min(1.0, 1.0 - mean_diff * 1.4)), 4)
    return {
        "available": True,
        "similarity": similarity,
        "matched_dimensions": len(diffs),
    }
