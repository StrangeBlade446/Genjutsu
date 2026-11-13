import React, { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Activity, Volume2, ShieldCheck, AlertTriangle } from "lucide-react";
import { Badge } from "./ui/Badge";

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
  const shouldReduceMotion = useReducedMotion();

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

      // Subtle technical grid
      ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
      ctx.lineWidth = 1;
      const step = 24;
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
      ctx.strokeStyle = "rgba(148, 163, 184, 0.20)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, silenceY);
      ctx.lineTo(width, silenceY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "rgba(148, 163, 184, 0.50)";
      ctx.font = "9px 'JetBrains Mono', monospace";
      ctx.fillText("WASAPI SILENCE GATE: RMS 0.008", 10, silenceY - 4);

      if (!isActive) {
        // Calm standby flatline
        ctx.beginPath();
        ctx.strokeStyle = "rgba(100, 116, 139, 0.4)";
        ctx.lineWidth = 1.5;
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();

        ctx.fillStyle = "rgba(100, 116, 139, 0.5)";
        ctx.font = "10px 'JetBrains Mono', monospace";
        ctx.fillText("AUDIO SUBSYSTEM IDLE", width / 2 - 60, height / 2 - 8);
        return;
      }

      // Active state
      const isConcerning = statusLabel === "concerning_evidence";
      const waveColor = isConcerning ? "#EF4444" : "#00D8F6";

      ctx.strokeStyle = waveColor;
      ctx.lineWidth = 2;

      ctx.beginPath();
      const midY = height / 2;
      ctx.moveTo(0, midY);

      for (let x = 0; x < width; x += 2) {
        const normX = x / width;
        const envelope = Math.sin(normX * Math.PI);
        const harm1 = Math.sin(x * 0.04 + phase) * 20;
        const harm2 = Math.cos(x * 0.08 - phase * 1.5) * 10;
        const harm3 = isConcerning ? Math.sin(x * 0.2 + phase * 3) * 14 : 0;
        const y = midY + (harm1 + harm2 + harm3) * envelope;
        ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Discrete frequency bands at bottom
      const barCount = 32;
      const barWidth = width / barCount - 2;
      for (let i = 0; i < barCount; i++) {
        const bx = i * (barWidth + 2);
        const barH = isConcerning
          ? Math.abs(Math.sin(i * 0.4 + phase * 2)) * 32 + 4
          : Math.abs(Math.cos(i * 0.2 + phase)) * 18 + 3;

        ctx.fillStyle = isConcerning
          ? "rgba(239, 68, 68, 0.5)"
          : "rgba(16, 185, 129, 0.45)";
        ctx.fillRect(bx, height - barH - 2, barWidth, barH);
      }

      if (!shouldReduceMotion) {
        phase += isConcerning ? 0.07 : 0.035;
        animId = requestAnimationFrame(render);
      }
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [isActive, statusLabel, shouldReduceMotion]);

  const isFake = statusLabel === "concerning_evidence";

  return (
    <div className="glass-panel p-4 rounded-xl border border-white/10 relative overflow-hidden">
      <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
        <div className="flex items-center gap-2">
          <Activity
            className={`w-4 h-4 ${isActive ? "text-cyan-400" : "text-slate-500"}`}
          />
          <h3 className="text-xs font-semibold text-slate-200 tracking-wider uppercase font-mono">
            Acoustic Spectrum & Vocoder Discriminator
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
            <Volume2 className="w-3.5 h-3.5 text-slate-500" /> 16 kHz WASAPI
          </span>
          <Badge
            variant={isFake ? "danger" : isActive ? "safe" : "neutral"}
            size="sm"
            dot={isActive}
            pulsing={isFake}
          >
            {isFake
              ? "Vocoder Artifact"
              : isActive
              ? "Natural Voice"
              : "Standby"}
          </Badge>
        </div>
      </div>

      <div className="relative rounded-lg overflow-hidden bg-slate-950/80 border border-white/10">
        <canvas
          ref={canvasRef}
          width={640}
          height={160}
          className="w-full h-36 block"
        />

        {/* HUD Telemetry Overlay */}
        <div className="absolute top-2 right-3 font-mono text-[10px] text-slate-400 flex flex-col items-end gap-0.5 pointer-events-none">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">RUNTIME:</span>
            <span className="text-slate-300 font-medium">Wav2Vec2 INT8</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">CONFIDENCE:</span>
            <span
              className={
                isFake
                  ? "text-rose-400 font-bold"
                  : "text-emerald-400 font-bold"
              }
            >
              {(confidence * 100).toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {explanation && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mt-3 p-2.5 rounded-lg text-xs flex items-start gap-2 border font-mono ${
            isFake
              ? "bg-rose-950/30 text-rose-300 border-rose-500/35"
              : "bg-emerald-950/25 text-emerald-300 border-emerald-500/25"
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
