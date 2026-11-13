import React, { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { Activity, Volume2, ShieldCheck, AlertTriangle } from "lucide-react";

interface AudioOscilloscopeProps {
  isActive: boolean;
  statusLabel?: string;
  confidence?: number;
  explanation?: string;
}

export const AudioOscilloscope: React.FC<AudioOscilloscopeProps> = ({
  isActive,
  statusLabel = "idle",
  confidence = 0.95,
  explanation,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let phase = 0;

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      // Grid background
      ctx.strokeStyle = "rgba(0, 240, 255, 0.05)";
      ctx.lineWidth = 1;
      const step = 20;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Silence Gate Threshold reference line (RMS = 0.008)
      const silenceY = height * 0.75;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, silenceY);
      ctx.lineTo(width, silenceY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "rgba(148, 163, 184, 0.4)";
      ctx.font = "10px IBM Plex Mono";
      ctx.fillText("SILENCE GATE RMS 0.008", 12, silenceY - 4);

      if (!isActive) {
        // Idle flatline with minor quantum noise
        ctx.beginPath();
        ctx.strokeStyle = "rgba(0, 240, 255, 0.3)";
        ctx.lineWidth = 2;
        ctx.moveTo(0, height / 2);
        for (let x = 0; x < width; x++) {
          const y = height / 2 + Math.sin(x * 0.05 + phase) * 2;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
        phase += 0.02;
        animId = requestAnimationFrame(render);
        return;
      }

      // Active state: draw multi-frequency spectral waveform
      const isConcerning = statusLabel === "concerning_evidence";
      const waveColor = isConcerning ? "#F43F5E" : "#00F0FF";
      const shadowColor = isConcerning ? "rgba(244, 63, 94, 0.4)" : "rgba(0, 240, 255, 0.4)";

      ctx.shadowBlur = 12;
      ctx.shadowColor = shadowColor;
      ctx.strokeStyle = waveColor;
      ctx.lineWidth = 2.5;

      ctx.beginPath();
      const midY = height / 2;
      ctx.moveTo(0, midY);

      for (let x = 0; x < width; x += 2) {
        const normX = x / width;
        const envelope = Math.sin(normX * Math.PI);
        const harm1 = Math.sin(x * 0.04 + phase) * 24;
        const harm2 = Math.cos(x * 0.08 - phase * 1.5) * 12;
        const harm3 = isConcerning ? Math.sin(x * 0.2 + phase * 3) * 16 : 0; // Vocoder high frequency jitter
        const y = midY + (harm1 + harm2 + harm3) * envelope;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Frequency bars at the bottom
      const barCount = 36;
      const barWidth = width / barCount - 2;
      for (let i = 0; i < barCount; i++) {
        const bx = i * (barWidth + 2);
        const barH = isConcerning
          ? Math.abs(Math.sin(i * 0.4 + phase * 2)) * 38 + 5
          : Math.abs(Math.cos(i * 0.2 + phase)) * 22 + 4;

        ctx.fillStyle = isConcerning ? "rgba(244, 63, 94, 0.6)" : "rgba(16, 185, 129, 0.6)";
        ctx.fillRect(bx, height - barH - 2, barWidth, barH);
      }

      phase += isConcerning ? 0.08 : 0.04;
      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [isActive, statusLabel]);

  const isFake = statusLabel === "concerning_evidence";

  return (
    <div className="glass-panel p-4 rounded-xl relative overflow-hidden">
      <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
        <div className="flex items-center gap-2">
          <Activity className={`w-4 h-4 ${isActive ? "text-cyan-glow animate-pulse" : "text-mist"}`} />
          <h3 className="text-sm font-semibold text-zinc-100 tracking-wide uppercase font-mono">
            Acoustic Signal & Vocoder Monitor
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-mono text-mist flex items-center gap-1">
            <Volume2 className="w-3.5 h-3.5" /> 16,000 Hz Mono
          </span>
          <span
            className={`px-2 py-0.5 rounded text-[11px] font-mono font-medium uppercase border ${
              isFake
                ? "bg-rose-500/20 text-rose-400 border-rose-500/40"
                : isActive
                ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                : "bg-zinc-800 text-zinc-400 border-zinc-700"
            }`}
          >
            {isFake ? "VOCODER ARTIFACT" : isActive ? "AUTHENTIC SPEECH" : "STANDBY"}
          </span>
        </div>
      </div>

      <div className="relative rounded-lg overflow-hidden bg-black/60 border border-white/10">
        <canvas
          ref={canvasRef}
          width={640}
          height={160}
          className="w-full h-36 block"
        />

        {/* HUD Telemetry Overlay */}
        <div className="absolute top-2 right-3 font-mono text-[10px] text-zinc-400 flex flex-col items-end gap-1 pointer-events-none">
          <div className="flex items-center gap-1.5">
            <span className="text-mist">NEURAL CORE:</span>
            <span className="text-cyan-glow font-medium">Wav2Vec2 INT8</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-mist">SPEECH CONFIDENCE:</span>
            <span className={isFake ? "text-rose-400 font-bold" : "text-emerald-400 font-bold"}>
              {(confidence * 100).toFixed(1)}%
            </span>
          </div>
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
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div className="leading-relaxed">{explanation}</div>
        </motion.div>
      )}
    </div>
  );
};
