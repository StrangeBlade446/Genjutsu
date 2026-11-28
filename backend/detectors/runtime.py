from __future__ import annotations

import threading
import time
from typing import Any

import numpy as np

from backend.detectors.audio.preprocess import pad_or_trim, resample_linear
from backend.detectors.fusion import DetectorResult
from backend.detectors.model_registry import ModelRegistry
from backend.detectors.video.preprocess import (
    bgr_to_rgb_resized,
    detect_faces_bgr,
    temporal_anomaly_score,
)


class InferenceRuntime:
    """Lazy loaders. Missing weights never produce simulated scores."""

    def __init__(self, registry: ModelRegistry, device: str = "auto") -> None:
        self.registry = registry
        self.device_pref = device
        self._models: dict[str, Any] = {}
        self._lock = threading.Lock()
        self._torch = None
        self._device = "cpu"

    def resolve_device(self) -> str:
        try:
            import torch

            self._torch = torch
            if self.device_pref == "cpu":
                self._device = "cpu"
            elif torch.cuda.is_available() and self.device_pref in {"auto", "cuda"}:
                self._device = "cuda"
            else:
                self._device = "cpu"
        except Exception:  # noqa: BLE001
            self._device = "cpu"
        return self._device

    def load(self, model_id: str) -> dict:
        with self._lock:
            if model_id == "temporal_face_consistency":
                self.registry.mark_loaded(model_id, "cpu")
                return {"ok": True, "device": "cpu"}
            if model_id == "xception_ffpp":
                self.registry.mark_error(
                    model_id,
                    "FaceForensics++ Xception checkpoint is not bundled. Place a compatible "
                    "state_dict at models/xception_ffpp.pth to enable this detector.",
                )
                raise FileNotFoundError("xception_ffpp weights missing")
            device = self.resolve_device()
            if model_id in {"vit_deepfake_v2", "vit_real_vs_fake"}:
                self._load_vit(model_id, device)
            elif model_id in {"wav2vec2_deepfake_v2", "wav2vec2_xlsr_asvspoof"}:
                self._load_wav2vec(model_id, device)
            elif model_id == "aasist_asvspoof2019":
                raise RuntimeError(
                    "AASIST architecture+checkpoint pairing is registered but not loaded in this "
                    "MVP until the official MIT AASIST module is vendored and keys verified. "
                    "Use wav2vec2_deepfake_v2 instead."
                )
            elif model_id == "whisper_tiny_en":
                self._load_whisper(device)
            else:
                raise KeyError(model_id)
            self.registry.mark_loaded(model_id, device)
            return {"ok": True, "device": device}

    def _load_vit(self, model_id: str, device: str) -> None:
        from transformers import AutoImageProcessor, AutoModelForImageClassification

        card = self.registry.get(model_id)
        repo = card.checkpoint_id
        processor = AutoImageProcessor.from_pretrained(repo, local_files_only=self._local_only())
        model = AutoModelForImageClassification.from_pretrained(
            repo,
            local_files_only=self._local_only(),
            trust_remote_code=False,
        )
        model.eval()
        model.to(device)
        self._models[model_id] = {"processor": processor, "model": model, "device": device}

    def _load_wav2vec(self, model_id: str, device: str) -> None:
        from transformers import AutoFeatureExtractor, AutoModelForAudioClassification

        card = self.registry.get(model_id)
        repo = card.checkpoint_id
        extractor = AutoFeatureExtractor.from_pretrained(repo, local_files_only=self._local_only())
        model = AutoModelForAudioClassification.from_pretrained(
            repo,
            local_files_only=self._local_only(),
            trust_remote_code=False,
        )
        model.eval()
        model.to(device)
        self._models[model_id] = {"extractor": extractor, "model": model, "device": device}

    def _load_whisper(self, device: str) -> None:
        from faster_whisper import WhisperModel

        compute = "float16" if device == "cuda" else "int8"
        model = WhisperModel("tiny", device=device, compute_type=compute)
        self._models["whisper_tiny_en"] = {"model": model, "device": device}

    def _local_only(self) -> bool:
        return not self.registry.settings.models.auto_download

    def infer_video_frames(self, frames_bgr: list[np.ndarray]) -> list[DetectorResult]:
        results: list[DetectorResult] = []
        for model_id in ("vit_deepfake_v2", "vit_real_vs_fake"):
            results.append(self._infer_vit_frames(model_id, frames_bgr))
        results.append(self._infer_temporal(frames_bgr))
        xcept = self.registry.get("xception_ffpp")
        results.append(
            DetectorResult(
                model_id="xception_ffpp",
                status="unavailable",
                decision="unable_to_determine",
                detail=xcept.last_error
                or "Optional FaceForensics++ Xception weights not installed.",
            )
        )
        return results

    def _infer_vit_frames(self, model_id: str, frames_bgr: list[np.ndarray]) -> DetectorResult:
        card = self.registry.get(model_id)
        if not card.loaded or model_id not in self._models:
            return DetectorResult(
                model_id=model_id,
                status="unavailable",
                decision="unable_to_determine",
                detail="Weights not loaded. Open Models & Performance to download/load.",
            )
        if not frames_bgr:
            return DetectorResult(
                model_id=model_id,
                status="failed",
                decision="unable_to_determine",
                error="No frames to analyse.",
            )
        try:
            import torch
            from PIL import Image

            started = time.perf_counter()
            non_blank = [f for f in frames_bgr if f is not None and f.size > 0 and float(np.std(f)) >= 2.0]
            if not non_blank:
                return DetectorResult(
                    model_id=model_id,
                    status="ok",
                    decision="unable_to_determine",
                    frames_or_windows=len(frames_bgr),
                    detail="Blank or uniform frames; no visual content to evaluate.",
                    latency_ms=round((time.perf_counter() - started) * 1000.0, 2),
                )

            bundle = self._models[model_id]
            processor = bundle["processor"]
            model = bundle["model"]
            device = bundle["device"]
            size = int((card.input.get("size") or [224, 224])[0])
            fake_scores: list[float] = []
            frame_segments: list[dict[str, Any]] = []
            total_faces = 0
            used = 0
            for idx, frame in enumerate(non_blank):
                faces = detect_faces_bgr(frame, max_faces=3)
                total_faces += len(faces)
                if faces:
                    face_scores: list[float] = []
                    face_boxes: list[list[int]] = []
                    for f in faces:
                        rgb = bgr_to_rgb_resized(f["crop"], size)
                        image = Image.fromarray(rgb)
                        inputs = processor(images=image, return_tensors="pt")
                        inputs = {k: v.to(device) for k, v in inputs.items()}
                        with torch.no_grad():
                            logits = model(**inputs).logits[0]
                            probs = torch.softmax(logits, dim=-1)
                        face_scores.append(_fake_class_score(model, probs))
                        face_boxes.append(f["box"])
                    frame_score = float(max(face_scores))
                    fake_scores.append(frame_score)
                    frame_segments.append(
                        {
                            "frame_index": idx,
                            "faces_detected": len(faces),
                            "face_boxes": face_boxes,
                            "face_scores": [round(s, 4) for s in face_scores],
                            "score": round(frame_score, 4),
                        }
                    )
                else:
                    rgb = bgr_to_rgb_resized(frame, size)
                    image = Image.fromarray(rgb)
                    inputs = processor(images=image, return_tensors="pt")
                    inputs = {k: v.to(device) for k, v in inputs.items()}
                    with torch.no_grad():
                        logits = model(**inputs).logits[0]
                        probs = torch.softmax(logits, dim=-1)
                    frame_score = _fake_class_score(model, probs)
                    fake_scores.append(frame_score)
                    frame_segments.append(
                        {
                            "frame_index": idx,
                            "faces_detected": 0,
                            "face_boxes": [],
                            "face_scores": [],
                            "score": round(frame_score, 4),
                        }
                    )
                used += 1
            mean_score = float(np.mean(fake_scores)) if fake_scores else None
            threshold = float(card.score.get("threshold", 0.65))
            latency_ms = round((time.perf_counter() - started) * 1000.0, 2)
            if mean_score is None:
                return DetectorResult(
                    model_id=model_id,
                    status="failed",
                    decision="unable_to_determine",
                    error="No scores produced.",
                )
            decision = (
                "concerning_evidence" if mean_score >= threshold else "no_concerning_evidence"
            )
            face_note = (
                f"{total_faces} face crops evaluated"
                if total_faces > 0
                else "no faces detected (evaluated full frames; lower reliability)"
            )
            card.last_inference = f"mean_fake_score={mean_score:.4f} frames={used} ({latency_ms:.0f}ms)"
            return DetectorResult(
                model_id=model_id,
                status="ok",
                decision=decision,
                raw_score=mean_score,
                score_orientation="fake_score",
                threshold=threshold,
                frames_or_windows=used,
                detail=(
                    f"Mean uncalibrated fake-class score {mean_score:.4f} over {used} frames; "
                    f"{face_note} (threshold {threshold}). Not a probability."
                ),
                latency_ms=latency_ms,
                segments=frame_segments,
            )
        except Exception as exc:  # noqa: BLE001
            self.registry.mark_error(model_id, str(exc))
            return DetectorResult(
                model_id=model_id,
                status="failed",
                decision="unable_to_determine",
                error=str(exc),
            )

    def _infer_temporal(self, frames_bgr: list[np.ndarray]) -> DetectorResult:
        score, detail, n = temporal_anomaly_score(frames_bgr)
        card = self.registry.get("temporal_face_consistency")
        threshold = float(card.score.get("threshold", 0.8))
        if score is None:
            return DetectorResult(
                model_id="temporal_face_consistency",
                status="ok",
                decision="unable_to_determine",
                frames_or_windows=n,
                detail=detail,
            )
        decision = "concerning_evidence" if score >= threshold else "no_concerning_evidence"
        return DetectorResult(
            model_id="temporal_face_consistency",
            status="ok",
            decision=decision,
            raw_score=score,
            score_orientation="anomaly_score",
            threshold=threshold,
            frames_or_windows=n,
            detail=detail,
        )

    def infer_audio_windows(self, windows: list[np.ndarray], sample_rate: int) -> list[DetectorResult]:
        results = [
            self._infer_wav2vec("wav2vec2_deepfake_v2", windows, sample_rate),
            self._infer_wav2vec("wav2vec2_xlsr_asvspoof", windows, sample_rate),
            DetectorResult(
                model_id="aasist_asvspoof2019",
                status="unavailable",
                decision="unable_to_determine",
                detail=(
                    "AASIST is documented in the registry (MIT, ASVspoof2019 LA) but the official "
                    "network definition is not loaded in this build. Checkpoint is not simulated."
                ),
            ),
        ]
        return results

    def _infer_wav2vec(
        self, model_id: str, windows: list[np.ndarray], sample_rate: int
    ) -> DetectorResult:
        card = self.registry.get(model_id)
        if self.registry.settings.media.low_resource_mode and model_id == "wav2vec2_xlsr_asvspoof":
            return DetectorResult(
                model_id=model_id,
                status="skipped",
                decision="unable_to_determine",
                detail="Skipped in low-resource mode (300M parameters).",
            )
        if not card.loaded or model_id not in self._models:
            return DetectorResult(
                model_id=model_id,
                status="unavailable",
                decision="unable_to_determine",
                detail="Weights not loaded.",
            )
        if not windows:
            return DetectorResult(
                model_id=model_id,
                status="failed",
                decision="unable_to_determine",
                error="No audio windows.",
            )
        try:
            import torch

            started = time.perf_counter()
            bundle = self._models[model_id]
            extractor = bundle["extractor"]
            model = bundle["model"]
            device = bundle["device"]
            target_sr = int(card.input.get("sample_rate", 16000))
            scores: list[float] = []
            segments: list[dict[str, Any]] = []
            win_sec = float(self.registry.settings.media.audio_window_seconds)
            hop_sec = win_sec / 2.0
            for idx, wave in enumerate(windows):
                arr = np.asarray(wave, dtype=np.float32).reshape(-1)
                if sample_rate != target_sr and arr.size > 0:
                    arr = resample_linear(arr, sample_rate, target_sr)
                # Ensure minimum receptive-field length (0.1s = 1600 samples at 16kHz)
                if arr.size < max(400, target_sr // 10):
                    arr = pad_or_trim(arr, max(400, target_sr // 10))
                inputs = extractor(
                    arr,
                    sampling_rate=target_sr,
                    return_tensors="pt",
                    padding=True,
                )
                inputs = {k: v.to(device) for k, v in inputs.items()}
                with torch.no_grad():
                    logits = model(**inputs).logits[0]
                    probs = torch.softmax(logits, dim=-1)
                sc = _fake_class_score(model, probs)
                scores.append(sc)
                start_s = round(idx * hop_sec, 2)
                end_s = round(start_s + (arr.size / float(target_sr)), 2)
                segments.append({"index": idx, "start_s": start_s, "end_s": end_s, "score": round(sc, 4)})
            mean_score = float(np.mean(scores))
            latency_ms = round((time.perf_counter() - started) * 1000.0, 2)
            threshold = float(card.score.get("threshold", 0.65))
            decision = (
                "concerning_evidence" if mean_score >= threshold else "no_concerning_evidence"
            )
            card.last_inference = f"mean_fake_score={mean_score:.4f} windows={len(windows)} ({latency_ms:.0f}ms)"
            return DetectorResult(
                model_id=model_id,
                status="ok",
                decision=decision,
                raw_score=mean_score,
                score_orientation="fake_score",
                threshold=threshold,
                frames_or_windows=len(windows),
                detail=(
                    f"Mean uncalibrated spoof-class score {mean_score:.4f} over {len(windows)} "
                    f"windows (threshold {threshold})."
                ),
                latency_ms=latency_ms,
                segments=segments,
            )
        except Exception as exc:  # noqa: BLE001
            self.registry.mark_error(model_id, str(exc))
            return DetectorResult(
                model_id=model_id,
                status="failed",
                decision="unable_to_determine",
                error=str(exc),
            )

    def transcribe(self, wave: np.ndarray, sample_rate: int) -> dict:
        if "whisper_tiny_en" not in self._models:
            return {
                "status": "unavailable",
                "text": "",
                "detail": "faster-whisper tiny is not loaded.",
            }
        try:
            model = self._models["whisper_tiny_en"]["model"]
            arr = np.asarray(wave, dtype=np.float32).reshape(-1)
            if sample_rate != 16000 and arr.size > 0:
                arr = resample_linear(arr, sample_rate, 16000)
            segments, info = model.transcribe(
                arr,
                language=self.registry.settings.transcription.language,
                vad_filter=True,
            )
            texts = []
            timed = []
            for seg in segments:
                texts.append(seg.text.strip())
                timed.append({"start": seg.start, "end": seg.end, "text": seg.text.strip()})
            return {
                "status": "ok",
                "text": " ".join(t for t in texts if t),
                "segments": timed,
                "language": getattr(info, "language", "en"),
            }
        except Exception as exc:  # noqa: BLE001
            return {"status": "failed", "text": "", "detail": str(exc)}


def _fake_class_score(model, probs) -> float:
    id2label = {int(k): str(v).lower() for k, v in getattr(model.config, "id2label", {}).items()}
    fake_idx = None
    real_idx = None
    for idx, label in id2label.items():
        if any(tok in label for tok in ("fake", "deepfake", "spoof", "synthetic", "generated")):
            fake_idx = idx
        if any(tok in label for tok in ("real", "bona", "authentic", "genuine", "realism")):
            real_idx = idx
    if fake_idx is not None:
        return float(probs[fake_idx].item())
    if real_idx is not None:
        return float(1.0 - probs[real_idx].item())
    if probs.numel() >= 2:
        return float(probs[-1].item())
    return float(probs[0].item())
