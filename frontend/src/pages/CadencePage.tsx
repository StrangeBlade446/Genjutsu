import React, { useEffect, useState, useRef, useCallback, useMemo } from "react";
import {
  Keyboard,
  MousePointer,
  ShieldCheck,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Activity,
  Info,
  KeyRound,
  FolderLock,
  AppWindow,
  RotateCcw,
  Sparkles,
  FlaskConical,
  RefreshCw,
  Unlock,
} from "lucide-react";
import {
  CadenceChallenge,
  CadenceLockState,
  calibrateCadenceSession,
  deleteCadenceProfile,
  deleteCadenceStylometry,
  discoverProtectedApps,
  enrollCadence,
  fetchCadenceAuditLog,
  fetchCadenceEvaluation,
  fetchCadenceLockState,
  fetchCadenceParagraphs,
  fetchCadenceProfile,
  fetchProtectedApps,
  fetchProtectedFolders,
  issueCadenceChallenge,
  launchProtectedApp,
  logoutCadenceLock,
  protectFolder,
  registerProtectedApp,
  removeFolderProtection,
  removeProtectedApp,
  rollbackCadenceModel,
  setCadenceLockPolicy,
  setupCadenceRecovery,
  toggleAppLock,
  toggleFolderLock,
  unlockProtectedFolder,
  updateCadenceStylometry,
  verifyCadence,
} from "../services/api";
import { ModuleHeader } from "../components/ModuleHeader";
import { ErrorNotice } from "../components/ErrorNotice";

export function mapPhysicalKeyClass(
  code: string,
  ctrlKey: boolean,
  altKey: boolean
): { key_class: string; is_shortcut: boolean } {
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
  if (/^Key[A-Z]$/.test(code))
    return { key_class: ctrlKey || altKey ? "shortcut" : "alpha", is_shortcut: ctrlKey || altKey };
  return { key_class: "other", is_shortcut: ctrlKey || altKey };
}

