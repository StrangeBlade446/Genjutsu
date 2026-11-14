import React, { useEffect, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Radio, Sparkles, ShieldCheck } from "lucide-react";
import { StatsArc } from "../components/StatsArc";
import { ActionModal, type ModalMode } from "../components/ActionModal";
import { computeGridParallaxTarget, lerp } from "../utils/heroMath";
import { SystemStatus, AlertItem } from "../services/api";

const BG_IMAGE_1 = "/assets/augmented/bg1.webp";
const BG_IMAGE_2 = "/assets/augmented/bg2.webp";

const SPOTLIGHT_RADIUS = 260;
const MASK_SCALE = 0.5;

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
  const [modalMode, setModalMode] = useState<ModalMode>(null);

  const heroRef = useRef<HTMLElement | null>(null);
  const gridPatternRef = useRef<SVGPatternElement | null>(null);
  const revealLayerRef = useRef<HTMLDivElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Dynamic Spotlight Canvas Masking & Grid Parallax Tracking
  useEffect(() => {
    let targetX = -999;
    let targetY = -999;
    let curX = -999;
    let curY = -999;

    let targetGridX = 0;
    let targetGridY = 0;
    let curGridX = 0;
    let curGridY = 0;

    let lastRenderedX = NaN;
    let lastRenderedY = NaN;
    let lastWidth = 0;
    let lastHeight = 0;
    let rafId = 0;

    const handleMouseMove = (e: MouseEvent) => {
      const hero = heroRef.current;
      if (!hero) return;
      const rect = hero.getBoundingClientRect();
      targetX = e.clientX - rect.left;
      targetY = e.clientY - rect.top;
      if (curX <= -900 && curY <= -900) {
        curX = targetX;
        curY = targetY;
      }
      targetGridX = computeGridParallaxTarget(e.clientX, window.innerWidth, 18);
      targetGridY = computeGridParallaxTarget(e.clientY, window.innerHeight, 18);
    };

    const handleMouseLeave = () => {
      targetX = -999;
      targetY = -999;
      targetGridX = 0;
      targetGridY = 0;
    };

    const tick = () => {
      const hero = heroRef.current;
      const pattern = gridPatternRef.current;
      const revealLayer = revealLayerRef.current;
      const canvas = maskCanvasRef.current;

      curGridX = lerp(curGridX, targetGridX, 0.06);
      curGridY = lerp(curGridY, targetGridY, 0.06);

      if (pattern) {
        pattern.setAttribute("x", curGridX.toFixed(2));
        pattern.setAttribute("y", curGridY.toFixed(2));
      }

      curX = lerp(curX, targetX, 0.1);
      curY = lerp(curY, targetY, 0.1);

      if (hero && revealLayer && canvas) {
        const width = hero.clientWidth;
        const height = hero.clientHeight;
        const sizeChanged = width !== lastWidth || height !== lastHeight;
        const moved =
          Number.isNaN(lastRenderedX) ||
          Math.abs(curX - lastRenderedX) > 0.05 ||
          Math.abs(curY - lastRenderedY) > 0.05;

        if (width > 0 && height > 0 && (sizeChanged || moved)) {
          const canvasW = Math.max(1, Math.round(width * MASK_SCALE));
          const canvasH = Math.max(1, Math.round(height * MASK_SCALE));

          if (sizeChanged) {
            canvas.width = canvasW;
            canvas.height = canvasH;
            lastWidth = width;
            lastHeight = height;
          }

          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.clearRect(0, 0, canvasW, canvasH);

            if (
              curX > -SPOTLIGHT_RADIUS &&
              curY > -SPOTLIGHT_RADIUS &&
              curX < width + SPOTLIGHT_RADIUS &&
              curY < height + SPOTLIGHT_RADIUS
            ) {
              const sx = curX * MASK_SCALE;
              const sy = curY * MASK_SCALE;
              const sr = SPOTLIGHT_RADIUS * MASK_SCALE;

              const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
              grad.addColorStop(0, "rgba(0, 0, 0, 1)");
              grad.addColorStop(0.4, "rgba(0, 0, 0, 1)");
              grad.addColorStop(0.65, "rgba(0, 0, 0, 0.75)");
              grad.addColorStop(0.8, "rgba(0, 0, 0, 0.38)");
              grad.addColorStop(0.9, "rgba(0, 0, 0, 0.12)");
              grad.addColorStop(1, "rgba(0, 0, 0, 0)");

              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(sx, sy, sr, 0, Math.PI * 2);
              ctx.fill();
            }

            const dataUrl = canvas.toDataURL();
            const maskValue = `url(${dataUrl})`;
            revealLayer.style.maskImage = maskValue;
            revealLayer.style.webkitMaskImage = maskValue;
            revealLayer.style.maskSize = "100% 100%";
            revealLayer.style.webkitMaskSize = "100% 100%";

            lastRenderedX = curX;
            lastRenderedY = curY;
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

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
    <div className="relative w-full min-h-screen select-none overflow-hidden font-sans bg-[#120204] text-white">
      <main>
        <section
          ref={heroRef}
          aria-label="Augmented Self Cybernetic Portal"
          className="relative h-[100dvh] w-full overflow-hidden bg-gradient-to-br from-[#2a0408] via-[#4a070d] to-[#120204]"
        >
          {/* Layer 1 (z-0): Interactive Parallax Grid Pattern */}
          <svg
            className="absolute inset-0 w-full h-full z-0 pointer-events-none opacity-25"
            aria-hidden="true"
          >
            <defs>
              <pattern
                ref={gridPatternRef}
                id="hero-grid-pattern"
                width="48"
                height="48"
                patternUnits="userSpaceOnUse"
                x="0"
                y="0"
              >
                <path
                  d="M 48 0 L 0 0 0 48"
                  fill="none"
                  stroke="#FF4D5E"
                  strokeWidth="0.5"
                  strokeOpacity="0.4"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hero-grid-pattern)" />
          </svg>

          {/* Layer 2 (z-10): Base Crimson Cybernetic Portrait with Ken Burns Zoom */}
          <div
            className="absolute inset-0 z-10 bg-center bg-cover ken-burns"
            style={{ backgroundImage: `url("${BG_IMAGE_1}")` }}
            aria-hidden="true"
          />

          {/* Subtle Scrim for Pristine Contrast */}
          <div
            className="absolute inset-0 z-20 pointer-events-none bg-gradient-to-tr from-black/75 via-black/30 to-transparent"
            aria-hidden="true"
          />

          {/* Layer 3 (z-30): Interactive Cursor Spotlight Reveal Mask */}
          <div
            ref={revealLayerRef}
            data-testid="spotlight-reveal-layer"
            className="absolute inset-0 z-30 bg-center bg-cover pointer-events-none"
            style={{
              backgroundImage: `url("${BG_IMAGE_2}")`,
              maskSize: "100% 100%",
              WebkitMaskSize: "100% 100%",
              maskRepeat: "no-repeat",
              WebkitMaskRepeat: "no-repeat",
              maskPosition: "0 0",
              WebkitMaskPosition: "0 0",
            }}
            aria-hidden="true"
          />
          <canvas ref={maskCanvasRef} className="hidden" aria-hidden="true" />

          {/* Layer 4 (z-40): Animated Concentric Circular Stats Arcs */}
          <StatsArc />

          {/* Layer 5 (z-50): Hero Content Block */}
          <div className="absolute bottom-12 sm:bottom-16 md:bottom-20 left-6 sm:left-10 md:left-16 max-w-xl z-50">
            {/* Tagline Badge */}
            <div
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1c0407]/90 border border-[#4a070d] text-[#FF4D5E] text-xs font-mono font-bold tracking-wider mb-4 shadow-lg hero-rise"
              style={{ animationDelay: "0.15s" } as CSSProperties}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>GATEWAY TO YOUR AUGMENTED DEFENSE</span>
            </div>

            {/* Genjutsu Primary Wordmark Title */}
            <h1
              className="text-4xl sm:text-5xl md:text-6xl font-black text-white tracking-tight leading-[1.04] mb-4 hero-rise"
              style={{ animationDelay: "0.3s" } as CSSProperties}
            >
              GENJUTSU
              <br />
              <span className="text-[#FF4D5E] font-medium text-3xl sm:text-4xl md:text-5xl tracking-normal">
                BEYOND THE HUMAN INTERFACE
              </span>
            </h1>

            {/* Concise Mission Narrative */}
            <p
              className="text-sm sm:text-base text-white/90 leading-relaxed font-normal max-w-md mb-8 hero-rise"
              style={{ animationDelay: "0.45s" } as CSSProperties}
            >
              A future where vision transformers, acoustic neural vocoders, and human instinct align. Not synthetic clone. Not deepfake. Authentic human interaction preserved.
            </p>

            {/* Primary Action Button Group */}
            <div
              className="flex flex-wrap items-center gap-4 hero-rise"
              style={{ animationDelay: "0.65s" } as CSSProperties}
            >
              <button
                onClick={handleLaunch}
                className="group relative overflow-hidden bg-white text-[#120204] text-xs sm:text-sm font-bold tracking-wider uppercase px-7 py-3.5 rounded-full shadow-xl shadow-black/40 hover:scale-[1.03] active:scale-95 transition-all duration-200 cursor-pointer flex items-center gap-2.5"
              >
                <span className="relative z-10">Enter Neural Console</span>
                <ArrowRight className="w-4 h-4 relative z-10 group-hover:translate-x-1 transition-transform" />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/50 to-transparent"
                />
              </button>

              <button
                onClick={handleLiveMonitor}
                className="px-6 py-3.5 rounded-full text-xs sm:text-sm font-mono font-bold tracking-wider uppercase bg-[#1c0407]/90 hover:bg-[#2e070c] border border-[#4a070d] hover:border-[#FF4D5E] text-white transition-all flex items-center gap-2 shadow-lg hover:shadow-xl active:scale-95 cursor-pointer"
              >
                <Radio className="w-4 h-4 text-[#FF4D5E]" />
                <span>Live Sentinel HUD</span>
              </button>

              <button
                type="button"
                onClick={() => setModalMode("reserve")}
                className="px-5 py-3.5 rounded-full text-xs font-mono font-semibold tracking-wider text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                Allocation Access
              </button>
            </div>
          </div>

          {/* Bottom Right Air-Gap Pill */}
          <div className="hidden lg:flex absolute bottom-8 right-8 z-50 items-center gap-2 bg-[#1c0407]/80 backdrop-blur-md px-4 py-2 rounded-full border border-[#4a070d] text-xs font-mono text-[#AEB8C3] shadow-lg">
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
            <span className="text-white font-bold">Autonomous Defense Shield</span>
            <span className="text-[#4a070d]">•</span>
            <span>100% On-Device Air-Gap</span>
          </div>
        </section>
      </main>

      {/* Allocation Action Modal */}
      <ActionModal mode={modalMode} onClose={() => setModalMode(null)} />
    </div>
  );
};

export default LandingPage;
