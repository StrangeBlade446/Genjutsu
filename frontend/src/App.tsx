import React, { useState, useEffect, Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { Sidebar } from "./components/Sidebar";
import { CircularNav } from "./components/CircularNav";
import { GenjutsuEyeLoader } from "./components/GenjutsuEyeLoader";
import { AlertToastOverlay } from "./components/AlertToastOverlay";
import { useTrustwireWS } from "./hooks/useTrustwireWS";
import { CaptureSource, fetchCaptureSources } from "./services/api";

// Code-split application pages
const LandingPage = lazy(() =>
  import("./pages/LandingPage").then((m) => ({ default: m.LandingPage }))
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const LiveMonitorPage = lazy(() =>
  import("./pages/LiveMonitorPage").then((m) => ({ default: m.LiveMonitorPage }))
);
const ForensicLabPage = lazy(() =>
  import("./pages/ForensicLabPage").then((m) => ({ default: m.ForensicLabPage }))
);
const FraudMatrixPage = lazy(() =>
  import("./pages/FraudMatrixPage").then((m) => ({ default: m.FraudMatrixPage }))
);
const HistoryPage = lazy(() =>
  import("./pages/HistoryPage").then((m) => ({ default: m.HistoryPage }))
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);

const AppContent: React.FC = () => {
  const navigate = useNavigate();
  const [hasCalibrated, setHasCalibrated] = useState<boolean>(() => {
    return sessionStorage.getItem("genjutsu_calibrated") === "true";
  });
  const [pendingNavTarget, setPendingNavTarget] = useState<string | null>(null);

  const {
    status,
    alerts,
    transcripts,
    videoFusion,
    audioFusion,
    isConnected,
    activeAlertToast,
    dismissToast,
    refreshStatus,
  } = useTrustwireWS();

  const [sources, setSources] = useState<CaptureSource[]>([]);

  const loadSources = async () => {
    try {
      const list = await fetchCaptureSources();
      setSources(list);
    } catch {
      setSources([
        { id: "monitor:0", name: "Primary Display (Default)", kind: "display" },
      ]);
    }
  };

  useEffect(() => {
    loadSources();
  }, [isConnected]);

  const handleCalibrationComplete = () => {
    sessionStorage.setItem("genjutsu_calibrated", "true");
    setHasCalibrated(true);
  };

  const handleNavigateWithEye = (targetPath: string) => {
    setPendingNavTarget(targetPath);
  };

  const handleNavTransitionComplete = () => {
    if (pendingNavTarget) {
      navigate(pendingNavTarget);
      setPendingNavTarget(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#17191D] flex relative selection:bg-[#C52B3A] selection:text-white font-sans">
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

      {/* 3. PERMANENT LEFT SIDEBAR (TOP NAVBAR REMOVED) */}
      <Sidebar
        status={status}
        isConnected={isConnected}
        onRefresh={() => {
          refreshStatus();
          loadSources();
        }}
        onNavigateWithEye={handleNavigateWithEye}
      />

      {/* 4. EXPANDABLE CIRCULAR NAVIGATION (MOTION + GSAP RADIAL ANIMATION) */}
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

      {/* 4. MAIN ROUTED APPLICATION CONTENT AREA (PADDED FOR CIRCULAR SIDEBAR) */}
      <div className="flex-1 md:pl-20 flex flex-col min-h-screen w-full">
        <main
          role="main"
          className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 relative z-10"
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
              {/* Primary 3D Robot-to-Human Transformation Landing Page */}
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

              {/* Security Command Dashboard */}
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

              {/* Live Sentinel HUD */}
              <Route
                path="/monitor"
                element={
                  <LiveMonitorPage
                    status={status}
                    alerts={alerts}
                    transcripts={transcripts}
                    videoFusion={videoFusion}
                    audioFusion={audioFusion}
                    onRefresh={() => {
                      refreshStatus();
                      loadSources();
                    }}
                  />
                }
              />

              {/* Forensic Media Inspection Lab */}
              <Route path="/analyze" element={<ForensicLabPage />} />

              {/* Compounding Financial Fraud & Social Engineering Matrix */}
              <Route path="/fraud-intel" element={<FraudMatrixPage />} />

              {/* Immutable Incident History Log */}
              <Route
                path="/history"
                element={
                  <HistoryPage
                    alerts={alerts}
                    onRefresh={refreshStatus}
                  />
                }
              />

              {/* Local Privacy & Device Governance */}
              <Route
                path="/settings"
                element={
                  <SettingsPage
                    status={status}
                    onRefresh={refreshStatus}
                  />
                }
              />

              {/* Backward-compatibility redirects */}
              <Route path="/privacy" element={<Navigate to="/settings" replace />} />
              <Route path="/models" element={<Navigate to="/settings" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>

        {/* Minimalist Clean Footer (No Daemon Notifications) */}
        <footer className="w-full border-t border-[#E4E7EC] py-3.5 px-6 text-xs font-mono text-[#667085] flex flex-col sm:flex-row items-center justify-between gap-2 bg-white/60 relative z-10">
          <div className="flex items-center gap-3">
            <span className="text-[#17191D] font-bold tracking-wide">
              GENJUTSU
            </span>
            <span className="text-[#AEB8C3]">•</span>
            <span>BEYOND THE HUMAN INTERFACE</span>
          </div>

          <div className="text-[11px] text-[#AEB8C3]">
            AUTONOMOUS DECEPTION DEFENSE
          </div>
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
