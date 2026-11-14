import React, { useId } from "react";

interface GenjutsuEyeLogoProps {
  size?: number | string;
  isRotating?: boolean;
  rotationSpeed?: "slow" | "normal" | "fast";
  className?: string;
  onClick?: () => void;
  title?: string;
}

export const GenjutsuEyeLogo: React.FC<GenjutsuEyeLogoProps> = ({
  size = 40,
  isRotating = false,
  rotationSpeed = "normal",
  className = "",
  onClick,
  title = "GENJUTSU Eye",
}) => {
  const rawId = useId();
  // Sanitize id for SVG attribute usage
  const id = rawId.replace(/:/g, "_");

  const speedClass =
    rotationSpeed === "slow"
      ? "animate-spin-very-slow"
      : rotationSpeed === "fast"
      ? "animate-spin-fast"
      : "animate-spin-slow";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      shapeRendering="geometricPrecision"
      textRendering="geometricPrecision"
      className={`select-none overflow-visible will-change-transform ${className}`}
      onClick={onClick}
      role="img"
      aria-label={title}
    >
      <defs>
        {/* Ultra-High-Resolution Crimson Iris Radial Gradient */}
        <radialGradient
          id={`${id}-crimsonRadial`}
          cx="0.5"
          cy="0.5"
          r="0.5"
          fx="0.38"
          fy="0.38"
        >
          <stop offset="0%" stopColor="#FF4D5E" />
          <stop offset="35%" stopColor="#E62E40" />
          <stop offset="70%" stopColor="#C52B3A" />
          <stop offset="100%" stopColor="#6A0C16" />
        </radialGradient>

        {/* Brushed Titanium Multi-Stop Linear Gradient */}
        <linearGradient id={`${id}-metallicTitanium`} x1="0" y1="0" x2="200" y2="200">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="25%" stopColor="#E4E7EC" />
          <stop offset="55%" stopColor="#AEB8C3" />
          <stop offset="85%" stopColor="#667085" />
          <stop offset="100%" stopColor="#344054" />
        </linearGradient>

        {/* Chiseled Inner Bevel Ring */}
        <linearGradient id={`${id}-bevelGradient`} x1="0" y1="200" x2="200" y2="0">
          <stop offset="0%" stopColor="#1D2939" />
          <stop offset="50%" stopColor="#475467" />
          <stop offset="100%" stopColor="#98A2B3" />
        </linearGradient>

        {/* Laser Diode Glow Filter */}
        <filter id={`${id}-pupilGlow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* 1. FIXED MECHANICAL CHASSIS & OUTER RINGS */}
      {/* Outer Titanium Chassis with Sub-Pixel Chamfer */}
      <circle
        cx="100"
        cy="100"
        r="96"
        stroke={`url(#${id}-metallicTitanium)`}
        strokeWidth="2.5"
        fill="#F8F9FA"
      />
      <circle
        cx="100"
        cy="100"
        r="93.5"
        stroke="#FFFFFF"
        strokeWidth="0.8"
        opacity="0.8"
        fill="none"
      />

      {/* Outer 24 Precision Calibration Tick Marks */}
      {[...Array(24)].map((_, i) => {
        const angle = (i * 15 * Math.PI) / 180;
        const isMajor = i % 2 === 0;
        const isCardinal = i % 6 === 0;
        const innerR = isCardinal ? 86 : isMajor ? 89 : 91;
        const x1 = 100 + Math.cos(angle) * innerR;
        const y1 = 100 + Math.sin(angle) * innerR;
        const x2 = 100 + Math.cos(angle) * 94;
        const y2 = 100 + Math.sin(angle) * 94;
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={isCardinal ? "#17191D" : "#AEB8C3"}
            strokeWidth={isCardinal ? "2.2" : isMajor ? "1.4" : "0.8"}
            strokeLinecap="round"
          />
        );
      })}

      {/* Stepped Metallic Reticle Ring */}
      <circle
        cx="100"
        cy="100"
        r="82"
        stroke="#AEB8C3"
        strokeWidth="1.2"
        strokeDasharray="4 2.5"
        fill="none"
      />

      <circle
        cx="100"
        cy="100"
        r="75"
        stroke={`url(#${id}-bevelGradient)`}
        strokeWidth="2.5"
        fill="#FFFFFF"
      />

      {/* 2. ROTATING RADIAL CRIMSON MANGEKYO IRIS */}
      <g
        className={isRotating ? speedClass : ""}
        style={{ transformOrigin: "100px 100px" }}
      >
        {/* Three Aerodynamic Mechanical Curved Blades */}
        {[0, 120, 240].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 100 100)`}>
            {/* Main Curved Crimson Blade */}
            <path
              d="M 100 100 
                 C 100 62, 126 38, 162 34 
                 C 146 62, 131 86, 100 100 Z"
              fill={`url(#${id}-crimsonRadial)`}
              stroke="#580C14"
              strokeWidth="0.8"
            />
            {/* Inner Mechanical Sub-Blade Fin */}
            <path
              d="M 100 100 
                 C 106 74, 122 56, 144 48 
                 C 131 68, 120 84, 100 100 Z"
              fill="#88151E"
              opacity="0.9"
            />
            {/* Precision Micro-Slot (Aperture Vent) */}
            <path
              d="M 112 78 C 118 70, 126 62, 136 57"
              stroke="#E4E7EC"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>
        ))}

        {/* Concentric Bearing Ring */}
        <circle
          cx="100"
          cy="100"
          r="36"
          stroke="#AEB8C3"
          strokeWidth="1.4"
          fill="none"
        />
        <circle
          cx="100"
          cy="100"
          r="32"
          stroke="#C52B3A"
          strokeWidth="0.9"
          strokeDasharray="3.5 2.5"
          fill="none"
        />
      </g>

      {/* 3. CENTRAL PUPIL & LASER APERTURE CORE */}
      {/* Black Graphite Pupil Core */}
      <circle
        cx="100"
        cy="100"
        r="24"
        fill="#121316"
        stroke={`url(#${id}-metallicTitanium)`}
        strokeWidth="1.6"
      />

      {/* Crimson Laser Diode Lens with Glow Filter */}
      <circle
        cx="100"
        cy="100"
        r="9.5"
        fill="#FF263B"
        filter={`url(#${id}-pupilGlow)`}
      />

      {/* Central Diode Specular Pin for Razor-Sharp Clarity */}
      <circle cx="97.8" cy="97.8" r="2.8" fill="#FFFFFF" opacity="0.95" />

      {/* Optical Reticle Crosshairs */}
      <line x1="100" y1="71" x2="100" y2="76" stroke="#C52B3A" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="100" y1="124" x2="100" y2="129" stroke="#C52B3A" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="71" y1="100" x2="76" y2="100" stroke="#C52B3A" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="124" y1="100" x2="129" y2="100" stroke="#C52B3A" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
};

export default GenjutsuEyeLogo;
