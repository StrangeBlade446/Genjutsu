"""Genjutsu Vault (Module G): SQLite + DPAPI-encrypted local storage."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
import uuid
from pathlib import Path
from typing import Any

from backend.vault.crypto import VaultCrypto

_VALID_SCOPES = {"protected_communication", "analysis_only", "ignored"}


class VaultStore:
    """Encrypted local Vault storage bound to the active Windows user profile."""

    def __init__(
        self,
        vault_dir: Path,
        *,
        master_key: bytes | None = None,
    ) -> None:
        self.vault_dir = Path(vault_dir)
        self.vault_dir.mkdir(parents=True, exist_ok=True)
        self.db_path = self.vault_dir / "genjutsu_vault.sqlite"
        self.crypto = VaultCrypto(self.vault_dir, master_key=master_key)
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        with self._lock:
            self._conn.execute("PRAGMA journal_mode=WAL;")
            self._conn.execute("PRAGMA foreign_keys=ON;")
            self._init_schema()

    def _init_schema(self) -> None:
        self._conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS profiles (
                user_sid TEXT PRIMARY KEY,
                account_name TEXT NOT NULL,
                host_name TEXT NOT NULL,
                created_at REAL NOT NULL,
                updated_at REAL NOT NULL,
                monitoring_enabled INTEGER NOT NULL DEFAULT 0,
                metadata_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS source_policies (
                source_id TEXT PRIMARY KEY,
                source_type TEXT NOT NULL,
                label TEXT NOT NULL,
                process_name TEXT,
                window_title TEXT,
                scope TEXT NOT NULL,
                video_capture_allowed INTEGER NOT NULL DEFAULT 1,
                audio_capture_allowed INTEGER NOT NULL DEFAULT 1,
                mic_capture_allowed INTEGER NOT NULL DEFAULT 0,
                updated_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS cadence_enrollments (
                user_sid TEXT PRIMARY KEY,
                consented INTEGER NOT NULL DEFAULT 0,
                consent_timestamp REAL,
                sample_count INTEGER NOT NULL DEFAULT 0,
                keyboard_events_count INTEGER NOT NULL DEFAULT 0,
                mouse_events_count INTEGER NOT NULL DEFAULT 0,
                encrypted_profile TEXT NOT NULL,
                updated_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS analysis_records (
                id TEXT PRIMARY KEY,
                module TEXT NOT NULL,
                source_id TEXT,
                source_scope TEXT,
                summary_json TEXT NOT NULL,
                media_sha256 TEXT,
                flagged_saved INTEGER NOT NULL DEFAULT 0,
                encrypted_evidence TEXT,
                created_at REAL NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_analysis_module_created
                ON analysis_records(module, created_at DESC);

            CREATE TABLE IF NOT EXISTS shield_incidents (
                id TEXT PRIMARY KEY,
                severity TEXT NOT NULL,
                title TEXT NOT NULL,
                status TEXT NOT NULL,
                source_id TEXT,
                domains_json TEXT NOT NULL,
                evidence_json TEXT NOT NULL,
                explanation TEXT NOT NULL,
                recommended_actions_json TEXT NOT NULL,
                user_feedback TEXT,
                created_at REAL NOT NULL,
                updated_at REAL NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_incidents_updated
                ON shield_incidents(updated_at DESC);

            CREATE TABLE IF NOT EXISTS preferences (
                key TEXT PRIMARY KEY,
                value_json TEXT NOT NULL,
                updated_at REAL NOT NULL
            );
            """
        )
        cols = {
            r["name"]
            for r in self._conn.execute("PRAGMA table_info(source_policies)").fetchall()
        }
        if "video_capture_allowed" not in cols:
            self._conn.execute(
                "ALTER TABLE source_policies ADD COLUMN video_capture_allowed INTEGER NOT NULL DEFAULT 1"
            )
        if "audio_capture_allowed" not in cols:
            self._conn.execute(
                "ALTER TABLE source_policies ADD COLUMN audio_capture_allowed INTEGER NOT NULL DEFAULT 1"
            )
        self._conn.commit()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    # ------------------------------------------------------------------
    # Profile & Consent State (Monitoring OFF by default)
    # ------------------------------------------------------------------

    def upsert_profile(
        self,
        user_sid: str,
        account_name: str,
        host_name: str,
        *,
        monitoring_enabled: bool | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        now = time.time()
        with self._lock:
            existing = self.get_profile(user_sid)
            created_at = existing["created_at"] if existing else now
            mon_flag = (
                int(monitoring_enabled)
                if monitoring_enabled is not None
                else (1 if existing and existing["monitoring_enabled"] else 0)
            )
            meta = dict(existing.get("metadata", {}) if existing else {})
            if metadata:
                meta.update(metadata)
            self._conn.execute(
                """
                INSERT INTO profiles (
                    user_sid, account_name, host_name, created_at, updated_at,
                    monitoring_enabled, metadata_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_sid) DO UPDATE SET
                    account_name=excluded.account_name,
                    host_name=excluded.host_name,
                    updated_at=excluded.updated_at,
                    monitoring_enabled=excluded.monitoring_enabled,
                    metadata_json=excluded.metadata_json
                """,
                (user_sid, account_name, host_name, created_at, now, mon_flag, json.dumps(meta)),
            )
            self._conn.commit()
        return self.get_profile(user_sid) or {}

    def get_profile(self, user_sid: str) -> dict[str, Any] | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM profiles WHERE user_sid = ?",
                (user_sid,),
            ).fetchone()
        if row is None:
            return None
        return {
            "user_sid": row["user_sid"],
            "account_name": row["account_name"],
            "host_name": row["host_name"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "monitoring_enabled": bool(row["monitoring_enabled"]),
            "metadata": json.loads(row["metadata_json"]),
        }

    def set_monitoring_enabled(self, user_sid: str, enabled: bool) -> bool:
        now = time.time()
        with self._lock:
            cur = self._conn.execute(
                "UPDATE profiles SET monitoring_enabled = ?, updated_at = ? WHERE user_sid = ?",
                (int(enabled), now, user_sid),
            )
            self._conn.commit()
            return cur.rowcount > 0

    # ------------------------------------------------------------------
    # Source-Scoped Policies
    # ------------------------------------------------------------------

    def upsert_source_policy(
        self,
        *,
        source_id: str,
        source_type: str,
        label: str,
        scope: str,
        process_name: str | None = None,
        window_title: str | None = None,
        video_capture_allowed: bool = True,
        audio_capture_allowed: bool = True,
        mic_capture_allowed: bool = False,
    ) -> dict[str, Any]:
        if scope not in _VALID_SCOPES:
            raise ValueError(f"Invalid source scope '{scope}'; expected one of {_VALID_SCOPES}.")
        now = time.time()
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO source_policies (
                    source_id, source_type, label, process_name, window_title,
                    scope, video_capture_allowed, audio_capture_allowed, mic_capture_allowed, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(source_id) DO UPDATE SET
                    source_type=excluded.source_type,
                    label=excluded.label,
                    process_name=excluded.process_name,
                    window_title=excluded.window_title,
                    scope=excluded.scope,
                    video_capture_allowed=excluded.video_capture_allowed,
                    audio_capture_allowed=excluded.audio_capture_allowed,
                    mic_capture_allowed=excluded.mic_capture_allowed,
                    updated_at=excluded.updated_at
                """,
                (
                    source_id,
                    source_type,
                    label,
                    process_name,
                    window_title,
                    scope,
                    int(bool(video_capture_allowed)),
                    int(bool(audio_capture_allowed)),
                    int(bool(mic_capture_allowed)),
                    now,
                ),
            )
            self._conn.commit()
        return self.get_source_policy(source_id) or {}

    def get_source_policy(self, source_id: str) -> dict[str, Any] | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM source_policies WHERE source_id = ?",
                (source_id,),
            ).fetchone()
        return self._row_to_policy(row) if row else None

    def list_source_policies(self) -> list[dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM source_policies ORDER BY updated_at DESC"
            ).fetchall()
        return [self._row_to_policy(r) for r in rows]

    def delete_source_policy(self, source_id: str) -> bool:
        with self._lock:
            cur = self._conn.execute(
                "DELETE FROM source_policies WHERE source_id = ?",
                (source_id,),
            )
            self._conn.commit()
            return cur.rowcount > 0

    @staticmethod
    def _row_to_policy(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "source_id": row["source_id"],
            "source_type": row["source_type"],
            "label": row["label"],
            "process_name": row["process_name"],
            "window_title": row["window_title"],
            "scope": row["scope"],
            "video_capture_allowed": bool(row["video_capture_allowed"]),
            "audio_capture_allowed": bool(row["audio_capture_allowed"]),
            "mic_capture_allowed": bool(row["mic_capture_allowed"]),
            "updated_at": row["updated_at"],
        }

    # ------------------------------------------------------------------
    # Encrypted Cadence Behavioral Enrollments
    # ------------------------------------------------------------------

    def save_cadence_enrollment(
        self,
        *,
        user_sid: str,
        consented: bool,
        sample_count: int,
        keyboard_events_count: int,
        mouse_events_count: int,
        profile_payload: dict[str, Any],
        consent_timestamp: float | None = None,
    ) -> dict[str, Any]:
        if not consented:
            raise ValueError("Cadence behavioral enrollment requires explicit user consent.")
        now = time.time()
        c_ts = consent_timestamp if consent_timestamp is not None else now
        token = self.crypto.encrypt_json(profile_payload, aad=f"cadence:{user_sid}")
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO cadence_enrollments (
                    user_sid, consented, consent_timestamp, sample_count,
                    keyboard_events_count, mouse_events_count, encrypted_profile, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_sid) DO UPDATE SET
                    consented=excluded.consented,
                    consent_timestamp=COALESCE(cadence_enrollments.consent_timestamp, excluded.consent_timestamp),
                    sample_count=excluded.sample_count,
                    keyboard_events_count=excluded.keyboard_events_count,
                    mouse_events_count=excluded.mouse_events_count,
                    encrypted_profile=excluded.encrypted_profile,
                    updated_at=excluded.updated_at
                """,
                (
                    user_sid,
                    1,
                    c_ts,
                    sample_count,
                    keyboard_events_count,
                    mouse_events_count,
                    token,
                    now,
                ),
            )
            self._conn.commit()
        return self.load_cadence_enrollment(user_sid) or {}

    def load_cadence_enrollment(self, user_sid: str) -> dict[str, Any] | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM cadence_enrollments WHERE user_sid = ?",
                (user_sid,),
            ).fetchone()
        if row is None:
            return None
        profile_payload = self.crypto.decrypt_json(
            row["encrypted_profile"], aad=f"cadence:{user_sid}"
        )
        return {
            "user_sid": row["user_sid"],
            "consented": bool(row["consented"]),
            "consent_timestamp": row["consent_timestamp"],
            "sample_count": row["sample_count"],
            "keyboard_events_count": row["keyboard_events_count"],
            "mouse_events_count": row["mouse_events_count"],
            "profile": profile_payload,
            "updated_at": row["updated_at"],
        }

    def delete_cadence_enrollment(self, user_sid: str) -> bool:
        with self._lock:
            cur = self._conn.execute(
                "DELETE FROM cadence_enrollments WHERE user_sid = ?",
                (user_sid,),
            )
            self._conn.commit()
            return cur.rowcount > 0

    # ------------------------------------------------------------------
    # Analysis Metadata & User-Approved Flagged Evidence
    # ------------------------------------------------------------------

    def save_analysis_record(
        self,
        *,
        module: str,
        summary: dict[str, Any],
        source_id: str | None = None,
        source_scope: str | None = None,
        media_sha256: str | None = None,
        record_id: str | None = None,
    ) -> dict[str, Any]:
        rec_id = record_id or uuid.uuid4().hex[:16]
        now = time.time()
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO analysis_records (
                    id, module, source_id, source_scope, summary_json,
                    media_sha256, flagged_saved, encrypted_evidence, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?)
                """,
                (
                    rec_id,
                    module,
                    source_id,
                    source_scope,
                    json.dumps(summary),
                    media_sha256,
                    now,
                ),
            )
            self._conn.commit()
        return self.get_analysis_record(rec_id) or {}

    def get_analysis_record(self, record_id: str) -> dict[str, Any] | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM analysis_records WHERE id = ?",
                (record_id,),
            ).fetchone()
        return self._row_to_record(row) if row else None

    def list_analysis_records(
        self, *, module: str | None = None, limit: int = 100
    ) -> list[dict[str, Any]]:
        with self._lock:
            if module:
                rows = self._conn.execute(
                    """
                    SELECT * FROM analysis_records
                    WHERE module = ?
                    ORDER BY created_at DESC LIMIT ?
                    """,
                    (module, limit),
                ).fetchall()
            else:
                rows = self._conn.execute(
                    "SELECT * FROM analysis_records ORDER BY created_at DESC LIMIT ?",
                    (limit,),
                ).fetchall()
        return [self._row_to_record(r) for r in rows]

    def approve_flagged_evidence(
        self, record_id: str, evidence_payload: dict[str, Any]
    ) -> bool:
        token = self.crypto.encrypt_json(evidence_payload, aad=f"evidence:{record_id}")
        with self._lock:
            cur = self._conn.execute(
                """
                UPDATE analysis_records
                SET flagged_saved = 1, encrypted_evidence = ?
                WHERE id = ?
                """,
                (token, record_id),
            )
            self._conn.commit()
            return cur.rowcount > 0

    def get_flagged_evidence(self, record_id: str) -> dict[str, Any] | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT flagged_saved, encrypted_evidence FROM analysis_records WHERE id = ?",
                (record_id,),
            ).fetchone()
        if row is None or not row["flagged_saved"] or not row["encrypted_evidence"]:
            return None
        return self.crypto.decrypt_json(
            row["encrypted_evidence"], aad=f"evidence:{record_id}"
        )

    def revoke_flagged_evidence(self, record_id: str) -> bool:
        with self._lock:
            cur = self._conn.execute(
                """
                UPDATE analysis_records
                SET flagged_saved = 0, encrypted_evidence = NULL
                WHERE id = ?
                """,
                (record_id,),
            )
            self._conn.commit()
            return cur.rowcount > 0

    def delete_analysis_record(self, record_id: str) -> bool:
        with self._lock:
            cur = self._conn.execute(
                "DELETE FROM analysis_records WHERE id = ?",
                (record_id,),
            )
            self._conn.commit()
            return cur.rowcount > 0

    @staticmethod
    def _row_to_record(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "module": row["module"],
            "source_id": row["source_id"],
            "source_scope": row["source_scope"],
            "summary": json.loads(row["summary_json"]),
            "media_sha256": row["media_sha256"],
            "flagged_saved": bool(row["flagged_saved"]),
            "created_at": row["created_at"],
        }

    # ------------------------------------------------------------------
    # Correlated Shield Incidents
    # ------------------------------------------------------------------

    def upsert_incident(
        self,
        *,
        severity: str,
        title: str,
        domains: dict[str, Any],
        evidence: list[dict[str, Any]],
        explanation: str,
        recommended_actions: list[str],
        source_id: str | None = None,
        status: str = "open",
        incident_id: str | None = None,
    ) -> dict[str, Any]:
        inc_id = incident_id or uuid.uuid4().hex[:16]
        now = time.time()
        with self._lock:
            existing = self.get_incident(inc_id)
            created_at = existing["created_at"] if existing else now
            self._conn.execute(
                """
                INSERT INTO shield_incidents (
                    id, severity, title, status, source_id, domains_json,
                    evidence_json, explanation, recommended_actions_json,
                    user_feedback, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    severity=excluded.severity,
                    title=excluded.title,
                    domains_json=excluded.domains_json,
                    evidence_json=excluded.evidence_json,
                    explanation=excluded.explanation,
                    recommended_actions_json=excluded.recommended_actions_json,
                    updated_at=excluded.updated_at
                """,
                (
                    inc_id,
                    severity,
                    title,
                    status,
                    source_id,
                    json.dumps(domains),
                    json.dumps(evidence),
                    explanation,
                    json.dumps(recommended_actions),
                    created_at,
                    now,
                ),
            )
            self._conn.commit()
        return self.get_incident(inc_id) or {}

    def get_incident(self, incident_id: str) -> dict[str, Any] | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM shield_incidents WHERE id = ?",
                (incident_id,),
            ).fetchone()
        return self._row_to_incident(row) if row else None

    def list_incidents(self, *, limit: int = 100) -> list[dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM shield_incidents ORDER BY updated_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [self._row_to_incident(r) for r in rows]

    def update_incident_status(
        self,
        incident_id: str,
        status: str,
        *,
        feedback: str | None = None,
    ) -> bool:
        now = time.time()
        with self._lock:
            cur = self._conn.execute(
                """
                UPDATE shield_incidents
                SET status = ?, user_feedback = COALESCE(?, user_feedback), updated_at = ?
                WHERE id = ?
                """,
                (status, feedback, now, incident_id),
            )
            self._conn.commit()
            return cur.rowcount > 0

    @staticmethod
    def _row_to_incident(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "severity": row["severity"],
            "title": row["title"],
            "status": row["status"],
            "source_id": row["source_id"],
            "domains": json.loads(row["domains_json"]),
            "evidence": json.loads(row["evidence_json"]),
            "explanation": row["explanation"],
            "recommended_actions": json.loads(row["recommended_actions_json"]),
            "user_feedback": row["user_feedback"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    # ------------------------------------------------------------------
    # Preferences, Status, Export & Hard Deletion
    # ------------------------------------------------------------------

    def set_preference(self, key: str, value: Any) -> None:
        now = time.time()
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO preferences (key, value_json, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET
                    value_json=excluded.value_json,
                    updated_at=excluded.updated_at
                """,
                (key, json.dumps(value), now),
            )
            self._conn.commit()

    def get_preference(self, key: str, default: Any = None) -> Any:
        with self._lock:
            row = self._conn.execute(
                "SELECT value_json FROM preferences WHERE key = ?",
                (key,),
            ).fetchone()
        if row is None:
            return default
        return json.loads(row["value_json"])

    def all_preferences(self) -> dict[str, Any]:
        with self._lock:
            rows = self._conn.execute("SELECT key, value_json FROM preferences").fetchall()
        return {r["key"]: json.loads(r["value_json"]) for r in rows}

    def status(self) -> dict[str, Any]:
        with self._lock:
            counts = {}
            for table in (
                "profiles",
                "source_policies",
                "cadence_enrollments",
                "analysis_records",
                "shield_incidents",
            ):
                counts[table] = int(
                    self._conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
                )
            counts["saved_evidence"] = int(
                self._conn.execute(
                    "SELECT COUNT(*) FROM analysis_records WHERE flagged_saved = 1"
                ).fetchone()[0]
            )
        db_size = self.db_path.stat().st_size if self.db_path.exists() else 0
        return {
            "vault_dir": str(self.vault_dir),
            "db_path": str(self.db_path),
            "db_size_bytes": db_size,
            "crypto": self.crypto.metadata(),
            "counts": counts,
        }

    def export_report(
        self, *, fmt: str = "json", include_evidence: bool = False
    ) -> str:
        records = self.list_analysis_records(limit=250)
        if include_evidence:
            for rec in records:
                if rec["flagged_saved"]:
                    rec["evidence"] = self.get_flagged_evidence(rec["id"])
        payload = {
            "generated_at": time.time(),
            "vault_status": self.status(),
            "source_policies": self.list_source_policies(),
            "incidents": self.list_incidents(limit=250),
            "analysis_records": records,
            "preferences": self.all_preferences(),
        }
        if fmt == "json":
            return json.dumps(payload, indent=2)
        if fmt == "markdown":
            lines = [
                "# Genjutsu Local Trust Vault Report",
                f"- Crypto Mode: `{payload['vault_status']['crypto']['protection_mode']}`",
                f"- Total Analysis Records: {len(records)}",
                f"- Total Correlated Incidents: {len(payload['incidents'])}",
                f"- Configured Source Policies: {len(payload['source_policies'])}",
                "",
                "## Shield Incidents",
            ]
            if not payload["incidents"]:
                lines.append("No recorded Shield incidents.")
            for inc in payload["incidents"]:
                lines.append(
                    f"- **[{inc['severity'].upper()}]** {inc['title']} (`{inc['status']}`) — {inc['explanation']}"
                )
            lines.extend(["", "## Recent Analysis Records"])
            if not records:
                lines.append("No analysis records stored.")
            for rec in records[:30]:
                lines.append(
                    f"- `{rec['module']}` ({rec['id']}): {json.dumps(rec['summary'])}"
                )
            return "\n".join(lines)
        raise ValueError(f"Unsupported export format '{fmt}'.")

    def purge_all(
        self,
        *,
        include_enrollments: bool = True,
        include_policies: bool = False,
    ) -> dict[str, int]:
        deleted: dict[str, int] = {}
        with self._lock:
            deleted["analysis_records"] = self._conn.execute(
                "DELETE FROM analysis_records"
            ).rowcount
            deleted["shield_incidents"] = self._conn.execute(
                "DELETE FROM shield_incidents"
            ).rowcount
            if include_enrollments:
                deleted["cadence_enrollments"] = self._conn.execute(
                    "DELETE FROM cadence_enrollments"
                ).rowcount
            if include_policies:
                deleted["source_policies"] = self._conn.execute(
                    "DELETE FROM source_policies"
                ).rowcount
            self._conn.commit()
            self._conn.execute("VACUUM")
            self._conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        return deleted
