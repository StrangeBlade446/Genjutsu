import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  ShieldAlert,
  Play,
  Square,
  SlidersHorizontal,
  UserCheck,
  Activity,
  Cpu,
  Lock,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Wifi,
  WifiOff,
  ChevronDown,
  ChevronRight,
  Eye,
  AudioWaveform,
  Keyboard,
  Shield,
} from "lucide-react";
import {
  AlertItem,
  CaptureSource,
  CoreStatus,
  SourceScope,
  SystemStatus,
  fetchCoreStatus,
  fetchShieldDomains,
  setMonitoringEnabled,
  startScopedMonitor,
  stopMonitor,
  triggerEmergencyStop,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";
import {
  resolveBehavioralPosture,
  resolveDevicePosture,
  resolveMediaPosture,
  toneClasses,
} from "../utils/securityReadiness";

interface DashboardPageProps {
  status: SystemStatus | null;
  alerts: AlertItem[];
  sources: CaptureSource[];
  isConnected: boolean;
  onRefresh: () => void;
}

export interface ObservatorySummary {
  headline: string;
  subline: string;
  tone: "safe" | "info" | "warning" | "danger";
  nextLabel: string;
  nextRoute: string;
}

export function deriveObservatorySummary(
  status: SystemStatus | null,
  core: CoreStatus | null,
  openIncidents: number
): ObservatorySummary {
  const isCaptureRunning = Boolean(status?.monitoring?.active);
  const monitoringEnabled = Boolean(core?.monitoring_enabled ?? status?.monitoring_enabled);
  const loadedModels = status?.models?.loaded ?? 0;
  const installedModels = status?.models?.installed ?? 0;

  if (status?.monitoring?.last_error) {
    return {
      headline: "Capture pipeline error detected",
      subline: status.monitoring.last_error,
      tone: "danger",
      nextLabel: "Inspect Scope",
      nextRoute: "/scope",
    };
  }

  if (openIncidents > 0) {
    return {
      headline: `${openIncidents} open security ${openIncidents === 1 ? "incident" : "incidents"} requiring triage`,
      subline: "Review correlated evidence and apply reversible operator actions in Shield.",
      tone: "danger",
      nextLabel: "Triage in Shield",
      nextRoute: "/shield",
    };
  }

  if (isCaptureRunning) {
    if (loadedModels === 0) {
      return {
        headline: "Live capture active, but detectors are not loaded",
        subline: "Frames or audio are captured without loaded local AI weights.",
        tone: "warning",
        nextLabel: "Load Detectors",
        nextRoute: "/settings",
      };
    }
    return {
      headline: "Live scoped monitoring active",
      subline: `Capturing ${status?.active_source_scope || "scoped source"} with ${loadedModels}/${installedModels} detectors loaded.`,
      tone: "safe",
      nextLabel: "View Live Vision",
      nextRoute: "/vision",
    };
  }

  if (installedModels === 0) {
    return {
      headline: "Local detectors not configured",
      subline: "Install or verify local AI model weights before running automated detection.",
      tone: "warning",
      nextLabel: "Configure Models",
      nextRoute: "/settings",
    };
  }

  if (!monitoringEnabled) {
    return {
      headline: "Live monitoring paused (safe default)",
      subline: "No screen or call audio is captured until you grant live consent or run offline forensics.",
      tone: "info",
      nextLabel: "Configure Scope",
      nextRoute: "/scope",
    };
  }

  return {
    headline: "System ready — awaiting scoped capture",
    subline: `${loadedModels}/${installedModels} detectors loaded and live consent enabled. Select a source below to begin.`,
    tone: "info",
    nextLabel: "Open Vision",
    nextRoute: "/vision",
  };
}

const DOMAIN_CONFIGS = [
  {
    key: "mediaManipulationRisk",
    label: "Media Manipulation Posture",
    engine: "Vision & Echo",
    route: "/vision",
    resolve: (d: any, status: SystemStatus | null) => resolveMediaPosture(d, status),
  },
  {
    key: "behavioralConsistency",
    label: "Operator Cadence Consistency",
    engine: "Genjutsu Cadence",
    route: "/cadence",
    resolve: (d: any) => resolveBehavioralPosture(d),
  },
  {
    key: "deviceRisk",
    label: "Windows Host & Logon Posture",
    engine: "Genjutsu Sentinel",
    route: "/sentinel",
    resolve: (d: any) => resolveDevicePosture(d),
  },
];

export const DashboardPage: React.FC<DashboardPageProps> = ({
  status,
  alerts,
  sources,
  isConnected,
  onRefresh,
}) => {
  const navigate = useNavigate();
  const [core, setCore] = useState<CoreStatus | null>(null);
  const [domains, setDomains] = useState<Record<string, any>>({});
  const [openIncidents, setOpenIncidents] = useState(0);
  const [selectedSourceId, setSelectedSourceId] = useState("");
  const [chosenScope, setChosenScope] = useState<SourceScope>("protected_communication");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showIdentityDetails, setShowIdentityDetails] = useState(false);

  const loadObservatory = useCallback(async () => {
    try {
      const [c, sh] = await Promise.all([fetchCoreStatus(), fetchShieldDomains()]);
      setCore(c);
      setDomains(sh.domains || {});
      setOpenIncidents(sh.open_incidents_count || 0);
    } catch {
      // Backend reconnecting
    }
  }, []);

  useEffect(() => {
    loadObservatory();
    const t = setInterval(loadObservatory, 5000);
    return () => clearInterval(t);
  }, [loadObservatory]);

  const isCaptureRunning = Boolean(status?.monitoring?.active);
  const monitoringEnabled = Boolean(core?.monitoring_enabled ?? status?.monitoring_enabled);
  const summary = deriveObservatorySummary(status, core, openIncidents);

  const handleToggleMonitoringMaster = async () => {
    setBusy(true);
    setError(null);
    try {
      await setMonitoringEnabled(!monitoringEnabled);
      await loadObservatory();
      onRefresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleStartScoped = async () => {
    setBusy(true);
    setError(null);
    try {
      const src = selectedSourceId || sources[0]?.id || "monitor:0";
      await startScopedMonitor({
        sourceId: src,
        scope: chosenScope,
        enableMonitoring: true,
      });
      await loadObservatory();
      onRefresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleEmergencyStop = async () => {
    setBusy(true);
    setError(null);
    try {
      await triggerEmergencyStop();
      await loadObservatory();
      onRefresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Security Observatory"
        title="Operational Trust Console"
        subtitle="Real-time integrity across screen, call audio, behavioral cadence, and Windows host telemetry."
        monitoringActive={isCaptureRunning || monitoringEnabled}
        onEmergencyStop={handleEmergencyStop}
        badge={
          <span
            className={`gj-pill ${
              isConnected
                ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]"
                : "bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]"
            }`}
          >
            {isConnected ? (
              <Wifi className="w-3 h-3" aria-hidden="true" />
            ) : (
              <WifiOff className="w-3 h-3" aria-hidden="true" />
            )}
            <span>{isConnected ? "Local Core Online" : "Reconnecting"}</span>
          </span>
        }
        actions={
          <button
            type="button"
            onClick={() => {
              onRefresh();
              loadObservatory();
            }}
            className="gj-btn-secondary"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      {error && (
        <div
          role="alert"
          className="gj-card p-3.5 border-[var(--gj-crimson-solid)] bg-[var(--gj-crimson-soft)] text-xs font-medium text-[var(--gj-crimson)] flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Operational Posture Strip: Live Status, Readiness, Next Action, & Scoped Capture */}
      <section aria-label="Operational Posture and Scoped Capture" className="gj-hud-panel p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--gj-border-subtle)]">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`gj-pill ${toneClasses(summary.tone)}`}>
                {isCaptureRunning ? "Monitoring Active" : monitoringEnabled ? "Consent Enabled" : "Safe Idle"}
              </span>
              <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] text-[var(--gj-text-secondary)]">
                Detectors {status?.models?.loaded ?? 0}/{status?.models?.installed ?? 0}
              </span>
              <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] text-[var(--gj-text-secondary)]">
                Incidents {openIncidents}
              </span>
            </div>
            <h2 className="text-base font-bold text-[var(--gj-text)] tracking-tight">
              {summary.headline}
            </h2>
            <p className="text-xs text-[var(--gj-text-secondary)] leading-relaxed">
              {summary.subline}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3 text-[11px] font-mono text-[var(--gj-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[var(--gj-crimson)]" aria-hidden="true" />
                <span>{core?.identity?.account_name || "Local session"}</span>
                <span>({core?.identity?.is_local_admin ? "Elevated" : "Standard"})</span>
              </span>
              <button
                type="button"
                aria-expanded={showIdentityDetails}
                onClick={() => setShowIdentityDetails((v) => !v)}
                className="inline-flex items-center gap-1 text-[var(--gj-text-secondary)] hover:text-[var(--gj-text)] underline-offset-2 hover:underline cursor-pointer"
              >
                {showIdentityDetails ? (
                  <ChevronDown className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3 h-3" aria-hidden="true" />
                )}
                <span>Session details</span>
              </button>
            </div>
            {showIdentityDetails && (
              <div className="gj-card-muted px-3 py-2 text-[11px] font-mono text-[var(--gj-text-muted)] flex flex-wrap gap-x-4 gap-y-1">
                <span>Host: {core?.identity?.hostname || "local"}</span>
                <span>SID: {core?.identity?.user_sid || "pending"}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate(summary.nextRoute)}
              className="gj-btn-secondary"
            >
              <span>{summary.nextLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={busy}
              aria-pressed={monitoringEnabled}
              onClick={handleToggleMonitoringMaster}
              className={`gj-btn-secondary ${
                monitoringEnabled
                  ? "border-[var(--gj-emerald)] text-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)]"
                  : ""
              }`}
            >
              {monitoringEnabled ? (
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{monitoringEnabled ? "Live Consent: ON" : "Live Consent: OFF"}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="dash-source" className="visually-hidden">
            Capture Source
          </label>
          <select
            id="dash-source"
            value={selectedSourceId || sources[0]?.id || ""}
            onChange={(e) => setSelectedSourceId(e.target.value)}
            className="gj-input px-3 py-2 text-xs font-medium flex-1 min-w-[200px]"
          >
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.kind || "source"})
              </option>
            ))}
          </select>

          <label htmlFor="dash-scope" className="visually-hidden">
            Monitoring Scope
          </label>
          <select
            id="dash-scope"
            value={chosenScope}
            onChange={(e) => setChosenScope(e.target.value as SourceScope)}
            className="gj-input px-3 py-2 text-xs font-medium"
          >
            <option value="protected_communication">Protected Communication</option>
            <option value="analysis_only">Analysis Only</option>
          </select>

          {isCaptureRunning ? (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await stopMonitor();
                await loadObservatory();
                onRefresh();
                setBusy(false);
              }}
              className="gj-btn-primary"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Stop Capture</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleStartScoped}
              className="gj-btn-primary"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start Scoped Capture</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate("/scope")}
            className="gj-btn-secondary"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Per-App Scope</span>
          </button>
        </div>
      </section>

      {/* Asymmetric Main Split: Left 7 cols (Domains + Subsystem Matrix), Right 5 cols (Live Stream) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          {/* Independent Domain Posture Strips */}
          <section className="gj-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-tight flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
                Independent Security Domains
              </h2>
              <button
                type="button"
                onClick={() => navigate("/shield")}
                className="text-xs font-semibold text-[var(--gj-crimson)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Shield Triage ({openIncidents} open)</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3">
              {DOMAIN_CONFIGS.map((row) => {
                const d = domains[row.key];
                const assessment = row.resolve(d, status);
                const barWidth = assessment.percentage !== null ? Math.max(4, Math.min(100, assessment.percentage)) : 0;
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => navigate(row.route)}
                    className="w-full gj-card-muted p-3.5 text-left hover:border-[var(--gj-border-strong)] transition-colors cursor-pointer space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-[var(--gj-text)]">{row.label}</span>
                          <span className={`gj-pill ${toneClasses(assessment.tone)}`}>
                            {assessment.badgeLabel}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">
                          {row.engine} • {assessment.detailText}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs font-bold tabular-nums text-[var(--gj-text)] shrink-0">
                        <span>{assessment.valueLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--gj-text-muted)]" aria-hidden="true" />
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-black/40 overflow-hidden">
                      <div
                        style={{ width: `${barWidth}%` }}
                        className={`h-full rounded-full transition-all ${
                          assessment.tone === "safe"
                            ? "bg-[var(--gj-emerald)]"
                            : assessment.tone === "danger"
                            ? "bg-[var(--gj-crimson-solid)]"
                            : assessment.tone === "warning"
                            ? "bg-[var(--gj-amber)]"
                            : "bg-[var(--gj-text-secondary)]"
                        }`}
                      />
                    </div>
                    {assessment.nextAction && (
                      <div className="text-[11px] text-[var(--gj-text-muted)]">
                        Next: {assessment.nextAction}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Core Subsystem Matrix */}
          <section className="gj-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Activity className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
                Core Subsystem Status
              </h2>
              <span className="text-[11px] font-mono tabular-nums text-[var(--gj-text-muted)]">
                Models {status?.models?.loaded ?? 0}/{status?.models?.installed ?? 0} loaded
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.entries(core?.modules || {}).map(([name, m]) => (
                <div key={name} className="gj-card-muted p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--gj-text)]">
                      {name}
                    </div>
                    <div className="text-[11px] text-[var(--gj-text-muted)] truncate">{m.message}</div>
                  </div>
                  <span
                    className={`gj-pill shrink-0 ${
                      m.status === "active"
                        ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]"
                        : m.status === "degraded" || m.status === "error"
                        ? "bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]"
                        : "bg-[var(--gj-surface)] text-[var(--gj-text-muted)] border border-[var(--gj-border)]"
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[var(--gj-border-subtle)] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono tabular-nums text-[var(--gj-text-muted)]">
              <span className="flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                RSS {status?.resources?.process_rss_mb ?? 0} MB • {status?.resources?.device ?? "cpu"}
              </span>
              <span className="flex items-center gap-1.5 text-[var(--gj-emerald)]">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                {status?.privacy?.dpapi_active ? "DPAPI Vault Active" : "Local Vault"} • TTL{" "}
                {Math.round((status?.privacy?.max_retention_seconds ?? 900) / 60)}m
              </span>
            </div>
          </section>
        </div>

        {/* Live Alert Feed */}
        <section className="lg:col-span-5 gj-card p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
                Live Alert Stream ({alerts.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate("/vault")}
                className="text-xs font-semibold text-[var(--gj-crimson)] hover:underline cursor-pointer"
              >
                Open Vault
              </button>
            </div>

            {alerts.length === 0 ? (
              <div className="gj-card-muted p-5 text-xs text-[var(--gj-text-secondary)] space-y-3">
                <div className="flex items-center gap-2 font-bold text-[var(--gj-text)]">
                  <Shield className="w-4 h-4 text-[var(--gj-text-muted)]" aria-hidden="true" />
                  <span>No Recent Alerts or Evidence</span>
                </div>
                <p className="text-[11px] text-[var(--gj-text-muted)] leading-relaxed">
                  {isCaptureRunning
                    ? "Live capture is running; no anomalies have been flagged yet."
                    : "No live capture or forensic scan has emitted alerts in this session."}
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate("/vision")}
                    className="gj-btn-secondary justify-start"
                  >
                    <Eye className="w-3.5 h-3.5 text-[var(--gj-crimson)]" aria-hidden="true" />
                    <span>Inspect Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/echo")}
                    className="gj-btn-secondary justify-start"
                  >
                    <AudioWaveform className="w-3.5 h-3.5 text-[var(--gj-crimson)]" aria-hidden="true" />
                    <span>Inspect Audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/cadence")}
                    className="gj-btn-secondary justify-start"
                  >
                    <Keyboard className="w-3.5 h-3.5 text-[var(--gj-crimson)]" aria-hidden="true" />
                    <span>Verify Cadence</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/sentinel")}
                    className="gj-btn-secondary justify-start"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--gj-crimson)]" aria-hidden="true" />
                    <span>Scan Host</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto gj-scroll-thin pr-1">
                {alerts.slice(0, 10).map((a, idx) => (
                  <div key={idx} className="gj-card-muted p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--gj-text)] truncate">{a.title}</span>
                      <span className="gj-pill bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]">
                        {a.severity}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--gj-text-secondary)] line-clamp-2">{a.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default DashboardPage;
