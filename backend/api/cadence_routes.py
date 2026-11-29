"""API routes for Genjutsu Cadence 2.0 & Cadence Lock."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from backend.cadence import CadenceEngine, CadenceTelemetryError
from backend.cadence.challenges import generate_random_paragraphs
from backend.cadence.experiments import run_ablation_and_security_suite
from backend.cadence.lock import (
    CadenceLockService,
    ProtectedAppManager,
    ProtectedFolderManager,
)
from backend.core import CoreEvent

if TYPE_CHECKING:
    from backend.app import Hub


class CadenceSampleBody(BaseModel):
    key_events: list[dict[str, Any]] = Field(default_factory=list)
    mouse_events: list[dict[str, Any]] = Field(default_factory=list)


class CadenceEnrollBody(BaseModel):
    consented: bool = False
    samples: list[CadenceSampleBody] = Field(default_factory=list)
    stylometry_consented: bool = False
    style_texts: list[str] = Field(default_factory=list)


class CadenceVerifyBody(BaseModel):
    key_events: list[dict[str, Any]] = Field(default_factory=list)
    mouse_events: list[dict[str, Any]] = Field(default_factory=list)
    style_text: str | None = None


class StylometryBody(BaseModel):
    enabled: bool = False
    style_texts: list[str] = Field(default_factory=list)


class CalibrateBody(BaseModel):
    authorized: bool = False
    key_events: list[dict[str, Any]] = Field(default_factory=list)
    mouse_events: list[dict[str, Any]] = Field(default_factory=list)
    style_text: str | None = None


class LockPolicyBody(BaseModel):
    enabled: bool = False


class ChallengeBody(BaseModel):
    assurance_level: int = Field(default=1, ge=1, le=3)


class UnlockBody(BaseModel):
    challenge_id: str = Field(min_length=1)
    typed_text: str = ""
    key_events: list[dict[str, Any]] = Field(default_factory=list)
    mouse_events: list[dict[str, Any]] = Field(default_factory=list)
    style_text: str | None = None
    paste_detected: bool = False
    assurance_level: int = Field(default=1, ge=1, le=3)
    independent_auth_verified: bool = False


class RecoveryUnlockBody(BaseModel):
    recovery_code: str = Field(min_length=4)


class ProtectFolderBody(BaseModel):
    source_dir: str = Field(min_length=1)
    label: str | None = None
    assurance_level: int = Field(default=2, ge=1, le=3)
    remove_originals: bool = False


class UnlockFolderBody(BaseModel):
    destination_dir: str | None = None
    challenge_id: str | None = None
    typed_text: str = ""
    key_events: list[dict[str, Any]] = Field(default_factory=list)
    mouse_events: list[dict[str, Any]] = Field(default_factory=list)
    paste_detected: bool = False


class ToggleLockBody(BaseModel):
    locked: bool


class LaunchAppBody(BaseModel):
    challenge_id: str | None = None
    typed_text: str = ""
    key_events: list[dict[str, Any]] = Field(default_factory=list)
    mouse_events: list[dict[str, Any]] = Field(default_factory=list)
    paste_detected: bool = False


class ProtectAppBody(BaseModel):
    name: str = Field(min_length=1)
    exe_path: str = Field(min_length=1)
    requested_mode: str = "protected_launcher"


class ValidateThresholdsBody(BaseModel):
    genuine_samples: list[CadenceSampleBody] = Field(default_factory=list)
    impostor_samples: list[CadenceSampleBody] = Field(default_factory=list)
    target_far: float = Field(default=0.01, ge=0.0001, le=0.5)


def build_cadence_router(hub: Hub) -> APIRouter:
    router = APIRouter()
    engine = CadenceEngine(hub.vault)
    lock_svc = CadenceLockService(vault=hub.vault, engine=engine, bus=hub.bus)
    folders = ProtectedFolderManager(hub.vault)
    apps = ProtectedAppManager(hub.vault)
    hub.cadence = engine
    hub.cadence_lock = lock_svc

    def _require_unlocked_if_enabled(session_token: str | None) -> None:
        st = lock_svc.get_lock_state(hub.identity.user_sid, session_token)
        if st["locked"]:
            raise HTTPException(401, "Cadence Lock is active. Authenticate to access protected resources.")

    @router.get("/api/cadence/profile")
    def cadence_profile():
        status = engine.get_profile_status(hub.identity.user_sid)
        return {**status, "account_name": hub.identity.account_name}

    @router.get("/api/cadence/paragraphs")
    def cadence_paragraphs(count: int = 3, purpose: str = "enroll"):
        focus_groups: list[str] = []
        if purpose == "strengthen":
            prof = engine.get_profile_status(hub.identity.user_sid)
            avail = set(prof.get("available_groups", []))
            if "alternative_keys" not in avail:
                focus_groups.append("alternative_keys")
            elif "modifier_preferences" not in avail:
                focus_groups.append("modifier_preferences")
        return {
            "purpose": purpose,
            "paragraphs": generate_random_paragraphs(count=count, focus_groups=focus_groups),
        }

    @router.post("/api/cadence/enroll")
    def cadence_enroll(body: CadenceEnrollBody):
        try:
            res = engine.enroll_from_samples(
                user_sid=hub.identity.user_sid,
                consented=body.consented,
                samples=[s.model_dump() for s in body.samples],
                stylometry_consented=body.stylometry_consented,
                style_texts=body.style_texts,
            )
        except (CadenceTelemetryError, ValueError) as exc:
            raise HTTPException(400, str(exc)) from exc

        hub.orchestrator.set_module_state(
            "cadence",
            "active",
            f"Baseline enrolled ({res['calibration_status']}, {res['keyboard_events_count']} key events)",
        )
        hub.bus.publish(
            CoreEvent(
                topic="cadence.enrolled",
                module="cadence",
                payload={"sample_count": res["sample_count"], "habits": res["habits"]},
            )
        )
        return {"ok": True, **res}

    @router.post("/api/cadence/verify")
    def cadence_verify(body: CadenceVerifyBody):
        try:
            res = engine.verify_session(
                user_sid=hub.identity.user_sid,
                key_events=body.key_events,
                mouse_events=body.mouse_events,
                style_text=body.style_text,
            )
        except CadenceTelemetryError as exc:
            raise HTTPException(400, str(exc)) from exc

        hub.last_cadence_result = res
        severity = "warning" if res["status"] == "anomalous_deviation" else "info"
        hub.orchestrator.set_module_state(
            "cadence",
            "active" if res["enrolled"] else "idle",
            f"Cadence check: {res['status']}",
            metrics={"consistency_score": res.get("consistency_score")},
        )
        hub.bus.publish(
            CoreEvent(
                topic="cadence.verified",
                module="cadence",
                severity=severity,
                payload={
                    "status": res["status"],
                    "consistency_score": res.get("consistency_score"),
                    "confidence": res.get("confidence"),
                    "top_deviations": res.get("top_deviations", []),
                },
            )
        )
        return res

    @router.post("/api/cadence/stylometry")
    def cadence_stylometry(body: StylometryBody):
        try:
            prof = engine.set_stylometry_consent(
                user_sid=hub.identity.user_sid,
                enabled=body.enabled,
                style_texts=body.style_texts,
            )
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc
        return {"ok": True, "profile": prof}

    @router.delete("/api/cadence/stylometry")
    def cadence_delete_stylometry():
        try:
            prof = engine.delete_linguistic_profile(hub.identity.user_sid)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc
        return {"ok": True, "profile": prof}

    @router.post("/api/cadence/calibrate")
    def cadence_calibrate(body: CalibrateBody):
        try:
            prof = engine.update_profile_from_authorized_session(
                user_sid=hub.identity.user_sid,
                authorized=body.authorized,
                key_events=body.key_events,
                mouse_events=body.mouse_events,
                style_text=body.style_text,
            )
        except (CadenceTelemetryError, ValueError) as exc:
            raise HTTPException(400, str(exc)) from exc
        return {"ok": True, "profile": prof}

    @router.post("/api/cadence/rollback")
    def cadence_rollback():
        try:
            prof = engine.rollback_profile(hub.identity.user_sid)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc
        return {"ok": True, "profile": prof}

    @router.delete("/api/cadence/profile")
    def cadence_delete():
        deleted = engine.delete_profile(hub.identity.user_sid)
        hub.last_cadence_result = None
        hub.orchestrator.set_module_state("cadence", "idle", "Cadence baseline cleared")
        hub.bus.publish(
            CoreEvent(
                topic="cadence.deleted",
                module="cadence",
                payload={"deleted": deleted},
            )
        )
        return {"ok": True, "deleted": deleted}

    # ------------------------------------------------------------------
    # CADENCE LOCK Authentication, Sessions & Recovery
    # ------------------------------------------------------------------

    @router.get("/api/cadence/lock/state")
    def lock_state(x_genjutsu_session: str | None = Header(default=None)):
        return lock_svc.get_lock_state(hub.identity.user_sid, x_genjutsu_session)

    @router.put("/api/cadence/lock/policy")
    def lock_policy(body: LockPolicyBody, x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        try:
            return lock_svc.set_app_lock_enabled(hub.identity.user_sid, body.enabled)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    @router.post("/api/cadence/lock/challenge")
    def lock_challenge(body: ChallengeBody):
        return lock_svc.issue_challenge(hub.identity.user_sid, assurance_level=body.assurance_level)

    @router.post("/api/cadence/lock/unlock")
    def lock_unlock(body: UnlockBody):
        try:
            res = lock_svc.attempt_unlock(
                user_sid=hub.identity.user_sid,
                challenge_id=body.challenge_id,
                typed_text=body.typed_text,
                key_events=body.key_events,
                mouse_events=body.mouse_events,
                style_text=body.style_text,
                paste_detected=body.paste_detected,
                assurance_level=body.assurance_level,
                independent_auth_verified=body.independent_auth_verified,
            )
        except CadenceTelemetryError as exc:
            raise HTTPException(400, str(exc)) from exc
        if not res.get("authenticated"):
            raise HTTPException(401, detail=res)
        return res

    @router.post("/api/cadence/lock/logout")
    def lock_logout(x_genjutsu_session: str | None = Header(default=None)):
        return {"ok": lock_svc.logout(x_genjutsu_session)}

    @router.post("/api/cadence/lock/recovery/setup")
    def lock_recovery_setup(x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        return lock_svc.setup_recovery(hub.identity.user_sid)

    @router.post("/api/cadence/lock/recovery/unlock")
    def lock_recovery_unlock(body: RecoveryUnlockBody):
        try:
            return lock_svc.recover_with_code(hub.identity.user_sid, body.recovery_code)
        except ValueError as exc:
            raise HTTPException(401, str(exc)) from exc

    # ------------------------------------------------------------------
    # Target B — Protected Encrypted Folders
    # ------------------------------------------------------------------

    @router.get("/api/cadence/folders")
    def list_folders(x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        return {"folders": folders.list_folders()}

    @router.post("/api/cadence/folders/protect")
    def protect_folder(body: ProtectFolderBody, x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        if not hub.vault.get_preference(f"cadence_recovery:{hub.identity.user_sid}"):
            raise HTTPException(400, "Configure recovery before enabling folder encryption.")
        try:
            return folders.protect_folder(
                source_dir=body.source_dir,
                label=body.label,
                assurance_level=body.assurance_level,
                remove_originals=body.remove_originals,
            )
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    def _verify_resource_challenge_if_locked(
        *,
        is_locked: bool,
        challenge_id: str | None,
        typed_text: str,
        key_events: list[dict[str, Any]],
        mouse_events: list[dict[str, Any]],
        paste_detected: bool,
        assurance_level: int = 2,
    ) -> None:
        if not is_locked:
            return
        prof = engine.get_profile_status(hub.identity.user_sid)
        if not prof.get("enrolled"):
            return
        if not challenge_id:
            raise HTTPException(
                401,
                "This resource is Cadence-locked. Type the random paragraph challenge or toggle the lock off in Genjutsu.",
            )
        res = lock_svc.attempt_unlock(
            user_sid=hub.identity.user_sid,
            challenge_id=challenge_id,
            typed_text=typed_text,
            key_events=key_events,
            mouse_events=mouse_events,
            paste_detected=paste_detected,
            assurance_level=assurance_level,
        )
        if not res.get("authenticated"):
            raise HTTPException(401, res.get("reason") or "Cadence verification failed.")

    @router.post("/api/cadence/folders/{folder_id}/unlock")
    def unlock_folder(
        folder_id: str,
        body: UnlockFolderBody,
        x_genjutsu_session: str | None = Header(default=None),
    ):
        _require_unlocked_if_enabled(x_genjutsu_session)
        entry = folders.get_folder(folder_id)
        if not entry:
            raise HTTPException(404, "Protected folder ID not found.")
        _verify_resource_challenge_if_locked(
            is_locked=bool(entry.get("locked", True)),
            challenge_id=body.challenge_id,
            typed_text=body.typed_text,
            key_events=body.key_events,
            mouse_events=body.mouse_events,
            paste_detected=body.paste_detected,
            assurance_level=int(entry.get("assurance_level", 2)),
        )
        try:
            return folders.unlock_folder_to(folder_id=folder_id, destination_dir=body.destination_dir)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    @router.post("/api/cadence/folders/{folder_id}/toggle-lock")
    def toggle_folder_lock(
        folder_id: str,
        body: ToggleLockBody,
        x_genjutsu_session: str | None = Header(default=None),
    ):
        _require_unlocked_if_enabled(x_genjutsu_session)
        try:
            return folders.set_lock(folder_id, body.locked)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    @router.post("/api/cadence/folders/{folder_id}/relock")
    def relock_folder(folder_id: str, x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        try:
            return folders.relock_folder(folder_id)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    @router.delete("/api/cadence/folders/{folder_id}")
    def delete_folder_protection(folder_id: str, x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        return {"ok": folders.remove_protection(folder_id)}

    # ------------------------------------------------------------------
    # Target C — Protected Applications
    # ------------------------------------------------------------------

    @router.get("/api/cadence/apps")
    def list_apps(x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        return {"apps": apps.list_apps()}

    @router.get("/api/cadence/apps/discover")
    def discover_apps(x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        return {"apps": apps.discover_common_apps()}

    @router.post("/api/cadence/apps")
    def register_app(body: ProtectAppBody, x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        try:
            return apps.register_app(
                name=body.name,
                exe_path=body.exe_path,
                requested_mode=body.requested_mode,
            )
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    @router.post("/api/cadence/apps/{app_id}/toggle-lock")
    def toggle_app_lock(
        app_id: str,
        body: ToggleLockBody,
        x_genjutsu_session: str | None = Header(default=None),
    ):
        _require_unlocked_if_enabled(x_genjutsu_session)
        try:
            return apps.set_lock(app_id, body.locked)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    @router.post("/api/cadence/apps/{app_id}/launch")
    def launch_app(
        app_id: str,
        body: LaunchAppBody | None = None,
        x_genjutsu_session: str | None = Header(default=None),
    ):
        _require_unlocked_if_enabled(x_genjutsu_session)
        entry = apps.get_app(app_id)
        if not entry:
            raise HTTPException(404, "Protected application ID not found.")
        b = body or LaunchAppBody()
        _verify_resource_challenge_if_locked(
            is_locked=bool(entry.get("locked", True)),
            challenge_id=b.challenge_id,
            typed_text=b.typed_text,
            key_events=b.key_events,
            mouse_events=b.mouse_events,
            paste_detected=b.paste_detected,
            assurance_level=1,
        )
        try:
            return apps.launch_authorized_app(app_id)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    @router.delete("/api/cadence/apps/{app_id}")
    def delete_app(app_id: str, x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        return {"ok": apps.remove_app(app_id)}

    @router.post("/api/cadence/validate")
    def validate_thresholds(body: ValidateThresholdsBody, x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        try:
            return engine.validate_profile_thresholds(
                user_sid=hub.identity.user_sid,
                genuine_samples=[s.model_dump() for s in body.genuine_samples],
                impostor_samples=[s.model_dump() for s in body.impostor_samples],
                target_far=body.target_far,
            )
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    @router.get("/api/cadence/evaluate")
    def evaluate_cadence(x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        return run_ablation_and_security_suite()

    @router.get("/api/cadence/lock/audit")
    def lock_audit(x_genjutsu_session: str | None = Header(default=None)):
        _require_unlocked_if_enabled(x_genjutsu_session)
        return {"entries": lock_svc.get_audit_log(hub.identity.user_sid)}

    return router
