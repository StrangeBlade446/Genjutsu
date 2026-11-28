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
  theme = "light",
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
        title="Device Settings, Models & Workspace Theme"
        subtitle="Manage local neural detectors, alert behavior, transient retention guarantees, and Genjutsu Porcelain Light / Obsidian Dark workspace theme."
        actions={
          onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold gj-card cursor-pointer"
            >
              {theme === "light" ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {theme === "light" ? "Switch to Obsidian Dark" : "Switch to Porcelain Light"}
            </button>
          )
        }
      />

      {message && (
        <div className="gj-card p-3.5 border-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)] text-xs font-semibold">
          {message}
        </div>
      )}

      {/* Privacy & Alert Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="gj-card p-5 space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Shield className="w-4 h-4 text-[var(--gj-crimson)]" />
            Privacy & Retention Controls
          </h2>

          <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
            <div>
              <div className="font-bold">Transcript Preview</div>
              <div className="text-[var(--gj-text-muted)]">Include live speech excerpt preview on Sense & Echo</div>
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
              <div className="font-bold">Mute Alert Audio Chimes</div>
              <div className="text-[var(--gj-text-muted)]">Silence alert sounds while keeping log entries</div>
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
              <div className="font-bold">Low-Resource Mode</div>
              <div className="text-[var(--gj-text-muted)]">Throttle sampling cadence on CPU-only laptops</div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings?.low_resource_mode)}
              onChange={(e) => patchSetting({ low_resource_mode: e.target.checked })}
              className="w-4 h-4 accent-[#C52B3A]"
            />
          </label>

          <div className="pt-2 border-t border-[var(--gj-border)] flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                await clearTemp();
                setMessage("Cleared transient temp working directory.");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold gj-card-muted cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Temp Media ({settings?.max_retention_seconds ?? 900}s max TTL)
            </button>
            <button
              type="button"
              onClick={async () => {
                await clearEvents();
                setMessage("Cleared alert feed history.");
                onRefresh();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold gj-card-muted cursor-pointer"
            >
              Clear Alert History
            </button>
          </div>
        </section>

        {/* System Footprint */}
        <section className="gj-card p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold">Runtime & Hardware Footprint</h2>
          <div className="gj-card-muted p-3 flex justify-between">
            <span>Compute Device</span>
            <span className="font-mono font-bold uppercase">{status?.resources?.device || "cpu"}</span>
          </div>
          <div className="gj-card-muted p-3 flex justify-between">
            <span>Process Memory (RSS)</span>
            <span className="font-mono font-bold">{status?.resources?.process_rss_mb ?? 0} MB</span>
          </div>
          <div className="gj-card-muted p-3 flex justify-between">
            <span>System RAM Usage</span>
            <span className="font-mono font-bold">{status?.resources?.system_ram_percent ?? 0}%</span>
          </div>
          <div className="gj-card-muted p-3 flex justify-between">
            <span>Local Processing Only</span>
            <span className="font-mono font-bold text-[var(--gj-emerald)]">ENFORCED</span>
          </div>
        </section>
      </div>

      {/* Real Model Registry */}
      <section className="gj-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--gj-crimson)]" />
            Local Neural Detector Inventory ({models.filter((m) => m.loaded).length} loaded /{" "}
            {models.length} defined)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {models.map((m) => (
            <div key={m.id} className="gj-card-muted p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold">{m.name}</div>
                  <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">
                    {m.id} • {m.modality} • {m.size_mb} MB
                  </div>
                </div>
                {m.loaded ? (
                  <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
                    <CheckCircle2 className="w-3 h-3" /> Loaded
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
                    className="px-3 py-1 rounded-xl font-bold bg-[#17191D] text-white hover:bg-[#C52B3A] cursor-pointer"
                  >
                    {loadingModelId === m.id ? "Loading..." : "Load Into Memory"}
                  </button>
                ) : (
                  <span className="gj-pill bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]">
                    <AlertTriangle className="w-3 h-3" /> Not Cached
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
