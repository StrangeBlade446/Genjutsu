import React from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "danger"
  | "secondary"
  | "outline"
  | "ghost";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[#17191D] hover:bg-[#C52B3A] active:bg-[#991B24] text-white font-semibold shadow-sm focus-visible:ring-[#C52B3A] border border-transparent",
  danger:
    "bg-[#C52B3A]/10 hover:bg-[#C52B3A]/20 active:bg-[#C52B3A]/30 text-[#C52B3A] border border-[#C52B3A]/30 focus-visible:ring-[#C52B3A]",
  secondary:
    "bg-white hover:bg-[#F8F9FA] active:bg-[#F2F4F7] text-[#17191D] border border-[#E4E7EC] hover:border-[#AEB8C3] shadow-sm focus-visible:ring-[#17191D]",
  outline:
    "bg-transparent hover:bg-black/5 active:bg-black/10 text-[#17191D] border border-[#E4E7EC] hover:border-[#AEB8C3] focus-visible:ring-[#17191D]",
  ghost:
    "bg-transparent hover:bg-black/5 active:bg-black/10 text-[#667085] hover:text-[#17191D] focus-visible:ring-[#17191D] border border-transparent",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "text-xs px-2.5 py-1.5 rounded-lg gap-1.5",
  md: "text-xs px-4 py-2 rounded-xl gap-2 font-medium",
  lg: "text-sm px-5 py-2.5 rounded-xl gap-2.5 font-semibold",
  icon: "p-2 rounded-xl",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "secondary",
      size = "md",
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      className = "",
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`inline-flex items-center justify-center font-sans tracking-wide transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-white select-none ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin text-current" />
        ) : (
          leftIcon
        )}
        {children && <span>{children}</span>}
        {!isLoading && rightIcon}
      </button>
    );
  }
);

Button.displayName = "Button";
