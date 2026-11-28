from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent.parent


class AppConfig(BaseModel):
    name: str = "Trustwire"
    bind_host: str = "127.0.0.1"
    bind_port: int = 8765
    allow_origins: list[str] = Field(default_factory=list)


class PrivacyConfig(BaseModel):
    max_retention_seconds: int = 900
    temp_dir: str = "tmp/trustwire"
    store_transcripts: bool = False
    transcript_preview: bool = False
    event_history_limit: int = 200


class MediaConfig(BaseModel):
    max_upload_bytes: int = 524288000
    max_duration_seconds: int = 600
    video_sample_fps: float = 1.0
    max_video_frames: int = 24
    audio_sample_rate: int = 16000
    audio_window_seconds: float = 4.0
    low_resource_mode: bool = True


class CaptureConfig(BaseModel):
    preview_enabled: bool = False
    frame_interval_ms: int = 750
    audio_chunk_seconds: float = 4.0


class TranscriptionConfig(BaseModel):
    enabled: bool = True
    engine: str = "faster-whisper"
    model_size: str = "tiny"
    language: str = "en"


class AlertConfig(BaseModel):
    sound_enabled: bool = True
    mute: bool = False
    cooldown_seconds: int = 20
    notify_on_critical: bool = True


class ModelsConfig(BaseModel):
    auto_download: bool = False
    auto_load: bool = False
    device: str = "auto"
    directory: str = "models"


class VaultConfig(BaseModel):
    directory: str = "vault_data"
    encrypt_profiles: bool = True
    max_temp_retention_seconds: int = Field(default=900, ge=30, le=900)


class Settings(BaseModel):
    app: AppConfig = Field(default_factory=AppConfig)
    privacy: PrivacyConfig = Field(default_factory=PrivacyConfig)
    media: MediaConfig = Field(default_factory=MediaConfig)
    capture: CaptureConfig = Field(default_factory=CaptureConfig)
    transcription: TranscriptionConfig = Field(default_factory=TranscriptionConfig)
    alerts: AlertConfig = Field(default_factory=AlertConfig)
    models: ModelsConfig = Field(default_factory=ModelsConfig)
    vault: VaultConfig = Field(default_factory=VaultConfig)

    def temp_path(self) -> Path:
        path = Path(self.privacy.temp_dir)
        if not path.is_absolute():
            path = ROOT / path
        return path

    def vault_path(self) -> Path:
        path = Path(self.vault.directory)
        if not path.is_absolute():
            path = ROOT / path
        return path

    def models_path(self) -> Path:
        path = Path(self.models.directory)
        if not path.is_absolute():
            path = ROOT / path
        return path


def _deep_merge(base: dict[str, Any], override: dict[str, Any]) -> dict[str, Any]:
    out = dict(base)
    for key, value in override.items():
        if isinstance(value, dict) and isinstance(out.get(key), dict):
            out[key] = _deep_merge(out[key], value)
        else:
            out[key] = value
    return out


def load_settings(path: Path | None = None) -> Settings:
    cfg_path = path or (ROOT / "configs" / "default.yaml")
    data: dict[str, Any] = {}
    if cfg_path.exists():
        loaded = yaml.safe_load(cfg_path.read_text(encoding="utf-8")) or {}
        if not isinstance(loaded, dict):
            raise ValueError(f"Config {cfg_path} must be a mapping")
        data = loaded
    local = ROOT / "configs" / "local.yaml"
    if local.exists():
        extra = yaml.safe_load(local.read_text(encoding="utf-8")) or {}
        if isinstance(extra, dict):
            data = _deep_merge(data, extra)
    return Settings.model_validate(data)
