import React, { useEffect, useState, useCallback } from "react";
import { Lock, Download, Trash2, FileText, RefreshCw } from "lucide-react";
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

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module G • Encrypted Local Vault"
        title="DPAPI Vault, Evidence & Audit Export"
        subtitle="Inspect encrypted Windows-bound storage status, analysis metadata records, user-approved flagged evidence, export clean reports, or permanently wipe local Vault pages."
        badge={
          <span
            className={`gj-pill ${
              vaultStatus?.crypto?.dpapi_active
                ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]"
                : "bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]"
            }`}
          >
            <Lock className="w-3 h-3" />
            {vaultStatus?.crypto?.protection_mode || "loading..."}
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleDownload("json")}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold gj-card cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => handleDownload("markdown")}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold gj-card cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Export Markdown
            </button>
            <button
              type="button"
              onClick={loadVault}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold gj-card cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        }
      />

      {statusMsg && (
        <div className="gj-card p-3.5 border-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)] text-xs font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Vault Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="gj-card p-4">
          <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">SQLite DB Size</div>
          <div className="text-xl font-extrabold mt-1">
            {((vaultStatus?.db_size_bytes || 0) / 1024).toFixed(1)} KB
          </div>
        </div>
        <div className="gj-card p-4">
          <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">Analysis Records</div>
          <div className="text-xl font-extrabold mt-1">{vaultStatus?.counts?.analysis_records ?? 0}</div>
        </div>
        <div className="gj-card p-4">
          <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">Saved Evidence (Opt-In)</div>
          <div className="text-xl font-extrabold mt-1">{vaultStatus?.counts?.saved_evidence ?? 0}</div>
        </div>
        <div className="gj-card p-4">
          <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">Encrypted Enrollments</div>
          <div className="text-xl font-extrabold mt-1">{vaultStatus?.counts?.cadence_enrollments ?? 0}</div>
        </div>
      </div>

      {/* Analysis & History Records */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 gj-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Stored Metadata & Flagged Evidence Records</h2>
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="gj-input px-3 py-1.5 text-xs"
            >
              <option value="">All Modules</option>
              <option value="vision">Vision</option>
              <option value="echo">Echo</option>
              <option value="sense">Sense</option>
            </select>
          </div>

          {records.length === 0 ? (
            <div className="gj-card-muted p-6 text-center text-xs text-[var(--gj-text-muted)]">
              No analysis records stored in Vault yet.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto gj-scroll-thin">
              {records.map((r) => (
                <div key={r.id} className="gj-card-muted p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold uppercase">{r.module} • {r.id}</span>
                    <div className="flex items-center gap-1.5">
                      {r.source_scope && (
                        <span className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)]">
                          {r.source_scope}
                        </span>
                      )}
                      {r.flagged_saved && (
                        <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
                          Encrypted Evidence Kept
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--gj-text-muted)] truncate">
                    {JSON.stringify(r.summary)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Live Alert History & Hard Deletion Control */}
        <section className="gj-card p-5 space-y-4">
          <h2 className="text-sm font-bold">Transient Alert Stream ({alerts.length})</h2>
          <div className="space-y-2 max-h-[240px] overflow-y-auto gj-scroll-thin">
            {alerts.slice(0, 12).map((a, i) => (
              <div key={i} className="gj-card-muted p-2.5 text-[11px]">
                <div className="font-bold">{a.title}</div>
                <div className="text-[var(--gj-text-muted)] truncate">{a.message}</div>
              </div>
            ))}
            {alerts.length === 0 && (
              <div className="text-xs text-[var(--gj-text-muted)]">No live session alerts recorded.</div>
            )}
          </div>

          <div className="pt-3 border-t border-[var(--gj-border)] space-y-2">
            {!purgeConfirm ? (
              <button
                type="button"
                onClick={() => setPurgeConfirm(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hard-Delete Records & VACUUM Vault
              </button>
            ) : (
              <div className="gj-card-muted p-3 space-y-2 text-xs">
                <div className="font-bold">Confirm permanent local wipe (keeps scope policies)?</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handlePurge}
                    className="flex-1 py-1.5 rounded-lg bg-[#C52B3A] text-white font-bold cursor-pointer"
                  >
                    Confirm Wipe
                  </button>
                  <button
                    type="button"
                    onClick={() => setPurgeConfirm(false)}
                    className="flex-1 py-1.5 rounded-lg gj-card font-semibold cursor-pointer"
                  >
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
