import React, { useEffect, useState, useCallback } from "react";
import { Cpu, Shield, Trash2, Sun, Moon, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  ModelCard,
  SettingsData,
  SystemStatus,
  clearEvents,
  clearTemp,
  fetchModels,
  fetchSettings,
  loadModel,
  updateSettings,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";

interface SettingsPageProps {
  status: SystemStatus | null;
  onRefresh: () => void;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  status,
  onRefresh,
  theme = "dark",
  onToggleTheme,
}) => {
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [models, setModels] = useState<ModelCard[]>([]);
  const [loadingModelId, setLoadingModelId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [s, m] = await Promise.all([fetchSettings(), fetchModels()]);
      setSettings(s);
      setModels(m);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const patchSetting = async (patch: Partial<SettingsData>) => {
    const updated = await updateSettings(patch);
    setSettings(updated);
    onRefresh();
  };

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Governance & Models"
        title="Privacy, Neural Detectors & Workspace Theme"
        subtitle="Manage local AI weights, retention boundaries, alert behavior, and Obsidian Cybernetic / Porcelain Light workspace contrast."
        actions={
          onToggleTheme && (
            <button type="button" onClick={onToggleTheme} className="gj-btn-secondary">
              {theme === "dark" ? (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{theme === "dark" ? "Switch to Light Mode" : "Switch to Obsidian Dark"}</span>
            </button>
          )
        }
      />

      {message && (
        <div role="status" className="gj-card p-3.5 border-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="gj-card p-5 space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Shield className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            Privacy & Alert Controls
          </h2>

          <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
            <div>
              <div className="font-bold text-[var(--gj-text)]">Transcript Preview</div>
              <div className="text-[var(--gj-text-muted)]">Include live speech excerpt preview on Echo</div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings?.transcript_preview)}
              onChange={(e) => patchSetting({ transcript_preview: e.target.checked })}
              className="w-4 h-4 accent-[#C52B3A]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
            <div>
              <div className="font-bold text-[var(--gj-text)]">Mute Alert Audio Chimes</div>
              <div className="text-[var(--gj-text-muted)]">Silence alert chimes while preserving Vault logs</div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings?.mute)}
              onChange={(e) => patchSetting({ mute: e.target.checked })}
              className="w-4 h-4 accent-[#C52B3A]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
            <div>
              <div className="font-bold text-[var(--gj-text)]">Low-Resource Mode</div>
              <div className="text-[var(--gj-text-muted)]">Throttle sampling cadence on CPU-only laptops</div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings?.low_resource_mode)}
              onChange={(e) => patchSetting({ low_resource_mode: e.target.checked })}
              className="w-4 h-4 accent-[#C52B3A]"
            />
          </label>

          <div className="pt-2 border-t border-[var(--gj-border-subtle)] flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                await clearTemp();
                setMessage("Cleared transient temp working directory.");
              }}
              className="gj-btn-secondary"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear Temp Media ({settings?.max_retention_seconds ?? 900}s TTL)</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await clearEvents();
                setMessage("Cleared alert feed history.");
                onRefresh();
              }}
              className="gj-btn-secondary"
            >
              Clear Alert History
            </button>
          </div>
        </section>

        <section className="gj-card p-5 space-y-3 text-xs tabular-nums">
          <h2 className="text-sm font-bold">Runtime & Hardware Footprint</h2>
          <div className="gj-card-muted p-3 flex justify-between">
            <span>Compute Device</span>
            <span className="font-mono font-bold uppercase text-[var(--gj-text)]">{status?.resources?.device || "cpu"}</span>
          </div>
          <div className="gj-card-muted p-3 flex justify-between">
            <span>Process Memory (RSS)</span>
            <span className="font-mono font-bold text-[var(--gj-text)]">{status?.resources?.process_rss_mb ?? 0} MB</span>
          </div>
          <div className="gj-card-muted p-3 flex justify-between">
            <span>System RAM Usage</span>
            <span className="font-mono font-bold text-[var(--gj-text)]">{status?.resources?.system_ram_percent ?? 0}%</span>
          </div>
          <div className="gj-card-muted p-3 flex justify-between">
            <span>Local Processing Only</span>
            <span className="font-mono font-bold text-[var(--gj-emerald)]">ENFORCED</span>
          </div>
        </section>
      </div>

      {/* Neural Detector Inventory */}
      <section className="gj-hud-panel p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            Local Neural Detector Registry ({models.filter((m) => m.loaded).length} loaded /{" "}
            {models.length} configured)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {models.map((m) => (
            <div key={m.id} className="gj-card-muted p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-[var(--gj-text)]">{m.name}</div>
                  <div className="text-[11px] font-mono tabular-nums text-[var(--gj-text-muted)]">
                    {m.id} • {m.modality} • {m.size_mb} MB
                  </div>
                </div>
                {m.loaded ? (
                  <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Loaded
                  </span>
                ) : m.installed ? (
                  <button
                    type="button"
                    disabled={loadingModelId === m.id}
                    onClick={async () => {
                      setLoadingModelId(m.id);
                      try {
                        await loadModel(m.id);
                        await loadAll();
                        onRefresh();
                      } catch (e: any) {
                        setMessage(e.message);
                      } finally {
                        setLoadingModelId(null);
                      }
                    }}
                    className="gj-btn-primary"
                  >
                    {loadingModelId === m.id ? "Loading..." : "Load"}
                  </button>
                ) : (
                  <span className="gj-pill bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" /> Not Cached
                  </span>
                )}
              </div>
              {m.description && <p className="text-[11px] text-[var(--gj-text-secondary)]">{m.description}</p>}
              {m.error && <p className="text-[11px] text-[var(--gj-crimson)]">{m.error}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default SettingsPage;
