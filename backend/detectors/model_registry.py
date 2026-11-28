from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

from backend.config import ROOT, Settings


def _hf_cache_roots(models_dir: Path) -> list[Path]:
    roots = [models_dir / "hub"]
    hf_hub_cache = os.environ.get("HF_HUB_CACHE")
    if hf_hub_cache:
        roots.append(Path(hf_hub_cache))
    hf_home = os.environ.get("HF_HOME")
    if hf_home:
        roots.append(Path(hf_home) / "hub")
    roots.append(Path.home() / ".cache" / "huggingface" / "hub")
    # Deduplicate preserving order
    seen: set[Path] = set()
    out: list[Path] = []
    for r in roots:
        resolved = r.expanduser()
        if resolved not in seen:
            seen.add(resolved)
            out.append(resolved)
    return out


def _snapshot_has_weights(repo_dir: Path, fmt: str) -> bool:
    snapshots = repo_dir / "snapshots"
    if not snapshots.exists():
        return False
    weight_globs = {
        "safetensors": ("*.safetensors",),
        "ctranslate2": ("model.bin", "*.bin"),
        "pth": ("*.pth", "*.pt", "*.bin"),
        "pickle-pth": ("*.pth", "*.pt"),
    }.get(fmt, ("*.safetensors", "*.bin", "*.pth", "*.onnx"))
    for snap in snapshots.iterdir():
        if not snap.is_dir():
            continue
        for pat in weight_globs:
            if any(snap.glob(pat)):
                return True
    return False


@dataclass
class ModelCard:
    id: str
    name: str
    version: str
    task: str
    architecture: str
    source_url: str
    checkpoint_id: str
    format: str
    licence: str
    datasets: str = ""
    input: dict[str, Any] = field(default_factory=dict)
    score: dict[str, Any] = field(default_factory=dict)
    hardware: dict[str, Any] = field(default_factory=dict)
    limitations: list[str] = field(default_factory=list)
    paper: str = ""
    code: str = ""
    installed: bool = False
    loaded: bool = False
    health: str = "unknown"
    last_error: str | None = None
    last_inference: str | None = None
    download_progress: float = 0.0
    device: str = "cpu"

    def as_dict(self) -> dict[str, Any]:
        modality_map = {
            "video_deepfake": "video",
            "audio_spoof": "audio",
            "transcription": "speech",
        }
        d = self.__dict__.copy()
        d["modality"] = modality_map.get(self.task, self.task)
        d["framework"] = self.architecture
        d["size_mb"] = int((self.hardware or {}).get("ram_mb") or 0)
        d["description"] = " ".join(self.limitations[:1]) if self.limitations else self.architecture
        d["error"] = self.last_error
        return d


class ModelRegistry:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.cards: dict[str, ModelCard] = {}
        self._loaders: dict[str, Any] = {}
        self._load_yaml()
        self.refresh_installed()

    def _load_yaml(self) -> None:
        path = ROOT / "configs" / "models.yaml"
        raw = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
        for item in raw.get("models", []):
            card = ModelCard(
                id=item["id"],
                name=item["name"],
                version=str(item.get("version", "")),
                task=item["task"],
                architecture=item.get("architecture", ""),
                source_url=item.get("source_url", ""),
                checkpoint_id=item.get("checkpoint_id", ""),
                format=item.get("format", ""),
                licence=item.get("licence", ""),
                datasets=item.get("datasets", ""),
                input=item.get("input") or {},
                score=item.get("score") or {},
                hardware=item.get("hardware") or {},
                limitations=item.get("limitations") or [],
                paper=item.get("paper", ""),
                code=item.get("code", ""),
            )
            self.cards[card.id] = card

    def refresh_installed(self) -> None:
        models_dir = self.settings.models_path()
        cache_roots = _hf_cache_roots(models_dir)
        for card in self.cards.values():
            if card.format in {"none", ""} or card.checkpoint_id == "none":
                card.installed = True
                card.health = "loaded" if card.loaded else "heuristic_ready"
                continue
            if str(card.checkpoint_id).startswith("local:"):
                local = ROOT / str(card.checkpoint_id).split("local:", 1)[1]
                card.installed = local.is_file()
                if card.loaded:
                    card.health = "loaded"
                elif card.last_error:
                    card.health = "error"
                else:
                    card.health = "installed_not_loaded" if card.installed else "weights_missing"
                continue

            slug = str(card.checkpoint_id).replace("/", "--")
            cached = False
            for hf_home in cache_roots:
                if not hf_home.exists():
                    continue
                for repo_dir in hf_home.glob(f"models--{slug}*"):
                    if repo_dir.is_dir() and _snapshot_has_weights(repo_dir, card.format):
                        cached = True
                        break
                if cached:
                    break

            explicit = models_dir / card.id
            if not cached and explicit.exists():
                cached = any(explicit.glob("*"))

            card.installed = cached
            if card.loaded:
                card.health = "loaded"
            elif card.last_error:
                card.health = "error"
            elif card.installed:
                card.health = "installed_not_loaded"
            else:
                card.health = "weights_missing"

    def list_cards(self) -> list[dict[str, Any]]:
        self.refresh_installed()
        return [c.as_dict() for c in self.cards.values()]

    def get(self, model_id: str) -> ModelCard:
        return self.cards[model_id]

    def mark_loaded(self, model_id: str, device: str) -> None:
        card = self.cards[model_id]
        card.loaded = True
        card.installed = True
        card.device = device
        card.health = "loaded"
        card.last_error = None
        self._loaders[model_id] = True

    def mark_error(self, model_id: str, error: str) -> None:
        card = self.cards[model_id]
        card.last_error = error
        card.health = "error"
        card.loaded = False

    def is_loaded(self, model_id: str) -> bool:
        return bool(self.cards.get(model_id) and self.cards[model_id].loaded)

    def loaded_ids(self, task: str | None = None) -> list[str]:
        out = []
        for card in self.cards.values():
            if not card.loaded:
                continue
            if task and card.task != task:
                continue
            out.append(card.id)
        return out
