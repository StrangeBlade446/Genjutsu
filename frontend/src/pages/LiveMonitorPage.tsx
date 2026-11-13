import React, { useState, useEffect } from "react";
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
  CheckCircle2,
  RefreshCw,
  Volume2,
  Lock,
  AppWindow,
  Info,
  ShieldCheck,
  AlertOctagon,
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
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { Dialog } from "../components/ui/Dialog";
import { AlertBanner } from "../components/ui/AlertBanner";
import { EmptyState } from "../components/ui/EmptyState";
import { Select } from "../components/ui/Select";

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
  const [isConsentModalOpen, setIsConsentModalOpen] = useState(false);

  const isMonitoring = Boolean(status?.monitoring?.active);
  const activeSourceName =
    typeof status?.monitoring?.source === "object"
      ? status?.monitoring?.source?.title || status?.monitoring?.source?.id
      : status?.monitoring?.source || selectedSource;

  const loadSources = async () => {
    try {
      const list = await fetchCaptureSources();
      setSources(list);
      if (list.length > 0 && !selectedSource) {
        setSelectedSource(list[0].id);
      }
    } catch {
      setSources([
        { id: "monitor:0", name: "Primary Display (Default)", kind: "display" },
      ]);
      setSelectedSource("monitor:0");
    }
  };

  useEffect(() => {
    loadSources();
  }, []);

  const handleStartWithConsent = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      await startMonitor(selectedSource || "monitor:0");
      setIsConsentModalOpen(false);
      onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to engage sentinel monitoring");
    } finally {
      setIsLoading(false);
    }
  };

  const handleStopMonitoring = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      await stopMonitor();
      onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to disengage sentinel monitoring");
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
      <div className="glass-panel p-5 lg:p-6 rounded-2xl border border-white/10 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${isMonitoring ? "bg-emerald-400 animate-pulse" : "bg-slate-500"}`} />
                Autonomous Live Sentinel HUD
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] font-mono text-slate-400">
                100% On-Device GDI + WASAPI
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] font-mono text-cyan-400">
                15-Min Ephemeral Retention
              </span>
            </div>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white flex items-center gap-2.5">
              <span>Live Media & Audio Defense Stream</span>
              {isMonitoring && (
                <Badge variant="safe" size="sm" dot pulsing>
                  Live Telemetry
                </Badge>
              )}
            </h1>
            <p className="text-xs font-sans text-slate-400 mt-1 max-w-xl leading-relaxed">
              Optical frame sampling (1.0 FPS) and WASAPI speaker loopback audio discrimination.
              All tensors are processed locally and discarded within the 15-minute retention window.
            </p>
          </div>

          {/* Action Center */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-950/80 p-1.5 rounded-xl border border-white/10">
              <AppWindow className="w-4 h-4 text-slate-400 ml-2 shrink-0" />
              <select
                disabled={isMonitoring || isLoading}
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
                className="bg-transparent text-xs font-mono text-slate-200 outline-none pr-3 cursor-pointer disabled:opacity-50 max-w-[200px] truncate"
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={loadSources}
                title="Refresh application windows"
                disabled={isMonitoring}
                className="p-1 rounded text-slate-400 hover:text-white transition-colors disabled:opacity-30"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {isMonitoring ? (
              <Button
                variant="danger"
                size="md"
                isLoading={isLoading}
                onClick={handleStopMonitoring}
                leftIcon={<Square className="w-3.5 h-3.5 fill-current" />}
              >
                Disengage Sentinel
              </Button>
            ) : (
              <Button
                variant="primary"
                size="md"
                isLoading={isLoading}
                onClick={() => setIsConsentModalOpen(true)}
                leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
              >
                Engage Sentinel
              </Button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4">
            <AlertBanner
              variant="danger"
              title="Sentinel Error"
              message={errorMsg}
              onDismiss={() => setErrorMsg(null)}
            />
          </div>
        )}
      </div>

      {/* 4-Card Telemetry Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Optical ViT Core"
          value={
            videoStatus === "concerning_evidence"
              ? "ANOMALY"
              : videoStatus === "inferring"
              ? "INSPECTING"
              : isMonitoring
              ? "AUTHENTIC"
              : "IDLE"
          }
          subValue={
            videoFusion?.agreement
              ? `Mode: ${videoFusion.agreement}`
              : "1.0 FPS GDI"
          }
          badge={
            videoStatus === "concerning_evidence"
              ? "ALERT"
              : isMonitoring
              ? "ACTIVE"
              : "STANDBY"
          }
          badgeColor={
            videoStatus === "concerning_evidence"
              ? "rose"
              : isMonitoring
              ? "emerald"
              : "zinc"
          }
          icon={<Monitor className="w-4 h-4" />}
          glow={videoStatus === "concerning_evidence"}
        />

        <MetricCard
          title="Acoustic Vocoder"
          value={
            audioStatus === "concerning_evidence"
              ? "SYNTHETIC"
              : audioStatus === "inferring"
              ? "INSPECTING"
              : isMonitoring
              ? "NATURAL"
              : "IDLE"
          }
          subValue={
            audioFusion?.agreement
              ? `Mode: ${audioFusion.agreement}`
              : "16 kHz Loopback"
          }
          badge={
            audioStatus === "concerning_evidence"
              ? "ALERT"
              : isMonitoring
              ? "ACTIVE"
              : "STANDBY"
          }
          badgeColor={
            audioStatus === "concerning_evidence"
              ? "rose"
              : isMonitoring
              ? "emerald"
              : "zinc"
          }
          icon={<Volume2 className="w-4 h-4" />}
          glow={audioStatus === "concerning_evidence"}
        />

        <MetricCard
          title="Social Engineering"
          value={
            financialStatus === "danger"
              ? "CRITICAL"
              : financialStatus === "caution"
              ? "ELEVATED"
              : "CLEAR"
          }
          subValue="Compounding Risk NLP"
          badge={
            financialStatus === "danger"
              ? "DANGER"
              : financialStatus === "caution"
              ? "CAUTION"
              : "NORMAL"
          }
          badgeColor={
            financialStatus === "danger"
              ? "rose"
              : financialStatus === "caution"
              ? "amber"
              : "emerald"
          }
          icon={<ShieldAlert className="w-4 h-4" />}
          glow={financialStatus === "danger"}
        />

        <MetricCard
          title="System Footprint"
          value={`${status?.resources?.process_rss_mb || 320} MB`}
          subValue={`CPU: ${status?.resources?.process_cpu_percent || 0}% • ${
            status?.resources?.device || "CPU AVX2"
          }`}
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
          fusionResult={videoFusion}
        />
        <AudioOscilloscope
          isActive={isMonitoring}
          statusLabel={audioStatus}
          fusionResult={audioFusion}
        />
      </div>

      {/* Bottom Section: Real-Time Transcripts & Threat Dispatches */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Rolling Speech Transcripts */}
        <div className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col h-80">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/5">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-200">
                Live Speech Stream & Financial Keyword Analysis
              </h3>
            </div>
            <span className="text-[10px] font-mono text-slate-400">
              Faster-Whisper • 3.0s Windows
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {transcripts.length === 0 ? (
              <EmptyState
                icon={<Terminal className="w-6 h-6 text-slate-500" />}
                title="Awaiting Speech Activity"
                description="When audio is detected above the WASAPI silence gate, speech is transcribed locally and evaluated for financial coercion patterns."
                className="h-full border-none p-4"
              />
            ) : (
              transcripts.map((t, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl border text-xs font-mono transition-colors ${
                    t.financial?.alert
                      ? "bg-rose-950/25 border-rose-500/40 text-rose-200"
                      : "bg-slate-950/50 border-white/5 text-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
                    <span>{new Date(t.ts * 1000).toLocaleTimeString()}</span>
                    {t.financial?.alert ? (
                      <span className="text-rose-400 font-bold uppercase tracking-wider">
                        RISK DETECTED ({t.financial.severity})
                      </span>
                    ) : (
                      <span className="text-emerald-400 font-medium">
                        BASELINE CLEAR
                      </span>
                    )}
                  </div>
                  <div className="font-sans leading-relaxed text-slate-100">
                    "{t.text}"
                  </div>
                  {t.financial?.reason && (
                    <div className="text-[11px] font-sans text-amber-300 mt-2 pt-2 border-t border-white/5 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                      <span>{t.financial.reason}</span>
                    </div>
                  )}
                  {t.financial?.alert && (
                    <div className="mt-2 text-[10px] font-mono text-slate-400">
                      Note: Keyword matches indicate suspicious patterns; verify via out-of-band communication before taking action.
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Live Alerts Dispatch Hub */}
        <div className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col h-80">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-200">
                Forensic Disparity & Alert Audit Log
              </h3>
            </div>
            <span className="text-[10px] font-mono text-slate-400">
              {alerts.length} In Session Buffer
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {alerts.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="w-6 h-6 text-emerald-400" />}
                title="Zero Integrity Anomalies"
                description="No synthetic video seams, vocoder distortions, or financial coercion patterns have been flagged."
                className="h-full border-none p-4"
              />
            ) : (
              alerts.map((a, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border bg-slate-950/40 border-white/5 hover:border-white/15 transition-colors"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                    <Badge
                      variant={
                        a.severity === "critical" || a.severity === "danger"
                          ? "danger"
                          : a.severity === "caution"
                          ? "warning"
                          : "safe"
                      }
                      size="sm"
                    >
                      {a.kind} • {a.severity}
                    </Badge>
                    <span className="text-slate-400">
                      {new Date(a.ts * 1000).toLocaleTimeString()}
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-white font-sans">{a.title}</h4>
                  <p className="text-[11px] text-slate-400 mt-1 leading-snug font-sans">
                    {a.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Consent Modal for Monitoring Start */}
      <Dialog
        isOpen={isConsentModalOpen}
        onClose={() => setIsConsentModalOpen(false)}
        title="Consent & Sentinel Authorization"
        description="Verify capture boundaries and choose the communication application source."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setIsConsentModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={isLoading}
              onClick={handleStartWithConsent}
              leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
            >
              Authorize & Start
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-sans text-slate-300 leading-relaxed space-y-1">
            <span className="text-white font-semibold flex items-center gap-1.5 mb-1">
              <Lock className="w-3.5 h-3.5 text-cyan-400" />
              Authorization Confirmation:
            </span>
            <p>
              By starting the Sentinel, you authorize Trustwire to sample frames from the selected window/display and capture system audio loopback via WASAPI.
            </p>
            <p className="text-slate-400 text-[11px] pt-1">
              Data remains exclusively in local system RAM and ephemeral disk storage. No raw audio or video is transmitted externally or retained past 15 minutes.
            </p>
          </div>

          <Select
            label="Capture Target"
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value)}
            options={sources.map((s) => ({
              value: s.id,
              label: `${s.name}${s.width ? ` (${s.width}x${s.height})` : ""}`,
            }))}
          />
        </div>
      </Dialog>
    </div>
  );
};
