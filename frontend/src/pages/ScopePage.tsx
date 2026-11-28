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
} from "lucide-react";
import {
  CaptureSource,
  SourcePolicy,
  SourceScope,
  deleteSourcePolicy,
  fetchScopeState,
  revokeAllPermissions,
  setMicEnabled,
  setMonitoringEnabled,
  upsertSourcePolicy,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";

interface ScopePageProps {
  sources?: CaptureSource[];
  onRefresh?: () => void;
}

export const ScopePage: React.FC<ScopePageProps> = ({ sources = [], onRefresh }) => {
  const [monitoringEnabled, setMon] = useState(false);
  const [micEnabled, setMic] = useState(false);
  const [policies, setPolicies] = useState<SourcePolicy[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [modalityPrefs, setModalityPrefs] = useState<Record<string, { video: boolean; audio: boolean }>>({});

  const [customAppName, setCustomAppName] = useState("");
  const [customProcess, setCustomProcess] = useState("");
  const [customScope, setCustomScope] = useState<SourceScope>("protected_communication");
  const [customVideo, setCustomVideo] = useState(true);
  const [customAudio, setCustomAudio] = useState(true);

  const getModPref = (id: string) => modalityPrefs[id] || { video: true, audio: true };

  const load = useCallback(async () => {
    try {
      const s = await fetchScopeState();
      setMon(s.monitoring_enabled);
      setMic(s.echo_mic_enabled);
      setPolicies(s.policies);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const assignScope = async (src: CaptureSource, scope: SourceScope) => {
    const pref = getModPref(src.id);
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
      `Saved ${src.name} -> ${scope} (Video: ${pref.video ? "ON" : "OFF"}, Audio: ${pref.audio ? "ON" : "OFF"})`
    );
    await load();
    onRefresh?.();
  };

  const toggleExistingModality = async (
    pol: SourcePolicy,
    field: "video_capture_allowed" | "audio_capture_allowed"
  ) => {
    const nextVideo =
      field === "video_capture_allowed" ? !pol.video_capture_allowed : pol.video_capture_allowed;
    const nextAudio =
      field === "audio_capture_allowed" ? !pol.audio_capture_allowed : pol.audio_capture_allowed;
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
  };

  const handleAddCustomApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customAppName.trim()) return;
    const cleanId = `app:${customAppName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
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
    setStatusMsg(`Added app rule for ${customAppName.trim()}`);
    await load();
    onRefresh?.();
  };

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Source-Aware Permissions"
        title="App Scope for On-Screen Audio & Video"
        subtitle="Live capture defaults to OFF. Enroll specific displays, windows, or apps for on-screen video deepfakes, on-screen audio calls, or both."
        actions={
          <button
            type="button"
            onClick={async () => {
              await revokeAllPermissions();
              setStatusMsg("Emergency revocation complete: monitoring OFF and all policies cleared.");
              await load();
              onRefresh?.();
            }}
            className="gj-btn-destructive"
          >
            <OctagonAlert className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Revoke All & Emergency Stop</span>
          </button>
        }
      />

      {statusMsg && (
        <div role="status" className="gj-card p-3.5 border-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)] text-xs font-semibold">
          {statusMsg}
        </div>
      )}

      <div className="gj-card p-4 border-[var(--gj-amber)] bg-[var(--gj-amber-soft)] text-xs flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[var(--gj-amber)] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <span className="font-bold">Windows Browser Isolation Boundary: </span>
          Selecting a browser window inspects the visible foreground tab via BitBlt and shared system loopback audio — Windows cannot isolate background browser tabs reliably without a browser extension.
        </div>
      </div>

      {/* Global Permission Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="gj-card p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-[var(--gj-text)]">Global Live Monitoring</div>
            <div className="text-xs text-[var(--gj-text-secondary)]">
              Required before any live screen/audio capture runs (Default: OFF).
            </div>
          </div>
          <button
            type="button"
            aria-pressed={monitoringEnabled}
            onClick={async () => {
              const res = await setMonitoringEnabled(!monitoringEnabled);
              setMon(res.monitoring_enabled);
              onRefresh?.();
            }}
            className={`gj-btn-secondary ${
              monitoringEnabled
                ? "border-[var(--gj-emerald)] text-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)]"
                : ""
            }`}
          >
            {monitoringEnabled ? "ENABLED" : "DISABLED (SAFE)"}
          </button>
        </div>

        <div className="gj-card p-5 flex items-center justify-between gap-4">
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
              const res = await setMicEnabled(!micEnabled);
              setMic(res.echo_mic_enabled);
              onRefresh?.();
            }}
            className={`gj-btn-secondary ${
              micEnabled
                ? "border-[var(--gj-emerald)] text-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)]"
                : ""
            }`}
          >
            {micEnabled ? "MIC ALLOWED" : "MIC OFF"}
          </button>
        </div>
      </div>

      {/* Custom App Rule Enrollment */}
      <form onSubmit={handleAddCustomApp} className="gj-hud-panel p-5 space-y-3">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Plus className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
          Enroll App for On-Screen Audio & Video Detection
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
        <section className="gj-card p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            Open Displays & Windows ({sources.length})
          </h2>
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
        </section>

        <section className="gj-card p-5 space-y-3">
          <h2 className="text-sm font-bold">Configured App Policies ({policies.length})</h2>
          {policies.length === 0 ? (
            <div className="gj-card-muted p-6 text-center text-xs text-[var(--gj-text-muted)]">
              No apps allowlisted yet. Every unlisted window defaults to IGNORED.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto gj-scroll-thin">
              {policies.map((pol) => (
                <div key={pol.source_id} className="gj-card-muted p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-[var(--gj-text)] truncate">{pol.label}</span>
                      {pol.process_name && (
                        <span className="ml-2 font-mono text-[10px] text-[var(--gj-text-muted)]">
                          ({pol.process_name})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)]">
                        {pol.scope}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteSourcePolicy(pol.source_id);
                          await load();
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
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default ScopePage;
