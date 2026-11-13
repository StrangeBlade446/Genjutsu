import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  ShieldAlert,
  Play,
  Square,
  Monitor,
  Activity,
  Cpu,
  Clock,
  Terminal,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
  Sliders,
  Volume2,
} from "lucide-react";
import {
  CaptureSource,
  fetchCaptureSources,
  startMonitor,
  stopMonitor,
  SystemStatus,
  AlertItem,
} from "../services/api";
import { AudioOscilloscope } from "../components/AudioOscilloscope";
import { VideoScanHUD } from "../components/VideoScanHUD";
import { MetricCard } from "../components/MetricCard";

interface LiveMonitorPageProps {
  status: SystemStatus | null;
  alerts: AlertItem[];
  transcripts: Array<{ text: string; financial: any; ts: number }>;
  videoFusion: any;
  audioFusion: any;
  onRefresh: () => void;
}

export const LiveMonitorPage: React.FC<LiveMonitorPageProps> = ({
  status,
  alerts,
  transcripts,
  videoFusion,
  audioFusion,
  onRefresh,
}) => {
  const [sources, setSources] = useState<CaptureSource[]>([]);
  const [selectedSource, setSelectedSource] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isMonitoring = status?.monitoring?.active || false;
  const activeSourceName = status?.monitoring?.source || selectedSource;

  const loadSources = async () => {
    try {
      const list = await fetchCaptureSources();
      setSources(list);
      if (list.length > 0 && !selectedSource) {
        setSelectedSource(list[0].id);
      }
    } catch {
      // Default fallback
      setSources([
        { id: "screen:0", name: "Primary Display (1920x1080)" },
        { id: "loopback:default", name: "WASAPI System Audio Loopback" },
      ]);
      setSelectedSource("screen:0");
    }
  };

  useEffect(() => {
    loadSources();
  }, []);

  const handleToggleMonitoring = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      if (isMonitoring) {
        await stopMonitor();
      } else {
        await startMonitor(selectedSource || "screen:0");
      }
      onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to toggle sentinel monitoring");
    } finally {
      setIsLoading(false);
    }
  };

  const videoStatus = status?.live_status?.video || "idle";
  const audioStatus = status?.live_status?.audio || "idle";
  const financialStatus = status?.live_status?.financial || "idle";

  return (
    <div className="space-y-6">
      {/* Top Controller Bar */}
      <div className="glass-panel p-4 lg:p-6 rounded-2xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono uppercase tracking-widest text-cyan-glow flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-glow animate-ping" />
                Live Autonomous Deception Shield
              </span>
            </div>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              System Sentinel & Real-Time HUD
            </h1>
            <p className="text-xs font-sans text-mist mt-1 max-w-xl">
              Simultaneous GDI optical frame analysis (1.0 FPS) and WASAPI loopback audio discrimination.
              Zero network telemetry, 100% on-device AI inspection.
            </p>
          </div>

          {/* Action Center */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-black/50 p-1.5 rounded-xl border border-white/10">
              <Monitor className="w-4 h-4 text-mist ml-2" />
              <select
                disabled={isMonitoring || isLoading}
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
                className="bg-transparent text-xs font-mono text-zinc-200 outline-none pr-3 cursor-pointer disabled:opacity-50"
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.id} className="bg-charcoal text-white">
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                onClick={loadSources}
                title="Refresh display sources"
                className="p-1 rounded text-mist hover:text-white transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              onClick={handleToggleMonitoring}
              disabled={isLoading}
              className={`px-5 py-2.5 rounded-xl text-xs font-mono font-semibold tracking-wider uppercase transition-all duration-200 flex items-center gap-2 shadow-lg ${
                isMonitoring
                  ? "bg-rose-500 hover:bg-rose-600 text-white shadow-glowRose"
                  : "bg-cyan-glow hover:bg-cyan-300 text-black shadow-glowCyan"
              }`}
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : isMonitoring ? (
                <>
                  <Square className="w-4 h-4 fill-white" />
                  <span>Disengage Sentinel</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-black" />
                  <span>Engage Live Shield</span>
                </>
              )}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-lg bg-rose-950/60 border border-rose-500 text-xs font-mono text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* 4-Card Telemetry Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Optical ViT Core"
          value={videoStatus === "concerning_evidence" ? "DEEPFAKE" : videoStatus === "inferring" ? "INSPECTING" : isMonitoring ? "AUTHENTIC" : "IDLE"}
          subValue={videoFusion ? `${(videoFusion.confidence * 100).toFixed(0)}% Conf` : "1.0 FPS GDI"}
          badge={videoStatus === "concerning_evidence" ? "ALERT" : isMonitoring ? "ACTIVE" : "STANDBY"}
          badgeColor={videoStatus === "concerning_evidence" ? "rose" : isMonitoring ? "emerald" : "zinc"}
          icon={<Monitor className="w-4 h-4" />}
          glow={videoStatus === "concerning_evidence"}
        />
        <MetricCard
          title="Acoustic Vocoder"
          value={audioStatus === "concerning_evidence" ? "SYNTHETIC" : audioStatus === "inferring" ? "INSPECTING" : isMonitoring ? "NATURAL" : "IDLE"}
          subValue={audioFusion ? `${(audioFusion.confidence * 100).toFixed(0)}% Conf` : "16 kHz Loopback"}
          badge={audioStatus === "concerning_evidence" ? "ALERT" : isMonitoring ? "ACTIVE" : "STANDBY"}
          badgeColor={audioStatus === "concerning_evidence" ? "rose" : isMonitoring ? "emerald" : "zinc"}
          icon={<Volume2 className="w-4 h-4" />}
          glow={audioStatus === "concerning_evidence"}
        />
        <MetricCard
          title="Social Engineering"
          value={financialStatus === "danger" ? "CRITICAL RISK" : financialStatus === "caution" ? "ELEVATED" : "CLEAR"}
          subValue="Multi-Vector Rules"
          badge={financialStatus === "danger" ? "DANGER" : financialStatus === "caution" ? "CAUTION" : "NORMAL"}
          badgeColor={financialStatus === "danger" ? "rose" : financialStatus === "caution" ? "amber" : "emerald"}
          icon={<ShieldAlert className="w-4 h-4" />}
          glow={financialStatus === "danger"}
        />
        <MetricCard
          title="System Footprint"
          value={`${status?.resources?.process_rss_mb || 320} MB`}
          subValue={`CPU: ${status?.resources?.process_cpu_percent || 0}% • ${status?.resources?.device || "CPU"}`}
          badge="100% LOCAL"
          badgeColor="cyan"
          icon={<Cpu className="w-4 h-4" />}
        />
      </div>

      {/* Main Dual Viewport: Video Reticle + Audio Oscilloscope */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <VideoScanHUD
          isActive={isMonitoring}
          statusLabel={videoStatus}
          confidence={videoFusion?.confidence ?? 0.95}
          explanation={videoFusion?.explanation}
        />
        <AudioOscilloscope
          isActive={isMonitoring}
          statusLabel={audioStatus}
          confidence={audioFusion?.confidence ?? 0.95}
          explanation={audioFusion?.explanation}
        />
      </div>

      {/* Bottom Section: Real-Time Transcripts & Threat Dispatches */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Rolling Speech Transcripts */}
        <div className="glass-panel p-4 rounded-xl flex flex-col h-72">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/5">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-glow" />
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-200">
                Live Speech Stream & Social Engineering NLP
              </h3>
            </div>
            <span className="text-[10px] font-mono text-mist">
              Faster-Whisper • 3.0s Windows
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-2">
            {transcripts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-600 font-mono text-xs">
                <div>AWAITING SPEECH ACTIVITY...</div>
                <div className="text-[11px] text-zinc-600 mt-1">
                  System audio loopback will transcribe dialogue and scan for coercion patterns.
                </div>
              </div>
            ) : (
              transcripts.map((t, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-lg border text-xs font-mono ${
                    t.financial?.alert
                      ? "bg-rose-950/40 border-rose-500/40 text-rose-200"
                      : "bg-black/40 border-white/5 text-zinc-300"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] text-mist mb-1">
                    <span>{new Date(t.ts * 1000).toLocaleTimeString()}</span>
                    {t.financial?.alert && (
                      <span className="text-rose-400 font-bold uppercase">
                        RISK SCORE: {(t.financial.score * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>
                  <div>"{t.text}"</div>
                  {t.financial?.reason && (
                    <div className="text-[11px] text-amber-300 mt-1.5 pt-1.5 border-t border-white/5">
                      ⚠️ {t.financial.reason}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Live Alerts Dispatch Hub */}
        <div className="glass-panel p-4 rounded-xl flex flex-col h-72">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-200">
                Forensic Disparity & Alert Audit Log
              </h3>
            </div>
            <span className="text-[10px] font-mono text-mist">
              {alerts.length} Records In Buffer
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-2">
            {alerts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-600 font-mono text-xs">
                <CheckCircle className="w-6 h-6 text-emerald-500/50 mb-1" />
                <div>ZERO INTEGRITY ANOMALIES</div>
                <div className="text-[11px] text-zinc-600 mt-0.5">
                  No synthetic manipulation or financial risk detected.
                </div>
              </div>
            ) : (
              alerts.map((a, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg border bg-black/40 border-white/10 hover:border-white/20 transition-colors"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                    <span
                      className={`px-1.5 py-0.2 rounded font-bold uppercase ${
                        a.severity === "critical"
                          ? "bg-rose-500/20 text-rose-400"
                          : a.severity === "danger"
                          ? "bg-rose-500/10 text-rose-300"
                          : "bg-amber-500/10 text-amber-300"
                      }`}
                    >
                      {a.kind} • {a.severity}
                    </span>
                    <span className="text-mist">
                      {new Date(a.ts * 1000).toLocaleTimeString()}
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-white">{a.title}</h4>
                  <p className="text-[11px] text-zinc-400 mt-1 leading-snug">
                    {a.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
