import React, { useState, useEffect, Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { AlertToastOverlay } from "./components/AlertToastOverlay";
import { CinematicLoader } from "./components/CinematicLoader";
import { useTrustwireWS } from "./hooks/useTrustwireWS";
import { CaptureSource, fetchCaptureSources } from "./services/api";

// Lazy-loaded routes for optimal startup performance and code splitting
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

export const App: React.FC = () => {
  const [hasCalibrated, setHasCalibrated] = useState<boolean>(() => {
    // Check session storage to avoid repeating the initial splash within the same session
    return sessionStorage.getItem("trustwire_calibrated") === "true";
  });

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
    sessionStorage.setItem("trustwire_calibrated", "true");
    setHasCalibrated(true);
  };

  return (
    <BrowserRouter>
      {/* Cinematic Startup Calibration Screen */}
      {!hasCalibrated && (
        <CinematicLoader onComplete={handleCalibrationComplete} />
      )}

      <div className="min-h-screen bg-ink text-slate-100 flex flex-col relative selection:bg-cyan-500 selection:text-black">
        {/* Global Navbar */}
        <Navbar
          status={status}
          isConnected={isConnected}
          onRefresh={() => {
            refreshStatus();
            loadSources();
          }}
        />

        {/* Floating Real-Time Alert Toast */}
        <AlertToastOverlay
          alert={activeAlertToast}
          onDismiss={dismissToast}
          soundEnabled={!Boolean(status?.alerts_mute)}
        />

        {/* Main Content Area with Suspense boundary */}
        <main
          role="main"
          className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 relative z-10"
        >
          <Suspense
            fallback={
              <div className="flex flex-col items-center justify-center min-h-[50vh] text-slate-400 font-mono text-xs gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin" />
                <span>Loading forensic modules...</span>
              </div>
            }
          >
            <Routes>
              {/* Primary 3D Interactive Landing Page */}
              <Route
                path="/"
                element={
                  <LandingPage
                    status={status}
                    alerts={alerts}
                    isConnected={isConnected}
                    onEnterApp={() => {
                      // seamless transition
                    }}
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

              {/* Live Optical & Acoustic Sentinel HUD */}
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

              {/* Local Privacy & Model Governance */}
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

        {/* Status Bar Footer */}
        <footer className="w-full border-t border-white/5 py-3.5 px-6 text-xs font-mono text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2 bg-slate-950/70 relative z-10">
          <div className="flex items-center gap-3">
            <span className="text-slate-300 font-semibold tracking-wide">
              TRUSTWIRE SHIELD
            </span>
            <span className="text-slate-600">•</span>
            <span>Enterprise Deception & Deepfake Defense</span>
          </div>

          <div className="flex items-center gap-4 text-[11px]">
            <span>Local Core: 127.0.0.1:8765</span>
            <span className="text-slate-600">•</span>
            <span className="text-emerald-400">Zero Cloud Egress Guaranteed</span>
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
};

export default App;
