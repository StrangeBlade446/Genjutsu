import React, { useState, useEffect, useCallback, Suspense, lazy } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import { MotionConfig, motion } from "motion/react";
import { Sidebar } from "./components/Sidebar";
import { CircularNav } from "./components/CircularNav";
import { GenjutsuEyeLoader } from "./components/GenjutsuEyeLoader";
import { AlertToastOverlay } from "./components/AlertToastOverlay";
import { CadenceLockScreen } from "./components/CadenceLockScreen";
import { useTrustwireWS } from "./hooks/useTrustwireWS";
import {
  CadenceLockState,
  CaptureSource,
  fetchCadenceLockState,
  fetchCaptureSources,
  triggerEmergencyStop,
} from "./services/api";

// Code-split application pages
const LandingPage = lazy(() =>
  import("./pages/LandingPage").then((m) => ({ default: m.LandingPage }))
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const VisionPage = lazy(() =>
  import("./pages/VisionPage").then((m) => ({ default: m.VisionPage }))
);
const EchoPage = lazy(() =>
  import("./pages/EchoPage").then((m) => ({ default: m.EchoPage }))
);
const CadencePage = lazy(() =>
  import("./pages/CadencePage").then((m) => ({ default: m.CadencePage }))
);
const SentinelPage = lazy(() =>
  import("./pages/SentinelPage").then((m) => ({ default: m.SentinelPage }))
);
const MiragePage = lazy(() =>
  import("./pages/MiragePage").then((m) => ({ default: m.MiragePage }))
);
const ShieldPage = lazy(() =>
  import("./pages/ShieldPage").then((m) => ({ default: m.ShieldPage }))
);
const VaultPage = lazy(() =>
  import("./pages/VaultPage").then((m) => ({ default: m.VaultPage }))
);
const ScopePage = lazy(() =>
  import("./pages/ScopePage").then((m) => ({ default: m.ScopePage }))
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);

const AppContent: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const isLanding = location.pathname === "/";

  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("genjutsu_theme");
    return saved === "light" ? "light" : "dark";
  });

  const [isSidebarPinned, setIsSidebarPinned] = useState<boolean>(() => {
    const saved = localStorage.getItem("genjutsu_sidebar_pinned");
    if (saved === "true") return true;
    if (saved === "false") return false;
    return typeof window !== "undefined" ? window.innerWidth >= 1280 : true;
  });

  const toggleSidebarPin = useCallback(() => {
    setIsSidebarPinned((prev) => {
      const next = !prev;
      localStorage.setItem("genjutsu_sidebar_pinned", String(next));
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      localStorage.setItem("genjutsu_theme", next);
      return next;
    });
  }, []);

  const [hasCalibrated, setHasCalibrated] = useState<boolean>(() => {
    return sessionStorage.getItem("genjutsu_calibrated") === "true";
  });

  const {
    status,
    alerts,
    videoFusion,
    audioFusion,
    waveformBins,
    audioChannel,
    isConnected,
    activeAlertToast,
    dismissToast,
    refreshStatus,
  } = useTrustwireWS();

  const [sources, setSources] = useState<CaptureSource[]>([]);
  const [lockState, setLockState] = useState<CadenceLockState | null>(null);

  const refreshLockState = useCallback(async () => {
    try {
      const st = await fetchCadenceLockState();
      setLockState(st);
    } catch {
      // Backend offline or uninitialized
    }
  }, []);

  const loadSources = useCallback(async () => {
    try {
      const list = await fetchCaptureSources();
      setSources(list);
    } catch {
      setSources([
        { id: "monitor:0", name: "Primary Display (Default)", kind: "display" },
      ]);
    }
  }, []);

  useEffect(() => {
    loadSources();
    refreshLockState();
  }, [isConnected, loadSources, refreshLockState]);

  useEffect(() => {
    const onLockChanged = () => {
      refreshLockState();
    };
    window.addEventListener("genjutsu-cadence-lock-changed", onLockChanged);
    return () => window.removeEventListener("genjutsu-cadence-lock-changed", onLockChanged);
  }, [refreshLockState]);

  useEffect(() => {
    if (navigationType === "PUSH") {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
  }, [location.pathname, navigationType]);

  const handleCalibrationComplete = useCallback(() => {
    sessionStorage.setItem("genjutsu_calibrated", "true");
    setHasCalibrated(true);
  }, []);

  const handleDirectNavigate = useCallback(
    (targetPath: string) => {
      if (location.pathname !== targetPath) {
        navigate(targetPath);
      }
    },
    [location.pathname, navigate]
  );

  const handleRefreshAll = useCallback(() => {
    refreshStatus();
    loadSources();
  }, [refreshStatus, loadSources]);

  const handleSidebarEmergencyStop = useCallback(async () => {
    await triggerEmergencyStop();
    handleRefreshAll();
  }, [handleRefreshAll]);

  return (
    <div
      data-gj-theme={theme}
      className={`min-h-screen flex relative selection:bg-[#C52B3A] selection:text-white font-sans ${
        isLanding ? "bg-[#0d0204] text-white" : "gj-workspace"
      }`}
    >
      {!isLanding && (
        <a
          href="#main-content"
          className="visually-hidden fixed top-3 left-24 z-50 px-4 py-2 rounded-full bg-[#C52B3A] text-white text-xs font-bold"
        >
          Skip to main content
        </a>
      )}
      {/* 1. CINEMATIC EYE CALIBRATION LOADER (GENUINE INITIAL STARTUP ONLY) */}
      {!hasCalibrated && (
        <GenjutsuEyeLoader
          onComplete={handleCalibrationComplete}
          isInitialLaunch={true}
          minDurationMs={1500}
        />
      )}

      {/* 1B. CADENCE LOCK GATE (WHEN BACKEND ENFORCES APP LOCK) */}
      {!isLanding && lockState?.locked && (
        <CadenceLockScreen onUnlocked={refreshLockState} />
      )}

      {/* 2. PERMANENT LEFT SIDEBAR */}
      <Sidebar
        status={status}
        isConnected={isConnected}
        onRefresh={handleRefreshAll}
        isPinned={!isLanding && isSidebarPinned}
        onTogglePin={isLanding ? undefined : toggleSidebarPin}
        onEmergencyStop={handleSidebarEmergencyStop}
      />

      {/* 3. EXPANDABLE CIRCULAR NAVIGATION */}
      <CircularNav isConnected={isConnected} />

      {/* Floating Alert Toast Notification */}
      <AlertToastOverlay
        alert={activeAlertToast}
        onDismiss={dismissToast}
        soundEnabled={!Boolean(status?.alerts_mute)}
      />

      {/* MAIN ROUTED APPLICATION CONTENT */}
      <div
        className={`flex-1 min-w-0 flex flex-col min-h-screen w-full relative z-10 transition-[padding] duration-200 ${
          !isLanding && isSidebarPinned ? "md:pl-64" : "md:pl-20"
        }`}
      >
        <main
          id="main-content"
          tabIndex={-1}
          role="main"
          className={`flex-1 max-w-7xl w-full mx-auto px-4 pb-6 sm:px-6 lg:px-8 relative z-10 focus:outline-none ${
            isLanding ? "pt-4 sm:pt-6 lg:pt-8" : "pt-16 md:pt-6 lg:pt-8"
          }`}
        >
          <Suspense
            fallback={
              <div
                role="status"
                aria-live="polite"
                className="space-y-4 py-6 animate-pulse"
              >
                <div className="flex items-center gap-3 text-xs font-mono text-[var(--gj-text-muted)]">
                  <span className="w-4 h-4 rounded-full border-2 border-[var(--gj-border)] border-t-[var(--gj-accent)] animate-spin" />
                  <span>Loading module view…</span>
                </div>
                <div className="h-24 rounded-2xl bg-[var(--gj-surface)] border border-[var(--gj-border)]" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="h-36 rounded-2xl bg-[var(--gj-surface)] border border-[var(--gj-border)]" />
                  <div className="h-36 rounded-2xl bg-[var(--gj-surface)] border border-[var(--gj-border)]" />
                </div>
              </div>
            }
          >
            <motion.div
              key={location.pathname}
              initial={isLanding ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              <Routes>
                {/* Protected Immutable Landing Page */}
                <Route
                  path="/"
                  element={
                    <LandingPage
                      status={status}
                      alerts={alerts}
                      isConnected={isConnected}
                      onEnterApp={() => navigate("/dashboard")}
                      onNavigateWithEye={handleDirectNavigate}
                    />
                  }
                />

              {/* 1. Security Observatory */}
              <Route
                path="/dashboard"
                element={
                  <DashboardPage
                    status={status}
                    alerts={alerts}
                    sources={sources}
                    isConnected={isConnected}
                    onRefresh={() => {
                      refreshStatus();
                      loadSources();
                    }}
                  />
                }
              />

              {/* 2. Genjutsu Vision (+ legacy /monitor & /analyze aliases) */}
              <Route
                path="/vision"
                element={
                  <VisionPage
                    status={status}
                    sources={sources}
                    videoFusion={videoFusion}
                    onRefresh={() => {
                      refreshStatus();
                      loadSources();
                    }}
                  />
                }
              />
              <Route
                path="/monitor"
                element={
                  <VisionPage
                    status={status}
                    sources={sources}
                    videoFusion={videoFusion}
                    onRefresh={() => {
                      refreshStatus();
                      loadSources();
                    }}
                  />
                }
              />
              <Route
                path="/analyze"
                element={
                  <VisionPage
                    status={status}
                    sources={sources}
                    videoFusion={videoFusion}
                    onRefresh={() => {
                      refreshStatus();
                      loadSources();
                    }}
                  />
                }
              />

              {/* 3. Genjutsu Echo */}
              <Route
                path="/echo"
                element={
                  <EchoPage
                    status={status}
                    sources={sources}
                    audioFusion={audioFusion}
                    waveformBins={waveformBins}
                    audioChannel={audioChannel}
                    onRefresh={() => {
                      refreshStatus();
                      loadSources();
                    }}
                  />
                }
              />

              {/* 4. Genjutsu Cadence */}
              <Route path="/cadence" element={<CadencePage />} />

              {/* 5. Genjutsu Sentinel */}
              <Route path="/sentinel" element={<SentinelPage />} />

              {/* 6. Genjutsu Mirage */}
              <Route path="/mirage" element={<MiragePage />} />

              {/* 7. Genjutsu Shield */}
              <Route path="/shield" element={<ShieldPage />} />

              {/* 8. Local Encrypted Vault (+ legacy /history alias) */}
              <Route
                path="/vault"
                element={<VaultPage alerts={alerts} onRefresh={refreshStatus} />}
              />
              <Route
                path="/history"
                element={<VaultPage alerts={alerts} onRefresh={refreshStatus} />}
              />

              {/* 9. Source-Aware Monitoring Scope */}
              <Route
                path="/scope"
                element={
                  <ScopePage
                    status={status}
                    sources={sources}
                    onRefresh={() => {
                      refreshStatus();
                      loadSources();
                    }}
                  />
                }
              />

              {/* 10. Governance & Settings */}
              <Route
                path="/settings"
                element={
                  <SettingsPage
                    status={status}
                    onRefresh={refreshStatus}
                    theme={theme}
                    onToggleTheme={toggleTheme}
                  />
                }
              />

              {/* Backward-compatibility redirects */}
              <Route path="/privacy" element={<Navigate to="/vault" replace />} />
              <Route path="/models" element={<Navigate to="/settings" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </motion.div>
          </Suspense>
        </main>

        <footer
          className={`w-full py-3.5 px-6 text-xs font-mono flex flex-col sm:flex-row items-center justify-between gap-2 relative z-10 border-t ${
            isLanding
              ? "border-[#3a060c] text-[#94A3B8] bg-[#120204]/90"
              : "border-[var(--gj-border)] text-[var(--gj-text-muted)] bg-[var(--gj-bg-alt)]/90"
          }`}
        >
          <div className="flex items-center gap-3">
            <span className={`font-bold tracking-wide ${isLanding ? "text-[#17191D]" : "text-[var(--gj-text)]"}`}>
              GENJUTSU
            </span>
            <span>•</span>
            <span>HUMAN TRUST FIREWALL</span>
          </div>
          <div className="text-[11px]">LOCAL-FIRST MULTIMODAL DECEPTION DEFENSE</div>
        </footer>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </MotionConfig>
  );
};

export default App;
