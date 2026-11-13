import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { Activity, Volume2, HelpCircle } from "lucide-react";
import { Badge } from "./ui/Badge";
import { Tooltip } from "./ui/Tooltip";

interface AudioOscilloscopeProps {
  isActive: boolean;
  statusLabel?: string;
  fusionResult?: {
    label?: string;
    successful_inferences?: number;
    agreement?: string;
    explanation?: string;
  } | null;
}

export const AudioOscilloscope: React.FC<AudioOscilloscopeProps> = ({
  isActive,
  statusLabel = "idle",
  fusionResult,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const isAnomalous = statusLabel === "concerning_evidence";
  const isInferring = statusLabel === "inferring";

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
        ctx.strokeStyle = "rgba(100, 116, 139, 0.35)";
        ctx.lineWidth = 1.5;
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();

        ctx.fillStyle = "rgba(100, 116, 139, 0.5)";
        ctx.font = "10px 'JetBrains Mono', monospace";
        ctx.fillText("AUDIO CAPTURE SUBSYSTEM IDLE", width / 2 - 75, height / 2 - 8);
        return;
      }

      // Active state waveform rendering
      const waveColor = isAnomalous ? "#EF4444" : "#00D8F6";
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
        const harm3 = isAnomalous ? Math.sin(x * 0.2 + phase * 3) * 14 : 0;
        const y = midY + (harm1 + harm2 + harm3) * envelope;
        ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (!shouldReduceMotion) {
        phase += 0.05;
        animId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [isActive, isAnomalous, isInferring, shouldReduceMotion]);

  return (
    <div className="glass-panel p-4 rounded-2xl border border-white/10 relative overflow-hidden">
      <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2.5">
        <div className="flex items-center gap-2">
          <Volume2
            className={`w-4 h-4 ${isActive ? "text-cyan-400" : "text-slate-500"}`}
          />
          <h3 className="text-xs font-semibold text-slate-200 tracking-wider uppercase font-mono">
            Acoustic Vocoder Oscilloscope
          </h3>
          <Tooltip content="Wav2Vec2 discriminator inspects 16kHz audio for unnatural vocoder phase discontinuities and absence of natural vocal tract harmonics.">
            <button className="text-slate-500 hover:text-slate-300">
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          </Tooltip>
        </div>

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
            ? "Synthetic Vocoder"
            : isInferring
            ? "Inspecting"
            : isActive
            ? "Authentic Audio"
            : "Standby"}
        </Badge>
      </div>

      <div className="relative rounded-xl overflow-hidden bg-slate-950/90 border border-white/10 aspect-video flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={640}
          height={360}
          className="w-full h-full block"
        />
      </div>

      {/* Acoustic Telemetry Footer */}
      <div className="mt-3 pt-2.5 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="text-slate-400 flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-cyan-400" />
          <span>SAMPLING: 16 kHz Mono WASAPI Loopback</span>
        </div>
        <div className="text-slate-400">
          {fusionResult?.explanation
            ? fusionResult.explanation
            : isActive
            ? "AUDIO THRESHOLD EVALUATION: CLEAR"
            : "AUDIO ENGINE: IDLE"}
        </div>
      </div>
    </div>
  );
};
