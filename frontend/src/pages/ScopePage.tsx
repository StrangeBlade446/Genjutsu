import React, { useEffect, useState, useCallback } from "react";
import { SlidersHorizontal, Shield, Eye, EyeOff, Info, OctagonAlert, Trash2 } from "lucide-react";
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
    await upsertSourcePolicy({
      source_id: src.id,
      source_type: src.kind || "window",
      label: src.title || src.name,
      process_name: (src as any).process_name || null,
      window_title: src.title || src.name,
      scope,
      mic_capture_allowed: scope === "protected_communication" && micEnabled,
    });
    setStatusMsg(`Updated policy for ${src.name} -> ${scope}`);
    await load();
    onRefresh?.();
  };

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Source-Aware Permissions"
        title="Choose What Genjutsu Protects"
        subtitle="Genjutsu starts OFF by default. Explicitly enroll only the calls you want shielded vs media-only windows, and leave private workspaces IGNORED."
        actions={
          <button
            type="button"
            onClick={async () => {
              await revokeAllPermissions();
              setStatusMsg("Emergency revocation complete: monitoring OFF and all source policies cleared.");
              await load();
              onRefresh?.();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#C52B3A] text-white cursor-pointer"
          >
            <OctagonAlert className="w-3.5 h-3.5" />
            Revoke All & Emergency Stop
          </button>
        }
      />

      {statusMsg && (
        <div className="gj-card p-3.5 border-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)] text-xs font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Honest Browser Isolation Notice */}
      <div className="gj-card p-4 border-[var(--gj-amber)] bg-[var(--gj-amber-soft)] text-xs flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[var(--gj-amber)] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Windows Browser Isolation Boundary: </span>
          Selecting a browser window inspects the visible foreground tab via BitBlt and shared system loopback audio — Windows cannot isolate background browser tabs reliably without an extension.
        </div>
      </div>

      {/* Global Permission Switches */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="gj-card p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold">Global Live Monitoring Permission</div>
            <div className="text-xs text-[var(--gj-text-secondary)]">
              Must be ON before any live screen/window capture starts (Default: OFF).
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              const res = await setMonitoringEnabled(!monitoringEnabled);
              setMon(res.monitoring_enabled);
              onRefresh?.();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              monitoringEnabled
                ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)] border border-[var(--gj-emerald)]/40"
                : "gj-card-muted text-[var(--gj-text-secondary)]"
            }`}
          >
            {monitoringEnabled ? "ENABLED" : "DISABLED (SAFE)"}
          </button>
        </div>

        <div className="gj-card p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold">Echo Explicit Microphone Capture</div>
            <div className="text-xs text-[var(--gj-text-secondary)]">
              Requires both global ON and per-source Protected Communication scope.
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              const res = await setMicEnabled(!micEnabled);
              setMic(res.echo_mic_enabled);
              onRefresh?.();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              micEnabled
                ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)] border border-[var(--gj-emerald)]/40"
                : "gj-card-muted text-[var(--gj-text-secondary)]"
            }`}
          >
            {micEnabled ? "MIC ALLOWED" : "MIC OFF"}
          </button>
        </div>
      </div>

      {/* Discovered Windows & Scopes Onboarding */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="gj-card p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[var(--gj-crimson)]" />
            Discovered Displays & Windows ({sources.length})
          </h2>
          <div className="space-y-2 max-h-[380px] overflow-y-auto gj-scroll-thin">
            {sources.map((src) => (
              <div key={src.id} className="gj-card-muted p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold truncate">{src.name}</span>
                  <span className="font-mono text-[11px] text-[var(--gj-text-muted)]">
                    {(src as any).process_name || src.kind}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => assignScope(src, "protected_communication")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold gj-card hover:border-[var(--gj-crimson)] cursor-pointer"
                  >
                    <Shield className="w-3 h-3 text-[var(--gj-crimson)]" />
                    Protected Call
                  </button>
                  <button
                    type="button"
                    onClick={() => assignScope(src, "analysis_only")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold gj-card cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    Analysis Only
                  </button>
                  <button
                    type="button"
                    onClick={() => assignScope(src, "ignored")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold gj-card text-[var(--gj-text-muted)] cursor-pointer"
                  >
                    <EyeOff className="w-3 h-3" />
                    Ignore
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Active Policies */}
        <section className="gj-card p-5 space-y-3">
          <h2 className="text-sm font-bold">Configured Source Policies ({policies.length})</h2>
          {policies.length === 0 ? (
            <div className="gj-card-muted p-6 text-center text-xs text-[var(--gj-text-muted)]">
              No sources allowlisted yet. Every unlisted window defaults to IGNORED.
            </div>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto gj-scroll-thin">
              {policies.map((pol) => (
                <div key={pol.source_id} className="gj-card-muted p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold truncate">{pol.label}</span>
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
                        className="text-[var(--gj-crimson)] hover:opacity-75 cursor-pointer"
                        aria-label={`Remove ${pol.label}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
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
