import React, { useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { AlertTriangle, AlertOctagon, X, ShieldAlert } from "lucide-react";
import { AlertItem } from "../services/api";

interface AlertToastOverlayProps {
  alert: AlertItem | null;
  onDismiss: () => void;
  soundEnabled?: boolean;
}

export const AlertToastOverlay: React.FC<AlertToastOverlayProps> = ({
  alert,
  onDismiss,
  soundEnabled = true,
}) => {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!alert) return;

    // Synthesize subtle warning sound via Web Audio API if enabled
    if (soundEnabled && alert.severity !== "info") {
      try {
        const audioCtx = new (window.AudioContext ||
          (window as any).webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = alert.severity === "critical" ? "sawtooth" : "sine";
        osc.frequency.setValueAtTime(
          alert.severity === "critical" ? 880 : 540,
          audioCtx.currentTime
        );
        osc.frequency.exponentialRampToValueAtTime(
          440,
          audioCtx.currentTime + 0.2
        );

        gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          audioCtx.currentTime + 0.25
        );

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.25);
      } catch {
        // Safe fallback if audio blocked
      }
    }

    if (alert.severity !== "critical") {
      const timer = setTimeout(onDismiss, 9000);
      return () => clearTimeout(timer);
    }
  }, [alert, onDismiss, soundEnabled]);

  if (!alert) return null;

  const isCritical =
    alert.severity === "critical" || alert.severity === "danger";

  return (
    <AnimatePresence>
      <motion.div
        initial={
          shouldReduceMotion
            ? { opacity: 0 }
            : { opacity: 0, x: 40, scale: 0.98 }
        }
        animate={
          shouldReduceMotion ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }
        }
        exit={
          shouldReduceMotion
            ? { opacity: 0 }
            : { opacity: 0, x: 20, scale: 0.95 }
        }
        transition={{ duration: 0.18 }}
        className="fixed top-16 right-4 sm:right-6 z-50 max-w-md w-full"
      >
        <div
          role="alert"
          aria-live="assertive"
          className={`p-4 rounded-xl border backdrop-blur-xl shadow-2xl relative overflow-hidden bg-slate-900/95 ${
            isCritical
              ? "border-rose-500/50 shadow-glowRose"
              : "border-amber-500/40 shadow-card"
          }`}
        >
          {/* Top severity stripe */}
          <div
            className={`absolute top-0 left-0 right-0 h-1 ${
              isCritical ? "bg-rose-500" : "bg-amber-500"
            }`}
          />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div
                className={`p-2 rounded-lg mt-0.5 ${
                  isCritical
                    ? "bg-rose-500/20 text-rose-400"
                    : "bg-amber-500/20 text-amber-300"
                }`}
              >
                {isCritical ? (
                  <AlertOctagon className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-3 h-3 text-rose-400" />
                  <span>{alert.kind} Alert</span>
                  <span className="text-slate-600">•</span>
                  <span>{new Date(alert.ts * 1000).toLocaleTimeString()}</span>
                </div>
                <h4 className="text-sm font-semibold text-white tracking-tight mt-0.5 font-sans">
                  {alert.title}
                </h4>
              </div>
            </div>

            <button
              onClick={onDismiss}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Dismiss alert"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-300 mt-2 font-sans leading-relaxed">
            {alert.message}
          </p>

          {alert.category && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-950 text-cyan-400 border border-cyan-500/30">
                CATEGORY: {alert.category}
              </span>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
