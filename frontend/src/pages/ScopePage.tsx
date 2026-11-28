import React, { useEffect, useState, useCallback } from "react";
import {
  SlidersHorizontal,
  Shield,
  Eye,
  EyeOff,
  Info,
  OctagonAlert,
  Trash2,
  Video,
  Volume2,
  Plus,
  AlertTriangle,
  Lock,
  Radio,
} from "lucide-react";
import {
  CaptureSource,
  SourcePolicy,
  SourceScope,
  SystemStatus,
  deleteSourcePolicy,
  fetchScopeState,
  revokeAllPermissions,
  setMicEnabled,
  setMonitoringEnabled,
  upsertSourcePolicy,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";
import { toneClasses, ReadinessTone } from "../utils/securityReadiness";

export interface PolicyEffectiveState {
  label: string;
  tone: ReadinessTone;
  isCapturing: boolean;
  sourceUnavailable: boolean;
}

export function resolvePolicyEffectiveState(
  pol: SourcePolicy,
  ctx: {
    monitoringEnabled: boolean;
    captureActive: boolean;
    activeSourceId?: string | null;
    sources: CaptureSource[];
  }
): PolicyEffectiveState {
  if (pol.scope === "ignored") {
    return {
      label: "Ignored (Blocked)",
      tone: "neutral",
      isCapturing: false,
      sourceUnavailable: false,
    };
  }

  const isWindowOrDisplay = pol.source_type !== "application";
  const sourceUnavailable =
    isWindowOrDisplay &&
    ctx.sources.length > 0 &&
    !ctx.sources.some((s) => s.id === pol.source_id);

  if (!ctx.monitoringEnabled) {
    return {
      label: "Saved (Global OFF)",
      tone: "neutral",
      isCapturing: false,
      sourceUnavailable,
    };
  }

  if (ctx.captureActive && ctx.activeSourceId === pol.source_id) {
    return {
      label: "Capturing Now",
      tone: "safe",
      isCapturing: true,
      sourceUnavailable: false,
    };
  }

  if (sourceUnavailable) {
    return {
      label: "Source Unavailable",
      tone: "warning",
      isCapturing: false,
      sourceUnavailable: true,
    };
  }

  return {
    label: "Authorized (Standby)",
    tone: "info",
    isCapturing: false,
    sourceUnavailable: false,
  };
}

interface ScopePageProps {
  status?: SystemStatus | null;
  sources?: CaptureSource[];
  onRefresh?: () => void;
  autoLoad?: boolean;
  initialMonitoringEnabled?: boolean;
  initialMicEnabled?: boolean;
  initialPolicies?: SourcePolicy[];
}

export const ScopePage: React.FC<ScopePageProps> = ({
  status = null,
  sources = [],
  onRefresh,
  autoLoad = true,
  initialMonitoringEnabled = false,
  initialMicEnabled = false,
  initialPolicies = [],
}) => {
  const [monitoringEnabled, setMon] = useState(initialMonitoringEnabled);
  const [micEnabled, setMic] = useState(initialMicEnabled);
  const [policies, setPolicies] = useState<SourcePolicy[]>(initialPolicies);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [modalityPrefs, setModalityPrefs] = useState<Record<string, { video: boolean; audio: boolean }>>({});

  const [customAppName, setCustomAppName] = useState("");
  const [customProcess, setCustomProcess] = useState("");
  const [customScope, setCustomScope] = useState<SourceScope>("protected_communication");
  const [customVideo, setCustomVideo] = useState(true);
  const [customAudio, setCustomAudio] = useState(true);

  const getModPref = (id: string) => modalityPrefs[id] || { video: true, audio: true };

  const captureActive = Boolean(status?.monitoring?.active);
  const activeSourceId = status?.monitoring?.source_id || null;

  const load = useCallback(async () => {
    setError(null);
    try {
      const s = await fetchScopeState();
      setMon(s.monitoring_enabled);
      setMic(s.echo_mic_enabled);
      setPolicies(s.policies);
    } catch (e: any) {
      setError(e?.message || "Failed to load monitoring scope policies.");
    }
  }, []);

  useEffect(() => {
    if (autoLoad) {
      load();
    }
  }, [autoLoad, load]);

  const assignScope = async (src: CaptureSource, scope: SourceScope) => {
    setError(null);
    const pref = getModPref(src.id);
    try {
      await upsertSourcePolicy({
        source_id: src.id,
        source_type: src.kind || "window",
        label: src.title || src.name,
        process_name: (src as any).process_name || null,
        window_title: src.title || src.name,
        scope,
        video_capture_allowed: scope === "ignored" ? false : pref.video,
        audio_capture_allowed: scope === "ignored" ? false : pref.audio,
        mic_capture_allowed: scope === "protected_communication" && micEnabled && pref.audio,
      });
      setStatusMsg(
        `Saved ${src.name} -> ${scope} (Video: ${scope !== "ignored" && pref.video ? "ON" : "OFF"}, Audio: ${scope !== "ignored" && pref.audio ? "ON" : "OFF"}). ${
          monitoringEnabled ? "Ready for capture." : "Global monitoring is OFF — not capturing."
        }`
      );
      await load();
      onRefresh?.();
    } catch (e: any) {
      setError(e?.message || "Failed to save source policy.");
    }
  };

  const toggleExistingModality = async (
    pol: SourcePolicy,
    field: "video_capture_allowed" | "audio_capture_allowed"
  ) => {
    setError(null);
    const nextVideo =
      field === "video_capture_allowed" ? !pol.video_capture_allowed : pol.video_capture_allowed;
    const nextAudio =
      field === "audio_capture_allowed" ? !pol.audio_capture_allowed : pol.audio_capture_allowed;
    try {
      await upsertSourcePolicy({
        source_id: pol.source_id,
        source_type: pol.source_type,
        label: pol.label,
        process_name: pol.process_name,
        window_title: pol.window_title,
        scope: pol.scope,
        video_capture_allowed: nextVideo,
        audio_capture_allowed: nextAudio,
        mic_capture_allowed: pol.mic_capture_allowed && nextAudio,
      });
      await load();
      onRefresh?.();
    } catch (e: any) {
      setError(e?.message || "Failed to update modality permission.");
    }
  };

  const handleAddCustomApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customAppName.trim()) return;
    setError(null);
    const cleanId = `app:${customAppName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
    try {
      await upsertSourcePolicy({
        source_id: cleanId,
        source_type: "application",
        label: customAppName.trim(),
        process_name: customProcess.trim() || `${customAppName.trim()}.exe`,
        window_title: customAppName.trim(),
        scope: customScope,
        video_capture_allowed: customScope === "ignored" ? false : customVideo,
        audio_capture_allowed: customScope === "ignored" ? false : customAudio,
        mic_capture_allowed: customScope === "protected_communication" && micEnabled && customAudio,
      });
      setCustomAppName("");
      setCustomProcess("");
      setStatusMsg(`Added app rule for ${customAppName.trim()}.`);
      await load();
      onRefresh?.();
    } catch (e: any) {
      setError(e?.message || "Failed to add application policy.");
    }
  };

  const handleEmergencyRevoke = async () => {
    setBusy(true);
    setError(null);
    try {
      await revokeAllPermissions();
      setMon(false);
      setMic(false);
      setPolicies([]);
      setStatusMsg("Emergency Stop complete: live capture halted, global monitoring OFF, and all source policies revoked.");
      await load();
      onRefresh?.();
    } catch (e: any) {
      setError(e?.message || "Emergency revocation failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Source-Aware Permissions"
        title="Monitoring Scope"
        subtitle="Live capture defaults to OFF. Enroll specific displays, windows, or apps for video or audio monitoring."
        monitoringActive={captureActive || monitoringEnabled}
        actions={
          <button
            type="button"
            disabled={busy}
            onClick={handleEmergencyRevoke}
            className="gj-btn-destructive"
          >
            <OctagonAlert className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Revoke All &amp; Emergency Stop</span>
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

      {statusMsg && (
        <div role="status" className="gj-card p-3.5 border-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)] text-xs font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Global Monitoring & Active Capture State Hierarchy */}
      <section aria-label="Global Monitoring and Capture State" className="gj-hud-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--gj-border-subtle)]">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`gj-pill ${
                monitoringEnabled
                  ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]"
                  : "bg-[var(--gj-surface-muted)] text-[var(--gj-text-muted)] border border-[var(--gj-border)]"
              }`}
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Global Monitoring: {monitoringEnabled ? "ON" : "OFF (Safe Default)"}</span>
            </span>
            <span
              className={`gj-pill ${
                captureActive
                  ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]"
                  : "bg-[var(--gj-surface-muted)] text-[var(--gj-text-muted)] border border-[var(--gj-border)]"
              }`}
            >
              <Radio className="w-3 h-3" aria-hidden="true" />
              <span>{captureActive ? `Capturing: ${activeSourceId || "active"}` : "Active Capture: Idle"}</span>
            </span>
            <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] text-[var(--gj-text-secondary)]">
              Saved Policies: {policies.length}
            </span>
          </div>
          {!monitoringEnabled && policies.length > 0 && (
            <span className="text-[11px] font-mono text-[var(--gj-amber)]">
              Saved policies are inactive while Global Monitoring is OFF.
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="gj-card-muted p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-[var(--gj-text)]">Global Live Monitoring</div>
              <div className="text-xs text-[var(--gj-text-secondary)]">
                Master consent gate required before any live screen/audio capture can run.
              </div>
            </div>
            <button
              type="button"
              aria-pressed={monitoringEnabled}
              onClick={async () => {
                setError(null);
                try {
                  const res = await setMonitoringEnabled(!monitoringEnabled);
                  setMon(res.monitoring_enabled);
                  onRefresh?.();
                } catch (e: any) {
                  setError(e?.message || "Failed to update global monitoring.");
                }
              }}
              className={`gj-btn-secondary shrink-0 ${
                monitoringEnabled
                  ? "border-[var(--gj-emerald)] text-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)]"
                  : ""
              }`}
            >
              {monitoringEnabled ? "ENABLED" : "DISABLED (SAFE)"}
            </button>
          </div>

          <div className="gj-card-muted p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-[var(--gj-text)]">Echo Explicit Microphone Capture</div>
              <div className="text-xs text-[var(--gj-text-secondary)]">
                Requires both global ON and Protected Call + On-Screen Audio scope.
              </div>
            </div>
            <button
              type="button"
              aria-pressed={micEnabled}
              onClick={async () => {
                setError(null);
                try {
                  const res = await setMicEnabled(!micEnabled);
                  setMic(res.echo_mic_enabled);
                  onRefresh?.();
                } catch (e: any) {
                  setError(e?.message || "Failed to update microphone setting.");
                }
              }}
              className={`gj-btn-secondary shrink-0 ${
                micEnabled
                  ? "border-[var(--gj-emerald)] text-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)]"
                  : ""
              }`}
            >
              {micEnabled ? "MIC ALLOWED" : "MIC OFF"}
            </button>
          </div>
        </div>
      </section>

      <div className="gj-card p-4 border-[var(--gj-amber)] bg-[var(--gj-amber-soft)] text-xs flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[var(--gj-amber)] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <span className="font-bold">Windows Browser Isolation Boundary: </span>
          Selecting a browser window inspects the visible foreground tab via BitBlt and shared system loopback audio — Windows cannot isolate background browser tabs reliably without a browser extension.
        </div>
      </div>

      {/* Custom App Rule Enrollment */}
      <form onSubmit={handleAddCustomApp} className="gj-card p-5 space-y-3">
        <h2 className="gj-section-title flex items-center gap-2">
          <Plus className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
          <span>Enroll App for On-Screen Audio &amp; Video Detection</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center text-xs">
          <input
            type="text"
            value={customAppName}
            onChange={(e) => setCustomAppName(e.target.value)}
            placeholder="App Name (e.g. Zoom, Discord)"
            aria-label="Application Name"
            className="gj-input px-3 py-2"
          />
          <input
            type="text"
            value={customProcess}
            onChange={(e) => setCustomProcess(e.target.value)}
            placeholder="Process (e.g. Zoom.exe)"
            aria-label="Process Name"
            className="gj-input px-3 py-2"
          />
          <select
            value={customScope}
            onChange={(e) => setCustomScope(e.target.value as SourceScope)}
            aria-label="Default Scope"
            className="gj-input px-3 py-2"
          >
            <option value="protected_communication">Protected Call</option>
            <option value="analysis_only">Analysis Only</option>
            <option value="ignored">Ignored</option>
          </select>
          <div className="flex items-center gap-4 px-1">
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={customVideo}
                onChange={(e) => setCustomVideo(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#C52B3A]"
              />
              <span>Video</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={customAudio}
                onChange={(e) => setCustomAudio(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#C52B3A]"
              />
              <span>Audio</span>
            </label>
          </div>
          <button type="submit" className="gj-btn-primary">
            Add App Policy
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section aria-label="Available Displays and Windows" className="gj-card p-5 space-y-3">
          <h2 className="gj-section-title flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            <span>Open Displays &amp; Windows ({sources.length})</span>
          </h2>
          {sources.length === 0 ? (
            <div className="gj-card-muted p-6 text-xs text-[var(--gj-text-muted)]">
              No active displays or windows reported by local core. Refresh or add an application rule above.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto gj-scroll-thin">
              {sources.map((src) => {
                const pref = getModPref(src.id);
                return (
                  <div key={src.id} className="gj-card-muted p-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--gj-text)] truncate">{src.name}</span>
                      <span className="font-mono text-[11px] text-[var(--gj-text-muted)]">
                        {(src as any).process_name || src.kind}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--gj-text-secondary)]">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                        <input
                          type="checkbox"
                          checked={pref.video}
                          onChange={(e) =>
                            setModalityPrefs((p) => ({
                              ...p,
                              [src.id]: { ...pref, video: e.target.checked },
                            }))
                          }
                          className="w-3.5 h-3.5 accent-[#C52B3A]"
                        />
                        <Video className="w-3 h-3" aria-hidden="true" /> On-Screen Video
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                        <input
                          type="checkbox"
                          checked={pref.audio}
                          onChange={(e) =>
                            setModalityPrefs((p) => ({
                              ...p,
                              [src.id]: { ...pref, audio: e.target.checked },
                            }))
                          }
                          className="w-3.5 h-3.5 accent-[#C52B3A]"
                        />
                        <Volume2 className="w-3 h-3" aria-hidden="true" /> On-Screen Audio
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => assignScope(src, "protected_communication")}
                        className="gj-btn-secondary"
                      >
                        <Shield className="w-3 h-3 text-[var(--gj-crimson)]" aria-hidden="true" />
                        <span>Protected Call</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => assignScope(src, "analysis_only")}
                        className="gj-btn-secondary"
                      >
                        <Eye className="w-3 h-3" aria-hidden="true" />
                        <span>Analysis Only</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => assignScope(src, "ignored")}
                        className="gj-btn-secondary text-[var(--gj-text-muted)]"
                      >
                        <EyeOff className="w-3 h-3" aria-hidden="true" />
                        <span>Ignore</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section aria-label="Configured Application and Source Policies" className="gj-card p-5 space-y-3">
          <h2 className="gj-section-title">Configured App Policies ({policies.length})</h2>
          {policies.length === 0 ? (
            <div className="gj-card-muted p-6 text-center text-xs text-[var(--gj-text-muted)]">
              No apps allowlisted yet. Every unlisted window defaults to IGNORED.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto gj-scroll-thin">
              {policies.map((pol) => {
                const eff = resolvePolicyEffectiveState(pol, {
                  monitoringEnabled,
                  captureActive,
                  activeSourceId,
                  sources,
                });
                return (
                  <div key={pol.source_id} className="gj-card-muted p-3 text-xs space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[var(--gj-text)] truncate">{pol.label}</span>
                          <span className={`gj-pill ${toneClasses(eff.tone)}`}>{eff.label}</span>
                        </div>
                        {pol.process_name && (
                          <div className="font-mono text-[11px] text-[var(--gj-text-muted)] mt-0.5">
                            Process: {pol.process_name}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)]">
                          {pol.scope}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteSourcePolicy(pol.source_id);
                            await load();
                            onRefresh?.();
                          }}
                          className="text-[var(--gj-crimson)] hover:opacity-75 cursor-pointer p-1"
                          aria-label={`Remove ${pol.label}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {pol.scope !== "ignored" && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          aria-pressed={pol.video_capture_allowed}
                          onClick={() => toggleExistingModality(pol, "video_capture_allowed")}
                          className={`gj-btn-secondary ${
                            pol.video_capture_allowed
                              ? "border-[var(--gj-emerald)] text-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)]"
                              : "text-[var(--gj-text-muted)]"
                          }`}
                        >
                          <Video className="w-3 h-3" aria-hidden="true" />
                          <span>On-Screen Video: {pol.video_capture_allowed ? "ON" : "OFF"}</span>
                        </button>
                        <button
                          type="button"
                          aria-pressed={pol.audio_capture_allowed}
                          onClick={() => toggleExistingModality(pol, "audio_capture_allowed")}
                          className={`gj-btn-secondary ${
                            pol.audio_capture_allowed
                              ? "border-[var(--gj-emerald)] text-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)]"
                              : "text-[var(--gj-text-muted)]"
                          }`}
                        >
                          <Volume2 className="w-3 h-3" aria-hidden="true" />
                          <span>On-Screen Audio: {pol.audio_capture_allowed ? "ON" : "OFF"}</span>
                        </button>
                      </div>
                    )}

                    {pol.browser_limitation && (
                      <div className="text-[11px] text-[var(--gj-amber)]">{pol.browser_limitation}</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default ScopePage;