function medianOf(nums: number[]): number | null {
  if (!nums.length) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export interface LiveCadenceStats {
  keyCount: number;
  medianDwellMs: number | null;
  medianFlightMs: number | null;
  pauseCount: number;
  backspaceCount: number;
  backspaceRatePct: number;
  consecutiveCorrections: number;
  meanCorrectionLatencyMs: number | null;
  enterMainCount: number;
  enterNumpadCount: number;
  mouseMoveCount: number;
  mouseClickCount: number;
  sampleQuality: "Insufficient" | "Fair" | "Good";
}

export function computeLiveCadenceStats(
  activeKeys: any[],
  activeMouse: any[]
): LiveCadenceStats {
  const dwells = activeKeys
    .map((k) => k.dwell_ms)
    .filter((v): v is number => typeof v === "number");
  const flights = activeKeys
    .map((k) => k.flight_ms)
    .filter((v): v is number => typeof v === "number");
  const pauseCount = flights.filter((f) => f > 450).length;

  let backspaceCount = 0;
  let maxStreak = 0;
  let curStreak = 0;
  const correctionLatencies: number[] = [];
  let enterMainCount = 0;
  let enterNumpadCount = 0;

  for (const k of activeKeys) {
    if (k.key_class === "backspace" || k.key_class === "delete") {
      if (k.key_class === "backspace") backspaceCount++;
      curStreak++;
      if (curStreak > maxStreak) maxStreak = curStreak;
      if (typeof k.flight_ms === "number") correctionLatencies.push(k.flight_ms);
    } else {
      curStreak = 0;
    }
    if (k.key_class === "enter_main") enterMainCount++;
    if (k.key_class === "enter_numpad") enterNumpadCount++;
  }

  const mouseMoveCount = activeMouse.filter((m) => m.event_type === "move").length;
  const mouseClickCount = activeMouse.filter((m) => m.event_type === "click").length;
  const keyCount = activeKeys.length;

  const sampleQuality: "Insufficient" | "Fair" | "Good" =
    keyCount >= 30 ? "Good" : keyCount >= 8 ? "Fair" : "Insufficient";

  return {
    keyCount,
    medianDwellMs: medianOf(dwells),
    medianFlightMs: medianOf(flights),
    pauseCount,
    backspaceCount,
    backspaceRatePct: keyCount > 0 ? Math.round((backspaceCount / keyCount) * 100) : 0,
    consecutiveCorrections: maxStreak,
    meanCorrectionLatencyMs: medianOf(correctionLatencies),
    enterMainCount,
    enterNumpadCount,
    mouseMoveCount,
    mouseClickCount,
    sampleQuality,
  };
}

const CALIBRATION_PROMPTS = [
  "The quick signal checks Shift-case rhythm, 24-hour timestamps, and steady keystroke flow across normal sentences.",
  "Local encryption protects 100% of your behavioral profile without saving any passwords, pins, or raw typed words.",
  "After completing 3 rounds of natural typing, Cadence builds your Provisional baseline for passwordless verification.",
];

interface CadencePageProps {
  autoLoad?: boolean;
  initialProfile?: any;
  initialVerifyResult?: any;
  initialLockState?: CadenceLockState | null;
}

export const CadencePage: React.FC<CadencePageProps> = ({
  autoLoad = true,
  initialProfile = null,
  initialVerifyResult = null,
  initialLockState = null,
}) => {
  const [profile, setProfile] = useState<any>(initialProfile);
  const [lockState, setLockState] = useState<CadenceLockState | null>(initialLockState);
  const [consented, setConsented] = useState(Boolean(initialProfile?.consented));
  const [samples, setSamples] = useState<Array<{ key_events: any[]; mouse_events: any[] }>>([]);
  const [activeKeys, setActiveKeys] = useState<any[]>([]);
  const [activeMouse, setActiveMouse] = useState<any[]>([]);
  const [lastKeyBadge, setLastKeyBadge] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<any>(initialVerifyResult);

  // Enhanced Identity (Optional Linguistic Stylometry)
  const [styleSampleInput, setStyleSampleInput] = useState("");
  const [recoveryCodeShown, setRecoveryCodeShown] = useState<string | null>(null);

  // Target B & Target C
  const [folders, setFolders] = useState<any[]>([]);
  const [apps, setApps] = useState<any[]>([]);
  const [folderPath, setFolderPath] = useState("");
  const [folderLabel, setFolderLabel] = useState("");
  const [restoreDest, setRestoreDest] = useState("");
  const [removeOriginals, setRemoveOriginals] = useState(true);
  const [folderFeedback, setFolderFeedback] = useState<string | null>(null);
  const [appName, setAppName] = useState("");
  const [appExe, setAppExe] = useState("");
  const [appFeedback, setAppFeedback] = useState<string | null>(null);
  const [discoveredApps, setDiscoveredApps] = useState<Array<{ name: string; exe_path: string }>>([]);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [padText, setPadText] = useState("");
  const [roundPrompts, setRoundPrompts] = useState<string[]>(CALIBRATION_PROMPTS);
  const [focusReason, setFocusReason] = useState<string | null>(null);
  const [strengthenMode, setStrengthenMode] = useState(false);
  const [evalReport, setEvalReport] = useState<any>(null);
  const [auditEntries, setAuditEntries] = useState<any[]>([]);
  const [resourceChallenge, setResourceChallenge] = useState<{
    kind: "folder" | "app";
    id: string;
    label: string;
    dest?: string;
    challenge: CadenceChallenge;
  } | null>(null);
  const [resTypedText, setResTypedText] = useState("");
  const [resKeys, setResKeys] = useState<any[]>([]);
  const [resMouse, setResMouse] = useState<any[]>([]);
  const [resError, setResError] = useState<string | null>(null);
  const resDownMap = useRef<Record<string, { downTs: number; key_class: string; is_shortcut: boolean }>>({});
  const resLastUpTs = useRef<number | null>(null);

  const downMap = useRef<Record<string, { downTs: number; key_class: string; is_shortcut: boolean }>>({});
  const lastUpTs = useRef<number | null>(null);
  const lastClickTs = useRef<number>(0);

  const loadRandomParagraphs = useCallback(async (purpose: "enroll" | "strengthen") => {
    try {
      const count = purpose === "enroll" ? 3 : 1;
      const res = await fetchCadenceParagraphs(count, purpose);
      if (res.paragraphs?.length) {
        if (purpose === "enroll") {
          setRoundPrompts(res.paragraphs.map((x) => x.paragraph));
          setFocusReason(null);
          setStrengthenMode(false);
        } else {
          setRoundPrompts([res.paragraphs[0].paragraph, ...CALIBRATION_PROMPTS.slice(1)]);
          setFocusReason(res.paragraphs[0].focus_reason || null);
          setStrengthenMode(true);
        }
        setPadText("");
        setActiveKeys([]);
        setActiveMouse([]);
      }
    } catch {
      // Fallback to built-in CALIBRATION_PROMPTS
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    setError(null);
    try {
      const [p, ls, fList, aList, auditList] = await Promise.all([
        fetchCadenceProfile(),
        fetchCadenceLockState().catch(() => null),
        fetchProtectedFolders().catch(() => []),
        fetchProtectedApps().catch(() => []),
        fetchCadenceAuditLog().catch(() => []),
      ]);
      setProfile(p);
      if (ls) setLockState(ls);
      setFolders(fList);
      setApps(aList);
      setAuditEntries(auditList);
      if (!p?.enrolled) {
        loadRandomParagraphs("enroll");
      }
    } catch (e: any) {
      setError(e?.message || "Failed to fetch Cadence behavioral profile.");
    }
  }, [loadRandomParagraphs]);

  useEffect(() => {
    if (autoLoad) {
      refreshProfile();
    }
  }, [autoLoad, refreshProfile]);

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
      setError("Type the reference paragraph (at least 8 timing keystrokes) before staging this round.");
      return;
    }
    setSamples((prev) => [...prev, { key_events: activeKeys, mouse_events: activeMouse }]);
    setActiveKeys([]);
    setActiveMouse([]);
    setPadText("");
  };

  const handleEnroll = async () => {
    const payload =
      activeKeys.length >= 8
        ? [...samples, { key_events: activeKeys, mouse_events: activeMouse }]
        : samples;
    if (payload.length < 3) {
      setError(`Complete all 3 registration rounds first (${payload.length}/3 rounds ready).`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await enrollCadence(consented, payload);
      setSamples([]);
      setActiveKeys([]);
      setActiveMouse([]);
      setPadText("");
      setStatusMsg("Provisional Cadence baseline enrolled & encrypted in Vault.");
      await refreshProfile();
    } catch (e: any) {
      setError(e?.message || "Failed to enroll Cadence baseline.");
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
      setError(e?.message || "Behavioral verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const liveStats = useMemo(
    () => computeLiveCadenceStats(activeKeys, activeMouse),
    [activeKeys, activeMouse]
  );

  const medians = profile?.baseline_medians || {};
  const leftShiftPct = Math.round((medians.left_shift_ratio ?? 0.5) * 100);
  const numpadPct = Math.round((medians.numpad_digit_ratio ?? 0.0) * 100);
  const effectiveWeights: Record<string, number> = profile?.effective_weights || {};

  return (
    <div className="space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Module C • Genjutsu Cadence 2.0"
        title="Behavioral Cadence & Lock"
        subtitle="Consented keystroke timing and pointer kinematics stored DPAPI-encrypted. Zero characters or passwords recorded."
        badge={
          <div className="flex flex-wrap gap-1.5">
            <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] text-[var(--gj-text-secondary)]">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Zero Plaintext Stored</span>
            </span>
            {profile?.enrolled && (
              <span
                className={`gj-pill ${
                  profile.calibration_status === "CALIBRATED"
                    ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]"
                    : "bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]"
                }`}
              >
                {profile.calibration_status || "PROVISIONAL"} (v{profile.model_version || 1})
              </span>
            )}
          </div>
        }
      />

      <ErrorNotice error={error} onDismiss={() => setError(null)} />

      {statusMsg && (
        <div role="status" className="gj-card p-3.5 border-[var(--gj-emerald)] bg-[var(--gj-emerald-soft)] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* 1. Explicit Consent & Non-Punitive Guarantee */}
      <section aria-label="Enrollment Consent" className="gj-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold text-[var(--gj-text)]">
            Behavioral Consent &amp; Non-Punitive Guarantee
          </div>
          <p className="text-xs text-[var(--gj-text-secondary)] max-w-2xl leading-relaxed">
            Measures only dwell/flight milliseconds, physical Left vs Right modifiers, top-row vs numpad numerals, and pointer kinematics. Never records passwords/OTPs, never runs covertly, and never locks your OS automatically.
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
        {/* 2. Interactive Masked Timing Arena & Enrollment */}
        <section
          aria-label="Enrollment and Timing Arena"
          className="lg:col-span-6 gj-hud-panel p-5 space-y-4"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="gj-section-title flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>Calibration &amp; Live Timing Pad</span>
            </h2>
            <div className="flex items-center gap-2">
              <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)]">
                Quality: {liveStats.sampleQuality}
              </span>
              <span className="gj-meta tabular-nums">
                Rounds {samples.length}/3 • Buffer: {activeKeys.length} keys
              </span>
            </div>
          </div>

          <div className="gj-card-muted p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--gj-text-muted)]">
              <span>
                {strengthenMode
                  ? "Strengthen Baseline — Random Tailored Paragraph"
                  : `Reference Paragraph — Round ${Math.min(samples.length + 1, roundPrompts.length)} of ${roundPrompts.length}`}
              </span>
              <div className="flex items-center gap-1.5">
                {!strengthenMode &&
                  roundPrompts.map((_, idx) => {
                    const staged = idx < samples.length;
                    const active = idx === samples.length;
                    return (
                      <span
                        key={idx}
                        className={`px-2 py-0.5 rounded border text-[11px] ${
                          staged
                            ? "bg-[var(--gj-emerald-soft)] border-[var(--gj-emerald)]/40 text-[var(--gj-emerald)]"
                            : active
                            ? "bg-[var(--gj-crimson-soft)] border-[var(--gj-crimson)]/40 text-[var(--gj-crimson)]"
                            : "bg-black/20 border-[var(--gj-border)] text-[var(--gj-text-muted)]"
                        }`}
                      >
                        {staged ? `✓ R${idx + 1}` : `R${idx + 1}`}
                      </span>
                    );
                  })}
                <button
                  type="button"
                  onClick={() => loadRandomParagraphs(strengthenMode ? "strengthen" : "enroll")}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--gj-border)] hover:text-[var(--gj-text)] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>New Para</span>
                </button>
              </div>
            </div>
            <p className="text-sm font-medium text-[var(--gj-text)] leading-relaxed select-none">
              {strengthenMode
                ? roundPrompts[0]
                : roundPrompts[Math.min(samples.length, roundPrompts.length - 1)]}
            </p>
            <div className="text-[11px] text-[var(--gj-text-muted)]">
              {focusReason
                ? `Focus: ${focusReason} • Typos are fine — just type the whole paragraph.`
                : "Typos are fine — you do not have to be accurate, just type the whole paragraph naturally."}
            </div>
          </div>

          <label htmlFor="cadence-arena" className="visually-hidden">
            Behavioral Timing Arena
          </label>
          <textarea
            id="cadence-arena"
            rows={4}
            disabled={!consented && !profile?.enrolled}
            value={padText}
            onChange={(e) => setPadText(e.target.value)}
            onPaste={(e) => {
              e.preventDefault();
              setError("Copy-paste is disabled during calibration so your natural typing rhythm is measured.");
            }}
            onDrop={(e) => e.preventDefault()}
            onKeyDown={handleKeyDown}
            onKeyUp={handleKeyUp}
            placeholder={
              consented || profile?.enrolled
                ? "Type the reference paragraph above naturally — text is visible locally while only keystroke timing & key classes are recorded."
                : "Enable behavioral timing consent above to activate this pad."
            }
            className="gj-input w-full p-3.5 text-sm font-mono resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--gj-text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <MousePointer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Pointer buffer: {liveStats.mouseMoveCount} moves, {liveStats.mouseClickCount} clicks
              </span>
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
              <>
                <button
                  type="button"
                  disabled={busy || (activeKeys.length < 12 && activeMouse.length < 12)}
                  onClick={handleVerifyLive}
                  className="gj-btn-secondary border-[var(--gj-crimson)] text-[var(--gj-crimson)]"
                >
                  Verify Live Session ({activeKeys.length}k / {activeMouse.length}m)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => loadRandomParagraphs("strengthen")}
                  className="gj-btn-secondary"
                >
                  Strengthen Baseline (New Para)
                </button>
                {strengthenMode && (
                  <button
                    type="button"
                    disabled={busy || activeKeys.length < 12}
                    onClick={async () => {
                      setBusy(true);
                      setError(null);
                      try {
                        await calibrateCadenceSession(activeKeys, activeMouse);
                        setStatusMsg("Baseline strengthened with new session.");
                        setActiveKeys([]);
                        setActiveMouse([]);
                        setPadText("");
                        await refreshProfile();
                        await loadRandomParagraphs("strengthen");
                      } catch (e: any) {
                        setError(e?.message || "Failed to strengthen baseline.");
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="gj-btn-primary"
                  >
                    Save Strengthen Session ({activeKeys.length}k)
                  </button>
                )}
              </>
            )}
          </div>

          <p className="text-[11px] text-[var(--gj-text-muted)]">
            First-run enrollment creates a PROVISIONAL profile (3 rounds, 30+ keys). Cross-session calibration advances it to CALIBRATED.
          </p>
        </section>

        {/* 3. Biometric Fingerprint, Adaptive Weights & Drift */}
        <section aria-label="Behavioral Biometrics Fingerprint and Comparison" className="lg:col-span-6 gj-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="gj-section-title flex items-center gap-2">
              <Activity className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>Biometric Fingerprint &amp; Weights</span>
            </h2>
            <div className="flex items-center gap-3">
              {profile?.has_previous_version && (
                <button
                  type="button"
                  onClick={async () => {
                    setError(null);
                    try {
                      await rollbackCadenceModel();
                      setStatusMsg("Rolled back Cadence model to previous snapshot.");
                      await refreshProfile();
                    } catch (e: any) {
                      setError(e?.message);
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--gj-text-secondary)] hover:text-[var(--gj-text)] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Rollback</span>
                </button>
              )}
              {profile?.enrolled && (
                <button
                  type="button"
                  onClick={async () => {
                    setError(null);
                    try {
                      await deleteCadenceProfile();
                      setVerifyResult(null);
                      await refreshProfile();
                    } catch (e: any) {
                      setError(e?.message || "Failed to delete Cadence baseline.");
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--gj-crimson)] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete Baseline</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Measured Keyboard & Correction Metrics */}
          <div className="gj-card-muted p-4 space-y-2.5 text-xs">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--gj-text-muted)]">
              Live Session Kinematics &amp; Correction Signature
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-mono tabular-nums text-[11px]">
              <div>
                <span className="text-[var(--gj-text-muted)]">Median Dwell: </span>
                <strong className="text-[var(--gj-text)]">
                  {liveStats.medianDwellMs !== null ? `${Math.round(liveStats.medianDwellMs)} ms` : "—"}
                </strong>
              </div>
              <div>
                <span className="text-[var(--gj-text-muted)]">Median Flight: </span>
                <strong className="text-[var(--gj-text)]">
                  {liveStats.medianFlightMs !== null ? `${Math.round(liveStats.medianFlightMs)} ms` : "—"}
                </strong>
              </div>
              <div>
                <span className="text-[var(--gj-text-muted)]">Pauses (&gt;450ms): </span>
                <strong className="text-[var(--gj-text)]">{liveStats.pauseCount}</strong>
              </div>
              <div>
                <span className="text-[var(--gj-text-muted)]">Backspaces: </span>
                <strong className="text-[var(--gj-text)]">
                  {liveStats.backspaceCount} ({liveStats.backspaceRatePct}%)
                </strong>
              </div>
              <div>
                <span className="text-[var(--gj-text-muted)]">Max Streak: </span>
                <strong className="text-[var(--gj-text)]">{liveStats.consecutiveCorrections}</strong>
              </div>
              <div>
                <span className="text-[var(--gj-text-muted)]">Enter (Main/Num): </span>
                <strong className="text-[var(--gj-text)]">
                  {liveStats.enterMainCount}/{liveStats.enterNumpadCount}
                </strong>
              </div>
            </div>
            <p className="text-[11px] text-[var(--gj-text-muted)] flex items-start gap-1.5 pt-1">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Physical Backspace/Delete timing only — Genjutsu does not infer spelling or grammatical intent without a consented reference-text task.
              </span>
            </p>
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
                    <span>Encrypted Baseline Active ({profile.calibration_status || "PROVISIONAL"})</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--gj-text-muted)]">
                    {profile.sample_count} samples • {profile.keyboard_events_count} keys
                  </span>
                </div>

                {/* Renormalized Feature Group Weights */}
                {Object.keys(effectiveWeights).length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-mono uppercase text-[var(--gj-text-muted)]">
                      Effective Renormalized Feature Weights (Force: 0%)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(effectiveWeights).map(([gk, w]) => (
                        <span key={gk} className="gj-pill bg-[var(--gj-surface)] border border-[var(--gj-border)]">
                          {gk.replace(/_/g, " ")}: {Math.round(Number(w) * 100)}%
                        </span>
                      ))}
                    </div>
                  </div>
                )}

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
              </div>

              {verifyResult && (
                <div className="gj-card-muted p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5">
                      {verifyResult.status === "anomalous_deviation" ? (
                        <AlertTriangle className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
                      ) : verifyResult.status === "inconclusive" || verifyResult.status === "insufficient_data" ? (
                        <Info className="w-4 h-4 text-[var(--gj-amber)]" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-[var(--gj-emerald)]" aria-hidden="true" />
                      )}
                      <span>Session Comparison: {verifyResult.status}</span>
                    </span>
                    {typeof verifyResult.consistency_score === "number" && (
                      <span className="text-base font-black tabular-nums">
                        {Math.round(verifyResult.consistency_score * 100)}% match
                      </span>
                    )}
                  </div>
                  <p className="text-[var(--gj-text-secondary)]">{verifyResult.explanation}</p>
                  <p className="text-[11px] text-[var(--gj-text-muted)]">
                    Advisory biometric comparison only — natural fatigue or posture changes can cause drift and this does not prove identity or lock the system.
                  </p>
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

      {/* 4. Enhanced Identity — Word Choice & Hinglish Analysis (Opt-In) */}
      <section aria-label="Word Choice and Hinglish Analysis" className="gj-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="gj-section-title flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>Enhanced Identity — Word Choice &amp; Hinglish Analysis</span>
            </h2>
            <p className="text-xs text-[var(--gj-text-secondary)] mt-1 max-w-3xl">
              Enhanced Identity analyzes your word choices, spelling variations (English/Hinglish), and expressive habits during approved Cadence typing exercises. This requires access to the text you type within those exercises only. Raw text is discarded immediately after feature extraction.
            </p>
          </div>
          <span
            className={`gj-pill ${
              profile?.stylometry_enabled
                ? "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]"
                : "bg-[var(--gj-surface-muted)] border border-[var(--gj-border)]"
            }`}
          >
            {profile?.stylometry_enabled ? "Opted-In (8% Prior)" : "Disabled (Default)"}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 text-xs">
          <input
            type="text"
            value={styleSampleInput}
            onChange={(e) => setStyleSampleInput(e.target.value)}
            placeholder="Optional natural reply sample (e.g. 'arre bro haan I will send u the colour file pls')"
            aria-label="Optional style calibration sentence"
            className="gj-input flex-1 px-3 py-2"
          />
          <button
            type="button"
            disabled={!profile?.enrolled}
            onClick={async () => {
              setError(null);
              try {
                await updateCadenceStylometry(true, styleSampleInput ? [styleSampleInput] : []);
                setStyleSampleInput("");
                setStatusMsg("Enhanced Identity (Linguistic Stylometry) enabled.");
                await refreshProfile();
              } catch (e: any) {
                setError(e?.message);
              }
            }}
            className="gj-btn-primary shrink-0"
          >
            Enable Enhanced Identity
          </button>
          {profile?.stylometry_enabled && (
            <button
              type="button"
              onClick={async () => {
                setError(null);
                try {
                  await deleteCadenceStylometry();
                  setStatusMsg("Deleted linguistic stylometry profile and revoked text-analysis consent.");
                  await refreshProfile();
                } catch (e: any) {
                  setError(e?.message);
                }
              }}
              className="gj-btn-secondary shrink-0 text-[var(--gj-crimson)]"
            >
              Delete Linguistic Profile
            </button>
          )}
        </div>
      </section>

      {/* 5. Cadence Lock, Recovery & Protected Resources Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recovery & Application Lock Policy */}
        <section aria-label="Cadence Lock Policy and Recovery" className="lg:col-span-4 gj-card p-5 space-y-4">
          <h2 className="gj-section-title flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            <span>Cadence Lock &amp; Recovery</span>
          </h2>

          <div className="gj-card-muted p-3 space-y-1 text-xs">
            <div>
              Recovery Key:{" "}
              <strong className={lockState?.recovery_configured ? "text-[var(--gj-emerald)]" : "text-[var(--gj-amber)]"}>
                {lockState?.recovery_configured ? "Configured" : "Not Configured"}
              </strong>
            </div>
            <div>
              App Lock:{" "}
              <strong>{lockState?.app_lock_enabled ? "Enabled (Backend Enforced)" : "Disabled"}</strong>
            </div>
          </div>

          {recoveryCodeShown && (
            <div className="gj-card-muted p-3 border-[var(--gj-amber)] text-xs font-mono space-y-1">
              <div className="font-bold text-[var(--gj-amber)]">Save Recovery Key Offline (Shown Once):</div>
              <div className="text-sm font-bold text-[var(--gj-text)] select-all">{recoveryCodeShown}</div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                setError(null);
                try {
                  const res = await setupCadenceRecovery();
                  setRecoveryCodeShown(res.recovery_code);
                  await refreshProfile();
                } catch (e: any) {
                  setError(e?.message);
                }
              }}
              className="gj-btn-secondary"
            >
              Generate Recovery Key
            </button>

            <button
              type="button"
              onClick={async () => {
                setError(null);
                try {
                  await setCadenceLockPolicy(!lockState?.app_lock_enabled);
                  await refreshProfile();
                } catch (e: any) {
                  setError(e?.message);
                }
              }}
              className="gj-btn-primary"
            >
              {lockState?.app_lock_enabled ? "Disable App Lock" : "Enable App Lock"}
            </button>

            {lockState?.app_lock_enabled && (
              <button
                type="button"
                onClick={async () => {
                  await logoutCadenceLock();
                  window.dispatchEvent(new Event("genjutsu-cadence-lock-changed"));
                  await refreshProfile();
                }}
                className="gj-btn-secondary"
              >
                Lock Now
              </button>
            )}
          </div>
        </section>

        {/* Target B: Encrypted Folder Vault */}
        <section aria-label="Protected Encrypted Folders" className="lg:col-span-4 gj-card p-5 space-y-3">
          <h2 className="gj-section-title flex items-center gap-2">
            <FolderLock className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            <span>Encrypted Folders ({folders.length})</span>
          </h2>
          <div className="space-y-2 text-xs">
            <input
              type="text"
              value={folderPath}
              onChange={(e) => setFolderPath(e.target.value)}
              placeholder="Folder path (e.g. C:\Docs\Sensitive)"
              className="gj-input w-full px-3 py-1.5 font-mono"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={folderLabel}
                onChange={(e) => setFolderLabel(e.target.value)}
                placeholder="Label (optional)"
                className="gj-input flex-1 px-3 py-1.5"
              />
              <button
                type="button"
                disabled={busy || !folderPath.trim()}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  setFolderFeedback(null);
                  const cleanedPath = folderPath.trim().replace(/^["']+|["']+$/g, "");
                  try {
                    const entry = await protectFolder(
                      cleanedPath,
                      folderLabel.trim() || undefined,
                      2,
                      removeOriginals
                    );
                    setFolderPath("");
                    setFolderLabel("");
                    setFolderFeedback(
                      `Locked "${entry.label}" (${entry.file_count} files${entry.originals_removed ? ", plaintext removed" : ""}).`
                    );
                    await refreshProfile();
                  } catch (e: any) {
                    const msg = e?.message || "Failed to lock folder.";
                    setFolderFeedback(`Error: ${msg}`);
                    setError(msg);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="gj-btn-primary shrink-0"
              >
                Lock &amp; Encrypt
              </button>
            </div>
            {folderFeedback && (
              <div className="text-[11px] font-mono px-2.5 py-1.5 rounded bg-black/30 border border-[var(--gj-border)] text-[var(--gj-text-secondary)]">
                {folderFeedback}
              </div>
            )}
            <label className="inline-flex items-center gap-2 text-[11px] text-[var(--gj-text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={removeOriginals}
                onChange={(e) => setRemoveOriginals(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#C52B3A]"
              />
              <span>True Lock (remove plaintext folder after verified encryption)</span>
            </label>
            <input
              type="text"
              value={restoreDest}
              onChange={(e) => setRestoreDest(e.target.value)}
              placeholder="Restore destination (optional — defaults to original path)"
              className="gj-input w-full px-3 py-1.5 font-mono"
            />
          </div>
          <div className="space-y-2 max-h-40 overflow-y-auto gj-scroll-thin text-xs">
            {folders.map((f) => (
              <div key={f.folder_id} className="gj-card-muted p-2.5 space-y-1.5">
                <div className="flex justify-between font-bold">
                  <span>{f.label}</span>
                  <span className="gj-pill bg-[var(--gj-surface)]">{f.locked ? "Locked" : "Unlocked"}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      setError(null);
                      const dest = restoreDest.trim() || f.original_path;
                      if (f.locked && profile?.enrolled) {
                        try {
                          const ch = await issueCadenceChallenge(1);
                          setResTypedText("");
                          setResKeys([]);
                          setResMouse([]);
                          setResError(null);
                          setResourceChallenge({
                            kind: "folder",
                            id: f.folder_id,
                            label: f.label,
                            dest,
                            challenge: ch,
                          });
                        } catch (e: any) {
                          setError(e?.message);
                        }
                        return;
                      }
                      try {
                        await unlockProtectedFolder(f.folder_id, dest);
                        setStatusMsg(`Folder "${f.label}" decrypted to ${dest}.`);
                        await refreshProfile();
                      } catch (e: any) {
                        setError(e?.message);
                      }
                    }}
                    className="gj-btn-secondary py-1 px-2 min-h-0"
                  >
                    {f.locked && profile?.enrolled ? "Type Para to Open" : "Decrypt to Dest"}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setError(null);
                      setFolderFeedback(null);
                      try {
                        const updated = await toggleFolderLock(f.folder_id, !f.locked);
                        setFolderFeedback(
                          updated.locked
                            ? `Locked "${f.label}" into encrypted vault.`
                            : `Unlocked "${f.label}" and restored plaintext files to ${updated.original_path}.`
                        );
                        await refreshProfile();
                      } catch (e: any) {
                        const msg = e?.message || "Failed to toggle folder lock.";
                        setFolderFeedback(`Error: ${msg}`);
                        setError(msg);
                      }
                    }}
                    className="gj-btn-secondary py-1 px-2 min-h-0 inline-flex items-center gap-1"
                  >
                    <Unlock className="w-3 h-3" aria-hidden="true" />
                    <span>{f.locked ? "Toggle Lock Off" : "Toggle Lock On"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setError(null);
                      setFolderFeedback(null);
                      try {
                        await removeFolderProtection(f.folder_id);
                        setFolderFeedback(`Restored "${f.label}" to disk and removed vault lock.`);
                        await refreshProfile();
                      } catch (e: any) {
                        const msg = e?.message || "Failed to remove folder protection.";
                        setFolderFeedback(`Error: ${msg}`);
                        setError(msg);
                      }
                    }}
                    className="gj-btn-secondary py-1 px-2 min-h-0 text-[var(--gj-crimson)]"
                  >
                    Restore &amp; Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Target C: Protected Applications */}
        <section aria-label="Protected Applications" className="lg:col-span-4 gj-card p-5 space-y-3">
          <h2 className="gj-section-title flex items-center gap-2">
            <AppWindow className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
            <span>Protected Applications ({apps.length})</span>
          </h2>
          <div className="space-y-2 text-xs">
            <input
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="App Name (e.g. KeePassXC)"
              className="gj-input w-full px-3 py-1.5"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={appExe}
                onChange={(e) => setAppExe(e.target.value)}
                placeholder="Executable path (.exe)"
                className="gj-input flex-1 px-3 py-1.5 font-mono"
              />
              <button
                type="button"
                disabled={busy || !appName.trim() || !appExe.trim()}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  setAppFeedback(null);
                  const cleanedExe = appExe.trim().replace(/^["']+|["']+$/g, "");
                  try {
                    const added = await registerProtectedApp(appName.trim(), cleanedExe);
                    setAppName("");
                    setAppExe("");
                    setAppFeedback(`Locked "${added.name}".`);
                    await refreshProfile();
                  } catch (e: any) {
                    const msg = e?.message || "Failed to protect app.";
                    setAppFeedback(`Error: ${msg}`);
                    setError(msg);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="gj-btn-primary shrink-0"
              >
                Protect
              </button>
            </div>
            {appFeedback && (
              <div className="text-[11px] font-mono px-2.5 py-1.5 rounded bg-black/30 border border-[var(--gj-border)] text-[var(--gj-text-secondary)]">
                {appFeedback}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  setError(null);
                  const found = await discoverProtectedApps();
                  setDiscoveredApps(found);
                }}
                className="gj-btn-secondary py-1 px-2 min-h-0 text-[11px]"
              >
                Discover Windows Apps
              </button>
              {discoveredApps.map((da) => (
                <button
                  key={da.exe_path}
                  type="button"
                  onClick={async () => {
                    setError(null);
                    try {
                      await registerProtectedApp(da.name, da.exe_path);
                      await refreshProfile();
                    } catch (e: any) {
                      setError(e?.message);
                    }
                  }}
                  className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)] hover:border-[var(--gj-crimson)] cursor-pointer text-[11px]"
                >
                  + Lock {da.name}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2 max-h-40 overflow-y-auto gj-scroll-thin text-xs">
            {apps.map((a) => {
              const isLocked = a.locked !== false;
              return (
                <div key={a.app_id} className="gj-card-muted p-2.5 space-y-1">
                  <div className="flex justify-between font-bold">
                    <span>{a.name}</span>
                    <span className="gj-pill bg-[var(--gj-surface)]">
                      {isLocked ? "Locked" : "Unlocked"}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--gj-text-muted)]">{a.limitation}</div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        setError(null);
                        if (isLocked && profile?.enrolled) {
                          try {
                            const ch = await issueCadenceChallenge(1);
                            setResTypedText("");
                            setResKeys([]);
                            setResMouse([]);
                            setResError(null);
                            setResourceChallenge({
                              kind: "app",
                              id: a.app_id,
                              label: a.name,
                              challenge: ch,
                            });
                          } catch (e: any) {
                            setError(e?.message);
                          }
                          return;
                        }
                        try {
                          await launchProtectedApp(a.app_id);
                          setStatusMsg(`Launched ${a.name}.`);
                        } catch (e: any) {
                          setError(e?.message);
                        }
                      }}
                      className="gj-btn-secondary py-1 px-2 min-h-0"
                    >
                      {isLocked && profile?.enrolled ? "Type Para to Open" : "Launch via Cadence"}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setError(null);
                        try {
                          await toggleAppLock(a.app_id, !isLocked);
                          await refreshProfile();
                        } catch (e: any) {
                          setError(e?.message);
                        }
                      }}
                      className="gj-btn-secondary py-1 px-2 min-h-0 inline-flex items-center gap-1"
                    >
                      <Unlock className="w-3 h-3" aria-hidden="true" />
                      <span>{isLocked ? "Toggle Lock Off" : "Toggle Lock On"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await removeProtectedApp(a.app_id);
                        await refreshProfile();
                      }}
                      className="gj-btn-secondary py-1 px-2 min-h-0 text-[var(--gj-crimson)]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Phase 12: Calibration Laboratory, Feature Reliability & Security Evaluation */}
      <section aria-label="Calibration Laboratory and Security Evaluation" className="gj-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="gj-section-title flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[var(--gj-crimson)]" aria-hidden="true" />
              <span>Calibration Laboratory &amp; Security Evaluation</span>
            </h2>
            <p className="text-xs text-[var(--gj-text-secondary)] mt-1">
              Model maturity, personalized feature reliability, held-out FAR/FRR/EER evaluation, and controlled adversarial fixtures.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="gj-pill bg-[var(--gj-surface-muted)] border border-[var(--gj-border)]">
              Maturity: {profile?.model_maturity || (profile?.enrolled ? "provisional" : "not_enrolled")}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  const rep = await fetchCadenceEvaluation();
                  setEvalReport(rep);
                } catch (e: any) {
                  setError(e?.message || "Failed to run evaluation suite.");
                } finally {
                  setBusy(false);
                }
              }}
              className="gj-btn-secondary"
            >
              Run Ablation &amp; Security Suite
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="gj-card-muted p-3 space-y-1">
            <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">ENROLLMENT &amp; DRIFT</div>
            <div>Cross-Session Updates: <strong>{profile?.cross_session_count ?? 0}</strong></div>
            <div>Drift Streak: <strong>{profile?.drift_streak ?? 0}</strong></div>
          </div>
          <div className="gj-card-muted p-3 space-y-1">
            <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">VALIDATED THRESHOLD</div>
            <div>
              Policy Threshold:{" "}
              <strong>
                {typeof profile?.validated_threshold === "number"
                  ? `${Math.round(profile.validated_threshold * 100)}%`
                  : "Pending Held-Out Validation"}
              </strong>
            </div>
            <div>Models: <strong>MAD + Mahalanobis + OCSVM + IForest</strong></div>
          </div>
          <div className="gj-card-muted p-3 space-y-1">
            <div className="text-[11px] font-mono text-[var(--gj-text-muted)]">VERIFICATION AUDIT LOG</div>
            <div>Recorded Lock Events: <strong>{auditEntries.length}</strong></div>
            <div>Latest Outcome: <strong>{auditEntries[0]?.outcome || "None yet"}</strong></div>
          </div>
        </div>

        {profile?.feature_reliability && Object.keys(profile.feature_reliability).length > 0 && (
          <div className="gj-card-muted p-3.5 space-y-2 text-xs">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gj-text-muted)]">
              Top Personalized Feature Reliability (Learned vs Prior)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {Object.entries(profile.feature_reliability)
                .slice(0, 8)
                .map(([fname, info]: [string, any]) => (
                  <div key={fname} className="p-2 rounded bg-black/20 border border-[var(--gj-border)] space-y-0.5">
                    <div className="font-mono text-[11px] truncate">{fname}</div>
                    <div className="text-[11px] text-[var(--gj-text-secondary)]">
                      Prior {info.prior_weight} → Learned <strong>{info.learned_weight}</strong>
                    </div>
                    <div className="text-[11px] text-[var(--gj-text-muted)]">
                      Stability {Math.round((info.stability ?? 0) * 100)}% • Obs {info.observations}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {evalReport && (
          <div className="gj-card-muted p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[var(--gj-text)]">
                Simulated Deterministic Benchmark Results
              </span>
              <span className="text-[11px] text-[var(--gj-amber)]">{evalReport.dataset_note}</span>
            </div>
            <div className="overflow-x-auto gj-scroll-thin">
              <table className="w-full text-left border-collapse text-[11px] font-mono">
                <thead>
                  <tr className="border-b border-[var(--gj-border)] text-[var(--gj-text-muted)]">
                    <th className="py-1.5 pr-3">Configuration</th>
                    <th className="py-1.5 pr-3">ROC-AUC</th>
                    <th className="py-1.5 pr-3">EER</th>
                    <th className="py-1.5 pr-3">FAR (95% CI)</th>
                    <th className="py-1.5">FRR (95% CI)</th>
                  </tr>
                </thead>
                <tbody>
                  {(evalReport.ablation || []).map((row: any) => (
                    <tr key={row.configuration} className="border-b border-[var(--gj-border)]/40">
                      <td className="py-1.5 pr-3 font-semibold">{row.configuration}</td>
                      <td className="py-1.5 pr-3">{row.roc_auc}</td>
                      <td className="py-1.5 pr-3">{row.eer}</td>
                      <td className="py-1.5 pr-3">
                        {row.far} [{row.far_ci_95?.[0]}, {row.far_ci_95?.[1]}]
                      </td>
                      <td className="py-1.5">
                        {row.frr} [{row.frr_ci_95?.[0]}, {row.frr_ci_95?.[1]}]
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {evalReport.adversarial_checks && (
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
                  Replay Rejected: {String(evalReport.adversarial_checks.recorded_replay_rejected)}
                </span>
                <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
                  Synthetic Flagged: {String(evalReport.adversarial_checks.synthetic_input_flagged)}
                </span>
                <span className="gj-pill bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]">
                  Poisoning Blocked: {String(evalReport.adversarial_checks.profile_poisoning_blocked)}
                </span>
                <span className="gj-pill bg-[var(--gj-surface)]">
                  Fatigue Outcome: {evalReport.adversarial_checks.fatigue_variation_outcome}
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      {resourceChallenge && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Unlock Protected Resource"
          onPointerMove={(e) => {
            setResMouse((prev) => [
              ...prev.slice(-60),
              {
                event_type: "move",
                ts: Number(performance.now().toFixed(2)),
                x: Math.round(e.clientX),
                y: Math.round(e.clientY),
                button_down: e.buttons > 0,
              },
            ]);
          }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="gj-hud-panel max-w-xl w-full p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--gj-border-subtle)]">
              <div>
                <div className="gj-eyebrow">CADENCE RESOURCE UNLOCK</div>
                <h3 className="text-lg font-extrabold text-[var(--gj-text)]">
                  Type the Random Paragraph to Open {resourceChallenge.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setResourceChallenge(null)}
                className="gj-btn-secondary py-1 px-2.5 min-h-0"
              >
                Cancel
              </button>
            </div>
            {resError && (
              <div
                role="alert"
                className="gj-card p-3 border-[var(--gj-crimson-solid)] bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)] flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{resError}</span>
              </div>
            )}
            <div className="gj-card-muted p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-[var(--gj-text-muted)]">
                  Randomized Challenge
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    setResError(null);
                    try {
                      const ch = await issueCadenceChallenge(1);
                      setResTypedText("");
                      setResKeys([]);
                      setResourceChallenge((prev) => (prev ? { ...prev, challenge: ch } : null));
                    } catch (e: any) {
                      setResError(e?.message || "Failed to issue new paragraph.");
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--gj-text-secondary)] hover:text-[var(--gj-text)] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>New Paragraph</span>
                </button>
              </div>
              <p className="text-sm font-medium text-[var(--gj-text)] leading-relaxed select-none">
                {resourceChallenge.challenge.paragraph}
              </p>
              <div className="text-[11px] text-[var(--gj-text-muted)]">
                Typos are fine — just type the whole paragraph naturally (paste disabled).
              </div>
            </div>
            <textarea
              rows={3}
              value={resTypedText}
              onChange={(e) => setResTypedText(e.target.value)}
              onPaste={(e) => {
                e.preventDefault();
                setResError("Copy-paste is disabled during resource unlock.");
              }}
              onKeyDown={(e) => {
                if (e.repeat) return;
                const mapped = mapPhysicalKeyClass(e.code, e.ctrlKey, e.altKey);
                resDownMap.current[e.code] = { downTs: performance.now(), ...mapped };
              }}
              onKeyUp={(e) => {
                const now = performance.now();
                const rec = resDownMap.current[e.code];
                if (!rec) return;
                delete resDownMap.current[e.code];
                const dwellMs = Math.max(5, now - rec.downTs);
                const flightMs = resLastUpTs.current !== null ? rec.downTs - resLastUpTs.current : null;
                resLastUpTs.current = now;
                setResKeys((prev) => [
                  ...prev,
                  {
                    key_class: rec.key_class,
                    dwell_ms: Number(dwellMs.toFixed(2)),
                    flight_ms: flightMs !== null ? Number(flightMs.toFixed(2)) : null,
                    down_ts: Number(rec.downTs.toFixed(2)),
                    is_shortcut: rec.is_shortcut,
                  },
                ]);
              }}
              onPointerMove={(e) => {
                setResMouse((prev) => [
                  ...prev.slice(-60),
                  {
                    event_type: "move",
                    ts: Number(performance.now().toFixed(2)),
                    x: Math.round(e.clientX),
                    y: Math.round(e.clientY),
                    button_down: e.buttons > 0,
                  },
                ]);
              }}
              placeholder="Type the paragraph above..."
              className="gj-input w-full p-3 text-sm font-mono resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busy || resKeys.length < 10}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  setResError(null);
                  try {
                    const payload = {
                      challenge_id: resourceChallenge.challenge.challenge_id,
                      typed_text: resTypedText,
                      key_events: resKeys,
                      mouse_events: resMouse,
                    };
                    if (resourceChallenge.kind === "folder") {
                      const out = await unlockProtectedFolder(
                        resourceChallenge.id,
                        resourceChallenge.dest || "",
                        payload
                      );
                      setFolderFeedback(
                        `Unlocked "${resourceChallenge.label}" (${out.restored_files} files restored to ${out.destination}).`
                      );
                      setStatusMsg(`Folder "${resourceChallenge.label}" unlocked & decrypted.`);
                    } else {
                      await launchProtectedApp(resourceChallenge.id, payload);
                      setAppFeedback(`Launched "${resourceChallenge.label}" after Cadence verification.`);
                      setStatusMsg(`Launched "${resourceChallenge.label}" after Cadence verification.`);
                    }
                    setResourceChallenge(null);
                    await refreshProfile();
                  } catch (e: any) {
                    const msg = e?.message || "Cadence verification failed.";
                    setResError(msg);
                    setError(msg);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="gj-btn-primary"
              >
                {busy ? "Verifying..." : "Verify & Open"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CadencePage;
