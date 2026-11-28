from __future__ import annotations

import hashlib
import shutil
import time
import uuid
from pathlib import Path

import numpy as np

from backend.detectors.audio.preprocess import (
    extract_audio_with_ffmpeg,
    is_silence,
    load_mono_pcm,
    window_audio,
)
from backend.detectors.fusion import fuse_authenticity
from backend.detectors.video.preprocess import sample_video_frames
from backend.financial_risk.engine import analyse_transcript
from backend.media_probe import probe_media
from backend.state import AppState
from backend.uploads.validation import MediaValidationError, safe_job_filename, validate_upload


def run_analysis(state: AppState, src: Path, original_name: str) -> dict:
    started = time.perf_counter()
    job_id = uuid.uuid4().hex
    job_dir = state.retention.job_dir(job_id)

    frames: list[np.ndarray] = []
    frame_meta = {"sampled": 0}
    video_results = []
    audio_results = []
    transcript = {"status": "skipped", "text": "", "segments": []}
    financial = None
    audio_path = None

    try:
        dest = job_dir / safe_job_filename(original_name)
        shutil.copy2(src, dest)
        info = validate_upload(
            dest,
            max_bytes=state.settings.media.max_upload_bytes,
            original_name=original_name,
        )
        probe = probe_media(dest)
        if probe["duration_seconds"] > state.settings.media.max_duration_seconds:
            raise MediaValidationError(
                f"Duration {probe['duration_seconds']:.1f}s exceeds "
                f"{state.settings.media.max_duration_seconds}s limit."
            )

        if info["kind"] == "video":
            frames, frame_meta = sample_video_frames(
                dest,
                max_frames=state.settings.media.max_video_frames,
                target_fps=state.settings.media.video_sample_fps,
            )
            video_results = state.runtime.infer_video_frames(frames)
            if probe.get("has_audio"):
                audio_path = job_dir / "extracted.wav"
                extract_audio_with_ffmpeg(dest, audio_path, state.settings.media.audio_sample_rate)
        else:
            audio_path = dest

        wave = None
        audio_summary = None
        if audio_path and audio_path.exists():
            wave, sr = load_mono_pcm(audio_path, state.settings.media.audio_sample_rate)
            audio_summary = _summarize_audio_wave(wave, sr)
            windows = [] if is_silence(wave) else window_audio(
                wave, sr, state.settings.media.audio_window_seconds
            )
            audio_results = state.runtime.infer_audio_windows(windows, sr)
            if state.settings.transcription.enabled and wave is not None and not is_silence(wave):
                transcript = state.runtime.transcribe(wave, sr)
                if transcript.get("status") == "ok" and transcript.get("text"):
                    financial = analyse_transcript(transcript["text"]).as_dict()
                    if not state.settings.privacy.transcript_preview:
                        transcript = {
                            "status": "ok",
                            "text": "",
                            "segments": [],
                            "detail": "Transcript preview disabled in privacy settings.",
                        }

        video_fusion = fuse_authenticity(video_results, "video") if video_results else None
        audio_fusion = fuse_authenticity(audio_results, "audio") if audio_results else None

        overall = _overall(video_fusion, audio_fusion, financial)
        elapsed = time.perf_counter() - started
        media_sha256 = _file_sha256(dest)
        return {
            "job_id": job_id,
            "filename": info["filename"],
            "kind": info["kind"],
            "size_bytes": info["size_bytes"],
            "media_sha256": media_sha256,
            "duration_seconds": probe["duration_seconds"],
            "analysis_seconds": round(elapsed, 3),
            "frames_analysed": int(frame_meta.get("sampled") or 0),
            "frame_meta": frame_meta,
            "audio_summary": audio_summary,
            "overall": overall,
            "video": video_fusion.as_dict() if video_fusion else None,
            "audio": audio_fusion.as_dict() if audio_fusion else None,
            "financial": financial,
            "transcript": transcript,
            "limitations": [
                "Scores are uncalibrated and are not probabilities.",
                "Missing detectors are reported as unavailable, not authentic.",
                "Screen or file analysis is not a forensic guarantee.",
            ],
            "recommended_steps": [
                "Verify the speaker through a known channel.",
                "Do not share OTP, PIN, or passwords.",
                "Treat disagreement between models as unresolved.",
            ],
        }
    finally:
        shutil.rmtree(job_dir, ignore_errors=True)


