import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  AudioWaveform,
  Upload,
  Mic,
  MicOff,
  BookmarkCheck,
  AlertTriangle,
  ShieldCheck,
  Play,
  Pause,
  Square,
  PhoneCall,
  SkipBack,
  SkipForward,
  RotateCcw,
  X,
  Info,
  Clock,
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
import { resolveLiveChannelState, toneClasses } from "../utils/securityReadiness";
import { formatMediaSize } from "./VisionPage";

const SUPPORTED_AUDIO_EXTS = new Set(["wav", "mp3", "m4a", "flac", "ogg", "aac", "opus", "webm"]);

export function validateAudioFile(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const isAudioMime = file.type.startsWith("audio/");
  if (!isAudioMime && !SUPPORTED_AUDIO_EXTS.has(ext)) {
    return `Unsupported format "${file.name}". Select an audio file (.wav, .mp3, .m4a, .flac, or .ogg).`;
  }
  if (file.size === 0) {
    return `File "${file.name}" is empty (0 bytes).`;
  }
  return null;
}

export function computeWaveformBins(samples: Float32Array, binCount = 64): number[] {
  if (!samples.length || binCount <= 0) return [];
  const step = Math.max(1, Math.floor(samples.length / binCount));
  const bins: number[] = [];
  let maxPeak = 0;

  for (let i = 0; i < binCount; i++) {
    const start = i * step;
    const end = Math.min(samples.length, start + step);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(samples[j]);
      if (abs > peak) peak = abs;
    }
    if (peak > maxPeak) maxPeak = peak;
    bins.push(peak);
  }

  if (maxPeak <= 0) return bins.map(() => 0.04);
  return bins.map((v) => Math.max(0.04, Math.min(1, v / maxPeak)));
}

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
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [decodedBins, setDecodedBins] = useState<number[]>([]);
  const [audioDuration, setAudioDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MediaAnalysisResult | null>(null);
  const [saved, setSaved] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setAudioPreviewUrl(null);
      setDecodedBins([]);
      setAudioDuration(0);
      setCurrentTime(0);
      setIsPlaying(false);
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setAudioPreviewUrl(url);

    let cancelled = false;
    const decodeLocalWaveform = async () => {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const arrayBuf = await selectedFile.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf);
        if (!cancelled) {
          setDecodedBins(computeWaveformBins(decoded.getChannelData(0), 64));
          setAudioDuration(decoded.duration || 0);
        }
        await ctx.close().catch(() => {});
      } catch {
        // Fallback cleanly to backend audio_summary bins once analyzed
        if (!cancelled) setDecodedBins([]);
      }
    };
    decodeLocalWaveform();

    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const isRunning = Boolean(status?.monitoring?.active);
  const liveAudio = resolveLiveChannelState(status?.live_status?.audio, status);

  // Only real audio data: backend summary bins -> local decoded bins -> live stream bins
  const activeBins = result?.audio_summary?.bins?.length
    ? result.audio_summary.bins
    : decodedBins.length
    ? decodedBins
    : isRunning && waveformBins.length
    ? waveformBins
    : [];

  const hasAudioVisual = activeBins.length > 0 || Boolean(audioPreviewUrl);
  const effectiveDuration = audioDuration || result?.audio_summary?.duration_sec || result?.duration_seconds || 0;
  const playheadRatio = effectiveDuration > 0 ? Math.min(1, Math.max(0, currentTime / effectiveDuration)) : 0;

  const acceptFile = useCallback((file: File | null | undefined) => {
    if (!file) return;
    const validationErr = validateAudioFile(file);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setError(null);
    setResult(null);
    setSaved(false);
    setSelectedFile(file);
  }, []);

  const clearSelectedFile = useCallback(() => {
    abortRef.current?.abort();
    setBusy(false);
    setSelectedFile(null);
    setResult(null);
    setSaved(false);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const el = audioRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(el.duration || seconds, seconds));
    el.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const togglePlayback = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, []);

  const toggleMicPermission = async () => {
    setError(null);
    try {
      const next = !micAllowed;
      const res = await setMicEnabled(next);
      setMicAllowed(res.echo_mic_enabled);
      if (!res.echo_mic_enabled) setIncludeMic(false);
      onRefresh?.();
    } catch (e: any) {
      setError(e?.message || "Failed to update microphone opt-in.");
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
      setError(e?.message || "Failed to start live audio capture.");
    } finally {
      setLiveBusy(false);
    }
  };

  const handleAnalyzeAudio = async () => {
    if (!selectedFile) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const data = await analyzeMedia(selectedFile, controller.signal);
      setResult(data);
    } catch (e: any) {
      if (e?.name === "AbortError") {
        setError("Audio inspection cancelled by operator.");
      } else {
        setError(e?.message || "Audio analysis failed.");
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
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
      setError(e?.message || "Failed to save audio evidence.");
    }
  };

  const suspiciousRanges = result?.audio?.suspicious_time_ranges || [];
  const overallLabel = result?.overall?.label || "";
  const isUncertain =
    overallLabel === "unable_to_determine" ||
    overallLabel === "disagreement" ||
    (result?.audio?.unavailable?.length ?? 0) > 0 ||
    (result?.audio?.failed?.length ?? 0) > 0;

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module B • Genjutsu Echo"
        title="Audio & Call Forensics"
        subtitle="Analyze voice waveforms, live deepfake audio calls (WASAPI + mic), and local Whisper transcripts."
        monitoringActive={isRunning}
        onEmergencyStop={async () => {
          await triggerEmergencyStop();
          onRefresh?.();
        }}
        actions={
          <button
            type="button"
            aria-pressed={micAllowed}
            onClick={toggleMicPermission}
            className={`gj-btn-secondary ${
              micAllowed
                ? "border-[var(--gj-emerald)] text-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)]"
                : ""
            }`}
          >
            {micAllowed ? (
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{micAllowed ? "Microphone Opt-In: ON" : "Microphone: OFF"}</span>
          </button>
        }
      />

      {error && (
        <div
          role="alert"
          className="gj-card p-3.5 border-[var(--gj-crimson-solid)] bg-[var(--gj-crimson-soft)] text-xs text-[var(--gj-crimson)] font-medium flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {selectedFile && !busy && (
              <button
                type="button"
                onClick={handleAnalyzeAudio}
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

      {/* Primary Acoustic Waveform & Playback Workspace */}
      <section aria-label="Acoustic Waveform and Playback Workspace" className="gj-hud-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AudioWaveform className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            <h2 className="gj-section-title">Acoustic Evidence &amp; Playback Deck</h2>
          </div>
          <div className="gj-meta tabular-nums">
            {selectedFile && (
              <span>
                {selectedFile.name} • {formatMediaSize(selectedFile.size)}
              </span>
            )}
            {result?.audio_summary && (
              <span>
                {" "}• {result.audio_summary.duration_sec}s • {result.audio_summary.sample_rate} Hz • Peak {result.audio_summary.peak_db} dB
              </span>
            )}
            {!selectedFile && !result?.audio_summary && (
              <span>Channel: {audioChannel} • Status: {liveAudio.label}</span>
            )}
          </div>
        </div>

        {hasAudioVisual ? (
          <div className="space-y-3">
            {activeBins.length > 0 ? (
              <div
                role="region"
                aria-label="Audio amplitude waveform"
                className="relative h-28 w-full gj-card-muted px-4 py-3 flex items-end gap-1 overflow-hidden"
              >
                {activeBins.map((val, idx) => {
                  const pct = Math.max(5, Math.min(100, Math.round(val * 100)));
                  const barRatio = (idx + 0.5) / activeBins.length;
                  const played = barRatio <= playheadRatio;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!effectiveDuration || !audioPreviewUrl}
                      onClick={() => seekTo(barRatio * effectiveDuration)}
                      aria-label={`Seek to ${(barRatio * effectiveDuration).toFixed(1)} seconds`}
                      style={{ height: `${pct}%` }}
                      className={`flex-1 rounded-full transition-colors ${
                        played
                          ? "bg-[var(--gj-crimson)]"
                          : pct > 75
                          ? "bg-[var(--gj-crimson)]/60"
                          : "bg-[var(--gj-text-secondary)]/45"
                      } ${audioPreviewUrl ? "cursor-pointer hover:bg-[var(--gj-crimson)]" : "cursor-default"}`}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="gj-card-muted p-4 text-xs text-[var(--gj-text-muted)]">
                Audio loaded. Waveform preview unavailable in this browser; use playback controls or run Echo check to inspect backend envelope.
              </div>
            )}

            {audioPreviewUrl && (
              <div className="space-y-2">
                <audio
                  ref={audioRef}
                  src={audioPreviewUrl}
                  onLoadedMetadata={(e) => setAudioDuration(e.currentTarget.duration || 0)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                  controls
                  className="w-full h-10"
                />
                <div className="gj-card-muted px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 font-mono tabular-nums text-[var(--gj-text-muted)]">
                    <Clock className="w-3.5 h-3.5 text-[var(--gj-crimson)]" aria-hidden="true" />
                    <span>
                      {currentTime.toFixed(1)}s / {effectiveDuration.toFixed(1)}s
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => seekTo(currentTime - 5)}
                      className="gj-btn-secondary py-1 px-2.5 min-h-0"
                    >
                      <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>-5s</span>
                    </button>
                    <button
                      type="button"
                      onClick={togglePlayback}
                      className="gj-btn-secondary py-1 px-3 min-h-0"
                    >
                      {isPlaying ? (
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{isPlaying ? "Pause" : "Play"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => seekTo(currentTime + 5)}
                      className="gj-btn-secondary py-1 px-2.5 min-h-0"
                    >
                      <span>+5s</span>
                      <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            )}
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
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
              isDragging
                ? "border-[var(--gj-crimson)] bg-[var(--gj-crimson-soft)]"
                : "border-[var(--gj-border)] hover:border-[var(--gj-border-strong)]"
            }`}
          >
            <AudioWaveform className="w-7 h-7 mx-auto mb-2 text-[var(--gj-crimson)]" aria-hidden="true" />
            <div className="text-sm font-bold text-[var(--gj-text)]">
              No audio source loaded
            </div>
            <p className="text-xs text-[var(--gj-text-secondary)] mt-1 max-w-xl mx-auto leading-relaxed">
              Drop or select an audio recording (.wav, .mp3, .m4a, .flac, .ogg) to decode its waveform and run local synthetic-speech forensics, or start live WASAPI call monitoring below.
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="gj-btn-primary"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Select Audio File</span>
              </button>
            </div>
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac"
          className="hidden"
          onChange={(e) => acceptFile(e.target.files?.[0])}
        />

        {selectedFile && (
          <div className="flex flex-wrap items-center gap-2.5">
            {!busy ? (
              <button
                type="button"
                onClick={handleAnalyzeAudio}
                className="gj-btn-primary"
              >
                <span>{result ? "Re-run Echo Deepfake Check" : "Run Echo Deepfake Check"}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="gj-btn-destructive"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancel Analysis</span>
              </button>
            )}
            {!busy && (
              <>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="gj-btn-secondary"
                >
                  Change Audio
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
            {result?.record_id && !saved && (
              <button
                type="button"
                onClick={handleSaveEvidence}
                className="gj-btn-secondary"
              >
                <BookmarkCheck className="w-3.5 h-3.5 text-[var(--gj-crimson)]" aria-hidden="true" />
                <span>Save Evidence</span>
              </button>
            )}
            {saved && (
              <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
                Saved to Vault
              </span>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Evidence Inspection & Optional Whisper Transcript */}
        <section aria-label="Synthetic Speech Evidence Inspector" className="lg:col-span-7 gj-card p-5 space-y-4">
          <h2 className="gj-section-title flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            <span>Synthetic Speech Evidence &amp; Transcript</span>
          </h2>

          {busy && (
            <div role="status" aria-live="polite" className="gj-card-muted p-4 space-y-1.5">
              <div className="flex items-center gap-2.5 text-xs font-mono text-[var(--gj-text)]">
                <span className="w-4 h-4 rounded-full border-2 border-[var(--gj-border)] border-t-[var(--gj-accent)] animate-spin" />
                <span>Decoding 16 kHz mono windows and scoring acoustic vocoder features…</span>
              </div>
            </div>
          )}

          {!busy && !result && !audioFusion && (
            <div className="gj-card-muted p-5 text-xs text-[var(--gj-text-muted)] leading-relaxed">
              Load an audio file above or start live WASAPI call monitoring to inspect per-model vocoder findings, suspicious speech segments, and local transcription.
            </div>
          )}

          {!busy && (result || audioFusion) && (
            <div className="space-y-3 text-xs">
              {isUncertain && (
                <div className="rounded-lg border border-[var(--gj-amber)]/40 bg-[var(--gj-amber-soft)] px-3 py-2 text-[11px] text-[var(--gj-amber)] flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {result?.audio?.explanation || "One or more audio detectors were unavailable or returned inconclusive evidence."}
                  </span>
                </div>
              )}

              {suspiciousRanges.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gj-text-muted)]">
                    Flagged Speech Segments
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {suspiciousRanges.map(([start, end], i) => (
                      <button
                        key={`${start}-${end}-${i}`}
                        type="button"
                        disabled={!audioPreviewUrl}
                        onClick={() => seekTo(start)}
                        className="gj-pill bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)] cursor-pointer disabled:cursor-default"
                      >
                        {start.toFixed(1)}s – {end.toFixed(1)}s
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {(result?.audio?.results || audioFusion?.results || []).map((r: any) => (
                  <div key={r.model_id} className="gj-card-muted p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[var(--gj-text)]">{r.model_id}</span>
                      <span className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)] tabular-nums">
                        {r.decision || r.status}{" "}
                        {typeof r.raw_score === "number" ? `(${r.raw_score.toFixed(3)})` : ""}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--gj-text-secondary)]">{r.error || r.detail}</p>
                  </div>
                ))}
              </div>

              {result?.transcript && result.transcript.status !== "unavailable" && (
                <div className="gj-card-muted p-3 space-y-1">
                  <div className="font-mono text-[11px] uppercase text-[var(--gj-text-muted)]">
                    Local Whisper Transcript ({result.transcript.status})
                  </div>
                  <p className="text-xs text-[var(--gj-text)] leading-relaxed">
                    {result.transcript.text || result.transcript.detail || "No intelligible speech captured."}
                  </p>
                </div>
              )}

              {result?.overall && (
                <div className="flex items-center gap-2 text-xs font-semibold pt-1">
                  {result.overall.label === "concerning_evidence" ? (
                    <AlertTriangle className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
                  )}
                  <span>{result.overall.summary}</span>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Live On-Screen Audio & Deepfake Call Capture */}
        <section aria-label="Live On-Screen Audio Calls" className="lg:col-span-5 gj-card p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between gap-2">
            <h2 className="gj-section-title flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>Live On-Screen Audio Calls</span>
            </h2>
            <span className={`gj-pill ${toneClasses(liveAudio.tone)}`}>
              {liveAudio.label}
            </span>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-[var(--gj-text-secondary)]">
              Call Window or Display Source (WASAPI Loopback)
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
                <option value="protected_communication">Protected Communication (Deepfake Audio Call)</option>
                <option value="analysis_only">Analysis Only (Media / Stream Check)</option>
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
                <span>Include Local Microphone</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={alsoVideo}
                  onChange={(e) => setAlsoVideo(e.target.checked)}
                  className="w-4 h-4 accent-[#C52B3A]"
                />
                <span>Also Monitor On-Screen Video</span>
              </label>
            </div>
          </div>

          <div>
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
                className="gj-btn-primary w-full"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Stop On-Screen Audio</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={liveBusy}
                onClick={handleStartLiveAudio}
                className="gj-btn-primary w-full"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Start On-Screen Audio Detection</span>
              </button>
            )}
          </div>

          <div className="gj-card-muted p-4 space-y-2 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[var(--gj-text-muted)]">Audio Chunks Analyzed</span>
              <span className="font-bold">{status?.monitoring?.audio_chunks ?? 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[var(--gj-text-muted)]">Live Fusion Verdict</span>
              <span className="font-bold">{audioFusion?.label || liveAudio.label}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default EchoPage;
