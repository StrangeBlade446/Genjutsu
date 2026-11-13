import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  accent?: "cyan" | "emerald" | "amber" | "rose" | "none";
}

export const Card: React.FC<CardProps> = ({
  accent = "none",
  className = "",
  children,
  ...props
}) => {
  const accentClasses =
    accent === "cyan"
      ? "border-cyan-500/35 ring-1 ring-cyan-500/10"
      : accent === "emerald"
      ? "border-emerald-500/35 ring-1 ring-emerald-500/10"
      : accent === "amber"
      ? "border-amber-500/35 ring-1 ring-amber-500/10"
      : accent === "rose"
      ? "border-rose-500/40 ring-1 ring-rose-500/15"
      : "border-white/10";

  return (
    <div
      className={`glass-panel rounded-2xl border p-5 relative overflow-hidden transition-all duration-150 ${accentClasses} ${className}`}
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
