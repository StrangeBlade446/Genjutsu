import React, { useState, useRef } from "react";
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
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<MediaAnalysisResult | null>(null);
  const [savedEvidence, setSavedEvidence] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isRunning = Boolean(status?.monitoring?.active);

  const handleStartLive = async () => {
    setBusy(true);
    setError(null);
    try {
      const target = selectedSourceId || sources[0]?.id || "monitor:0";
      const res = await startScopedMonitor({
        sourceId: target,
        scope,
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
        title="Screen & Video Integrity"
        subtitle="Inspect selected calls, windows, or uploaded videos for visual deepfake indicators with transparent face-sampling and honest Windows capture boundaries."
        monitoringActive={isRunning}
        onEmergencyStop={async () => {
          await triggerEmergencyStop();
          onRefresh?.();
        }}
      />

      {error && (
        <div className="gj-card p-3.5 border-[var(--gj-crimson)] bg-[var(--gj-crimson-soft)] text-xs font-medium text-[var(--gj-crimson)]">
          {error}
        </div>
      )}

      {browserLimitation && (
        <div className="gj-card p-3.5 border-[var(--gj-amber)] bg-[var(--gj-amber-soft)] text-xs text-[var(--gj-text)] flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[var(--gj-amber)] shrink-0 mt-0.5" />
          <span>{browserLimitation}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live Scoped Window/Display Capture */}
        <section className="gj-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Monitor className="w-4 h-4 text-[var(--gj-crimson)]" />
              Live Scoped Screen / Window Vision
            </h2>
            <span className="gj-pill bg-[var(--gj-surface-muted)] text-[var(--gj-text-secondary)]">
              {status?.live_status?.video || "idle"}
            </span>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-[var(--gj-text-secondary)]">
              Capture Target Window / Display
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
              Capture Scope Policy
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as SourceScope)}
                className="gj-input w-full mt-1.5 px-3 py-2 text-xs"
              >
                <option value="analysis_only">ANALYSIS ONLY (Video check; no scam alerts)</option>
                <option value="protected_communication">PROTECTED COMMUNICATION (Full call shield)</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2.5">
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
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#C52B3A] text-white cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                Stop Vision Capture
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleStartLive}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#17191D] text-white hover:bg-[#C52B3A] transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Start Vision Capture
              </button>
            )}
          </div>

          <div className="gj-card-muted p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[var(--gj-text-muted)]">Frames Grabbed</span>
              <span className="font-bold">{status?.monitoring?.frames_captured ?? 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[var(--gj-text-muted)]">Live Fusion Verdict</span>
              <span className="font-bold">{videoFusion?.label || status?.live_status?.video || "idle"}</span>
            </div>
            {status?.monitoring?.last_error && (
              <div className="text-[11px] text-[var(--gj-amber)] pt-1 border-t border-[var(--gj-border)]">
                Capture notice: {status.monitoring.last_error}
              </div>
            )}
          </div>
        </section>

        {/* Forensic Video Upload Inspection */}
        <section className="gj-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Eye className="w-4 h-4 text-[var(--gj-crimson)]" />
              Uploaded Video Forensic Scan
            </h2>
            <span className="text-[11px] font-mono text-[var(--gj-text-muted)]">
              Zero Retention After Scan
            </span>
          </div>

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-[var(--gj-border-strong)] hover:border-[var(--gj-crimson)] rounded-2xl p-6 text-center cursor-pointer transition-colors"
          >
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
            <Upload className="w-6 h-6 mx-auto mb-2 text-[var(--gj-crimson)]" />
            <div className="text-xs font-bold text-[var(--gj-text)]">
              {selectedFile ? selectedFile.name : "Select MP4 / WEBM / MOV / MKV for Frame Inspection"}
            </div>
            <div className="text-[11px] text-[var(--gj-text-muted)] mt-1">
              Runs multi-face Haar crop + ViT Deepfake v2 + temporal face consistency locally
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!selectedFile || analyzing}
              onClick={handleAnalyzeFile}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#17191D] text-white hover:bg-[#C52B3A] disabled:opacity-45 cursor-pointer transition-colors"
            >
              {analyzing ? "Inspecting Video Frames..." : "Run Video Forensics"}
            </button>

            {result?.record_id && !savedEvidence && (
              <button
                type="button"
                onClick={handleApproveEvidence}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--gj-border)] hover:border-[var(--gj-crimson)] cursor-pointer"
              >
                <BookmarkCheck className="w-3.5 h-3.5 text-[var(--gj-crimson)]" />
                Save Evidence to Vault
              </button>
            )}
            {savedEvidence && (
              <span className="text-xs font-semibold text-[var(--gj-emerald)]">
                Saved encrypted to Vault
              </span>
            )}
          </div>

          {result && (
            <div className="gj-card-muted p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold">
                  {result.overall?.label === "concerning_evidence" ? (
                    <AlertTriangle className="w-4 h-4 text-[var(--gj-crimson)]" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[var(--gj-emerald)]" />
                  )}
                  <span>{result.overall?.label}</span>
                </div>
                <span className="font-mono text-[11px] text-[var(--gj-text-muted)]">
                  {result.frames_analysed ?? 0} frames • {result.duration_seconds?.toFixed(1)}s
                </span>
              </div>
              <p className="text-[var(--gj-text-secondary)]">{result.overall?.summary}</p>
              <div className="space-y-1.5">
                {(result.video?.results || []).map((r) => (
                  <div
                    key={r.model_id}
                    className="gj-card p-2.5 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div>
                      <div className="font-mono font-bold">{r.model_id}</div>
                      <div className="text-[var(--gj-text-muted)]">{r.detail}</div>
                    </div>
                    <span className="gj-pill bg-[var(--gj-surface-muted)]">
                      {r.status} {typeof r.raw_score === "number" ? `(${r.raw_score.toFixed(3)})` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default VisionPage;
