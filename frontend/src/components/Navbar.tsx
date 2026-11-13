import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Shield,
  LayoutDashboard,
  Radio,
  FileSearch,
  Zap,
  History,
  Settings as SettingsIcon,
  Volume2,
  VolumeX,
  Gauge,
  CircleDot,
  Menu,
  X,
} from "lucide-react";
import { SystemStatus, updateSettings } from "../services/api";
import { Badge } from "./ui/Badge";
import { Tooltip } from "./ui/Tooltip";

interface NavbarProps {
  status: SystemStatus | null;
  isConnected: boolean;
  onRefresh: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  status,
  isConnected,
  onRefresh,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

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
    { to: "/", label: "3D Sentinel", icon: Shield },
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/monitor", label: "Live Sentinel", icon: Radio },
    { to: "/analyze", label: "Forensic Lab", icon: FileSearch },
    { to: "/fraud-intel", label: "Scam Matrix", icon: Zap },
    { to: "/history", label: "Incident History", icon: History },
    { to: "/settings", label: "Settings & Privacy", icon: SettingsIcon },
  ];

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-white/10 px-4 lg:px-6 py-2.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Brand identity */}
        <div
          onClick={() => navigate("/")}
          className="flex items-center gap-3 cursor-pointer select-none"
        >
          <div className="relative">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center text-cyan-400 shadow-sm">
              <Shield className="w-4 h-4 fill-cyan-400/20" />
            </div>
            {isMonitoring && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-400 rounded-full" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold font-sans tracking-tight text-white">
                TRUSTWIRE
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/5 border border-white/10 text-slate-400">
                SHIELD
              </span>
            </div>
            <div className="text-[10px] font-mono text-slate-400 flex items-center gap-2">
              <span className="flex items-center gap-1">
                <CircleDot
                  className={`w-2 h-2 ${
                    isConnected
                      ? "text-emerald-400 fill-emerald-400"
                      : "text-rose-500 fill-rose-500"
                  }`}
                />
                {isConnected ? "CORE ONLINE" : "OFFLINE"}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-400">
                {status?.resources?.device || "CPU AVX2"}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs (Desktop) */}
        <nav
          role="navigation"
          aria-label="Primary Navigation"
          className="hidden xl:flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-white/10"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-sans transition-all duration-150 ${
                    isActive
                      ? "bg-slate-800 text-white font-medium border border-white/15 shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-white/5 border border-transparent"
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Medium screens navigation */}
        <nav className="hidden md:flex xl:hidden items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-white/10">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                title={item.label}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-sans transition-all duration-150 ${
                    isActive
                      ? "bg-slate-800 text-white font-medium border border-white/15 shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-white/5 border border-transparent"
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Right Action Controls */}
        <div className="flex items-center gap-2.5">
          {/* Active Sentinel Badge */}
          <NavLink to="/monitor">
            <Badge
              variant={isMonitoring ? "safe" : "neutral"}
              size="md"
              dot={isMonitoring}
              pulsing={isMonitoring}
              className="hidden sm:inline-flex cursor-pointer hover:border-white/20 transition-colors"
            >
              {isMonitoring ? "Sentinel Active" : "Shield Idle"}
            </Badge>
          </NavLink>

          {/* Low Resource Mode Toggle */}
          <Tooltip
            content={
              isLowResource
                ? "Low Resource Mode: Active (sampling throttled for power efficiency)"
                : "Low Resource Mode: Disabled (full 1.0 FPS & standard sampling)"
            }
          >
            <button
              onClick={toggleLowResource}
              className={`p-1.5 rounded-xl border transition-colors ${
                isLowResource
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : "bg-slate-900/80 text-slate-400 hover:text-white border-white/10 hover:border-white/20"
              }`}
              aria-label="Toggle low resource mode"
            >
              <Gauge className="w-4 h-4" />
            </button>
          </Tooltip>

          {/* Sound Mute Toggle */}
          <Tooltip
            content={
              isMuted
                ? "Audio alert chime: Muted"
                : "Audio alert chime: Enabled"
            }
          >
            <button
              onClick={toggleMute}
              className={`p-1.5 rounded-xl border transition-colors ${
                isMuted
                  ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                  : "bg-slate-900/80 text-slate-400 hover:text-white border-white/10 hover:border-white/20"
              }`}
              aria-label="Toggle sound alerts"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          </Tooltip>

          {/* Mobile hamburger button */}
          <button
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="md:hidden p-1.5 rounded-xl text-slate-400 hover:text-white border border-white/10 hover:bg-white/5"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? (
              <X className="w-4 h-4" />
            ) : (
              <Menu className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden pt-3 pb-2 border-t border-white/10 mt-2.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-sans transition-colors ${
                    isActive
                      ? "bg-slate-800 text-white font-medium border border-white/15"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      )}
    </header>
  );
};
