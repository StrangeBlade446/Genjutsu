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

interface DashboardPageProps {
  status: SystemStatus | null;
  alerts: AlertItem[];
  sources: CaptureSource[];
  isConnected: boolean;
  onRefresh: () => void;
}

const DOMAIN_ROWS = [
  {
    key: "mediaManipulationRisk",
    label: "Media Manipulation Posture",
    engine: "Vision & Echo",
    route: "/vision",
    pctFn: (d: any) => Math.round((d?.score || 0) * 100),
    textFn: (d: any) => `${Math.round((d?.score || 0) * 100)}% risk`,
    statusFn: (d: any) => d?.status || "idle",
  },
  {
    key: "behavioralConsistency",
    label: "Operator Cadence Consistency",
    engine: "Genjutsu Cadence",
    route: "/cadence",
    pctFn: (d: any) =>
      typeof d?.consistency_score === "number" ? Math.round(d.consistency_score * 100) : 0,
    textFn: (d: any) =>
      typeof d?.consistency_score === "number"
        ? `${Math.round(d.consistency_score * 100)}% match`
        : "Unenrolled",
    statusFn: (d: any) => d?.status || "not_enrolled",
  },
  {
    key: "deviceRisk",
    label: "Windows Host & Logon Posture",
    engine: "Genjutsu Sentinel",
    route: "/sentinel",
    pctFn: (d: any) => Math.round((d?.score || 0) * 100),
    textFn: (d: any) => `${Math.round((d?.score || 0) * 100)}% risk`,
    statusFn: (d: any) =>
      d?.logons_available
        ? `${d?.failed_count || 0} failed / ${d?.rdp_or_reconnect_count || 0} remote`
        : d?.status || "standby",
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
        subtitle="Real-time posture across screen & call integrity, operator behavioral cadence, Windows session logs, and DPAPI local evidence."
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

      {/* Command Strip: Windows Identity + Scoped Capture Launcher */}
      <section aria-label="Session Binding and Scoped Capture" className="gj-hud-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--gj-border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)] flex items-center justify-center border border-[var(--gj-border)]">
              <UserCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gj-text-muted)]">
                Bound Windows Profile ({core?.identity?.hostname || "local"})
              </div>
              <div className="text-sm font-bold text-[var(--gj-text)] flex items-center gap-2">
                <span>{core?.identity?.account_name || "Resolving session..."}</span>
                <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] text-[var(--gj-text-secondary)]">
                  {core?.identity?.is_local_admin ? "Elevated" : "Standard"}
                </span>
              </div>
              <div className="text-[11px] font-mono text-[var(--gj-text-muted)] truncate">
                SID {core?.identity?.user_sid || "pending"}
              </div>
            </div>
          </div>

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
            <span>{monitoringEnabled ? "Live Consent: ON" : "Live Consent: OFF (Safe Default)"}</span>
          </button>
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
              {DOMAIN_ROWS.map((row) => {
                const d = domains[row.key] || {};
                const pct = row.pctFn(d);
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => navigate(row.route)}
                    className="w-full gj-card-muted p-3.5 text-left hover:border-[var(--gj-border-strong)] transition-colors cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[var(--gj-text)]">{row.label}</div>
                        <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">
                          {row.engine} • {row.statusFn(d)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs font-bold tabular-nums text-[var(--gj-text)]">
                        <span>{row.textFn(d)}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--gj-text-muted)]" aria-hidden="true" />
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-black/40 overflow-hidden">
                      <div
                        style={{ width: `${Math.max(3, Math.min(100, pct))}%` }}
                        className={`h-full rounded-full transition-all ${
                          row.key === "behavioralConsistency"
                            ? "bg-[var(--gj-emerald)]"
                            : pct >= 55
                            ? "bg-[var(--gj-crimson-solid)]"
                            : "bg-[var(--gj-text-secondary)]"
                        }`}
                      />
                    </div>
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
              <div className="gj-card-muted p-6 text-center text-xs text-[var(--gj-text-muted)] space-y-2">
                <CheckCircle2 className="w-5 h-5 mx-auto text-[var(--gj-emerald)]" aria-hidden="true" />
                <p>No active alerts recorded. Use Vision, Echo, Cadence, or Sentinel to begin inspection.</p>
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
