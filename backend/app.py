from __future__ import annotations

import asyncio
import json
import tempfile
import threading
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Any

import numpy as np
import psutil
from fastapi import FastAPI, File, Form, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend.alerts.cooldowns import AlertGate, AlertRecord
from backend.api.cadence_routes import build_cadence_router
from backend.api.core_vault_routes import build_core_vault_router
from backend.api.mirage_routes import build_mirage_router
from backend.api.sentinel_routes import build_sentinel_router
from backend.api.shield_routes import build_shield_router
from backend.capture.monitor import MonitorController
from backend.config import ROOT, Settings, load_settings
from backend.core import (
    CoreEvent,
    CoreOrchestrator,
    EventBus,
    ScopeManager,
    get_active_windows_identity,
)
from backend.detectors.audio.preprocess import is_silence, window_audio
from backend.detectors.fusion import fuse_authenticity
from backend.detectors.model_registry import ModelRegistry
from backend.detectors.runtime import InferenceRuntime
from backend.financial_risk.engine import analyse_transcript
from backend.pipeline import AnalysisPipeline
from backend.privacy.retention import RetentionManager
from backend.storage.db import EventStore
from backend.transcription.windows import TranscriptWindowBuffer
from backend.uploads.validation import MediaValidationError
from backend.vault import VaultStore


class StartMonitorBody(BaseModel):
    source_id: str
    acknowledged: bool = False
    scope: str | None = None
    video_capture_allowed: bool = True
    audio_capture_allowed: bool = True
    include_mic: bool = False
    enable_monitoring: bool = False


class SettingsPatch(BaseModel):
    transcript_preview: bool | None = None
    mute: bool | None = None
    low_resource_mode: bool | None = None
    sound_enabled: bool | None = None


class LoadModelBody(BaseModel):
    model_id: str = Field(min_length=1)


