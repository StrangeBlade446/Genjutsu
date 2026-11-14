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
  minDurationMs = 1500, // Calibrated exactly to 1.5s as requested
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const eyeRef = useRef<HTMLDivElement | null>(null);
  const ringOuterRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  const [phaseText, setPhaseText] = useState<string>("SYNCHRONIZING OPTICAL NEURAL MATRIX");

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      const t = setTimeout(onComplete, 150);
      return () => clearTimeout(t);
    }

    const durationSec = (minDurationMs || 1500) / 1000; // 1.5s
    const stage1Duration = durationSec * 0.26; // ~0.39s: calibration
    const stage2Duration = durationSec * 0.30; // ~0.45s: full-viewport expansion
    const stage3Duration = durationSec * 0.22; // ~0.33s: contraction
    const stage4Duration = durationSec * 0.22; // ~0.33s: snap equilibrium

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          gsap.to(containerRef.current, {
            opacity: 0,
            duration: 0.25,
            ease: "power2.inOut",
            onComplete,
          });
        },
      });
      timelineRef.current = tl;

      // Stage 1: Initial Calibration
      tl.set(eyeRef.current, { scale: 0.88, rotation: 0, opacity: 0 });
      tl.to(eyeRef.current, {
        opacity: 1,
        scale: 1.0,
        rotation: 40,
        duration: stage1Duration,
        ease: "power2.out",
        onStart: () => setPhaseText("OPTICAL MATRIX CALIBRATION"),
      });

      // Stage 2: Majestic Full-Screen Expansion (5.8x)
      tl.to(
        eyeRef.current,
        {
          scale: 5.8,
          rotation: 180,
          duration: stage2Duration,
          ease: "power3.inOut",
          onStart: () => setPhaseText("TRANSFORMATION SEQUENCE ACTIVE"),
        },
        `+=${0.01}`
      );
      tl.to(
        textRef.current,
        {
          opacity: 0.05,
          y: 15,
          duration: stage2Duration * 0.6,
          ease: "power2.inOut",
        },
        "<"
      );

      // Stage 3: Controlled Geometric Contraction (0.78x)
      tl.to(
        eyeRef.current,
        {
          scale: 0.78,
          rotation: 300,
          duration: stage3Duration,
          ease: "power2.inOut",
          onStart: () => setPhaseText("ALIGNING TOPOGRAPHY"),
        },
        `+=${0.01}`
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

      // Stage 4: High-Precision Equilibrium Return
      tl.to(
        eyeRef.current,
        {
          scale: 1.0,
          rotation: 360,
          duration: stage4Duration,
          ease: "expo.out",
          onStart: () => setPhaseText("GENJUTSU READY"),
        },
        `+=${0.01}`
      );

      // Ambient outer ring rotation
      gsap.to(ringOuterRef.current, {
        rotation: 360,
        duration: 18,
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
      className="fixed inset-0 z-50 bg-gradient-to-br from-[#2a0408] via-[#4a070d] to-[#120204] text-white flex flex-col items-center justify-center p-6 select-none overflow-hidden font-sans"
    >
      {/* Subtle Geometric Reticles */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40">
        <div className="w-[640px] h-[640px] rounded-full border border-[#FF4D5E]/20" />
        <div
          ref={ringOuterRef}
          className="absolute w-[980px] h-[980px] rounded-full border border-dashed border-[#C52B3A]/30"
        />
      </div>

      {/* Central Eye Animated via GSAP Timeline */}
      <div
        ref={eyeRef}
        className="relative z-10 flex items-center justify-center will-change-transform"
      >
        <div className="absolute w-56 h-56 rounded-full bg-[#FF4D5E]/30 blur-3xl pointer-events-none -z-10 animate-pulse" />
        <GenjutsuEyeLogo size={140} isRotating={false} />
      </div>

      {/* Branded Label & Dynamic Status */}
      <div
        ref={textRef}
        className="mt-10 flex flex-col items-center text-center z-10 will-change-transform"
      >
        <div className="flex items-center gap-2 mb-2">
          <span className="text-base font-black tracking-tighter text-white">
            GENJUTSU
          </span>
          <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-[#1c0407] border border-[#4a070d] text-[#FF4D5E] font-bold">
            REAL-TIME AI DEFENSE
          </span>
        </div>
        <p className="text-xs font-mono text-[#AEB8C3] tracking-widest uppercase">
          {phaseText}
        </p>
      </div>
    </div>
  );
};

export default GenjutsuEyeLoader;
