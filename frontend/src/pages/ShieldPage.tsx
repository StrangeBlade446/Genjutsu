import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  VolumeX,
  CheckCircle2,
  RotateCcw,
  RefreshCw,
  AlertTriangle,
  Clock,
  Link2,
  Info,
} from "lucide-react";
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

const SEVERITY_RANK: Record<string, number> = {
  critical: 4,
  danger: 3,
  high: 3,
  caution: 2,
  medium: 2,
  warning: 2,
  info: 1,
  low: 1,
};

export function sortIncidentsByPriority(list: any[]): any[] {
  return [...list].sort((a, b) => {
    const aOpen = a.status === "open" ? 1 : 0;
    const bOpen = b.status === "open" ? 1 : 0;
    if (aOpen !== bOpen) return bOpen - aOpen;
    const sevDiff =
      (SEVERITY_RANK[String(b.severity || "").toLowerCase()] || 0) -
      (SEVERITY_RANK[String(a.severity || "").toLowerCase()] || 0);
    if (sevDiff !== 0) return sevDiff;
    return Number(b.ts || b.created_at || 0) - Number(a.ts || a.created_at || 0);
  });
}

export function findRelatedIncidents(target: any, allIncidents: any[]): any[] {
  if (!target) return [];
  return allIncidents.filter((other) => {
    if (other.id === target.id) return false;
    if (target.correlation_id && other.correlation_id === target.correlation_id) return true;
    if (target.source_id && other.source_id === target.source_id) return true;
    return false;
  });
}

interface ShieldPageProps {
  autoLoad?: boolean;
  initialIncidents?: any[];
  initialDomains?: Record<string, any>;
}

