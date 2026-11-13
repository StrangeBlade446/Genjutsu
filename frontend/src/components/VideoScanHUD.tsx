import React, { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Scan, Eye, Sparkles, Cpu, CheckCircle2, AlertOctagon } from "lucide-react";
import { Badge } from "./ui/Badge";

interface VideoScanHUDProps {
  isActive: boolean;
  statusLabel?: string;
  confidence?: number;
  explanation?: string;
  watermarkScore?: number;
}

export const VideoScanHUD: React.FC<VideoScanHUDProps> = ({
  isActive,
  statusLabel = "idle",
  confidence = 0.95,
  explanation,
  watermarkScore = 0.04,
}) => {
  const [showPatchGrid, setShowPatchGrid] = useState(true);
  const [showSynthIDScan, setShowSynthIDScan] = useState(true);
  const shouldReduceMotion = useReducedMotion();

  const isFake = statusLabel === "concerning_evidence";

  return (
    <div className="glass-panel p-4 rounded-xl border border-white/10 relative overflow-hidden">
      <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
        <div className="flex items-center gap-2">
          <Scan
            className={`w-4 h-4 ${isActive ? "text-cyan-400" : "text-slate-500"}`}
          />
          <h3 className="text-xs font-semibold text-slate-200 tracking-wider uppercase font-mono">
            Optical ViT Face Mesh & Reticle
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPatchGrid((v) => !v)}
            className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors border ${
              showPatchGrid
                ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/35"
                : "bg-slate-800 text-slate-400 border-slate-700"
            }`}
          >
            ViT Grid
          </button>
          <button
            onClick={() => setShowSynthIDScan((v) => !v)}
            className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors border ${
              showSynthIDScan
                ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                : "bg-slate-800 text-slate-400 border-slate-700"
            }`}
          >
            SynthID
          </button>
          <Badge
            variant={isFake ? "danger" : isActive ? "safe" : "neutral"}
            size="sm"
            dot={isActive}
            pulsing={isFake}
          >
            {isFake
              ? "Synthesis Seam"
              : isActive
              ? "Face Verified"
              : "Standby"}
          </Badge>
        </div>
      </div>

      <div className="relative rounded-lg overflow-hidden bg-slate-950/80 border border-white/10 aspect-video flex items-center justify-center">
        {/* Subtle background grid pattern */}
        <div className="absolute inset-0 bg-grid-cyber opacity-20 pointer-events-none" />

        {isActive ? (
          <>
            {/* Subtle Scanning Line */}
            {!shouldReduceMotion && (
              <motion.div
                className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent"
                animate={{ top: ["0%", "100%", "0%"] }}
                transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
              />
            )}

            {/* Facial Region Bounding Box */}
            <div
              className={`relative w-48 h-56 rounded-lg border flex flex-col justify-between p-2.5 transition-colors ${
                isFake
                  ? "border-rose-500 bg-rose-500/10 ring-1 ring-rose-500/40"
                  : "border-cyan-400/70 bg-cyan-500/5 ring-1 ring-cyan-400/20"
              }`}
            >
              {/* Corner brackets */}
              <div className="absolute -top-1 -left-1 w-2.5 h-2.5 border-t-2 border-l-2 border-cyan-400" />
              <div className="absolute -top-1 -right-1 w-2.5 h-2.5 border-t-2 border-r-2 border-cyan-400" />
              <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 border-b-2 border-l-2 border-cyan-400" />
              <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 border-b-2 border-r-2 border-cyan-400" />

              {/* Top Tag: Face Detector & Landmark Status */}
              <div className="flex items-center justify-between text-[9px] font-mono">
                <span className="bg-slate-950/80 px-1.5 py-0.5 rounded text-cyan-300 border border-cyan-500/30 flex items-center gap-1">
                  <Eye className="w-2.5 h-2.5" /> 224x224 CROP
                </span>
                <span className="bg-slate-950/80 px-1.5 py-0.5 rounded text-emerald-400 border border-emerald-500/30">
                  LANDMARKS: OK
                </span>
              </div>

              {/* ViT 16x16 Patch Grid Overlay */}
              {showPatchGrid && (
                <div className="grid grid-cols-4 grid-rows-4 gap-1 p-1 h-32 opacity-35">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <div
                      key={i}
                      className={`border rounded-sm transition-all duration-300 ${
                        isFake && (i === 5 || i === 6 || i === 9 || i === 10)
                          ? "border-rose-400 bg-rose-500/30"
                          : "border-cyan-500/30 bg-cyan-500/5"
                      }`}
                    />
                  ))}
                </div>
              )}

              {/* Bottom Tag: ViT Inference Score */}
              <div className="flex items-center justify-between text-[9px] font-mono mt-auto">
                <span className="text-slate-400">ViT-B/16 ~205ms</span>
                <span
                  className={`font-bold ${
                    isFake ? "text-rose-400" : "text-emerald-400"
                  }`}
                >
                  {(confidence * 100).toFixed(1)}%
                </span>
              </div>
            </div>

            {/* Bottom-right SynthID Watermark Reticle */}
            {showSynthIDScan && (
              <div className="absolute bottom-3 right-3 bg-slate-950/90 border border-white/10 rounded-lg p-2 text-[10px] font-mono text-slate-300 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <div>
                  <div className="text-[9px] text-slate-400">SYNTHID EMBEDDING</div>
                  <div className="font-semibold text-amber-300">
                    R = {watermarkScore.toFixed(3)} (Threshold 0.550)
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center p-6 text-slate-500 font-mono text-xs flex flex-col items-center gap-2">
            <Scan className="w-8 h-8 text-slate-600 mb-1" />
            <div className="text-slate-400 font-medium">OPTICAL SENSOR STANDBY</div>
            <div className="text-[11px] text-slate-500 max-w-xs">
              Select an authorized display or window to inspect live composited frames with on-device Vision Transformers.
            </div>
          </div>
        )}

        {/* HUD Frame Border Corners */}
        <div className="absolute top-2 left-2 text-[9px] font-mono text-slate-500">
          MSS / GDI 1.0 FPS
        </div>
        <div className="absolute top-2 right-2 flex items-center gap-1 text-[9px] font-mono text-slate-400">
          <Cpu className="w-3 h-3 text-cyan-400" /> CPU SIMD/AVX2
        </div>
      </div>

      {explanation && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mt-3 p-2.5 rounded-lg text-xs flex items-start gap-2 border font-mono ${
            isFake
              ? "bg-rose-950/30 text-rose-300 border-rose-500/35"
              : "bg-emerald-950/25 text-emerald-300 border-emerald-500/25"
          }`}
        >
          {isFake ? (
            <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div className="leading-relaxed">{explanation}</div>
        </motion.div>
      )}
    </div>
  );
};
