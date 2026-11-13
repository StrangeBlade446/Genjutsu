from __future__ import annotations

import time
from dataclasses import dataclass


@dataclass
class AlertRecord:
    ts: float
    kind: str
    severity: str
    title: str
    message: str
    evidence: list
    category: str | None = None


class AlertGate:
    def __init__(self, cooldown_seconds: int = 20) -> None:
        self.cooldown_seconds = cooldown_seconds
        self._last: dict[str, float] = {}
        self.history: list[AlertRecord] = []

    def allow(self, key: str, now: float | None = None) -> bool:
        t = now if now is not None else time.time()
        prev = self._last.get(key)
        if prev is not None and (t - prev) < self.cooldown_seconds:
            return False
        self._last[key] = t
        return True

    def emit(self, record: AlertRecord, key: str | None = None) -> AlertRecord | None:
        gate_key = key or f"{record.kind}:{record.severity}:{record.category}"
        if not self.allow(gate_key, record.ts):
            return None
        self.history.append(record)
        return record
