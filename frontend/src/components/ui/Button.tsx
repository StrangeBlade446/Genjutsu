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
    "bg-gradient-to-r from-[#C52B3A] to-[#88151E] hover:from-[#E62E40] hover:to-[#C52B3A] text-white font-semibold shadow-lg shadow-[#C52B3A]/30 focus-visible:ring-[#FF4D5E] border border-[#FF4D5E]/40",
  danger:
    "bg-[#C52B3A]/20 hover:bg-[#C52B3A]/30 active:bg-[#C52B3A]/40 text-[#FF4D5E] border border-[#C52B3A]/40 focus-visible:ring-[#FF4D5E]",
  secondary:
    "bg-[#1c0407] hover:bg-[#2e070c] active:bg-[#3d0910] text-white border border-[#3a060c] hover:border-[#4a070d] shadow-sm focus-visible:ring-[#FF4D5E]",
  outline:
    "bg-transparent hover:bg-white/5 active:bg-white/10 text-white border border-[#3a060c] hover:border-[#4a070d] focus-visible:ring-[#FF4D5E]",
  ghost:
    "bg-transparent hover:bg-white/5 active:bg-white/10 text-[#AEB8C3] hover:text-white focus-visible:ring-[#FF4D5E] border border-transparent",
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
        className={`inline-flex items-center justify-center font-sans tracking-wide transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#120204] select-none ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{children}</span>
          </>
        ) : (
          <>
            {leftIcon && <span className="shrink-0">{leftIcon}</span>}
            <span>{children}</span>
            {rightIcon && <span className="shrink-0">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";
export default Button;
