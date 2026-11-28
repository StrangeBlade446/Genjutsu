from __future__ import annotations

import json
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Any

from fastapi import FastAPI, File, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from backend.capture.session import MonitorSession, _live_payload
from backend.pipeline import run_analysis
from backend.state import AppState, build_state
from backend.uploads.validation import MediaValidationError

STATE: AppState | None = None


def get_state() -> AppState:
    if STATE is None:
        raise RuntimeError("Application is not started.")
    return STATE


@asynccontextmanager
async def lifespan(app: FastAPI):
    global STATE
    STATE = build_state()
    STATE.retention.ensure_root()
    STATE.retention.expire_once()
    STATE.retention.start_janitor()
    STATE.monitor = MonitorSession(STATE, _broadcast)
    yield
    try:
        if STATE.live.monitoring:
            STATE.monitor.stop()
    finally:
        STATE.retention.stop_janitor()
        STATE.retention.expire_once()


app = FastAPI(title="Trustwire", version="0.1.0", lifespan=lifespan)
_boot = build_state()
app.add_middleware(
    CORSMiddleware,
    allow_origins=_boot.settings.app.allow_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def localhost_only(request, call_next):
    host = (request.headers.get("host") or "").split(":")[0].lower()
    if host not in {"127.0.0.1", "localhost"}:
        return JSONResponse({"detail": "Bound to localhost only."}, status_code=403)
    return await call_next(request)


class MonitorRequest(BaseModel):
    enabled: bool
    source: str = "1"


class LoadModelRequest(BaseModel):
    model_id: str
    download: bool = False


class PrivacyPatch(BaseModel):
    transcript_preview: bool | None = None
    mute: bool | None = None
    low_resource_mode: bool | None = None
    sound_enabled: bool | None = None


@app.get("/api/health")
def health() -> dict[str, Any]:
    state = get_state()
    return {
        "ok": True,
        "name": state.settings.app.name,
        "bind": f"{state.settings.app.bind_host}:{state.settings.app.bind_port}",
        "local_only": True,
    }


@app.get("/api/status")
def status() -> dict[str, Any]:
    state = get_state()
    cards = state.registry.list_cards()
    return {
        "live": _live_payload(state),
        "models": cards,
        "installed": sum(1 for c in cards if c["installed"]),
        "loaded": sum(1 for c in cards if c["loaded"]),
        "privacy": {
            "max_retention_seconds": state.settings.privacy.max_retention_seconds,
            "transcript_preview": state.settings.privacy.transcript_preview,
            "store_transcripts": state.settings.privacy.store_transcripts,
            "temp_dir": str(state.retention.root),
            "local_processing": True,
        },
        "alerts": {
            "mute": state.settings.alerts.mute,
            "sound_enabled": state.settings.alerts.sound_enabled,
            "cooldown_seconds": state.settings.alerts.cooldown_seconds,
        },
        "low_resource_mode": state.settings.media.low_resource_mode,
        "recent_alerts": state.store.recent(20),
    }


@app.get("/api/models")
def models() -> dict[str, Any]:
    return {"models": get_state().registry.list_cards()}


@app.post("/api/models/load")
def load_model(body: LoadModelRequest) -> dict[str, Any]:
    state = get_state()
    if body.model_id not in state.registry.cards:
        raise HTTPException(404, "Unknown model id.")
    if body.download:
        state.settings.models.auto_download = True
    try:
        result = state.runtime.load(body.model_id)
        return {"ok": True, **result, "card": state.registry.get(body.model_id).as_dict()}
    except Exception as exc:  # noqa: BLE001
        state.registry.mark_error(body.model_id, str(exc))
        raise HTTPException(400, str(exc)) from exc


@app.post("/api/monitor")
def monitor(body: MonitorRequest) -> dict[str, Any]:
    state = get_state()
    if body.enabled:
        state.monitor.start(body.source)
    else:
        state.monitor.stop()
    return {"ok": True, "live": _live_payload(state)}


@app.post("/api/analyse")
async def analyse(file: Annotated[UploadFile, File()]) -> dict[str, Any]:
    state = get_state()
    suffix = Path(file.filename or "upload.bin").suffix
    tmp = state.retention.job_dir("incoming") / f"upload{suffix}"
    tmp.parent.mkdir(parents=True, exist_ok=True)
    try:
        data = await file.read()
        if len(data) > state.settings.media.max_upload_bytes:
            raise MediaValidationError("File exceeds size limit.")
        tmp.write_bytes(data)
        result = run_analysis(state, tmp, file.filename or tmp.name)
        return result
    except MediaValidationError as exc:
        raise HTTPException(400, str(exc)) from exc
    finally:
        tmp.unlink(missing_ok=True)


@app.get("/api/alerts")
def alerts() -> dict[str, Any]:
    return {"alerts": get_state().store.recent(200)}


@app.delete("/api/alerts")
def clear_alerts() -> dict[str, Any]:
    get_state().store.clear_events()
    return {"ok": True}


@app.delete("/api/privacy/temp")
def clear_temp() -> dict[str, Any]:
    get_state().retention.clear_all()
    return {"ok": True}


@app.post("/api/privacy")
def patch_privacy(body: PrivacyPatch) -> dict[str, Any]:
    state = get_state()
    if body.transcript_preview is not None:
        state.settings.privacy.transcript_preview = body.transcript_preview
    if body.mute is not None:
        state.settings.alerts.mute = body.mute
    if body.sound_enabled is not None:
        state.settings.alerts.sound_enabled = body.sound_enabled
    if body.low_resource_mode is not None:
        state.settings.media.low_resource_mode = body.low_resource_mode
    return {"ok": True}


@app.websocket("/ws/live")
async def ws_live(ws: WebSocket) -> None:
    await ws.accept()
    state = get_state()
    state.ws_clients.append(ws)
    try:
        await ws.send_text(json.dumps({"type": "live", "status": _live_payload(state)}))
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        if ws in state.ws_clients:
            state.ws_clients.remove(ws)


def _broadcast(payload: dict) -> None:
    state = get_state()
    dead = []
    text = json.dumps(payload)
    for ws in list(state.ws_clients):
        try:
            import anyio

            anyio.from_thread.run(ws.send_text, text)
        except Exception:  # noqa: BLE001
            dead.append(ws)
    for ws in dead:
        if ws in state.ws_clients:
            state.ws_clients.remove(ws)


def run() -> None:
    import uvicorn

    settings = get_state().settings if STATE else _boot.settings
    uvicorn.run(
        "backend.main:app",
        host=settings.app.bind_host,
        port=settings.app.bind_port,
        reload=False,
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "backend.main:app",
        host="127.0.0.1",
        port=8765,
        reload=False,
    )
