import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Laptop,
  ShieldAlert,
  Network,
  FolderKey,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Lock,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  fetchSentinelSummary,
  fetchSentinelLogons,
  fetchSentinelProcesses,
  fetchSentinelNetwork,
  fetchSentinelPersistence,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";

type Tab = "logons" | "processes" | "network" | "persistence";

export type SentinelCollectionState =
  | "loading"
  | "error"
  | "permission_required"
  | "no_events"
  | "no_matches"
  | "populated";

export function resolveSentinelTableState(params: {
  loading: boolean;
  error: string | null;
  permissionUnavailable?: boolean;
  rawCount: number;
  filteredCount: number;
}): SentinelCollectionState {
  if (params.error && params.rawCount === 0) return "error";
  if (params.loading && params.rawCount === 0) return "loading";
  if (params.permissionUnavailable && params.rawCount === 0) return "permission_required";
  if (params.rawCount === 0) return "no_events";
  if (params.filteredCount === 0) return "no_matches";
  return "populated";
}

export function formatSentinelTimestamp(ts?: string | null): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

const TABS: Array<{ id: Tab; label: string; icon: React.ComponentType<any> }> = [
  { id: "logons", label: "Logon Timeline", icon: ShieldAlert },
  { id: "processes", label: "Processes", icon: Laptop },
  { id: "network", label: "Network Sockets", icon: Network },
  { id: "persistence", label: "Startup Persistence", icon: FolderKey },
];

const PAGE_SIZE = 25;

interface SentinelPageProps {
  initialTab?: Tab;
  autoLoad?: boolean;
}

