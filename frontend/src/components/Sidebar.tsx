import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  Sparkles,
  LayoutDashboard,
  Eye,
  AudioWaveform,
  Keyboard,
  MessageSquareWarning,
  Laptop,
  ShieldCheck,
  Lock,
  SlidersHorizontal,
  Settings as SettingsIcon,
  Volume2,
  VolumeX,
  Gauge,
  RefreshCw,
  Menu,
  X,
} from "lucide-react";
import { SystemStatus, updateSettings } from "../services/api";
import { GenjutsuEyeLogo } from "./GenjutsuEyeLogo";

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
  { to: "/", label: "Cybernetic Portal", sub: "Augmented Self Hero", icon: Sparkles },
  { to: "/dashboard", label: "Observatory", sub: "8-Module Trust Overview", icon: LayoutDashboard },
  { to: "/vision", label: "Genjutsu Vision", sub: "Screen & Video Integrity", icon: Eye },
  { to: "/echo", label: "Genjutsu Echo", sub: "Voice, Mic & Deepfake", icon: AudioWaveform },
  { to: "/cadence", label: "Genjutsu Cadence", sub: "Keystroke & Mouse Habit", icon: Keyboard },
  { to: "/sense", label: "Genjutsu Sense", sub: "Scam & Coercion Intel", icon: MessageSquareWarning },
  { to: "/sentinel", label: "Genjutsu Sentinel", sub: "Windows Logons & Host", icon: Laptop },
  { to: "/shield", label: "Genjutsu Shield", sub: "4-Domain Correlated Risk", icon: ShieldCheck },
  { to: "/vault", label: "Local Vault", sub: "DPAPI Storage & Reports", icon: Lock },
  { to: "/scope", label: "Monitoring Scope", sub: "Protected / Analysis / Ignored", icon: SlidersHorizontal },
  { to: "/settings", label: "Governance", sub: "Models, Theme & Privacy", icon: SettingsIcon },
];

