import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import gsap from "gsap";
import {
  Sparkles,
  LayoutDashboard,
  Radio,
  FileSearch,
  Zap,
  History,
  Settings as SettingsIcon,
  X,
  CircleDot,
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
  { to: "/", label: "3D Transformation", sub: "Robot-to-Human Portal", icon: Sparkles },
  { to: "/dashboard", label: "Security Command", sub: "Operational Posture", icon: LayoutDashboard },
  { to: "/monitor", label: "Live Sentinel HUD", sub: "ViT & Vocoder Reticle", icon: Radio },
  { to: "/analyze", label: "Forensic Media Lab", sub: "Offline File Analysis", icon: FileSearch },
  { to: "/fraud-intel", label: "Scam Coercion Matrix", sub: "NLP Extortion Taxonomy", icon: Zap },
  { to: "/history", label: "Incident History", sub: "Immutable Audit Log", icon: History },
  { to: "/settings", label: "Settings & Privacy", sub: "Local Device Governance", icon: SettingsIcon },
];

export const CircularNav: React.FC<CircularNavProps> = ({
  onNavigateWithEye,
  isConnected = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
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
    } else {
      navigate(to);
    }
  };

  return (
    <div ref={containerRef} className="fixed top-5 right-5 z-40 select-none">
      {/* 1. COMPACT TRIGGER CIRCLE BUTTON (MOTION SPRING + GSAP TILT) */}
      <motion.button
        onClick={() => setIsOpen(!isOpen)}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.93 }}
        transition={{ type: "spring", stiffness: 400, damping: 20 }}
        className={`relative w-12 h-12 rounded-full bg-white/95 backdrop-blur-md border flex items-center justify-center shadow-genjutsu transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#C52B3A] focus:outline-none ${
          isOpen
            ? "border-[#C52B3A] text-[#C52B3A]"
            : "border-[#E4E7EC] hover:border-[#17191D] text-[#17191D]"
        }`}
        aria-label={isOpen ? "Close Navigation Menu" : "Open Genjutsu Radial Navigation"}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <X className="w-5 h-5 text-[#C52B3A]" />
        ) : (
          <div className="relative">
            <GenjutsuEyeLogo size={28} isRotating={true} rotationSpeed="normal" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#10B981] border border-white" />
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
            className="fixed inset-0 bg-[#17191D]/20 backdrop-blur-xs -z-10"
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
            className="absolute top-16 right-0 w-80 bg-white/95 backdrop-blur-xl border border-[#E4E7EC] rounded-3xl p-4 shadow-2xl overflow-hidden font-sans"
            role="menu"
            aria-label="Radial Application Navigation"
          >
            {/* Header info */}
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-[#F2F4F7] px-2">
              <div className="flex items-center gap-2">
                <GenjutsuEyeLogo size={22} isRotating={true} rotationSpeed="fast" />
                <span className="text-xs font-bold tracking-tight text-[#17191D]">
                  GENJUTSU RADIAL MENU
                </span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#17191D] text-white font-semibold">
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
                        ? "bg-[#17191D] text-white shadow-sm font-semibold"
                        : "text-[#17191D] hover:bg-[#F8F9FA]"
                    }`}
                    role="menuitem"
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? "bg-white/15 text-white"
                          : isHovered
                          ? "bg-[#C52B3A]/10 text-[#C52B3A]"
                          : "bg-[#F2F4F7] text-[#667085]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold tracking-tight truncate">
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
                  </motion.button>
                );
              })}
            </div>

            {/* Bottom Status strip */}
            <div className="mt-3 pt-3 border-t border-[#F2F4F7] px-2 flex items-center justify-between text-[10px] font-mono text-[#667085]">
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

export default CircularNav;
