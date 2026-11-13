import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  Lock,
  Shield,
  Trash2,
  Clock,
  HardDrive,
  CheckCircle,
  FileText,
  AlertTriangle,
  FolderLock,
  RefreshCw,
  EyeOff,
} from "lucide-react";
import { SystemStatus, clearTemp, clearEvents } from "../services/api";

interface PrivacyVaultPageProps {
  status: SystemStatus | null;
  onRefresh: () => void;
}

export const PrivacyVaultPage: React.FC<PrivacyVaultPageProps> = ({ status, onRefresh }) => {
  const [secondsRemaining, setSecondsRemaining] = useState(900);
  const [isPurgingTemp, setIsPurgingTemp] = useState(false);
  const [isPurgingEvents, setIsPurgingEvents] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // 15-minute countdown simulation
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsRemaining((prev) => (prev > 0 ? prev - 1 : 900));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleClearTemp = async () => {
    setIsPurgingTemp(true);
    try {
      await clearTemp();
      setSecondsRemaining(900);
      setFeedback("Ephemeral diagnostic files purged from disk successfully.");
      onRefresh();
    } catch (e: any) {
      setFeedback(e.message || "Failed to purge temp storage");
    } finally {
      setIsPurgingTemp(false);
    }
  };

  const handleClearEvents = async () => {
    setIsPurgingEvents(true);
    try {
      await clearEvents();
      setFeedback("Event audit logs cleared from local SQLite database.");
      onRefresh();
    } catch (e: any) {
      setFeedback(e.message || "Failed to clear events");
    } finally {
      setIsPurgingEvents(false);
    }
  };

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const progressPercent = ((900 - secondsRemaining) / 900) * 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel p-6 rounded-2xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-glow flex items-center gap-1.5 mb-1">
              <Lock className="w-3.5 h-3.5" />
              Autonomous Privacy Architecture
            </span>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              Ephemeral Storage & Data Retention Vault
            </h1>
            <p className="text-xs font-sans text-mist mt-1 max-w-2xl">
              Trustwire is built with an anti-surveillance guarantee: diagnostic artifacts expire automatically within
              15 minutes (900s). No raw webcam or microphone data is ever persistently recorded or transmitted off this device.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-xs flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4" /> ZERO CLOUD TELEMETRY
            </span>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-cyan-950/60 border border-cyan-500 text-xs font-mono text-cyan-200 flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="text-cyan-400 font-bold ml-2">
            ✕
          </button>
        </div>
      )}

      {/* 15-Minute Countdown Timer & Storage Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-5 rounded-xl md:col-span-2 space-y-4">
          <div className="flex items-center justify-between border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-glow" />
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-200">
                15-Minute Rolling Retention Window
              </h3>
            </div>
            <span className="text-xs font-mono text-cyan-glow font-bold">
              {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")} Next Sweep
            </span>
          </div>

          <div className="space-y-2">
            <div className="w-full bg-black/60 rounded-full h-3 overflow-hidden border border-white/10">
              <div
                className="bg-gradient-to-r from-cyan-glow to-blue-500 h-full transition-all duration-1000 shadow-glowCyan"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-mist">
              <span>Artifact Ingestion (T+0s)</span>
              <span>Automatic Eviction (T+900s)</span>
            </div>
          </div>

          <p className="text-xs font-sans text-zinc-300 leading-relaxed pt-2">
            The background retention janitor sweeps the temporary directory every 60 seconds. Any frame crop,
            audio snippet, or forensic tensor older than 900 seconds is securely unlinked. On application startup,
            a crash recovery routine immediately purges any orphaned files from previous sessions.
          </p>
        </div>

        {/* Directory & Nuclear Action */}
        <div className="glass-panel p-5 rounded-xl flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-white/5 mb-3">
              <FolderLock className="w-4 h-4 text-rose-400" />
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-200">
                Nuclear Purge Controls
              </h3>
            </div>

            <div className="text-xs font-mono text-mist space-y-1">
              <div>TEMP DIRECTORY:</div>
              <div className="text-zinc-300 text-[10px] break-all bg-black/40 p-2 rounded border border-white/5">
                {status?.privacy?.temp_dir || "Local App Temp Safe"}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <button
              onClick={handleClearTemp}
              disabled={isPurgingTemp}
              className="w-full py-2.5 rounded-xl text-xs font-mono bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/40 transition-colors flex items-center justify-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>{isPurgingTemp ? "Purging..." : "Purge Temp Diagnostics"}</span>
            </button>
            <button
              onClick={handleClearEvents}
              disabled={isPurgingEvents}
              className="w-full py-2 rounded-xl text-xs font-mono bg-black/40 hover:bg-white/5 text-zinc-400 hover:text-white border border-white/10 transition-colors flex items-center justify-center gap-2"
            >
              <span>{isPurgingEvents ? "Clearing..." : "Clear SQLite Event History"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Core Privacy Guarantees */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel p-4 rounded-xl border border-white/5 space-y-2">
          <div className="w-8 h-8 rounded-lg bg-cyan-glow/10 border border-cyan-glow/30 flex items-center justify-center text-cyan-glow">
            <EyeOff className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold font-mono uppercase text-white">No Microphone / Cam Hijack</h4>
          <p className="text-[11px] font-sans text-mist leading-relaxed">
            Trustwire captures Windows WASAPI loopback speaker audio and screen frames only. It never accesses your hardware webcam or personal mic.
          </p>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-white/5 space-y-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <HardDrive className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold font-mono uppercase text-white">Zero Raw Media Stored</h4>
          <p className="text-[11px] font-sans text-mist leading-relaxed">
            Dispatched alerts store only timestamped forensic scores, confidence metrics, and advice. Raw video and audio are never written to alert logs.
          </p>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-white/5 space-y-2">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Clock className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold font-mono uppercase text-white">Strict 900s Expiration</h4>
          <p className="text-[11px] font-sans text-mist leading-relaxed">
            Temporary audio windows and face crops expire after 15 minutes. Even unexpected crashes trigger automatic cleanup upon restart.
          </p>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-white/5 space-y-2">
          <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <Shield className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold font-mono uppercase text-white">Offline Air-Gap Ready</h4>
          <p className="text-[11px] font-sans text-mist leading-relaxed">
            All neural models run locally on your CPU/GPU. You can disconnect your network cable and Trustwire remains 100% operational.
          </p>
        </div>
      </div>
    </div>
  );
};
