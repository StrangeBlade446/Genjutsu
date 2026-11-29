import React, { memo, useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import gsap from "gsap";
import {
  Sparkles,
  LayoutDashboard,
  Eye,
  AudioWaveform,
  Keyboard,
  Laptop,
  ShieldCheck,
  Lock,
  SlidersHorizontal,
  Settings as SettingsIcon,
  X,
  CircleDot,
  Link2,
} from "lucide-react";
import { GenjutsuEyeLogo } from "./GenjutsuEyeLogo";

interface CircularNavProps {
  onNavigateWithEye?: (path: string) => void;
  isConnected?: boolean;
}

interface NavItem {
  to: string;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Cybernetic Portal", sub: "Augmented Self Hero", icon: Sparkles },
  { to: "/dashboard", label: "Observatory", sub: "7-Module Trust Overview", icon: LayoutDashboard },
  { to: "/vision", label: "Genjutsu Vision", sub: "Screen & Video Integrity", icon: Eye },
  { to: "/echo", label: "Genjutsu Echo", sub: "On-Screen & Call Audio", icon: AudioWaveform },
  { to: "/cadence", label: "Genjutsu Cadence", sub: "Keystroke & Mouse Habit", icon: Keyboard },
  { to: "/sentinel", label: "Genjutsu Sentinel", sub: "Windows Logons & Host", icon: Laptop },
  { to: "/mirage", label: "Genjutsu Mirage", sub: "Phishing Link Analyzer", icon: Link2 },
  { to: "/shield", label: "Genjutsu Shield", sub: "3-Domain Correlated Risk", icon: ShieldCheck },
  { to: "/vault", label: "Local Vault", sub: "DPAPI Storage & Reports", icon: Lock },
  { to: "/scope", label: "Monitoring Scope", sub: "Per-App Audio & Video", icon: SlidersHorizontal },
  { to: "/settings", label: "Governance", sub: "Models, Theme & Privacy", icon: SettingsIcon },
];

const CircularNavInner: React.FC<CircularNavProps> = ({
  onNavigateWithEye,
  isConnected = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Close on Escape key & restore focus to trigger orb
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Close on Click Outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node) && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener("mousedown", handleClickOutside);
    return () => window.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // GSAP Stagger animation when opened
  useEffect(() => {
    if (isOpen && menuRef.current) {
      const items = menuRef.current.querySelectorAll(".radial-nav-item");
      gsap.fromTo(
        items,
        { opacity: 0, y: 12, scale: 0.95 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          stagger: 0.04,
          duration: 0.35,
          ease: "back.out(1.4)",
        }
      );
    }
  }, [isOpen]);

  const handleItemClick = (to: string) => {
    setIsOpen(false);
    if (onNavigateWithEye) {
      onNavigateWithEye(to);
    } else if (location.pathname !== to) {
      navigate(to);
    }
  };

  return (
    <div ref={containerRef} className="fixed top-5 right-5 z-40 select-none">
      {/* 1. COMPACT TRIGGER CIRCLE BUTTON (MOTION SPRING + GSAP TILT) */}
      <motion.button
        ref={triggerRef}
        onClick={() => setIsOpen(!isOpen)}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.93 }}
        transition={{ type: "spring", stiffness: 400, damping: 20 }}
        className={`relative w-12 h-12 rounded-full bg-[#1c0407]/95 backdrop-blur-md border flex items-center justify-center shadow-2xl transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none ${
          isOpen
            ? "border-[#FF4D5E] text-[#FF4D5E]"
            : "border-[#4a070d] hover:border-[#FF4D5E] text-white"
        }`}
        aria-label={isOpen ? "Close Navigation Menu" : "Open Genjutsu Radial Navigation"}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <X className="w-5 h-5 text-[#FF4D5E]" />
        ) : (
          <div className="relative">
            <GenjutsuEyeLogo size={34} isRotating={true} rotationSpeed="normal" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#10B981] border border-black" />
          </div>
        )}
      </motion.button>

      {/* 2. SUBTLE BACKDROP DIM */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs -z-10"
          />
        )}
      </AnimatePresence>

      {/* 3. EXPANDED FLOATING NAVIGATION CAPSULE */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, scale: 0.9, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: -10 }}
            transition={{ type: "spring", stiffness: 350, damping: 26 }}
            className="absolute top-16 right-0 w-80 bg-[#1c0407]/95 backdrop-blur-2xl border border-[#4a070d] rounded-3xl p-4 shadow-2xl overflow-hidden font-sans text-white"
            role="menu"
            aria-label="Radial Application Navigation"
          >
            {/* Header info */}
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-[#3a060c] px-2">
              <div className="flex items-center gap-2">
                <GenjutsuEyeLogo size={22} isRotating={true} rotationSpeed="fast" />
                <span className="text-xs font-bold tracking-tight text-white">
                  GENJUTSU RADIAL
                </span>
              </div>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[#2e070c] text-[#FF4D5E] border border-[#4a070d] font-semibold">
                ACTIVE
              </span>
            </div>

            {/* Navigation List with GSAP Stagger & Motion Hover */}
            <div className="space-y-1">
              {NAV_ITEMS.map((item, idx) => {
                const Icon = item.icon;
                const isActive =
                  item.to === "/"
                    ? location.pathname === "/"
                    : location.pathname.startsWith(item.to);
                const isHovered = hoveredIdx === idx;

                return (
                  <motion.button
                    key={item.to}
                    onClick={() => handleItemClick(item.to)}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    whileHover={{ scale: 1.02, x: 3 }}
                    transition={{ duration: 0.15 }}
                    className={`radial-nav-item w-full text-left flex items-center gap-3.5 px-3 py-2.5 rounded-2xl transition-colors relative group focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none ${
                      isActive
                        ? "bg-gradient-to-r from-[#C52B3A] to-[#88151E] text-white shadow-md font-semibold border border-[#FF4D5E]/40"
                        : "text-[#AEB8C3] hover:text-white hover:bg-[#2e070c]"
                    }`}
                    role="menuitem"
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? "bg-white/20 text-white"
                          : isHovered
                          ? "bg-[#C52B3A]/20 text-[#FF4D5E]"
                          : "bg-[#2a060a] text-[#AEB8C3]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold tracking-tight truncate">
                        {item.label}
                      </div>
                      <div
                        className={`text-[11px] truncate ${
                          isActive ? "text-white/80" : "text-[#64748B]"
                        }`}
                      >
                        {item.sub}
                      </div>
                    </div>

                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                    )}
                  </motion.button>
                );
              })}
            </div>

            {/* Bottom Status strip */}
            <div className="mt-3 pt-3 border-t border-[#3a060c] px-2 flex items-center justify-between text-[11px] font-mono text-[#AEB8C3]">
              <div className="flex items-center gap-1.5">
                <CircleDot className="w-2.5 h-2.5 text-[#10B981]" />
                <span>NEURAL ENGINE ACTIVE</span>
              </div>
              <span>ESC TO CLOSE</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const CircularNav = memo(CircularNavInner);
export default CircularNav;
