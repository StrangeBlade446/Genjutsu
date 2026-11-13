import React, { useState, useEffect } from "react";
import {
  History,
  ShieldAlert,
  Search,
  Filter,
  Trash2,
  Calendar,
  AlertTriangle,
  CheckCircle,
  FileText,
  Clock,
  Layers,
  Info,
  X,
  RefreshCw,
} from "lucide-react";
import { AlertItem, fetchAlerts, clearEvents } from "../services/api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { Dialog } from "../components/ui/Dialog";

interface HistoryPageProps {
  alerts: AlertItem[];
  onRefresh: () => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  alerts: initialAlerts,
  onRefresh,
}) => {
  const [alerts, setAlerts] = useState<AlertItem[]>(initialAlerts);
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [modalityFilter, setModalityFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedAlert, setSelectedAlert] = useState<AlertItem | null>(null);
  const [isPurgeModalOpen, setIsPurgeModalOpen] = useState(false);
  const [isPurging, setIsPurging] = useState(false);
  const [purgeSuccess, setPurgeSuccess] = useState(false);

  useEffect(() => {
    fetchAlerts(200)
      .then((data) => setAlerts(data))
      .catch(() => {});
  }, [initialAlerts]);

  const handleClearHistory = async () => {
    setIsPurging(true);
    try {
      await clearEvents();
      setAlerts([]);
      setIsPurgeModalOpen(false);
      setPurgeSuccess(true);
      onRefresh();
      setTimeout(() => setPurgeSuccess(false), 4000);
    } catch (e) {
      console.error(e);
    } finally {
      setIsPurging(false);
    }
  };

  const filteredAlerts = alerts.filter((a) => {
    // Severity filter
    if (severityFilter === "critical" && a.severity !== "critical" && a.severity !== "danger") {
      return false;
    }
    if (severityFilter === "caution" && a.severity !== "caution") {
      return false;
    }
    if (severityFilter === "info" && a.severity !== "info") {
      return false;
    }

    // Modality filter
    if (modalityFilter !== "all" && a.kind !== modalityFilter) {
      return false;
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = a.title?.toLowerCase().includes(q);
      const matchMsg = a.message?.toLowerCase().includes(q);
      const matchCat = a.category?.toLowerCase().includes(q);
      if (!matchTitle && !matchMsg && !matchCat) return false;
    }

    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel p-5 lg:p-6 rounded-2xl border border-white/10 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5 mb-1">
              <History className="w-3.5 h-3.5" />
              Chronological Threat Timeline
            </span>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              Incident Audit Log & History
            </h1>
            <p className="text-xs font-sans text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Historical record of optical anomalies, acoustic vocoder flags, and social engineering risk detections.
              Persisted in the local SQLite audit database with zero cloud telemetry.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                fetchAlerts(200).then(setAlerts).catch(() => {});
                onRefresh();
              }}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Refresh
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={alerts.length === 0}
              onClick={() => setIsPurgeModalOpen(true)}
              leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-400" />}
            >
              Purge Event Log
            </Button>
          </div>
        </div>
      </div>

      {purgeSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs font-mono text-emerald-300 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400" />
          <span>Local SQLite event history purged successfully.</span>
        </div>
      )}

      {/* Filter and Search Controls */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, description, or keyword..."
              className="w-full bg-slate-950/60 border border-white/10 rounded-lg pl-9 pr-3 py-1.5 text-xs font-mono text-slate-200 outline-none focus:border-cyan-400 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            {/* Severity */}
            <div className="flex items-center gap-1 bg-slate-950/60 p-1 rounded-lg border border-white/5">
              <span className="text-[10px] text-slate-500 uppercase px-2">Severity:</span>
              {["all", "critical", "caution", "info"].map((sev) => (
                <button
                  key={sev}
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2 py-0.5 rounded uppercase text-[10px] transition-colors ${
                    severityFilter === sev
                      ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>

            {/* Modality */}
            <div className="flex items-center gap-1 bg-slate-950/60 p-1 rounded-lg border border-white/5">
              <span className="text-[10px] text-slate-500 uppercase px-2">Kind:</span>
              {["all", "video", "audio", "financial"].map((mod) => (
                <button
                  key={mod}
                  onClick={() => setModalityFilter(mod)}
                  className={`px-2 py-0.5 rounded uppercase text-[10px] transition-colors ${
                    modalityFilter === mod
                      ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {mod}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Incident Event Timeline */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            <CardTitle>Recorded Incidents ({filteredAlerts.length})</CardTitle>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Sorted Newest First
          </span>
        </CardHeader>

        {filteredAlerts.length === 0 ? (
          <div className="py-16 text-center font-mono text-xs text-slate-500 flex flex-col items-center justify-center">
            <CheckCircle className="w-8 h-8 text-emerald-500/40 mb-2" />
            <div className="text-slate-300 font-medium">NO MATCHING INCIDENTS</div>
            <div className="text-[11px] text-slate-500 mt-1 max-w-sm">
              {alerts.length === 0
                ? "Zero security incidents currently recorded in local storage."
                : "No events match the selected severity and modality filter criteria."}
            </div>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filteredAlerts.map((a, idx) => (
              <div
                key={idx}
                onClick={() => setSelectedAlert(a)}
                className="py-3.5 px-3 -mx-3 rounded-lg hover:bg-white/[0.02] cursor-pointer transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">
                    <Badge
                      variant={
                        a.severity === "critical" || a.severity === "danger"
                          ? "danger"
                          : a.severity === "caution"
                          ? "warning"
                          : "safe"
                      }
                      size="sm"
                    >
                      {a.kind} • {a.severity}
                    </Badge>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-white font-sans flex items-center gap-2">
                      <span>{a.title}</span>
                      {a.category && (
                        <span className="text-[10px] font-mono text-slate-400 font-normal">
                          [{a.category}]
                        </span>
                      )}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug line-clamp-2">
                      {a.message}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 font-mono text-[10px] text-slate-500 self-end sm:self-center">
                  <span>{new Date(a.ts * 1000).toLocaleString()}</span>
                  <span className="text-cyan-400 hover:underline">Inspect →</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Event Details Inspection Dialog */}
      <Dialog
        isOpen={Boolean(selectedAlert)}
        onClose={() => setSelectedAlert(null)}
        title={selectedAlert?.title || "Incident Details"}
        description={`Logged at ${
          selectedAlert ? new Date(selectedAlert.ts * 1000).toLocaleString() : ""
        }`}
        footer={
          <Button variant="secondary" onClick={() => setSelectedAlert(null)}>
            Close
          </Button>
        }
      >
        {selectedAlert && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  selectedAlert.severity === "critical" ||
                  selectedAlert.severity === "danger"
                    ? "danger"
                    : selectedAlert.severity === "caution"
                    ? "warning"
                    : "safe"
                }
                size="md"
              >
                {selectedAlert.kind} Modality • {selectedAlert.severity} Severity
              </Badge>
              {selectedAlert.category && (
                <Badge variant="info" size="md">
                  {selectedAlert.category}
                </Badge>
              )}
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase text-slate-500 mb-1">
                Forensic Explanation & Trigger Details:
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-white/10 text-xs font-sans text-slate-200 leading-relaxed">
                {selectedAlert.message}
              </div>
            </div>

            {selectedAlert.evidence && selectedAlert.evidence.length > 0 && (
              <div>
                <div className="text-[10px] font-mono uppercase text-slate-500 mb-1.5">
                  Extracted Evidence Tensors:
                </div>
                <div className="space-y-1.5">
                  {selectedAlert.evidence.map((ev: any, i: number) => (
                    <div
                      key={i}
                      className="p-2.5 rounded bg-slate-950/80 border border-white/5 text-xs font-mono flex items-center justify-between"
                    >
                      <div>
                        <span className="text-rose-300 font-semibold">
                          "{ev.term || ev.label || JSON.stringify(ev)}"
                        </span>
                        {ev.category && (
                          <span className="text-slate-500 text-[10px] ml-2">
                            ({ev.category})
                          </span>
                        )}
                      </div>
                      {ev.weight && (
                        <span className="text-amber-400 font-bold">
                          w = +{ev.weight}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Dialog>

      {/* Confirm Purge Modal */}
      <Dialog
        isOpen={isPurgeModalOpen}
        onClose={() => setIsPurgeModalOpen(false)}
        title="Purge SQLite Event History"
        description="Permanently delete all historical security events from the local database."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setIsPurgeModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={isPurging}
              onClick={handleClearHistory}
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
            >
              Purge Database
            </Button>
          </>
        }
      >
        <p className="text-xs text-slate-300 leading-relaxed">
          This operation will clear all {alerts.length} logged events from the local SQLite database at{" "}
          <code className="text-cyan-400 font-mono">tmp/trustwire-events.sqlite</code>.
          This action cannot be undone.
        </p>
      </Dialog>
    </div>
  );
};
