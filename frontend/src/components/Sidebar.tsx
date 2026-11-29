import React, { memo, useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import {
  LayoutDashboard,
  Eye,
  AudioWaveform,
  Keyboard,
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
  PanelLeftClose,
  PanelLeftOpen,
  OctagonAlert,
  Link2,
} from "lucide-react";
import { SystemStatus, updateSettings } from "../services/api";
import { GenjutsuEyeLogo } from "./GenjutsuEyeLogo";

export interface SidebarProps {
  status: SystemStatus | null;
  isConnected: boolean;
  onRefresh: () => void;
  onNavigateWithEye?: (path: string) => void;
  isPinned?: boolean;
  onTogglePin?: () => void;
  onEmergencyStop?: () => void;
}

interface NavItem {
  to: string;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const CORE_MODULE_ITEMS: NavItem[] = [
  { to: "/dashboard", label: "Observatory", sub: "Trust Overview", icon: LayoutDashboard },
  { to: "/vision", label: "Genjutsu Vision", sub: "Screen & Video Integrity", icon: Eye },
  { to: "/echo", label: "Genjutsu Echo", sub: "On-Screen & Call Audio", icon: AudioWaveform },
  { to: "/cadence", label: "Genjutsu Cadence", sub: "Keystroke & Mouse Habit", icon: Keyboard },
  { to: "/sentinel", label: "Genjutsu Sentinel", sub: "Windows Logons & Host", icon: Laptop },
  { to: "/mirage", label: "Genjutsu Mirage", sub: "Phishing Link Analyzer", icon: Link2 },
  { to: "/shield", label: "Genjutsu Shield", sub: "Correlated Incidents", icon: ShieldCheck },
];

export const GOVERNANCE_ITEMS: NavItem[] = [
  { to: "/vault", label: "Local Vault", sub: "DPAPI Storage & Reports", icon: Lock },
  { to: "/scope", label: "Monitoring Scope", sub: "Per-App Audio & Video", icon: SlidersHorizontal },
  { to: "/settings", label: "Governance", sub: "Models, Theme & Privacy", icon: SettingsIcon },
];

const SidebarInner: React.FC<SidebarProps> = ({
  status,
  onRefresh,
  onNavigateWithEye,
  isPinned = true,
  onTogglePin,
  onEmergencyStop,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  const [hoveredRoute, setHoveredRoute] = useState<string | null>(null);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const drawerCloseRef = useRef<HTMLButtonElement | null>(null);

  const isMonitoring = Boolean(status?.monitoring?.active);
  const isMuted = Boolean(status?.alerts_mute);
  const isLowResource = Boolean(status?.low_resource_mode);

  const showLabels = isPinned || isMobileOpen;

  // Escape key dismissal & focus return for narrow-viewport drawer
  useEffect(() => {
    if (!isMobileOpen) return;
    drawerCloseRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMobileOpen(false);
        mobileTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileOpen]);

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
    setHoveredRoute(null);
    if (onNavigateWithEye) {
      onNavigateWithEye(to);
    } else if (location.pathname !== to) {
      navigate(to);
    }
  };

  const renderNavButton = (item: NavItem) => {
    const Icon = item.icon;
    const isActive =
      item.to === "/"
        ? location.pathname === "/"
        : location.pathname.startsWith(item.to);
    const showTooltip = !showLabels && hoveredRoute === item.to;

    return (
      <div
        key={item.to}
        className="relative flex items-center"
        onMouseEnter={() => setHoveredRoute(item.to)}
        onMouseLeave={() => setHoveredRoute(null)}
      >
        <button
          type="button"
          onClick={() => handleNavClick(item.to)}
          onFocus={() => setHoveredRoute(item.to)}
          onBlur={() => setHoveredRoute(null)}
          aria-current={isActive ? "page" : undefined}
          aria-label={!showLabels ? `${item.label} — ${item.sub}` : undefined}
          className={`relative flex items-center transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#FF4D5E] focus:outline-none cursor-pointer ${
            showLabels
              ? "w-full gap-3 px-2.5 py-2 rounded-2xl text-left"
              : "w-11 h-11 rounded-full justify-center"
          } ${
            isActive
              ? "bg-gradient-to-r from-[#C52B3A] to-[#7F131E] text-white shadow-lg shadow-[#C52B3A]/30 border border-[#FF4D5E]"
              : "bg-[#1c0407]/85 text-[#AEB8C3] hover:text-white hover:bg-[#2e070c] border border-[#3a060c] hover:border-[#4a070d]"
          }`}
        >
          <div
            className={`${
              showLabels
                ? "w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-black/25"
                : "flex items-center justify-center"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
          </div>

          {showLabels && (
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold tracking-tight leading-snug break-words">
                {item.label}
              </div>
              <div
                className={`text-[11px] leading-tight truncate ${
                  isActive ? "text-white/85" : "text-[#94A3B8]"
                }`}
              >
                {item.sub}
              </div>
            </div>
          )}

          {isActive && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-white shrink-0"
              aria-hidden="true"
            />
          )}
        </button>

        {/* Accessible Tooltip in Collapsed State */}
        {showTooltip && (
          <div
            role="tooltip"
            className="pointer-events-none fixed left-[84px] z-50 whitespace-nowrap bg-[#1a0407] border border-[#4a070d] rounded-xl px-3 py-1.5 shadow-2xl"
          >
            <div className="text-xs font-bold text-white">{item.label}</div>
            <div className="text-[11px] text-[#AEB8C3]">{item.sub}</div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Narrow Viewport Hamburger Trigger */}
      <button
        ref={mobileTriggerRef}
        type="button"
        onClick={() => setIsMobileOpen(true)}
        aria-expanded={isMobileOpen}
        aria-controls="genjutsu-sidebar-nav"
        aria-label="Open navigation drawer"
        className="md:hidden fixed top-3 left-3 z-40 p-2.5 rounded-full bg-[#1c0407]/95 backdrop-blur-md border border-[#4a070d] shadow-lg text-white hover:bg-[#2e070c] transition-colors flex items-center justify-center cursor-pointer"
      >
        <Menu className="w-4 h-4" aria-hidden="true" />
      </button>

      {/* Dismissible Mobile/Tablet Backdrop */}
      {isMobileOpen && (
        <div
          onClick={() => {
            setIsMobileOpen(false);
            mobileTriggerRef.current?.focus();
          }}
          className="md:hidden fixed inset-0 bg-black/70 backdrop-blur-xs z-40"
          aria-hidden="true"
        />
      )}

      {/* Primary Sidebar / Mobile Drawer */}
      <motion.aside
        id="genjutsu-sidebar-nav"
        role={isMobileOpen ? "dialog" : undefined}
        aria-modal={isMobileOpen ? true : undefined}
        aria-label="Primary application navigation"
        initial={false}
        animate={{ width: showLabels ? 256 : 80 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : { type: "spring", stiffness: 360, damping: 32 }
        }
        className={`fixed top-0 left-0 bottom-0 bg-[#120204]/95 backdrop-blur-2xl border-r border-[#3a060c] flex flex-col justify-between py-4 z-50 md:z-40 select-none shadow-2xl md:translate-x-0 overflow-hidden ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Top Brand + Collapse/Pin Control */}
        <div
          className={`flex items-center justify-between gap-2 pb-3 border-b border-[#2d050a] ${
            showLabels ? "px-3.5" : "flex-col px-2"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => handleNavClick("/")}
              className="w-11 h-11 shrink-0 rounded-full bg-gradient-to-br from-[#4a070d] to-[#120204] flex items-center justify-center shadow-lg border border-[#C52B3A]/45 text-white cursor-pointer hover:border-[#FF4D5E] transition-colors"
              aria-label="Genjutsu Landing Portal"
            >
              <GenjutsuEyeLogo size={32} isRotating={!shouldReduceMotion} rotationSpeed="normal" />
            </button>

            {showLabels && (
              <div className="min-w-0 flex flex-col">
                <span className="text-sm font-black tracking-wider text-white truncate">
                  GENJUTSU
                </span>
                <span className="text-[11px] font-mono text-[#FF4D5E] tracking-widest truncate">
                  TRUST FIREWALL
                </span>
              </div>
            )}
          </div>

          {isMobileOpen ? (
            <button
              ref={drawerCloseRef}
              type="button"
              onClick={() => {
                setIsMobileOpen(false);
                mobileTriggerRef.current?.focus();
              }}
              aria-label="Close navigation drawer"
              className="md:hidden p-2 rounded-xl bg-[#1c0407] text-[#AEB8C3] hover:text-white border border-[#3a060c] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            onTogglePin && (
              <button
                type="button"
                onClick={onTogglePin}
                aria-expanded={isPinned}
                aria-label={isPinned ? "Collapse sidebar" : "Expand sidebar"}
                title={isPinned ? "Collapse sidebar" : "Expand sidebar"}
                className="hidden md:inline-flex p-1.5 rounded-lg bg-[#1c0407] text-[#AEB8C3] hover:text-white border border-[#3a060c] hover:border-[#4a070d] cursor-pointer transition-colors"
              >
                {isPinned ? (
                  <PanelLeftClose className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <PanelLeftOpen className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            )
          )}
        </div>

        {/* Center Grouped Navigation */}
        <nav
          className={`flex-1 flex flex-col gap-3 overflow-y-auto gj-scroll-thin py-3 ${
            showLabels ? "px-3 items-stretch" : "px-2 items-center"
          }`}
          aria-label="Security Modules Navigation"
        >
          <div className="space-y-1.5">
            {showLabels && (
              <div className="px-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#94A3B8]">
                Core Modules
              </div>
            )}
            {CORE_MODULE_ITEMS.map(renderNavButton)}
          </div>

          <div className="border-t border-[#2d050a] pt-2.5 space-y-1.5">
            {showLabels && (
              <div className="px-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#94A3B8]">
                Scope &amp; Vault
              </div>
            )}
            {GOVERNANCE_ITEMS.map(renderNavButton)}
          </div>
        </nav>

        {/* Footer Utilities & Quick Privacy/Stop Controls */}
        <div
          className={`flex flex-col gap-2 pt-3 border-t border-[#2d050a] ${
            showLabels ? "px-3 items-stretch" : "items-center"
          }`}
        >
          {isMonitoring && onEmergencyStop && (
            <button
              type="button"
              onClick={onEmergencyStop}
              aria-label="Emergency stop all live capture"
              className={`flex items-center gap-2 bg-[#C52B3A] hover:bg-[#7F131E] text-white border border-[#FF4D5E]/60 cursor-pointer transition-colors ${
                showLabels
                  ? "px-3 py-2 rounded-xl text-xs font-bold"
                  : "w-9 h-9 rounded-full justify-center"
              }`}
            >
              <OctagonAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {showLabels && <span className="truncate">Emergency Stop</span>}
            </button>
          )}

          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={isMuted}
            aria-label={isMuted ? "Unmute alert chimes" : "Mute alert chimes"}
            className={`flex items-center gap-2.5 transition-colors border cursor-pointer ${
              showLabels ? "px-3 py-2 rounded-xl text-xs font-medium" : "w-9 h-9 rounded-full justify-center"
            } ${
              isMuted
                ? "bg-[#C52B3A]/20 text-[#FF4D5E] border-[#C52B3A]/40"
                : "bg-[#1c0407] text-[#AEB8C3] hover:text-white border-[#3a060c] hover:border-[#4a070d]"
            }`}
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            {showLabels && <span className="truncate">{isMuted ? "Alerts: Muted" : "Alerts: Active"}</span>}
          </button>

          <button
            type="button"
            onClick={toggleLowResource}
            aria-pressed={isLowResource}
            aria-label="Toggle Eco Performance Mode"
            className={`flex items-center gap-2.5 transition-colors border cursor-pointer ${
              showLabels ? "px-3 py-2 rounded-xl text-xs font-medium" : "w-9 h-9 rounded-full justify-center"
            } ${
              isLowResource
                ? "bg-[#F59E0B]/20 text-[#F59E0B] border-[#F59E0B]/40"
                : "bg-[#1c0407] text-[#AEB8C3] hover:text-white border-[#3a060c] hover:border-[#4a070d]"
            }`}
          >
            <Gauge className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {showLabels && <span className="truncate">{isLowResource ? "Eco Mode: ON" : "Full Performance"}</span>}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh telemetry"
            className={`flex items-center gap-2.5 bg-[#1c0407] text-[#AEB8C3] hover:text-white border border-[#3a060c] hover:border-[#4a070d] cursor-pointer ${
              showLabels ? "px-3 py-2 rounded-xl text-xs font-medium" : "w-9 h-9 rounded-full justify-center"
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {showLabels && <span className="truncate">Refresh Telemetry</span>}
          </button>

          <div
            className={`flex items-center gap-2 mt-0.5 ${showLabels ? "px-2" : "justify-center"}`}
            title={isMonitoring ? "Capture Active" : "Standby (Safe Default)"}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isMonitoring ? "bg-[#10B981] animate-pulse" : "bg-[#64748B]"
              }`}
              aria-hidden="true"
            />
            {showLabels && (
              <span className="text-[11px] font-mono text-[#94A3B8] truncate">
                {isMonitoring ? "CAPTURE ACTIVE" : "STANDBY (SAFE)"}
              </span>
            )}
          </div>
        </div>
      </motion.aside>
    </>
  );
};

export const Sidebar = memo(SidebarInner);
export default Sidebar;
