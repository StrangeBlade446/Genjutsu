import React from "react";
import { AlertTriangle, AlertOctagon, Info, CheckCircle2, X } from "lucide-react";

export type AlertBannerVariant = "info" | "warning" | "danger" | "success";

export interface AlertBannerProps {
  variant?: AlertBannerVariant;
  title?: string;
  message: React.ReactNode;
  action?: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const variantStyles: Record<
  AlertBannerVariant,
  { container: string; icon: React.ReactNode; title: string }
> = {
  info: {
    container: "bg-cyan-950/30 border-cyan-500/30 text-cyan-200",
    icon: <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />,
    title: "text-cyan-300",
  },
  warning: {
    container: "bg-amber-950/30 border-amber-500/30 text-amber-200",
    icon: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />,
    title: "text-amber-300",
  },
  danger: {
    container: "bg-rose-950/30 border-rose-500/40 text-rose-200",
    icon: <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />,
    title: "text-rose-300",
  },
  success: {
    container: "bg-emerald-950/30 border-emerald-500/30 text-emerald-200",
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />,
    title: "text-emerald-300",
  },
};

export const AlertBanner: React.FC<AlertBannerProps> = ({
  variant = "info",
  title,
  message,
  action,
  onDismiss,
  className = "",
}) => {
  const cfg = variantStyles[variant];

  return (
    <div
      role="alert"
      className={`p-3.5 rounded-xl border text-xs font-sans flex items-start justify-between gap-3 ${cfg.container} ${className}`}
    >
      <div className="flex items-start gap-2.5 flex-1">
        {cfg.icon}
        <div className="space-y-0.5 flex-1">
          {title && <h5 className={`font-semibold font-sans ${cfg.title}`}>{title}</h5>}
          <div className="text-slate-300 leading-relaxed font-sans">{message}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onDismiss && (
          <button
            onClick={onDismiss}
            aria-label="Dismiss banner"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
