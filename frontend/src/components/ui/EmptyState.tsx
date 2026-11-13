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
  icon = <Shield className="w-8 h-8 text-[#AEB8C3]" />,
  title,
  description,
  action,
  className = "",
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-3xl border border-[#E4E7EC] bg-white shadow-genjutsu ${className}`}
    >
      <div className="p-3.5 rounded-2xl bg-[#F8F9FA] border border-[#E4E7EC] mb-4 text-[#667085]">
        {icon}
      </div>
      <h4 className="text-sm font-bold text-[#17191D] font-sans tracking-tight mb-1">
        {title}
      </h4>
      <p className="text-xs text-[#667085] max-w-md font-sans leading-relaxed mb-4">
        {description}
      </p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
};
