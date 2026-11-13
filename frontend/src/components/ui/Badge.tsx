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
    container: "bg-[#10B981]/10 text-[#0E7A53] border-[#10B981]/30",
    dot: "bg-[#10B981]",
  },
  warning: {
    container: "bg-[#F59E0B]/10 text-[#B45309] border-[#F59E0B]/30",
    dot: "bg-[#F59E0B]",
  },
  danger: {
    container: "bg-[#C52B3A]/10 text-[#C52B3A] border-[#C52B3A]/30 font-bold",
    dot: "bg-[#C52B3A]",
  },
  info: {
    container: "bg-[#17191D]/5 text-[#17191D] border-[#E4E7EC]",
    dot: "bg-[#17191D]",
  },
  neutral: {
    container: "bg-[#F2F4F7] text-[#667085] border-[#E4E7EC]",
    dot: "bg-[#AEB8C3]",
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
      className={`inline-flex items-center gap-1.5 font-mono font-medium rounded-full border uppercase select-none transition-colors ${styles.container} ${sizeClasses} ${className}`}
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