def _wave_bins(wave: np.ndarray, bin_count: int = 32) -> list[float]:
    if wave.size == 0:
        return []
    arr = np.asarray(wave, dtype=np.float32).reshape(-1)
    step = max(1, len(arr) // bin_count)
    out: list[float] = []
    for idx in range(0, len(arr), step):
        seg = arr[idx : idx + step]
        if seg.size:
            out.append(round(float(np.max(np.abs(seg))), 4))
        if len(out) >= bin_count:
            break
    return out


class Hub:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.registry = ModelRegistry(settings)
        self.runtime = InferenceRuntime(self.registry, settings.models.device)
        self.retention = RetentionManager(settings.temp_path(), settings.privacy.max_retention_seconds)
        self.pipeline = AnalysisPipeline(settings, self.runtime, self.retention)
        settings.vault_path().mkdir(parents=True, exist_ok=True)
        self.store = EventStore(settings.vault_path() / "trustwire-events.sqlite")
        self.vault = VaultStore(settings.vault_path())
        self.identity = get_active_windows_identity()
        self.bus = EventBus()
        self.scope = ScopeManager(self.vault, self.identity, self.bus)
        self.orchestrator = CoreOrchestrator(
            identity=self.identity,
            bus=self.bus,
            scope_manager=self.scope,
        )
        self.alerts = AlertGate(settings.alerts.cooldown_seconds)
        self.clients: set[WebSocket] = set()
        self.monitor: MonitorController | None = None
        self.cadence = None
        self.shield = None
        self.last_cadence_result: dict[str, Any] | None = None
        self.last_sentinel_summary: dict[str, Any] | None = None
        self.active_source_id: str | None = None
        self.active_process_name: str | None = None
        self.active_source_scope: str | None = None
        self.transcripts = TranscriptWindowBuffer()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._infer_lock = threading.Lock()
        self._last_video_infer = 0.0
        self._last_audio_infer = 0.0
        self.live_status: dict[str, Any] = {
            "video": "idle",
            "audio": "idle",
            "financial": "idle",
        }
        self.bus.subscribe("*", self._on_bus_event)

    def _on_bus_event(self, event: CoreEvent) -> None:
        self.emit_threadsafe({"type": "core_event", "event": event.as_dict()})

    def bind_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    async def broadcast(self, payload: dict[str, Any]) -> None:
        dead = []
        text = json.dumps(payload, default=str)
        for ws in list(self.clients):
            try:
                await ws.send_text(text)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.clients.discard(ws)

    def emit_threadsafe(self, payload: dict[str, Any]) -> None:
        if not self._loop:
            return
        asyncio.run_coroutine_threadsafe(self.broadcast(payload), self._loop)

    def record_alert(self, record: AlertRecord) -> None:
        saved = self.alerts.emit(record)
        if not saved:
            return
        extra = {"evidence": record.evidence}
        self.store.add_event(
            kind=record.kind,
            severity=record.severity,
            title=record.title,
            message=record.message,
            category=record.category,
            extra=extra,
        )
        self.emit_threadsafe(
            {
                "type": "alert",
                "alert": {
                    "ts": record.ts,
                    "kind": record.kind,
                    "severity": record.severity,
                    "title": record.title,
                    "message": record.message,
                    "category": record.category,
                    "evidence": record.evidence,
                },
            }
        )

    def on_frame(self, frame, ts: float) -> None:
        source_id = self.active_source_id or ""
        gate = self.scope.evaluate_capture(source_id, process_name=self.active_process_name)
        if not gate["allowed"]:
            if self.monitor and self.monitor.active:
                self.monitor.stop()
            return
        if not gate.get("video_allowed", True):
            return
        now = time.time()
        if now - self._last_video_infer < 2.5:
            return
        self._last_video_infer = now
        if not self._infer_lock.acquire(blocking=False):
            return

        def work() -> None:
            try:
                self.live_status["video"] = "inferring"
                self.orchestrator.set_module_state("vision", "active", "Inspecting scoped video frames")
                results = self.runtime.infer_video_frames([frame])
                fusion = fuse_authenticity(results, "video")
                self.live_status["video"] = fusion.label
                self.emit_threadsafe(
                    {
                        "type": "video_status",
                        "fusion": fusion.as_dict(),
                        "scope": gate["scope"],
                        "alerts_suppressed": not gate["alerts_enabled"],
                        "ts": ts,
                    }
                )
                self.bus.publish(
                    CoreEvent(
                        topic="vision.frame_evaluated",
                        module="vision",
                        source_id=source_id,
                        source_scope=gate["scope"],
                        payload={
                            "label": fusion.label,
                            "agreement": fusion.agreement,
                            "successful_inferences": fusion.successful_inferences,
                            "alerts_enabled": gate["alerts_enabled"],
                        },
                    )
                )
                if fusion.label == "concerning_evidence":
                    self.vault.save_analysis_record(
                        module="vision",
                        source_id=source_id,
                        source_scope=gate["scope"],
                        summary=fusion.as_dict(),
                    )
                    if gate["alerts_enabled"]:
                        self.record_alert(
                            AlertRecord(
                                ts=ts,
                                kind="video",
                                severity="caution",
                                title="Video authenticity concern",
                                message=fusion.explanation,
                                evidence=[],
                            )
                        )
                    else:
                        self.record_alert(
                            AlertRecord(
                                ts=ts,
                                kind="video",
                                severity="informational",
                                title="Informational: Visual manipulation signal (analysis-only)",
                                message=fusion.explanation,
                                evidence=[],
                            )
                        )
            finally:
                self._infer_lock.release()

        threading.Thread(target=work, name="tw-video-infer", daemon=True).start()

    def on_mic_audio(self, wave, sample_rate: int, ts: float) -> None:
        self.on_audio(wave, sample_rate, ts, channel="mic")

    def on_audio(self, wave, sample_rate: int, ts: float, *, channel: str = "loopback") -> None:
        source_id = self.active_source_id or ""
        gate = self.scope.evaluate_capture(
            source_id,
            process_name=self.active_process_name,
            require_mic=(channel == "mic"),
        )
        if not gate["allowed"]:
            return
        if not gate.get("audio_allowed", True):
            return
        if is_silence(wave):
            return
        now = time.time()
        if now - self._last_audio_infer < 3.5:
            return
        self._last_audio_infer = now
        waveform_bins = _wave_bins(wave)

        def work() -> None:
            windows = window_audio(wave, sample_rate, self.settings.media.audio_window_seconds)
            self.live_status["audio"] = "inferring"
            self.orchestrator.set_module_state("echo", "active", f"Analyzing {channel} audio")
            results = self.runtime.infer_audio_windows(windows, sample_rate)
            fusion = fuse_authenticity(results, "audio")
            self.live_status["audio"] = fusion.label
            self.emit_threadsafe(
                {
                    "type": "audio_status",
                    "fusion": fusion.as_dict(),
                    "channel": channel,
                    "waveform_bins": waveform_bins,
                    "scope": gate["scope"],
                    "alerts_suppressed": not gate["alerts_enabled"],
                    "ts": ts,
                }
            )
            self.bus.publish(
                CoreEvent(
                    topic="echo.audio_evaluated",
                    module="echo",
                    source_id=source_id,
                    source_scope=gate["scope"],
                    payload={
                        "channel": channel,
                        "label": fusion.label,
                        "agreement": fusion.agreement,
                        "successful_inferences": fusion.successful_inferences,
                        "alerts_enabled": gate["alerts_enabled"],
                    },
                )
            )
            if fusion.label == "concerning_evidence":
                self.vault.save_analysis_record(
                    module="echo",
                    source_id=source_id,
                    source_scope=gate["scope"],
                    summary={**fusion.as_dict(), "channel": channel},
                )
                severity = "caution" if gate["alerts_enabled"] else "informational"
                title = (
                    "Audio authenticity concern"
                    if gate["alerts_enabled"]
                    else "Informational: Audio synthesis signal (analysis-only)"
                )
                self.record_alert(
                    AlertRecord(
                        ts=ts,
                        kind="audio",
                        severity=severity,
                        title=title,
                        message=fusion.explanation,
                        evidence=[],
                    )
                )
            if (
                gate["alerts_enabled"]
                and self.settings.transcription.enabled
                and self.registry.is_loaded("whisper_tiny_en")
            ):
                tr = self.runtime.transcribe(wave, sample_rate)
                text = tr.get("text") or ""
                item = self.transcripts.maybe_add(text, ts)
                if item:
                    risk = analyse_transcript(item.text)
                    preview = item.text if self.settings.privacy.transcript_preview else ""
                    self.live_status["financial"] = risk.severity if risk.alert else "clear"
                    self.emit_threadsafe(
                        {
                            "type": "transcript",
                            "text": preview,
                            "financial": risk.as_dict() | {"window_text": preview},
                            "ts": ts,
                        }
                    )
                    self.bus.publish(
                        CoreEvent(
                            topic="sense.transcript_assessed",
                            module="sense",
                            source_id=source_id,
                            source_scope=gate["scope"],
                            payload=risk.as_dict(),
                        )
                    )
                    if risk.alert:
                        self.record_alert(
                            AlertRecord(
                                ts=ts,
                                kind="financial",
                                severity=risk.severity,
                                title="Financial-risk indicator",
                                message=risk.reason,
                                evidence=[e.__dict__ for e in risk.evidence],
                                category=risk.categories[0] if risk.categories else None,
                            )
                        )

        threading.Thread(target=work, name="tw-audio-infer", daemon=True).start()


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    hub = Hub(settings)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        hub.bind_loop(asyncio.get_running_loop())
        hub.retention.ensure_root()
        hub.retention.expire_once()
        hub.retention.start_janitor()
        hub.runtime.resolve_device()
        yield
        if hub.monitor:
            hub.monitor.stop()
        hub.orchestrator.shutdown()
        hub.retention.stop_janitor()
        hub.retention.expire_once()
        hub.vault.close()

    app = FastAPI(title="Trustwire", version="0.1.0", lifespan=lifespan)
    app.state.hub = hub

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.app.allow_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["Content-Type", "X-Genjutsu-Session"],
    )

    @app.middleware("http")
    async def localhost_only(request, call_next):
        host = (request.client.host if request.client else "") or ""
        if host not in {"127.0.0.1", "::1", "localhost", "testclient"}:
            raise HTTPException(status_code=403, detail="Localhost only.")
        return await call_next(request)

    @app.get("/api/health")
    def health():
        return {"ok": True, "name": "Trustwire", "bind": f"{settings.app.bind_host}:{settings.app.bind_port}"}

    @app.get("/api/status")
    def status():
        proc = psutil.Process()
        mem = proc.memory_info().rss
        cpu = proc.cpu_percent(interval=0.0)
        vm = psutil.virtual_memory()
        cards = hub.registry.list_cards()
        installed = sum(1 for c in cards if c["installed"])
        loaded = sum(1 for c in cards if c["loaded"])
        mon = hub.monitor.snapshot() if hub.monitor else {"active": False, "status": "idle"}
        return {
            "monitoring": mon,
            "monitoring_enabled": hub.scope.monitoring_enabled(),
            "active_source_scope": hub.active_source_scope,
            "live_status": hub.live_status,
            "models": {"installed": installed, "loaded": loaded, "total": len(cards)},
            "resources": {
                "process_rss_mb": round(mem / 1024 / 1024, 1),
                "process_cpu_percent": cpu,
                "system_ram_percent": vm.percent,
                "device": hub.runtime._device,
            },
            "privacy": {
                "max_retention_seconds": settings.privacy.max_retention_seconds,
                "temp_dir": str(hub.retention.root),
                "transcript_preview": settings.privacy.transcript_preview,
                "local_processing": True,
                "dpapi_active": hub.vault.crypto.dpapi_active,
            },
            "alerts_mute": settings.alerts.mute,
            "low_resource_mode": settings.media.low_resource_mode,
        }

    @app.get("/api/models")
    def models():
        return {"models": hub.registry.list_cards()}

    @app.post("/api/models/load")
    def load_model(body: LoadModelBody):
        if body.model_id not in hub.registry.cards:
            raise HTTPException(404, "Unknown model.")
        try:
            info = hub.runtime.load(body.model_id)
        except Exception as exc:  # noqa: BLE001
            hub.registry.mark_error(body.model_id, str(exc))
            raise HTTPException(400, str(exc)) from exc
        return {"ok": True, **info, "model": hub.registry.get(body.model_id).as_dict()}

    @app.get("/api/capture/sources")
    def capture_sources():
        ctrl = hub.monitor or MonitorController()
        return ctrl.list_sources()

    @app.post("/api/monitor/start")
    def monitor_start(body: StartMonitorBody):
        if not body.acknowledged:
            raise HTTPException(
                400,
                "Confirm that Genjutsu may capture the selected display/window and system audio loopback.",
            )
        if hub.monitor and hub.monitor.active:
            raise HTTPException(409, "Monitoring already on.")
        probe_ctrl = hub.monitor or MonitorController()
        sources = probe_ctrl.list_sources()
        chosen = None
        for item in sources["monitors"] + sources["windows"]:
            if item["id"] == body.source_id:
                chosen = item
                break
        if chosen is None:
            raise HTTPException(400, "Unknown capture source.")
        if body.scope is not None:
            hub.scope.set_source_policy(
                source_id=chosen["id"],
                source_type=chosen.get("kind", "window"),
                label=chosen.get("title", chosen["id"]),
                scope=body.scope,
                process_name=chosen.get("process_name"),
                window_title=chosen.get("title"),
                video_capture_allowed=body.video_capture_allowed,
                audio_capture_allowed=body.audio_capture_allowed,
                mic_capture_allowed=body.include_mic,
            )
        if body.enable_monitoring:
            hub.scope.set_monitoring_enabled(True)
        gate = hub.scope.evaluate_capture(
            chosen["id"],
            source_type=chosen.get("kind", "window"),
            process_name=chosen.get("process_name"),
            require_mic=body.include_mic,
        )
        if not gate["allowed"]:
            raise HTTPException(403, gate["reason"])
        hub.active_source_id = chosen["id"]
        hub.active_process_name = chosen.get("process_name")
        hub.active_source_scope = gate["scope"]
        hub.monitor = MonitorController(
            on_frame=hub.on_frame,
            on_audio=hub.on_audio,
            on_mic_audio=hub.on_mic_audio,
            capture_mic=gate["mic_allowed"],
            frame_interval_ms=settings.capture.frame_interval_ms,
            audio_chunk_seconds=settings.capture.audio_chunk_seconds,
            sample_rate=settings.media.audio_sample_rate,
        )
        result = hub.monitor.start(body.source_id)
        if not result.get("ok"):
            hub.active_source_id = None
            hub.active_process_name = None
            hub.active_source_scope = None
            raise HTTPException(400, result.get("error") or "Unable to start capture.")
        hub.orchestrator.set_module_state("vision", "active", f"Capturing {chosen['title']}")
        hub.orchestrator.set_module_state("echo", "active", f"Audio scope {gate['scope']}")
        hub.emit_threadsafe({"type": "monitor", "snapshot": hub.monitor.snapshot()})
        return {**result, "scope": gate["scope"], "alerts_enabled": gate["alerts_enabled"], "browser_limitation": gate["browser_limitation"]}

    @app.post("/api/monitor/stop")
    def monitor_stop():
        if hub.monitor:
            hub.monitor.stop()
        hub.active_source_id = None
        hub.active_process_name = None
        hub.active_source_scope = None
        hub.live_status = {"video": "idle", "audio": "idle", "financial": "idle"}
        hub.orchestrator.set_module_state("vision", "idle", "Stopped")
        hub.orchestrator.set_module_state("echo", "idle", "Stopped")
        hub.retention.expire_once()
        hub.emit_threadsafe({"type": "monitor", "snapshot": {"active": False, "status": "idle"}})
        return {"ok": True}

    @app.post("/api/analyze")
    async def analyze(
        file: Annotated[UploadFile, File()],
        source_scope: Annotated[str, Form()] = "analysis_only",
    ):
        suffix = Path(file.filename or "upload.bin").suffix
        tmp_path: Path | None = None
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=suffix, dir=hub.retention.ensure_root()) as tmp:
                while True:
                    chunk = await file.read(1024 * 1024)
                    if not chunk:
                        break
                    tmp.write(chunk)
                tmp_path = Path(tmp.name)
            result = hub.pipeline.analyse_file(tmp_path, file.filename or tmp_path.name)
            module = "echo" if result.get("kind") == "audio" else "vision"
            rec = hub.vault.save_analysis_record(
                module=module,
                source_id=f"upload:{result.get('filename')}",
                source_scope=source_scope,
                media_sha256=result.get("media_sha256"),
                summary={
                    "filename": result.get("filename"),
                    "kind": result.get("kind"),
                    "overall": result.get("overall"),
                    "video": result.get("video"),
                    "audio": result.get("audio"),
                },
            )
            result["record_id"] = rec["id"]
            result["source_scope"] = source_scope
            hub.bus.publish(
                CoreEvent(
                    topic=f"{module}.file_analyzed",
                    module=module,
                    source_id=f"upload:{result.get('filename')}",
                    source_scope=source_scope,
                    payload={"record_id": rec["id"], "overall": result.get("overall")},
                )
            )
        except MediaValidationError as exc:
            raise HTTPException(400, str(exc)) from exc
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(500, f"Analysis failed: {exc}") from exc
        finally:
            if tmp_path is not None:
                try:
                    tmp_path.unlink(missing_ok=True)
                except Exception:
                    pass
        return result

    @app.get("/api/alerts")
    def alerts(limit: int = 100):
        return {"alerts": hub.store.recent(limit=min(limit, 500))}

    @app.post("/api/privacy/clear-temp")
    def clear_temp():
        hub.retention.clear_all()
        return {"ok": True}

    @app.post("/api/privacy/clear-events")
    def clear_events():
        hub.store.clear_events()
        return {"ok": True}

    @app.get("/api/settings")
    def get_settings():
        return {
            "transcript_preview": settings.privacy.transcript_preview,
            "mute": settings.alerts.mute,
            "sound_enabled": settings.alerts.sound_enabled,
            "low_resource_mode": settings.media.low_resource_mode,
            "max_retention_seconds": settings.privacy.max_retention_seconds,
        }

    @app.put("/api/settings")
    def put_settings(patch: SettingsPatch):
        if patch.transcript_preview is not None:
            settings.privacy.transcript_preview = patch.transcript_preview
        if patch.mute is not None:
            settings.alerts.mute = patch.mute
        if patch.sound_enabled is not None:
            settings.alerts.sound_enabled = patch.sound_enabled
        if patch.low_resource_mode is not None:
            settings.media.low_resource_mode = patch.low_resource_mode
        return get_settings()

    @app.post("/api/financial/preview")
    def financial_preview(payload: dict):
        text = str(payload.get("text") or "")
        return analyse_transcript(text).as_dict()

    @app.websocket("/ws")
    async def ws_endpoint(ws: WebSocket):
        await ws.accept()
        hub.clients.add(ws)
        try:
            await ws.send_text(json.dumps({"type": "hello", "status": status()}))
            while True:
                await ws.receive_text()
        except WebSocketDisconnect:
            hub.clients.discard(ws)
        except Exception:
            hub.clients.discard(ws)

    app.include_router(build_core_vault_router(hub))
    app.include_router(build_cadence_router(hub))
    app.include_router(build_sentinel_router(hub))
    app.include_router(build_shield_router(hub))
    app.include_router(build_mirage_router(hub))

    frontend_dist = ROOT / "frontend" / "dist"
    if frontend_dist.exists():
        assets_dir = frontend_dist / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}")
        def spa(full_path: str):
            if full_path.startswith("api/") or full_path == "api":
                raise HTTPException(404)
            candidate = (frontend_dist / full_path).resolve()
            if full_path and str(candidate).startswith(str(frontend_dist.resolve())) and candidate.is_file():
                return FileResponse(candidate)
            index = frontend_dist / "index.html"
            if index.exists():
                return FileResponse(index)
            raise HTTPException(404)

    return app
