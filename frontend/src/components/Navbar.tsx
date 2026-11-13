import React from "react";
import { NavLink } from "react-router-dom";
import {
  Shield,
  Radio,
  FileSearch,
  Zap,
  Cpu,
  Lock,
  Volume2,
  VolumeX,
  Gauge,
  CircleDot,
  Server,
} from "lucide-react";
import { SystemStatus, updateSettings } from "../services/api";

interface NavbarProps {
  status: SystemStatus | null;
  isConnected: boolean;
  onRefresh: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ status, isConnected, onRefresh }) => {
  const isMonitoring = status?.monitoring?.active || false;
  const isMuted = status?.alerts_mute || false;
  const isLowResource = status?.low_resource_mode || false;

  const toggleMute = async () => {
    try {
      await updateSettings({ mute: !isMuted });
      onRefresh();
    } catch (e) {
      console.error(e);
    }
  };

  const toggleLowResource = async () => {
    try {
      await updateSettings({ low_resource_mode: !isLowResource });
      onRefresh();
    } catch (e) {
      console.error(e);
    }
  };

  const navItems = [
    { to: "/", label: "Live Sentinel", icon: Radio },
    { to: "/analyze", label: "Forensic Lab", icon: FileSearch },
    { to: "/fraud-intel", label: "Scam Matrix", icon: Zap },
    { to: "/models", label: "Neural Cores", icon: Cpu },
    { to: "/privacy", label: "Ephemeral Safe", icon: Lock },
  ];

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-white/10 px-4 lg:px-6 py-2.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Brand identity */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-glow to-blue-600 flex items-center justify-center text-black shadow-glowCyan">
              <Shield className="w-5 h-5 fill-black" />
            </div>
            {isMonitoring && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full animate-ping" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold font-sans tracking-tight text-white">
                TRUSTWIRE
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-cyan-glow">
                v0.1.0 • ON-DEVICE
              </span>
            </div>
            <div className="text-[10px] font-mono text-mist flex items-center gap-2">
              <span className="flex items-center gap-1">
                <CircleDot
                  className={`w-2.5 h-2.5 ${
                    isConnected ? "text-emerald-400 fill-emerald-400" : "text-rose-500 fill-rose-500"
                  }`}
                />
                {isConnected ? "CORE ONLINE" : "RECONNECTING"}
              </span>
              <span className="text-zinc-600">|</span>
              <span className="text-zinc-400">
                {status?.resources?.device || "CPU AVX2"}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono transition-all duration-150 ${
                    isActive
                      ? "bg-cyan-glow/15 text-cyan-glow font-medium border border-cyan-glow/30 shadow-sm"
                      : "text-mist hover:text-white hover:bg-white/5"
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Right Action Controls */}
        <div className="flex items-center gap-3">
          {/* Active Sentinel Badge */}
          <div
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono border ${
              isMonitoring
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                : "bg-zinc-900 text-zinc-500 border-zinc-800"
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${isMonitoring ? "animate-pulse text-emerald-400" : ""}`} />
            <span>{isMonitoring ? "SHIELD ENGAGED" : "SHIELD IDLE"}</span>
          </div>

          {/* Low Resource Mode Toggle */}
          <button
            onClick={toggleLowResource}
            title="Toggle Low Resource Mode (reduces sampling rate)"
            className={`p-1.5 rounded-lg border transition-colors ${
              isLowResource
                ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                : "bg-black/40 text-mist hover:text-white border-white/10 hover:border-white/20"
            }`}
            aria-label="Toggle low resource mode"
          >
            <Gauge className="w-4 h-4" />
          </button>

          {/* Sound Mute Toggle */}
          <button
            onClick={toggleMute}
            title={isMuted ? "Audio alert chime is muted" : "Audio alert chime is active"}
            className={`p-1.5 rounded-lg border transition-colors ${
              isMuted
                ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                : "bg-black/40 text-mist hover:text-white border-white/10 hover:border-white/20"
            }`}
            aria-label="Toggle sound alerts"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
