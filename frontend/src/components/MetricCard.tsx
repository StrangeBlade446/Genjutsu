import React from "react";
import { motion, useReducedMotion } from "motion/react";

export interface MetricCardProps {
  title: string;
  value: string | number;
  subValue?: string;
  icon?: React.ReactNode;
  badge?: string;
  badgeColor?: "cyan" | "emerald" | "amber" | "rose" | "zinc";
  glow?: boolean;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subValue,
  icon,
  badge,
  badgeColor = "cyan",
  glow = false,
}) => {
  const shouldReduceMotion = useReducedMotion();

  const badgeClasses = {
    cyan: "bg-[#17191D]/5 text-[#17191D] border-[#E4E7EC]",
    emerald: "bg-[#10B981]/10 text-[#0E7A53] border-[#10B981]/30",
    amber: "bg-[#F59E0B]/10 text-[#B45309] border-[#F59E0B]/30",
    rose: "bg-[#C52B3A]/10 text-[#C52B3A] border-[#C52B3A]/30 font-bold",
    zinc: "bg-[#F2F4F7] text-[#667085] border-[#E4E7EC]",
  }[badgeColor];

  const borderClass = glow
    ? badgeColor === "rose"
      ? "border-[#C52B3A]/40 ring-1 ring-[#C52B3A]/15"
      : "border-[#17191D]/30 ring-1 ring-[#17191D]/10"
    : "border-[#E4E7EC] hover:border-[#AEB8C3]";

  return (
    <motion.div
      whileHover={shouldReduceMotion ? {} : { y: -2 }}
      transition={{ duration: 0.15 }}
      className={`bg-white p-4 rounded-2xl border relative overflow-hidden transition-all duration-150 shadow-genjutsu ${borderClass}`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {icon && <span className="text-[#667085]">{icon}</span>}
          <span className="text-xs font-mono uppercase tracking-wider text-[#667085]">
            {title}
          </span>
        </div>
        {badge && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-medium border uppercase tracking-wider ${badgeClasses}`}
          >
            {badge}
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-2 mt-1">
        <div className="text-2xl font-bold font-mono tracking-tight text-[#17191D] tabular-nums">
          {value}
        </div>
        {subValue && (
          <div className="text-xs font-mono text-[#667085]">
            {subValue}
          </div>
        )}
      </div>
    </motion.div>
  );
};
