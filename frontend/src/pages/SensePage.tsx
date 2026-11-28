import React, { useEffect, useState } from "react";
import { MessageSquareWarning, Sliders, ShieldAlert, ShieldCheck, Plus } from "lucide-react";
import {
  analyzeSenseText,
  fetchSenseRules,
  updateSenseRules,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";

const SAMPLE_EXCERPTS = [
  {
    label: "Coercive Crypto / Secrecy Script",
    text: "This is an urgent compliance verification call. Keep this confidential, read me your OTP code, and move $4,200 via crypto wallet immediately.",
  },
  {
    label: "Safe Security Training Reminder",
    text: "Reminder: Our support desk will never ask for your one-time passcode or urgent gift card transfers.",
  },
];

export const SensePage: React.FC = () => {
  const [text, setText] = useState("");
  const [scope, setScope] = useState<"protected_communication" | "analysis_only">("protected_communication");
  const [result, setResult] = useState<any>(null);
  const [rules, setRules] = useState<{ sensitivity: "low" | "medium" | "high"; custom_phrases: string[] }>({
    sensitivity: "medium",
    custom_phrases: [],
  });
  const [newPhrase, setNewPhrase] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchSenseRules().then(setRules).catch(() => {});
  }, []);

  const handleAnalyze = async (targetText?: string) => {
    const t = targetText ?? text;
    if (!t.trim()) return;
    setBusy(true);
    try {
      const res = await analyzeSenseText(t, scope);
      setResult(res);
    } finally {
      setBusy(false);
    }
  };

  const saveRuleUpdate = async (patch: any) => {
    const updated = await updateSenseRules(patch);
    setRules(updated);
  };

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module D • Genjutsu Sense"
        title="Social Engineering & Scam Context"
        subtitle="Inspect pasted messages or live speech transcripts for OTP coercion, secret secrecy clauses, urgency, and unsafe payment rails — respecting source scope suppression."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Analyzer Panel */}
        <section className="lg:col-span-2 gj-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <MessageSquareWarning className="w-4 h-4 text-[var(--gj-crimson)]" />
              Message / Transcript Risk Inspector
            </h2>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as any)}
              className="gj-input px-3 py-1.5 text-xs font-medium"
            >
              <option value="protected_communication">Protected Communication Scope</option>
              <option value="analysis_only">Analysis Only (Suppress Panic Alerts)</option>
            </select>
          </div>

          <textarea
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste call transcript, chat message, or suspicious payment instruction..."
            className="gj-input w-full p-3.5 text-sm resize-y"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || !text.trim()}
              onClick={() => handleAnalyze()}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#17191D] text-white hover:bg-[#C52B3A] disabled:opacity-45 cursor-pointer transition-colors"
            >
              {busy ? "Scanning Context..." : "Analyze Context"}
            </button>
            {SAMPLE_EXCERPTS.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => {
                  setText(ex.text);
                  handleAnalyze(ex.text);
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--gj-border)] hover:border-[var(--gj-crimson)] cursor-pointer"
              >
                {ex.label}
              </button>
            ))}
          </div>

          {result && (
            <div className="gj-card-muted p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold flex items-center gap-1.5">
                  {result.alert ? (
                    <ShieldAlert className="w-4 h-4 text-[var(--gj-crimson)]" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[var(--gj-emerald)]" />
                  )}
                  Interaction Risk: {Math.round((result.interaction_risk || 0) * 100)}% ({result.severity})
                </span>
                {result.alerts_suppressed && (
                  <span className="gj-pill bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]">
                    Panic Alert Suppressed (Analysis Only)
                  </span>
                )}
              </div>
              <p className="text-[var(--gj-text-secondary)]">{result.reason}</p>
              <div className="flex flex-wrap gap-1.5">
                {(result.categories || []).map((c: string) => (
                  <span key={c} className="gj-pill bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]">
                    {c}
                  </span>
                ))}
                {(result.custom_hits || []).map((h: any, i: number) => (
                  <span key={i} className="gj-pill bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]">
                    custom: {h.phrase}
                  </span>
                ))}
              </div>
              <ul className="space-y-1 text-[11px] text-[var(--gj-text-secondary)] list-disc pl-4">
                {(result.recommendations || []).map((r: string, i: number) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Rule Configuration */}
        <section className="gj-card p-5 space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[var(--gj-crimson)]" />
            Detection Rules & Sensitivity
          </h2>

          <label className="block text-xs font-semibold text-[var(--gj-text-secondary)]">
            Rule Sensitivity
            <select
              value={rules.sensitivity}
              onChange={(e) => saveRuleUpdate({ sensitivity: e.target.value })}
              className="gj-input w-full mt-1.5 px-3 py-2 text-xs"
            >
              <option value="low">Low (Strict High-Confidence Coercion)</option>
              <option value="medium">Medium (Balanced Default)</option>
              <option value="high">High (Catch Subtle Urgency Cues)</option>
            </select>
          </label>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--gj-text-secondary)]">
              Custom Watchlist Phrases
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newPhrase}
                onChange={(e) => setNewPhrase(e.target.value)}
                placeholder="e.g. seed phrase"
                className="gj-input flex-1 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newPhrase.trim()) return;
                  saveRuleUpdate({
                    custom_phrases: [...(rules.custom_phrases || []), newPhrase.trim()],
                  });
                  setNewPhrase("");
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#17191D] text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(rules.custom_phrases || []).map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() =>
                    saveRuleUpdate({
                      custom_phrases: rules.custom_phrases.filter((p) => p !== phrase),
                    })
                  }
                  className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] cursor-pointer hover:border-[var(--gj-crimson)]"
                  title="Click to remove rule"
                >
                  {phrase} ×
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default SensePage;
