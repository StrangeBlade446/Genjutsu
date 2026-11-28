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
        title="Windows Logon & Host Telemetry"
        subtitle="Strictly read-only visibility into real Windows Security Event Log sessions (4624, 4625, 4778, 4779, 1102), active processes, network sockets, and startup entries."
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={refresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold gj-card hover:border-[var(--gj-border-strong)] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Collecting Host State..." : "Refresh Host Telemetry"}
          </button>
        }
      />

      {/* Degraded / Privilege Honesty Banner */}
      {logons && logons.available === false && (
        <div className="gj-card p-4 border-[var(--gj-amber)] bg-[var(--gj-amber-soft)] text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[var(--gj-amber)] shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Windows Security Log Degraded (No Fabricated Events)</div>
            <div className="text-[var(--gj-text-secondary)] mt-0.5">{logons.degraded_reason}</div>
          </div>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="gj-card p-4">
          <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">Windows Session</div>
          <div className="text-sm font-bold mt-1 truncate">{summary?.identity?.account_name || "..."}</div>
          <div className="text-[11px] font-mono text-[var(--gj-text-muted)] mt-1">
            {logons?.sysmon_available ? "Sysmon Active" : "Security Log Only"}
          </div>
        </div>
        <div className="gj-card p-4">
          <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">Logons / Failed / Remote</div>
          <div className="text-lg font-extrabold mt-1">
            {logons?.summary?.success_count ?? 0} / {logons?.summary?.failed_count ?? 0} /{" "}
            {logons?.summary?.remote_count ?? 0}
          </div>
          <div className="text-[11px] text-[var(--gj-text-muted)]">Real Security Event IDs</div>
        </div>
        <div className="gj-card p-4">
          <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">Processes / Remote Tools</div>
          <div className="text-lg font-extrabold mt-1">
            {processes?.total_count ?? 0} / {processes?.remote_tools_count ?? 0}
          </div>
          <div className="text-[11px] text-[var(--gj-text-muted)]">Read-only psutil scan</div>
        </div>
        <div className="gj-card p-4">
          <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">Sockets / Run Entries</div>
          <div className="text-lg font-extrabold mt-1">
            {network?.summary?.external_established ?? 0} ext /{" "}
            {persistence?.summary?.run_entries_count ?? 0} run
          </div>
          <div className="text-[11px] text-[var(--gj-text-muted)]">Zero automatic termination</div>
        </div>
      </div>

      {/* Tabs + Search Filter */}
      <section className="gj-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "logons", label: "Logon Timeline", icon: ShieldAlert },
                { id: "processes", label: "Processes", icon: Laptop },
                { id: "network", label: "Network Sockets", icon: Network },
                { id: "persistence", label: "Startup Persistence", icon: FolderKey },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    tab === t.id
                      ? "bg-[#17191D] text-white"
                      : "gj-card-muted text-[var(--gj-text-secondary)] hover:text-[var(--gj-text)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter by account, IP, process, port..."
            className="gj-input px-3 py-1.5 text-xs min-w-[220px]"
          />
        </div>

        {tab === "logons" && (
          <div className="space-y-2 max-h-[420px] overflow-y-auto gj-scroll-thin">
            {(logons?.events || [])
              .filter(
                (e: any) =>
                  !q ||
                  `${e.account} ${e.event_id} ${e.logon_type_label} ${e.source_ip}`.toLowerCase().includes(q)
              )
              .map((ev: any, i: number) => (
                <div key={i} className="gj-card-muted p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold flex items-center gap-2">
                      <span>Event {ev.event_id}</span>
                      <span className="font-mono text-[11px] text-[var(--gj-crimson)]">
                        {ev.logon_type_label}
                      </span>
                      <span>• {ev.account}</span>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">
                      {ev.timestamp_utc} • IP: {ev.source_ip} • Host: {ev.workstation}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(ev.anomaly_flags || []).map((flag: string) => (
                      <span key={flag} className="gj-pill bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]">
                        {flag}
                      </span>
                    ))}
                    <span className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)]">
                      {ev.outcome}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        )}

        {tab === "processes" && (
          <div className="space-y-2 max-h-[420px] overflow-y-auto gj-scroll-thin">
            {(processes?.processes || [])
              .filter((p: any) => !q || `${p.name} ${p.parent_name} ${p.pid}`.toLowerCase().includes(q))
              .map((p: any) => (
                <div key={p.pid} className="gj-card-muted p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold">
                      {p.name} <span className="font-mono text-[11px] text-[var(--gj-text-muted)]">PID {p.pid} (parent {p.parent_name})</span>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--gj-text-muted)] truncate max-w-xl">
                      {p.exe || p.username || "system"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {p.category === "remote_access_tool" && (
                      <span className="gj-pill bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]">
                        Remote tool: {p.remote_tool_tag}
                      </span>
                    )}
                    <span className="font-mono text-[11px]">{p.rss_mb} MB</span>
                  </div>
                </div>
              ))}
          </div>
        )}

        {tab === "network" && (
          <div className="space-y-2 max-h-[420px] overflow-y-auto gj-scroll-thin">
            {(network?.connections || [])
              .filter(
                (c: any) =>
                  !q ||
                  `${c.process_name} ${c.local_addr} ${c.remote_addr} ${c.service_tag || ""}`.toLowerCase().includes(q)
              )
              .map((c: any, idx: number) => (
                <div key={idx} className="gj-card-muted p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold">
                      {c.process_name} <span className="font-mono text-[11px] text-[var(--gj-text-muted)]">PID {c.pid || "-"}</span>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">
                      {c.local_addr} -&gt; {c.remote_addr}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {c.service_tag && (
                      <span className="gj-pill bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]">
                        {c.service_tag}
                      </span>
                    )}
                    <span className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)]">
                      {c.status}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        )}

        {tab === "persistence" && (
          <div className="space-y-2 max-h-[420px] overflow-y-auto gj-scroll-thin">
            {(persistence?.run_entries || []).map((r: any, i: number) => (
              <div key={i} className="gj-card-muted p-3 text-xs space-y-1">
                <div className="font-bold flex items-center justify-between">
                  <span>{r.name}</span>
                  <span className="gj-pill bg-[var(--gj-surface)]">{r.hive}</span>
                </div>
                <div className="text-[11px] font-mono text-[var(--gj-text-muted)] break-all">{r.command}</div>
              </div>
            ))}
            {(persistence?.startup_files || []).map((f: any, i: number) => (
              <div key={`sf-${i}`} className="gj-card-muted p-3 text-xs flex items-center justify-between">
                <span className="font-bold">{f.name}</span>
                <span className="text-[11px] font-mono text-[var(--gj-text-muted)]">{f.directory}</span>
              </div>
            ))}
            {(persistence?.run_entries || []).length === 0 && (persistence?.startup_files || []).length === 0 && (
              <div className="text-xs text-[var(--gj-text-muted)] flex items-center gap-2 p-3">
                <CheckCircle2 className="w-4 h-4 text-[var(--gj-emerald)]" />
                No user Run entries discovered.
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};

export default SentinelPage;
