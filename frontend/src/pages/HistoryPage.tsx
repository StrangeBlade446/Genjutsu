import React, { useState, useEffect } from "react";
import {
  History,
  ShieldAlert,
  Search,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  X,
  FileText,
  Calendar,
  Layers,
  Info,
} from "lucide-react";
import { AlertItem, fetchAlerts, clearEvents } from "../services/api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { Dialog } from "../components/ui/Dialog";
import { AlertBanner } from "../components/ui/AlertBanner";
import { EmptyState } from "../components/ui/EmptyState";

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
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                Chronological Threat Timeline
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] font-mono text-slate-400">
                Local SQLite Database
              </span>
            </div>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              Incident Audit Log & History
            </h1>
            <p className="text-xs font-sans text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Historical record of optical anomalies, acoustic vocoder flags, and social engineering risk detections.
              Persisted strictly on-device with zero cloud telemetry.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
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
        <AlertBanner
          variant="success"
          title="Audit Log Purged"
          message="Local SQLite event database has been cleared completely."
          onDismiss={() => setPurgeSuccess(false)}
        />
      )}

      {/* Filter and Search Controls */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, description, or keyword..."
              className="w-full bg-slate-950/80 border border-white/10 rounded-xl pl-9 pr-8 py-2 text-xs font-mono text-slate-200 outline-none focus:ring-2 focus:ring-cyan-400 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            {/* Severity */}
            <div className="flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-white/10">
              <span className="text-[10px] text-slate-500 uppercase px-2">Severity:</span>
              {["all", "critical", "caution", "info"].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2.5 py-1 rounded-lg uppercase text-[10px] transition-colors ${
                    severityFilter === sev
                      ? "bg-slate-800 text-cyan-400 font-semibold border border-white/10"
                      : "text-slate-400 hover:text-white border border-transparent"
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>

            {/* Modality */}
            <div className="flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-white/10">
              <span className="text-[10px] text-slate-500 uppercase px-2">Kind:</span>
              {["all", "video", "audio", "financial"].map((mod) => (
                <button
                  key={mod}
                  type="button"
                  onClick={() => setModalityFilter(mod)}
                  className={`px-2.5 py-1 rounded-lg uppercase text-[10px] transition-colors ${
                    modalityFilter === mod
                      ? "bg-slate-800 text-cyan-400 font-semibold border border-white/10"
                      : "text-slate-400 hover:text-white border border-transparent"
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
          <EmptyState
            icon={<CheckCircle2 className="w-8 h-8 text-emerald-400" />}
            title={
              searchQuery || severityFilter !== "all" || modalityFilter !== "all"
                ? "No Incidents Match Filter"
                : "Zero Security Incidents Logged"
            }
            description={
              searchQuery || severityFilter !== "all" || modalityFilter !== "all"
                ? "Adjust search keywords or filter criteria to display other events."
                : "No forensic anomalies, synthetic media vectors, or financial scam attempts have been logged to the local SQLite audit database."
            }
          />
        ) : (
          <div className="divide-y divide-white/5">
            {filteredAlerts.map((a, idx) => (
              <div
                key={idx}
                onClick={() => setSelectedAlert(a)}
                className="py-3.5 px-3 rounded-xl hover:bg-white/[0.03] transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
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
                    <h4 className="text-xs font-semibold text-white font-sans group-hover:text-cyan-400 transition-colors">
                      {a.title}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1 leading-snug font-sans">
                      {a.message}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-slate-400 font-mono text-[10px] self-end sm:self-center">
                  {a.category && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-white/5 text-slate-300">
                      {a.category}
                    </span>
                  )}
                  <span>{new Date(a.ts * 1000).toLocaleString()}</span>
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
        title="Security Incident Forensic Details"
        description="Detailed telemetry record from local audit database."
        footer={
          <Button variant="outline" onClick={() => setSelectedAlert(null)}>
            Close
          </Button>
        }
      >
        {selectedAlert && (
          <div className="space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <Badge
                variant={
                  selectedAlert.severity === "critical" || selectedAlert.severity === "danger"
                    ? "danger"
                    : selectedAlert.severity === "caution"
                    ? "warning"
                    : "safe"
                }
                size="md"
              >
                {selectedAlert.kind} • {selectedAlert.severity}
              </Badge>
              <span className="font-mono text-slate-400">
                {new Date(selectedAlert.ts * 1000).toLocaleString()}
              </span>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-white mb-1">
                {selectedAlert.title}
              </h4>
              <p className="text-slate-300 leading-relaxed font-sans">
                {selectedAlert.message}
              </p>
            </div>

            {selectedAlert.category && (
              <div className="p-3 rounded-xl bg-slate-950 border border-white/10 font-mono text-xs">
                <span className="text-slate-400 block text-[10px] uppercase mb-1">
                  Taxonomy Category:
                </span>
                <span className="text-cyan-400 font-semibold">
                  {selectedAlert.category}
                </span>
              </div>
            )}

            {selectedAlert.evidence && selectedAlert.evidence.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <span className="text-[10px] font-mono uppercase text-slate-400">
                  Extracted Evidence Tensors / Phrases:
                </span>
                <div className="space-y-1.5">
                  {selectedAlert.evidence.map((ev: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-slate-950 border border-white/5 font-mono text-[11px] text-slate-300 leading-relaxed"
                    >
                      <pre className="whitespace-pre-wrap font-mono text-[11px]">
                        {typeof ev === "object" ? JSON.stringify(ev, null, 2) : String(ev)}
                      </pre>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 text-[11px] font-mono text-slate-500">
              Storage: tmp/trustwire-events.sqlite (Local Only)
            </div>
          </div>
        )}
      </Dialog>

      {/* Purge Confirmation Modal */}
      <Dialog
        isOpen={isPurgeModalOpen}
        onClose={() => setIsPurgeModalOpen(false)}
        title="Confirm Event Audit Log Purge"
        description="Permanently delete all historical events from SQLite storage."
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
              Confirm Purge
            </Button>
          </>
        }
      >
        <div className="p-3.5 rounded-xl bg-rose-950/30 border border-rose-500/40 text-xs font-sans text-rose-200 leading-relaxed">
          <span className="font-semibold block mb-1">Irreversible Action:</span>
          This action will permanently delete all {alerts.length} event records from your local SQLite database (<code className="font-mono text-rose-300">trustwire-events.sqlite</code>). This operation cannot be undone.
        </div>
      </Dialog>
    </div>
  );
};
