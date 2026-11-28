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
    <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 mb-6 border-b border-[var(--gj-border)]">
      <div className="space-y-1.5 min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="gj-eyebrow">
            {eyebrow}
          </span>
          {badge}
        </div>
        <h1 className="text-2xl sm:text-[1.75rem] font-extrabold tracking-tight leading-tight text-[var(--gj-text)]">
          {title}
        </h1>
        <p className="text-sm text-[var(--gj-text-secondary)] max-w-2xl leading-relaxed">
          {subtitle}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {actions}
        {onEmergencyStop && monitoringActive && (
          <button
            type="button"
            onClick={onEmergencyStop}
            className="gj-btn-destructive"
          >
            <OctagonAlert className="w-4 h-4" aria-hidden="true" />
            <span>Emergency Stop All Capture</span>
          </button>
        )}
      </div>
    </header>
  );
};
