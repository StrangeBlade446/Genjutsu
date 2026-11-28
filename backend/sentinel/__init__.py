"""Genjutsu Sentinel (Module E): real Windows Security logon & endpoint telemetry."""

from backend.sentinel.endpoint import (
    inspect_network_connections,
    inspect_persistence_items,
    inspect_processes,
    sentinel_endpoint_summary,
)
from backend.sentinel.logons import (
    LOGON_TYPES,
    parse_security_events_xml,
    query_security_logons,
)

__all__ = [
    "LOGON_TYPES",
    "inspect_network_connections",
    "inspect_persistence_items",
    "inspect_processes",
    "parse_security_events_xml",
    "query_security_logons",
    "sentinel_endpoint_summary",
]
