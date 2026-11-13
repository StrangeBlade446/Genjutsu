/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#070A0F",
          canvas: "#070A0F",
          card: "#0B1017",
          panel: "#101722",
          overlay: "#162032",
          well: "#1A2438",
          border: "rgba(255, 255, 255, 0.08)",
        },
        obsidian: "#090D14",
        charcoal: "#0F1622",
        graphite: "#141D2D",
        mist: "#94A3B8",
        cyan: {
          glow: "#00D8F6",
          DEFAULT: "#00D8F6",
          dim: "rgba(0, 216, 246, 0.10)",
          border: "rgba(0, 216, 246, 0.30)",
        },
        indigo: {
          accent: "#6366F1",
          dim: "rgba(99, 102, 241, 0.12)",
          border: "rgba(99, 102, 241, 0.30)",
        },
        emerald: {
          glow: "#10B981",
          DEFAULT: "#10B981",
          dim: "rgba(16, 185, 129, 0.10)",
          border: "rgba(16, 185, 129, 0.30)",
        },
        rose: {
          glow: "#EF4444",
          DEFAULT: "#EF4444",
          dim: "rgba(239, 68, 68, 0.12)",
          border: "rgba(239, 68, 68, 0.35)",
        },
        amber: {
          glow: "#F59E0B",
          DEFAULT: "#F59E0B",
          dim: "rgba(245, 158, 11, 0.10)",
          border: "rgba(245, 158, 11, 0.30)",
        },
      },
      fontFamily: {
        sans: ["Sora", "Inter", "Segoe UI", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "IBM Plex Mono", "Consolas", "monospace"],
      },
      boxShadow: {
        card: "0 4px 20px -2px rgba(0, 0, 0, 0.5)",
        panel: "0 8px 30px -4px rgba(0, 0, 0, 0.6)",
        glowCyan: "0 0 16px -2px rgba(0, 216, 246, 0.25)",
        glowEmerald: "0 0 16px -2px rgba(16, 185, 129, 0.25)",
        glowRose: "0 0 16px -2px rgba(239, 68, 68, 0.25)",
        hud: "inset 0 0 12px rgba(0, 216, 246, 0.04), 0 4px 20px rgba(0, 0, 0, 0.6)",
      },
      animation: {
        "pulse-slow": "pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "radar-sweep": "radarSweep 3s linear infinite",
        "scan-line": "scanLine 2.5s ease-in-out infinite",
        "border-glow": "borderGlow 3s ease-in-out infinite alternate",
      },
      keyframes: {
        radarSweep: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        scanLine: {
          "0%": { transform: "translateY(-100%)", opacity: 0 },
          "50%": { opacity: 0.8 },
          "100%": { transform: "translateY(100%)", opacity: 0 },
        },
        borderGlow: {
          "0%": { borderColor: "rgba(0, 216, 246, 0.2)" },
          "100%": { borderColor: "rgba(0, 216, 246, 0.5)" },
        },
      },
    },
  },
  plugins: [],
};