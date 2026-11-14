import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { GenjutsuEyeLogo } from "./GenjutsuEyeLogo";

interface GenjutsuEyeLoaderProps {
  onComplete: () => void;
  isInitialLaunch?: boolean;
  minDurationMs?: number;
}

export const GenjutsuEyeLoader: React.FC<GenjutsuEyeLoaderProps> = ({
  onComplete,
  isInitialLaunch = true,
  minDurationMs = 2500, // Exactly 2.5s long
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const eyeRef = useRef<HTMLDivElement | null>(null);
  const ringOuterRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  const [phaseText, setPhaseText] = useState<string>("INITIALIZING OPTICAL NEURAL INTERFACE");

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      const t = setTimeout(onComplete, 250);
      return () => clearTimeout(t);
    }

    const durationSec = (minDurationMs || 2500) / 1000;
    const stage1Duration = durationSec * 0.28; // ~0.70s: calibration
    const stage2Duration = durationSec * 0.28; // ~0.70s: full viewport expansion
    const stage3Duration = durationSec * 0.22; // ~0.55s: contraction
    const stage4Duration = durationSec * 0.22; // ~0.55s: equilibrium return

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          gsap.to(containerRef.current, {
            opacity: 0,
            duration: 0.35,
            ease: "power2.inOut",
            onComplete,
          });
        },
      });
      timelineRef.current = tl;

      // Stage 1: Stable inspection & calibration
      tl.set(eyeRef.current, { scale: 0.85, rotation: 0, opacity: 0 });
      tl.to(eyeRef.current, {
        opacity: 1,
        scale: 1.0,
        rotation: 30,
        duration: stage1Duration,
        ease: "power2.out",
        onStart: () => setPhaseText("OPTICAL MATRIX CALIBRATION"),
      });

      // Stage 2: Majestic full-screen expansion (5.8x)
      tl.to(
        eyeRef.current,
        {
          scale: 5.8,
          rotation: 180,
          duration: stage2Duration,
          ease: "power3.inOut",
          onStart: () => setPhaseText("TRANSFORMATION SEQUENCE ACTIVE"),
        },
        `+=${0.02}`
      );
      tl.to(
        textRef.current,
        {
          opacity: 0.08,
          y: 20,
          duration: stage2Duration * 0.6,
          ease: "power2.inOut",
        },
        "<"
      );

      // Stage 3: Controlled geometric contraction (0.78x)
      tl.to(
        eyeRef.current,
        {
          scale: 0.78,
          rotation: 300,
          duration: stage3Duration,
          ease: "power2.inOut",
          onStart: () => setPhaseText("ALIGNING BIOLOGICAL TOPOGRAPHY"),
        },
        `+=${0.02}`
      );
      tl.to(
        textRef.current,
        {
          opacity: 1,
          y: 0,
          duration: stage3Duration,
          ease: "power2.out",
        },
        "<"
      );

      // Stage 4: High-precision rotating return into focal equilibrium
      tl.to(
        eyeRef.current,
        {
          scale: 1.0,
          rotation: 360,
          duration: stage4Duration,
          ease: "expo.out",
          onStart: () => setPhaseText("GENJUTSU SYNCHRONIZED"),
        },
        `+=${0.02}`
      );

      // Background decorative ring continuous rotation
      gsap.to(ringOuterRef.current, {
        rotation: 360,
        duration: 25,
        repeat: -1,
        ease: "none",
      });
    }, containerRef);

    return () => {
      ctx.revert();
    };
  }, [minDurationMs, onComplete]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-[#F8F9FA] flex flex-col items-center justify-center p-6 select-none overflow-hidden font-sans"
    >
      {/* Subtle Geometric Reticles */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40">
        <div className="w-[640px] h-[640px] rounded-full border border-[#E4E7EC]" />
        <div
          ref={ringOuterRef}
          className="absolute w-[980px] h-[980px] rounded-full border border-dashed border-[#AEB8C3]/50"
        />
      </div>

      {/* Central Eye Animated via GSAP Timeline */}
      <div
        ref={eyeRef}
        className="relative z-10 flex items-center justify-center will-change-transform"
      >
        <GenjutsuEyeLogo size={130} isRotating={true} rotationSpeed="normal" />
      </div>

      {/* Branded Label & Dynamic Status */}
      <div
        ref={textRef}
        className="mt-10 flex flex-col items-center text-center z-10 will-change-transform"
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
      </div>
    </div>
  );
};

export default GenjutsuEyeLoader;