export const Sidebar: React.FC<SidebarProps> = ({
  status,
  isConnected,
  onRefresh,
  onNavigateWithEye,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [hoveredUtil, setHoveredUtil] = useState<string | null>(null);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const showLabels = isExpanded || isMobileOpen;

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
        className="md:hidden fixed top-3 left-3 z-50 p-2.5 rounded-full bg-[#1c0407]/95 backdrop-blur-md border border-[#4a070d] shadow-lg text-white hover:bg-[#2e070c] transition-all flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none"
        aria-label="Toggle navigation menu"
      >
        {isMobileOpen ? <X className="w-4 h-4 text-[#FF4D5E]" /> : <Menu className="w-4 h-4 text-white" />}
      </button>

      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-40 transition-opacity"
        />
      )}

      {/* CIRCULAR DOCK SIDEBAR — EXPANDS ON HOVER TO REVEAL FEATURE NAMES */}
      <motion.aside
        onMouseEnter={() => setIsExpanded(true)}
        onMouseLeave={() => {
          setIsExpanded(false);
          setHoveredIndex(null);
          setHoveredUtil(null);
        }}
        initial={false}
        animate={{ width: showLabels ? 256 : 80 }}
        transition={{ type: "spring", stiffness: 360, damping: 32 }}
        className={`fixed top-0 left-0 bottom-0 bg-[#120204]/95 backdrop-blur-2xl border-r border-[#3a060c]/80 flex flex-col justify-between py-5 z-40 select-none shadow-2xl md:translate-x-0 overflow-hidden ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Top: Eye Brand Circle + Title when expanded */}
        <div className={`relative group flex items-center ${showLabels ? "px-4 gap-3" : "justify-center"}`}>
          <motion.button
            onClick={() => handleNavClick("/")}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
            className="w-12 h-12 shrink-0 rounded-full bg-gradient-to-br from-[#4a070d] to-[#120204] flex items-center justify-center shadow-lg shadow-[#C52B3A]/20 border border-[#C52B3A]/40 text-white focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none cursor-pointer"
            aria-label="Genjutsu Home"
          >
            <GenjutsuEyeLogo size={34} isRotating={true} rotationSpeed="normal" />
          </motion.button>

          {showLabels && (
            <div className="min-w-0 flex flex-col">
              <span className="text-sm font-extrabold tracking-wider text-white truncate">GENJUTSU</span>
              <span className="text-[10px] font-mono text-[#FF4D5E] tracking-widest truncate">HUMAN TRUST FIREWALL</span>
            </div>
          )}
        </div>

        {/* Center: Navigation Items */}
        <nav
          className={`flex flex-col gap-1.5 my-auto overflow-y-auto gj-scroll-thin py-2 ${
            showLabels ? "px-3 items-stretch" : "px-2 items-center"
          }`}
          aria-label="Feature Circles Navigation"
        >
          {NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const isActive =
              item.to === "/"
                ? location.pathname === "/"
                : location.pathname.startsWith(item.to);
            const isHovered = hoveredIndex === idx;

            return (
              <div
                key={item.to}
                className="relative flex items-center"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <motion.button
                  onClick={() => handleNavClick(item.to)}
                  whileHover={{ scale: showLabels ? 1.02 : 1.15 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 450, damping: 24 }}
                  className={`relative flex items-center transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none cursor-pointer ${
                    showLabels
                      ? "w-full gap-3 px-2.5 py-2 rounded-2xl text-left"
                      : "w-11 h-11 rounded-full justify-center"
                  } ${
                    isActive
                      ? "bg-gradient-to-r from-[#C52B3A] to-[#7F131E] text-white shadow-lg shadow-[#C52B3A]/35 border border-[#FF4D5E]"
                      : isHovered
                      ? "bg-[#2e070c] text-white border border-[#FF4D5E]/60"
                      : "bg-[#1c0407]/80 text-[#AEB8C3] hover:text-white border border-[#3a060c]"
                  }`}
                  aria-label={item.label}
                >
                  <div className={`${showLabels ? "w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-black/25" : "flex items-center justify-center"}`}>
                    <Icon className="w-4 h-4 shrink-0" />
                  </div>

                  {showLabels && (
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold tracking-tight truncate">{item.label}</div>
                      <div className={`text-[10px] truncate ${isActive ? "text-white/80" : "text-[#94A3B8]"}`}>
                        {item.sub}
                      </div>
                    </div>
                  )}

                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                  )}
                </motion.button>
              </div>
            );
          })}
        </nav>

        {/* Bottom: Utility Controls */}
        <div
          className={`flex flex-col gap-2 pt-3 border-t border-[#3a060c]/60 ${
            showLabels ? "px-3 items-stretch" : "items-center"
          }`}
        >
          <button
            type="button"
            onClick={toggleMute}
            className={`flex items-center gap-2.5 transition-colors border cursor-pointer ${
              showLabels ? "px-3 py-2 rounded-xl text-xs font-medium" : "w-9 h-9 rounded-full justify-center"
            } ${
              isMuted
                ? "bg-[#C52B3A]/20 text-[#FF4D5E] border-[#C52B3A]/40"
                : "bg-[#1c0407] text-[#AEB8C3] hover:text-white border-[#3a060c] hover:border-[#4a070d]"
            }`}
            aria-label="Toggle Alert Chimes"
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5 shrink-0" /> : <Volume2 className="w-3.5 h-3.5 shrink-0" />}
            {showLabels && <span className="truncate">{isMuted ? "Alerts: Muted" : "Alerts: Active"}</span>}
          </button>

          <button
            type="button"
            onClick={toggleLowResource}
            className={`flex items-center gap-2.5 transition-colors border cursor-pointer ${
              showLabels ? "px-3 py-2 rounded-xl text-xs font-medium" : "w-9 h-9 rounded-full justify-center"
            } ${
              isLowResource
                ? "bg-[#F59E0B]/20 text-[#F59E0B] border-[#F59E0B]/40"
                : "bg-[#1c0407] text-[#AEB8C3] hover:text-white border-[#3a060c] hover:border-[#4a070d]"
            }`}
            aria-label="Toggle Performance Mode"
          >
            <Gauge className="w-3.5 h-3.5 shrink-0" />
            {showLabels && <span className="truncate">{isLowResource ? "Eco Mode: ON" : "Full Performance"}</span>}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            className={`flex items-center gap-2.5 bg-[#1c0407] text-[#AEB8C3] hover:text-white border border-[#3a060c] hover:border-[#4a070d] cursor-pointer ${
              showLabels ? "px-3 py-2 rounded-xl text-xs font-medium" : "w-9 h-9 rounded-full justify-center"
            }`}
            aria-label="Refresh Status"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            {showLabels && <span className="truncate">Refresh Telemetry</span>}
          </button>

          <div
            className={`flex items-center gap-2 mt-1 ${showLabels ? "px-2" : "justify-center"}`}
            title={isMonitoring ? "Defense Active" : "Defense Standby"}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isMonitoring ? "bg-[#10B981] animate-pulse" : "bg-[#64748B]"
              }`}
            />
            {showLabels && (
              <span className="text-[10px] font-mono text-[#94A3B8] truncate">
                {isMonitoring ? "CAPTURE ACTIVE" : "STANDBY (SAFE)"}
              </span>
            )}
          </div>
        </div>
      </motion.aside>
    </>
  );
};

export default Sidebar;