export const SentinelPage: React.FC<SentinelPageProps> = ({
  initialTab = "logons",
  autoLoad = true,
}) => {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [summary, setSummary] = useState<any>(null);
  const [processes, setProcesses] = useState<any>(null);
  const [network, setNetwork] = useState<any>(null);
  const [persistence, setPersistence] = useState<any>(null);

  const [filter, setFilter] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [sortDesc, setSortDesc] = useState(true);
  const [page, setPage] = useState(0);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, l, p, n, pe] = await Promise.all([
        fetchSentinelSummary(),
        fetchSentinelLogons(120).catch(() => null),
        fetchSentinelProcesses(160),
        fetchSentinelNetwork(160),
        fetchSentinelPersistence(),
      ]);
      if (l?.events && s?.logons && !s.logons.events?.length) {
        s.logons.events = l.events;
      }
      setSummary(s);
      setProcesses(p);
      setNetwork(n);
      setPersistence(pe);
      setLastRefreshedAt(new Date().toLocaleTimeString());
    } catch (e: any) {
      setError(e?.message || "Failed to collect Windows host telemetry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (autoLoad) {
      refresh();
    }
  }, [autoLoad, refresh]);

  useEffect(() => {
    setPage(0);
    setExpandedKey(null);
  }, [tab, filter, flaggedOnly]);

  const logons = summary?.logons || {};
  const q = filter.trim().toLowerCase();

  const logonEvents: any[] = logons?.events || [];
  const filteredLogons = useMemo(() => {
    const list = logonEvents.filter((e) => {
      if (flaggedOnly && !(e.anomaly_flags?.length || String(e.outcome).toLowerCase().includes("fail"))) {
        return false;
      }
      if (!q) return true;
      return `${e.account || ""} ${e.event_id || ""} ${e.logon_type_label || ""} ${e.source_ip || ""} ${e.workstation || ""}`
        .toLowerCase()
        .includes(q);
    });
    return [...list].sort((a, b) => {
      const ta = String(a.timestamp_utc || "");
      const tb = String(b.timestamp_utc || "");
      return sortDesc ? tb.localeCompare(ta) : ta.localeCompare(tb);
    });
  }, [logonEvents, flaggedOnly, q, sortDesc]);

  const processList: any[] = processes?.processes || [];
  const filteredProcesses = useMemo(() => {
    const list = processList.filter((p) => {
      if (flaggedOnly && p.category !== "remote_access_tool") return false;
      if (!q) return true;
      return `${p.name || ""} ${p.parent_name || ""} ${p.pid || ""} ${p.exe || ""} ${p.username || ""}`
        .toLowerCase()
        .includes(q);
    });
    return [...list].sort((a, b) => {
      const ra = Number(a.rss_mb || 0);
      const rb = Number(b.rss_mb || 0);
      return sortDesc ? rb - ra : ra - rb;
    });
  }, [processList, flaggedOnly, q, sortDesc]);

  const networkList: any[] = network?.connections || [];
  const filteredNetwork = useMemo(() => {
    const list = networkList.filter((c) => {
      if (flaggedOnly && !c.service_tag) return false;
      if (!q) return true;
      return `${c.process_name || ""} ${c.local_addr || ""} ${c.remote_addr || ""} ${c.service_tag || ""} ${c.status || ""}`
        .toLowerCase()
        .includes(q);
    });
    return [...list].sort((a, b) => {
      const pa = String(a.process_name || "");
      const pb = String(b.process_name || "");
      return sortDesc ? pa.localeCompare(pb) : pb.localeCompare(pa);
    });
  }, [networkList, flaggedOnly, q, sortDesc]);

  const persistenceItems = useMemo(() => {
    const runs = (persistence?.run_entries || []).map((r: any, i: number) => ({
      id: `run-${i}`,
      kind: "Registry Run",
      name: r.name,
      scope: r.hive,
      detail: r.command,
    }));
    const files = (persistence?.startup_files || []).map((f: any, i: number) => ({
      id: `file-${i}`,
      kind: "Startup Folder",
      name: f.name,
      scope: "Startup",
      detail: f.directory,
    }));
    return [...runs, ...files].filter((item) => {
      if (!q) return true;
      return `${item.name} ${item.scope} ${item.detail}`.toLowerCase().includes(q);
    });
  }, [persistence, q]);

  const rawCount =
    tab === "logons"
      ? logonEvents.length
      : tab === "processes"
      ? processList.length
      : tab === "network"
      ? networkList.length
      : (persistence?.run_entries?.length || 0) + (persistence?.startup_files?.length || 0);

  const activeItems =
    tab === "logons"
      ? filteredLogons
      : tab === "processes"
      ? filteredProcesses
      : tab === "network"
      ? filteredNetwork
      : persistenceItems;

  const tableState = resolveSentinelTableState({
    loading,
    error,
    permissionUnavailable: tab === "logons" && logons?.available === false,
    rawCount,
    filteredCount: activeItems.length,
  });

  const totalPages = Math.max(1, Math.ceil(activeItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pagedItems = activeItems.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = TABS.findIndex((t) => t.id === tab);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setTab(TABS[(idx + 1) % TABS.length].id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setTab(TABS[(idx - 1 + TABS.length) % TABS.length].id);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module E • Genjutsu Sentinel"
        title="Windows Host Sentinel"
        subtitle="Read-only inspection of Windows Security Event Logs (4624–1102), active processes, sockets, and startup entries."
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

      {error && (
        <div
          role="alert"
          className="gj-card p-3.5 border-[var(--gj-crimson-solid)] bg-[var(--gj-crimson-soft)] text-xs text-[var(--gj-crimson)] flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={refresh} className="gj-btn-secondary">
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Degraded / Privilege Honesty Banner */}
      {logons && logons.available === false && (
        <div role="alert" className="gj-card p-4 border-[var(--gj-amber)] bg-[var(--gj-amber-soft)] text-xs flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-[var(--gj-amber)] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="font-bold text-[var(--gj-text)]">Windows Security Log Access Restricted (No Fabricated Events)</div>
            <div className="text-[var(--gj-text-secondary)] mt-0.5">
              {logons.degraded_reason || "Security Event Log requires elevated privileges or audit policy."}
            </div>
          </div>
        </div>
      )}

      {/* Collection State & Telemetry Summary Bar */}
      <div className="gj-card-muted px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`gj-pill ${
              error
                ? "bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]"
                : logons?.available === false
                ? "bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]"
                : summary
                ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]"
                : "bg-[var(--gj-surface)] text-[var(--gj-text-muted)] border border-[var(--gj-border)]"
            }`}
          >
            {error
              ? "Collector Error"
              : logons?.available === false
              ? "Logon Log Restricted"
              : summary
              ? "Telemetry Active"
              : loading
              ? "Collecting…"
              : "Not Collected"}
          </span>
          <span>
            <span className="text-[var(--gj-text-muted)]">Session: </span>
            <strong className="text-[var(--gj-text)]">{summary?.identity?.account_name || "Pending"}</strong>
            <span className="ml-2 text-[var(--gj-text-muted)]">
              ({logons?.sysmon_available ? "Sysmon Active" : "Security Log"})
            </span>
          </span>
          {lastRefreshedAt && (
            <span className="text-[var(--gj-text-muted)]">Updated {lastRefreshedAt}</span>
          )}
        </div>
        <div className="flex flex-wrap gap-5">
          <span>
            Logons: <strong className="text-[var(--gj-text)]">{logons?.summary?.success_count ?? "—"}</strong>
          </span>
          <span>
            Failed: <strong className="text-[var(--gj-crimson)]">{logons?.summary?.failed_count ?? "—"}</strong>
          </span>
          <span>
            Remote: <strong className="text-[var(--gj-amber)]">{logons?.summary?.remote_count ?? "—"}</strong>
          </span>
          <span>
            Processes: <strong className="text-[var(--gj-text)]">{processes?.total_count ?? "—"}</strong>
          </span>
          <span>
            External Sockets: <strong className="text-[var(--gj-text)]">{network?.summary?.external_established ?? "—"}</strong>
          </span>
        </div>
      </div>

      {/* Investigation Tables Workspace */}
      <section className="gj-hud-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Sentinel telemetry tabs"
            onKeyDown={handleTabKeyDown}
            className="flex flex-wrap gap-2"
          >
            {TABS.map((t) => {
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

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--gj-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <label htmlFor="sentinel-filter" className="visually-hidden">
                Filter telemetry
              </label>
              <input
                id="sentinel-filter"
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter account, IP, process, port..."
                className="gj-input pl-8 pr-3 py-2 text-xs min-w-[220px]"
              />
            </div>

            {tab !== "persistence" && (
              <button
                type="button"
                aria-pressed={flaggedOnly}
                onClick={() => setFlaggedOnly((v) => !v)}
                className={`gj-btn-secondary ${
                  flaggedOnly ? "border-[var(--gj-amber)] text-[var(--gj-amber)] bg-[var(--gj-amber-soft)]" : ""
                }`}
              >
                <span>{flaggedOnly ? "Flagged Only: ON" : "Flagged Only"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSortDesc((v) => !v)}
              className="gj-btn-secondary"
              title="Toggle sort order"
            >
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{sortDesc ? "Newest / High" : "Oldest / Low"}</span>
            </button>
          </div>
        </div>

        {/* Explicit Empty / Restricted / Loading States (Never a silent blank table) */}
        {tableState !== "populated" ? (
          <div className="gj-card-muted p-6 text-xs space-y-2.5">
            {tableState === "loading" && (
              <div role="status" aria-live="polite" className="flex items-center gap-2.5 font-mono text-[var(--gj-text)]">
                <span className="w-4 h-4 rounded-full border-2 border-[var(--gj-border)] border-t-[var(--gj-accent)] animate-spin" />
                <span>Querying read-only Windows host telemetry…</span>
              </div>
            )}
            {tableState === "error" && (
              <div className="flex items-center justify-between gap-3 text-[var(--gj-crimson)]">
                <span>Telemetry collection failed. No events could be loaded.</span>
                <button type="button" onClick={refresh} className="gj-btn-secondary">
                  Retry
                </button>
              </div>
            )}
            {tableState === "permission_required" && (
              <div className="space-y-1 text-[var(--gj-text-secondary)]">
                <div className="font-bold text-[var(--gj-amber)] flex items-center gap-2">
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>Security Event Log Permission Required</span>
                </div>
                <p>
                  Standard user sessions cannot read Security Event Logs (4624–1102). Run Genjutsu with appropriate audit permissions to inspect logon history, or switch to Processes, Network Sockets, or Startup Persistence.
                </p>
              </div>
            )}
            {tableState === "no_events" && (
              <div className="flex items-center gap-2 text-[var(--gj-text-muted)]">
                <CheckCircle2 className="w-4 h-4 text-[var(--gj-text-secondary)]" aria-hidden="true" />
                <span>No {tab} telemetry records collected in the current host snapshot.</span>
              </div>
            )}
            {tableState === "no_matches" && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--gj-text-secondary)]">
                <span>No {tab} records match the current filter criteria ({rawCount} total available).</span>
                <button
                  type="button"
                  onClick={() => {
                    setFilter("");
                    setFlaggedOnly(false);
                  }}
                  className="gj-btn-secondary"
                >
                  Reset Filters
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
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
                    {pagedItems.map((ev: any, i: number) => {
                      const rowKey = `logon-${safePage}-${i}`;
                      const isExpanded = expandedKey === rowKey;
                      return (
                        <React.Fragment key={rowKey}>
                          <tr
                            onClick={() => setExpandedKey(isExpanded ? null : rowKey)}
                            className="cursor-pointer"
                          >
                            <td className="font-mono font-bold text-[var(--gj-text)] tabular-nums">
                              <span className="inline-flex items-center gap-1.5">
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5 text-[var(--gj-text-muted)]" aria-hidden="true" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5 text-[var(--gj-text-muted)]" aria-hidden="true" />
                                )}
                                {ev.event_id}
                              </span>
                            </td>
                            <td className="text-[var(--gj-crimson)] font-mono">{ev.logon_type_label || "—"}</td>
                            <td className="font-semibold text-[var(--gj-text)]">{ev.account || "Unknown"}</td>
                            <td className="font-mono tabular-nums">
                              {ev.source_ip || "local"} ({ev.workstation || "—"})
                            </td>
                            <td className="font-mono text-xs tabular-nums">
                              {formatSentinelTimestamp(ev.timestamp_utc)}
                            </td>
                            <td>
                              <div className="flex flex-wrap gap-1">
                                <span
                                  className={`gj-pill ${
                                    String(ev.outcome).toLowerCase().includes("fail")
                                      ? "bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]"
                                      : "bg-[var(--gj-surface-muted)] border border-[var(--gj-border)]"
                                  }`}
                                >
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
                          {isExpanded && (
                            <tr className="bg-[var(--gj-surface-muted)]">
                              <td colSpan={6} className="p-3 font-mono text-[11px] text-[var(--gj-text-secondary)]">
                                {JSON.stringify(ev)}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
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
                    {pagedItems.map((p: any) => {
                      const rowKey = `proc-${p.pid}`;
                      const isExpanded = expandedKey === rowKey;
                      return (
                        <React.Fragment key={rowKey}>
                          <tr
                            onClick={() => setExpandedKey(isExpanded ? null : rowKey)}
                            className="cursor-pointer"
                          >
                            <td className="font-mono tabular-nums">{p.pid}</td>
                            <td className="font-bold text-[var(--gj-text)]">
                              {p.name}
                              {p.category === "remote_access_tool" && (
                                <span className="ml-2 gj-pill bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]">
                                  Remote: {p.remote_tool_tag}
                                </span>
                              )}
                            </td>
                            <td className="font-mono">{p.parent_name || "—"}</td>
                            <td className="font-mono text-xs max-w-md truncate">{p.exe || p.username || "system"}</td>
                            <td className="font-mono tabular-nums">{p.rss_mb} MB</td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-[var(--gj-surface-muted)]">
                              <td colSpan={5} className="p-3 font-mono text-[11px] text-[var(--gj-text-secondary)] break-all">
                                Executable: {p.exe || "N/A"} • User: {p.username || "system"} • Category: {p.category || "standard"}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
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
                    {pagedItems.map((c: any, idx: number) => (
                      <tr key={`net-${safePage}-${idx}`}>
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
                  {pagedItems.map((item: any) => (
                    <div key={item.id} className="gj-card-muted p-3 text-xs space-y-1">
                      <div className="font-bold flex items-center justify-between gap-2">
                        <span className="text-[var(--gj-text)]">{item.name}</span>
                        <span className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)]">
                          {item.kind} • {item.scope}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-[var(--gj-text-muted)] break-all">
                        {item.detail}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pagination Footer */}
            <div className="pt-2 border-t border-[var(--gj-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[var(--gj-text-muted)]">
              <span>
                Showing {safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, activeItems.length)} of{" "}
                {activeItems.length} {activeItems.length === 1 ? "record" : "records"}
              </span>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="gj-btn-secondary py-1 px-3 min-h-0"
                  >
                    Previous
                  </button>
                  <span>
                    Page {safePage + 1} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages - 1}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="gj-btn-secondary py-1 px-3 min-h-0"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export default SentinelPage;
