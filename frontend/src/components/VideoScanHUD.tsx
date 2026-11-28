import React, { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Scan, Eye, Cpu, HelpCircle } from "lucide-react";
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

  return (
    <div className="bg-white p-5 rounded-3xl border border-[#E4E7EC] relative overflow-hidden shadow-genjutsu">
      <div className="flex items-center justify-between mb-3 border-b border-[#F2F4F7] pb-2.5">
        <div className="flex items-center gap-2">
          <Scan
            className={`w-4 h-4 ${isActive ? "text-[#C52B3A]" : "text-[#AEB8C3]"}`}
          />
          <h3 className="text-xs font-bold text-[#17191D] tracking-wider uppercase font-mono">
            Optical ViT Face Mesh & Reticle
          </h3>
          <Tooltip content="Vision Transformer (ViT-B/16) analyzes sampled video frames for facial boundary synthesis, GAN warping seams, and temporal discontinuities.">
            <button className="text-[#667085] hover:text-[#17191D]">
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          </Tooltip>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPatchGrid((v) => !v)}
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono transition-colors border ${
              showPatchGrid
                ? "bg-[#17191D]/10 text-[#17191D] border-[#17191D]/20 font-semibold"
                : "bg-[#F2F4F7] text-[#667085] border-[#E4E7EC]"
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

      <div className="relative rounded-2xl overflow-hidden bg-[#F8F9FA] border border-[#E4E7EC] aspect-video flex items-center justify-center">
        {isActive ? (
          <>
            {/* Subtle Scanning Line when inspecting */}
            {!shouldReduceMotion && (
              <motion.div
                className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[#C52B3A]/60 to-transparent pointer-events-none"
                animate={{ top: ["0%", "100%", "0%"] }}
                transition={{ repeat: Infinity, duration: 3.5, ease: "linear" }}
              />
            )}

            {/* Facial Region Inspection Target */}
            <div
              className={`relative w-48 h-56 rounded-2xl border flex flex-col justify-between p-3 transition-colors ${
                isAnomalous
                  ? "border-[#C52B3A] bg-[#C52B3A]/5 ring-1 ring-[#C52B3A]/20"
                  : isInferring
                  ? "border-[#17191D]/40 bg-white/60 shadow-sm"
                  : "border-[#E4E7EC] bg-white/40"
              }`}
            >
              {/* Corner brackets */}
              <div className="absolute -top-1 -left-1 w-2.5 h-2.5 border-t-2 border-l-2 border-[#17191D]" />
              <div className="absolute -top-1 -right-1 w-2.5 h-2.5 border-t-2 border-r-2 border-[#17191D]" />
              <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 border-b-2 border-l-2 border-[#17191D]" />
              <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 border-b-2 border-r-2 border-[#17191D]" />

              {/* Header inside bounding box */}
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-[#17191D] font-bold flex items-center gap-1">
                  <Eye className="w-3 h-3 text-[#C52B3A]" />
                  ROI: 224x224
                </span>
                <span className="text-[#667085]">
                  {isInferring ? "SAMPLING" : "LOCKED"}
                </span>
              </div>

              {/* ViT 14x14 Patch Overlay */}
              {showPatchGrid && (
                <div className="absolute inset-4 grid grid-cols-4 grid-rows-4 gap-1 opacity-20 pointer-events-none">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <div
                      key={i}
                      className="border border-[#17191D]/40 rounded-[2px]"
                    />
                  ))}
                </div>
              )}

              {/* Footer status inside box */}
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-[#667085]">1.0 FPS SAMPLING</span>
                <span
                  className={
                    isAnomalous
                      ? "text-[#C52B3A] font-bold"
                      : "text-[#0E7A53] font-semibold"
                  }
                >
                  {isAnomalous ? "ANOMALY" : "CLEAR"}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="text-center font-mono text-xs text-[#667085] space-y-1">
            <Scan className="w-8 h-8 text-[#AEB8C3] mx-auto mb-2" />
            <div className="text-[#17191D] font-bold">OPTICAL SENSOR IDLE</div>
            <div className="text-[11px] text-[#667085]">
              Engage Live Sentinel to start GDI/MSS window sampling
            </div>
          </div>
        )}
      </div>

      {/* Forensic Telemetry Footer */}
      <div className="mt-3 pt-2.5 border-t border-[#F2F4F7] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="text-[#667085] flex items-center gap-2">
          <Cpu className="w-3.5 h-3.5 text-[#17191D]" />
          <span>RUNTIME: ViT-B/16 (TorchScript CPU)</span>
        </div>
        <div className="text-[#667085]">
          {fusionResult?.agreement
            ? `FUSION: ${fusionResult.agreement.replace(/_/g, " ").toUpperCase()}`
            : "STATE: STANDBY"}
        </div>
      </div>
    </div>
  );
};
