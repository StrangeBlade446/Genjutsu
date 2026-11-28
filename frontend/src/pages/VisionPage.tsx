import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Eye,
  Upload,
  Play,
  Square,
  Monitor,
  ShieldCheck,
  AlertTriangle,
  BookmarkCheck,
  Info,
  Film,
  SkipBack,
  SkipForward,
  X,
  RotateCcw,
  Clock,
  Lock,
} from "lucide-react";
import {
  CaptureSource,
  MediaAnalysisResult,
  SourceScope,
  SystemStatus,
  analyzeMedia,
  approveFlaggedEvidence,
  startScopedMonitor,
  stopMonitor,
  triggerEmergencyStop,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";
import { resolveLiveChannelState, toneClasses } from "../utils/securityReadiness";

const SUPPORTED_VIDEO_EXTS = new Set(["mp4", "webm", "mov", "mkv", "avi", "m4v"]);

export function validateVideoFile(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const isVideoMime = file.type.startsWith("video/");
  if (!isVideoMime && !SUPPORTED_VIDEO_EXTS.has(ext)) {
    return `Unsupported format "${file.name}". Select a video file (MP4, WEBM, MOV, or MKV).`;
  }
  if (file.size === 0) {
    return `File "${file.name}" is empty (0 bytes).`;
  }
  return null;
}

export function formatMediaSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface VisionPageProps {
  status?: SystemStatus | null;
  sources?: CaptureSource[];
  videoFusion?: any;
  onRefresh?: () => void;
}

export const VisionPage: React.FC<VisionPageProps> = ({
  status = null,
  sources = [],
  videoFusion = null,
  onRefresh,
}) => {
  const [selectedSourceId, setSelectedSourceId] = useState("");
  const [scope, setScope] = useState<SourceScope>("analysis_only");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [browserLimitation, setBrowserLimitation] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [videoMeta, setVideoMeta] = useState<{
    duration: number;
    width: number;
    height: number;
  } | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<MediaAnalysisResult | null>(null);
  const [savedEvidence, setSavedEvidence] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      setVideoMeta(null);
      setCurrentTime(0);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const isRunning = Boolean(status?.monitoring?.active);
  const consentEnabled = Boolean(status?.monitoring_enabled);
  const liveVideo = resolveLiveChannelState(status?.live_status?.video, status);

  const acceptFile = useCallback((file: File | null | undefined) => {
    if (!file) return;
    const validationError = validateVideoFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setResult(null);
    setSavedEvidence(false);
    setSelectedFile(file);
  }, []);

  const clearSelectedFile = useCallback(() => {
    abortRef.current?.abort();
    setAnalyzing(false);
    setSelectedFile(null);
    setResult(null);
    setSavedEvidence(false);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const el = videoRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(el.duration || seconds, seconds));
    el.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const stepFrame = useCallback(
    (deltaSec: number) => {
      const el = videoRef.current;
      if (!el) return;
      el.pause();
      seekTo(el.currentTime + deltaSec);
    },
    [seekTo]
  );

  const handleStartLive = async () => {
    setBusy(true);
    setError(null);
    try {
      const target = selectedSourceId || sources[0]?.id || "monitor:0";
      const res = await startScopedMonitor({
        sourceId: target,
        scope,
        videoCaptureAllowed: true,
        audioCaptureAllowed: true,
        enableMonitoring: true,
      });
      setBrowserLimitation(res.browser_limitation || null);
      onRefresh?.();
    } catch (e: any) {
      setError(e.message || "Failed to start scoped screen capture.");
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyzeFile = async () => {
    if (!selectedFile) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAnalyzing(true);
    setError(null);
    setSavedEvidence(false);
    try {
      const res = await analyzeMedia(selectedFile, controller.signal);
      setResult(res);
    } catch (e: any) {
      if (e?.name === "AbortError") {
        setError("Video inspection cancelled by operator.");
      } else {
        setError(e?.message || "Video analysis failed.");
      }
    } finally {
      setAnalyzing(false);
      abortRef.current = null;
    }
  };

  const handleCancelAnalysis = () => {
    abortRef.current?.abort();
  };

  const handleApproveEvidence = async () => {
    if (!result?.record_id) return;
    try {
      await approveFlaggedEvidence(result.record_id, {
        module: "vision",
        filename: result.filename,
        media_sha256: result.media_sha256,
        video: result.video,
        overall: result.overall,
      });
      setSavedEvidence(true);
    } catch (e: any) {
      setError(e.message || "Failed to store evidence in Vault.");
    }
  };

  const overallLabel = result?.overall?.label || "";
  const isConcerning = overallLabel === "concerning_evidence";
  const isUncertain =
    overallLabel === "unable_to_determine" ||
    overallLabel === "disagreement" ||
    (result?.video?.unavailable?.length ?? 0) > 0 ||
    (result?.video?.failed?.length ?? 0) > 0;
  const suspiciousTimestamps = result?.video?.suspicious_timestamps || [];

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module A • Genjutsu Vision"
        title="Video Forensics"
        subtitle="Inspect video clips or monitor scoped displays and app windows for face-swap manipulation."
        monitoringActive={isRunning}
        onEmergencyStop={async () => {
          await triggerEmergencyStop();
          onRefresh?.();
        }}
      />

      {error && (
        <div
          role="alert"
          className="gj-card p-3.5 border-[var(--gj-crimson-solid)] bg-[var(--gj-crimson-soft)] text-xs font-medium text-[var(--gj-crimson)] flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {selectedFile && !analyzing && (
              <button
                type="button"
                onClick={handleAnalyzeFile}
                className="gj-btn-secondary"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="p-1 rounded hover:bg-black/20 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {browserLimitation && (
        <div className="gj-card p-3.5 border-[var(--gj-amber)] bg-[var(--gj-amber-soft)] text-xs text-[var(--gj-text)] flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[var(--gj-amber)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{browserLimitation}</span>
        </div>
      )}

      {/* Video-First Asymmetric Split: 7 cols Video Inspection Workspace, 5 cols Live Scoped Capture */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          aria-label="Uploaded Video Forensics Workspace"
          className="lg:col-span-7 gj-hud-panel p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="gj-section-title flex items-center gap-2">
              <Film className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>Video Inspection Stage</span>
            </h2>
            {selectedFile && (
              <span className="gj-meta tabular-nums">
                {selectedFile.name} • {formatMediaSize(selectedFile.size)}
                {videoMeta ? ` • ${videoMeta.width}×${videoMeta.height} • ${videoMeta.duration.toFixed(1)}s` : ""}
              </span>
            )}
          </div>

          {previewUrl ? (
            <div className="space-y-2.5">
              <div className="rounded-xl overflow-hidden border border-[var(--gj-border)] bg-black">
                <video
                  ref={videoRef}
                  controls
                  src={previewUrl}
                  onLoadedMetadata={(e) => {
                    const el = e.currentTarget;
                    setVideoMeta({
                      duration: el.duration || 0,
                      width: el.videoWidth || 0,
                      height: el.videoHeight || 0,
                    });
                  }}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  className="w-full max-h-[360px] object-contain"
                />
              </div>

              {/* Frame & Timestamp Step Controls */}
              <div className="gj-card-muted px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 font-mono tabular-nums text-[var(--gj-text-muted)]">
                  <Clock className="w-3.5 h-3.5 text-[var(--gj-crimson)]" aria-hidden="true" />
                  <span>Playhead: {currentTime.toFixed(2)}s</span>
                  {videoMeta && <span>/ {videoMeta.duration.toFixed(2)}s</span>}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepFrame(-1)}
                    className="gj-btn-secondary py-1 px-2.5 min-h-0"
                    title="Step back 1 second"
                  >
                    <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>-1s</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepFrame(-1 / 24)}
                    className="gj-btn-secondary py-1 px-2.5 min-h-0"
                    title="Step back 1 frame"
                  >
                    <span>-1f</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepFrame(1 / 24)}
                    className="gj-btn-secondary py-1 px-2.5 min-h-0"
                    title="Step forward 1 frame"
                  >
                    <span>+1f</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepFrame(1)}
                    className="gj-btn-secondary py-1 px-2.5 min-h-0"
                    title="Step forward 1 second"
                  >
                    <span>+1s</span>
                    <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                acceptFile(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                isDragging
                  ? "border-[var(--gj-crimson)] bg-[var(--gj-crimson-soft)]"
                  : "border-[var(--gj-border)] hover:border-[var(--gj-border-strong)]"
              }`}
            >
              <Upload className="w-7 h-7 mx-auto mb-2.5 text-[var(--gj-crimson)]" aria-hidden="true" />
              <div className="text-sm font-bold text-[var(--gj-text)]">
                Drop a video clip or select a file for forensic inspection
              </div>
              <p className="text-xs text-[var(--gj-text-secondary)] mt-1 max-w-lg mx-auto leading-relaxed">
                Supported formats: MP4, WEBM, MOV, MKV. Runs multi-face Haar crop, ViT Deepfake v2, and temporal consistency locally; temporary uploads are deleted immediately after inspection.
              </p>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="gj-btn-primary"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Select Video File</span>
                </button>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,.mp4,.webm,.mov,.mkv"
            className="hidden"
            onChange={(e) => acceptFile(e.target.files?.[0])}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedFile && !analyzing && (
              <button
                type="button"
                onClick={handleAnalyzeFile}
                className="gj-btn-primary"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{result ? "Re-run Video Forensics" : "Run Video Forensics"}</span>
              </button>
            )}
            {analyzing && (
              <button
                type="button"
                onClick={handleCancelAnalysis}
                className="gj-btn-destructive"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancel Analysis</span>
              </button>
            )}
            {selectedFile && !analyzing && (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="gj-btn-secondary"
                >
                  Change Clip
                </button>
                <button
                  type="button"
                  onClick={clearSelectedFile}
                  className="gj-btn-secondary"
                >
                  Clear
                </button>
              </>
            )}
            {result?.record_id && !savedEvidence && (
              <button
                type="button"
                onClick={handleApproveEvidence}
                className="gj-btn-secondary"
              >
                <BookmarkCheck className="w-3.5 h-3.5 text-[var(--gj-crimson)]" aria-hidden="true" />
                <span>Save Evidence to Vault</span>
              </button>
            )}
            {savedEvidence && (
              <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
                Saved encrypted to Vault
              </span>
            )}
          </div>

          {analyzing && (
            <div
              role="status"
              aria-live="polite"
              className="gj-card-muted p-4 space-y-2"
            >
              <div className="flex items-center gap-2.5 text-xs font-mono text-[var(--gj-text)]">
                <span className="w-4 h-4 rounded-full border-2 border-[var(--gj-border)] border-t-[var(--gj-accent)] animate-spin" />
                <span>Running local face-crop &amp; ViT deepfake inspection…</span>
              </div>
              <p className="text-[11px] text-[var(--gj-text-muted)]">
                Video playback remains interactive while local inference completes.
              </p>
            </div>
          )}

          {result && !analyzing && (
            <div className="gj-card-muted p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-[var(--gj-text)]">
                  {isConcerning ? (
                    <AlertTriangle className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
                  ) : isUncertain ? (
                    <Info className="w-4 h-4 text-[var(--gj-amber)]" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
                  )}
                  <span>Verdict: {result.overall?.label || "unassessed"}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {typeof result.frames_analysed === "number" && (
                    <span className="gj-meta">{result.frames_analysed} frames analyzed</span>
                  )}
                  {result.media_sha256 && (
                    <span className="gj-meta">SHA-256: {result.media_sha256.slice(0, 12)}…</span>
                  )}
                </div>
              </div>

              {isUncertain && (
                <div className="rounded-lg border border-[var(--gj-amber)]/40 bg-[var(--gj-amber-soft)] px-3 py-2 text-[11px] text-[var(--gj-amber)]">
                  Uncertainty notice: {result.video?.explanation || "One or more video detectors were unavailable, disagreed, or lacked sufficient face crops."}
                </div>
              )}

              <p className="text-[var(--gj-text-secondary)] leading-relaxed">
                {result.overall?.summary}
              </p>

              {result.video?.evidence_summary && (
                <p className="text-[11px] font-mono text-[var(--gj-text-muted)]">
                  {result.video.evidence_summary}
                </p>
              )}

              {/* Suspicious Timestamps (only shown if backend actually returned timestamps) */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gj-text-muted)]">
                  Flagged Frame Timestamps
                </div>
                {suspiciousTimestamps.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {suspiciousTimestamps.map((ts, idx) => (
                      <button
                        key={`${ts}-${idx}`}
                        type="button"
                        onClick={() => seekTo(ts)}
                        className="gj-pill bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)] hover:brightness-110 cursor-pointer"
                      >
                        Jump to {ts.toFixed(2)}s
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--gj-text-muted)]">
                    No suspicious frame timestamps flagged in the analyzed frames.
                  </p>
                )}
              </div>

              {/* Actual Per-Model Results */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gj-text-muted)]">
                  Detector Breakdown
                </div>
                {(result.video?.results || []).length > 0 ? (
                  (result.video?.results || []).map((r) => (
                    <div
                      key={r.model_id}
                      className="gj-card p-3 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-[var(--gj-text)]">{r.model_id}</div>
                        <div className="text-[var(--gj-text-muted)]">{r.error || r.detail}</div>
                      </div>
                      <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] shrink-0">
                        {r.status}{typeof r.raw_score === "number" ? ` (${r.raw_score.toFixed(3)})` : ""}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-[var(--gj-text-muted)]">
                    No per-model video breakdown returned by backend.
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Dedicated Live Scoped Screen Capture Area */}
        <section
          aria-label="Live Scoped Screen Capture"
          className="lg:col-span-5 gj-card p-5 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="gj-section-title flex items-center gap-2">
              <Monitor className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>Live Scoped Screen Capture</span>
            </h2>
            <span className={`gj-pill ${toneClasses(liveVideo.tone)}`}>
              {liveVideo.label}
            </span>
          </div>

          <div className="gj-card-muted p-3 flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-mono text-[var(--gj-text-secondary)]">
              <Lock className="w-3.5 h-3.5 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>
                {consentEnabled
                  ? "Live consent granted for scoped capture"
                  : "Live capture OFF by default — starting capture records consent"}
              </span>
            </span>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-[var(--gj-text-secondary)]">
              Target Display or Window
              <select
                value={selectedSourceId || sources[0]?.id || ""}
                onChange={(e) => setSelectedSourceId(e.target.value)}
                className="gj-input w-full mt-1.5 px-3 py-2 text-xs"
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.kind || "source"})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-[var(--gj-text-secondary)]">
              Capture Scope
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as SourceScope)}
                className="gj-input w-full mt-1.5 px-3 py-2 text-xs"
              >
                <option value="analysis_only">Analysis Only (Media Integrity Check)</option>
                <option value="protected_communication">Protected Communication (Full Call Shield)</option>
              </select>
            </label>
          </div>

          <div>
            {isRunning ? (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await stopMonitor();
                  onRefresh?.();
                  setBusy(false);
                }}
                className="gj-btn-primary w-full"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Stop Live Vision</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleStartLive}
                className="gj-btn-primary w-full"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Start Scoped Screen Capture</span>
              </button>
            )}
          </div>

          <div className="gj-card-muted p-4 space-y-2 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[var(--gj-text-muted)]">Frames Grabbed</span>
              <span className="font-bold">{status?.monitoring?.frames_captured ?? 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[var(--gj-text-muted)]">Live Fusion Verdict</span>
              <span className="font-bold">{videoFusion?.label || liveVideo.label}</span>
            </div>
            {status?.monitoring?.last_error && (
              <div className="text-[11px] text-[var(--gj-amber)] pt-2 border-t border-[var(--gj-border-subtle)]">
                Capture notice: {status.monitoring.last_error}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default VisionPage;
