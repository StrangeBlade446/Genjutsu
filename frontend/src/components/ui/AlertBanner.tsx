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
    container: "bg-white border-[#E4E7EC] text-[#17191D] shadow-sm",
    icon: <Info className="w-4 h-4 text-[#17191D] shrink-0 mt-0.5" />,
    title: "text-[#17191D]",
  },
  warning: {
    container: "bg-[#FFFBEB] border-[#F59E0B]/30 text-[#92400E] shadow-sm",
    icon: <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />,
    title: "text-[#B45309]",
  },
  danger: {
    container: "bg-[#FEF2F2] border-[#C52B3A]/30 text-[#991B1B] shadow-sm",
    icon: <AlertOctagon className="w-4 h-4 text-[#C52B3A] shrink-0 mt-0.5" />,
    title: "text-[#C52B3A]",
  },
  success: {
    container: "bg-[#ECFDF5] border-[#10B981]/30 text-[#065F46] shadow-sm",
    icon: <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />,
    title: "text-[#0E7A53]",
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
      className={`p-3.5 rounded-2xl border text-xs font-sans flex items-start justify-between gap-3 ${cfg.container} ${className}`}
    >
      <div className="flex items-start gap-2.5 flex-1">
        {cfg.icon}
        <div className="space-y-0.5 flex-1">
          {title && <h5 className={`font-bold font-sans ${cfg.title}`}>{title}</h5>}
          <div className="text-current leading-relaxed font-sans">{message}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onDismiss && (
          <button
            onClick={onDismiss}
            aria-label="Dismiss banner"
            className="p-1 rounded-lg text-[#667085] hover:text-[#17191D] hover:bg-black/5 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
