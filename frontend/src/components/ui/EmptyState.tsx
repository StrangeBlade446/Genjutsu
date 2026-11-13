import React from "react";
import { Shield } from "lucide-react";

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = <Shield className="w-8 h-8 text-slate-500" />,
  title,
  description,
  action,
  className = "",
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-white/5 bg-slate-950/40 ${className}`}
    >
      <div className="p-3.5 rounded-2xl bg-slate-900 border border-white/10 mb-4 text-slate-400">
        {icon}
      </div>
      <h4 className="text-sm font-semibold text-slate-200 font-sans tracking-tight mb-1">
        {title}
      </h4>
      <p className="text-xs text-slate-400 max-w-md font-sans leading-relaxed mb-4">
        {description}
      </p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
};
