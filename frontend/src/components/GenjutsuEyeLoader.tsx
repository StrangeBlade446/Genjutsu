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
  minDurationMs = 3800, // Slower, majestic, cinematic timing
}) => {
  // Stages: 1=appear, 2=expand, 3=contract, 4=rotate-return, 5=reveal
  const [stage, setStage] = useState<number>(1);
  const [phaseText, setPhaseText] = useState<string>("INITIALIZING OPTICAL NEURAL INTERFACE");

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      const t = setTimeout(onComplete, 250);
      return () => clearTimeout(t);
    }

    const duration = isInitialLaunch ? minDurationMs : 2000;
    const stage1Duration = duration * 0.28; // ~1060ms: Gaze at the detailed mechanical eye
    const stage2Duration = duration * 0.28; // ~1060ms: Majestic full-screen expansion
    const stage3Duration = duration * 0.22; // ~830ms: Controlled contraction
    const stage4Duration = duration * 0.22; // ~830ms: High-precision rotation return

    // Stage 1 -> 2: Expansion
    const t1 = setTimeout(() => {
      setStage(2);
      setPhaseText("TRANSFORMATION SEQUENCE ACTIVE");
    }, stage1Duration);

    // Stage 2 -> 3: Contraction
    const t2 = setTimeout(() => {
      setStage(3);
      setPhaseText("ALIGNING BIOLOGICAL TOPOGRAPHY");
    }, stage1Duration + stage2Duration);

    // Stage 3 -> 4: Rotating Return
    const t3 = setTimeout(() => {
      setStage(4);
      setPhaseText("GENJUTSU SYNCHRONIZED");
    }, stage1Duration + stage2Duration + stage3Duration);

    // Stage 4 -> 5: Complete & Reveal
    const t4 = setTimeout(() => {
      setStage(5);
      setTimeout(onComplete, 350);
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
          transition={{ duration: 0.45, ease: "easeInOut" }}
          className="fixed inset-0 z-50 bg-[#F8F9FA] flex flex-col items-center justify-center p-6 select-none overflow-hidden font-sans"
        >
          {/* Subtle Geometric Background Reticles */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40">
            <div className="w-[640px] h-[640px] rounded-full border border-[#E4E7EC]" />
            <div className="absolute w-[980px] h-[980px] rounded-full border border-dashed border-[#AEB8C3]/40 animate-spin-very-slow" />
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
                  ? 0.78 // Contraction
                  : 1.0, // Stable resting size
              rotate:
                stage === 1
                  ? 0
                  : stage === 2
                  ? 120
                  : stage === 3
                  ? 240
                  : 360,
            }}
            transition={{
              type: "spring",
              stiffness: stage === 2 ? 65 : 120, // Smoother, slower spring
              damping: stage === 2 ? 14 : 18,
              mass: 1.0,
            }}
            className="relative z-10 flex items-center justify-center"
          >
            <GenjutsuEyeLogo
              size={130}
              isRotating={true}
              rotationSpeed={stage === 2 ? "fast" : "normal"}
            />
          </motion.div>

          {/* Branded Label & Cinematic Subtitle */}
          <motion.div
            animate={{
              opacity: stage === 2 ? 0.05 : 1,
              y: stage === 2 ? 30 : 0,
            }}
            transition={{ duration: 0.4 }}
            className="mt-10 flex flex-col items-center text-center z-10"
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="text-base font-black tracking-tighter text-[#17191D]">
                GENJUTSU
              </span>
              <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-[#17191D] text-white font-bold">
                BEYOND THE HUMAN INTERFACE
              </span>
            </div>
            <p className="text-xs font-mono text-[#667085] tracking-widest uppercase">
              {phaseText}
            </p>
          </motion.div>

          {/* Skip Bypass Button */}
          <div className="absolute bottom-8 flex items-center justify-between w-full max-w-md px-6">
            <button
              onClick={onComplete}
              className="text-xs font-mono text-[#667085] hover:text-[#C52B3A] transition-colors py-1.5 px-3 rounded-xl hover:bg-white border border-transparent hover:border-[#E4E7EC] focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none"
            >
              Skip (Esc)
            </button>
            <span className="text-[10px] font-mono text-[#AEB8C3] tracking-widest">
              AI TO HUMAN METAMORPHOSIS
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default GenjutsuEyeLoader;
