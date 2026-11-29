import React, { useEffect, useState, useRef, useCallback } from "react";
import { Lock, KeyRound, RefreshCw, AlertTriangle, ShieldCheck } from "lucide-react";
import {
  CadenceChallenge,
  issueCadenceChallenge,
  recoverWithCode,
  unlockWithCadence,
} from "../services/api";
import { mapPhysicalKeyClass } from "../pages/CadencePage";
import { GenjutsuEyeLogo } from "./GenjutsuEyeLogo";

interface CadenceLockScreenProps {
  onUnlocked: () => void;
  initialChallenge?: CadenceChallenge | null;
  autoLoad?: boolean;
}

export const CadenceLockScreen: React.FC<CadenceLockScreenProps> = ({
  onUnlocked,
  initialChallenge = null,
  autoLoad = true,
}) => {
  const [challenge, setChallenge] = useState<CadenceChallenge | null>(initialChallenge);
  const [typedText, setTypedText] = useState("");
  const [styleText, setStyleText] = useState("");
  const [keyEvents, setKeyEvents] = useState<any[]>([]);
  const [mouseEvents, setMouseEvents] = useState<any[]>([]);
  const [pasteDetected, setPasteDetected] = useState(false);

  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const downMap = useRef<Record<string, { downTs: number; key_class: string; is_shortcut: boolean }>>({});
  const lastUpTs = useRef<number | null>(null);

  const loadChallenge = useCallback(async () => {
    setError(null);
    setTypedText("");
    setStyleText("");
    setKeyEvents([]);
    setMouseEvents([]);
    setPasteDetected(false);
    try {
      const ch = await issueCadenceChallenge(1);
      setChallenge(ch);
    } catch (e: any) {
      setError(e?.message || "Failed to load biometric challenge.");
    }
  }, []);

  useEffect(() => {
    if (autoLoad && !challenge) {
      loadChallenge();
    }
  }, [autoLoad, challenge, loadChallenge]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.repeat) return;
    const now = performance.now();
    const mapped = mapPhysicalKeyClass(e.code, e.ctrlKey, e.altKey);
    downMap.current[e.code] = { downTs: now, ...mapped };
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const now = performance.now();
    const rec = downMap.current[e.code];
    if (!rec) return;
    delete downMap.current[e.code];
    const dwellMs = Math.max(5, now - rec.downTs);
    const flightMs = lastUpTs.current !== null ? rec.downTs - lastUpTs.current : null;
    lastUpTs.current = now;
    setKeyEvents((prev) => [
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

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setBusy(true);
    setError(null);
    try {
      await unlockWithCadence({
        challenge_id: challenge.challenge_id,
        typed_text: typedText,
        key_events: keyEvents,
        mouse_events: mouseEvents,
        style_text: challenge.stylometry_required ? styleText : undefined,
        paste_detected: pasteDetected,
        assurance_level: challenge.assurance_level,
      });
      onUnlocked();
    } catch (err: any) {
      setError(err?.message || "Verification did not match.");
      await loadChallenge();
    } finally {
      setBusy(false);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await recoverWithCode(recoveryCode);
      onUnlocked();
    } catch (err: any) {
      setError(err?.message || "Invalid recovery key.");
    } finally {
      setBusy(false);
    }
  };

  const progressPct = challenge?.paragraph
    ? Math.min(100, Math.round((typedText.length / challenge.paragraph.length) * 100))
    : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cadence Lock Authentication"
      onPointerMove={(e) =>
        setMouseEvents((prev) => [
          ...prev.slice(-60),
          { event_type: "move", ts: Number(performance.now().toFixed(2)), x: Math.round(e.clientX), y: Math.round(e.clientY), button_down: e.buttons > 0 },
        ])
      }
      className="fixed inset-0 z-50 bg-[#0d0204]/95 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="gj-hud-panel max-w-2xl w-full p-6 sm:p-8 space-y-5 text-xs">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--gj-border-subtle)]">
          <div className="flex items-center gap-3">
            <GenjutsuEyeLogo className="w-9 h-9" />
            <div>
              <div className="gj-eyebrow">CADENCE LOCK • PASSWORDLESS UNLOCK</div>
              <h1 className="text-xl font-extrabold text-[var(--gj-text)]">
                Verify Typing Behavior to Unlock Genjutsu
              </h1>
            </div>
          </div>
          <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)]">
            <Lock className="w-3 h-3 text-[var(--gj-crimson)]" aria-hidden="true" />
            <span>{challenge?.stylometry_required ? "Timing + Style" : "Timing-Only Privacy"}</span>
          </span>
        </div>

        {error && (
          <div role="alert" className="gj-card p-3 border-[var(--gj-crimson-solid)] bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {!recoveryMode ? (
          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="gj-card-muted p-4 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--gj-text-muted)]">
                <span>Randomized Biometric Challenge</span>
                <button
                  type="button"
                  onClick={loadChallenge}
                  className="inline-flex items-center gap-1 hover:text-[var(--gj-text)] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>New Paragraph</span>
                </button>
              </div>
              <p className="text-sm font-medium text-[var(--gj-text)] leading-relaxed select-none">
                {challenge?.paragraph || "Issuing fresh challenge..."}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-mono text-[var(--gj-text-muted)]">
                <label htmlFor="cadence-lock-input">
                  Type the whole paragraph naturally — typos are fine (paste disabled)
                </label>
                <span>{progressPct}% complete</span>
              </div>
              <textarea
                id="cadence-lock-input"
                rows={3}
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                onPaste={(e) => {
                  e.preventDefault();
                  setPasteDetected(true);
                  setError("Pasted text is rejected. Type the paragraph naturally.");
                }}
                onKeyDown={handleKeyDown}
                onKeyUp={handleKeyUp}
                placeholder="Type the challenge paragraph above..."
                className="gj-input w-full p-3 text-sm font-mono resize-none"
              />
            </div>

            {challenge?.stylometry_required && challenge.style_prompt && (
              <div className="space-y-1.5">
                <label htmlFor="cadence-style-input" className="block text-[11px] font-mono text-[var(--gj-text-muted)]">
                  Optional Style Prompt: {challenge.style_prompt}
                </label>
                <input
                  id="cadence-style-input"
                  type="text"
                  value={styleText}
                  onChange={(e) => setStyleText(e.target.value)}
                  placeholder="Write a brief natural reply..."
                  className="gj-input w-full px-3 py-2 text-xs"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setRecoveryMode(true);
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--gj-text-secondary)] hover:text-[var(--gj-text)] cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Use Recovery Key</span>
              </button>

              <button type="submit" disabled={busy || !challenge} className="gj-btn-primary">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{busy ? "Verifying Pattern..." : "Unlock Genjutsu"}</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRecover} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="font-bold text-[var(--gj-text)]">Enter Recovery Key</span>
              <input
                type="text"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value)}
                placeholder="GJ-XXXX-XXXX-XXXX-XXXX"
                className="gj-input w-full px-3 py-2.5 text-sm font-mono"
              />
            </label>
            <div className="flex justify-between gap-2">
              <button
                type="button"
                onClick={() => setRecoveryMode(false)}
                className="gj-btn-secondary"
              >
                Back to Typing Challenge
              </button>
              <button type="submit" disabled={busy || !recoveryCode.trim()} className="gj-btn-primary">
                {busy ? "Recovering..." : "Recover Session"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
