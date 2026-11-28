import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Cpu,
  Shield,
  Trash2,
  Sun,
  Moon,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Wrench,
  Palette,
  HardDrive,
} from "lucide-react";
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
import { ReadinessTone, toneClasses } from "../utils/securityReadiness";

export type DetectorReadinessState =
  | "LOADING"
  | "LOADED"
  | "UNLOADED"
  | "WEIGHTS_MISSING"
  | "MISSING_DEPENDENCY"
  | "UNSUPPORTED_DEVICE"
  | "ERROR";

export interface DetectorReadiness {
  state: DetectorReadinessState;
  label: string;
  explanation: string;
  tone: ReadinessTone;
}

export function resolveDetectorReadiness(
  m: ModelCard,
  ctx: { loadingModelId?: string | null; device?: string } = {}
): DetectorReadiness {
  if (ctx.loadingModelId === m.id) {
    return {
      state: "LOADING",
      label: "Loading…",
      explanation: `Initializing ${m.framework} weights onto ${ctx.device || "cpu"} runtime.`,
      tone: "info",
    };
  }

  if (m.error) {
    const errLower = m.error.toLowerCase();
    if (
      errLower.includes("no module") ||
      errLower.includes("import") ||
      errLower.includes("dependency") ||
      errLower.includes("package")
    ) {
      return {
        state: "MISSING_DEPENDENCY",
        label: "Missing Dependency",
        explanation: m.error,
        tone: "danger",
      };
    }
    if (
      errLower.includes("cuda") ||
      errLower.includes("gpu") ||
      errLower.includes("device") ||
      errLower.includes("mps") ||
      errLower.includes("unsupported")
    ) {
      return {
        state: "UNSUPPORTED_DEVICE",
        label: "Unsupported Device",
        explanation: m.error,
        tone: "warning",
      };
    }
    return {
      state: "ERROR",
      label: "Load Failed",
      explanation: m.error,
      tone: "danger",
    };
  }

  if (m.loaded) {
    return {
      state: "LOADED",
      label: "Ready (Loaded)",
      explanation: `Active in memory on ${ctx.device || "cpu"} (${m.framework}).`,
      tone: "safe",
    };
  }

  if (m.installed) {
    return {
      state: "UNLOADED",
      label: "Configured / Unloaded",
      explanation: "Weights cached locally; click Load to initialize into memory.",
      tone: "info",
    };
  }

  return {
    state: "WEIGHTS_MISSING",
    label: "Weights Not Cached",
    explanation: "Local model weights missing. Genjutsu does not silently download weights.",
    tone: "warning",
  };
}

export function groupModelsByModule(models: ModelCard[]): Array<{
  key: string;
  title: string;
  items: ModelCard[];
}> {
  const groups: Record<string, ModelCard[]> = {
    video: [],
    audio: [],
    other: [],
  };
  for (const m of models) {
    if (m.modality === "video") groups.video.push(m);
    else if (m.modality === "audio") groups.audio.push(m);
    else groups.other.push(m);
  }
  const result: Array<{ key: string; title: string; items: ModelCard[] }> = [];
  if (groups.video.length) {
    result.push({ key: "video", title: "Genjutsu Vision (Video Forensics)", items: groups.video });
  }
  if (groups.audio.length) {
    result.push({ key: "audio", title: "Genjutsu Echo (Audio & Call Forensics)", items: groups.audio });
  }
  if (groups.other.length) {
    result.push({ key: "other", title: "Core & Multimodal Fusion", items: groups.other });
  }
  return result;
}

