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
        // Safe fallback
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
        className="fixed top-20 right-4 sm:right-6 z-50 max-w-md w-full"
      >
        <div
          role="alert"
          aria-live="assertive"
          className={`p-4 rounded-2xl border shadow-2xl relative overflow-hidden bg-[var(--gj-surface-elevated)] text-[var(--gj-text)] ${
            isCritical
              ? "border-[var(--gj-crimson-solid)]"
              : "border-[var(--gj-amber)]"
          }`}
        >
          {/* Top severity stripe */}
          <div
            className={`absolute top-0 left-0 right-0 h-1 ${
              isCritical ? "bg-[var(--gj-crimson-solid)]" : "bg-[var(--gj-amber)]"
            }`}
          />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div
                className={`p-2 rounded-xl mt-0.5 ${
                  isCritical
                    ? "bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]"
                    : "bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]"
                }`}
              >
                {isCritical ? (
                  <AlertOctagon className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--gj-text-muted)] flex items-center gap-1.5">
                  <ShieldAlert className="w-3 h-3 text-[var(--gj-crimson)]" aria-hidden="true" />
                  <span>{alert.kind} Alert</span>
                  <span>•</span>
                  <span>{new Date(alert.ts * 1000).toLocaleTimeString()}</span>
                </div>
                <h4 className="text-sm font-bold text-[var(--gj-text)] tracking-tight mt-0.5 font-sans">
                  {alert.title}
                </h4>
              </div>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              className="text-[var(--gj-text-muted)] hover:text-[var(--gj-text)] p-1.5 rounded-lg hover:bg-[var(--gj-surface-hover)] transition-colors cursor-pointer"
              aria-label="Dismiss alert"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs text-[var(--gj-text-secondary)] mt-2 font-sans leading-relaxed">
            {alert.message}
          </p>

          {alert.category && (
            <div className="mt-3 flex items-center gap-2">
              <span className="gj-pill bg-[var(--gj-surface-muted)] text-[var(--gj-text)] border border-[var(--gj-border)]">
                CATEGORY: {alert.category}
              </span>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
