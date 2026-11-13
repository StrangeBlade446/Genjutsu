import React, { useState, useEffect, Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { Navbar } from "./components/Navbar";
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
    <div className="min-h-screen bg-[#F8F9FA] text-[#17191D] flex flex-col relative selection:bg-[#C52B3A] selection:text-white">
      {/* 1. INITIAL CINEMATIC EYE CALIBRATION */}
      {!hasCalibrated && (
        <GenjutsuEyeLoader
          onComplete={handleCalibrationComplete}
          isInitialLaunch={true}
          minDurationMs={1300}
        />
      )}

      {/* 2. FAST EYE TRANSITION LOADER ON ROUTE SWITCH */}
      {pendingNavTarget && (
        <GenjutsuEyeLoader
          onComplete={handleNavTransitionComplete}
          isInitialLaunch={false}
          minDurationMs={600}
        />
      )}

      {/* 3. CIRCULAR EXPANDABLE NAVIGATION (LEFT VIEWPORT EDGE) */}
      <CircularNav
        onNavigateWithEye={handleNavigateWithEye}
        isConnected={isConnected}
      />

      {/* 4. GLOBAL TOP NAVBAR */}
      <Navbar
        status={status}
        isConnected={isConnected}
        onRefresh={() => {
          refreshStatus();
          loadSources();
        }}
        onNavigateWithEye={handleNavigateWithEye}
      />

      {/* Floating Alert Toast Notification */}
      <AlertToastOverlay
        alert={activeAlertToast}
        onDismiss={dismissToast}
        soundEnabled={!Boolean(status?.alerts_mute)}
      />

      {/* 5. MAIN ROUTED APPLICATION CONTENT */}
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

            {/* Local Privacy & Device Sovereignty */}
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

      {/* 6. STATUS BAR FOOTER */}
      <footer className="w-full border-t border-[#E4E7EC] py-3.5 px-6 text-xs font-mono text-[#667085] flex flex-col sm:flex-row items-center justify-between gap-2 bg-white/80 backdrop-blur-md relative z-10">
        <div className="flex items-center gap-3">
          <span className="text-[#17191D] font-bold tracking-wide">
            GENJUTSU
          </span>
          <span className="text-[#AEB8C3]">•</span>
          <span>BEYOND THE HUMAN INTERFACE</span>
        </div>

        <div className="flex items-center gap-4 text-[11px]">
          <span>Air-Gapped Daemon: 127.0.0.1:8765</span>
          <span className="text-[#AEB8C3]">•</span>
          <span className="text-[#10B981] font-semibold">Zero Cloud Egress</span>
        </div>
      </footer>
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
