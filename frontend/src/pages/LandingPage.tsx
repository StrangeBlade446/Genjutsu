import React, { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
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

          {/* Layer 4 (z-50): Hero Content Block (Clean, Minimalist, Powerful) */}
          <div className="absolute bottom-12 sm:bottom-16 md:bottom-24 left-6 sm:left-10 md:left-16 max-w-xl z-50">
            {/* Genjutsu Primary Wordmark Title */}
            <h1
              className="text-4xl sm:text-5xl md:text-6xl font-black text-white tracking-tight leading-[1.04] mb-4 hero-rise"
              style={{ animationDelay: "0.2s" }}
            >
              GENJUTSU
              <br />
              <span className="text-[#FF4D5E] font-bold text-2xl sm:text-3xl md:text-4xl tracking-tight block mt-1">
                REAL-TIME DEEPFAKE & AI FRAUD DEFENSE
              </span>
            </h1>

            {/* Mission Narrative & Clear Product Explanation */}
            <p
              className="text-sm sm:text-base text-white/90 leading-relaxed font-normal max-w-lg mb-8 hero-rise"
              style={{ animationDelay: "0.4s" }}
            >
              Detect AI face swaps, synthetic video, and cloned voices in real time across your live calls and meetings. Genjutsu runs 100% on-device to shield teams and individuals from impersonation fraud before deception happens.
            </p>

            {/* Primary Action Button */}
            <div
              className="flex items-center gap-4 hero-rise"
              style={{ animationDelay: "0.6s" }}
            >
              <button
                onClick={handleLaunch}
                className="group relative overflow-hidden bg-white text-[#120204] text-xs sm:text-sm font-bold tracking-wider uppercase px-8 py-4 rounded-full shadow-2xl shadow-black/50 hover:scale-[1.04] active:scale-95 transition-all duration-200 cursor-pointer flex items-center gap-3"
              >
                <span className="relative z-10">Enter Defense Console</span>
                <ArrowRight className="w-4 h-4 relative z-10 group-hover:translate-x-1 transition-transform" />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/50 to-transparent"
                />
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default LandingPage;
