import React from "react";
import { motion } from "motion/react";
import { AlertTriangle, RotateCcw, X } from "lucide-react";
import { classifyOperationalError } from "../utils/errorClassification";

interface ErrorNoticeProps {
  error: string | null;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export const ErrorNotice: React.FC<ErrorNoticeProps> = ({
  error,
  onRetry,
  onDismiss,
}) => {
  if (!error) return null;
  const info = classifyOperationalError(error);

  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.14 }}
      className="gj-card p-3.5 border-[var(--gj-crimson-solid)] bg-[var(--gj-crimson-soft)] text-xs flex flex-wrap items-start justify-between gap-3"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle className="w-4 h-4 text-[var(--gj-crimson)] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5">
          <div className="font-bold text-[var(--gj-crimson)]">{info.title}</div>
          <div className="text-[var(--gj-text)]">{info.message}</div>
          <div className="text-[11px] text-[var(--gj-text-secondary)]">{info.recoveryHint}</div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onRetry && (
          <button type="button" onClick={onRetry} className="gj-btn-secondary">
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            className="p-1 rounded hover:bg-black/20 cursor-pointer text-[var(--gj-crimson)]"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </motion.div>
  );
};