export const ShieldPage: React.FC<ShieldPageProps> = ({
  autoLoad = true,
  initialIncidents = [],
  initialDomains = {},
}) => {
  const [incidents, setIncidents] = useState<any[]>(initialIncidents);
  const [selectedId, setSelectedId] = useState<string | null>(initialIncidents[0]?.id || null);
  const [domains, setDomains] = useState<Record<string, any>>(initialDomains);
  const [mutedSources, setMutedSources] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "reviewed" | "false_positive">("all");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchShieldIncidents(100);
      const list = res.incidents || [];
      setIncidents(list);
      setDomains(res.domains || {});
      setMutedSources(res.muted_sources || []);
      if (list.length && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch (e: any) {
      setError(e?.message || "Failed to fetch Shield correlations.");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    if (autoLoad) {
      load();
    }
  }, [autoLoad, load]);

  const handleFeedback = async (id: string, status: "reviewed" | "false_positive" | "open") => {
    setBusyId(id);
    setError(null);
    try {
      await sendIncidentFeedback(id, status);
      await load();
    } catch (e: any) {
      setError(e?.message || "Failed to update incident triage state.");
    } finally {
      setBusyId(null);
    }
  };

  const mediaAssessment = resolveMediaPosture(domains.mediaManipulationRisk, null);
  const behavioralAssessment = resolveBehavioralPosture(domains.behavioralConsistency);
  const deviceAssessment = resolveDevicePosture(domains.deviceRisk);

  const anyDomainAssessed =
    mediaAssessment.state === "RESULT_AVAILABLE" ||
    behavioralAssessment.state === "RESULT_AVAILABLE" ||
    deviceAssessment.state === "RESULT_AVAILABLE";

  const orderedIncidents = useMemo(() => {
    const filtered = incidents.filter((inc) => {
      if (statusFilter !== "all" && inc.status !== statusFilter) return false;
      if (severityFilter !== "all" && String(inc.severity || "").toLowerCase() !== severityFilter) {
        return false;
      }
      return true;
    });
    return sortIncidentsByPriority(filtered);
  }, [incidents, statusFilter, severityFilter]);

  const selectedIncident =
    orderedIncidents.find((i) => i.id === selectedId) || orderedIncidents[0] || null;

  const relatedIncidents = useMemo(
    () => findRelatedIncidents(selectedIncident, incidents),
    [selectedIncident, incidents]
  );

  const sortedEvidence = useMemo(() => {
    const evList = [...(selectedIncident?.evidence || [])];
    return evList.sort((a, b) => Number(a?.ts || 0) - Number(b?.ts || 0));
  }, [selectedIncident]);

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module F • Genjutsu Shield"
        title="Shield Correlation"
        subtitle="Correlates Media, Behavioral, and Windows Host risk tracks with reversible operator actions."
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={load}
            className="gj-btn-secondary"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{loading ? "Refreshing..." : "Refresh Correlations"}</span>
          </button>
        }
      />

      {error && (
        <div
          role="alert"
          className="gj-card p-3.5 border-[var(--gj-crimson-solid)] bg-[var(--gj-crimson-soft)] text-xs text-[var(--gj-crimson)] flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={load} className="gj-btn-secondary">
            Retry
          </button>
        </div>
      )}

      {/* Three Independent Domain Posture Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { k: "mediaManipulationRisk", title: "Media Manipulation (Vision / Echo)", assessment: mediaAssessment },
          { k: "behavioralConsistency", title: "Behavioral Consistency (Cadence)", assessment: behavioralAssessment },
          { k: "deviceRisk", title: "Device & Logon Risk (Sentinel)", assessment: deviceAssessment },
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
        <section aria-label="Incident Queue" className="lg:col-span-5 gj-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="gj-section-title flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>Incident Queue ({orderedIncidents.length})</span>
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by incident status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="gj-input px-2.5 py-1.5 text-xs flex-1"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="reviewed">Reviewed</option>
              <option value="false_positive">False Positive</option>
            </select>
            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="gj-input px-2.5 py-1.5 text-xs flex-1"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="danger">Danger</option>
              <option value="caution">Caution</option>
              <option value="info">Info</option>
            </select>
          </div>

          {incidents.length === 0 ? (
            <div className="gj-card-muted p-5 text-xs text-[var(--gj-text-secondary)] space-y-2 leading-relaxed">
              <div className="font-bold text-[var(--gj-text)]">
                {anyDomainAssessed
                  ? "No Correlated Incidents Recorded"
                  : "Monitoring Sources Currently Unassessed"}
              </div>
              <p className="text-[var(--gj-text-muted)]">
                {anyDomainAssessed
                  ? "Assessed domains have not produced overlapping high-risk triggers. Absence of incidents does not guarantee security across unmonitored channels."
                  : "Shield correlates synthetic media (Vision/Echo), behavioral consistency (Cadence), and Windows host telemetry (Sentinel). Enable live capture or run module scans to populate evidence."}
              </p>
            </div>
          ) : orderedIncidents.length === 0 ? (
            <div className="gj-card-muted p-5 text-xs text-[var(--gj-text-muted)] space-y-2">
              <p>No incidents match the selected status or severity filter.</p>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setSeverityFilter("all");
                }}
                className="gj-btn-secondary"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="space-y-2 max-h-[460px] overflow-y-auto gj-scroll-thin pr-1">
              {orderedIncidents.map((inc) => {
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

        <section aria-label="Incident Evidence Inspector" className="lg:col-span-7 gj-hud-panel p-5 space-y-4">
          {!selectedIncident ? (
            <div className="p-8 text-xs text-[var(--gj-text-muted)] space-y-2">
              <div className="font-bold text-[var(--gj-text)]">No Incident Selected</div>
              <p>
                {incidents.length === 0
                  ? "When correlated signals arrive from Vision, Echo, Cadence, or Sentinel, select an incident here to inspect its evidence timeline and apply reversible actions."
                  : "Select an incident from the queue to inspect cross-module evidence and apply triage actions."}
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--gj-border-subtle)]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-bold text-sm text-[var(--gj-text)]">
                    <ShieldAlert className="w-4 h-4 text-[var(--gj-crimson)] shrink-0" aria-hidden="true" />
                    <span>{selectedIncident.title}</span>
                  </div>
                  <div className="font-mono text-[11px] text-[var(--gj-text-muted)] flex flex-wrap gap-x-3 gap-y-1">
                    <span>ID {selectedIncident.id}</span>
                    <span>Source: {selectedIncident.source_id || "host"}</span>
                    {selectedIncident.correlation_id && (
                      <span>Correlation: {selectedIncident.correlation_id}</span>
                    )}
                    {typeof selectedIncident.confidence === "number" && (
                      <span>Confidence: {Math.round(selectedIncident.confidence * 100)}%</span>
                    )}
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

              {/* Chronological Evidence Timeline */}
              <div className="space-y-2">
                <div className="font-mono uppercase text-xs tracking-wider text-[var(--gj-text-muted)]">
                  Chronological Evidence Timeline
                </div>
                {sortedEvidence.length === 0 ? (
                  <div className="gj-card-muted p-3 text-[11px] text-[var(--gj-amber)] flex items-center gap-2">
                    <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Incomplete evidence: no granular signal records were attached to this incident.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sortedEvidence.map((ev: any, idx: number) => (
                      <div key={idx} className="gj-card-muted p-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-bold text-[var(--gj-text)]">
                            {ev.module || ev.domain || ev.kind || `Signal ${idx + 1}`}
                          </span>
                          {ev.ts && (
                            <span className="text-[var(--gj-text-muted)] inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              {new Date(Number(ev.ts) * 1000).toLocaleTimeString()}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--gj-text-secondary)]">
                          {ev.summary || ev.detail || ev.reason || JSON.stringify(ev)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {relatedIncidents.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono uppercase text-xs tracking-wider text-[var(--gj-text-muted)] flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Related Incidents ({relatedIncidents.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {relatedIncidents.map((rel) => (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => setSelectedId(rel.id)}
                        className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] hover:border-[var(--gj-crimson)] cursor-pointer"
                      >
                        {rel.title} ({rel.status})
                      </button>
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
