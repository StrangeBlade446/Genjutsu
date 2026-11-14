import React, { useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import {
  Sparkles,
  LayoutDashboard,
  Radio,
  FileSearch,
  Zap,
  History,
  Settings as SettingsIcon,
  Volume2,
  VolumeX,
  Gauge,
  RefreshCw,
  Shield,
  CircleDot,
  Menu,
  X,
} from "lucide-react";
import { SystemStatus, updateSettings } from "../services/api";
import { GenjutsuEyeLogo } from "./GenjutsuEyeLogo";
import { Tooltip } from "./ui/Tooltip";

interface SidebarProps {
  status: SystemStatus | null;
  isConnected: boolean;
  onRefresh: () => void;
  onNavigateWithEye?: (path: string) => void;
}

interface NavItem {
  to: string;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "3D Transformation", sub: "Robot-to-Human Portal", icon: Sparkles },
  { to: "/dashboard", label: "Security Command", sub: "Operational Posture", icon: LayoutDashboard },
  { to: "/monitor", label: "Live Sentinel HUD", sub: "ViT & Vocoder Reticle", icon: Radio },
  { to: "/analyze", label: "Forensic Media Lab", sub: "Offline File Analysis", icon: FileSearch },
  { to: "/fraud-intel", label: "Scam Coercion Matrix", sub: "NLP Extortion Taxonomy", icon: Zap },
  { to: "/history", label: "Incident History", sub: "Immutable Audit Log", icon: History },
  { to: "/settings", label: "Settings & Privacy", sub: "Device Governance", icon: SettingsIcon },
];

export const Sidebar: React.FC<SidebarProps> = ({
  status,
  isConnected,
  onRefresh,
  onNavigateWithEye,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [isMobileOpen, setIsMobileOpen] = useState(false);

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

  const handleNavClick = (to: string) => {
    setIsMobileOpen(false);
    if (onNavigateWithEye) {
      onNavigateWithEye(to);
    } else {
      navigate(to);
    }
  };

  return (
    <>
      {/* Mobile Menu Trigger Button */}
      <button
        onClick={() => setIsMobileOpen(!isMobileOpen)}
        className="md:hidden fixed top-3 left-3 z-40 p-2 rounded-2xl bg-white/95 backdrop-blur-md border border-[#E4E7EC] shadow-sm text-[#17191D] hover:bg-[#F8F9FA] transition-all flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none"
        aria-label="Toggle navigation menu"
      >
        {isMobileOpen ? <X className="w-4 h-4 text-[#C52B3A]" /> : <Menu className="w-4 h-4" />}
        <GenjutsuEyeLogo size={18} isRotating={false} />
      </button>

      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          className="md:hidden fixed inset-0 bg-black/25 backdrop-blur-xs z-40 transition-opacity"
        />
      )}

      {/* Primary Permanent Left Sidebar */}
      <aside
        className={`w-64 h-screen fixed top-0 left-0 bg-white border-r border-[#E4E7EC] flex flex-col justify-between p-5 select-none z-50 font-sans shadow-sm transition-transform duration-200 ease-in-out md:translate-x-0 ${
          isMobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
      {/* 1. TOP BRAND HEADER */}
      <div className="space-y-6">
        <div
          onClick={() => handleNavClick("/")}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <GenjutsuEyeLogo size={42} isRotating={true} rotationSpeed="normal" />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-black tracking-tight text-[#17191D]">
                GENJUTSU
              </span>
              <span className="text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-[#17191D] text-white font-bold">
                V3
              </span>
            </div>
            <div className="text-[10px] font-mono text-[#667085] tracking-wider uppercase font-semibold">
              BEYOND THE INTERFACE
            </div>
          </div>
        </div>

        {/* 2. NAVIGATION LINKS */}
        <nav className="space-y-1.5 pt-2" aria-label="Sidebar Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.to === "/"
                ? location.pathname === "/"
                : location.pathname.startsWith(item.to);

            return (
              <button
                key={item.to}
                onClick={() => handleNavClick(item.to)}
                className={`w-full text-left flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition-all duration-150 focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none ${
                  isActive
                    ? "bg-[#17191D] text-white shadow-sm font-semibold"
                    : "text-[#667085] hover:text-[#17191D] hover:bg-[#F8F9FA]"
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isActive
                      ? "bg-white/15 text-white"
                      : "bg-[#F2F4F7] text-[#667085]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-xs tracking-tight truncate font-semibold">
                    {item.label}
                  </div>
                  <div
                    className={`text-[10px] truncate ${
                      isActive ? "text-slate-300" : "text-[#AEB8C3]"
                    }`}
                  >
                    {item.sub}
                  </div>
                </div>

                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C52B3A] shrink-0" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* 3. BOTTOM CONTROLS & STATUS (NO DAEMON NOTIFICATIONS) */}
      <div className="space-y-3 pt-4 border-t border-[#F2F4F7]">
        {/* Quick Toggles */}
        <div className="flex items-center justify-between gap-2 px-1">
          <Tooltip
            content={
              isMuted ? "Audio alert chimes: Muted" : "Audio alert chimes: Enabled"
            }
          >
            <button
              onClick={toggleMute}
              className={`flex-1 p-2 rounded-xl border flex items-center justify-center transition-all ${
                isMuted
                  ? "bg-[#C52B3A]/10 text-[#C52B3A] border-[#C52B3A]/30"
                  : "bg-white text-[#667085] hover:text-[#17191D] border-[#E4E7EC] hover:border-[#AEB8C3] shadow-sm"
              }`}
              aria-label="Toggle audio alerts"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </Tooltip>

          <Tooltip
            content={
              isLowResource
                ? "Low Resource Mode: Active (Throttled for efficiency)"
                : "Low Resource Mode: Full Performance"
            }
          >
            <button
              onClick={toggleLowResource}
              className={`flex-1 p-2 rounded-xl border flex items-center justify-center transition-all ${
                isLowResource
                  ? "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30"
                  : "bg-white text-[#667085] hover:text-[#17191D] border-[#E4E7EC] hover:border-[#AEB8C3] shadow-sm"
              }`}
              aria-label="Toggle low resource mode"
            >
              <Gauge className="w-4 h-4" />
            </button>
          </Tooltip>

          <Tooltip content="Refresh system parameters">
            <button
              onClick={onRefresh}
              className="flex-1 p-2 rounded-xl border bg-white text-[#667085] hover:text-[#17191D] border-[#E4E7EC] hover:border-[#AEB8C3] shadow-sm flex items-center justify-center transition-all"
              aria-label="Refresh parameters"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </Tooltip>
        </div>

        {/* Sentinel Activity Strip */}
        <div className="p-3 rounded-2xl bg-[#F8F9FA] border border-[#E4E7EC] flex items-center justify-between text-[11px] font-mono">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                isMonitoring ? "bg-[#10B981] animate-pulse" : "bg-[#AEB8C3]"
              }`}
            />
            <span className="text-[#17191D] font-bold">
              {isMonitoring ? "DEFENSE ACTIVE" : "DEFENSE STANDBY"}
            </span>
          </div>
          <span className="text-[#AEB8C3] text-[10px]">
            {status?.resources?.device || "CPU AVX2"}
          </span>
        </div>
      </div>
    </aside>
    </>
  );
};

export default Sidebar;
