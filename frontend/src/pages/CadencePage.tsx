import React, { useEffect, useState, useRef, useCallback } from "react";
import { Keyboard, MousePointer, ShieldCheck, Trash2, CheckCircle2, AlertTriangle, Lock } from "lucide-react";
import {
  deleteCadenceProfile,
  enrollCadence,
  fetchCadenceProfile,
  verifyCadence,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";

function mapPhysicalKeyClass(code: string, ctrlKey: boolean, altKey: boolean): { key_class: string; is_shortcut: boolean } {
  if (code === "ShiftLeft") return { key_class: "shift_left", is_shortcut: false };
  if (code === "ShiftRight") return { key_class: "shift_right", is_shortcut: false };
  if (code === "ControlLeft") return { key_class: "ctrl_left", is_shortcut: true };
  if (code === "ControlRight") return { key_class: "ctrl_right", is_shortcut: true };
  if (code === "AltLeft") return { key_class: "alt_left", is_shortcut: true };
  if (code === "AltRight") return { key_class: "alt_right", is_shortcut: true };
  if (code === "Enter") return { key_class: "enter_main", is_shortcut: false };
  if (code === "NumpadEnter") return { key_class: "enter_numpad", is_shortcut: false };
  if (code === "Backspace") return { key_class: "backspace", is_shortcut: false };
  if (code === "Delete") return { key_class: "delete", is_shortcut: false };
  if (code === "Space") return { key_class: "space", is_shortcut: false };
  if (/^Numpad[0-9]$/.test(code)) return { key_class: "digit_numpad", is_shortcut: false };
  if (/^Digit[0-9]$/.test(code)) return { key_class: "digit_top", is_shortcut: false };
  if (/^Key[A-Z]$/.test(code)) return { key_class: ctrlKey || altKey ? "shortcut" : "alpha", is_shortcut: ctrlKey || altKey };
  return { key_class: "other", is_shortcut: ctrlKey || altKey };
}

const CALIBRATION_PROMPTS = [
  "Round 1: Type naturally using your usual Shift and punctuation keys (8+ keystrokes)...",
  "Round 2: Mix letters, numbers (top row or numpad), and sweep your cursor across the pad...",
  "Round 3: Include a Shift-capitalized phrase and press Enter when finished...",
];

export const CadencePage: React.FC = () => {
  const [profile, setProfile] = useState<any>(null);
  const [consented, setConsented] = useState(false);
  const [samples, setSamples] = useState<Array<{ key_events: any[]; mouse_events: any[] }>>([]);
  const [activeKeys, setActiveKeys] = useState<any[]>([]);
  const [activeMouse, setActiveMouse] = useState<any[]>([]);
  const [lastKeyBadge, setLastKeyBadge] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [padTextCount, setPadTextCount] = useState(0);

  const downMap = useRef<Record<string, { downTs: number; key_class: string; is_shortcut: boolean }>>({});
  const lastUpTs = useRef<number | null>(null);
  const lastClickTs = useRef<number>(0);

  const refreshProfile = useCallback(async () => {
    try {
      const p = await fetchCadenceProfile();
      setProfile(p);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!consented && !profile?.enrolled) return;
    if (e.repeat) return;
    const now = performance.now();
    const mapped = mapPhysicalKeyClass(e.code, e.ctrlKey, e.altKey);
    downMap.current[e.code] = { downTs: now, ...mapped };
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!consented && !profile?.enrolled) return;
    const now = performance.now();
    const rec = downMap.current[e.code];
    if (!rec) return;
    delete downMap.current[e.code];
    const dwellMs = Math.max(5, now - rec.downTs);
    const flightMs = lastUpTs.current !== null ? rec.downTs - lastUpTs.current : null;
    lastUpTs.current = now;
    setPadTextCount((c) => c + 1);
    setLastKeyBadge(`${rec.key_class} • dwell ${Math.round(dwellMs)}ms`);
    setActiveKeys((prev) => [
      ...prev,
      {
        key_class: rec.key_class,
        dwell_ms: Number(dwellMs.toFixed(2)),
        flight_ms: flightMs !== null ? Number(flightMs.toFixed(2)) : null,
        down_ts: Number(rec.downTs.toFixed(2)),
        is_shortcut: rec.is_shortcut,
      },
    ]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!consented && !profile?.enrolled) return;
    setActiveMouse((prev) => [
      ...prev.slice(-80),
      {
        event_type: "move",
        ts: Number(performance.now().toFixed(2)),
        x: Math.round(e.clientX),
        y: Math.round(e.clientY),
        button_down: e.buttons > 0,
      },
    ]);
  };

  const handlePointerUp = () => {
    if (!consented && !profile?.enrolled) return;
    const now = performance.now();
    const gap = lastClickTs.current ? now - lastClickTs.current : null;
    lastClickTs.current = now;
    setActiveMouse((prev) => [
      ...prev.slice(-80),
      {
        event_type: "click",
        ts: Number(now.toFixed(2)),
        click_dwell_ms: 85,
        double_click_gap_ms: gap && gap < 600 ? Number(gap.toFixed(2)) : null,
      },
    ]);
  };

  const commitRoundSample = () => {
    setError(null);
    if (activeKeys.length < 8) {
      setError("Capture at least 8 timing keystrokes in the calibration pad first.");
      return;
    }
    setSamples((prev) => [...prev, { key_events: activeKeys, mouse_events: activeMouse }]);
    setActiveKeys([]);
    setActiveMouse([]);
    setPadTextCount(0);
  };

  const handleEnroll = async () => {
    setBusy(true);
    setError(null);
    try {
      const payload =
        activeKeys.length >= 8
          ? [...samples, { key_events: activeKeys, mouse_events: activeMouse }]
          : samples;
      await enrollCadence(consented, payload);
      setSamples([]);
      setActiveKeys([]);
      setActiveMouse([]);
      setPadTextCount(0);
      await refreshProfile();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyLive = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await verifyCadence(activeKeys, activeMouse);
      setVerifyResult(res);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const medians = profile?.baseline_medians || {};
  const leftShiftPct = Math.round((medians.left_shift_ratio ?? 0.5) * 100);
  const numpadPct = Math.round((medians.numpad_digit_ratio ?? 0.0) * 100);

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module C • Genjutsu Cadence"
        title="Behavioral Biometrics & Physical Habit Lab"
        subtitle="Consented keystroke timing and pointer kinematics stored DPAPI-encrypted in Vault. Zero typed letters, passwords, or OTPs are ever recorded."
        badge={
          <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] text-[var(--gj-text-secondary)]">
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>Zero Plaintext Stored</span>
          </span>
        }
      />

      {error && (
        <div role="alert" className="gj-card p-3.5 border-[var(--gj-crimson-solid)] bg-[var(--gj-crimson-soft)] text-xs font-medium text-[var(--gj-crimson)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Explicit Consent Notice */}
      <section className="gj-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold text-[var(--gj-text)]">Behavioral Consent & Non-Punitive Guarantee</div>
          <p className="text-xs text-[var(--gj-text-secondary)] max-w-2xl">
            Measures only dwell/flight milliseconds, physical Left vs Right Shift/Ctrl/Alt, top-row vs numpad numerals, and pointer dynamics. Never locks your OS automatically.
          </p>
        </div>
        <label className="inline-flex items-center gap-2.5 text-xs font-bold cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={consented || Boolean(profile?.consented)}
            onChange={(e) => setConsented(e.target.checked)}
            className="w-4 h-4 accent-[#C52B3A]"
          />
          <span>Enable Behavioral Timing Capture</span>
        </label>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Masked Timing Arena */}
        <section
          className="lg:col-span-6 gj-hud-panel p-5 space-y-4"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              Calibration & Live Timing Pad
            </h2>
            <span className="text-[11px] font-mono tabular-nums text-[var(--gj-text-muted)]">
              Rounds {samples.length}/3 • Buffer: {activeKeys.length} keys
            </span>
          </div>

          <p className="text-xs text-[var(--gj-text-secondary)]">
            {CALIBRATION_PROMPTS[Math.min(samples.length, CALIBRATION_PROMPTS.length - 1)]}
          </p>

          <label htmlFor="cadence-arena" className="visually-hidden">
            Behavioral Timing Arena
          </label>
          <textarea
            id="cadence-arena"
            rows={4}
            disabled={!consented && !profile?.enrolled}
            value={"•".repeat(padTextCount)}
            onChange={() => {}}
            onKeyDown={handleKeyDown}
            onKeyUp={handleKeyUp}
            placeholder={
              consented || profile?.enrolled
                ? "Click here and type normally — characters are masked immediately while physical key class & timing are measured."
                : "Enable behavioral timing consent above to activate this pad."
            }
            className="gj-input w-full p-3.5 text-sm font-mono resize-none tracking-widest"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--gj-text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <MousePointer className="w-3.5 h-3.5" aria-hidden="true" />
              Mouse kinematics buffered: {activeMouse.length}
            </span>
            {lastKeyBadge && (
              <span className="gj-pill bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]">
                {lastKeyBadge}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={!consented || activeKeys.length < 8}
              onClick={commitRoundSample}
              className="gj-btn-secondary"
            >
              Stage Round ({samples.length + 1})
            </button>

            <button
              type="button"
              disabled={busy || !consented}
              onClick={handleEnroll}
              className="gj-btn-primary"
            >
              {busy ? "Encrypting Profile..." : "Enroll Encrypted Baseline"}
            </button>

            {profile?.enrolled && (
              <button
                type="button"
                disabled={busy || (activeKeys.length < 12 && activeMouse.length < 12)}
                onClick={handleVerifyLive}
                className="gj-btn-secondary border-[var(--gj-crimson)] text-[var(--gj-crimson)]"
              >
                Verify Live Session ({activeKeys.length}k / {activeMouse.length}m)
              </button>
            )}
          </div>
        </section>

        {/* Physical Habit Fingerprint & Verification Drift */}
        <section className="lg:col-span-6 gj-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Physical Habit Fingerprint</h2>
            {profile?.enrolled && (
              <button
                type="button"
                onClick={async () => {
                  await deleteCadenceProfile();
                  setVerifyResult(null);
                  await refreshProfile();
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--gj-crimson)] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Delete Baseline</span>
              </button>
            )}
          </div>

          {!profile?.enrolled ? (
            <div className="gj-card-muted p-6 text-center text-xs text-[var(--gj-text-muted)]">
              Not enrolled yet. Stage 3 natural typing rounds (at least 30 key timing events) to build an encrypted Vault baseline.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="gj-card-muted p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold flex items-center gap-1.5 text-[var(--gj-emerald)]">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Encrypted Baseline Active</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--gj-text-muted)]">
                    {profile.sample_count} samples • {profile.keyboard_events_count} keys
                  </span>
                </div>

                {/* Handedness & Digit Layout Split Bars */}
                <div className="space-y-2 text-[11px] font-mono">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[var(--gj-text-secondary)]">
                      <span>Left Shift ({leftShiftPct}%)</span>
                      <span>Right Shift ({100 - leftShiftPct}%)</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/40 overflow-hidden">
                      <div style={{ width: `${leftShiftPct}%` }} className="h-full bg-[var(--gj-crimson-solid)]" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[var(--gj-text-secondary)]">
                      <span>Top-Row Digits ({100 - numpadPct}%)</span>
                      <span>Numpad ({numpadPct}%)</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/40 overflow-hidden">
                      <div style={{ width: `${100 - numpadPct}%` }} className="h-full bg-[var(--gj-text-secondary)]" />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(profile.habits || []).map((h: string, i: number) => (
                    <span key={i} className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)]">
                      {h}
                    </span>
                  ))}
                </div>
              </div>

              {verifyResult && (
                <div className="gj-card-muted p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5">
                      {verifyResult.status === "anomalous_deviation" ? (
                        <AlertTriangle className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
                      )}
                      <span>Status: {verifyResult.status}</span>
                    </span>
                    {typeof verifyResult.consistency_score === "number" && (
                      <span className="text-base font-black tabular-nums">
                        {Math.round(verifyResult.consistency_score * 100)}% match
                      </span>
                    )}
                  </div>
                  <p className="text-[var(--gj-text-secondary)]">{verifyResult.explanation}</p>
                  {(verifyResult.top_deviations || []).length > 0 && (
                    <table className="gj-table">
                      <thead>
                        <tr>
                          <th scope="col">Feature</th>
                          <th scope="col">Baseline -&gt; Observed</th>
                          <th scope="col">z</th>
                        </tr>
                      </thead>
                      <tbody>
                        {verifyResult.top_deviations.map((d: any) => (
                          <tr key={d.feature}>
                            <td>{d.label}</td>
                            <td className="font-mono tabular-nums">{d.baseline} -&gt; {d.observed}</td>
                            <td className="font-mono font-bold text-[var(--gj-crimson)] tabular-nums">{d.z_score}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default CadencePage;
