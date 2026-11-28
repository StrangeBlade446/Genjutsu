import React, { useEffect, useState, useCallback } from "react";
import { ShieldCheck, ShieldAlert, VolumeX, CheckCircle2, RotateCcw, RefreshCw } from "lucide-react";
import {
  fetchShieldIncidents,
  muteShieldSource,
  sendIncidentFeedback,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";

export const ShieldPage: React.FC = () => {
  const [incidents, setIncidents] = useState<any[]>([]);
  const [domains, setDomains] = useState<Record<string, any>>({});
  const [mutedSources, setMutedSources] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetchShieldIncidents(100);
      setIncidents(res.incidents || []);
      setDomains(res.domains || {});
      setMutedSources(res.muted_sources || []);
    } catch {
      // ignore
    }
  }, []);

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

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module F • Genjutsu Shield"
        title="Independent Multi-Domain Risk & Correlated Incidents"
        subtitle="Genjutsu maintains separate risk tracks for media integrity, communication scams, behavioral cadence, and Windows host security — escalating only when evidence warrants."
        actions={
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold gj-card cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Correlations
          </button>
        }
      />

      {/* Four Independent Domain Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { k: "mediaManipulationRisk", title: "Media Manipulation (Vision/Echo)", val: domains.mediaManipulationRisk?.score, unit: "risk", status: domains.mediaManipulationRisk?.status },
          { k: "interactionRisk", title: "Interaction Risk (Sense)", val: domains.interactionRisk?.score, unit: "risk", status: domains.interactionRisk?.status },
          { k: "behavioralConsistency", title: "Behavioral Consistency (Cadence)", val: domains.behavioralConsistency?.consistency_score, unit: "match", status: domains.behavioralConsistency?.status },
          { k: "deviceRisk", title: "Device & Logon Risk (Sentinel)", val: domains.deviceRisk?.score, unit: "risk", status: domains.deviceRisk?.status },
        ].map((card) => (
          <div key={card.k} className="gj-card p-4 space-y-2">
            <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">{card.title}</div>
            <div className="text-2xl font-extrabold">
              {typeof card.val === "number" ? `${Math.round(card.val * 100)}%` : "N/A"}
            </div>
            <div className="gj-pill bg-[var(--gj-surface-muted)] text-[var(--gj-text-secondary)]">
              {card.status || "idle"}
            </div>
          </div>
        ))}
      </div>

      {/* Muted Sources Strip */}
      {mutedSources.length > 0 && (
        <div className="gj-card p-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold">Muted Alert Sources:</span>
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

      {/* Correlated Incidents Feed */}
      <section className="gj-card p-5 space-y-4">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--gj-crimson)]" />
          Correlated Incidents & Reversible Triage ({incidents.length})
        </h2>

        {incidents.length === 0 ? (
          <div className="gj-card-muted p-6 text-center text-xs text-[var(--gj-text-muted)]">
            No correlated incidents recorded yet. Incidents appear when independent domain triggers align or high-confidence coercion occurs inside protected communications.
          </div>
        ) : (
          <div className="space-y-3">
            {incidents.map((inc) => (
              <div key={inc.id} className="gj-card-muted p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold">
                    <ShieldAlert
                      className={`w-4 h-4 ${
                        inc.severity === "critical" || inc.severity === "high"
                          ? "text-[var(--gj-crimson)]"
                          : "text-[var(--gj-amber)]"
                      }`}
                    />
                    <span>{inc.title}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="gj-pill bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]">
                      {inc.severity}
                    </span>
                    <span className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)]">
                      {inc.status}
                    </span>
                  </div>
                </div>

                <p className="text-[var(--gj-text-secondary)]">{inc.explanation}</p>

                {(inc.recommended_actions || []).length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--gj-text-muted)]">
                    {inc.recommended_actions.map((act: string, i: number) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyId === inc.id}
                    onClick={() => handleFeedback(inc.id, "reviewed")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold gj-card hover:border-[var(--gj-emerald)] cursor-pointer"
                  >
                    <CheckCircle2 className="w-3 h-3 text-[var(--gj-emerald)]" />
                    Mark Reviewed
                  </button>
                  <button
                    type="button"
                    disabled={busyId === inc.id}
                    onClick={() => handleFeedback(inc.id, "false_positive")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold gj-card hover:border-[var(--gj-amber)] cursor-pointer"
                  >
                    False Positive
                  </button>
                  {inc.status !== "open" && (
                    <button
                      type="button"
                      disabled={busyId === inc.id}
                      onClick={() => handleFeedback(inc.id, "open")}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold gj-card cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reopen
                    </button>
                  )}
                  {inc.source_id && (
                    <button
                      type="button"
                      onClick={async () => {
                        await muteShieldSource(inc.source_id, true);
                        await load();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold gj-card text-[var(--gj-text-muted)] cursor-pointer"
                    >
                      <VolumeX className="w-3 h-3" />
                      Mute Source
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default ShieldPage;
