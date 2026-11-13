import React from "react";
import { motion } from "motion/react";

interface MetricCardProps {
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
  const badgeClasses = {
    cyan: "bg-cyan-500/10 text-cyan-glow border-cyan-500/30",
    emerald: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    amber: "bg-amber-500/10 text-amber-400 border-amber-500/30",
    rose: "bg-rose-500/10 text-rose-400 border-rose-500/30",
    zinc: "bg-zinc-800 text-zinc-400 border-zinc-700",
  }[badgeColor];

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15 }}
      className={`glass-panel p-4 rounded-xl relative overflow-hidden transition-all ${
        glow ? "glass-panel-glow" : "hover:border-white/20"
      }`}
    >
      {/* Decorative corner indicator */}
      <div className="absolute top-0 right-0 w-8 h-8 pointer-events-none overflow-hidden">
        <div className="absolute transform rotate-45 bg-white/5 w-12 h-2 -top-1 -right-4" />
      </div>

      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {icon && <span className="text-mist">{icon}</span>}
          <span className="text-xs font-mono uppercase tracking-wider text-mist">
            {title}
          </span>
        </div>
        {badge && (
          <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${badgeClasses}`}>
            {badge}
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-2 mt-1">
        <div className="text-2xl font-bold font-mono tracking-tight text-white">
          {value}
        </div>
        {subValue && (
          <div className="text-xs font-mono text-mist">
            {subValue}
          </div>
        )}
      </div>
    </motion.div>
  );
};
