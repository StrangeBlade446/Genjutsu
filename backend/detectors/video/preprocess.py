from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np

try:
    import cv2
except ImportError:  # pragma: no cover
    cv2 = None


@lru_cache(maxsize=4)
def _get_cascade(filename: str):
    if cv2 is None:
        return None
    cascade_path = Path(cv2.data.haarcascades) / filename
    if not cascade_path.exists():
        return None
    det = cv2.CascadeClassifier(str(cascade_path))
    return det if not det.empty() else None


def sample_video_frames(
    path: Path,
    *,
    max_frames: int = 24,
    target_fps: float = 1.0,
) -> tuple[list[np.ndarray], dict]:
    if cv2 is None:
        raise RuntimeError("OpenCV is not installed.")
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise RuntimeError("Unable to open video.")
    native_fps = cap.get(cv2.CAP_PROP_FPS) or 0
    frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    interval = 1
    if native_fps > 0 and target_fps > 0:
        interval = max(1, int(round(native_fps / target_fps)))
    frames: list[np.ndarray] = []
    index = 0
    while len(frames) < max_frames:
        ok, frame = cap.read()
        if not ok:
            break
        if index % interval == 0:
            frames.append(frame)
        index += 1
    cap.release()
    meta = {
        "native_fps": native_fps,
        "frame_count": frame_count,
        "sampled": len(frames),
        "interval": interval,
    }
    return frames, meta


def detect_faces_bgr(frame: np.ndarray, max_faces: int = 4) -> list[dict[str, Any]]:
    """Detect faces in a BGR frame and return crops with bounding boxes, largest first."""
    if cv2 is None or frame is None or frame.size == 0:
        return []
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    faces = ()
    for name in ("haarcascade_frontalface_default.xml", "haarcascade_frontalface_alt2.xml"):
        detector = _get_cascade(name)
        if detector is None:
            continue
        found = detector.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(48, 48))
        if len(found) > 0:
            faces = found
            break
    if len(faces) == 0:
        return []
    ordered = sorted(faces, key=lambda f: int(f[2]) * int(f[3]), reverse=True)[:max_faces]
    results: list[dict[str, Any]] = []
    h_img, w_img = frame.shape[:2]
    for x, y, w, h in ordered:
        x, y, w, h = int(x), int(y), int(w), int(h)
        pad = int(0.15 * max(w, h))
        x0 = max(0, x - pad)
        y0 = max(0, y - pad)
        x1 = min(w_img, x + w + pad)
        y1 = min(h_img, y + h + pad)
        crop = frame[y0:y1, x0:x1]
        if crop.size > 0:
            results.append({"box": [x0, y0, x1, y1], "crop": crop})
    return results


def detect_face_bgr(frame: np.ndarray) -> np.ndarray | None:
    faces = detect_faces_bgr(frame, max_faces=1)
    return faces[0]["crop"] if faces else None


def bgr_to_rgb_resized(frame: np.ndarray, size: int) -> np.ndarray:
    if cv2 is None:
        raise RuntimeError("OpenCV is not installed.")
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    return cv2.resize(rgb, (size, size), interpolation=cv2.INTER_AREA)


def temporal_anomaly_score(frames_bgr: list[np.ndarray]) -> tuple[float | None, str, int]:
    """Heuristic flicker/optical-flow score on face crops. Not a pretrained model."""
    if cv2 is None:
        return None, "OpenCV missing", 0
    crops = []
    for frame in frames_bgr:
        crop = detect_face_bgr(frame)
        if crop is None:
            continue
        gray = cv2.cvtColor(cv2.resize(crop, (128, 128)), cv2.COLOR_BGR2GRAY)
        crops.append(gray.astype(np.float32) / 255.0)
    if len(crops) < 3:
        return None, "Fewer than 3 face crops; temporal check skipped.", len(crops)
    diffs = []
    flows = []
    for a, b in zip(crops, crops[1:], strict=False):
        diffs.append(float(np.mean(np.abs(a - b))))
        flow = cv2.calcOpticalFlowFarneback(
            (a * 255).astype(np.uint8),
            (b * 255).astype(np.uint8),
            None,
            0.5,
            3,
            15,
            3,
            5,
            1.2,
            0,
        )
        mag = np.sqrt(flow[..., 0] ** 2 + flow[..., 1] ** 2)
        flows.append(float(np.mean(mag)))
    flicker = float(np.mean(diffs))
    flow_mag = float(np.mean(flows)) if flows else 0.0
    # Normalise loosely; values are not probabilities.
    score = min(1.0, (flicker / 0.12) * 0.5 + (flow_mag / 4.0) * 0.5)
    detail = f"mean_flicker={flicker:.4f} mean_flow={flow_mag:.4f} (heuristic)"
    return score, detail, len(crops)
