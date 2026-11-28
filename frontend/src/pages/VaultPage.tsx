import React, { useEffect, useState, useCallback } from "react";
import { Lock, Download, Trash2, FileText, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  AlertItem,
  exportVaultReport,
  fetchVaultRecords,
  fetchVaultStatus,
  purgeVault,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";

interface VaultPageProps {
  alerts?: AlertItem[];
  onRefresh?: () => void;
}

export const VaultPage: React.FC<VaultPageProps> = ({ alerts = [], onRefresh }) => {
  const [vaultStatus, setVaultStatus] = useState<any>(null);
  const [records, setRecords] = useState<any[]>([]);
  const [moduleFilter, setModuleFilter] = useState("");
  const [search, setSearch] = useState("");
  const [purgeConfirm, setPurgeConfirm] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadVault = useCallback(async () => {
    try {
      const [vs, recs] = await Promise.all([
        fetchVaultStatus(),
        fetchVaultRecords(moduleFilter || undefined, 100),
      ]);
      setVaultStatus(vs);
      setRecords(recs);
    } catch {
      // ignore
    }
  }, [moduleFilter]);

  useEffect(() => {
    loadVault();
  }, [loadVault]);

  const handleDownload = async (fmt: "json" | "markdown") => {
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
  };

  const handlePurge = async () => {
    const res = await purgeVault(true, false);
    setPurgeConfirm(false);
    setStatusMsg(`Vault purged & vacuumed (${JSON.stringify(res.deleted)}).`);
    await loadVault();
    onRefresh?.();
  };

  const q = search.trim().toLowerCase();
  const filteredRecords = records.filter(
    (r) => !q || `${r.id} ${r.module} ${JSON.stringify(r.summary)}`.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module G • Encrypted Local Vault"
        title="DPAPI Evidence Ledger & Retention Control"
        subtitle="Manage Windows DPAPI-encrypted enrollments, user-approved flagged evidence, JSON/Markdown audit exports, and permanent SQLite VACUUM deletion."
        badge={
          <span
            className={`gj-pill ${
              vaultStatus?.crypto?.dpapi_active
                ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]"
                : "bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]"
            }`}
          >
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>{vaultStatus?.crypto?.protection_mode || "loading..."}</span>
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
            <button type="button" onClick={loadVault} className="gj-btn-secondary" aria-label="Refresh Vault">
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        }
      />

      {statusMsg && (
        <div role="status" className="gj-card p-3.5 border-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Vault Ownership & Encryption Strip */}
      <div className="gj-card-muted px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums">
        <div className="flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-[var(--gj-emerald)]" aria-hidden="true" />
          <span>
            Vault Size: <strong className="text-[var(--gj-text)]">{((vaultStatus?.db_size_bytes || 0) / 1024).toFixed(1)} KB</strong>
          </span>
        </div>
        <div className="flex flex-wrap gap-5">
          <span>
            Records: <strong className="text-[var(--gj-text)]">{vaultStatus?.counts?.analysis_records ?? 0}</strong>
          </span>
          <span>
            Opt-In Evidence: <strong className="text-[var(--gj-emerald)]">{vaultStatus?.counts?.saved_evidence ?? 0}</strong>
          </span>
          <span>
            Cadence Profiles: <strong className="text-[var(--gj-text)]">{vaultStatus?.counts?.cadence_enrollments ?? 0}</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 gj-hud-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Analysis Metadata & Flagged Evidence</h2>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="vault-search" className="visually-hidden">
                Search Vault records
              </label>
              <input
                id="vault-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, summary..."
                className="gj-input px-3 py-1.5 text-xs"
              />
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
              </select>
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="gj-card-muted p-6 text-center text-xs text-[var(--gj-text-muted)]">
              No analysis records stored in Vault matching this filter.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[400px] overflow-y-auto gj-scroll-thin">
              <table className="gj-table">
                <caption className="visually-hidden">Encrypted Vault Records</caption>
                <thead>
                  <tr>
                    <th scope="col">Module</th>
                    <th scope="col">ID</th>
                    <th scope="col">Scope</th>
                    <th scope="col">Summary</th>
                    <th scope="col">Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((r) => (
                    <tr key={r.id}>
                      <td className="font-mono font-bold uppercase text-[var(--gj-text)]">{r.module}</td>
                      <td className="font-mono text-[11px]">{r.id}</td>
                      <td>
                        <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)]">
                          {r.source_scope || "analysis_only"}
                        </span>
                      </td>
                      <td className="font-mono text-[11px] max-w-xs truncate">{JSON.stringify(r.summary)}</td>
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-4 gj-card p-5 space-y-4">
          <h2 className="text-sm font-bold">Transient Alert Log ({alerts.length})</h2>
          <div className="space-y-2 max-h-[260px] overflow-y-auto gj-scroll-thin">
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

          <div className="pt-3 border-t border-[var(--gj-border-subtle)] space-y-2">
            {!purgeConfirm ? (
              <button
                type="button"
                onClick={() => setPurgeConfirm(true)}
                className="gj-btn-secondary w-full border-[var(--gj-crimson-solid)] text-[var(--gj-crimson)]"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hard-Delete & VACUUM Vault</span>
              </button>
            ) : (
              <div className="gj-card-muted p-3 space-y-2 text-xs">
                <div className="font-bold flex items-center gap-1.5 text-[var(--gj-crimson)]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Confirm permanent wipe (keeps scope rules)?</span>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={handlePurge} className="gj-btn-destructive flex-1">
                    Confirm Wipe
                  </button>
                  <button type="button" onClick={() => setPurgeConfirm(false)} className="gj-btn-secondary flex-1">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default VaultPage;
