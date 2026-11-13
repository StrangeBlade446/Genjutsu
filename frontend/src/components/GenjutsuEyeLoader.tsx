import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { GenjutsuEyeLogo } from "./GenjutsuEyeLogo";

interface GenjutsuEyeLoaderProps {
  onComplete: () => void;
  isInitialLaunch?: boolean;
  minDurationMs?: number;
}

export const GenjutsuEyeLoader: React.FC<GenjutsuEyeLoaderProps> = ({
  onComplete,
  isInitialLaunch = true,
  minDurationMs = 1400,
}) => {
  // Stages: 1=appear, 2=expand, 3=contract, 4=rotate-return, 5=reveal
  const [stage, setStage] = useState<number>(1);
  const [statusText, setStatusText] = useState<string>("CALIBRATING MECHANICAL IRIS");

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      const t = setTimeout(onComplete, 250);
      return () => clearTimeout(t);
    }

    const duration = isInitialLaunch ? minDurationMs : 750;
    const stageDuration = duration / 4;

    // Stage 1 -> 2: Expansion
    const t1 = setTimeout(() => {
      setStage(2);
      setStatusText("OPTICAL NEURAL SYNCHRONIZATION");
    }, stageDuration);

    // Stage 2 -> 3: Rapid Contraction
    const t2 = setTimeout(() => {
      setStage(3);
      setStatusText("RESOLVING BIOLOGICAL TOPOGRAPHY");
    }, stageDuration * 2);

    // Stage 3 -> 4: Rotating Return
    const t3 = setTimeout(() => {
      setStage(4);
      setStatusText("GENJUTSU READY");
    }, stageDuration * 3);

    // Stage 4 -> 5: Complete & Reveal
    const t4 = setTimeout(() => {
      setStage(5);
      setTimeout(onComplete, 220);
    }, duration);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [isInitialLaunch, minDurationMs, onComplete]);

  return (
    <AnimatePresence>
      {stage < 5 && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="fixed inset-0 z-50 bg-[#F8F9FA] flex flex-col items-center justify-center p-6 select-none overflow-hidden font-sans"
        >
          {/* Subtle Geometric Background Reticles */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40">
            <div className="w-[600px] h-[600px] rounded-full border border-[#E4E7EC]" />
            <div className="absolute w-[900px] h-[900px] rounded-full border border-dashed border-[#AEB8C3]/30 animate-spin-very-slow" />
          </div>

          {/* Central Eye with Multi-Stage Scale and Rotation Transform */}
          <motion.div
            animate={{
              scale:
                stage === 1
                  ? 1.0
                  : stage === 2
                  ? 5.8 // Dramatic full-screen viewport fill
                  : stage === 3
                  ? 0.75 // Rapid contraction past center
                  : 1.0, // Stable resting size
              rotate:
                stage === 1
                  ? 0
                  : stage === 2
                  ? 90
                  : stage === 3
                  ? 270
                  : 360,
            }}
            transition={{
              type: "spring",
              stiffness: stage === 2 ? 140 : 260,
              damping: stage === 2 ? 16 : 22,
              mass: 0.8,
            }}
            className="relative z-10 flex items-center justify-center"
          >
            <GenjutsuEyeLogo
              size={120}
              isRotating={stage >= 2}
              rotationSpeed={stage === 2 ? "fast" : "normal"}
            />
          </motion.div>

          {/* Branded Label & Dynamic Diagnostics */}
          <motion.div
            animate={{
              opacity: stage === 2 ? 0.1 : 1,
              y: stage === 2 ? 40 : 0,
            }}
            transition={{ duration: 0.2 }}
            className="mt-8 flex flex-col items-center text-center z-10"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-sm font-bold tracking-tight text-[#17191D]">
                GENJUTSU
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#17191D] text-white font-semibold">
                SENTINEL
              </span>
            </div>
            <p className="text-xs font-mono text-[#667085] tracking-wide">
              {statusText}
            </p>
          </motion.div>

          {/* Skip Bypass Button */}
          <div className="absolute bottom-6 flex items-center justify-between w-full max-w-sm px-4">
            <button
              onClick={onComplete}
              className="text-xs font-mono text-[#667085] hover:text-[#C52B3A] transition-colors py-1.5 px-3 rounded-lg hover:bg-white border border-transparent hover:border-[#E4E7EC] focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none"
            >
              Skip Calibration (Esc)
            </button>
            <span className="text-[10px] font-mono text-[#AEB8C3]">
              ZERO-EGRESS ON-DEVICE
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default GenjutsuEyeLoader;
