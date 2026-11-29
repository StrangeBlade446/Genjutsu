"""GENJUTSU MIRAGE — Isolated Phishing Link Investigation package."""

from backend.mirage.inspector import (
    analyze_mirage_url,
    check_live_isolation_availability,
    inspect_html_document,
    investigate_live_isolated,
)
from backend.mirage.simulator import list_scenarios, run_simulation
from backend.mirage.url_analyzer import (
    analyze_static_url,
    extract_urls_from_text,
    validate_public_network_target,
)

__all__ = [
    "analyze_mirage_url",
    "analyze_static_url",
    "check_live_isolation_availability",
    "extract_urls_from_text",
    "inspect_html_document",
    "investigate_live_isolated",
    "list_scenarios",
    "run_simulation",
    "validate_public_network_target",
]
