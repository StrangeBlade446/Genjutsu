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
      ? "border-[#C52B3A]/40 ring-1 ring-[#C52B3A]/10"
      : accent === "cyan"
      ? "border-[#17191D]/30 ring-1 ring-[#17191D]/10"
      : accent === "emerald"
      ? "border-[#10B981]/40 ring-1 ring-[#10B981]/10"
      : accent === "amber"
      ? "border-[#F59E0B]/40 ring-1 ring-[#F59E0B]/10"
      : "border-[#E4E7EC]";

  return (
    <div
      className={`bg-white rounded-3xl border p-5 relative overflow-hidden transition-all duration-150 shadow-genjutsu ${accentClasses} ${className}`}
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
      className={`flex items-center justify-between pb-3 mb-3 border-b border-[#F2F4F7] ${className}`}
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
      className={`text-sm font-bold tracking-tight text-[#17191D] font-sans flex items-center gap-2 ${className}`}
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
      className={`text-xs text-[#667085] font-sans mt-0.5 leading-relaxed ${className}`}
      {...props}
    >
      {children}
    </p>
  );
};
