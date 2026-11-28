"""Thread-safe internal Core event bus with isolated subscriber dispatch."""

from __future__ import annotations

import threading
import time
import uuid
from collections import deque
from collections.abc import Callable
from dataclasses import asdict, dataclass, field
from typing import Any


@dataclass(frozen=True)
class CoreEvent:
    topic: str
    module: str
    payload: dict[str, Any] = field(default_factory=dict)
    severity: str = "info"
    source_id: str | None = None
    source_scope: str | None = None
    timestamp: float = field(default_factory=time.time)
    id: str = field(default_factory=lambda: uuid.uuid4().hex[:12])

    def as_dict(self) -> dict[str, Any]:
        return asdict(self)


class EventBus:
    """In-process pub/sub bus connecting isolated Genjutsu modules."""

    def __init__(self, history_limit: int = 200) -> None:
        self._lock = threading.RLock()
        self._subscribers: dict[str, tuple[str, Callable[[CoreEvent], None]]] = {}
        self._history: deque[CoreEvent] = deque(maxlen=max(20, history_limit))
        self.subscriber_errors: int = 0

    def subscribe(
        self, topic_prefix: str, callback: Callable[[CoreEvent], None]
    ) -> str:
        sub_id = uuid.uuid4().hex[:10]
        with self._lock:
            self._subscribers[sub_id] = (topic_prefix, callback)
        return sub_id

    def unsubscribe(self, sub_id: str) -> bool:
        with self._lock:
            return self._subscribers.pop(sub_id, None) is not None

    def publish(self, event: CoreEvent) -> CoreEvent:
        with self._lock:
            self._history.append(event)
            targets = [
                cb
                for prefix, cb in self._subscribers.values()
                if prefix == "*" or event.topic.startswith(prefix)
            ]
        for cb in targets:
            try:
                cb(event)
            except Exception:  # noqa: BLE001
                with self._lock:
                    self.subscriber_errors += 1
        return event

    def recent(
        self, *, topic_prefix: str | None = None, limit: int = 50
    ) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._history)
        if topic_prefix:
            items = [ev for ev in items if ev.topic.startswith(topic_prefix)]
        return [ev.as_dict() for ev in items[-max(1, limit) :]]

    def clear(self) -> None:
        with self._lock:
            self._history.clear()
