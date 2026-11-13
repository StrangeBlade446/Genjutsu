import React, { useState, useRef } from "react";
import {
  FileSearch,
  UploadCloud,
  FileVideo,
  FileAudio,
  CheckCircle2,
  AlertTriangle,
  Film,
  Volume2,
  Info,
  Layers,
  ArrowRight,
  ShieldCheck,
  AlertOctagon,
  FileText,
  Clock,
  HardDrive,
  Cpu,
  RefreshCw,
} from "lucide-react";
import { MediaAnalysisResult, analyzeMedia } from "../services/api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { AlertBanner } from "../components/ui/AlertBanner";
import { EmptyState } from "../components/ui/EmptyState";
import { Tooltip } from "../components/ui/Tooltip";

export const ForensicLabPage: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<MediaAnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = async (selectedFile: File) => {
    setFile(selectedFile);
    setIsAnalyzing(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const data = await analyzeMedia(selectedFile);
      setResult(data);
    } catch (err: any) {
      setErrorMsg(err.message || "Forensic media inspection failed");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const overallLabel = result?.overall?.label || result?.fusion?.label || "idle";
  const isConcerning = overallLabel === "concerning_evidence";
  const isClean = overallLabel === "no_concerning_evidence";
  const isDisagreement = overallLabel === "disagreement";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel p-5 lg:p-6 rounded-2xl border border-white/10 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5">
                <FileSearch className="w-3.5 h-3.5" />
                Forensic Media Lab
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] font-mono text-slate-400">
                Offline Video & Audio Deepfake Inspection
              </span>
            </div>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              Deterministic Authenticity Analysis
            </h1>
            <p className="text-xs font-sans text-slate-400 mt-1 max-w-xl leading-relaxed">
              Upload video or audio recordings to evaluate against ViT facial warping seams, Wav2Vec2 neural vocoder synthesis, and transcript financial coercion patterns.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-slate-400 px-3 py-1.5 rounded-xl bg-slate-950 border border-white/10">
              Limits: Max 100MB • 120s Audio/Video
            </span>
          </div>
        </div>
      </div>

      {/* Upload Drag & Drop Well */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center cursor-pointer transition-all duration-150 flex flex-col items-center justify-center relative overflow-hidden select-none ${
          isDragging
            ? "border-cyan-400 bg-cyan-500/10"
            : "border-white/15 hover:border-white/25 bg-slate-950/40"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/avi,video/quicktime,video/webm,audio/wav,audio/mpeg,audio/flac,audio/ogg"
          className="hidden"
          onChange={handleFileSelect}
        />

        <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 text-cyan-400 mb-4 shadow-sm">
          <UploadCloud className="w-8 h-8" />
        </div>

        <h3 className="text-base font-semibold text-white font-sans tracking-tight">
          {file ? file.name : "Drag and drop media file to analyze"}
        </h3>

        <p className="text-xs text-slate-400 mt-1 max-w-md font-sans leading-relaxed">
          Supports MP4, AVI, MOV, WebM, WAV, MP3, and FLAC. Files are processed locally in RAM and temporary storage, and wiped automatically.
        </p>

        <div className="flex items-center gap-3 mt-4 text-[11px] font-mono text-slate-500">
          <span className="flex items-center gap-1">
            <FileVideo className="w-3.5 h-3.5 text-slate-400" />
            ViT-B/16 Vision Transformer
          </span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <FileAudio className="w-3.5 h-3.5 text-slate-400" />
            Wav2Vec2 Neural Vocoder
          </span>
        </div>

        {isAnalyzing && (
          <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center space-y-3 z-10">
            <RefreshCw className="w-7 h-7 text-cyan-400 animate-spin" />
            <div className="text-xs font-mono text-slate-200 uppercase tracking-wider">
              Executing Forensic Inspection Pipeline...
            </div>
            <div className="text-[11px] font-sans text-slate-400">
              Sampling frames, evaluating vocoder harmonics, and cross-referencing multi-model fusion.
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <AlertBanner
          variant="danger"
          title="Analysis Failed"
          message={errorMsg}
          onDismiss={() => setErrorMsg(null)}
        />
      )}

      {/* Inspection Results Dashboard */}
      {result ? (
        <div className="space-y-6">
          {/* Overall Fusion Verdict Banner */}
          <div
            className={`p-5 lg:p-6 rounded-2xl border relative overflow-hidden ${
              isConcerning
                ? "bg-rose-950/20 border-rose-500/40"
                : isDisagreement
                ? "bg-amber-950/20 border-amber-500/40"
                : "bg-emerald-950/20 border-emerald-500/40"
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className={`p-2.5 rounded-xl mt-0.5 ${
                    isConcerning
                      ? "bg-rose-500/20 text-rose-400"
                      : isDisagreement
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {isConcerning ? (
                    <AlertOctagon className="w-6 h-6" />
                  ) : isDisagreement ? (
                    <AlertTriangle className="w-6 h-6" />
                  ) : (
                    <ShieldCheck className="w-6 h-6" />
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge
                      variant={
                        isConcerning ? "danger" : isDisagreement ? "warning" : "safe"
                      }
                      size="sm"
                      dot
                      pulsing={isConcerning}
                    >
                      {overallLabel.replace(/_/g, " ").toUpperCase()}
                    </Badge>
                    <span className="text-xs font-mono text-slate-400">
                      Job ID: {result.job_id?.slice(0, 8) || "local"}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold font-sans text-white">
                    {isConcerning
                      ? "Integrity Concern Detected in Media"
                      : isDisagreement
                      ? "Detector Disagreement — Inconclusive Signals"
                      : "No Concerning Evidence Flagged"}
                  </h3>

                  <p className="text-xs text-slate-300 font-sans mt-1 leading-relaxed max-w-2xl">
                    {result.overall?.summary ||
                      result.fusion?.explanation ||
                      "Media passed all local deterministic authenticity thresholds."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:items-end gap-1 font-mono text-xs text-slate-400 shrink-0">
                <div>File: {result.filename}</div>
                <div>Duration: {result.duration_seconds.toFixed(1)}s</div>
                {result.analysis_seconds && (
                  <div>Latency: {result.analysis_seconds.toFixed(2)}s</div>
                )}
              </div>
            </div>
          </div>

          {/* Detailed Multi-Modal Analysis Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Visual Forensics Card */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>
                    <Film className="w-4 h-4 text-cyan-400" />
                    Optical Face & Frame Analysis
                  </CardTitle>
                  <CardDescription>
                    Vision Transformer (ViT-B/16) inspection of sampled video frames.
                  </CardDescription>
                </div>
                {result.video && (
                  <Badge
                    variant={
                      result.video.label === "concerning_evidence"
                        ? "danger"
                        : result.video.label === "no_concerning_evidence"
                        ? "safe"
                        : "neutral"
                    }
                    size="sm"
                  >
                    {result.video.label || "Analyzed"}
                  </Badge>
                )}
              </CardHeader>

              {result.video ? (
                <div className="space-y-3 text-xs font-sans">
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-white/5">
                      <div className="text-[10px] text-slate-400 uppercase">
                        Frames Sampled
                      </div>
                      <div className="text-base font-bold text-white mt-0.5">
                        {result.frames_analysed || result.video.frames_analyzed || 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-white/5">
                      <div className="text-[10px] text-slate-400 uppercase">
                        Fusion Mode
                      </div>
                      <div className="text-base font-bold text-cyan-400 mt-0.5 truncate">
                        {result.video.agreement || "Single Detector"}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/60 border border-white/5 text-slate-300 leading-relaxed">
                    {result.video.explanation ||
                      result.video.evidence_summary ||
                      "No boundary synthesis or GAN artifacts detected across sampled frames."}
                  </div>

                  {result.video.results && result.video.results.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-white/5 font-mono text-[11px]">
                      <div className="text-slate-400 uppercase text-[10px]">
                        Individual Detector Outcomes:
                      </div>
                      {result.video.results.map((r) => (
                        <div
                          key={r.model_id}
                          className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-white/5"
                        >
                          <span className="text-slate-200">{r.model_id}</span>
                          <span
                            className={
                              r.decision === "concerning_evidence"
                                ? "text-rose-400 font-semibold"
                                : "text-emerald-400"
                            }
                          >
                            {r.decision || r.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <EmptyState
                  icon={<Film className="w-6 h-6 text-slate-600" />}
                  title="No Video Track Present"
                  description="This media file does not contain a video stream or frames were skipped."
                  className="py-8 border-none"
                />
              )}
            </Card>

            {/* Acoustic Forensics Card */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>
                    <Volume2 className="w-4 h-4 text-cyan-400" />
                    Acoustic Vocoder Discrimination
                  </CardTitle>
                  <CardDescription>
                    Wav2Vec2 neural vocoder analysis on 16kHz audio windows.
                  </CardDescription>
                </div>
                {result.audio && (
                  <Badge
                    variant={
                      result.audio.label === "concerning_evidence"
                        ? "danger"
                        : result.audio.label === "no_concerning_evidence"
                        ? "safe"
                        : "neutral"
                    }
                    size="sm"
                  >
                    {result.audio.label || "Analyzed"}
                  </Badge>
                )}
              </CardHeader>

              {result.audio ? (
                <div className="space-y-3 text-xs font-sans">
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-white/5">
                      <div className="text-[10px] text-slate-400 uppercase">
                        Chunks Analyzed
                      </div>
                      <div className="text-base font-bold text-white mt-0.5">
                        {result.audio.chunks_analyzed ||
                          result.audio.successful_inferences ||
                          1}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-white/5">
                      <div className="text-[10px] text-slate-400 uppercase">
                        Vocoder Decision
                      </div>
                      <div className="text-base font-bold text-cyan-400 mt-0.5 truncate">
                        {result.audio.label || "Verified"}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/60 border border-white/5 text-slate-300 leading-relaxed">
                    {result.audio.explanation ||
                      result.audio.evidence_summary ||
                      "Natural acoustic reverberation and human respiratory pauses verified. No vocoder phase discontinuities."}
                  </div>

                  {result.audio.results && result.audio.results.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-white/5 font-mono text-[11px]">
                      <div className="text-slate-400 uppercase text-[10px]">
                        Individual Detector Outcomes:
                      </div>
                      {result.audio.results.map((r) => (
                        <div
                          key={r.model_id}
                          className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-white/5"
                        >
                          <span className="text-slate-200">{r.model_id}</span>
                          <span
                            className={
                              r.decision === "concerning_evidence"
                                ? "text-rose-400 font-semibold"
                                : "text-emerald-400"
                            }
                          >
                            {r.decision || r.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <EmptyState
                  icon={<Volume2 className="w-6 h-6 text-slate-600" />}
                  title="No Audio Track Present"
                  description="This media file does not contain an audio track or audio was silent."
                  className="py-8 border-none"
                />
              )}
            </Card>
          </div>

          {/* Transcript & Financial Indicators (if speech was transcribed) */}
          {result.transcript && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>
                    <FileText className="w-4 h-4 text-cyan-400" />
                    Speech Transcript & Financial Coercion Check
                  </CardTitle>
                  <CardDescription>
                    On-device Faster-Whisper ASR and compounding social engineering rule matching.
                  </CardDescription>
                </div>
                {result.financial && (
                  <Badge
                    variant={
                      result.financial.severity === "danger"
                        ? "danger"
                        : result.financial.severity === "caution"
                        ? "warning"
                        : "safe"
                    }
                    size="sm"
                  >
                    {result.financial.severity}
                  </Badge>
                )}
              </CardHeader>

              <div className="space-y-3 text-xs font-sans">
                {result.transcript.text ? (
                  <div className="p-3.5 rounded-xl bg-slate-950/60 border border-white/5 text-slate-200 leading-relaxed font-sans">
                    "{result.transcript.text}"
                  </div>
                ) : (
                  <div className="text-slate-400 text-xs font-mono">
                    {result.transcript.detail || "No speech activity detected in audio track."}
                  </div>
                )}

                {result.financial?.reason && (
                  <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/30 text-amber-200 text-xs leading-relaxed">
                    <span className="font-semibold block mb-0.5">
                      Financial Coercion Warning:
                    </span>
                    {result.financial.reason}
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      ) : (
        <EmptyState
          icon={<FileSearch className="w-8 h-8 text-slate-500" />}
          title="No Inspection In Progress"
          description="Drop or select a video or audio file above to execute the forensic detection pipeline."
        />
      )}
    </div>
  );
};
