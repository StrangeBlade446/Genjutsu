"""CADENCE LOCK: Passwordless biometric authentication, recovery, encrypted folders & app launcher."""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import shutil
import subprocess
import time
import uuid
from pathlib import Path
from typing import Any

from backend.cadence.challenges import ChallengeManager, verify_challenge_accuracy
from backend.cadence.model import CadenceEngine
from backend.cadence.stylometry import check_style_response_quality
from backend.core.event_bus import CoreEvent, EventBus
from backend.vault.store import VaultStore

_POLICY_THRESHOLDS = {
    1: {"min_score": 0.66, "min_keys": 12, "label": "Level 1 — Convenience Unlock"},
    2: {"min_score": 0.72, "min_keys": 20, "label": "Level 2 — Enhanced Verification"},
    3: {"min_score": 0.76, "min_keys": 30, "label": "Level 3 — High-Sensitivity Protection"},
}


def _hash_recovery_code(code: str, salt_hex: str) -> str:
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        code.strip().encode("utf-8"),
        bytes.fromhex(salt_hex),
        120_000,
    )
    return dk.hex()


class CadenceLockService:
    """Backend-enforced Cadence Lock authentication, rate limiting, sessions & recovery."""

    def __init__(
        self,
        *,
        vault: VaultStore,
        engine: CadenceEngine,
        bus: EventBus,
        session_ttl_seconds: float = 1800.0,
    ) -> None:
        self.vault = vault
        self.engine = engine
        self.bus = bus
        self.session_ttl_seconds = session_ttl_seconds
        self.challenges = ChallengeManager(ttl_seconds=180.0)
        self._sessions: dict[str, dict[str, Any]] = {}
        self._failed_attempts: dict[str, int] = {}
        self._cooldown_until: dict[str, float] = {}
        self._seen_trace_hashes: dict[str, set[str]] = {}
        self._audit_log: list[dict[str, Any]] = []

    def _log_audit(self, user_sid: str, outcome: str, status: str, detail: str = "") -> None:
        self._audit_log.append(
            {
                "ts": round(time.time(), 2),
                "user_sid": user_sid,
                "outcome": outcome,
                "status": status,
                "detail": detail,
            }
        )
        if len(self._audit_log) > 100:
            self._audit_log = self._audit_log[-100:]

    def get_audit_log(self, user_sid: str) -> list[dict[str, Any]]:
        return [e for e in reversed(self._audit_log) if e["user_sid"] == user_sid]

    @staticmethod
    def _trace_fingerprint(key_events: list[dict[str, Any]]) -> str:
        # Quantized timing sequence hash (0.5ms resolution) to detect exact recorded replay across challenges
        seq = "|".join(
            f"{round(float(k.get('dwell_ms') or 0.0) * 2) / 2}:{round(float(k.get('flight_ms') or 0.0) * 2) / 2}"
            for k in key_events[:80]
        )
        return hashlib.sha256(seq.encode("utf-8")).hexdigest()

    def get_lock_state(self, user_sid: str, token: str | None = None) -> dict[str, Any]:
        prof = self.engine.get_profile_status(user_sid)
        recovery_configured = bool(self.vault.get_preference(f"cadence_recovery:{user_sid}"))
        app_lock_enabled = bool(self.vault.get_preference(f"cadence_app_lock:{user_sid}", False))
        session = self.validate_session(token, user_sid=user_sid)
        now = time.time()
        cooldown_remaining = max(0.0, self._cooldown_until.get(user_sid, 0.0) - now)
        return {
            "enrolled": prof["enrolled"],
            "calibration_status": prof["calibration_status"],
            "app_lock_enabled": app_lock_enabled,
            "locked": bool(app_lock_enabled and prof["enrolled"] and not session["authenticated"]),
            "authenticated": session["authenticated"],
            "session_expires_at": session.get("expires_at"),
            "recovery_configured": recovery_configured,
            "stylometry_enabled": prof["stylometry_enabled"],
            "cooldown_remaining_seconds": round(cooldown_remaining, 1),
            "failed_attempts": self._failed_attempts.get(user_sid, 0),
        }

    def set_app_lock_enabled(self, user_sid: str, enabled: bool) -> dict[str, Any]:
        if enabled:
            prof = self.engine.get_profile_status(user_sid)
            if not prof["enrolled"]:
                raise ValueError("Complete Cadence enrollment before enabling application lock.")
            if not self.vault.get_preference(f"cadence_recovery:{user_sid}"):
                raise ValueError("Configure a recovery key before enabling application lock.")
        self.vault.set_preference(f"cadence_app_lock:{user_sid}", bool(enabled))
        return self.get_lock_state(user_sid)

    def setup_recovery(self, user_sid: str) -> dict[str, Any]:
        """Generate a high-entropy one-time recovery key and store only its salted PBKDF2 hash."""
        raw_parts = [secrets.token_hex(2).upper() for _ in range(4)]
        recovery_code = f"GJ-{'-'.join(raw_parts)}"
        salt_hex = secrets.token_hex(16)
        digest_hex = _hash_recovery_code(recovery_code, salt_hex)
        self.vault.set_preference(
            f"cadence_recovery:{user_sid}",
            {
                "salt": salt_hex,
                "hash": digest_hex,
                "created_at": time.time(),
                "windows_hello_preferred": True,
            },
        )
        self.bus.publish(
            CoreEvent(
                topic="cadence.lock.recovery_configured",
                module="cadence",
                payload={"user_sid": user_sid},
            )
        )
        return {
            "recovery_code": recovery_code,
            "recovery_configured": True,
            "note": "Store this recovery key offline. It is shown once and never stored in plaintext.",
        }

    def recover_with_code(self, user_sid: str, recovery_code: str) -> dict[str, Any]:
        stored = self.vault.get_preference(f"cadence_recovery:{user_sid}")
        if not stored:
            raise ValueError("No recovery key configured for this profile.")
        candidate = _hash_recovery_code(recovery_code, stored["salt"])
        if not hmac.compare_digest(candidate, stored["hash"]):
            self._record_failure(user_sid, "invalid_recovery_code")
            raise ValueError("Invalid recovery code.")
        self._failed_attempts[user_sid] = 0
        self._cooldown_until[user_sid] = 0.0
        session = self._issue_session(user_sid, assurance_level=2, method="recovery_key")
        self.bus.publish(
            CoreEvent(
                topic="cadence.lock.recovered",
                module="cadence",
                payload={"user_sid": user_sid},
            )
        )
        return {"authenticated": True, **session}

    def issue_challenge(self, user_sid: str, assurance_level: int = 1) -> dict[str, Any]:
        prof = self.engine.get_profile_status(user_sid)
        level = max(1, min(3, int(assurance_level)))
        ch = self.challenges.issue_challenge(
            assurance_level=level,
            stylometry_enabled=bool(prof.get("stylometry_enabled", False)),
            user_sid=user_sid,
            available_groups=prof.get("available_groups", []),
            model_maturity=prof.get("model_maturity", "provisional"),
        )
        return {
            "challenge_id": ch["challenge_id"],
            "paragraph": ch["paragraph"],
            "style_prompt": ch["style_prompt"],
            "assurance_level": ch["assurance_level"],
            "stylometry_required": ch["stylometry_required"],
            "expires_at": ch["expires_at"],
        }

    def attempt_unlock(
        self,
        *,
        user_sid: str,
        challenge_id: str,
        typed_text: str,
        key_events: list[dict[str, Any]],
        mouse_events: list[dict[str, Any]],
        style_text: str | None = None,
        paste_detected: bool = False,
        assurance_level: int = 1,
        independent_auth_verified: bool = False,
    ) -> dict[str, Any]:
        now = time.time()
        cooldown_until = self._cooldown_until.get(user_sid, 0.0)
        if now < cooldown_until:
            wait_s = round(cooldown_until - now, 1)
            self._log_audit(user_sid, "RECOVERY_REQUIRED", "cooldown_active", f"wait={wait_s}s")
            return {
                "authenticated": False,
                "outcome": "RECOVERY_REQUIRED",
                "status": "cooldown_active",
                "reason": f"Too many failed attempts. Wait {wait_s}s before retrying or use your recovery key.",
            }

        if paste_detected:
            self._record_failure(user_sid, "paste_rejected")
            self._log_audit(user_sid, "FAILED_INTEGRITY", "paste_rejected")
            return {
                "authenticated": False,
                "outcome": "FAILED_INTEGRITY",
                "status": "paste_rejected",
                "reason": "Pasted text cannot be used as a physical typing biometric sample.",
            }

        ch, ch_err = self.challenges.consume_challenge(challenge_id, user_sid=user_sid)
        if ch_err or not ch:
            self._record_failure(user_sid, "invalid_challenge")
            self._log_audit(user_sid, "FAILED_INTEGRITY", "invalid_challenge")
            return {
                "authenticated": False,
                "outcome": "FAILED_INTEGRITY",
                "status": "invalid_challenge",
                "reason": ch_err or "Invalid challenge.",
            }

        acc_ok, _, acc_err = verify_challenge_accuracy(ch["paragraph"], typed_text)
        if not acc_ok:
            self._record_failure(user_sid, "challenge_text_mismatch")
            self._log_audit(user_sid, "FAILED_INTEGRITY", "challenge_incomplete")
            return {
                "authenticated": False,
                "outcome": "FAILED_INTEGRITY",
                "status": "challenge_incomplete",
                "reason": acc_err,
            }

        # Recorded timing replay check across challenges
        if len(key_events) >= 10:
            fp = self._trace_fingerprint(key_events)
            seen = self._seen_trace_hashes.setdefault(user_sid, set())
            if fp in seen:
                self._record_failure(user_sid, "timing_replay_detected")
                self._log_audit(user_sid, "FAILED_INTEGRITY", "timing_replay_detected")
                return {
                    "authenticated": False,
                    "outcome": "FAILED_INTEGRITY",
                    "status": "timing_replay_detected",
                    "reason": "Exact timing sequence replay detected across challenges.",
                }
            seen.add(fp)

        level = max(1, min(3, int(assurance_level or ch["assurance_level"])))
        policy = _POLICY_THRESHOLDS[level]

        if level >= 3 and not independent_auth_verified:
            self._log_audit(user_sid, "INCONCLUSIVE", "additional_factor_required")
            return {
                "authenticated": False,
                "outcome": "INCONCLUSIVE",
                "status": "additional_factor_required",
                "reason": "Level 3 high-sensitivity unlock requires independent authenticator confirmation.",
            }

        if ch.get("stylometry_required") and style_text:
            sq_ok, sq_err = check_style_response_quality(style_text)
            if not sq_ok:
                self._log_audit(user_sid, "INCONCLUSIVE", "insufficient_evidence")
                return {
                    "authenticated": False,
                    "outcome": "INCONCLUSIVE",
                    "status": "insufficient_evidence",
                    "reason": sq_err,
                }

        verify_res = self.engine.verify_session(
            user_sid=user_sid,
            key_events=key_events,
            mouse_events=mouse_events,
            style_text=style_text if ch.get("stylometry_required") else None,
            min_probe_events=policy["min_keys"],
        )

        if verify_res.get("synthetic_input_suspected"):
            self._record_failure(user_sid, "synthetic_input")
            self._log_audit(user_sid, "FAILED_INTEGRITY", "synthetic_input")
            return {
                "authenticated": False,
                "outcome": "FAILED_INTEGRITY",
                "status": "rejected",
                "reason": "Automated or synthetic input timing rejected.",
            }

        score = verify_res.get("consistency_score")
        if not verify_res.get("enrolled") or score is None or verify_res.get("outcome") == "INCONCLUSIVE":
            self._log_audit(user_sid, "INCONCLUSIVE", "insufficient_evidence")
            return {
                "authenticated": False,
                "outcome": "INCONCLUSIVE",
                "status": "insufficient_evidence",
                "reason": "Insufficient or inconclusive behavioral evidence to unlock. Request a new challenge or use recovery.",
            }

        prof_status = self.engine.get_profile_status(user_sid)
        if prof_status.get("model_maturity") == "recalibration_required":
            self._log_audit(user_sid, "RECOVERY_REQUIRED", "recalibration_required")
            return {
                "authenticated": False,
                "outcome": "RECOVERY_REQUIRED",
                "status": "recalibration_required",
                "reason": "Profile drift requires recovery key unlock and recalibration.",
            }

        validated_t = prof_status.get("validated_threshold")
        effective_threshold = (
            max(policy["min_score"], float(validated_t))
            if isinstance(validated_t, (int, float))
            else policy["min_score"]
        )

        if float(score) < effective_threshold or verify_res.get("outcome") == "INCONSISTENT":
            self._record_failure(user_sid, "biometric_mismatch")
            self._log_audit(user_sid, "INCONSISTENT", "verification_failed")
            # Never expose exact numeric score or threshold to unauthenticated callers
            return {
                "authenticated": False,
                "outcome": "INCONSISTENT",
                "status": "verification_failed",
                "reason": "Typing pattern did not meet the required policy assurance. Retry with a fresh challenge or use recovery.",
            }

        self._failed_attempts[user_sid] = 0
        self._cooldown_until[user_sid] = 0.0
        session = self._issue_session(user_sid, assurance_level=level, method="cadence_biometric")
        self._log_audit(user_sid, "CONSISTENT", "unlocked", f"level={level}")
        self.bus.publish(
            CoreEvent(
                topic="cadence.lock.unlocked",
                module="cadence",
                payload={"user_sid": user_sid, "assurance_level": level},
            )
        )
        return {
            "authenticated": True,
            "outcome": "CONSISTENT",
            "status": "unlocked",
            "assurance_level": level,
            **session,
        }

    def validate_session(self, token: str | None, *, user_sid: str | None = None) -> dict[str, Any]:
        if not token or token not in self._sessions:
            return {"authenticated": False}
        sess = self._sessions[token]
        if time.time() > sess["expires_at"]:
            self._sessions.pop(token, None)
            return {"authenticated": False}
        if user_sid and sess["user_sid"] != user_sid:
            return {"authenticated": False}
        return {"authenticated": True, **sess}

    def logout(self, token: str | None) -> bool:
        if token and token in self._sessions:
            self._sessions.pop(token, None)
            return True
        return False

    def _issue_session(self, user_sid: str, *, assurance_level: int, method: str) -> dict[str, Any]:
        token = secrets.token_urlsafe(32)
        now = time.time()
        sess = {
            "session_token": token,
            "user_sid": user_sid,
            "assurance_level": assurance_level,
            "method": method,
            "issued_at": now,
            "expires_at": now + self.session_ttl_seconds,
        }
        self._sessions[token] = sess
        return sess

    def _record_failure(self, user_sid: str, reason: str) -> None:
        count = self._failed_attempts.get(user_sid, 0) + 1
        self._failed_attempts[user_sid] = count
        if count >= 3:
            cooldown = min(60.0, 5.0 * (2 ** (count - 3)))
            self._cooldown_until[user_sid] = time.time() + cooldown
        self.bus.publish(
            CoreEvent(
                topic="cadence.lock.failed",
                module="cadence",
                severity="warning",
                payload={"user_sid": user_sid, "reason": reason, "attempts": count},
            )
        )


