import React, { useState, useEffect, useCallback, Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { Sidebar } from "./components/Sidebar";
import { CircularNav } from "./components/CircularNav";
import { GenjutsuEyeLoader } from "./components/GenjutsuEyeLoader";
import { AlertToastOverlay } from "./components/AlertToastOverlay";
import { useTrustwireWS } from "./hooks/useTrustwireWS";
import { CaptureSource, fetchCaptureSources, triggerEmergencyStop } from "./services/api";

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
  const [pendingNavTarget, setPendingNavTarget] = useState<string | null>(null);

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
  }, [isConnected, loadSources]);

  const handleCalibrationComplete = useCallback(() => {
    sessionStorage.setItem("genjutsu_calibrated", "true");
    setHasCalibrated(true);
  }, []);

  const handleNavigateWithEye = useCallback((targetPath: string) => {
    setPendingNavTarget(targetPath);
  }, []);

  const handleNavTransitionComplete = useCallback(() => {
    if (pendingNavTarget) {
      navigate(pendingNavTarget);
      setPendingNavTarget(null);
    }
  }, [navigate, pendingNavTarget]);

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
      {/* 1. CINEMATIC EYE CALIBRATION LOADER (1.5s DURATION) */}
      {!hasCalibrated && (
        <GenjutsuEyeLoader
          onComplete={handleCalibrationComplete}
          isInitialLaunch={true}
          minDurationMs={1500}
        />
      )}

      {/* 2. EYE TRANSITION LOADER ON ROUTE SWITCH (1.5s DURATION) */}
      {pendingNavTarget && (
        <GenjutsuEyeLoader
          onComplete={handleNavTransitionComplete}
          isInitialLaunch={false}
          minDurationMs={1500}
        />
      )}

      {/* 3. PERMANENT LEFT SIDEBAR */}
      <Sidebar
        status={status}
        isConnected={isConnected}
        onRefresh={handleRefreshAll}
        onNavigateWithEye={handleNavigateWithEye}
        isPinned={!isLanding && isSidebarPinned}
        onTogglePin={isLanding ? undefined : toggleSidebarPin}
        onEmergencyStop={handleSidebarEmergencyStop}
      />

      {/* 4. EXPANDABLE CIRCULAR NAVIGATION */}
      <CircularNav
        onNavigateWithEye={handleNavigateWithEye}
        isConnected={isConnected}
      />

      {/* Floating Alert Toast Notification */}
      <AlertToastOverlay
        alert={activeAlertToast}
        onDismiss={dismissToast}
        soundEnabled={!Boolean(status?.alerts_mute)}
      />

      {/* MAIN ROUTED APPLICATION CONTENT */}
      <div
        className={`flex-1 flex flex-col min-h-screen w-full relative z-10 transition-[padding] duration-200 ${
          !isLanding && isSidebarPinned ? "md:pl-64" : "md:pl-20"
        }`}
      >
        <main
          id="main-content"
          tabIndex={-1}
          role="main"
          className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 relative z-10 focus:outline-none"
        >
          <Suspense
            fallback={
              <div className="flex flex-col items-center justify-center min-h-[50vh] text-[#667085] font-mono text-xs gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-[#E4E7EC] border-t-[#C52B3A] animate-spin" />
                <span>Resolving neural topography...</span>
              </div>
            }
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
                    onNavigateWithEye={handleNavigateWithEye}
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
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
};

export default App;
