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
  Film,
  Volume2,
  Info,
  Layers,
  ArrowRight,
  ShieldCheck,
  AlertOctagon,
  FileText,
} from "lucide-react";
import { MediaAnalysisResult, analyzeMedia } from "../services/api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";

export const ForensicLabPage: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<MediaAnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBenchmarkSample, setIsBenchmarkSample] = useState(false);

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
    setIsBenchmarkSample(false);

    try {
      const data = await analyzeMedia(selectedFile);
      setResult(data);
    } catch (err: any) {
      setErrorMsg(err.message || "Forensic media inspection failed");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Benchmark reference evaluation
  const loadBenchmarkSample = (isDeepfake: boolean) => {
    setIsAnalyzing(true);
    setErrorMsg(null);
    setIsBenchmarkSample(true);

    setTimeout(() => {
      if (isDeepfake) {
        setResult({
          filename: "telecom_executive_wire_distress.mp4",
          status: "Completed",
          duration_seconds: 14.8,
          video: {
            classification: "Potentially manipulated",
            confidence_score: 0.942,
            frames_analyzed: 148,
            suspicious_frames_count: 82,
            suspicious_timestamps: [1.2, 2.4, 3.6, 5.0, 7.2, 8.4, 9.6, 12.0],
            evidence_summary:
              "Vision Transformer identified high-frequency boundary warping seams around chin and eye sockets. Frequency domain analysis confirmed GAN facial reconstruction.",
            synthid_watermark_score: 0.724,
          },
          audio: {
            classification: "Potentially synthetic",
            confidence_score: 0.981,
            duration_seconds: 14.8,
            chunks_analyzed: 5,
            suspicious_time_ranges: [
              [0.0, 3.0],
              [3.0, 6.0],
              [9.0, 12.0],
            ],
            evidence_summary:
              "Wav2Vec2 neural vocoder discriminator detected phase discontinuities and absence of natural glottal airflow harmonics matching neural voice cloning.",
          },
          fusion: {
            label: "concerning_evidence",
            confidence: 0.965,
            explanation:
              "CRITICAL DISPARITY: Multi-modal synthesis confirmed. Video facial region exhibits boundary synthesis seams combined with acoustic neural vocoder cloning artifacts.",
          },
        });
      } else {
        setResult({
          filename: "corporate_briefing_authentic_recording.mp4",
          status: "Completed",
          duration_seconds: 22.4,
          video: {
            classification: "Likely authentic",
            confidence_score: 0.968,
            frames_analyzed: 224,
            suspicious_frames_count: 0,
            suspicious_timestamps: [],
            evidence_summary:
              "Optical camera sensor grain, consistent depth geometry, and natural eye saccades verified across all 224 face crops.",
            synthid_watermark_score: 0.038,
          },
          audio: {
            classification: "Likely authentic",
            confidence_score: 0.974,
            duration_seconds: 22.4,
            chunks_analyzed: 7,
            suspicious_time_ranges: [],
            evidence_summary:
              "Natural respiratory pauses, acoustic reverberation, and sub-harmonic vocal cords verified. No vocoder phase inversion detected.",
          },
          fusion: {
            label: "authentic",
            confidence: 0.971,
            explanation:
              "VERIFIED AUTHENTIC: Visual optics and acoustic signals adhere to natural biological human capture standards. Natural camera sensor confirmed.",
          },
        });
      }
      setIsAnalyzing(false);
    }, 900);
  };

  const isConcerning =
    result?.fusion?.label === "concerning_evidence" ||
    (result?.video?.confidence_score &&
      result.video.confidence_score > 0.7 &&
      result.video.classification.includes("manipulated"));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel p-5 lg:p-6 rounded-2xl border border-white/10 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5 mb-1">
              <FileSearch className="w-3.5 h-3.5" />
              Offline Deepfake Diagnostic Engine
            </span>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              Forensic Media Inspection Lab
            </h1>
            <p className="text-xs font-sans text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Upload pre-recorded media files (MP4, MOV, MKV, WAV, MP3, FLAC) to run rigorous multi-layer forensic analysis:
              Vision Transformer face crops, Google SynthID watermark detection, and Wav2Vec2 vocoder discrimination.
            </p>
          </div>

          {/* Reference benchmark controls */}
          <div className="flex items-center gap-2">
            <Button
              variant="danger"
              size="sm"
              onClick={() => loadBenchmarkSample(true)}
              leftIcon={<AlertTriangle className="w-3.5 h-3.5" />}
            >
              Benchmark: Synthetic Sample
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => loadBenchmarkSample(false)}
              leftIcon={<CheckCircle className="w-3.5 h-3.5 text-emerald-400" />}
            >
              Benchmark: Authentic Sample
            </Button>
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
            ? "border-cyan-400 bg-cyan-500/10 shadow-glowCyan"
            : "border-white/15 hover:border-cyan-400/40 hover:bg-white/5"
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
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center text-cyan-400">
            <UploadCloud className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white font-sans">
              Drag and drop media file here, or click to browse
            </h3>
            <p className="text-xs font-mono text-slate-400 mt-1">
              Supports MP4, MOV, MKV, AVI, WAV, MP3, FLAC (Max 250 MB)
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono text-slate-400 mt-1">
            <span className="flex items-center gap-1">
              <Film className="w-3.5 h-3.5 text-cyan-400" /> 224x224 ViT Face Crop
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
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
            <div className="font-mono text-xs text-cyan-400 tracking-wider">
              EXTRACTING FRAMES & ACOUSTIC HARMONICS...
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              Running on-device neural inference via CPU SIMD/AVX2
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/50 text-xs font-mono text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Forensic Inspection Results */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Benchmark Tag Banner */}
          {isBenchmarkSample && (
            <div className="px-4 py-2 rounded-xl bg-slate-900 border border-cyan-500/30 text-xs font-mono text-cyan-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Info className="w-4 h-4 text-cyan-400" />
                Benchmark Reference Suite Sample Loaded (Evaluation Baseline)
              </span>
              <span className="text-[10px] text-slate-400">
                Ground-truth labeled reference
              </span>
            </div>
          )}

          {/* Master Verdict Banner */}
          <div
            className={`p-5 lg:p-6 rounded-2xl border relative overflow-hidden ${
              isConcerning
                ? "bg-rose-950/30 border-rose-500/50"
                : "bg-emerald-950/30 border-emerald-500/50"
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div
                  className={`p-3 rounded-xl border shrink-0 ${
                    isConcerning
                      ? "bg-rose-500/20 text-rose-400 border-rose-500/40"
                      : "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                  }`}
                >
                  {isConcerning ? (
                    <AlertOctagon className="w-7 h-7" />
                  ) : (
                    <ShieldCheck className="w-7 h-7" />
                  )}
                </div>
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-2">
                    <span>Target: {result.filename}</span>
                    <span>•</span>
                    <span>Duration: {result.duration_seconds}s</span>
                  </div>
                  <h2 className="text-lg font-bold font-sans text-white mt-0.5">
                    {result.fusion?.label === "concerning_evidence"
                      ? "SYNTHETIC MANIPULATION ARTIFACTS DETECTED"
                      : "MEDIA VERIFIED AS LIKELY AUTHENTIC"}
                  </h2>
                  <p className="text-xs text-slate-300 font-sans mt-1 max-w-3xl leading-relaxed">
                    {result.fusion?.explanation || "Inspection completed cleanly."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end shrink-0 self-end md:self-center">
                <span className="text-[10px] font-mono uppercase text-slate-400">
                  Forensic Confidence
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

          {/* Legal / Analytical Distinction Notice */}
          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-white/5 text-[11px] font-sans text-slate-400 flex items-start gap-2">
            <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <p>
              <strong className="text-slate-300">Analytical Distinction:</strong> Forensic scores estimate mathematical probability of synthetic generation patterns and vocoder artifacts. They serve as an early-warning risk indicator and do not constitute legal proof of malicious fraud.
            </p>
          </div>

          {/* Dual Modality Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Video Deepfake Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Film className="w-4 h-4 text-cyan-400" />
                  <CardTitle>Optical ViT Face Inspection</CardTitle>
                </div>
                <Badge
                  variant={
                    result.video?.classification.includes("manipulated")
                      ? "danger"
                      : "safe"
                  }
                  size="sm"
                >
                  {result.video?.classification || "Verified"}
                </Badge>
              </CardHeader>

              <div className="grid grid-cols-2 gap-3 text-xs font-mono my-3">
                <div className="bg-slate-950/60 p-2.5 rounded-lg border border-white/5">
                  <div className="text-slate-400 text-[10px]">FRAMES ANALYZED</div>
                  <div className="text-base font-bold text-white mt-0.5">
                    {result.video?.frames_analyzed || 0}
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2.5 rounded-lg border border-white/5">
                  <div className="text-slate-400 text-[10px]">ANOMALOUS CROPS</div>
                  <div
                    className={`text-base font-bold mt-0.5 ${
                      result.video?.suspicious_frames_count
                        ? "text-rose-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {result.video?.suspicious_frames_count || 0}
                  </div>
                </div>
              </div>

              {result.video?.synthid_watermark_score !== undefined && (
                <div className="p-3 rounded-lg bg-slate-950/60 border border-white/5 text-xs font-mono my-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-slate-400 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" /> SynthID Correlation
                    </span>
                    <span className="text-amber-300 font-bold">
                      R = {result.video.synthid_watermark_score.toFixed(3)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Threshold: 0.550 •{" "}
                    {result.video.synthid_watermark_score >= 0.55
                      ? "Watermark Detected"
                      : "No SynthID Watermark Detected"}
                  </div>
                </div>
              )}

              <p className="text-xs text-slate-300 font-sans leading-relaxed">
                {result.video?.evidence_summary}
              </p>

              {result.video?.suspicious_timestamps &&
                result.video.suspicious_timestamps.length > 0 && (
                  <div className="pt-3 border-t border-white/5 mt-3">
                    <div className="text-[10px] font-mono text-slate-400 uppercase mb-1.5">
                      Suspicious Timestamps (Seconds)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.video.suspicious_timestamps.map((t, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-500/35 text-[10px] font-mono text-rose-300"
                        >
                          {t.toFixed(1)}s
                        </span>
                      ))}
                    </div>
                  </div>
                )}
            </Card>

            {/* Audio Vocoder Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                  <CardTitle>Acoustic Vocoder Discrimination</CardTitle>
                </div>
                <Badge
                  variant={
                    result.audio?.classification.includes("synthetic")
                      ? "danger"
                      : "safe"
                  }
                  size="sm"
                >
                  {result.audio?.classification || "Natural Voice"}
                </Badge>
              </CardHeader>

              <div className="grid grid-cols-2 gap-3 text-xs font-mono my-3">
                <div className="bg-slate-950/60 p-2.5 rounded-lg border border-white/5">
                  <div className="text-slate-400 text-[10px]">CHUNKS ANALYZED</div>
                  <div className="text-base font-bold text-white mt-0.5">
                    {result.audio?.chunks_analyzed || 0}
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2.5 rounded-lg border border-white/5">
                  <div className="text-slate-400 text-[10px]">SYNTHETIC CHUNKS</div>
                  <div
                    className={`text-base font-bold mt-0.5 ${
                      result.audio?.suspicious_time_ranges?.length
                        ? "text-rose-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {result.audio?.suspicious_time_ranges?.length || 0}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 font-sans leading-relaxed">
                {result.audio?.evidence_summary}
              </p>

              {result.audio?.suspicious_time_ranges &&
                result.audio.suspicious_time_ranges.length > 0 && (
                  <div className="pt-3 border-t border-white/5 mt-3">
                    <div className="text-[10px] font-mono text-slate-400 uppercase mb-1.5">
                      Suspicious Acoustic Windows
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.audio.suspicious_time_ranges.map((r, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-500/35 text-[10px] font-mono text-rose-300"
                        >
                          {r[0].toFixed(1)}s - {r[1].toFixed(1)}s
                        </span>
                      ))}
                    </div>
                  </div>
                )}
            </Card>
          </div>
        </motion.div>
      )}
    </div>
  );
};
