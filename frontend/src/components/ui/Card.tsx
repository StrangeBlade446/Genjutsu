import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  accent?: "cyan" | "emerald" | "amber" | "rose" | "crimson" | "none";
}

export const Card: React.FC<CardProps> = ({
  accent = "none",
  className = "",
  children,
  ...props
}) => {
  const accentClasses =
    accent === "crimson" || accent === "rose"
      ? "border-[#C52B3A]/60 ring-1 ring-[#C52B3A]/20"
      : accent === "cyan"
      ? "border-[#00D8F6]/40 ring-1 ring-[#00D8F6]/15"
      : accent === "emerald"
      ? "border-[#10B981]/50 ring-1 ring-[#10B981]/15"
      : accent === "amber"
      ? "border-[#F59E0B]/50 ring-1 ring-[#F59E0B]/15"
      : "border-[#3a060c]";

  return (
    <div
      className={`bg-[#180306]/95 backdrop-blur-md rounded-3xl border p-5 relative overflow-hidden transition-all duration-150 shadow-2xl text-white ${accentClasses} ${className}`}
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
      className={`flex items-center justify-between pb-3 mb-3 border-b border-[#2d050a] ${className}`}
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
      className={`text-sm font-bold tracking-tight text-white font-sans flex items-center gap-2 ${className}`}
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
      className={`text-xs text-[#AEB8C3] font-sans mt-0.5 leading-relaxed ${className}`}
      {...props}
    >
      {children}
    </p>
  );
};
