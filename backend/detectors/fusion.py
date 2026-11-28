from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Literal

Decision = Literal[
    "no_concerning_evidence",
    "concerning_evidence",
    "unable_to_determine",
    "disagreement",
]


@dataclass
class DetectorResult:
    model_id: str
    status: Literal["ok", "unavailable", "failed", "skipped"]
    decision: Decision | None = None
    raw_score: float | None = None
    score_orientation: str | None = None
    threshold: float | None = None
    frames_or_windows: int = 0
    detail: str = ""
    error: str | None = None
    latency_ms: float | None = None
    segments: list[dict[str, Any]] = field(default_factory=list)

    def as_dict(self) -> dict[str, Any]:
        return {
            "model_id": self.model_id,
            "status": self.status,
            "decision": self.decision,
            "raw_score": self.raw_score,
            "score_orientation": self.score_orientation,
            "threshold": self.threshold,
            "frames_or_windows": self.frames_or_windows,
            "detail": self.detail,
            "error": self.error,
            "latency_ms": self.latency_ms,
            "segments": self.segments,
        }


@dataclass
class FusionResult:
    label: Decision
    successful_inferences: int
    unavailable: list[str] = field(default_factory=list)
    failed: list[str] = field(default_factory=list)
    agreement: str = ""
    explanation: str = ""
    results: list[DetectorResult] = field(default_factory=list)

    def as_dict(self) -> dict[str, Any]:
        return {
            "label": self.label,
            "successful_inferences": self.successful_inferences,
            "unavailable": self.unavailable,
            "failed": self.failed,
            "agreement": self.agreement,
            "explanation": self.explanation,
            "results": [r.as_dict() for r in self.results],
        }


def fuse_authenticity(results: list[DetectorResult], modality: str) -> FusionResult:
    """Combine detector outcomes without averaging incompatible scores.

    Each detector keeps its own threshold. Fusion is vote-based on decisions.
    Raw scores are never described as calibrated probabilities.
    """
    ok = [r for r in results if r.status == "ok" and r.decision]
    unavailable = [r.model_id for r in results if r.status == "unavailable"]
    failed = [r.model_id for r in results if r.status == "failed"]

    if not ok:
        return FusionResult(
            label="unable_to_determine",
            successful_inferences=0,
            unavailable=unavailable,
            failed=failed,
            agreement="none",
            explanation=(
                f"No {modality} detector completed inference. "
                "This is not an authenticity all-clear."
            ),
            results=results,
        )

    concern = [r for r in ok if r.decision == "concerning_evidence"]
    clean = [r for r in ok if r.decision == "no_concerning_evidence"]
    undetermined = [r for r in ok if r.decision == "unable_to_determine"]

    if concern and clean:
        label: Decision = "disagreement"
        agreement = "disagree"
        explanation = (
            f"{modality.capitalize()} detectors disagree "
            f"({len(concern)} concerning, {len(clean)} not concerning). "
            "Scores were not averaged."
        )
    elif concern:
        label = "concerning_evidence"
        agreement = "agree_concerning" if len(concern) > 1 else "single_detector"
        extra = " based on one detector" if len(ok) == 1 else f" ({len(concern)}/{len(ok)} detectors)"
        explanation = f"Concerning {modality} evidence{extra}. Scores are uncalibrated."
    elif clean and not undetermined:
        label = "no_concerning_evidence"
        agreement = "agree_clean" if len(clean) > 1 else "single_detector"
        extra = " based on one detector" if len(ok) == 1 else f" ({len(clean)} detectors)"
        explanation = (
            f"No concerning {modality} evidence from available detectors{extra}. "
            "This is not a guarantee of authenticity."
        )
    else:
        label = "unable_to_determine"
        agreement = "undetermined"
        explanation = f"Available {modality} detectors could not determine an outcome."

    return FusionResult(
        label=label,
        successful_inferences=len(ok),
        unavailable=unavailable,
        failed=failed,
        agreement=agreement,
        explanation=explanation,
        results=results,
    )
