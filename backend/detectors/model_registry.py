from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

from backend.config import ROOT, Settings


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
        return self.__dict__.copy()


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
        hf_home = models_dir / "hub"
        for card in self.cards.values():
            if card.format in {"none", ""} or card.checkpoint_id == "none":
                card.installed = True
                card.health = "heuristic_ready" if not card.loaded else card.health
                continue
            if str(card.checkpoint_id).startswith("local:"):
                local = ROOT / str(card.checkpoint_id).split("local:", 1)[1]
                card.installed = local.is_file()
                card.health = "installed" if card.installed else "weights_missing"
                continue
            # Hugging Face cache snippet or explicit folder
            slug = str(card.checkpoint_id).replace("/", "--")
            cached = False
            if hf_home.exists():
                cached = any(hf_home.glob(f"models--{slug}*"))
            explicit = models_dir / card.id
            card.installed = cached or explicit.exists()
            if card.loaded:
                card.health = "loaded"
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