def _file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _summarize_audio_wave(wave: np.ndarray, sample_rate: int, bin_count: int = 64) -> dict:
    if wave.size == 0 or sample_rate <= 0:
        return {"duration_sec": 0.0, "sample_rate": sample_rate, "rms": 0.0, "peak_db": -96.0, "bins": []}
    arr = np.asarray(wave, dtype=np.float32).reshape(-1)
    rms = float(np.sqrt(np.mean(np.square(arr))))
    peak = float(np.max(np.abs(arr)))
    peak_db = float(20.0 * np.log10(max(peak, 1e-5)))
    step = max(1, len(arr) // bin_count)
    bins: list[float] = []
    for idx in range(0, len(arr), step):
        seg = arr[idx : idx + step]
        if seg.size:
            bins.append(round(float(np.max(np.abs(seg))), 4))
        if len(bins) >= bin_count:
            break
    return {
        "duration_sec": round(float(len(arr) / sample_rate), 3),
        "sample_rate": int(sample_rate),
        "rms": round(rms, 4),
        "peak_db": round(peak_db, 2),
        "bins": bins,
    }


def _overall(video_fusion, audio_fusion, financial) -> dict:
    parts = []
    if video_fusion and video_fusion.label == "concerning_evidence":
        parts.append("video")
    if audio_fusion and audio_fusion.label == "concerning_evidence":
        parts.append("audio")
    if financial and financial.get("alert"):
        parts.append("financial")
    unable = []
    if video_fusion and video_fusion.label == "unable_to_determine":
        unable.append("video")
    if audio_fusion and audio_fusion.label == "unable_to_determine":
        unable.append("audio")
    if parts:
        label = "concerning_evidence"
        summary = "Concerning evidence in: " + ", ".join(parts)
    elif unable and not (
        (video_fusion and video_fusion.label == "no_concerning_evidence")
        or (audio_fusion and audio_fusion.label == "no_concerning_evidence")
        or (financial and not financial.get("alert"))
    ):
        label = "unable_to_determine"
        summary = "Unable to determine; detectors missing or failed. Not an authenticity all-clear."
    elif unable and not parts:
        # Some modality undetermined; if others are clean, still distinguish.
        if (video_fusion is None or video_fusion.label in {"no_concerning_evidence", "unable_to_determine"}) and (
            audio_fusion is None or audio_fusion.label in {"no_concerning_evidence", "unable_to_determine"}
        ):
            if (
                (video_fusion and video_fusion.label == "no_concerning_evidence")
                or (audio_fusion and audio_fusion.label == "no_concerning_evidence")
            ):
                label = "no_concerning_evidence"
                summary = (
                    "No concerning evidence from detectors that ran. "
                    "Unavailable detectors are listed separately. Not a guarantee of authenticity."
                )
            else:
                label = "unable_to_determine"
                summary = "Unable to determine from available detectors."
        else:
            label = "unable_to_determine"
            summary = "Unable to determine."
    else:
        label = "no_concerning_evidence"
        summary = (
            "No concerning evidence detected by available engines. "
            "This is not a determination of authenticity."
        )
    return {"label": label, "summary": summary}


class AnalysisPipeline:
    def __init__(self, settings, runtime, retention):
        self.settings = settings
        self.runtime = runtime
        self.retention = retention

    def analyse_file(self, src: Path, original_name: str) -> dict:
        from backend.state import build_state

        state = build_state(self.settings)
        state.runtime = self.runtime
        state.retention = self.retention
        return run_analysis(state, src, original_name)