class ProtectedFolderManager:
    """Target B: Authenticated encryption for user-selected folders inside Genjutsu Vault."""

    def __init__(self, vault: VaultStore) -> None:
        self.vault = vault
        self.root = self.vault.vault_dir / "protected_folders"
        self.root.mkdir(parents=True, exist_ok=True)
        self.index_path = self.root / "folders.json"

    def _load_index(self) -> dict[str, dict[str, Any]]:
        if not self.index_path.exists():
            return {}
        try:
            raw: dict[str, dict[str, Any]] = json.loads(self.index_path.read_text(encoding="utf-8"))
        except Exception:
            return {}
        # Deduplicate legacy entries sharing the same normalized original_path (keep latest)
        by_path: dict[str, tuple[str, dict[str, Any]]] = {}
        changed = False
        for fid, entry in raw.items():
            norm = os.path.normcase(os.path.normpath(str(entry.get("original_path") or "")))
            prev = by_path.get(norm)
            if prev:
                changed = True
                prev_fid, prev_entry = prev
                if float(entry.get("created_at", 0.0)) >= float(prev_entry.get("created_at", 0.0)):
                    by_path[norm] = (fid, entry)
                    shutil.rmtree(self.root / prev_fid, ignore_errors=True)
                else:
                    shutil.rmtree(self.root / fid, ignore_errors=True)
            else:
                by_path[norm] = (fid, entry)
        deduped = {fid: entry for fid, entry in by_path.values()}
        if changed:
            self._save_index(deduped)
        return deduped

    def _save_index(self, data: dict[str, dict[str, Any]]) -> None:
        self.index_path.write_text(json.dumps(data, indent=2), encoding="utf-8")

    def list_folders(self) -> list[dict[str, Any]]:
        return list(self._load_index().values())

    def protect_folder(
        self,
        *,
        source_dir: str,
        label: str | None = None,
        assurance_level: int = 2,
        remove_originals: bool = False,
    ) -> dict[str, Any]:
        cleaned = source_dir.strip().strip('"').strip("'")
        src = Path(cleaned).resolve()
        if not src.exists() or not src.is_dir():
            raise ValueError(f"Folder does not exist: {cleaned}")
        if src.is_symlink():
            raise ValueError("Symbolic link folders are not permitted for security.")

        idx = self._load_index()
        norm_src = os.path.normcase(os.path.normpath(str(src)))
        existing_fid = next(
            (
                fid
                for fid, e in idx.items()
                if os.path.normcase(os.path.normpath(str(e.get("original_path") or ""))) == norm_src
            ),
            None,
        )
        folder_id = existing_fid or uuid.uuid4().hex[:12]
        enc_dir = self.root / folder_id
        enc_dir.mkdir(parents=True, exist_ok=True)

        manifest: list[dict[str, Any]] = []
        for item in src.rglob("*"):
            if item.is_symlink() or not item.is_file():
                continue
            rel = item.relative_to(src).as_posix()
            raw_bytes = item.read_bytes()
            aad = f"{folder_id}:{rel}".encode("utf-8")
            token = self.vault.crypto.encrypt_bytes(raw_bytes, aad=aad)
            out_name = f"{len(manifest):05d}.gjenc"
            (enc_dir / out_name).write_text(token, encoding="utf-8")
            manifest.append(
                {
                    "rel_path": rel,
                    "enc_file": out_name,
                    "size_bytes": len(raw_bytes),
                    "sha256": hashlib.sha256(raw_bytes).hexdigest(),
                }
            )

        (enc_dir / "manifest.json").write_text(
            self.vault.crypto.encrypt_bytes(
                json.dumps(manifest).encode("utf-8"),
                aad=f"{folder_id}:manifest".encode("utf-8"),
            ),
            encoding="utf-8",
        )

        originals_removed = False
        if remove_originals:
            try:
                shutil.rmtree(src, ignore_errors=False)
                originals_removed = True
            except PermissionError as exc:
                raise ValueError(
                    f"Cannot remove plaintext folder '{src}' because a File Explorer window or program has it open. Close that window and try again."
                ) from exc

        entry = {
            "folder_id": folder_id,
            "label": label or src.name,
            "original_path": str(src),
            "assurance_level": max(1, min(3, assurance_level)),
            "file_count": len(manifest),
            "locked": True,
            "originals_removed": originals_removed,
            "protection_type": "authenticated_encrypted_vault",
            "created_at": time.time(),
            "note": (
                "Plaintext folder moved into DPAPI-encrypted vault."
                if originals_removed
                else "Originals remain untouched until you verify decrypted export or enable True Lock."
            ),
        }
        idx[folder_id] = entry
        self._save_index(idx)
        return entry

    def unlock_folder_to(self, *, folder_id: str, destination_dir: str | None = None) -> dict[str, Any]:
        idx = self._load_index()
        entry = idx.get(folder_id)
        if not entry:
            raise ValueError("Protected folder ID not found.")
        target_dir = ((destination_dir or "").strip() or entry["original_path"]).strip('"').strip("'")
        enc_dir = self.root / folder_id
        manifest_token = (enc_dir / "manifest.json").read_text(encoding="utf-8")
        manifest = json.loads(
            self.vault.crypto.decrypt_bytes(
                manifest_token,
                aad=f"{folder_id}:manifest".encode("utf-8"),
            ).decode("utf-8")
        )

        dest = Path(target_dir).resolve()
        dest.mkdir(parents=True, exist_ok=True)
        restored = 0
        for rec in manifest:
            rel = rec["rel_path"]
            target = (dest / rel).resolve()
            if not str(target).startswith(str(dest)):
                raise ValueError(f"Blocked unsafe relative path '{rel}'.")
            target.parent.mkdir(parents=True, exist_ok=True)
            token = (enc_dir / rec["enc_file"]).read_text(encoding="utf-8")
            plain = self.vault.crypto.decrypt_bytes(
                token,
                aad=f"{folder_id}:{rel}".encode("utf-8"),
            )
            target.write_bytes(plain)
            restored += 1

        entry["locked"] = False
        idx[folder_id] = entry
        self._save_index(idx)
        return {"folder_id": folder_id, "restored_files": restored, "destination": str(dest)}

    def relock_folder(self, folder_id: str) -> dict[str, Any]:
        return self.set_lock(folder_id, True)

    def get_folder(self, folder_id: str) -> dict[str, Any] | None:
        return self._load_index().get(folder_id)

    def _encrypt_dir_to_vault(self, src: Path, folder_id: str) -> list[dict[str, Any]]:
        enc_dir = self.root / folder_id
        if enc_dir.exists():
            shutil.rmtree(enc_dir, ignore_errors=True)
        enc_dir.mkdir(parents=True, exist_ok=True)
        manifest: list[dict[str, Any]] = []
        for item in src.rglob("*"):
            if item.is_symlink() or not item.is_file():
                continue
            rel = item.relative_to(src).as_posix()
            raw_bytes = item.read_bytes()
            aad = f"{folder_id}:{rel}".encode("utf-8")
            token = self.vault.crypto.encrypt_bytes(raw_bytes, aad=aad)
            out_name = f"{len(manifest):05d}.gjenc"
            (enc_dir / out_name).write_text(token, encoding="utf-8")
            manifest.append(
                {
                    "rel_path": rel,
                    "enc_file": out_name,
                    "size_bytes": len(raw_bytes),
                    "sha256": hashlib.sha256(raw_bytes).hexdigest(),
                }
            )
        (enc_dir / "manifest.json").write_text(
            self.vault.crypto.encrypt_bytes(
                json.dumps(manifest).encode("utf-8"),
                aad=f"{folder_id}:manifest".encode("utf-8"),
            ),
            encoding="utf-8",
        )
        return manifest

    def set_lock(self, folder_id: str, locked: bool) -> dict[str, Any]:
        idx = self._load_index()
        if folder_id not in idx:
            raise ValueError("Protected folder ID not found.")
        entry = idx[folder_id]
        orig = Path(entry["original_path"])
        if not locked:
            # Toggling lock OFF from Genjutsu always restores/decrypts vault contents to original_path
            self.unlock_folder_to(folder_id=folder_id, destination_dir=str(orig))
            idx = self._load_index()
            entry = idx[folder_id]
            entry["locked"] = False
        else:
            # Toggling lock ON re-encrypts any updates and removes plaintext if True Lock is active
            if orig.exists() and orig.is_dir():
                manifest = self._encrypt_dir_to_vault(orig, folder_id)
                entry["file_count"] = len(manifest)
                if entry.get("originals_removed", True):
                    try:
                        shutil.rmtree(orig, ignore_errors=False)
                        entry["originals_removed"] = True
                    except PermissionError as exc:
                        raise ValueError(
                            f"Cannot remove plaintext folder '{orig}' because it is open in File Explorer or another program. Close it and retry."
                        ) from exc
            entry["locked"] = True
        idx[folder_id] = entry
        self._save_index(idx)
        return entry

    def remove_protection(self, folder_id: str) -> bool:
        idx = self._load_index()
        if folder_id not in idx:
            return False
        entry = idx[folder_id]
        orig = Path(entry["original_path"])
        # Critical data-safety invariant: always restore encrypted files back to original_path
        # before deleting the vault archive if originals were removed or the folder is missing.
        if entry.get("originals_removed") or not orig.exists():
            self.unlock_folder_to(folder_id=folder_id, destination_dir=str(orig))
            idx = self._load_index()
        idx.pop(folder_id, None)
        self._save_index(idx)
        enc_dir = self.root / folder_id
        if enc_dir.exists():
            shutil.rmtree(enc_dir, ignore_errors=True)
        return True


