import React from "react";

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
      className={`select-none overflow-visible ${className}`}
      onClick={onClick}
      role="img"
      aria-label={title}
    >
      <defs>
        {/* Crimson Iris Radial Gradient */}
        <radialGradient
          id="crimsonRadial"
          cx="0.5"
          cy="0.5"
          r="0.5"
          fx="0.4"
          fy="0.4"
        >
          <stop offset="0%" stopColor="#E63946" />
          <stop offset="65%" stopColor="#C52B3A" />
          <stop offset="100%" stopColor="#7F131E" />
        </radialGradient>

        {/* Brushed Metallic Gradient */}
        <linearGradient id="metallicTitanium" x1="0" y1="0" x2="200" y2="200">
          <stop offset="0%" stopColor="#E4E7EC" />
          <stop offset="50%" stopColor="#AEB8C3" />
          <stop offset="100%" stopColor="#667085" />
        </linearGradient>

        {/* Pupil Core Glow */}
        <filter id="pupilGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* 1. FIXED MECHANICAL CHASSIS & OUTER RINGS */}
      {/* Outer Titanium Chassis */}
      <circle
        cx="100"
        cy="100"
        r="94"
        stroke="url(#metallicTitanium)"
        strokeWidth="3"
        fill="#F8F9FA"
      />

      {/* Outer 12 Calibration Tick Marks */}
      {[...Array(12)].map((_, i) => {
        const angle = (i * 30 * Math.PI) / 180;
        const x1 = 100 + Math.cos(angle) * 88;
        const y1 = 100 + Math.sin(angle) * 88;
        const x2 = 100 + Math.cos(angle) * 94;
        const y2 = 100 + Math.sin(angle) * 94;
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#AEB8C3"
            strokeWidth={i % 3 === 0 ? "2.5" : "1.2"}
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
        strokeWidth="1.5"
        strokeDasharray="4 2"
        fill="none"
      />

      <circle
        cx="100"
        cy="100"
        r="75"
        stroke="#17191D"
        strokeWidth="2"
        fill="#FFFFFF"
      />

      {/* 2. ROTATING RADIAL CRIMSON MANGEKYO IRIS */}
      <g
        className={isRotating ? speedClass : ""}
        style={{ transformOrigin: "100px 100px" }}
      >
        {/* Three Original Aerodynamic Mechanical Blades */}
        {[0, 120, 240].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 100 100)`}>
            {/* Main Curved Crimson Blade */}
            <path
              d="M 100 100 
                 C 100 65, 125 40, 160 35 
                 C 145 60, 130 85, 100 100 Z"
              fill="url(#crimsonRadial)"
              stroke="#7F131E"
              strokeWidth="0.8"
            />
            {/* Inner Mechanical Sub-Blade Fin */}
            <path
              d="M 100 100 
                 C 105 75, 120 58, 142 50 
                 C 130 68, 120 84, 100 100 Z"
              fill="#991B24"
              opacity="0.85"
            />
            {/* Precision Micro-Slot (Aperture Vent) */}
            <path
              d="M 112 78 C 118 70, 126 62, 135 58"
              stroke="#AEB8C3"
              strokeWidth="1.2"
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
          strokeWidth="1.5"
          fill="none"
        />
        <circle
          cx="100"
          cy="100"
          r="32"
          stroke="#C52B3A"
          strokeWidth="0.8"
          strokeDasharray="3 3"
          fill="none"
        />
      </g>

      {/* 3. CENTRAL PUPIL & APERTURE CORE */}
      {/* Black Graphite Pupil Core */}
      <circle
        cx="100"
        cy="100"
        r="24"
        fill="#17191D"
        stroke="#AEB8C3"
        strokeWidth="1.5"
      />

      {/* Crimson Laser Diode Lens */}
      <circle
        cx="100"
        cy="100"
        r="9"
        fill="#C52B3A"
        filter="url(#pupilGlow)"
      />

      {/* Central Diode Specular Pin */}
      <circle cx="98" cy="98" r="2.5" fill="#FFFFFF" opacity="0.9" />

      {/* Optical Reticle Crosshairs */}
      <line x1="100" y1="72" x2="100" y2="76" stroke="#C52B3A" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="100" y1="124" x2="100" y2="128" stroke="#C52B3A" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="72" y1="100" x2="76" y2="100" stroke="#C52B3A" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="124" y1="100" x2="128" y2="100" stroke="#C52B3A" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
};

export default GenjutsuEyeLogo;
