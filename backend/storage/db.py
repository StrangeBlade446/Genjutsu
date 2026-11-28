from __future__ import annotations

import json
import sqlite3
import threading
import time
from pathlib import Path


class EventStore:
    """Minimal metadata only. Never stores raw audio/video."""

    def __init__(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self.path = path
        self._lock = threading.Lock()
        self._init()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.path)
        conn.row_factory = sqlite3.Row
        return conn

    def _ensure_schema(self, conn: sqlite3.Connection) -> None:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ts REAL NOT NULL,
                kind TEXT NOT NULL,
                severity TEXT,
                category TEXT,
                title TEXT,
                message TEXT,
                extra TEXT
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS kv (
                key TEXT PRIMARY KEY,
                value TEXT
            )
            """
        )

    def _init(self) -> None:
        with self._lock:
            conn = self._connect()
            try:
                self._ensure_schema(conn)
                conn.commit()
            finally:
                conn.close()

    def add_event(
        self,
        *,
        kind: str,
        severity: str,
        title: str,
        message: str,
        category: str | None = None,
        extra: dict | None = None,
    ) -> int:
        payload = json.dumps(extra or {}, ensure_ascii=True)
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "INSERT INTO events (ts, kind, severity, category, title, message, extra) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                (time.time(), kind, severity, category, title, message, payload),
            )
            conn.commit()
            return int(cur.lastrowid)

    def recent(self, limit: int = 100) -> list[dict]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT id, ts, kind, severity, category, title, message, extra "
                "FROM events ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
        out = []
        for row in rows:
            item = dict(row)
            try:
                item["extra"] = json.loads(item.get("extra") or "{}")
            except json.JSONDecodeError:
                item["extra"] = {}
            out.append(item)
        return out

    def clear_events(self) -> None:
        with self._lock:
            conn = self._connect()
            try:
                self._ensure_schema(conn)
                conn.execute("DELETE FROM events")
                conn.commit()
            finally:
                conn.close()

    def set_kv(self, key: str, value: str) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT INTO kv(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                (key, value),
            )
            conn.commit()

    def get_kv(self, key: str, default: str | None = None) -> str | None:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT value FROM kv WHERE key=?", (key,)).fetchone()
        return str(row["value"]) if row else default
