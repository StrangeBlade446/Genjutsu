import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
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
  { to: "/", label: "3D Metamorphosis", sub: "Robot-to-Human Portal", icon: Sparkles },
  { to: "/dashboard", label: "Security Command", sub: "Threat & Shield Telemetry", icon: LayoutDashboard },
  { to: "/monitor", label: "Live Sentinel HUD", sub: "Realtime Deepfake Detector", icon: Radio },
  { to: "/analyze", label: "Forensic Media Lab", sub: "Audio & Video Forensics", icon: FileSearch },
  { to: "/fraud-intel", label: "Scam Coercion Matrix", sub: "NLP Extortion Taxonomy", icon: Zap },
  { to: "/history", label: "Incident History", sub: "Audit Log & Incidents", icon: History },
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
        className="md:hidden fixed top-3 left-3 z-50 p-2.5 rounded-full bg-white/95 backdrop-blur-md border border-[#E4E7EC] shadow-sm text-[#17191D] hover:bg-[#F8F9FA] transition-all flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none"
        aria-label="Toggle navigation menu"
      >
        {isMobileOpen ? <X className="w-4 h-4 text-[#C52B3A]" /> : <Menu className="w-4 h-4" />}
      </button>

      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          className="md:hidden fixed inset-0 bg-black/25 backdrop-blur-xs z-40 transition-opacity"
        />
      )}

      {/* CIRCULAR DOCK SIDEBAR */}
      <aside
        className={`fixed top-0 left-0 bottom-0 w-20 bg-white/90 backdrop-blur-xl border-r border-[#E4E7EC] flex flex-col items-center justify-between py-5 z-40 select-none shadow-sm transition-transform duration-200 ease-in-out md:translate-x-0 ${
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
            className="w-12 h-12 rounded-full bg-[#17191D] flex items-center justify-center shadow-md border border-[#17191D] text-white focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none cursor-pointer"
            aria-label="Genjutsu Home"
          >
            <GenjutsuEyeLogo size={28} isRotating={true} rotationSpeed="normal" />
          </motion.button>

          {/* Floating Tooltip Label */}
          <div className="pointer-events-none absolute left-16 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-150 translate-x-2 group-hover:translate-x-0 z-50 whitespace-nowrap">
            <div className="bg-[#17191D] text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-xl flex items-center gap-1.5">
              <span>GENJUTSU</span>
              <span className="text-[#C52B3A] font-mono text-[10px]">V3</span>
            </div>
          </div>
        </div>

        {/* Center: Navigation Circles */}
        <nav className="flex flex-col items-center gap-3.5 my-auto" aria-label="Feature Circles Navigation">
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
                      ? "bg-[#17191D] text-white shadow-md border-2 border-[#17191D]"
                      : "bg-[#F8F9FA] text-[#667085] hover:text-[#17191D] hover:bg-white border border-[#E4E7EC] hover:border-[#17191D] shadow-xs"
                  }`}
                  aria-label={item.label}
                >
                  <Icon className="w-4 h-4" />

                  {/* Active Crimson Pip */}
                  {isActive && (
                    <span className="absolute -right-0.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#C52B3A]" />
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
                      <div className="bg-white/95 backdrop-blur-md border border-[#E4E7EC] rounded-2xl px-3.5 py-2 shadow-genjutsu flex flex-col min-w-[170px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#17191D]">
                            {item.label}
                          </span>
                          {isActive && (
                            <span className="text-[9px] font-mono font-bold text-[#C52B3A] bg-[#C52B3A]/10 px-1.5 py-0.2 rounded-md">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#667085] font-sans">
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
        <div className="flex flex-col items-center gap-2.5 pt-3 border-t border-[#F2F4F7]">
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
                  ? "bg-[#C52B3A]/10 text-[#C52B3A] border-[#C52B3A]/30"
                  : "bg-white text-[#667085] hover:text-[#17191D] border-[#E4E7EC] hover:border-[#AEB8C3] shadow-xs"
              }`}
              aria-label="Toggle Alert Chimes"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </motion.button>

            {hoveredUtil === "mute" && (
              <div className="absolute left-12 top-1/2 -translate-y-1/2 pointer-events-none z-50 whitespace-nowrap bg-white border border-[#E4E7EC] px-3 py-1 rounded-xl shadow-md text-[11px] font-medium text-[#17191D]">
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
                  ? "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30"
                  : "bg-white text-[#667085] hover:text-[#17191D] border-[#E4E7EC] hover:border-[#AEB8C3] shadow-xs"
              }`}
              aria-label="Toggle Performance Mode"
            >
              <Gauge className="w-3.5 h-3.5" />
            </motion.button>

            {hoveredUtil === "perf" && (
              <div className="absolute left-12 top-1/2 -translate-y-1/2 pointer-events-none z-50 whitespace-nowrap bg-white border border-[#E4E7EC] px-3 py-1 rounded-xl shadow-md text-[11px] font-medium text-[#17191D]">
                {isLowResource ? "Eco Mode: Active" : "Full Performance Mode"}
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
              className="w-9 h-9 rounded-full flex items-center justify-center bg-white text-[#667085] hover:text-[#17191D] border border-[#E4E7EC] hover:border-[#AEB8C3] shadow-xs cursor-pointer"
              aria-label="Refresh Status"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </motion.button>

            {hoveredUtil === "refresh" && (
              <div className="absolute left-12 top-1/2 -translate-y-1/2 pointer-events-none z-50 whitespace-nowrap bg-white border border-[#E4E7EC] px-3 py-1 rounded-xl shadow-md text-[11px] font-medium text-[#17191D]">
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
                isMonitoring ? "bg-[#10B981] animate-pulse" : "bg-[#AEB8C3]"
              }`}
            />
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
