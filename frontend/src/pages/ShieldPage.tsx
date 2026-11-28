import React, { useEffect, useState, useCallback } from "react";
import { ShieldCheck, ShieldAlert, VolumeX, CheckCircle2, RotateCcw, RefreshCw } from "lucide-react";
import {
  fetchShieldIncidents,
  muteShieldSource,
  sendIncidentFeedback,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";
import {
  resolveBehavioralPosture,
  resolveDevicePosture,
  resolveMediaPosture,
  toneClasses,
} from "../utils/securityReadiness";

export const ShieldPage: React.FC = () => {
  const [incidents, setIncidents] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [domains, setDomains] = useState<Record<string, any>>({});
  const [mutedSources, setMutedSources] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetchShieldIncidents(100);
      const list = res.incidents || [];
      setIncidents(list);
      setDomains(res.domains || {});
      setMutedSources(res.muted_sources || []);
      if (list.length && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch {
      // ignore
    }
  }, [selectedId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleFeedback = async (id: string, status: "reviewed" | "false_positive" | "open") => {
    setBusyId(id);
    try {
      await sendIncidentFeedback(id, status);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const selectedIncident = incidents.find((i) => i.id === selectedId) || incidents[0] || null;

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module F • Genjutsu Shield"
        title="Shield Correlation"
        subtitle="Correlates Media, Behavioral, and Windows Host risk tracks with reversible operator actions."
        actions={
          <button type="button" onClick={load} className="gj-btn-secondary">
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Refresh Correlations</span>
          </button>
        }
      />

      {/* Three Independent Domain Posture Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { k: "mediaManipulationRisk", title: "Media Manipulation (Vision / Echo)", assessment: resolveMediaPosture(domains.mediaManipulationRisk, null) },
          { k: "behavioralConsistency", title: "Behavioral Consistency (Cadence)", assessment: resolveBehavioralPosture(domains.behavioralConsistency) },
          { k: "deviceRisk", title: "Device & Logon Risk (Sentinel)", assessment: resolveDevicePosture(domains.deviceRisk) },
        ].map(({ k, title, assessment }) => (
          <div key={k} className="gj-card p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">{title}</div>
              <span className={`gj-pill ${toneClasses(assessment.tone)}`}>
                {assessment.badgeLabel}
              </span>
            </div>
            <div className="text-xl font-black tabular-nums text-[var(--gj-text)]">
              {assessment.valueLabel}
            </div>
            <div className="text-[11px] text-[var(--gj-text-muted)] leading-snug">
              {assessment.detailText}
            </div>
          </div>
        ))}
      </div>

      {mutedSources.length > 0 && (
        <div className="gj-card p-3.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[var(--gj-text)]">Muted Alert Sources:</span>
          {mutedSources.map((src) => (
            <button
              key={src}
              type="button"
              onClick={async () => {
                await muteShieldSource(src, false);
                await load();
              }}
              className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] cursor-pointer hover:border-[var(--gj-crimson)]"
            >
              {src} (unmute ×)
            </button>
          ))}
        </div>
      )}

      {/* Two-Pane Investigation Queue + Detail Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 gj-card p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            Incident Queue ({incidents.length})
          </h2>

          {incidents.length === 0 ? (
            <div className="gj-card-muted p-6 text-center text-xs text-[var(--gj-text-muted)]">
              No correlated incidents recorded yet. Incidents appear when domain triggers align within active monitoring scopes.
            </div>
          ) : (
            <div className="space-y-2 max-h-[460px] overflow-y-auto gj-scroll-thin pr-1">
              {incidents.map((inc) => {
                const isSelected = selectedIncident?.id === inc.id;
                return (
                  <button
                    key={inc.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(inc.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? "bg-[var(--gj-surface-hover)] border-[var(--gj-crimson)]"
                        : "gj-card-muted hover:border-[var(--gj-border-strong)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[var(--gj-text)] truncate">{inc.title}</span>
                      <span className="gj-pill bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)] shrink-0">
                        {inc.severity}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[var(--gj-text-muted)]">
                      <span>{inc.source_id || "system"}</span>
                      <span>{inc.status}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 gj-hud-panel p-5 space-y-4">
          {!selectedIncident ? (
            <div className="p-10 text-center text-xs text-[var(--gj-text-muted)]">
              Select an incident from the queue to inspect cross-module evidence and apply triage actions.
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--gj-border-subtle)]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-bold text-sm text-[var(--gj-text)]">
                    <ShieldAlert className="w-4 h-4 text-[var(--gj-crimson)] shrink-0" aria-hidden="true" />
                    <span>{selectedIncident.title}</span>
                  </div>
                  <div className="font-mono text-[11px] text-[var(--gj-text-muted)]">
                    ID {selectedIncident.id} • Source: {selectedIncident.source_id || "host"}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="gj-pill bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]">
                    {selectedIncident.severity}
                  </span>
                  <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)]">
                    {selectedIncident.status}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="font-mono uppercase text-xs tracking-wider text-[var(--gj-text-muted)]">
                  Correlation Explanation
                </div>
                <p className="text-sm text-[var(--gj-text-secondary)] leading-relaxed">
                  {selectedIncident.explanation}
                </p>
              </div>

              {(selectedIncident.evidence || []).length > 0 && (
                <div className="space-y-2">
                  <div className="font-mono uppercase text-xs tracking-wider text-[var(--gj-text-muted)]">
                    Supporting Signals
                  </div>
                  <div className="space-y-1.5">
                    {selectedIncident.evidence.map((ev: any, idx: number) => (
                      <div key={idx} className="gj-card-muted p-2.5 font-mono text-xs">
                        {JSON.stringify(ev)}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(selectedIncident.recommended_actions || []).length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono uppercase text-xs tracking-wider text-[var(--gj-text-muted)]">
                    Recommended Operator Steps
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--gj-text-secondary)]">
                    {selectedIncident.recommended_actions.map((act: string, i: number) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--gj-border-subtle)]">
                <button
                  type="button"
                  disabled={busyId === selectedIncident.id}
                  onClick={() => handleFeedback(selectedIncident.id, "reviewed")}
                  className="gj-btn-secondary border-[var(--gj-emerald)] text-[var(--gj-emerald)]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mark Reviewed</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === selectedIncident.id}
                  onClick={() => handleFeedback(selectedIncident.id, "false_positive")}
                  className="gj-btn-secondary"
                >
                  False Positive
                </button>
                {selectedIncident.status !== "open" && (
                  <button
                    type="button"
                    disabled={busyId === selectedIncident.id}
                    onClick={() => handleFeedback(selectedIncident.id, "open")}
                    className="gj-btn-secondary"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reopen</span>
                  </button>
                )}
                {selectedIncident.source_id && (
                  <button
                    type="button"
                    onClick={async () => {
                      await muteShieldSource(selectedIncident.source_id, true);
                      await load();
                    }}
                    className="gj-btn-secondary text-[var(--gj-text-muted)]"
                  >
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mute Source</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default ShieldPage;
