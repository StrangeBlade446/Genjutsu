from __future__ import annotations

import shutil
import threading
import time
from pathlib import Path


class RetentionManager:
    """Backend-enforced maximum age for temporary captured/extracted media."""

    def __init__(self, root: Path, max_age_seconds: int = 900) -> None:
        if max_age_seconds > 900:
            max_age_seconds = 900
        self.root = root
        self.max_age_seconds = max_age_seconds
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def ensure_root(self) -> Path:
        self.root.mkdir(parents=True, exist_ok=True)
        return self.root

    def job_dir(self, job_id: str) -> Path:
        path = self.ensure_root() / "jobs" / job_id
        path.mkdir(parents=True, exist_ok=True)
        return path

    def expire_once(self, now: float | None = None) -> list[str]:
        """Delete files and empty dirs older than the retention window."""
        deleted: list[str] = []
        root = self.ensure_root()
        cutoff = (now or time.time()) - self.max_age_seconds
        for path in sorted(root.rglob("*"), reverse=True):
            try:
                if path.is_file():
                    if path.stat().st_mtime < cutoff:
                        path.unlink(missing_ok=True)
                        deleted.append(str(path))
                elif path.is_dir():
                    try:
                        next(path.iterdir())
                    except StopIteration:
                        path.rmdir()
            except OSError:
                continue
        return deleted

    def clear_all(self) -> None:
        if self.root.exists():
            shutil.rmtree(self.root, ignore_errors=True)
        self.ensure_root()

    def start_janitor(self, interval_seconds: float = 30.0) -> None:
        if self._thread and self._thread.is_alive():
            return

        def loop() -> None:
            while not self._stop.wait(interval_seconds):
                self.expire_once()

        self._stop.clear()
        self._thread = threading.Thread(target=loop, name="trustwire-retention", daemon=True)
        self._thread.start()

    def stop_janitor(self) -> None:
        self._stop.set()
        if self._thread:
            self._thread.join(timeout=2.0)
            self._thread = None
