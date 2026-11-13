import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  glow?: "cyan" | "emerald" | "rose" | "none";
}

export const Card: React.FC<CardProps> = ({
  glow = "none",
  className = "",
  children,
  ...props
}) => {
  const glowClasses =
    glow === "cyan"
      ? "border-cyan-500/30 shadow-glowCyan"
      : glow === "emerald"
      ? "border-emerald-500/30 shadow-glowEmerald"
      : glow === "rose"
      ? "border-rose-500/35 shadow-glowRose"
      : "border-white/10";

  return (
    <div
      className={`glass-panel rounded-xl border p-5 relative overflow-hidden transition-all duration-150 ${glowClasses} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = "",
  children,
  ...props
}) => {
  return (
    <div
      className={`flex items-center justify-between pb-3 mb-3 border-b border-white/5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className = "",
  children,
  ...props
}) => {
  return (
    <h3
      className={`text-sm font-semibold tracking-tight text-white font-sans flex items-center gap-2 ${className}`}
      {...props}
    >
      {children}
    </h3>
  );
};

export const CardDescription: React.FC<
  React.HTMLAttributes<HTMLParagraphElement>
> = ({ className = "", children, ...props }) => {
  return (
    <p
      className={`text-xs text-slate-400 font-sans mt-0.5 leading-relaxed ${className}`}
      {...props}
    >
      {children}
    </p>
  );
};
