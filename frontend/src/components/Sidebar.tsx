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

      {/* CIRCULAR DOCK SIDEBAR — DEEP CYBERNETIC THEME */}
      <aside
        className={`fixed top-0 left-0 bottom-0 w-20 bg-[#120204]/90 backdrop-blur-2xl border-r border-[#3a060c]/70 flex flex-col items-center justify-between py-5 z-40 select-none shadow-2xl transition-transform duration-200 ease-in-out md:translate-x-0 ${
          isMobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        {/* Top: Eye Brand Circle */}
        <div className="relative group">
          <motion.button
            onClick={() => handleNavClick("/")}
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
            className="w-12 h-12 rounded-full bg-gradient-to-br from-[#4a070d] to-[#120204] flex items-center justify-center shadow-lg shadow-[#C52B3A]/20 border border-[#C52B3A]/40 text-white focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none cursor-pointer"
            aria-label="Genjutsu Home"
          >
            <GenjutsuEyeLogo size={34} isRotating={true} rotationSpeed="normal" />
          </motion.button>

          {/* Floating Tooltip Label */}
          <div className="pointer-events-none absolute left-16 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-150 translate-x-2 group-hover:translate-x-0 z-50 whitespace-nowrap">
            <div className="bg-[#1c0407] text-white text-xs font-bold px-3 py-1.5 rounded-xl border border-[#4a070d] shadow-2xl flex items-center gap-1.5">
              <span>GENJUTSU</span>
              <span className="text-[#FF4D5E] font-mono text-[10px]">CYBERNETIC</span>
            </div>
          </div>
        </div>

        {/* Center: Navigation Circles */}
        <nav className="flex flex-col items-center gap-2 my-auto overflow-y-auto gj-scroll-thin px-2 py-1" aria-label="Feature Circles Navigation">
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
                {/* Enlarging Circle on Hover */}
                <motion.button
                  onClick={() => handleNavClick(item.to)}
                  whileHover={{ scale: 1.2 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 450, damping: 22 }}
                  className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none cursor-pointer ${
                    isActive
                      ? "bg-gradient-to-br from-[#C52B3A] to-[#7F131E] text-white shadow-lg shadow-[#C52B3A]/40 border-2 border-[#FF4D5E]"
                      : "bg-[#1c0407]/80 text-[#AEB8C3] hover:text-white hover:bg-[#2e070c] border border-[#3a060c] hover:border-[#FF4D5E]/60 shadow-xs"
                  }`}
                  aria-label={item.label}
                >
                  <Icon className="w-4 h-4" />

                  {/* Active Pip */}
                  {isActive && (
                    <span className="absolute -right-0.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white shadow-xs" />
                  )}
                </motion.button>

                {/* Enlarged Floating Feature Name Tooltip Card */}
                <AnimatePresence>
                  {isHovered && (
                    <motion.div
                      initial={{ opacity: 0, x: 8, scale: 0.95 }}
                      animate={{ opacity: 1, x: 14, scale: 1 }}
                      exit={{ opacity: 0, x: 8, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute left-12 top-1/2 -translate-y-1/2 pointer-events-none z-50 whitespace-nowrap"
                    >
                      <div className="bg-[#1c0407]/95 backdrop-blur-xl border border-[#4a070d] rounded-2xl px-3.5 py-2 shadow-2xl flex flex-col min-w-[170px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">
                            {item.label}
                          </span>
                          {isActive && (
                            <span className="text-[9px] font-mono font-bold text-[#FF4D5E] bg-[#C52B3A]/20 px-1.5 py-0.2 rounded-md">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#AEB8C3] font-sans">
                          {item.sub}
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        {/* Bottom: Utility Circles */}
        <div className="flex flex-col items-center gap-2.5 pt-3 border-t border-[#3a060c]/60">
          {/* Audio Chime Circle */}
          <div
            className="relative"
            onMouseEnter={() => setHoveredUtil("mute")}
            onMouseLeave={() => setHoveredUtil(null)}
          >
            <motion.button
              onClick={toggleMute}
              whileHover={{ scale: 1.18 }}
              whileTap={{ scale: 0.92 }}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors border cursor-pointer ${
                isMuted
                  ? "bg-[#C52B3A]/20 text-[#FF4D5E] border-[#C52B3A]/40"
                  : "bg-[#1c0407] text-[#AEB8C3] hover:text-white border-[#3a060c] hover:border-[#4a070d] shadow-xs"
              }`}
              aria-label="Toggle Alert Chimes"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </motion.button>

            {hoveredUtil === "mute" && (
              <div className="absolute left-12 top-1/2 -translate-y-1/2 pointer-events-none z-50 whitespace-nowrap bg-[#1c0407] border border-[#4a070d] px-3 py-1 rounded-xl shadow-xl text-[11px] font-medium text-white">
                {isMuted ? "Audio: Muted" : "Audio: Chimes Active"}
              </div>
            )}
          </div>

          {/* Performance Mode Circle */}
          <div
            className="relative"
            onMouseEnter={() => setHoveredUtil("perf")}
            onMouseLeave={() => setHoveredUtil(null)}
          >
            <motion.button
              onClick={toggleLowResource}
              whileHover={{ scale: 1.18 }}
              whileTap={{ scale: 0.92 }}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors border cursor-pointer ${
                isLowResource
                  ? "bg-[#F59E0B]/20 text-[#F59E0B] border-[#F59E0B]/40"
                  : "bg-[#1c0407] text-[#AEB8C3] hover:text-white border-[#3a060c] hover:border-[#4a070d] shadow-xs"
              }`}
              aria-label="Toggle Performance Mode"
            >
              <Gauge className="w-3.5 h-3.5" />
            </motion.button>

            {hoveredUtil === "perf" && (
              <div className="absolute left-12 top-1/2 -translate-y-1/2 pointer-events-none z-50 whitespace-nowrap bg-[#1c0407] border border-[#4a070d] px-3 py-1 rounded-xl shadow-xl text-[11px] font-medium text-white">
                {isLowResource ? "Eco Mode: Active" : "Full Performance"}
              </div>
            )}
          </div>

          {/* Refresh Circle */}
          <div
            className="relative"
            onMouseEnter={() => setHoveredUtil("refresh")}
            onMouseLeave={() => setHoveredUtil(null)}
          >
            <motion.button
              onClick={onRefresh}
              whileHover={{ scale: 1.18 }}
              whileTap={{ scale: 0.92 }}
              className="w-9 h-9 rounded-full flex items-center justify-center bg-[#1c0407] text-[#AEB8C3] hover:text-white border border-[#3a060c] hover:border-[#4a070d] shadow-xs cursor-pointer"
              aria-label="Refresh Status"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </motion.button>

            {hoveredUtil === "refresh" && (
              <div className="absolute left-12 top-1/2 -translate-y-1/2 pointer-events-none z-50 whitespace-nowrap bg-[#1c0407] border border-[#4a070d] px-3 py-1 rounded-xl shadow-xl text-[11px] font-medium text-white">
                Refresh Parameters
              </div>
            )}
          </div>

          {/* Defense Status Ring */}
          <div
            className="w-4 h-4 rounded-full flex items-center justify-center mt-1"
            title={isMonitoring ? "Defense Active" : "Defense Standby"}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isMonitoring ? "bg-[#10B981] animate-pulse" : "bg-[#64748B]"
              }`}
            />
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
