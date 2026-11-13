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
    cyan: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
    emerald: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    amber: "bg-amber-500/10 text-amber-300 border-amber-500/30",
    rose: "bg-rose-500/15 text-rose-300 border-rose-500/35",
    zinc: "bg-slate-800 text-slate-400 border-slate-700",
  }[badgeColor];

  const borderClass = glow
    ? badgeColor === "rose"
      ? "border-rose-500/40 ring-1 ring-rose-500/15"
      : "border-cyan-500/35 ring-1 ring-cyan-500/15"
    : "border-white/10 hover:border-white/20";

  return (
    <motion.div
      whileHover={shouldReduceMotion ? {} : { y: -2 }}
      transition={{ duration: 0.15 }}
      className={`glass-panel p-4 rounded-xl border relative overflow-hidden transition-all duration-150 ${borderClass}`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {icon && <span className="text-slate-400">{icon}</span>}
          <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
            {title}
          </span>
        </div>
        {badge && (
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium border uppercase tracking-wider ${badgeClasses}`}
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
          <div className="text-xs font-mono text-slate-400">
            {subValue}
          </div>
        )}
      </div>
    </motion.div>
  );
};
