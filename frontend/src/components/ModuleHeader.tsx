import React from "react";
import { OctagonAlert } from "lucide-react";

interface ModuleHeaderProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  onEmergencyStop?: () => void;
  monitoringActive?: boolean;
}

export const ModuleHeader: React.FC<ModuleHeaderProps> = ({
  eyebrow,
  title,
  subtitle,
  badge,
  actions,
  onEmergencyStop,
  monitoringActive = false,
}) => {
  return (
    <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 mb-6 border-b border-[var(--gj-border)]">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="text-[11px] font-mono uppercase tracking-[0.18em] font-bold text-[var(--gj-crimson)]">
            {eyebrow}
          </span>
          {badge}
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--gj-text)]">
          {title}
        </h1>
        <p className="text-sm text-[var(--gj-text-secondary)] max-w-2xl leading-relaxed">
          {subtitle}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {actions}
        {onEmergencyStop && monitoringActive && (
          <button
            type="button"
            onClick={onEmergencyStop}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#C52B3A] hover:bg-[#a61f2d] text-white shadow-sm cursor-pointer transition-colors"
          >
            <OctagonAlert className="w-4 h-4" />
            Emergency Stop All Capture
          </button>
        )}
      </div>
    </header>
  );
};
