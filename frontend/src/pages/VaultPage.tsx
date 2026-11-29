import React, { useEffect, useState, useCallback, useMemo } from "react";
import { motion } from "motion/react";
import {
  Lock,
  Download,
  Trash2,
  FileText,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Search,
  Clock,
  ShieldAlert,
  X,
  RotateCcw,
} from "lucide-react";
import {
  AlertItem,
  exportVaultReport,
  fetchVaultRecords,
  fetchVaultStatus,
  purgeVault,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";
import { ErrorNotice } from "../components/ErrorNotice";

export function formatVaultTimestamp(ts?: number | string | null): string {
  if (!ts) return "—";
  const num = typeof ts === "number" ? (ts < 1e12 ? ts * 1000 : ts) : Date.parse(ts);
  if (Number.isNaN(num)) return String(ts);
  return new Date(num).toLocaleString();
}

export function extractRecordSummary(summary: any): string {
  if (!summary) return "No summary";
  if (typeof summary === "string") return summary;
  return (
    summary.summary ||
    summary.label ||
    summary.filename ||
    summary.overall?.summary ||
    summary.overall?.label ||
    JSON.stringify(summary)
  );
}

interface VaultPageProps {
  alerts?: AlertItem[];
  onRefresh?: () => void;
  autoLoad?: boolean;
  initialRecords?: any[];
  initialStatus?: any;
  initialPurgeDialogOpen?: boolean;
}

export const VaultPage: React.FC<VaultPageProps> = ({
  alerts = [],
  onRefresh,
  autoLoad = true,
  initialRecords = [],
  initialStatus = null,
  initialPurgeDialogOpen = false,
}) => {
  const [vaultStatus, setVaultStatus] = useState<any>(initialStatus);
  const [records, setRecords] = useState<any[]>(initialRecords);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(
    initialRecords[0]?.id || null
  );
  const [moduleFilter, setModuleFilter] = useState("");
  const [search, setSearch] = useState("");

  const [purgeDialogOpen, setPurgeDialogOpen] = useState(initialPurgeDialogOpen);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [purging, setPurging] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadVault = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [vs, recs] = await Promise.all([
        fetchVaultStatus(),
        fetchVaultRecords(moduleFilter || undefined, 100),
      ]);
      setVaultStatus(vs);
      setRecords(recs);
      if (recs.length && !selectedRecordId) {
        setSelectedRecordId(recs[0].id);
      }
    } catch (e: any) {
      setError(e?.message || "Failed to load Encrypted Vault records.");
    } finally {
      setLoading(false);
    }
  }, [moduleFilter, selectedRecordId]);

  useEffect(() => {
    if (autoLoad) {
      loadVault();
    }
  }, [autoLoad, loadVault]);

  useEffect(() => {
    if (!purgeDialogOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPurgeDialogOpen(false);
        setConfirmPhrase("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [purgeDialogOpen]);

  const handleDownload = async (fmt: "json" | "markdown") => {
    setError(null);
    try {
      const res = await exportVaultReport(fmt, false);
      const blob = new Blob([res.content], {
        type: fmt === "json" ? "application/json" : "text/markdown",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fmt === "json" ? "genjutsu-vault-report.json" : "genjutsu-vault-report.md";
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(`Exported ${fmt.toUpperCase()} audit report.`);
    } catch (e: any) {
      setError(e?.message || `Failed to export ${fmt.toUpperCase()} report.`);
    }
  };

  const handlePurge = async () => {
    if (confirmPhrase.trim().toUpperCase() !== "DELETE") return;
    setPurging(true);
    setError(null);
    try {
      const res = await purgeVault(true, false);
      setPurgeDialogOpen(false);
      setConfirmPhrase("");
      setStatusMsg(`Vault records deleted and SQLite VACUUM completed (${JSON.stringify(res.deleted)}).`);
      await loadVault();
      onRefresh?.();
    } catch (e: any) {
      setError(e?.message || "Failed to purge Vault records.");
    } finally {
      setPurging(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredRecords = useMemo(
    () =>
      records.filter((r) => {
        if (moduleFilter && r.module !== moduleFilter) return false;
        if (!q) return true;
        return `${r.id} ${r.module} ${r.source_scope || ""} ${r.incident_id || ""} ${JSON.stringify(r.summary)}`
          .toLowerCase()
          .includes(q);
      }),
    [records, moduleFilter, q]
  );

  const selectedRecord =
    filteredRecords.find((r) => r.id === selectedRecordId) || filteredRecords[0] || null;

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module G • Encrypted Local Vault"
        title="Encrypted Vault"
        subtitle="Manage DPAPI-encrypted enrollments, flagged evidence, audit exports, and SQLite VACUUM deletion."
        badge={
          <span
            className={`gj-pill ${
              vaultStatus?.crypto?.dpapi_active
                ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]"
                : "bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]"
            }`}
          >
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>{vaultStatus?.crypto?.protection_mode || (loading ? "Checking encryption..." : "Local Vault")}</span>
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => handleDownload("json")} className="gj-btn-secondary">
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export JSON</span>
            </button>
            <button type="button" onClick={() => handleDownload("markdown")} className="gj-btn-secondary">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Markdown</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={loadVault}
              className="gj-btn-secondary"
              aria-label="Refresh Vault"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            </button>
          </div>
        }
      />

      <ErrorNotice error={error} onRetry={loadVault} onDismiss={() => setError(null)} />

      {statusMsg && (
        <div role="status" className="gj-card p-3.5 border-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)] text-xs font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setStatusMsg(null)}
            className="p-1 rounded hover:bg-black/20 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Storage, Encryption & Retention Strip */}
      <div className="gj-card-muted px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[var(--gj-emerald)]" aria-hidden="true" />
            <span>
              Protection: <strong className="text-[var(--gj-text)]">{vaultStatus?.crypto?.dpapi_active ? "Windows DPAPI Active" : vaultStatus?.crypto?.protection_mode || "Local SQLite"}</strong>
            </span>
          </span>
          <span>
            Vault Size: <strong className="text-[var(--gj-text)]">{((vaultStatus?.db_size_bytes || 0) / 1024).toFixed(1)} KB</strong>
          </span>
        </div>
        <div className="flex flex-wrap gap-5">
          <span>
            Records: <strong className="text-[var(--gj-text)]">{vaultStatus?.counts?.analysis_records ?? records.length}</strong>
          </span>
          <span>
            Opt-In Evidence: <strong className="text-[var(--gj-emerald)]">{vaultStatus?.counts?.saved_evidence ?? 0}</strong>
          </span>
          <span>
            Cadence Profiles: <strong className="text-[var(--gj-text)]">{vaultStatus?.counts?.cadence_enrollments ?? 0}</strong>
          </span>
        </div>
      </div>

      {/* Main Evidence Ledger + Record Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section aria-label="Vault Evidence Ledger" className="lg:col-span-8 gj-hud-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="gj-section-title">Evidence &amp; Analysis Ledger ({filteredRecords.length})</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--gj-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <label htmlFor="vault-search" className="visually-hidden">
                  Search Vault records
                </label>
                <input
                  id="vault-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID, summary, incident..."
                  className="gj-input pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <label htmlFor="vault-filter" className="visually-hidden">
                Filter by module
              </label>
              <select
                id="vault-filter"
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value)}
                className="gj-input px-3 py-1.5 text-xs"
              >
                <option value="">All Modules</option>
                <option value="vision">Vision</option>
                <option value="echo">Echo</option>
                <option value="cadence">Cadence</option>
                <option value="sentinel">Sentinel</option>
                <option value="mirage">Mirage</option>
                <option value="shield">Shield</option>
              </select>
            </div>
          </div>

          {loading && records.length === 0 ? (
            <div role="status" className="gj-card-muted p-6 text-xs font-mono text-[var(--gj-text-muted)] flex items-center gap-2.5">
              <span className="w-4 h-4 rounded-full border-2 border-[var(--gj-border)] border-t-[var(--gj-accent)] animate-spin" />
              <span>Loading encrypted Vault records…</span>
            </div>
          ) : records.length === 0 ? (
            <div className="gj-card-muted p-6 text-xs text-[var(--gj-text-muted)] space-y-1.5">
              <div className="font-bold text-[var(--gj-text)]">No Evidence Records Stored</div>
              <p>
                Media analyses discard raw bytes automatically unless you explicitly save flagged evidence to Vault from Vision or Echo.
              </p>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="gj-card-muted p-6 text-xs text-[var(--gj-text-secondary)] flex flex-wrap items-center justify-between gap-2">
              <span>No Vault records match your current search or module filter.</span>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setModuleFilter("");
                }}
                className="gj-btn-secondary"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div
              role="region"
              aria-label="Scrollable encrypted vault ledger"
              tabIndex={0}
              className="overflow-x-auto max-h-[420px] overflow-y-auto gj-scroll-thin focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--gj-focus-ring)]"
            >
              <table className="gj-table">
                <caption className="visually-hidden">Encrypted Vault Records</caption>
                <thead>
                  <tr>
                    <th scope="col">Module</th>
                    <th scope="col">Timestamp</th>
                    <th scope="col">Scope / Source</th>
                    <th scope="col">Summary</th>
                    <th scope="col">Retention</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((r) => {
                    const isSelected = selectedRecord?.id === r.id;
                    return (
                      <tr
                        key={r.id}
                        onClick={() => setSelectedRecordId(r.id)}
                        className={`cursor-pointer ${isSelected ? "bg-[var(--gj-surface-hover)]" : ""}`}
                      >
                        <td className="font-mono font-bold uppercase text-[var(--gj-text)]">{r.module}</td>
                        <td className="font-mono text-[11px] tabular-nums">
                          {formatVaultTimestamp(r.ts || r.created_at)}
                        </td>
                        <td>
                          <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)]">
                            {r.source_scope || "analysis_only"}
                          </span>
                        </td>
                        <td className="text-xs max-w-xs truncate text-[var(--gj-text-secondary)]">
                          {extractRecordSummary(r.summary)}
                        </td>
                        <td>
                          {r.flagged_saved ? (
                            <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
                              Encrypted Kept
                            </span>
                          ) : (
                            <span className="text-[11px] text-[var(--gj-text-muted)]">Metadata only</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Rail: Evidence Inspector + Transient Alert Log */}
        <div className="lg:col-span-4 space-y-6">
          <section aria-label="Evidence Detail Inspector" className="gj-card p-5 space-y-3">
            <h2 className="gj-section-title">Record Inspector</h2>
            {!selectedRecord ? (
              <p className="text-xs text-[var(--gj-text-muted)]">
                Select a record from the ledger to inspect metadata, retention status, and incident links.
              </p>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold uppercase text-[var(--gj-text)]">
                    {selectedRecord.module}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--gj-text-muted)]">
                    {selectedRecord.id}
                  </span>
                </div>
                <div className="gj-card-muted p-3 space-y-1.5 text-[11px] font-mono">
                  <div className="flex items-center gap-1.5 text-[var(--gj-text-muted)]">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span>{formatVaultTimestamp(selectedRecord.ts || selectedRecord.created_at)}</span>
                  </div>
                  <div>Scope: {selectedRecord.source_scope || "analysis_only"}</div>
                  <div>
                    Retention: {selectedRecord.flagged_saved ? "Opt-in encrypted evidence retained" : "Metadata only (raw media discarded)"}
                  </div>
                  {selectedRecord.incident_id && (
                    <div>Linked Incident: {selectedRecord.incident_id}</div>
                  )}
                </div>
                <div className="gj-card-muted p-3 font-mono text-[11px] text-[var(--gj-text-secondary)] max-h-40 overflow-y-auto gj-scroll-thin break-all">
                  {JSON.stringify(selectedRecord.summary, null, 2)}
                </div>
              </div>
            )}
          </section>

          <section aria-label="Transient Session Alerts" className="gj-card p-5 space-y-3">
            <h2 className="gj-section-title">Transient Alert Log ({alerts.length})</h2>
            <div className="space-y-2 max-h-[200px] overflow-y-auto gj-scroll-thin">
              {alerts.slice(0, 12).map((a, i) => (
                <div key={i} className="gj-card-muted p-2.5 text-[11px]">
                  <div className="font-bold text-[var(--gj-text)]">{a.title}</div>
                  <div className="text-[var(--gj-text-muted)] truncate">{a.message}</div>
                </div>
              ))}
              {alerts.length === 0 && (
                <div className="text-xs text-[var(--gj-text-muted)]">No transient session alerts logged.</div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Clearly Separated Destructive Actions Section */}
      <section
        aria-label="Destructive Vault Operations"
        className="gj-card p-5 border-[var(--gj-border-accent)] space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[var(--gj-crimson)] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
              <span>Destructive Actions — Purge Vault Records</span>
            </h2>
            <p className="text-xs text-[var(--gj-text-secondary)] max-w-2xl leading-relaxed">
              Permanently deletes stored analysis records and opt-in flagged evidence from the local SQLite Vault and runs SQLite VACUUM. Scope rules and Cadence enrollments are preserved; previously exported reports are unaffected.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPurgeDialogOpen(true)}
            className="gj-btn-destructive shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hard-Delete &amp; VACUUM Vault</span>
          </button>
        </div>
      </section>

      {/* Explicit Destructive Confirmation Dialog */}
      {purgeDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => {
            setPurgeDialogOpen(false);
            setConfirmPhrase("");
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vault-purge-title"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="gj-hud-panel max-w-lg w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="vault-purge-title" className="text-base font-bold text-[var(--gj-crimson)] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Confirm Permanent Vault Purge &amp; VACUUM</span>
              </h3>
              <button
                type="button"
                aria-label="Close confirmation dialog"
                onClick={() => {
                  setPurgeDialogOpen(false);
                  setConfirmPhrase("");
                }}
                className="p-1 rounded hover:bg-[var(--gj-surface-hover)] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <ul className="space-y-1.5 text-[var(--gj-text-secondary)] list-disc pl-4 leading-relaxed">
              <li>
                <strong>Records deleted:</strong> All local analysis records ({vaultStatus?.counts?.analysis_records ?? records.length}) and opt-in saved evidence ({vaultStatus?.counts?.saved_evidence ?? 0}) in the SQLite Vault. Scope rules and Cadence enrollments remain intact.
              </li>
              <li>
                <strong>Permanence:</strong> Deletion inside the SQLite Vault database is permanent and cannot be undone.
              </li>
              <li>
                <strong>Exports &amp; backups:</strong> Previously exported JSON/Markdown files and external OS backups are not deleted.
              </li>
              <li>
                <strong>SQLite VACUUM boundary:</strong> VACUUM rebuilds the database file and reclaims unallocated pages, but does not guarantee forensic cryptographic erasure across SSD wear-leveling, filesystem snapshots, or shadow copies.
              </li>
              <li>
                <strong>Authorization:</strong> Executes under your bound local Windows session.
              </li>
            </ul>

            <label className="block space-y-1.5">
              <span className="font-mono text-[11px] text-[var(--gj-text-muted)]">
                Type <strong className="text-[var(--gj-text)]">DELETE</strong> to confirm permanent removal:
              </span>
              <input
                type="text"
                value={confirmPhrase}
                onChange={(e) => setConfirmPhrase(e.target.value)}
                placeholder="DELETE"
                className="gj-input w-full px-3 py-2 text-xs font-mono"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPurgeDialogOpen(false);
                  setConfirmPhrase("");
                }}
                className="gj-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={purging || confirmPhrase.trim().toUpperCase() !== "DELETE"}
                onClick={handlePurge}
                className="gj-btn-destructive"
              >
                {purging ? "Purging..." : "Confirm Permanent Purge"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default VaultPage;
