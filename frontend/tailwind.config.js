/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#06080B",
          card: "#0C1017",
          panel: "#111622",
          border: "rgba(255, 255, 255, 0.08)",
        },
        obsidian: "#0A0E17",
        charcoal: "#101622",
        graphite: "#161E2E",
        mist: "#94A3B8",
        cyan: {
          glow: "#00F0FF",
          dim: "rgba(0, 240, 255, 0.15)",
          border: "rgba(0, 240, 255, 0.3)",
        },
        emerald: {
          glow: "#10B981",
          dim: "rgba(16, 185, 129, 0.15)",
        },
        rose: {
          glow: "#F43F5E",
          dim: "rgba(244, 63, 94, 0.15)",
        },
        amber: {
          glow: "#F59E0B",
          dim: "rgba(245, 158, 11, 0.15)",
        },
      },
      fontFamily: {
        sans: ["Sora", "Segoe UI", "-apple-system", "sans-serif"],
        mono: ["IBM Plex Mono", "JetBrains Mono", "Consolas", "monospace"],
      },
      boxShadow: {
        card: "0 12px 40px -10px rgba(0, 0, 0, 0.7)",
        glowCyan: "0 0 25px -5px rgba(0, 240, 255, 0.35)",
        glowEmerald: "0 0 25px -5px rgba(16, 185, 129, 0.35)",
        glowRose: "0 0 25px -5px rgba(244, 63, 94, 0.35)",
        hud: "inset 0 0 15px rgba(0, 240, 255, 0.05), 0 0 20px rgba(0, 0, 0, 0.8)",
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
          "0%": { borderColor: "rgba(0, 240, 255, 0.2)" },
          "100%": { borderColor: "rgba(0, 240, 255, 0.6)" },
        },
      },
    },
  },
  plugins: [],
};
