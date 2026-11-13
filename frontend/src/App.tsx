import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { AlertToastOverlay } from "./components/AlertToastOverlay";
import { useTrustwireWS } from "./hooks/useTrustwireWS";
import { DashboardPage } from "./pages/DashboardPage";
import { LiveMonitorPage } from "./pages/LiveMonitorPage";
import { ForensicLabPage } from "./pages/ForensicLabPage";
import { FraudMatrixPage } from "./pages/FraudMatrixPage";
import { HistoryPage } from "./pages/HistoryPage";
import { SettingsPage } from "./pages/SettingsPage";
import { CaptureSource, fetchCaptureSources } from "./services/api";

export const App: React.FC = () => {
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

  return (
    <BrowserRouter>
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

        {/* Main Content Area */}
        <main
          role="main"
          className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 relative z-10"
        >
          <Routes>
            <Route
              path="/"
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
            <Route path="/analyze" element={<ForensicLabPage />} />
            <Route path="/fraud-intel" element={<FraudMatrixPage />} />
            <Route
              path="/history"
              element={
                <HistoryPage
                  alerts={alerts}
                  onRefresh={refreshStatus}
                />
              }
            />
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
