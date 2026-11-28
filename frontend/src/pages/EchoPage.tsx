import React, { useState, useRef } from "react";
import {
  AudioWaveform,
  Upload,
  Mic,
  MicOff,
  BookmarkCheck,
  AlertTriangle,
  ShieldCheck,
  Play,
  Square,
  PhoneCall,
} from "lucide-react";
import {
  CaptureSource,
  MediaAnalysisResult,
  SourceScope,
  SystemStatus,
  analyzeMedia,
  approveFlaggedEvidence,
  setMicEnabled,
  startScopedMonitor,
  stopMonitor,
  triggerEmergencyStop,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";

interface EchoPageProps {
  status?: SystemStatus | null;
  sources?: CaptureSource[];
  audioFusion?: any;
  waveformBins?: number[];
  audioChannel?: string;
  onRefresh?: () => void;
}

export const EchoPage: React.FC<EchoPageProps> = ({
  status = null,
  sources = [],
  audioFusion = null,
  waveformBins = [],
  audioChannel = "loopback",
  onRefresh,
}) => {
  const [selectedSourceId, setSelectedSourceId] = useState("");
  const [scope, setScope] = useState<SourceScope>("protected_communication");
  const [includeMic, setIncludeMic] = useState(false);
  const [alsoVideo, setAlsoVideo] = useState(false);
  const [micAllowed, setMicAllowed] = useState(false);
  const [liveBusy, setLiveBusy] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MediaAnalysisResult | null>(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const isRunning = Boolean(status?.monitoring?.active);

  const bins = result?.audio_summary?.bins?.length
    ? result.audio_summary.bins
    : waveformBins.length
    ? waveformBins
    : Array.from({ length: 32 }, (_, i) => (isRunning ? 0.18 + ((i * 7) % 10) * 0.04 : 0.08));

  const toggleMicPermission = async () => {
    setError(null);
    try {
      const next = !micAllowed;
      const res = await setMicEnabled(next);
      setMicAllowed(res.echo_mic_enabled);
      if (!res.echo_mic_enabled) setIncludeMic(false);
      onRefresh?.();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleStartLiveAudio = async () => {
    setLiveBusy(true);
    setError(null);
    try {
      const target = selectedSourceId || sources[0]?.id || "monitor:0";
      if (includeMic && !micAllowed) {
        await setMicEnabled(true);
        setMicAllowed(true);
      }
      await startScopedMonitor({
        sourceId: target,
        scope,
        videoCaptureAllowed: alsoVideo,
        audioCaptureAllowed: true,
        includeMic,
        enableMonitoring: true,
      });
      onRefresh?.();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLiveBusy(false);
    }
  };

  const handleAnalyzeAudio = async () => {
    if (!selectedFile) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const data = await analyzeMedia(selectedFile);
      setResult(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEvidence = async () => {
    if (!result?.record_id) return;
    try {
      await approveFlaggedEvidence(result.record_id, {
        module: "echo",
        filename: result.filename,
        audio: result.audio,
        audio_summary: result.audio_summary,
      });
      setSaved(true);
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module B • Genjutsu Echo"
        title="On-Screen Audio Calls & Synthetic Voice Detection"
        subtitle="Monitor live deepfake audio calls (WASAPI loopback + optional microphone) or inspect uploaded audio clips using AASIST-L, Wav2Vec2 Deepfake v2, and local Whisper."
        monitoringActive={isRunning}
        onEmergencyStop={async () => {
          await triggerEmergencyStop();
          onRefresh?.();
        }}
        actions={
          <button
            type="button"
            onClick={toggleMicPermission}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer border ${
              micAllowed
                ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)] border-[var(--gj-emerald)]/30"
                : "gj-card text-[var(--gj-text-secondary)]"
            }`}
          >
            {micAllowed ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            {micAllowed ? "Microphone Opt-In: ON" : "Microphone Capture: OFF"}
          </button>
        }
      />

      {error && (
        <div className="gj-card p-3.5 border-[var(--gj-crimson)] bg-[var(--gj-crimson-soft)] text-xs text-[var(--gj-crimson)] font-medium">
          {error}
        </div>
      )}

      {/* Real Backend Waveform & Segment Visualization */}
      <section className="gj-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AudioWaveform className="w-4 h-4 text-[var(--gj-crimson)]" />
            <h2 className="text-sm font-bold">Acoustic Envelope Telemetry</h2>
          </div>
          <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">
            {result?.audio_summary
              ? `${result.audio_summary.duration_sec}s • ${result.audio_summary.sample_rate} Hz • Peak ${result.audio_summary.peak_db} dB`
              : `Channel: ${audioChannel} • Live status: ${audioFusion?.label || status?.live_status?.audio || "idle"}`}
          </div>
        </div>

        <div className="h-28 w-full gj-card-muted px-4 py-3 flex items-end gap-1.5 overflow-hidden">
          {bins.map((val, idx) => {
            const pct = Math.max(8, Math.min(100, Math.round(val * 100)));
            return (
              <div
                key={idx}
                style={{ height: `${pct}%` }}
                className={`flex-1 rounded-full transition-all duration-150 ${
                  pct > 75 ? "bg-[#C52B3A]" : "bg-[#17191D]/65"
                }`}
              />
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live On-Screen Audio & Deepfake Call Capture */}
        <section className="gj-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-[var(--gj-crimson)]" />
              Live On-Screen Audio / Deepfake Call Detection
            </h2>
            <span className="gj-pill bg-[var(--gj-surface-muted)] text-[var(--gj-text-secondary)]">
              {status?.live_status?.audio || "idle"}
            </span>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-[var(--gj-text-secondary)]">
              Call Window or Display Source (System Loopback Audio)
              <select
                value={selectedSourceId || sources[0]?.id || ""}
                onChange={(e) => setSelectedSourceId(e.target.value)}
                className="gj-input w-full mt-1.5 px-3 py-2 text-xs"
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({(s as any).process_name || s.kind || "source"})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-[var(--gj-text-secondary)]">
              Call Protection Scope
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as SourceScope)}
                className="gj-input w-full mt-1.5 px-3 py-2 text-xs"
              >
                <option value="protected_communication">PROTECTED COMMUNICATION (Deepfake Audio Call Alerts)</option>
                <option value="analysis_only">ANALYSIS ONLY (Stream / Media Audio Check)</option>
              </select>
            </label>

            <div className="flex flex-wrap gap-4 pt-1 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={includeMic}
                  onChange={(e) => setIncludeMic(e.target.checked)}
                  className="w-4 h-4 accent-[#C52B3A]"
                />
                Include Local Microphone
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={alsoVideo}
                  onChange={(e) => setAlsoVideo(e.target.checked)}
                  className="w-4 h-4 accent-[#C52B3A]"
                />
                Also Monitor On-Screen Video
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {isRunning ? (
              <button
                type="button"
                disabled={liveBusy}
                onClick={async () => {
                  setLiveBusy(true);
                  await stopMonitor();
                  onRefresh?.();
                  setLiveBusy(false);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#C52B3A] text-white cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                Stop On-Screen Audio
              </button>
            ) : (
              <button
                type="button"
                disabled={liveBusy}
                onClick={handleStartLiveAudio}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#17191D] text-white hover:bg-[#C52B3A] transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Start On-Screen Audio Detection
              </button>
            )}
          </div>

          <div className="gj-card-muted p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[var(--gj-text-muted)]">Audio Chunks Analyzed</span>
              <span className="font-bold">{status?.monitoring?.audio_chunks ?? 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[var(--gj-text-muted)]">Live Fusion Verdict</span>
              <span className="font-bold">{audioFusion?.label || status?.live_status?.audio || "idle"}</span>
            </div>
            {status?.monitoring?.last_error && (
              <div className="text-[11px] text-[var(--gj-amber)] pt-1 border-t border-[var(--gj-border)]">
                Audio capture notice: {status.monitoring.last_error}
              </div>
            )}
          </div>
        </section>

        {/* Upload Audio Analysis + Per-Model Output */}
        <section className="gj-card p-5 space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Upload className="w-4 h-4 text-[var(--gj-crimson)]" />
            Analyze Uploaded Audio (.wav / .mp3 / .m4a / .flac)
          </h2>

          <div
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-[var(--gj-border-strong)] hover:border-[var(--gj-crimson)] rounded-2xl p-5 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileRef}
              type="file"
              accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac"
              className="hidden"
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] || null);
                setResult(null);
              }}
            />
            <AudioWaveform className="w-6 h-6 mx-auto mb-2 text-[var(--gj-crimson)]" />
            <div className="text-xs font-bold">
              {selectedFile ? selectedFile.name : "Drop or choose audio file"}
            </div>
            <div className="text-[11px] text-[var(--gj-text-muted)] mt-1">
              Decoded via PyAV / FFmpeg mono 16kHz pipeline; source bytes discarded immediately after scan.
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!selectedFile || busy}
              onClick={handleAnalyzeAudio}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#17191D] text-white hover:bg-[#C52B3A] disabled:opacity-45 cursor-pointer transition-colors"
            >
              {busy ? "Analyzing Audio Windows..." : "Run Echo Deepfake Check"}
            </button>
            {result?.record_id && !saved && (
              <button
                type="button"
                onClick={handleSaveEvidence}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--gj-border)] hover:border-[var(--gj-crimson)] cursor-pointer"
              >
                <BookmarkCheck className="w-3.5 h-3.5 text-[var(--gj-crimson)]" />
                Save Evidence
              </button>
            )}
            {saved && <span className="text-xs font-semibold text-[var(--gj-emerald)]">Saved to Vault</span>}
          </div>

          {(result || audioFusion) && (
            <div className="space-y-2.5 text-xs pt-2 border-t border-[var(--gj-border)]">
              {(result?.audio?.results || audioFusion?.results || []).map((r: any) => (
                <div key={r.model_id} className="gj-card-muted p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold">{r.model_id}</span>
                    <span className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)]">
                      {r.decision || r.status}{" "}
                      {typeof r.raw_score === "number" ? `(${r.raw_score.toFixed(3)})` : ""}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--gj-text-secondary)]">{r.detail}</p>
                </div>
              ))}

              {result?.transcript && (
                <div className="gj-card-muted p-3 space-y-1">
                  <div className="font-mono text-[11px] uppercase text-[var(--gj-text-muted)]">
                    Local Whisper Transcript ({result.transcript.status})
                  </div>
                  <p className="text-xs text-[var(--gj-text)]">
                    {result.transcript.text || result.transcript.detail || "No intelligible speech captured."}
                  </p>
                </div>
              )}

              {result?.overall && (
                <div className="flex items-center gap-2 text-xs font-semibold pt-1">
                  {result.overall.label === "concerning_evidence" ? (
                    <AlertTriangle className="w-4 h-4 text-[var(--gj-crimson)]" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[var(--gj-emerald)]" />
                  )}
                  <span>{result.overall.summary}</span>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default EchoPage;
