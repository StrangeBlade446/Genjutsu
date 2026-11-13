import React, { useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { AlertTriangle, AlertOctagon, X, ShieldAlert, ExternalLink } from "lucide-react";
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
  useEffect(() => {
    if (!alert) return;

    // Synthesize warning sound via Web Audio API if enabled
    if (soundEnabled && alert.severity !== "info") {
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = alert.severity === "critical" ? "sawtooth" : "sine";
        osc.frequency.setValueAtTime(alert.severity === "critical" ? 880 : 540, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.25);

        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.3);
      } catch {
        // AudioContext might be blocked until user gesture, safe to ignore
      }
    }

    // Auto dismiss after 10 seconds for lower severity
    if (alert.severity !== "critical") {
      const timer = setTimeout(onDismiss, 9000);
      return () => clearTimeout(timer);
    }
  }, [alert, onDismiss, soundEnabled]);

  if (!alert) return null;

  const isCritical = alert.severity === "critical" || alert.severity === "danger";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, x: 50, scale: 0.95 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: 30, scale: 0.9 }}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
        className="fixed top-20 right-6 z-50 max-w-md w-full"
      >
        <div
          className={`p-4 rounded-xl border backdrop-blur-xl shadow-2xl relative overflow-hidden ${
            isCritical
              ? "bg-rose-950/90 border-rose-500 shadow-glowRose"
              : "bg-amber-950/90 border-amber-500 shadow-glowCyan"
          }`}
        >
          {/* Top pulse bar */}
          <div
            className={`absolute top-0 left-0 right-0 h-1 animate-pulse ${
              isCritical ? "bg-rose-500" : "bg-amber-500"
            }`}
          />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`p-2 rounded-lg ${
                  isCritical ? "bg-rose-500/20 text-rose-400" : "bg-amber-500/20 text-amber-400"
                }`}
              >
                {isCritical ? (
                  <AlertOctagon className="w-5 h-5 animate-bounce" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-mist flex items-center gap-1.5">
                  <ShieldAlert className="w-3 h-3 text-rose-400" />
                  <span>{alert.kind} SHIELD DISPARITY</span>
                  <span className="text-zinc-500">•</span>
                  <span className="text-zinc-400">
                    {new Date(alert.ts * 1000).toLocaleTimeString()}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white tracking-tight mt-0.5">
                  {alert.title}
                </h4>
              </div>
            </div>

            <button
              onClick={onDismiss}
              className="text-zinc-400 hover:text-white p-1 rounded transition-colors"
              aria-label="Dismiss alert"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-zinc-300 mt-2.5 font-sans leading-relaxed">
            {alert.message}
          </p>

          {alert.category && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/50 text-cyan-glow border border-cyan-500/30">
                CATEGORY: {alert.category}
              </span>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
