import React from "react";

export type BadgeVariant = "safe" | "warning" | "danger" | "info" | "neutral";
export type BadgeSize = "sm" | "md";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  pulsing?: boolean;
  children: React.ReactNode;
}

const variantStyles: Record<BadgeVariant, { container: string; dot: string }> = {
  safe: {
    container: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    dot: "bg-emerald-400",
  },
  warning: {
    container: "bg-amber-500/10 text-amber-300 border-amber-500/30",
    dot: "bg-amber-400",
  },
  danger: {
    container: "bg-rose-500/15 text-rose-300 border-rose-500/35",
    dot: "bg-rose-400",
  },
  info: {
    container: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
    dot: "bg-cyan-400",
  },
  neutral: {
    container: "bg-slate-800/60 text-slate-400 border-slate-700/50",
    dot: "bg-slate-400",
  },
};

export const Badge: React.FC<BadgeProps> = ({
  variant = "neutral",
  size = "sm",
  dot = false,
  pulsing = false,
  className = "",
  children,
  ...props
}) => {
  const styles = variantStyles[variant];
  const sizeClasses =
    size === "sm"
      ? "text-[10px] px-2 py-0.5 tracking-wider"
      : "text-xs px-2.5 py-1 tracking-wider";

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono font-medium rounded-md border uppercase select-none transition-colors ${styles.container} ${sizeClasses} ${className}`}
      {...props}
    >
      {dot && (
        <span className="relative flex h-1.5 w-1.5 shrink-0">
          {pulsing && (
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${styles.dot}`}
            />
          )}
          <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${styles.dot}`} />
        </span>
      )}
      <span>{children}</span>
    </span>
  );
};
