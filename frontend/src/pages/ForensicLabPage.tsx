import React, { useState, useRef } from "react";
import { motion } from "motion/react";
import {
  FileSearch,
  UploadCloud,
  FileVideo,
  FileAudio,
  CheckCircle,
  AlertTriangle,
  Sparkles,
  Download,
  Film,
  Volume2,
  Cpu,
  Layers,
  ArrowRight,
} from "lucide-react";
import { MediaAnalysisResult, analyzeMedia } from "../services/api";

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

  // Demo synthetic sample trigger
  const loadDemoSample = (isDeepfake: boolean) => {
    setIsAnalyzing(true);
    setErrorMsg(null);
    setTimeout(() => {
      if (isDeepfake) {
        setResult({
          filename: "synthetic_telecom_ceo_extortion.mp4",
          status: "Completed",
          duration_seconds: 14.8,
          video: {
            classification: "Potentially manipulated",
            confidence_score: 0.942,
            frames_analyzed: 148,
            suspicious_frames_count: 82,
            suspicious_timestamps: [1.2, 2.4, 3.6, 5.0, 7.2, 8.4, 9.6, 12.0],
            evidence_summary: "Vision Transformer identified high-frequency boundary warping seams around chin and eye sockets. Frequency domain analysis confirmed GAN facial reconstruction.",
            synthid_watermark_score: 0.724,
          },
          audio: {
            classification: "Potentially synthetic",
            confidence_score: 0.981,
            duration_seconds: 14.8,
            chunks_analyzed: 5,
            suspicious_time_ranges: [[0.0, 3.0], [3.0, 6.0], [9.0, 12.0]],
            evidence_summary: "Wav2Vec2 neural vocoder discriminator detected phase discontinuities and absence of natural glottal airflow harmonics matching ElevenLabs voice synthesis.",
          },
          fusion: {
            label: "concerning_evidence",
            confidence: 0.965,
            explanation: "CRITICAL: Multi-modal synthesis confirmed. Video facial region exhibits boundary synthesis seams combined with acoustic neural vocoder cloning artifacts.",
          },
        });
      } else {
        setResult({
          filename: "executive_keynote_verified_camera.mp4",
          status: "Completed",
          duration_seconds: 22.4,
          video: {
            classification: "Likely authentic",
            confidence_score: 0.968,
            frames_analyzed: 224,
            suspicious_frames_count: 0,
            suspicious_timestamps: [],
            evidence_summary: "Optical camera sensor grain, consistent depth geometry, and natural eye saccades verified across all 224 face crops.",
            synthid_watermark_score: 0.038,
          },
          audio: {
            classification: "Likely authentic",
            confidence_score: 0.974,
            duration_seconds: 22.4,
            chunks_analyzed: 7,
            suspicious_time_ranges: [],
            evidence_summary: "Natural respiratory pauses, acoustic reverberation, and sub-harmonic vocal cords verified. No vocoder phase inversion detected.",
          },
          fusion: {
            label: "authentic",
            confidence: 0.971,
            explanation: "CLEAN: Both visual optics and acoustic signals adhere to biological human capture standards. Natural camera sensor confirmed.",
          },
        });
      }
      setIsAnalyzing(false);
    }, 1200);
  };

  const isConcerning = result?.fusion?.label === "concerning_evidence" || (result?.video?.confidence_score && result.video.confidence_score > 0.7 && result.video.classification.includes("manipulated"));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel p-6 rounded-2xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-glow flex items-center gap-1.5 mb-1">
              <FileSearch className="w-3.5 h-3.5" />
              Offline Deepfake Diagnostic Engine
            </span>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              Forensic Media Inspection Lab
            </h1>
            <p className="text-xs font-sans text-mist mt-1 max-w-2xl">
              Upload pre-recorded media files (MP4, MOV, MKV, WAV, MP3, FLAC) to run rigorous multi-layer forensic
              analysis including Vision Transformer face crops, Google SynthID watermark detection, and Wav2Vec2 audio classification.
            </p>
          </div>

          {/* Quick Benchmark Demos */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadDemoSample(true)}
              className="px-3 py-2 rounded-xl text-xs font-mono border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 transition-colors flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              Load Deepfake Sample
            </button>
            <button
              onClick={() => loadDemoSample(false)}
              className="px-3 py-2 rounded-xl text-xs font-mono border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 transition-colors flex items-center gap-1.5"
            >
              <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
              Load Authentic Sample
            </button>
          </div>
        </div>
      </div>

      {/* Upload Drag & Drop Area */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`glass-panel p-8 rounded-2xl border-2 border-dashed transition-all cursor-pointer text-center relative overflow-hidden ${
          isDragging
            ? "border-cyan-glow bg-cyan-glow/5 shadow-glowCyan"
            : "border-white/10 hover:border-cyan-glow/40 hover:bg-white/5"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,audio/*"
          className="hidden"
          onChange={handleFileSelect}
        />

        <div className="flex flex-col items-center justify-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-cyan-glow/10 border border-cyan-glow/30 flex items-center justify-center text-cyan-glow shadow-glowCyan">
            <UploadCloud className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white font-sans">
              Drag and drop media file here, or click to browse
            </h3>
            <p className="text-xs font-mono text-mist mt-1">
              Supports MP4, MOV, MKV, AVI, WAV, MP3, FLAC (Max 250 MB)
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono text-zinc-400 mt-2">
            <span className="flex items-center gap-1">
              <Film className="w-3.5 h-3.5 text-cyan-glow" /> 224x224 ViT Facial Crop
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> 16kHz Wav2Vec2 INT8
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" /> SynthID Watermark Scanner
            </span>
          </div>
        </div>

        {isAnalyzing && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
            <div className="w-10 h-10 border-2 border-cyan-glow border-t-transparent rounded-full animate-spin shadow-glowCyan" />
            <div className="font-mono text-sm text-cyan-glow tracking-wider">
              EXTRACTING FRAMES & ACOUSTIC HARMONICS...
            </div>
            <div className="text-xs font-mono text-mist">
              Running on-device neural inference via CPU SIMD/AVX2
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500 text-xs font-mono text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Forensic Inspection Results */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Master Verdict Banner */}
          <div
            className={`p-6 rounded-2xl border backdrop-blur-xl relative overflow-hidden ${
              isConcerning
                ? "bg-rose-950/40 border-rose-500 shadow-glowRose"
                : "bg-emerald-950/40 border-emerald-500 shadow-glowEmerald"
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div
                  className={`p-3 rounded-xl border ${
                    isConcerning
                      ? "bg-rose-500/20 text-rose-400 border-rose-500/40"
                      : "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                  }`}
                >
                  {isConcerning ? (
                    <AlertTriangle className="w-8 h-8" />
                  ) : (
                    <CheckCircle className="w-8 h-8" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-mono uppercase tracking-wider text-mist flex items-center gap-2">
                    <span>Target: {result.filename}</span>
                    <span>•</span>
                    <span>Duration: {result.duration_seconds}s</span>
                  </div>
                  <h2 className="text-xl font-bold font-sans text-white mt-1">
                    {result.fusion?.label === "concerning_evidence"
                      ? "CRITICAL SYNTHETIC MEDIA DETECTED"
                      : "MEDIA VERIFIED AS LIKELY AUTHENTIC"}
                  </h2>
                  <p className="text-xs text-zinc-300 font-sans mt-1 max-w-3xl leading-relaxed">
                    {result.fusion?.explanation || "Inspection completed cleanly."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end shrink-0">
                <span className="text-[10px] font-mono uppercase text-mist">
                  Overall Confidence
                </span>
                <span
                  className={`text-3xl font-extrabold font-mono ${
                    isConcerning ? "text-rose-400" : "text-emerald-400"
                  }`}
                >
                  {((result.fusion?.confidence || 0.95) * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          {/* Dual Modality Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Video Deepfake Card */}
            <div className="glass-panel p-5 rounded-xl space-y-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <div className="flex items-center gap-2">
                  <Film className="w-4 h-4 text-cyan-glow" />
                  <h3 className="text-sm font-bold font-mono uppercase text-white">
                    Optical ViT Face Inspection
                  </h3>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase border ${
                    result.video?.classification.includes("manipulated")
                      ? "bg-rose-500/20 text-rose-400 border-rose-500/40"
                      : "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                  }`}
                >
                  {result.video?.classification || "Verified"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="bg-black/40 p-2.5 rounded border border-white/5">
                  <div className="text-mist text-[10px]">FRAMES ANALYZED</div>
                  <div className="text-base font-bold text-white mt-0.5">
                    {result.video?.frames_analyzed || 0}
                  </div>
                </div>
                <div className="bg-black/40 p-2.5 rounded border border-white/5">
                  <div className="text-mist text-[10px]">ANOMALOUS CROPS</div>
                  <div className={`text-base font-bold mt-0.5 ${
                    result.video?.suspicious_frames_count ? "text-rose-400" : "text-emerald-400"
                  }`}>
                    {result.video?.suspicious_frames_count || 0}
                  </div>
                </div>
              </div>

              {result.video?.synthid_watermark_score !== undefined && (
                <div className="p-3 rounded bg-black/40 border border-white/5 text-xs font-mono">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-mist flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" /> SynthID Correlation
                    </span>
                    <span className="text-amber-300 font-bold">
                      R = {result.video.synthid_watermark_score.toFixed(3)}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Threshold: 0.550 • {result.video.synthid_watermark_score >= 0.55 ? "Watermark Found" : "Imperceptible Watermark Absent"}
                  </div>
                </div>
              )}

              <p className="text-xs text-zinc-300 font-sans leading-relaxed">
                {result.video?.evidence_summary}
              </p>

              {result.video?.suspicious_timestamps && result.video.suspicious_timestamps.length > 0 && (
                <div className="pt-2">
                  <div className="text-[10px] font-mono text-mist uppercase mb-1.5">
                    Suspicious Timestamps (s)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.video.suspicious_timestamps.map((t, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-500/40 text-[10px] font-mono text-rose-300"
                      >
                        {t.toFixed(1)}s
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Audio Vocoder Card */}
            <div className="glass-panel p-5 rounded-xl space-y-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-sm font-bold font-mono uppercase text-white">
                    Acoustic Vocoder Discrimination
                  </h3>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase border ${
                    result.audio?.classification.includes("synthetic")
                      ? "bg-rose-500/20 text-rose-400 border-rose-500/40"
                      : "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                  }`}
                >
                  {result.audio?.classification || "Natural Voice"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="bg-black/40 p-2.5 rounded border border-white/5">
                  <div className="text-mist text-[10px]">CHUNKS ANALYZED</div>
                  <div className="text-base font-bold text-white mt-0.5">
                    {result.audio?.chunks_analyzed || 0}
                  </div>
                </div>
                <div className="bg-black/40 p-2.5 rounded border border-white/5">
                  <div className="text-mist text-[10px]">SYNTHETIC SEGMENTS</div>
                  <div className={`text-base font-bold mt-0.5 ${
                    result.audio?.suspicious_time_ranges?.length ? "text-rose-400" : "text-emerald-400"
                  }`}>
                    {result.audio?.suspicious_time_ranges?.length || 0}
                  </div>
                </div>
              </div>

              <p className="text-xs text-zinc-300 font-sans leading-relaxed">
                {result.audio?.evidence_summary}
              </p>

              {result.audio?.suspicious_time_ranges && result.audio.suspicious_time_ranges.length > 0 && (
                <div className="pt-2">
                  <div className="text-[10px] font-mono text-mist uppercase mb-1.5">
                    Suspicious Acoustic Windows
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.audio.suspicious_time_ranges.map((r, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-500/40 text-[10px] font-mono text-rose-300"
                      >
                        {r[0].toFixed(1)}s - {r[1].toFixed(1)}s
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};
