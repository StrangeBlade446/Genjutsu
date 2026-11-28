import React, { useState, useRef, useEffect } from "react";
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
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<MediaAnalysisResult | null>(null);
  const [savedEvidence, setSavedEvidence] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const isRunning = Boolean(status?.monitoring?.active);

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
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyzeFile = async () => {
    if (!selectedFile) return;
    setAnalyzing(true);
    setError(null);
    setSavedEvidence(false);
    try {
      const res = await analyzeMedia(selectedFile);
      setResult(res);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setAnalyzing(false);
    }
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
      setError(e.message);
    }
  };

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
        <div role="alert" className="gj-card p-3.5 border-[var(--gj-crimson-solid)] bg-[var(--gj-crimson-soft)] text-xs font-medium text-[var(--gj-crimson)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {browserLimitation && (
        <div className="gj-card p-3.5 border-[var(--gj-amber)] bg-[var(--gj-amber-soft)] text-xs text-[var(--gj-text)] flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[var(--gj-amber)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{browserLimitation}</span>
        </div>
      )}

      {/* Video-First Asymmetric Split: 7 cols Video Preview Stage, 5 cols Controls + Model Evidence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 gj-hud-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Film className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              Video Inspection Stage
            </h2>
            {result && (
              <span className="text-[11px] font-mono tabular-nums text-[var(--gj-text-muted)]">
                {result.frames_analysed ?? 0} frames • {result.duration_seconds?.toFixed(1)}s
              </span>
            )}
          </div>

          {previewUrl ? (
            <div className="rounded-xl overflow-hidden border border-[var(--gj-border)] bg-black">
              <video
                controls
                src={previewUrl}
                className="w-full max-h-[340px] object-contain"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-[var(--gj-border)] hover:border-[var(--gj-crimson)] rounded-2xl p-10 text-center cursor-pointer transition-colors"
            >
              <Upload className="w-7 h-7 mx-auto mb-2.5 text-[var(--gj-crimson)]" aria-hidden="true" />
              <div className="text-sm font-bold text-[var(--gj-text)]">
                Select MP4 / WEBM / MOV / MKV for Frame Inspection
              </div>
              <div className="text-xs text-[var(--gj-text-muted)] mt-1">
                Runs multi-face Haar crop + ViT Deepfake v2 + temporal consistency locally. Temp upload deleted immediately after scan.
              </div>
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,.mp4,.webm,.mov,.mkv"
            className="hidden"
            onChange={(e) => {
              setSelectedFile(e.target.files?.[0] || null);
              setResult(null);
            }}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!selectedFile || analyzing}
              onClick={handleAnalyzeFile}
              className="gj-btn-primary"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{analyzing ? "Inspecting Frames..." : "Run Video Forensics"}</span>
            </button>
            {selectedFile && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="gj-btn-secondary"
              >
                Change Clip
              </button>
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

          {result && (
            <div className="gj-card-muted p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold">
                  {result.overall?.label === "concerning_evidence" ? (
                    <AlertTriangle className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
                  )}
                  <span>Verdict: {result.overall?.label}</span>
                </div>
                {result.media_sha256 && (
                  <span className="font-mono text-xs text-[var(--gj-text-muted)]">
                    SHA-256: {result.media_sha256.slice(0, 12)}…
                  </span>
                )}
              </div>
              <p className="text-[var(--gj-text-secondary)]">{result.overall?.summary}</p>
              <div className="space-y-1.5">
                {(result.video?.results || []).map((r) => (
                  <div
                    key={r.model_id}
                    className="gj-card p-3 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div>
                      <div className="font-mono font-bold text-[var(--gj-text)]">{r.model_id}</div>
                      <div className="text-[var(--gj-text-muted)]">{r.detail}</div>
                    </div>
                    <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] tabular-nums">
                      {r.status} {typeof r.raw_score === "number" ? `(${r.raw_score.toFixed(3)})` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Live Screen / Window Capture Rail */}
        <section className="lg:col-span-5 gj-card p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Monitor className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              Live Scoped Screen Capture
            </h2>
            {(() => {
              const liveVideo = resolveLiveChannelState(status?.live_status?.video, status);
              return (
                <span className={`gj-pill ${toneClasses(liveVideo.tone)}`}>
                  {liveVideo.label}
                </span>
              );
            })()}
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
              <span className="font-bold">{videoFusion?.label || status?.live_status?.video || "idle"}</span>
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
