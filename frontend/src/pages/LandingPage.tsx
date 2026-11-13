import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, Shield, Radio, Sparkles } from "lucide-react";
import { RobotHumanMorphCanvas } from "../components/3d/RobotHumanMorphCanvas";
import { GenjutsuEyeLogo } from "../components/GenjutsuEyeLogo";
import { SystemStatus, AlertItem } from "../services/api";

interface LandingPageProps {
  status: SystemStatus | null;
  alerts: AlertItem[];
  isConnected: boolean;
  onEnterApp: () => void;
  onNavigateWithEye?: (path: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  status,
  alerts,
  isConnected,
  onEnterApp,
  onNavigateWithEye,
}) => {
  const navigate = useNavigate();
  const [morphValue, setMorphValue] = useState<number>(0.0);

  const handleLaunch = () => {
    if (onNavigateWithEye) {
      onNavigateWithEye("/dashboard");
    } else {
      onEnterApp();
      navigate("/dashboard");
    }
  };

  const handleLiveMonitor = () => {
    if (onNavigateWithEye) {
      onNavigateWithEye("/monitor");
    } else {
      navigate("/monitor");
    }
  };

  return (
    <div className="relative w-full h-[calc(100vh-5.5rem)] min-h-[640px] flex flex-col justify-between select-none overflow-hidden font-sans">
      {/* 1. TOP HEADER STRIP: GENJUTSU WORDMARK & TELEMETRY */}
      <header className="w-full flex items-center justify-between pt-2 pb-4 px-2 sm:px-4 z-20">
        {/* Brand Wordmark with Robotic Eye */}
        <div className="flex items-center gap-3.5 pl-14 sm:pl-16">
          <GenjutsuEyeLogo size={36} isRotating={true} rotationSpeed="normal" />
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-lg font-black tracking-tighter text-[#17191D]">
                GENJUTSU
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#17191D] text-white font-semibold tracking-wider">
                3D CORE
              </span>
            </div>
            <span className="text-[10px] font-mono text-[#667085] tracking-wide">
              AUTONOMOUS DECEPTION SHIELD
            </span>
          </div>
        </div>

        {/* Subtle Air-Gapped Local Status */}
        <div className="hidden md:flex items-center gap-3 bg-white/80 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-[#E4E7EC] shadow-sm font-mono text-xs">
          <span className={`w-2 h-2 rounded-full ${isConnected ? "bg-[#10B981] animate-pulse" : "bg-[#C52B3A]"}`} />
          <span className="text-[#17191D] font-medium">
            {isConnected ? "Local Daemon 127.0.0.1:8765" : "Standalone Offline Engine"}
          </span>
          <span className="text-[#AEB8C3]">•</span>
          <span className="text-[#667085] text-[11px]">Zero Cloud Egress</span>
        </div>
      </header>

      {/* 2. CENTERPIECE: 3D ROBOT-TO-HUMAN TRANSFORMATION */}
      <main className="relative flex-1 w-full flex items-center justify-center my-auto">
        <RobotHumanMorphCanvas
          morphProgress={morphValue}
          onMorphChange={setMorphValue}
          className="w-full h-full"
        />

        {/* Minimalist Floating Headline Overlay (Left Aligned on Desktop) */}
        <div className="absolute top-6 left-6 md:left-14 max-w-md pointer-events-none z-10">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 border border-[#E4E7EC] text-[#C52B3A] text-xs font-mono font-bold tracking-wider mb-3 shadow-sm">
              <Sparkles className="w-3.5 h-3.5" />
              <span>THE THRESHOLD OF SYNTHETIC REALITY</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#17191D] tracking-tight leading-[1.08] mb-3">
              GENJUTSU
            </h1>
            <p className="text-sm sm:text-base font-semibold text-[#C52B3A] font-mono tracking-wide mb-3">
              BEYOND THE HUMAN INTERFACE.
            </p>
            <p className="text-xs sm:text-sm text-[#667085] leading-relaxed font-normal max-w-sm">
              On-device Vision Transformers and acoustic neural vocoder estimators decode synthetic deepfakes in real time, defending authentic human interaction.
            </p>
          </motion.div>
        </div>
      </main>

      {/* 3. BOTTOM ACTIONS STRIP */}
      <footer className="w-full pb-6 px-4 flex flex-col sm:flex-row items-center justify-between gap-4 z-20 max-w-7xl mx-auto">
        <div className="hidden sm:flex items-center gap-6 text-xs font-mono text-[#667085]">
          <div>
            <span className="text-[#17191D] font-bold">ViT-B/16</span> Optical Face Seam
          </div>
          <div>
            <span className="text-[#17191D] font-bold">Wav2Vec2</span> Vocoder Phase
          </div>
          <div>
            <span className="text-[#17191D] font-bold">15-Min TTL</span> Ephemeral Storage
          </div>
        </div>

        {/* Primary Call to Action Group */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <button
            onClick={handleLiveMonitor}
            className="flex-1 sm:flex-initial px-5 py-3 rounded-2xl text-xs font-bold font-mono tracking-wider bg-white border border-[#E4E7EC] hover:border-[#17191D] text-[#17191D] transition-all flex items-center justify-center gap-2 shadow-sm hover:shadow-md active:scale-95 focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none"
          >
            <Radio className="w-4 h-4 text-[#C52B3A]" />
            <span>LIVE SENTINEL HUD</span>
          </button>

          <button
            onClick={handleLaunch}
            className="flex-1 sm:flex-initial px-6 py-3.5 rounded-2xl text-xs font-bold font-mono tracking-wider bg-[#17191D] hover:bg-[#C52B3A] text-white transition-all flex items-center justify-center gap-2.5 shadow-genjutsu active:scale-95 focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none"
          >
            <span>ENTER NEURAL CONSOLE</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
