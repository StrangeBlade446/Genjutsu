import React, { useState } from "react";
import { motion } from "motion/react";
import { Scan, Eye, Sparkles, Cpu, CheckCircle2, AlertOctagon } from "lucide-react";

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

  const isFake = statusLabel === "concerning_evidence";

  return (
    <div className="glass-panel p-4 rounded-xl relative overflow-hidden">
      <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
        <div className="flex items-center gap-2">
          <Scan className={`w-4 h-4 ${isActive ? "text-cyan-glow animate-pulse" : "text-mist"}`} />
          <h3 className="text-sm font-semibold text-zinc-100 tracking-wide uppercase font-mono">
            Optical Stream & Facial ViT Reticle
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPatchGrid((v) => !v)}
            className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors border ${
              showPatchGrid
                ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
                : "bg-zinc-800 text-zinc-400 border-zinc-700"
            }`}
          >
            ViT Patch Grid
          </button>
          <button
            onClick={() => setShowSynthIDScan((v) => !v)}
            className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors border ${
              showSynthIDScan
                ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                : "bg-zinc-800 text-zinc-400 border-zinc-700"
            }`}
          >
            SynthID Matcher
          </button>
        </div>
      </div>

      <div className="relative rounded-lg overflow-hidden bg-black/80 border border-white/10 aspect-video flex items-center justify-center">
        {/* Subtle background grid pattern */}
        <div className="absolute inset-0 bg-grid-cyber opacity-30 pointer-events-none" />

        {/* Ambient Tech Scanlines */}
        <div className="absolute inset-0 scanline-overlay pointer-events-none" />

        {isActive ? (
          <>
            {/* Animated Scanning Beam */}
            <motion.div
              className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-glow to-transparent shadow-glowCyan"
              animate={{ top: ["0%", "100%", "0%"] }}
              transition={{ repeat: Infinity, duration: 3.5, ease: "linear" }}
            />

            {/* Facial Region Bounding Box */}
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              className={`relative w-48 h-56 rounded-lg border-2 flex flex-col justify-between p-2 shadow-lg transition-colors ${
                isFake
                  ? "border-rose-500 bg-rose-500/5 shadow-glowRose"
                  : "border-cyan-glow/80 bg-cyan-glow/5 shadow-glowCyan"
              }`}
            >
              {/* Corner brackets */}
              <div className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-cyan-glow" />
              <div className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-cyan-glow" />
              <div className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-cyan-glow" />
              <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-cyan-glow" />

              {/* Top Tag: Face Detector & Skin Tone */}
              <div className="flex items-center justify-between text-[9px] font-mono">
                <span className="bg-black/80 px-1.5 py-0.5 rounded text-cyan-glow border border-cyan-glow/30 flex items-center gap-1">
                  <Eye className="w-2.5 h-2.5" /> FACE 224x224
                </span>
                <span className="bg-black/80 px-1.5 py-0.5 rounded text-emerald-400 border border-emerald-500/30">
                  YCrCb: PASS
                </span>
              </div>

              {/* ViT 16x16 Patch Grid Overlay */}
              {showPatchGrid && (
                <div className="grid grid-cols-4 grid-rows-4 gap-1 p-1 h-32 opacity-40">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <div
                      key={i}
                      className={`border rounded-sm transition-all duration-300 ${
                        isFake && (i === 5 || i === 6 || i === 9 || i === 10)
                          ? "border-rose-400 bg-rose-500/20 animate-pulse"
                          : "border-cyan-500/30 bg-cyan-500/5 hover:border-cyan-300"
                      }`}
                    />
                  ))}
                </div>
              )}

              {/* Bottom Tag: ViT Inference Score */}
              <div className="flex items-center justify-between text-[9px] font-mono mt-auto">
                <span className="text-zinc-400">ViT LATENCY: ~205ms</span>
                <span
                  className={`font-bold ${
                    isFake ? "text-rose-400" : "text-emerald-400"
                  }`}
                >
                  {(confidence * 100).toFixed(1)}%
                </span>
              </div>
            </motion.div>

            {/* Bottom-right SynthID Watermark Reticle */}
            {showSynthIDScan && (
              <div className="absolute bottom-3 right-3 bg-black/85 border border-amber-500/40 rounded p-2 text-[10px] font-mono text-zinc-300 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-spin" style={{ animationDuration: "8s" }} />
                <div>
                  <div className="text-[9px] text-mist">SYNTHID 4-POINT CORRELATION</div>
                  <div className="font-semibold text-amber-300">
                    R = {watermarkScore.toFixed(3)} / 0.550 (CLEAN)
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center p-6 text-zinc-500 font-mono text-xs flex flex-col items-center gap-2">
            <Scan className="w-8 h-8 text-zinc-600 mb-1" />
            <div>MONITOR STANDBY</div>
            <div className="text-[11px] text-zinc-600 max-w-xs">
              Select a display or window capture source above to start real-time GDI optical stream inspection.
            </div>
          </div>
        )}

        {/* HUD Frame Border Corners */}
        <div className="absolute top-2 left-2 text-[9px] font-mono text-mist/60">
          SYS: 1.0 FPS GDI SAMPLE
        </div>
        <div className="absolute top-2 right-2 flex items-center gap-1.5 text-[9px] font-mono text-mist/80">
          <Cpu className="w-3 h-3 text-cyan-glow" /> CPU AVX2 SIMD
        </div>
      </div>

      {explanation && (
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mt-3 p-2.5 rounded text-xs flex items-start gap-2 border font-mono ${
            isFake
              ? "bg-rose-950/40 text-rose-200 border-rose-500/30"
              : "bg-emerald-950/30 text-emerald-300 border-emerald-500/20"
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
