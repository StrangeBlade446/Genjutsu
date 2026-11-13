import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { AlertToastOverlay } from "./components/AlertToastOverlay";
import { useTrustwireWS } from "./hooks/useTrustwireWS";
import { LiveMonitorPage } from "./pages/LiveMonitorPage";
import { ForensicLabPage } from "./pages/ForensicLabPage";
import { FraudMatrixPage } from "./pages/FraudMatrixPage";
import { ModelsPage } from "./pages/ModelsPage";
import { PrivacyVaultPage } from "./pages/PrivacyVaultPage";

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

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-ink text-zinc-100 flex flex-col relative selection:bg-cyan-glow selection:text-black">
        {/* Ambient Radial Cyber Glows */}
        <div className="fixed top-0 left-1/4 w-96 h-96 bg-cyan-glow/5 rounded-full blur-3xl pointer-events-none" />
        <div className="fixed bottom-0 right-1/4 w-96 h-96 bg-blue-600/5 rounded-full blur-3xl pointer-events-none" />

        {/* Global Navbar */}
        <Navbar
          status={status}
          isConnected={isConnected}
          onRefresh={refreshStatus}
        />

        {/* Floating Real-Time Alert Toast */}
        <AlertToastOverlay
          alert={activeAlertToast}
          onDismiss={dismissToast}
          soundEnabled={!(status?.alerts_mute)}
        />

        {/* Main Content Area */}
        <main className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-6 relative z-10">
          <Routes>
            <Route
              path="/"
              element={
                <LiveMonitorPage
                  status={status}
                  alerts={alerts}
                  transcripts={transcripts}
                  videoFusion={videoFusion}
                  audioFusion={audioFusion}
                  onRefresh={refreshStatus}
                />
              }
            />
            <Route path="/analyze" element={<ForensicLabPage />} />
            <Route path="/fraud-intel" element={<FraudMatrixPage />} />
            <Route
              path="/models"
              element={<ModelsPage status={status} onRefresh={refreshStatus} />}
            />
            <Route
              path="/privacy"
              element={<PrivacyVaultPage status={status} onRefresh={refreshStatus} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        {/* Status Bar Footer */}
        <footer className="w-full border-t border-white/5 py-3 px-6 text-xs font-mono text-zinc-500 flex flex-col sm:flex-row items-center justify-between gap-2 bg-black/40 relative z-10">
          <div className="flex items-center gap-3">
            <span className="text-zinc-400 font-semibold tracking-wide">
              TRUSTWIRE AI DEFENSE
            </span>
            <span>•</span>
            <span>Reforged '26 AI/ML Cybersecurity Track</span>
          </div>

          <div className="flex items-center gap-4 text-[11px]">
            <span>Local Endpoint: 127.0.0.1:8765</span>
            <span>•</span>
            <span className="text-emerald-400">Zero Cloud Egress Guaranteed</span>
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
};

export default App;
