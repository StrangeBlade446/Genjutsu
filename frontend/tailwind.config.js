/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#070A0F",
          canvas: "#070A0F",
          card: "#101722",
          panel: "#0B0F17",
          overlay: "#162032",
          well: "#1A2438",
          border: "rgba(255, 255, 255, 0.08)",
        },
        obsidian: "#070A0F",
        charcoal: "#0B0F17",
        graphite: "#101722",
        mist: "#94A3B8",
        cyan: {
          DEFAULT: "#00D8F6",
          glow: "#00D8F6",
          dim: "rgba(0, 216, 246, 0.08)",
          border: "rgba(0, 216, 246, 0.28)",
          hover: "#22E2FD",
        },
        indigo: {
          DEFAULT: "#6366F1",
          accent: "#6366F1",
          dim: "rgba(99, 102, 241, 0.10)",
          border: "rgba(99, 102, 241, 0.28)",
        },
        emerald: {
          DEFAULT: "#10B981",
          glow: "#10B981",
          dim: "rgba(16, 185, 129, 0.10)",
          border: "rgba(16, 185, 129, 0.28)",
        },
        rose: {
          DEFAULT: "#EF4444",
          glow: "#EF4444",
          dim: "rgba(239, 68, 68, 0.10)",
          border: "rgba(239, 68, 68, 0.32)",
        },
        amber: {
          DEFAULT: "#F59E0B",
          glow: "#F59E0B",
          dim: "rgba(245, 158, 11, 0.10)",
          border: "rgba(245, 158, 11, 0.28)",
        },
      },
      fontFamily: {
        sans: ["Sora", "Inter", "Segoe UI", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "IBM Plex Mono", "Consolas", "monospace"],
      },
      boxShadow: {
        card: "0 1px 3px 0 rgba(0, 0, 0, 0.3), 0 1px 2px -1px rgba(0, 0, 0, 0.3)",
        panel: "0 4px 20px -2px rgba(0, 0, 0, 0.5)",
        overlay: "0 10px 30px -5px rgba(0, 0, 0, 0.7)",
        glowCyan: "0 0 12px -2px rgba(0, 216, 246, 0.2)",
        glowEmerald: "0 0 12px -2px rgba(16, 185, 129, 0.2)",
        glowRose: "0 0 12px -2px rgba(239, 68, 68, 0.2)",
        hud: "inset 0 0 12px rgba(0, 216, 246, 0.03), 0 2px 10px rgba(0, 0, 0, 0.5)",
        genjutsu: "0 10px 30px -10px rgba(23, 25, 29, 0.08), 0 4px 12px -2px rgba(23, 25, 29, 0.04)",
        genjutsuHover: "0 20px 40px -12px rgba(197, 43, 58, 0.12), 0 8px 16px -4px rgba(23, 25, 29, 0.06)",
      },
      animation: {
        'spin-slow': 'spin 12s linear infinite',
        'spin-very-slow': 'spin 24s linear infinite',
        'spin-fast': 'spin 2.5s linear infinite',
        'pulse-subtle': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};
