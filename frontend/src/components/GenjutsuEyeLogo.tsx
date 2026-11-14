import React from "react";

interface GenjutsuEyeLogoProps {
  size?: number | string;
  isRotating?: boolean;
  rotationSpeed?: "slow" | "normal" | "fast";
  className?: string;
  onClick?: () => void;
  title?: string;
}

const EYE_ASSET = "/assets/genjutsu-eye.webp";

export const GenjutsuEyeLogo: React.FC<GenjutsuEyeLogoProps> = ({
  size = 40,
  isRotating = false,
  rotationSpeed = "normal",
  className = "",
  onClick,
  title = "GENJUTSU Eye Logo",
}) => {
  const speedClass =
    rotationSpeed === "slow"
      ? "animate-spin-very-slow"
      : rotationSpeed === "fast"
      ? "animate-spin-fast"
      : "animate-spin-slow";

  const dimension = typeof size === "number" ? `${size}px` : size;

  return (
    <div
      role="img"
      aria-label={title}
      onClick={onClick}
      style={{ width: dimension, height: dimension }}
      className={`relative inline-flex items-center justify-center shrink-0 rounded-full select-none cursor-pointer overflow-hidden ${className}`}
    >
      <img
        src={EYE_ASSET}
        alt={title}
        width={typeof size === "number" ? size : undefined}
        height={typeof size === "number" ? size : undefined}
        className={`w-full h-full object-contain rounded-full will-change-transform filter drop-shadow-[0_0_10px_rgba(255,77,94,0.4)] ${
          isRotating ? speedClass : ""
        }`}
        loading="eager"
        decoding="async"
      />
    </div>
  );
};

export default GenjutsuEyeLogo;
