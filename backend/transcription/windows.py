from __future__ import annotations

import hashlib
from dataclasses import dataclass


@dataclass
class TranscriptWindow:
    ts: float
    text: str
    digest: str


class TranscriptWindowBuffer:
    def __init__(self, max_items: int = 12) -> None:
        self.max_items = max_items
        self.items: list[TranscriptWindow] = []
        self._seen: set[str] = set()

    def maybe_add(self, text: str, ts: float) -> TranscriptWindow | None:
        cleaned = " ".join((text or "").split())
        if not cleaned:
            return None
        digest = hashlib.sha256(cleaned.lower().encode("utf-8")).hexdigest()[:16]
        if digest in self._seen:
            return None
        item = TranscriptWindow(ts=ts, text=cleaned, digest=digest)
        self.items.append(item)
        self._seen.add(digest)
        if len(self.items) > self.max_items:
            old = self.items.pop(0)
            self._seen.discard(old.digest)
        return item