class ProtectedAppManager:
    """Target C: Honest Windows application launcher & OS-control capability reporting."""

    def __init__(self, vault: VaultStore) -> None:
        self.vault = vault

    def list_apps(self) -> list[dict[str, Any]]:
        return list(self.vault.get_preference("cadence_protected_apps", []) or [])

    def register_app(
        self,
        *,
        name: str,
        exe_path: str,
        requested_mode: str = "protected_launcher",
    ) -> dict[str, Any]:
        cleaned_exe = exe_path.strip().strip('"').strip("'")
        exe = Path(cleaned_exe)
        if not name.strip() or not cleaned_exe:
            raise ValueError("Application name and executable path are required.")

        # Honest OS enforcement boundary: AppLocker / WDAC cannot be silently enabled without admin GPO
        effective_mode = "protected_launcher"
        limitation = (
            "Protected Launcher mode: requires Cadence verification when launched via Genjutsu; "
            "does not prevent direct launch from Windows Explorer without elevated AppLocker/WDAC policy."
        )
        if requested_mode == "os_enforced_applocker":
            limitation = (
                "OS-Enforced AppLocker/WDAC requires Windows Administrator elevation and explicit policy "
                "authorization; registered safely in Protected Launcher mode."
            )

        apps = self.list_apps()
        norm_exe = os.path.normcase(os.path.normpath(str(exe)))
        for existing in apps:
            if os.path.normcase(os.path.normpath(str(existing.get("exe_path") or ""))) == norm_exe:
                existing["name"] = name.strip()
                existing["locked"] = True
                existing["exists"] = exe.exists()
                self.vault.set_preference("cadence_protected_apps", apps)
                return existing

        entry = {
            "app_id": uuid.uuid4().hex[:10],
            "name": name.strip(),
            "exe_path": str(exe),
            "exists": exe.exists(),
            "locked": True,
            "mode": effective_mode,
            "limitation": limitation,
            "created_at": time.time(),
        }
        apps.append(entry)
        self.vault.set_preference("cadence_protected_apps", apps)
        return entry

    def get_app(self, app_id: str) -> dict[str, Any] | None:
        return next((a for a in self.list_apps() if a.get("app_id") == app_id), None)

    def set_lock(self, app_id: str, locked: bool) -> dict[str, Any]:
        apps = self.list_apps()
        found = None
        for a in apps:
            if a.get("app_id") == app_id:
                a["locked"] = bool(locked)
                found = a
                break
        if not found:
            raise ValueError("Protected application ID not found.")
        self.vault.set_preference("cadence_protected_apps", apps)
        return found

    def remove_app(self, app_id: str) -> bool:
        apps = self.list_apps()
        kept = [a for a in apps if a.get("app_id") != app_id]
        if len(kept) == len(apps):
            return False
        self.vault.set_preference("cadence_protected_apps", kept)
        return True

    def launch_authorized_app(self, app_id: str) -> dict[str, Any]:
        apps = self.list_apps()
        target = next((a for a in apps if a.get("app_id") == app_id), None)
        if not target:
            raise ValueError("Protected application ID not found.")
        exe = Path(target["exe_path"])
        if not exe.exists():
            raise ValueError(f"Executable not found on disk: {exe}")
        proc = subprocess.Popen([str(exe)], shell=False)  # noqa: S603
        return {"launched": True, "pid": proc.pid, "app": target}

    @staticmethod
    def discover_common_apps() -> list[dict[str, str]]:
        """Discover real installed Windows executables for quick one-click app locking."""
        local_app = os.environ.get("LOCALAPPDATA", "")
        prog_files = os.environ.get("ProgramFiles", r"C:\Program Files")
        prog_x86 = os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")
        win_dir = os.environ.get("WINDIR", r"C:\Windows")
        candidates = [
            ("Notepad", os.path.join(win_dir, "System32", "notepad.exe")),
            ("Calculator", os.path.join(win_dir, "System32", "calc.exe")),
            ("Paint", os.path.join(win_dir, "System32", "mspaint.exe")),
            ("PowerShell", os.path.join(win_dir, "System32", "WindowsPowerShell", "v1.0", "powershell.exe")),
            ("Microsoft Edge", os.path.join(prog_x86, "Microsoft", "Edge", "Application", "msedge.exe")),
            ("Google Chrome", os.path.join(prog_files, "Google", "Chrome", "Application", "chrome.exe")),
            ("VS Code", os.path.join(local_app, "Programs", "Microsoft VS Code", "Code.exe")),
            ("KeePassXC", os.path.join(prog_files, "KeePassXC", "KeePassXC.exe")),
        ]
        return [
            {"name": name, "exe_path": path}
            for name, path in candidates
            if path and Path(path).exists()
        ]
