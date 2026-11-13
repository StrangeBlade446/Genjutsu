import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  Radio,
  FileSearch,
  Zap,
  Activity,
  Cpu,
  Monitor,
  Volume2,
  HardDrive,
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  Play,
  Square,
  RefreshCw,
  AppWindow,
  ArrowRight,
  Server,
} from "lucide-react";
import {
  SystemStatus,
  AlertItem,
  CaptureSource,
  startMonitor,
  stopMonitor,
} from "../services/api";
import { MetricCard } from "../components/MetricCard";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { Dialog } from "../components/ui/Dialog";

interface DashboardPageProps {
  status: SystemStatus | null;
  alerts: AlertItem[];
  sources: CaptureSource[];
  isConnected: boolean;
  onRefresh: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  status,
  alerts,
  sources,
  isConnected,
  onRefresh,
}) => {
  const navigate = useNavigate();
  const [isConsentOpen, setIsConsentOpen] = useState(false);
  const [selectedSourceId, setSelectedSourceId] = useState<string>("");
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isMonitoring = Boolean(status?.monitoring?.active);
  const videoStatus = status?.live_status?.video || "idle";
  const audioStatus = status?.live_status?.audio || "idle";
  const financialStatus = status?.live_status?.financial || "idle";

  // Calculate severity statistics from alerts
  const criticalCount = alerts.filter(
    (a) => a.severity === "critical" || a.severity === "danger"
  ).length;
  const cautionCount = alerts.filter((a) => a.severity === "caution").length;
  const infoCount = alerts.filter((a) => a.severity === "info").length;

  const handleStartCapture = async () => {
    const targetSource = selectedSourceId || (sources[0]?.id || "monitor:0");
    setIsActionLoading(true);
    setActionError(null);
    try {
      await startMonitor(targetSource);
      setIsConsentOpen(false);
      onRefresh();
      navigate("/monitor");
    } catch (err: any) {
      setActionError(err.message || "Failed to start capture");
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleStopCapture = async () => {
    setIsActionLoading(true);
    setActionError(null);
    try {
      await stopMonitor();
      onRefresh();
    } catch (err: any) {
      setActionError(err.message || "Failed to stop capture");
    } finally {
      setIsActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Offline / Reconnecting Banner */}
      {!isConnected && (
        <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/50 text-rose-300 text-xs font-mono flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              Trustwire backend core offline at 127.0.0.1:8765. Real-time inference paused.
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={onRefresh}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Retry Connection
          </Button>
        </div>
      )}

      {/* Hero Protection Posture Banner */}
      <div className="glass-panel p-5 lg:p-6 rounded-2xl border border-white/10 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                Security Command Dashboard
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] font-mono text-slate-400">
                Local-Only Air-Gap
              </span>
            </div>

            <h1 className="text-2xl font-bold font-sans tracking-tight text-white flex items-center gap-2.5">
              {isMonitoring ? (
                <>
                  <ShieldCheck className="w-7 h-7 text-emerald-400" />
                  <span>Autonomous Shield Active</span>
                </>
              ) : (
                <>
                  <Shield className="w-7 h-7 text-slate-400" />
                  <span>Defense Shield on Standby</span>
                </>
              )}
            </h1>

            <p className="text-xs font-sans text-slate-300 leading-relaxed">
              {isMonitoring
                ? "Active optical inspection and WASAPI loopback audio discrimination engaged. Analyzing communication media for neural vocoder synthesis, GAN boundary warping, and financial coercion vectors."
                : "Continuous protection is paused. Engage the Live Sentinel to begin real-time optical frame analysis and audio loopback verification on financial communications."}
            </p>
          </div>

          {/* Master Action Trigger */}
          <div className="flex flex-wrap items-center gap-3">
            {isMonitoring ? (
              <Button
                variant="danger"
                size="lg"
                isLoading={isActionLoading}
                onClick={handleStopCapture}
                leftIcon={<Square className="w-4 h-4 fill-current" />}
              >
                Disengage Shield
              </Button>
            ) : (
              <Button
                variant="primary"
                size="lg"
                disabled={!isConnected}
                onClick={() => {
                  setSelectedSourceId(sources[0]?.id || "monitor:0");
                  setIsConsentOpen(true);
                }}
                leftIcon={<Play className="w-4 h-4 fill-current" />}
              >
                Engage Sentinel Shield
              </Button>
            )}

            <Button
              variant="secondary"
              size="lg"
              onClick={() => navigate("/analyze")}
              leftIcon={<FileSearch className="w-4 h-4" />}
            >
              Inspect File
            </Button>
          </div>
        </div>

        {actionError && (
          <div className="mt-4 p-3 rounded-lg bg-rose-950/60 border border-rose-500/50 text-xs font-mono text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}
      </div>

      {/* 4-Card Primary Telemetry Grid */}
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
              : "STANDBY"
          }
          subValue={isMonitoring ? "1.0 FPS GDI Sampling" : "MSS Engine Idle"}
          badge={
            videoStatus === "concerning_evidence"
              ? "ALERT"
              : isMonitoring
              ? "ACTIVE"
              : "IDLE"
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
              : "STANDBY"
          }
          subValue={isMonitoring ? "16 kHz Loopback" : "WASAPI Idle"}
          badge={
            audioStatus === "concerning_evidence"
              ? "ALERT"
              : isMonitoring
              ? "ACTIVE"
              : "IDLE"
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
          title="Financial Scam NLP"
          value={
            financialStatus === "danger"
              ? "CRITICAL"
              : financialStatus === "caution"
              ? "ELEVATED"
              : isMonitoring
              ? "NORMAL"
              : "STANDBY"
          }
          subValue="Compounding Multiplier"
          badge={
            financialStatus === "danger"
              ? "DANGER"
              : financialStatus === "caution"
              ? "CAUTION"
              : isMonitoring
              ? "NORMAL"
              : "IDLE"
          }
          badgeColor={
            financialStatus === "danger"
              ? "rose"
              : financialStatus === "caution"
              ? "amber"
              : isMonitoring
              ? "emerald"
              : "zinc"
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

      {/* Middle Section: Severity Summary & Supported Applications */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Threat Severity Breakdown Card */}
        <Card className="flex flex-col justify-between">
          <div>
            <CardHeader>
              <div>
                <CardTitle>
                  <Activity className="w-4 h-4 text-cyan-400" />
                  Threat Severity Breakdown
                </CardTitle>
                <CardDescription>
                  Cumulative incidents logged during the active session.
                </CardDescription>
              </div>
            </CardHeader>

            <div className="grid grid-cols-3 gap-2.5 my-3">
              <div className="p-3 rounded-lg bg-rose-950/25 border border-rose-500/30 text-center">
                <div className="text-[10px] font-mono text-rose-300 uppercase">
                  Critical
                </div>
                <div className="text-2xl font-bold font-mono text-rose-400 mt-1">
                  {criticalCount}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-amber-950/25 border border-amber-500/30 text-center">
                <div className="text-[10px] font-mono text-amber-300 uppercase">
                  Caution
                </div>
                <div className="text-2xl font-bold font-mono text-amber-300 mt-1">
                  {cautionCount}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-white/5 text-center">
                <div className="text-[10px] font-mono text-slate-400 uppercase">
                  Info
                </div>
                <div className="text-2xl font-bold font-mono text-slate-300 mt-1">
                  {infoCount}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Trustwire evaluates threat probability using non-linear compounding logic. Alerts are triggered only when visual, acoustic, or semantic indicators exceed confidence thresholds.
            </p>
          </div>

          <div className="pt-4 border-t border-white/5 flex items-center justify-between">
            <span className="text-[11px] font-mono text-slate-500">
              {alerts.length} total events in SQLite
            </span>
            <Link
              to="/history"
              className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-medium"
            >
              <span>View Audit Log</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Card>

        {/* Capture Sources & Connected Applications */}
        <Card className="lg:col-span-2 flex flex-col justify-between">
          <div>
            <CardHeader>
              <div>
                <CardTitle>
                  <AppWindow className="w-4 h-4 text-cyan-400" />
                  Monitored Windows & Applications
                </CardTitle>
                <CardDescription>
                  Available communication clients and displays enumerated via Windows API.
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={onRefresh}
                leftIcon={<RefreshCw className="w-3 h-3" />}
              >
                Scan
              </Button>
            </CardHeader>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {sources.length === 0 ? (
                <div className="p-6 text-center text-xs font-mono text-slate-500">
                  No active application windows detected. Primary display will be used as default.
                </div>
              ) : (
                sources.slice(0, 6).map((src) => {
                  const isCurrent =
                    status?.monitoring?.source_id === src.id ||
                    (typeof status?.monitoring?.source === "object" &&
                      status?.monitoring?.source?.id === src.id);

                  return (
                    <div
                      key={src.id}
                      className={`p-2.5 rounded-lg border flex items-center justify-between text-xs font-mono transition-colors ${
                        isCurrent
                          ? "bg-cyan-500/10 border-cyan-500/40 text-cyan-300"
                          : "bg-slate-950/40 border-white/5 text-slate-300 hover:border-white/10"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate max-w-md">
                        {src.kind === "window" ? (
                          <AppWindow className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <Monitor className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className="truncate">{src.name}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {src.width && src.height && (
                          <span className="text-[10px] text-slate-500 hidden sm:inline">
                            {src.width}x{src.height}
                          </span>
                        )}
                        <Badge
                          variant={isCurrent ? "safe" : "neutral"}
                          size="sm"
                        >
                          {isCurrent ? "Active Source" : src.kind || "Ready"}
                        </Badge>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-white/5 flex items-center justify-between text-xs font-mono text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              WASAPI Loopback Audio Driver Ready
            </span>
            <Link
              to="/monitor"
              className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
            >
              <span>Sentinel HUD</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Card>
      </div>

      {/* Bottom Section: Recent Incident Stream */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              Recent Forensic & Fraud Incidents
            </CardTitle>
            <CardDescription>
              Chronological log of integrity disparities and social engineering alerts.
            </CardDescription>
          </div>
          <Link
            to="/history"
            className="text-xs font-mono text-slate-400 hover:text-white flex items-center gap-1"
          >
            <span>Full History</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </CardHeader>

        {alerts.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center font-mono text-xs text-slate-500">
            <CheckCircle className="w-8 h-8 text-emerald-500/40 mb-2" />
            <div className="text-slate-300 font-medium">ZERO INCIDENTS DETECTED</div>
            <div className="text-[11px] text-slate-500 mt-1 max-w-sm">
              All monitored optical frames, audio waveforms, and speech transcripts adhere to authentic baseline parameters.
            </div>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {alerts.slice(0, 5).map((a, idx) => (
              <div
                key={idx}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-sans hover:bg-white/[0.02] px-2 rounded transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">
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
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-white font-sans">
                      {a.title}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      {a.message}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 font-mono text-[10px] text-slate-500 self-end sm:self-center">
                  {a.category && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-white/5 text-slate-400">
                      {a.category}
                    </span>
                  )}
                  <span>{new Date(a.ts * 1000).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Consent Modal for Monitoring Start */}
      <Dialog
        isOpen={isConsentOpen}
        onClose={() => setIsConsentOpen(false)}
        title="Authorize Capture & Defense Sentinel"
        description="Review privacy boundaries and select the application source to monitor."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setIsConsentOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={isActionLoading}
              onClick={handleStartCapture}
              leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
            >
              Confirm & Engage Shield
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-slate-950 border border-white/10 text-xs font-sans text-slate-300 leading-relaxed">
            <span className="text-white font-semibold block mb-1">
              Zero-Cloud Privacy Guarantee:
            </span>
            Trustwire samples screen pixels and Windows WASAPI speaker loopback audio purely on-device. Diagnostic artifacts expire from memory and disk within 15 minutes. No media is ever transmitted over the network.
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-300 uppercase mb-1.5">
              Select Capture Source:
            </label>
            <select
              value={selectedSourceId}
              onChange={(e) => setSelectedSourceId(e.target.value)}
              className="w-full bg-slate-950 border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white outline-none focus:border-cyan-400 transition-colors"
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
