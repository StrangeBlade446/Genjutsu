import React, { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Scan, Eye, Cpu, CheckCircle2, AlertOctagon, HelpCircle } from "lucide-react";
import { Badge } from "./ui/Badge";
import { Tooltip } from "./ui/Tooltip";

interface VideoScanHUDProps {
  isActive: boolean;
  statusLabel?: string;
  fusionResult?: {
    label?: string;
    successful_inferences?: number;
    agreement?: string;
    explanation?: string;
    results?: Array<{
      model_id: string;
      status: string;
      decision?: string;
      raw_score?: number;
      detail?: string;
    }>;
  } | null;
}

export const VideoScanHUD: React.FC<VideoScanHUDProps> = ({
  isActive,
  statusLabel = "idle",
  fusionResult,
}) => {
  const [showPatchGrid, setShowPatchGrid] = useState(true);
  const shouldReduceMotion = useReducedMotion();

  const isAnomalous = statusLabel === "concerning_evidence";
  const isInferring = statusLabel === "inferring";
  const label = fusionResult?.label || statusLabel;

  return (
    <div className="glass-panel p-4 rounded-2xl border border-white/10 relative overflow-hidden">
      <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2.5">
        <div className="flex items-center gap-2">
          <Scan
            className={`w-4 h-4 ${isActive ? "text-cyan-400" : "text-slate-500"}`}
          />
          <h3 className="text-xs font-semibold text-slate-200 tracking-wider uppercase font-mono">
            Optical ViT Face Mesh & Reticle
          </h3>
          <Tooltip content="Vision Transformer (ViT-B/16) analyzes sampled video frames for facial boundary synthesis, GAN warping seams, and temporal discontinuities.">
            <button className="text-slate-500 hover:text-slate-300">
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          </Tooltip>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPatchGrid((v) => !v)}
            className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors border ${
              showPatchGrid
                ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/35"
                : "bg-slate-800 text-slate-400 border-slate-700"
            }`}
          >
            ViT Grid
          </button>

          <Badge
            variant={
              isAnomalous
                ? "danger"
                : isInferring
                ? "info"
                : isActive
                ? "safe"
                : "neutral"
            }
            size="sm"
            dot={isActive}
            pulsing={isAnomalous || isInferring}
          >
            {isAnomalous
              ? "Synthesis Seam"
              : isInferring
              ? "Inspecting"
              : isActive
              ? "Authentic"
              : "Standby"}
          </Badge>
        </div>
      </div>

      <div className="relative rounded-xl overflow-hidden bg-slate-950/90 border border-white/10 aspect-video flex items-center justify-center">
        {/* Subtle background grid pattern */}
        <div className="absolute inset-0 bg-grid-cyber opacity-20 pointer-events-none" />

        {isActive ? (
          <>
            {/* Subtle Scanning Line when inspecting */}
            {!shouldReduceMotion && (
              <motion.div
                className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent pointer-events-none"
                animate={{ top: ["0%", "100%", "0%"] }}
                transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
              />
            )}

            {/* Facial Region Inspection Target */}
            <div
              className={`relative w-48 h-56 rounded-xl border flex flex-col justify-between p-2.5 transition-colors ${
                isAnomalous
                  ? "border-rose-500 bg-rose-500/10 ring-1 ring-rose-500/30"
                  : isInferring
                  ? "border-cyan-400/50 bg-cyan-500/5 ring-1 ring-cyan-400/20"
                  : "border-slate-700/60 bg-slate-900/30"
              }`}
            >
              {/* Corner brackets */}
              <div className="absolute -top-1 -left-1 w-2.5 h-2.5 border-t-2 border-l-2 border-cyan-400" />
              <div className="absolute -top-1 -right-1 w-2.5 h-2.5 border-t-2 border-r-2 border-cyan-400" />
              <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 border-b-2 border-l-2 border-cyan-400" />
              <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 border-b-2 border-r-2 border-cyan-400" />

              {/* Header inside bounding box */}
              <div className="flex items-center justify-between text-[9px] font-mono">
                <span className="text-cyan-400 flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  ROI: 224x224
                </span>
                <span className="text-slate-400">
                  {isInferring ? "SAMPLING" : "LOCKED"}
                </span>
              </div>

              {/* ViT 14x14 Patch Overlay */}
              {showPatchGrid && (
                <div className="absolute inset-4 grid grid-cols-4 grid-rows-4 gap-1 opacity-25 pointer-events-none">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <div
                      key={i}
                      className="border border-cyan-400/40 rounded-[2px]"
                    />
                  ))}
                </div>
              )}

              {/* Footer status inside box */}
              <div className="flex items-center justify-between text-[9px] font-mono">
                <span className="text-slate-400">1.0 FPS SAMPLING</span>
                <span
                  className={
                    isAnomalous
                      ? "text-rose-400 font-bold"
                      : "text-emerald-400 font-semibold"
                  }
                >
                  {isAnomalous ? "ANOMALY" : "CLEAR"}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="text-center font-mono text-xs text-slate-500 space-y-1">
            <Scan className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <div className="text-slate-400 font-medium">OPTICAL SENSOR IDLE</div>
            <div className="text-[11px] text-slate-600">
              Engage Live Sentinel to start GDI/MSS window sampling
            </div>
          </div>
        )}
      </div>

      {/* Forensic Telemetry Footer */}
      <div className="mt-3 pt-2.5 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="text-slate-400 flex items-center gap-2">
          <Cpu className="w-3.5 h-3.5 text-cyan-400" />
          <span>RUNTIME: ViT-B/16 (TorchScript CPU)</span>
        </div>
        <div className="text-slate-400">
          {fusionResult?.agreement
            ? `FUSION: ${fusionResult.agreement.replace(/_/g, " ").toUpperCase()}`
            : "STATE: STANDBY"}
        </div>
      </div>
    </div>
  );
};