interface SettingsPageProps {
  status: SystemStatus | null;
  onRefresh: () => void;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  autoLoad?: boolean;
  initialModels?: ModelCard[];
  initialSettings?: SettingsData | null;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  status,
  onRefresh,
  theme = "dark",
  onToggleTheme,
  autoLoad = true,
  initialModels = [],
  initialSettings = null,
}) => {
  const [settings, setSettings] = useState<SettingsData | null>(initialSettings);
  const [models, setModels] = useState<ModelCard[]>(initialModels);
  const [loadingModelId, setLoadingModelId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, m] = await Promise.all([fetchSettings(), fetchModels()]);
      setSettings(s);
      setModels(m);
    } catch (e: any) {
      setError(e?.message || "Failed to load Governance settings and detector registry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (autoLoad) {
      loadAll();
    }
  }, [autoLoad, loadAll]);

  const patchSetting = async (patch: Partial<SettingsData>) => {
    setError(null);
    try {
      const updated = await updateSettings(patch);
      setSettings(updated);
      onRefresh();
    } catch (e: any) {
      setError(e?.message || "Failed to update setting.");
    }
  };

  const device = status?.resources?.device || "cpu";
  const loadedCount = models.filter((m) => m.loaded).length;
  const installedCount = models.filter((m) => m.installed).length;
  const groupedModels = useMemo(() => groupModelsByModule(models), [models]);

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Governance & Models"
        title="System Settings"
        subtitle="Configure local AI detectors, retention limits, alert behavior, and workspace theme."
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={loadAll}
            className="gj-btn-secondary"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{loading ? "Refreshing..." : "Refresh Registry"}</span>
          </button>
        }
      />

      {error && (
        <div
          role="alert"
          className="gj-card p-3.5 border-[var(--gj-crimson-solid)] bg-[var(--gj-crimson-soft)] text-xs text-[var(--gj-crimson)] flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div role="status" className="gj-card p-3.5 border-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}

      {/* 1. Local Neural Detector Registry */}
      <section aria-label="Local Neural Detector Registry" className="gj-hud-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--gj-border-subtle)]">
          <h2 className="gj-section-title flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            <span>Detector Registry</span>
          </h2>
          <div className="flex flex-wrap gap-2 text-xs font-mono tabular-nums">
            <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
              {loadedCount} loaded
            </span>
            <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)]">
              {installedCount} cached / {models.length} configured
            </span>
          </div>
        </div>

        {models.length === 0 ? (
          <div className="gj-card-muted p-6 text-xs text-[var(--gj-text-muted)]">
            {loading
              ? "Querying local detector registry..."
              : "No detectors reported by local core."}
          </div>
        ) : (
          <div className="space-y-5">
            {groupedModels.map((group) => (
              <div key={group.key} className="space-y-2.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gj-text-muted)]">
                  {group.title} ({group.items.length})
                </div>
                <div className="divide-y divide-[var(--gj-border-subtle)] rounded-xl border border-[var(--gj-border)] bg-[var(--gj-surface-muted)]">
                  {group.items.map((m) => {
                    const readiness = resolveDetectorReadiness(m, {
                      loadingModelId,
                      device,
                    });
                    return (
                      <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[var(--gj-text)]">{m.name}</span>
                            <span className={`gj-pill ${toneClasses(readiness.tone)}`}>
                              {readiness.label}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[var(--gj-text-muted)] flex flex-wrap gap-x-3 gap-y-0.5">
                            <span>ID: {m.id}</span>
                            <span>Framework: {m.framework}</span>
                            <span>Weights: {m.installed ? `Cached (${m.size_mb} MB)` : "Not Cached"}</span>
                            <span>Device: {device.toUpperCase()}</span>
                          </div>
                          {m.description && (
                            <p className="text-[11px] text-[var(--gj-text-secondary)]">{m.description}</p>
                          )}
                          <p
                            className={`text-[11px] ${
                              readiness.tone === "danger"
                                ? "text-[var(--gj-crimson)]"
                                : readiness.tone === "warning"
                                ? "text-[var(--gj-amber)]"
                                : "text-[var(--gj-text-muted)]"
                            }`}
                          >
                            {readiness.explanation}
                          </p>
                        </div>

                        <div className="shrink-0">
                          {m.loaded ? (
                            <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              <span>Loaded</span>
                            </span>
                          ) : m.installed ? (
                            <button
                              type="button"
                              disabled={loadingModelId === m.id}
                              onClick={async () => {
                                setLoadingModelId(m.id);
                                setError(null);
                                try {
                                  await loadModel(m.id);
                                  await loadAll();
                                  onRefresh();
                                  setMessage(`Loaded detector "${m.name}" into memory.`);
                                } catch (e: any) {
                                  setError(e?.message || `Failed to load ${m.name}.`);
                                } finally {
                                  setLoadingModelId(null);
                                }
                              }}
                              className="gj-btn-primary"
                            >
                              {loadingModelId === m.id ? "Loading..." : "Load Detector"}
                            </button>
                          ) : (
                            <span className="gj-pill bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]">
                              Weights Missing
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Separated Governance & Runtime Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Privacy Controls */}
        <section aria-label="Privacy Controls" className="gj-card p-5 space-y-4">
          <h2 className="gj-section-title flex items-center gap-2">
            <Shield className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            <span>Privacy Controls</span>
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
        </section>

        {/* Runtime & Hardware */}
        <section aria-label="Runtime and Hardware" className="gj-card p-5 space-y-3 text-xs tabular-nums">
          <h2 className="gj-section-title flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            <span>Runtime &amp; Hardware</span>
          </h2>
          <div className="gj-card-muted p-3 flex justify-between">
            <span>Compute Device</span>
            <span className="font-mono font-bold uppercase text-[var(--gj-text)]">{device}</span>
          </div>
          <div className="gj-card-muted p-3 flex justify-between">
            <span>Process Memory (RSS)</span>
            <span className="font-mono font-bold text-[var(--gj-text)]">{status?.resources?.process_rss_mb ?? 0} MB</span>
          </div>
          <div className="gj-card-muted p-3 flex justify-between">
            <span>System RAM Usage</span>
            <span className="font-mono font-bold text-[var(--gj-text)]">{status?.resources?.system_ram_percent ?? 0}%</span>
          </div>
          <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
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
        </section>

        {/* Theme Settings */}
        <section aria-label="Theme Settings" className="gj-card p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="gj-section-title flex items-center gap-2">
              <Palette className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>Workspace Theme</span>
            </h2>
            <p className="text-xs text-[var(--gj-text-muted)]">
              Current contrast: {theme === "dark" ? "Obsidian Dark" : "Porcelain Light"}
            </p>
          </div>
          {onToggleTheme && (
            <button type="button" onClick={onToggleTheme} className="gj-btn-secondary shrink-0">
              {theme === "dark" ? (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{theme === "dark" ? "Switch to Light Mode" : "Switch to Obsidian Dark"}</span>
            </button>
          )}
        </section>

        {/* Maintenance & Diagnostics */}
        <section aria-label="Maintenance and Diagnostics" className="gj-card p-5 space-y-3">
          <h2 className="gj-section-title flex items-center gap-2">
            <Wrench className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            <span>Maintenance &amp; Diagnostics</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                setError(null);
                try {
                  await clearTemp();
                  setMessage("Cleared transient temp working directory.");
                } catch (e: any) {
                  setError(e?.message || "Failed to clear temp directory.");
                }
              }}
              className="gj-btn-secondary"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear Temp Media ({settings?.max_retention_seconds ?? 900}s TTL)</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                setError(null);
                try {
                  await clearEvents();
                  setMessage("Cleared alert feed history.");
                  onRefresh();
                } catch (e: any) {
                  setError(e?.message || "Failed to clear alert history.");
                }
              }}
              className="gj-btn-secondary"
            >
              Clear Alert History
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default SettingsPage;
