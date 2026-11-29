import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Link2,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Globe,
  Lock,
  Play,
  BookmarkCheck,
  Download,
  ArrowRight,
  Info,
  Network,
  FileWarning,
  Square,
} from "lucide-react";
import {
  MirageReport,
  MirageScenario,
  analyzeMirageUrls,
  fetchMirageCapabilities,
  fetchMirageScenarios,
  runMirageSimulation,
  saveMirageEvidence,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";
import { ErrorNotice } from "../components/ErrorNotice";

export function mirageVerdictTone(verdict: string): string {
  if (verdict === "Likely phishing") {
    return "bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]";
  }
  if (verdict === "Suspicious") {
    return "bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]";
  }
  if (verdict === "No suspicious indicators detected") {
    return "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]";
  }
  return "bg-[var(--gj-surface-muted)] text-[var(--gj-text-muted)] border border-[var(--gj-border)]";
}

interface MiragePageProps {
  autoLoad?: boolean;
  initialScenarios?: MirageScenario[];
  initialReport?: MirageReport | null;
  initialIsolationAvailable?: boolean;
}

export const MiragePage: React.FC<MiragePageProps> = ({
  autoLoad = true,
  initialScenarios = [],
  initialReport = null,
  initialIsolationAvailable = false,
}) => {
  const [mode, setMode] = useState<"simulator" | "static" | "live">("simulator");
  const [scenarios, setScenarios] = useState<MirageScenario[]>(initialScenarios);
  const [selectedScenario, setSelectedScenario] = useState<string>(
    initialScenarios[0]?.id || "fake_bank_login"
  );
  const [urlInput, setUrlInput] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [optInReputation, setOptInReputation] = useState(false);
  const [publishToShield, setPublishToShield] = useState(false);

  const [isolationInfo, setIsolationInfo] = useState<{
    available: boolean;
    reason: string;
  }>({
    available: initialIsolationAvailable,
    reason:
      "Live isolated VM browsing is disabled on this host because no disposable VM sandbox is configured. Use Static Analysis or Mode A (Local Simulator).",
  });

  const [report, setReport] = useState<MirageReport | null>(initialReport);
  const [batchReports, setBatchReports] = useState<MirageReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const cancelledRef = useRef(false);

  const loadInit = useCallback(async () => {
    try {
      const [caps, scens] = await Promise.all([
        fetchMirageCapabilities(),
        fetchMirageScenarios(),
      ]);
      setIsolationInfo(caps.mode_b_live_isolated);
      setScenarios(scens);
      if (scens.length && !selectedScenario) {
        setSelectedScenario(scens[0].id);
      }
    } catch (e: any) {
      setError(e?.message || "Failed to load Mirage capabilities.");
    }
  }, [selectedScenario]);

  useEffect(() => {
    if (autoLoad) {
      loadInit();
    }
  }, [autoLoad, loadInit]);

  const handleRunStatic = async (e: React.FormEvent) => {
    e.preventDefault();
    cancelledRef.current = false;
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      const res = await analyzeMirageUrls({
        url: urlInput.trim() || undefined,
        messageText: messageInput.trim() || undefined,
        optInReputation,
        publishToShield,
      });
      if (!cancelledRef.current) {
        setReport(res.primary);
        setBatchReports(res.batch_results || []);
      }
    } catch (err: any) {
      if (!cancelledRef.current) {
        setError(err?.message || "Static URL analysis failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRunSimulator = async () => {
    cancelledRef.current = false;
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      const res = await runMirageSimulation(selectedScenario, publishToShield);
      if (!cancelledRef.current) {
        setReport(res);
        setBatchReports([]);
      }
    } catch (err: any) {
      if (!cancelledRef.current) {
        setError(err?.message || "Simulator execution failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEvidence = async () => {
    if (!report) return;
    setError(null);
    try {
      const res = await saveMirageEvidence(report);
      setReport({ ...report, record_id: res.record_id });
      setSaved(true);
    } catch (err: any) {
      setError(err?.message || "Failed to store Mirage evidence in Vault.");
    }
  };

  const handleExportReport = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `genjutsu-mirage-${report.scenario_id || "url-report"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const forms = report?.dom_analysis?.forms || [];
  const redirectChain = report?.redirect_chain || (report?.submitted_url ? [report.submitted_url] : []);

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Genjutsu Mirage • Phishing Investigation"
        title="Phishing Link Analyzer"
        subtitle="Inspect suspicious URLs statically or observe synthetic phishing fixtures inside a safe local browser preview."
        badge={
          <span
            className={`gj-pill ${
              isolationInfo.available
                ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]"
                : "bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]"
            }`}
          >
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>{isolationInfo.available ? "Live VM Sandbox Ready" : "Live VM Disabled (Safe Default)"}</span>
          </span>
        }
      />

      <ErrorNotice error={error} onDismiss={() => setError(null)} />

      {/* 3-Column Investigation Workbench: Left Controls, Center Browser Preview, Right Findings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT: Submission, Mode Selection & Static Controls */}
        <section aria-label="URL Submission and Investigation Controls" className="lg:col-span-4 gj-card p-5 space-y-4 h-fit">
          <div role="tablist" aria-label="Investigation mode" className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "simulator"}
              onClick={() => setMode("simulator")}
              className={mode === "simulator" ? "gj-btn-primary px-2" : "gj-btn-secondary px-2"}
            >
              Simulator
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "static"}
              onClick={() => setMode("static")}
              className={mode === "static" ? "gj-btn-primary px-2" : "gj-btn-secondary px-2"}
            >
              Static URL
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "live"}
              onClick={() => setMode("live")}
              className={mode === "live" ? "gj-btn-primary px-2" : "gj-btn-secondary px-2"}
            >
              Live VM
            </button>
          </div>

          {mode === "simulator" && (
            <div className="space-y-3 text-xs">
              <div className="gj-card-muted p-3 text-[11px] text-[var(--gj-text-secondary)]">
                <strong>Mode A — Local Phishing Simulator:</strong> Runs offline synthetic fixtures with fictional brands. Never contacts external hosts or transmits credentials.
              </div>
              <label className="block font-semibold text-[var(--gj-text-secondary)]">
                Synthetic Scenario
                <select
                  value={selectedScenario}
                  onChange={(e) => setSelectedScenario(e.target.value)}
                  className="gj-input w-full mt-1.5 px-3 py-2 text-xs"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishToShield}
                  onChange={(e) => setPublishToShield(e.target.checked)}
                  className="w-4 h-4 accent-[#C52B3A]"
                />
                <span>Publish phishing findings to Shield</span>
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRunSimulator}
                  className="gj-btn-primary flex-1"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{loading ? "Simulating..." : "Run Safe Simulation"}</span>
                </button>
                {loading && (
                  <button
                    type="button"
                    onClick={() => {
                      cancelledRef.current = true;
                      setLoading(false);
                    }}
                    className="gj-btn-destructive"
                  >
                    <Square className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}

          {mode === "static" && (
            <form onSubmit={handleRunStatic} className="space-y-3 text-xs">
              <label className="block font-semibold text-[var(--gj-text-secondary)]">
                Suspicious URL
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example-login-verify.com/auth"
                  className="gj-input w-full mt-1.5 px-3 py-2 text-xs font-mono"
                />
              </label>

              <label className="block font-semibold text-[var(--gj-text-secondary)]">
                Or Paste User-Approved Message (Extracts Links)
                <textarea
                  rows={3}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder="Paste SMS/email text containing links for batch extraction..."
                  className="gj-input w-full mt-1.5 p-2.5 text-xs resize-none"
                />
              </label>

              <label className="flex items-start gap-2 cursor-pointer text-[11px] text-[var(--gj-text-secondary)]">
                <input
                  type="checkbox"
                  checked={optInReputation}
                  onChange={(e) => setOptInReputation(e.target.checked)}
                  className="w-4 h-4 accent-[#C52B3A] mt-0.5"
                />
                <span>
                  Opt-in external reputation check (discloses submitted public URL; private/local URLs are never shared).
                </span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishToShield}
                  onChange={(e) => setPublishToShield(e.target.checked)}
                  className="w-4 h-4 accent-[#C52B3A]"
                />
                <span>Publish findings to Shield</span>
              </label>

              <button type="submit" disabled={loading} className="gj-btn-primary w-full">
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{loading ? "Inspecting URL..." : "Analyze URL Statically"}</span>
              </button>
            </form>
          )}

          {mode === "live" && (
            <div className="gj-card-muted p-4 space-y-2 text-xs">
              <div className="font-bold text-[var(--gj-amber)] flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Mode B — Live Isolated Browsing Disabled</span>
              </div>
              <p className="text-[var(--gj-text-secondary)] leading-relaxed">
                {isolationInfo.reason}
              </p>
            </div>
          )}

          {batchReports.length > 1 && (
            <div className="pt-2 border-t border-[var(--gj-border-subtle)] space-y-1.5 text-xs">
              <div className="font-mono text-[11px] uppercase text-[var(--gj-text-muted)]">
                Batch URLs ({batchReports.length})
              </div>
              {batchReports.map((b, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setReport(b)}
                  className="w-full text-left gj-card-muted p-2 flex items-center justify-between gap-2 hover:border-[var(--gj-border-strong)] cursor-pointer"
                >
                  <span className="font-mono text-[11px] truncate">{b.submitted_url}</span>
                  <span className={`gj-pill shrink-0 ${mirageVerdictTone(b.verdict)}`}>{b.verdict}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* CENTER: Browser-Like Safe Investigation Preview */}
        <section aria-label="Safe Browser Investigation Stage" className="lg:col-span-4 gj-hud-panel p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="gj-section-title flex items-center gap-2">
              <Globe className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>Isolated Preview Stage</span>
            </h2>
            {report?.synthetic_label && (
              <span className="gj-pill bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]">
                SYNTHETIC
              </span>
            )}
          </div>

          {/* Browser-like Address Bar */}
          <div className="gj-card-muted px-3 py-2 flex items-center gap-2 text-xs font-mono">
            <Lock className="w-3.5 h-3.5 text-[var(--gj-text-muted)] shrink-0" aria-hidden="true" />
            <span className="truncate text-[var(--gj-text)]">
              {report?.final_url || report?.submitted_url || "about:mirage-standby"}
            </span>
          </div>

          {!report ? (
            <div className="gj-card-muted p-6 text-xs text-[var(--gj-text-muted)] space-y-2 leading-relaxed">
              <div className="font-bold text-[var(--gj-text)]">No URL or Simulation Active</div>
              <p>
                Select a synthetic phishing scenario in Mode A or submit a suspicious URL for static inspection on the left. No untrusted host is contacted directly.
              </p>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {report.synthetic_label && (
                <div className="rounded-lg border border-[var(--gj-amber)]/40 bg-[var(--gj-amber-soft)] px-3 py-2 text-[11px] text-[var(--gj-amber)] font-mono">
                  {report.synthetic_label}
                </div>
              )}

              {redirectChain.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-mono uppercase text-[var(--gj-text-muted)]">
                    Navigation &amp; Redirect Timeline
                  </div>
                  <div className="gj-card-muted p-2.5 space-y-1 font-mono text-[11px]">
                    {redirectChain.map((hop, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 break-all">
                        <ArrowRight className="w-3 h-3 text-[var(--gj-crimson)] shrink-0" aria-hidden="true" />
                        <span>{hop}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {report.page_title && (
                <div className="gj-card-muted p-3.5 space-y-2">
                  <div className="font-bold text-[var(--gj-text)]">{report.page_title}</div>
                  {report.visible_text_excerpt && (
                    <p className="text-[var(--gj-text-secondary)] leading-relaxed">
                      {report.visible_text_excerpt}
                    </p>
                  )}
                </div>
              )}

              {report.reputation && (
                <div className="text-[11px] text-[var(--gj-text-muted)]">
                  Reputation: {report.reputation.disclosure}
                </div>
              )}
            </div>
          )}
        </section>

        {/* RIGHT: Explainable Verdict, Indicators & Form Analysis */}
        <section aria-label="Phishing Findings and Evidence" className="lg:col-span-4 gj-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="gj-section-title flex items-center gap-2">
              {report?.verdict === "Likely phishing" ? (
                <ShieldAlert className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
              )}
              <span>Verdict &amp; Signals</span>
            </h2>
            {report && (
              <span className={`gj-pill ${mirageVerdictTone(report.verdict)}`}>
                {report.verdict}
              </span>
            )}
          </div>

          {!report ? (
            <div className="gj-card-muted p-5 text-xs text-[var(--gj-text-muted)]">
              Explainable phishing indicators, form destination mismatches, and brand impersonation evidence will appear here after inspection.
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <p className="text-[var(--gj-text-secondary)]">{report.evidence_summary}</p>
              {report.reputation_note && (
                <p className="text-[11px] text-[var(--gj-text-muted)]">{report.reputation_note}</p>
              )}

              <div className="space-y-2 max-h-[260px] overflow-y-auto gj-scroll-thin pr-1">
                {(report.indicators || []).length === 0 ? (
                  <div className="gj-card-muted p-3 text-[var(--gj-text-muted)]">
                    No suspicious indicators triggered by deterministic rules.
                  </div>
                ) : (
                  report.indicators.map((ind, idx) => (
                    <div key={idx} className="gj-card-muted p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[var(--gj-text)]">{ind.signal}</span>
                        <span
                          className={`gj-pill ${
                            ind.severity === "high"
                              ? "bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]"
                              : "bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]"
                          }`}
                        >
                          {ind.severity}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-[var(--gj-text-muted)] break-all">
                        {ind.evidence}
                      </div>
                      <div className="text-[11px] text-[var(--gj-text-secondary)]">{ind.explanation}</div>
                    </div>
                  ))
                )}
              </div>

              {forms.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[var(--gj-border-subtle)]">
                  <div className="text-[11px] font-mono uppercase text-[var(--gj-text-muted)]">
                    Form &amp; Credential Inspection ({forms.length})
                  </div>
                  {forms.map((f: any, idx: number) => (
                    <div key={idx} className="gj-card-muted p-2.5 text-[11px] space-y-1">
                      <div className="font-mono break-all">
                        {f.method} → {f.action}
                      </div>
                      {f.cross_origin_mismatch && (
                        <div className="text-[var(--gj-crimson)] font-bold">
                          Cross-origin form destination mismatch
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* BOTTOM: Network Observations, Downloads & Export / Vault Actions */}
      {report && (
        <section aria-label="Network Observations and Report Actions" className="gj-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="gj-section-title flex items-center gap-2">
              <Network className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>Network Observations &amp; Evidence Actions</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {!saved ? (
                <button type="button" onClick={handleSaveEvidence} className="gj-btn-secondary">
                  <BookmarkCheck className="w-3.5 h-3.5 text-[var(--gj-crimson)]" aria-hidden="true" />
                  <span>Save Evidence to Vault</span>
                </button>
              ) : (
                <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
                  Saved Encrypted to Vault
                </span>
              )}
              <button type="button" onClick={handleExportReport} className="gj-btn-secondary">
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export Investigation Report</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="gj-card-muted p-3.5 space-y-1.5">
              <div className="font-mono text-[11px] uppercase text-[var(--gj-text-muted)]">
                Observed Network Targets ({report.network_observations?.length || 0})
              </div>
              {(report.network_observations || []).length === 0 ? (
                <div className="text-[var(--gj-text-muted)]">No network requests executed (static mode).</div>
              ) : (
                report.network_observations!.map((n, i) => (
                  <div key={i} className="font-mono text-[11px] flex justify-between gap-2">
                    <span className="truncate">{n.url}</span>
                    <span className="shrink-0 text-[var(--gj-text-muted)]">{n.type} ({n.status})</span>
                  </div>
                ))
              )}
            </div>

            <div className="gj-card-muted p-3.5 space-y-1.5">
              <div className="font-mono text-[11px] uppercase text-[var(--gj-text-muted)] flex items-center gap-1.5">
                <FileWarning className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Attempts ({report.download_attempts?.length || 0})</span>
              </div>
              {(report.download_attempts || []).length === 0 ? (
                <div className="text-[var(--gj-text-muted)]">No download attempts observed.</div>
              ) : (
                report.download_attempts!.map((d, i) => (
                  <div key={i} className="font-mono text-[11px] text-[var(--gj-crimson)] flex justify-between">
                    <span>{d.filename}</span>
                    <span>{d.blocked ? "Blocked" : "Observed"}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

export default MiragePage;
