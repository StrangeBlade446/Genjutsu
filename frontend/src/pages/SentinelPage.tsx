import React, { useEffect, useState, useCallback } from "react";
import { Laptop, ShieldAlert, Network, FolderKey, RefreshCw, AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  fetchSentinelSummary,
  fetchSentinelProcesses,
  fetchSentinelNetwork,
  fetchSentinelPersistence,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";

type Tab = "logons" | "processes" | "network" | "persistence";

export const SentinelPage: React.FC = () => {
  const [tab, setTab] = useState<Tab>("logons");
  const [summary, setSummary] = useState<any>(null);
  const [processes, setProcesses] = useState<any>(null);
  const [network, setNetwork] = useState<any>(null);
  const [persistence, setPersistence] = useState<any>(null);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [s, p, n, pe] = await Promise.all([
        fetchSentinelSummary(),
        fetchSentinelProcesses(120),
        fetchSentinelNetwork(120),
        fetchSentinelPersistence(),
      ]);
      setSummary(s);
      setProcesses(p);
      setNetwork(n);
      setPersistence(pe);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logons = summary?.logons || {};
  const q = filter.trim().toLowerCase();

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module E • Genjutsu Sentinel"
        title="Windows Host & Security Logon Telemetry"
        subtitle="Read-only inspection of Windows Security Event Logs (4624, 4625, 4778, 4779, 1102), active process trees, network sockets, and Run/Startup persistence."
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={refresh}
            className="gj-btn-secondary"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{loading ? "Collecting Telemetry..." : "Refresh Host Telemetry"}</span>
          </button>
        }
      />

      {/* Degraded / Privilege Honesty Banner */}
      {logons && logons.available === false && (
        <div role="alert" className="gj-card p-4 border-[var(--gj-amber)] bg-[var(--gj-amber-soft)] text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[var(--gj-amber)] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="font-bold">Windows Security Log Degraded (No Fabricated Events)</div>
            <div className="text-[var(--gj-text-secondary)] mt-0.5">{logons.degraded_reason}</div>
          </div>
        </div>
      )}

      {/* Compact Telemetry Summary Bar (NOT duplicate dashboard cards) */}
      <div className="gj-card-muted px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums">
        <div>
          <span className="text-[var(--gj-text-muted)]">Session: </span>
          <span className="font-bold text-[var(--gj-text)]">{summary?.identity?.account_name || "..."}</span>
          <span className="ml-2 text-[var(--gj-text-muted)]">
            ({logons?.sysmon_available ? "Sysmon Active" : "Security Log"})
          </span>
        </div>
        <div className="flex flex-wrap gap-5">
          <span>
            Logons: <strong className="text-[var(--gj-text)]">{logons?.summary?.success_count ?? 0}</strong>
          </span>
          <span>
            Failed: <strong className="text-[var(--gj-crimson)]">{logons?.summary?.failed_count ?? 0}</strong>
          </span>
          <span>
            Remote: <strong className="text-[var(--gj-amber)]">{logons?.summary?.remote_count ?? 0}</strong>
          </span>
          <span>
            Processes: <strong className="text-[var(--gj-text)]">{processes?.total_count ?? 0}</strong>
          </span>
          <span>
            External Sockets: <strong className="text-[var(--gj-text)]">{network?.summary?.external_established ?? 0}</strong>
          </span>
        </div>
      </div>

      {/* Investigation Tables Workspace */}
      <section className="gj-hud-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Sentinel telemetry tabs" className="flex flex-wrap gap-2">
            {(
              [
                { id: "logons", label: "Logon Timeline", icon: ShieldAlert },
                { id: "processes", label: "Processes", icon: Laptop },
                { id: "network", label: "Network Sockets", icon: Network },
                { id: "persistence", label: "Startup Persistence", icon: FolderKey },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className={active ? "gj-btn-primary" : "gj-btn-secondary"}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <label htmlFor="sentinel-filter" className="visually-hidden">
            Filter telemetry
          </label>
          <input
            id="sentinel-filter"
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter account, IP, process, port..."
            className="gj-input px-3 py-2 text-xs min-w-[230px]"
          />
        </div>

        <div className="overflow-x-auto max-h-[460px] overflow-y-auto gj-scroll-thin">
          {tab === "logons" && (
            <table className="gj-table">
              <caption className="visually-hidden">Windows Security Logon Events</caption>
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  <th scope="col">Logon Type</th>
                  <th scope="col">Account</th>
                  <th scope="col">Source IP / Host</th>
                  <th scope="col">UTC Time</th>
                  <th scope="col">Outcome</th>
                </tr>
              </thead>
              <tbody>
                {(logons?.events || [])
                  .filter(
                    (e: any) =>
                      !q ||
                      `${e.account} ${e.event_id} ${e.logon_type_label} ${e.source_ip}`
                        .toLowerCase()
                        .includes(q)
                  )
                  .map((ev: any, i: number) => (
                    <tr key={i}>
                      <td className="font-mono font-bold text-[var(--gj-text)] tabular-nums">{ev.event_id}</td>
                      <td className="text-[var(--gj-crimson)] font-mono">{ev.logon_type_label}</td>
                      <td className="font-semibold text-[var(--gj-text)]">{ev.account}</td>
                      <td className="font-mono tabular-nums">{ev.source_ip} ({ev.workstation})</td>
                      <td className="font-mono text-[11px] tabular-nums">{ev.timestamp_utc}</td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)]">
                            {ev.outcome}
                          </span>
                          {(ev.anomaly_flags || []).map((flag: string) => (
                            <span key={flag} className="gj-pill bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]">
                              {flag}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {tab === "processes" && (
            <table className="gj-table">
              <caption className="visually-hidden">Active Windows Processes</caption>
              <thead>
                <tr>
                  <th scope="col">PID</th>
                  <th scope="col">Process</th>
                  <th scope="col">Parent</th>
                  <th scope="col">Executable / User</th>
                  <th scope="col">RSS</th>
                </tr>
              </thead>
              <tbody>
                {(processes?.processes || [])
                  .filter((p: any) => !q || `${p.name} ${p.parent_name} ${p.pid}`.toLowerCase().includes(q))
                  .map((p: any) => (
                    <tr key={p.pid}>
                      <td className="font-mono tabular-nums">{p.pid}</td>
                      <td className="font-bold text-[var(--gj-text)]">
                        {p.name}
                        {p.category === "remote_access_tool" && (
                          <span className="ml-2 gj-pill bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]">
                            Remote: {p.remote_tool_tag}
                          </span>
                        )}
                      </td>
                      <td className="font-mono">{p.parent_name}</td>
                      <td className="font-mono text-[11px] max-w-md truncate">{p.exe || p.username || "system"}</td>
                      <td className="font-mono tabular-nums">{p.rss_mb} MB</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {tab === "network" && (
            <table className="gj-table">
              <caption className="visually-hidden">Active Network Connections</caption>
              <thead>
                <tr>
                  <th scope="col">Process</th>
                  <th scope="col">PID</th>
                  <th scope="col">Local Address</th>
                  <th scope="col">Remote Address</th>
                  <th scope="col">State</th>
                </tr>
              </thead>
              <tbody>
                {(network?.connections || [])
                  .filter(
                    (c: any) =>
                      !q ||
                      `${c.process_name} ${c.local_addr} ${c.remote_addr} ${c.service_tag || ""}`
                        .toLowerCase()
                        .includes(q)
                  )
                  .map((c: any, idx: number) => (
                    <tr key={idx}>
                      <td className="font-bold text-[var(--gj-text)]">
                        {c.process_name}
                        {c.service_tag && (
                          <span className="ml-2 gj-pill bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]">
                            {c.service_tag}
                          </span>
                        )}
                      </td>
                      <td className="font-mono tabular-nums">{c.pid || "-"}</td>
                      <td className="font-mono tabular-nums">{c.local_addr}</td>
                      <td className="font-mono tabular-nums">{c.remote_addr}</td>
                      <td>
                        <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)]">
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {tab === "persistence" && (
            <div className="space-y-2.5">
              {(persistence?.run_entries || []).map((r: any, i: number) => (
                <div key={i} className="gj-card-muted p-3 text-xs space-y-1">
                  <div className="font-bold flex items-center justify-between">
                    <span className="text-[var(--gj-text)]">{r.name}</span>
                    <span className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)]">{r.hive}</span>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--gj-text-muted)] break-all">{r.command}</div>
                </div>
              ))}
              {(persistence?.startup_files || []).map((f: any, i: number) => (
                <div key={`sf-${i}`} className="gj-card-muted p-3 text-xs flex items-center justify-between">
                  <span className="font-bold text-[var(--gj-text)]">{f.name}</span>
                  <span className="text-[11px] font-mono text-[var(--gj-text-muted)]">{f.directory}</span>
                </div>
              ))}
              {(persistence?.run_entries || []).length === 0 && (persistence?.startup_files || []).length === 0 && (
                <div className="text-xs text-[var(--gj-text-muted)] flex items-center gap-2 p-3">
                  <CheckCircle2 className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
                  <span>No user Run entries discovered.</span>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default SentinelPage;
