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

const DOMAIN_META = [
  {
    key: "mediaManipulationRisk",
    label: "Media Manipulation Risk",
    source: "Vision & Echo",
    route: "/vision",
    valueFn: (d: any) => `${Math.round((d?.score || 0) * 100)}%`,
    subFn: (d: any) => d?.status || "idle",
  },
  {
    key: "interactionRisk",
    label: "Interaction Scam Risk",
    source: "Genjutsu Sense",
    route: "/sense",
    valueFn: (d: any) => `${Math.round((d?.score || 0) * 100)}%`,
    subFn: (d: any) => (d?.alerts_suppressed ? "analysis-only (suppressed)" : d?.status || "idle"),
  },
  {
    key: "behavioralConsistency",
    label: "Behavioral Consistency",
    source: "Genjutsu Cadence",
    route: "/cadence",
    valueFn: (d: any) =>
      typeof d?.consistency_score === "number" ? `${Math.round(d.consistency_score * 100)}%` : "Unenrolled",
    subFn: (d: any) => d?.status || "not_enrolled",
  },
  {
    key: "deviceRisk",
    label: "Device & Session Risk",
    source: "Genjutsu Sentinel",
    route: "/sentinel",
    valueFn: (d: any) => `${Math.round((d?.score || 0) * 100)}%`,
    subFn: (d: any) =>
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
      // Backend might be reconnecting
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
        title="Human Trust Command"
        subtitle="Unified multi-domain defense across media authenticity, conversation safety, behavioral cadence, Windows session integrity, and encrypted local storage."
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
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {isConnected ? "Local Core Connected" : "Reconnecting"}
          </span>
        }
        actions={
          <button
            type="button"
            onClick={() => {
              onRefresh();
              loadObservatory();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold gj-card hover:border-[var(--gj-border-strong)] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        }
      />

      {error && (
        <div className="gj-card p-3.5 border-[var(--gj-crimson)] bg-[var(--gj-crimson-soft)] text-xs font-medium text-[var(--gj-crimson)]">
          {error}
        </div>
      )}

      {/* Identity & Master Consent Control Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="gj-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)] flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gj-text-muted)]">
                  Windows Session Binding
                </div>
                <div className="text-sm font-bold text-[var(--gj-text)]">
                  {core?.identity?.account_name || "Resolving local Windows profile..."}
                </div>
              </div>
            </div>
            <span className="gj-pill bg-[var(--gj-surface-muted)] text-[var(--gj-text-secondary)]">
              {core?.identity?.is_local_admin ? "Admin" : "Standard"}
            </span>
          </div>
          <div className="text-[11px] font-mono text-[var(--gj-text-muted)] truncate">
            SID: {core?.identity?.user_sid || "pending"} • Host: {core?.identity?.hostname || "local"}
          </div>
        </div>

        <div className="gj-card p-5 lg:col-span-2 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gj-text-muted)]">
                Scoped Live Capture Control (Default OFF)
              </div>
              <p className="text-xs text-[var(--gj-text-secondary)] mt-0.5">
                {isCaptureRunning
                  ? `Capturing ${typeof status?.monitoring?.source === "object" ? status?.monitoring?.source?.title : status?.monitoring?.source || "selected source"} (${status?.active_source_scope || "scoped"})`
                  : monitoringEnabled
                  ? "Monitoring permission ON — select an allowlisted window or monitor below."
                  : "Live monitoring is OFF. Nothing is captured until you explicitly enable and pick a scope."}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleToggleMonitoringMaster}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                monitoringEnabled
                  ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)] border border-[var(--gj-emerald)]/30"
                  : "bg-[var(--gj-surface-muted)] text-[var(--gj-text-secondary)] border border-[var(--gj-border)]"
              }`}
            >
              {monitoringEnabled ? "Monitoring Permission: ON" : "Monitoring Permission: OFF"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedSourceId || sources[0]?.id || ""}
              onChange={(e) => setSelectedSourceId(e.target.value)}
              className="gj-input px-3 py-2 text-xs font-medium flex-1 min-w-[180px]"
              aria-label="Capture Source"
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.kind || "source"})
                </option>
              ))}
            </select>

            <select
              value={chosenScope}
              onChange={(e) => setChosenScope(e.target.value as SourceScope)}
              className="gj-input px-3 py-2 text-xs font-medium"
              aria-label="Monitoring Scope"
            >
              <option value="protected_communication">Protected Communication (Calls + Scam Shield)</option>
              <option value="analysis_only">Analysis Only (Media Only, No Scam Alerts)</option>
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#C52B3A] text-white cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                Stop Capture
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleStartScoped}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#17191D] text-white hover:bg-[#C52B3A] transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Start Scoped Capture
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate("/scope")}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--gj-border)] hover:border-[var(--gj-border-strong)] cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Policy Onboarding
            </button>
          </div>
        </div>
      </div>

      {/* Four Independent Shield Risk Domains (Never Blindly Averaged) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--gj-crimson)]" />
            Four Independent Security Domains
          </h2>
          <button
            type="button"
            onClick={() => navigate("/shield")}
            className="text-xs font-semibold text-[var(--gj-crimson)] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            Inspect Shield Correlations ({openIncidents} open)
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {DOMAIN_META.map((item) => {
            const d = domains[item.key] || {};
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigate(item.route)}
                className="gj-card p-4 text-left hover:border-[var(--gj-crimson)] transition-all cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--gj-text-muted)]">
                    {item.source}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--gj-text-muted)]" />
                </div>
                <div>
                  <div className="text-2xl font-extrabold tracking-tight text-[var(--gj-text)]">
                    {item.valueFn(d)}
                  </div>
                  <div className="text-xs font-semibold text-[var(--gj-text-secondary)] mt-0.5">
                    {item.label}
                  </div>
                </div>
                <div className="text-[11px] font-mono text-[var(--gj-text-muted)] uppercase">
                  Status: {item.subFn(d)}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Eight-Module Architecture Grid & Recent Incidents */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 gj-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-[var(--gj-crimson)]" />
              Genjutsu 8-Module Architecture Health
            </h2>
            <span className="text-[11px] font-mono text-[var(--gj-text-muted)]">
              Models: {status?.models?.loaded ?? 0}/{status?.models?.installed ?? 0} loaded
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.entries(core?.modules || {}).map(([name, m]) => (
              <div key={name} className="gj-card-muted p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--gj-text)]">
                    {name}
                  </div>
                  <div className="text-[11px] text-[var(--gj-text-muted)] truncate">
                    {m.message}
                  </div>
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

          <div className="pt-2 border-t border-[var(--gj-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--gj-text-muted)]">
            <div className="flex items-center gap-2">
              <Cpu className="w-3.5 h-3.5" />
              <span>
                RSS {status?.resources?.process_rss_mb ?? 0} MB • Device: {status?.resources?.device ?? "cpu"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[var(--gj-emerald)]" />
              <span>
                {status?.privacy?.dpapi_active ? "DPAPI Vault Active" : "Local Vault Active"} • Max Temp{" "}
                {Math.round((status?.privacy?.max_retention_seconds ?? 900) / 60)}m
              </span>
            </div>
          </div>
        </div>

        <div className="gj-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[var(--gj-crimson)]" />
              Recent Feed ({alerts.length})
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
            <div className="gj-card-muted p-6 text-center text-xs text-[var(--gj-text-muted)]">
              No triggered alerts yet. Use Vision, Echo, Cadence, Sentinel, or Sense to inspect inputs safely.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto gj-scroll-thin pr-1">
              {alerts.slice(0, 8).map((a, idx) => (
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
      </div>
    </div>
  );
};

export default DashboardPage;
