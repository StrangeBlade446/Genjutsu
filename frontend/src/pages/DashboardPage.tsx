import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  Radio,
  FileSearch,
  Activity,
  Cpu,
  Monitor,
  Volume2,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Play,
  Square,
  RefreshCw,
  AppWindow,
  ArrowRight,
  Video,
  MessageSquare,
  Lock,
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
import { AlertBanner } from "../components/ui/AlertBanner";
import { EmptyState } from "../components/ui/EmptyState";
import { Select } from "../components/ui/Select";

interface DashboardPageProps {
  status: SystemStatus | null;
  alerts: AlertItem[];
  sources: CaptureSource[];
  isConnected: boolean;
  onRefresh: () => void;
}

interface AppIntegration {
  name: string;
  category: "Video Conferencing" | "Enterprise Messaging" | "Browser Session";
  matchPattern: RegExp;
}

const SUPPORTED_APPS: AppIntegration[] = [
  { name: "Zoom", category: "Video Conferencing", matchPattern: /zoom/i },
  { name: "Microsoft Teams", category: "Video Conferencing", matchPattern: /teams/i },
  { name: "Slack", category: "Enterprise Messaging", matchPattern: /slack/i },
  { name: "Google Meet", category: "Video Conferencing", matchPattern: /meet/i },
  { name: "Webex", category: "Video Conferencing", matchPattern: /webex/i },
  { name: "Chrome / Edge Browser", category: "Browser Session", matchPattern: /chrome|edge|firefox|browser/i },
];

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
        <AlertBanner
          variant="danger"
          title="Trustwire Backend Core Offline"
          message="Local daemon is unreachable at 127.0.0.1:8765. Verify that launch.py is running. Live capture, neural inference, and event storage are paused."
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={onRefresh}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Retry Connection
            </Button>
          }
        />
      )}

      {/* Hero Protection Posture Banner */}
      <div className="bg-white p-6 lg:p-8 rounded-3xl border border-[#E4E7EC] shadow-genjutsu relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#C52B3A] flex items-center gap-1.5 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C52B3A]" />
                Security Command Dashboard
              </span>
              <span className="text-[#AEB8C3]">•</span>
              <span className="text-[11px] font-mono text-[#667085]">
                100% On-Device Air-Gap
              </span>
            </div>

            <h1 className="text-2xl font-bold font-sans tracking-tight text-[#17191D] flex items-center gap-2.5">
              {isMonitoring ? (
                <>
                  <ShieldCheck className="w-7 h-7 text-[#10B981] shrink-0" />
                  <span>Autonomous Shield Active</span>
                </>
              ) : (
                <>
                  <Shield className="w-7 h-7 text-[#AEB8C3] shrink-0" />
                  <span>Defense Shield on Standby</span>
                </>
              )}
            </h1>

            <p className="text-xs font-sans text-[#667085] leading-relaxed">
              {isMonitoring
                ? "Active optical inspection and WASAPI loopback audio discrimination engaged. Genjutsu is analyzing communications for synthetic voice cloning, face manipulation artifacts, and urgent financial coercion."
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
          <div className="mt-4">
            <AlertBanner
              variant="danger"
              title="Capture Operation Failed"
              message={actionError}
              onDismiss={() => setActionError(null)}
            />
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
          subValue="Compounding Risk Model"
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
                  <Activity className="w-4 h-4 text-[#C52B3A]" />
                  Threat Severity Breakdown
                </CardTitle>
                <CardDescription>
                  Cumulative security incidents detected during this session.
                </CardDescription>
              </div>
            </CardHeader>

            <div className="grid grid-cols-3 gap-2.5 my-3">
              <div className="p-3 rounded-2xl bg-[#FEF2F2] border border-[#C52B3A]/20 text-center">
                <div className="text-[10px] font-mono text-[#C52B3A] uppercase tracking-wider font-bold">
                  Critical
                </div>
                <div className="text-2xl font-bold font-mono text-[#991B1B] mt-1 tabular-nums">
                  {criticalCount}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#FFFBEB] border border-[#F59E0B]/20 text-center">
                <div className="text-[10px] font-mono text-[#B45309] uppercase tracking-wider font-bold">
                  Caution
                </div>
                <div className="text-2xl font-bold font-mono text-[#92400E] mt-1 tabular-nums">
                  {cautionCount}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#F8F9FA] border border-[#E4E7EC] text-center">
                <div className="text-[10px] font-mono text-[#667085] uppercase tracking-wider font-semibold">
                  Info
                </div>
                <div className="text-2xl font-bold font-mono text-[#17191D] mt-1 tabular-nums">
                  {infoCount}
                </div>
              </div>
            </div>

            <p className="text-xs text-[#667085] leading-relaxed font-sans">
              Genjutsu evaluates threat probability using multi-factor compounding logic. Alerts trigger only when visual, acoustic, or transcript indicators exceed deterministic thresholds.
            </p>
          </div>

          <div className="pt-4 border-t border-[#F2F4F7] flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#667085]">
              {alerts.length} total events recorded
            </span>
            <Link
              to="/history"
              className="text-xs font-mono text-[#C52B3A] hover:text-[#991B24] flex items-center gap-1 font-semibold"
            >
              <span>View Audit Log</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Card>

        {/* Supported Communications & Monitored Targets */}
        <Card className="lg:col-span-2 flex flex-col justify-between">
          <div>
            <CardHeader>
              <div>
                <CardTitle>
                  <AppWindow className="w-4 h-4 text-[#C52B3A]" />
                  Protected Applications & Targets
                </CardTitle>
                <CardDescription>
                  Real-time status of supported financial and communication platforms.
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={onRefresh}
                leftIcon={<RefreshCw className="w-3 h-3" />}
              >
                Refresh
              </Button>
            </CardHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
              {SUPPORTED_APPS.map((app) => {
                // Check if any active source window matches this app
                const matchingSource = sources.find((s) =>
                  app.matchPattern.test(s.name || s.title || "")
                );
                const isCurrentMonitoring =
                  isMonitoring &&
                  matchingSource &&
                  (status?.monitoring?.source_id === matchingSource.id ||
                    (typeof status?.monitoring?.source === "object" &&
                      status?.monitoring?.source?.id === matchingSource.id));

                return (
                  <div
                    key={app.name}
                    className={`p-2.5 rounded-2xl border flex items-center justify-between text-xs transition-colors ${
                      isCurrentMonitoring
                        ? "bg-[#C52B3A]/5 border-[#C52B3A]/30"
                        : matchingSource
                        ? "bg-[#F8F9FA] border-[#E4E7EC]"
                        : "bg-[#F8F9FA]/50 border-[#E4E7EC]/40 opacity-70"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate max-w-[180px]">
                      <div className="p-1.5 rounded-xl bg-white border border-[#E4E7EC] text-[#17191D] shrink-0">
                        {app.category === "Video Conferencing" ? (
                          <Video className="w-3.5 h-3.5 text-[#C52B3A]" />
                        ) : (
                          <MessageSquare className="w-3.5 h-3.5 text-[#17191D]" />
                        )}
                      </div>
                      <div className="truncate">
                        <div className="font-semibold text-[#17191D] truncate">
                          {app.name}
                        </div>
                        <div className="text-[10px] text-[#667085] font-mono">
                          {app.category}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isCurrentMonitoring ? (
                        <Badge variant="safe" size="sm" dot pulsing>
                          Active
                        </Badge>
                      ) : matchingSource ? (
                        <Badge variant="info" size="sm" dot>
                          Ready
                        </Badge>
                      ) : (
                        <Badge variant="neutral" size="sm">
                          Standby
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#F2F4F7] flex items-center justify-between text-xs font-mono text-[#667085]">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              WASAPI Loopback Audio Driver Active
            </span>
            <Link
              to="/monitor"
              className="text-[#C52B3A] hover:text-[#991B24] flex items-center gap-1 font-semibold"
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
              <ShieldAlert className="w-4 h-4 text-[#C52B3A]" />
              Recent Forensic & Fraud Incidents
            </CardTitle>
            <CardDescription>
              Chronological log of integrity disparities and social engineering alerts.
            </CardDescription>
          </div>
          <Link
            to="/history"
            className="text-xs font-mono text-[#667085] hover:text-[#17191D] flex items-center gap-1 font-semibold"
          >
            <span>Full History</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </CardHeader>

        {alerts.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-8 h-8 text-[#10B981]" />}
            title="Zero Integrity Incidents Detected"
            description="All sampled optical frames, audio waveforms, and speech transcript segments comply with authentic baseline parameters."
          />
        ) : (
          <div className="divide-y divide-[#F2F4F7]">
            {alerts.slice(0, 5).map((a, idx) => (
              <div
                key={idx}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-sans hover:bg-[#F8F9FA] px-2 rounded-xl transition-colors"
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
                    <h4 className="text-xs font-bold text-[#17191D] font-sans">
                      {a.title}
                    </h4>
                    <p className="text-[11px] text-[#667085] mt-0.5 leading-snug">
                      {a.message}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 font-mono text-[10px] text-[#667085] self-end sm:self-center">
                  {a.category && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F2F4F7] border border-[#E4E7EC] text-[#17191D] font-semibold">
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
        description="Review privacy boundaries and choose the display or window source to inspect."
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
          <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-[#E4E7EC] text-xs font-sans text-[#667085] leading-relaxed">
            <span className="text-[#17191D] font-bold flex items-center gap-1.5 mb-1">
              <Lock className="w-3.5 h-3.5 text-[#C52B3A]" />
              Zero-Cloud Privacy Guarantee:
            </span>
            Genjutsu captures screen frames and Windows WASAPI speaker loopback audio purely on-device. Diagnostic artifacts expire from memory and disk within 15 minutes. No media or telemetry is ever transmitted externally.
          </div>

          <Select
            label="Capture Target (Display / Application Window)"
            description="Select which application or desktop screen the Sentinel should monitor."
            value={selectedSourceId}
            onChange={(e) => setSelectedSourceId(e.target.value)}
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
