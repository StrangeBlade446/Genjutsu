import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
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
  CircleDot,
  Menu,
  X,
} from "lucide-react";
import { SystemStatus, updateSettings } from "../services/api";
import { Badge } from "./ui/Badge";
import { Tooltip } from "./ui/Tooltip";
import { GenjutsuEyeLogo } from "./GenjutsuEyeLogo";

interface NavbarProps {
  status: SystemStatus | null;
  isConnected: boolean;
  onRefresh: () => void;
  onNavigateWithEye?: (path: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  status,
  isConnected,
  onRefresh,
  onNavigateWithEye,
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
    { to: "/", label: "3D Morph", icon: Sparkles },
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/monitor", label: "Live Sentinel", icon: Radio },
    { to: "/analyze", label: "Forensic Lab", icon: FileSearch },
    { to: "/fraud-intel", label: "Scam Matrix", icon: Zap },
    { to: "/history", label: "Incident History", icon: History },
    { to: "/settings", label: "Settings", icon: SettingsIcon },
  ];

  const handleBrandClick = () => {
    if (onNavigateWithEye) {
      onNavigateWithEye("/");
    } else {
      navigate("/");
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/90 backdrop-blur-md border-b border-[#E4E7EC] px-4 lg:px-6 py-2.5 select-none shadow-sm font-sans">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Brand identity with Genjutsu Robotic Eye */}
        <div
          onClick={handleBrandClick}
          className="flex items-center gap-3 cursor-pointer pl-10 md:pl-12"
        >
          <div className="relative">
            <GenjutsuEyeLogo size={32} isRotating={isMonitoring} rotationSpeed="slow" />
            {isMonitoring && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-[#10B981] rounded-full ring-2 ring-white" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black tracking-tight text-[#17191D]">
                GENJUTSU
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-[#F2F4F7] text-[#17191D] font-bold border border-[#E4E7EC]">
                SHIELD
              </span>
            </div>
            <div className="text-[10px] font-mono text-[#667085] flex items-center gap-2">
              <span className="flex items-center gap-1">
                <CircleDot
                  className={`w-2 h-2 ${
                    isConnected
                      ? "text-[#10B981] fill-[#10B981]"
                      : "text-[#C52B3A] fill-[#C52B3A]"
                  }`}
                />
                {isConnected ? "CORE ONLINE" : "OFFLINE"}
              </span>
              <span className="text-[#AEB8C3]">•</span>
              <span>{status?.resources?.device || "CPU AVX2"}</span>
            </div>
          </div>
        </div>

        {/* Desktop Navigation Tabs */}
        <nav
          role="navigation"
          aria-label="Primary Navigation"
          className="hidden xl:flex items-center gap-1 bg-[#F8F9FA] p-1 rounded-2xl border border-[#E4E7EC]"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                    isActive
                      ? "bg-[#17191D] text-white shadow-sm"
                      : "text-[#667085] hover:text-[#17191D] hover:bg-white"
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
        <nav className="hidden md:flex xl:hidden items-center gap-1 bg-[#F8F9FA] p-1 rounded-2xl border border-[#E4E7EC]">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                title={item.label}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                    isActive
                      ? "bg-[#17191D] text-white shadow-sm"
                      : "text-[#667085] hover:text-[#17191D] hover:bg-white"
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
              className="hidden sm:inline-flex cursor-pointer hover:border-[#17191D]/30 transition-colors"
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
              className={`p-2 rounded-xl border transition-all ${
                isLowResource
                  ? "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30"
                  : "bg-white text-[#667085] hover:text-[#17191D] border-[#E4E7EC] hover:border-[#AEB8C3] shadow-sm"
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
              className={`p-2 rounded-xl border transition-all ${
                isMuted
                  ? "bg-[#C52B3A]/10 text-[#C52B3A] border-[#C52B3A]/30"
                  : "bg-white text-[#667085] hover:text-[#17191D] border-[#E4E7EC] hover:border-[#AEB8C3] shadow-sm"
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
            className="md:hidden p-2 rounded-xl text-[#667085] hover:text-[#17191D] border border-[#E4E7EC] hover:bg-[#F2F4F7]"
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
        <div className="md:hidden pt-3 pb-2 border-t border-[#E4E7EC] mt-2.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    isActive
                      ? "bg-[#17191D] text-white"
                      : "text-[#667085] hover:text-[#17191D] hover:bg-[#F8F9FA]"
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

export default Navbar;
