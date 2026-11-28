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
    cyan: "bg-[#00D8F6]/10 text-[#00D8F6] border-[#00D8F6]/30",
    emerald: "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30",
    amber: "bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30",
    rose: "bg-[#C52B3A]/20 text-[#FF4D5E] border-[#C52B3A]/40 font-bold",
    zinc: "bg-[#2d050a] text-[#AEB8C3] border-[#3a060c]",
  }[badgeColor];

  const borderClass = glow
    ? badgeColor === "rose"
      ? "border-[#C52B3A]/70 ring-1 ring-[#C52B3A]/30 shadow-lg shadow-[#C52B3A]/10"
      : "border-[#FF4D5E]/50 ring-1 ring-[#FF4D5E]/20"
    : "border-[#3a060c] hover:border-[#4a070d]";

  return (
    <motion.div
      whileHover={shouldReduceMotion ? {} : { y: -2 }}
      transition={{ duration: 0.15 }}
      className={`bg-[#180306]/95 backdrop-blur-md p-4 rounded-2xl border relative overflow-hidden transition-all duration-150 shadow-xl ${borderClass}`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {icon && <span className="text-[#AEB8C3]">{icon}</span>}
          <span className="text-xs font-mono uppercase tracking-wider text-[#AEB8C3]">
            {title}
          </span>
        </div>
        {badge && (
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold border uppercase tracking-wider ${badgeClasses}`}
          >
            {badge}
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-2 mt-1">
        <div className="text-2xl font-bold font-mono tracking-tight text-white tabular-nums">
          {value}
        </div>
        {subValue && (
          <div className="text-xs font-mono text-[#AEB8C3]">
            {subValue}
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default MetricCard;
