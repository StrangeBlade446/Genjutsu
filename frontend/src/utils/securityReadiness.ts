import { SystemStatus } from "../services/api";

export type SecurityReadinessState =
  | "NOT_CONFIGURED"
  | "NOT_MONITORED"
  | "PERMISSION_REQUIRED"
  | "NOT_ENROLLED"
  | "DETECTOR_NOT_LOADED"
  | "READY"
  | "MONITORING"
  | "ANALYZING"
  | "NO_DATA"
  | "INSUFFICIENT_EVIDENCE"
  | "RESULT_AVAILABLE"
  | "ERROR";

export type ReadinessTone = "neutral" | "info" | "safe" | "warning" | "danger";

export interface DomainReadinessAssessment {
  state: SecurityReadinessState;
  badgeLabel: string;
  valueLabel: string;
  detailText: string;
  nextAction?: string;
  percentage: number | null;
  tone: ReadinessTone;
}

const UNASSESSED_MEDIA_STATUSES = new Set([
  "idle",
  "standby",
  "not_monitored",
  "not_configured",
  "no_data",
  "insufficient_evidence",
]);

export function toneClasses(tone: ReadinessTone): string {
  switch (tone) {
    case "safe":
      return "bg-[var(--gj-emerald-soft)] text-[var(--gj-emerald)]";
    case "danger":
      return "bg-[var(--gj-crimson-soft)] text-[var(--gj-crimson)]";
    case "warning":
      return "bg-[var(--gj-amber-soft)] text-[var(--gj-amber)]";
    case "info":
      return "bg-[var(--gj-surface-elevated)] text-[var(--gj-text)] border border-[var(--gj-border-strong)]";
    case "neutral":
    default:
      return "bg-[var(--gj-surface-muted)] text-[var(--gj-text-muted)] border border-[var(--gj-border)]";
  }
}

export function resolveMediaPosture(
  domain: Record<string, any> | undefined,
  status: SystemStatus | null
): DomainReadinessAssessment {
  if (status?.monitoring?.last_error || domain?.status === "error") {
    return {
      state: "ERROR",
      badgeLabel: "ERROR",
      valueLabel: "Capture Error",
      detailText: status?.monitoring?.last_error || domain?.detail || "Capture pipeline reported an error.",
      nextAction: "Check Scope permissions or restart capture.",
      percentage: null,
      tone: "danger",
    };
  }

  const videoLive = status?.live_status?.video;
  const audioLive = status?.live_status?.audio;
  if (videoLive === "inferring" || audioLive === "inferring") {
    return {
      state: "ANALYZING",
      badgeLabel: "ANALYZING",
      valueLabel: "Analyzing…",
      detailText: "Running local neural inference on active media stream.",
      percentage: null,
      tone: "info",
    };
  }

  if (domain?.status === "insufficient_evidence") {
    return {
      state: "INSUFFICIENT_EVIDENCE",
      badgeLabel: "INSUFFICIENT_EVIDENCE",
      valueLabel: "Inconclusive",
      detailText: "Signal duration or detector agreement is insufficient for a risk verdict.",
      nextAction: "Inspect longer clip or verify detector weights.",
      percentage: null,
      tone: "warning",
    };
  }

  const installedModels = status?.models?.installed ?? 0;
  const loadedModels = status?.models?.loaded ?? 0;
  const isCaptureActive = Boolean(status?.monitoring?.active);
  const hasCapturedMedia =
    (status?.monitoring?.frames_captured ?? 0) > 0 ||
    (status?.monitoring?.audio_chunks ?? 0) > 0;

  if (isCaptureActive) {
    if (status && loadedModels === 0) {
      return {
        state: "DETECTOR_NOT_LOADED",
        badgeLabel: "DETECTOR_NOT_LOADED",
        valueLabel: "Unassessed",
        detailText: "Capture is active, but no video/audio detector is loaded in memory.",
        nextAction: "Load detectors in Settings.",
        percentage: null,
        tone: "warning",
      };
    }

    if (
      typeof domain?.score === "number" &&
      (hasCapturedMedia ||
        domain.score > 0 ||
        (domain?.status && !UNASSESSED_MEDIA_STATUSES.has(domain.status)))
    ) {
      const pct = Math.round(domain.score * 100);
      return {
        state: "RESULT_AVAILABLE",
        badgeLabel: "RESULT_AVAILABLE",
        valueLabel: `${pct}% risk`,
        detailText: `Active stream assessed (${domain.status || "scored"}).`,
        percentage: pct,
        tone: pct >= 55 ? "danger" : pct >= 25 ? "warning" : "safe",
      };
    }

    return {
      state: "MONITORING",
      badgeLabel: "MONITORING",
      valueLabel: "Awaiting media",
      detailText: "Scoped capture active; waiting for first video frame or speech chunk.",
      percentage: null,
      tone: "info",
    };
  }

  if (
    typeof domain?.score === "number" &&
    domain?.status &&
    !UNASSESSED_MEDIA_STATUSES.has(domain.status)
  ) {
    const pct = Math.round(domain.score * 100);
    return {
      state: "RESULT_AVAILABLE",
      badgeLabel: "RESULT_AVAILABLE",
      valueLabel: `${pct}% risk`,
      detailText: `Last recorded media assessment (${domain.status}).`,
      percentage: pct,
      tone: pct >= 55 ? "danger" : pct >= 25 ? "warning" : "safe",
    };
  }

  if (status && installedModels === 0) {
    return {
      state: "NOT_CONFIGURED",
      badgeLabel: "NOT_CONFIGURED",
      valueLabel: "Unassessed",
      detailText: "No local media detection models are installed.",
      nextAction: "Configure detectors in Settings.",
      percentage: null,
      tone: "neutral",
    };
  }

  if (!status?.monitoring_enabled) {
    return {
      state: "NOT_MONITORED",
      badgeLabel: "NOT_MONITORED",
      valueLabel: "Unassessed",
      detailText: "Live screen & call capture is OFF (safe default). No media analyzed.",
      nextAction: "Enable consent or run offline file forensics.",
      percentage: null,
      tone: "neutral",
    };
  }

  return {
    state: "READY",
    badgeLabel: "READY",
    valueLabel: "Unassessed",
    detailText: "Consent enabled; start scoped capture or upload media to assess.",
    percentage: null,
    tone: "info",
  };
}

export function resolveBehavioralPosture(
  domain: Record<string, any> | undefined
): DomainReadinessAssessment {
  if (domain?.status === "error") {
    return {
      state: "ERROR",
      badgeLabel: "ERROR",
      valueLabel: "Error",
      detailText: domain?.detail || "Behavioral verification failed.",
      percentage: null,
      tone: "danger",
    };
  }

  if (domain?.status === "insufficient_evidence") {
    return {
      state: "INSUFFICIENT_EVIDENCE",
      badgeLabel: "INSUFFICIENT_EVIDENCE",
      valueLabel: "Inconclusive",
      detailText: "Too few keystroke or pointer samples to score behavioral consistency.",
      nextAction: "Record a longer verification window in Cadence.",
      percentage: null,
      tone: "warning",
    };
  }

  if (!domain || domain.status === "not_enrolled" || typeof domain.consistency_score !== "number") {
    return {
      state: "NOT_ENROLLED",
      badgeLabel: "NOT_ENROLLED",
      valueLabel: "Unenrolled",
      detailText: "No encrypted behavioral baseline enrolled in Vault.",
      nextAction: "Enroll habit baseline in Cadence.",
      percentage: null,
      tone: "neutral",
    };
  }

  const pct = Math.round(domain.consistency_score * 100);
  return {
    state: "RESULT_AVAILABLE",
    badgeLabel: "RESULT_AVAILABLE",
    valueLabel: `${pct}% match`,
    detailText: `Baseline comparison (${domain.status || "verified"}).`,
    percentage: pct,
    tone: pct >= 70 ? "safe" : pct >= 45 ? "warning" : "danger",
  };
}

export function resolveDevicePosture(
  domain: Record<string, any> | undefined
): DomainReadinessAssessment {
  if (domain?.status === "error") {
    return {
      state: "ERROR",
      badgeLabel: "ERROR",
      valueLabel: "Telemetry Error",
      detailText: domain?.detail || "Windows host telemetry query failed.",
      percentage: null,
      tone: "danger",
    };
  }

  if (domain?.status === "permission_required" || domain?.logons_available === false) {
    return {
      state: "PERMISSION_REQUIRED",
      badgeLabel: "PERMISSION_REQUIRED",
      valueLabel: "Restricted",
      detailText: "Windows Security Event Log access is restricted; logon risk cannot be verified.",
      nextAction: "Inspect host permissions in Sentinel.",
      percentage: null,
      tone: "warning",
    };
  }

  if (domain?.status === "insufficient_evidence") {
    return {
      state: "INSUFFICIENT_EVIDENCE",
      badgeLabel: "INSUFFICIENT_EVIDENCE",
      valueLabel: "Inconclusive",
      detailText: "Host telemetry sample is incomplete.",
      percentage: null,
      tone: "warning",
    };
  }

  if (!domain || !domain.logons_available || typeof domain.score !== "number") {
    return {
      state: "NO_DATA",
      badgeLabel: "NO_DATA",
      valueLabel: "Unassessed",
      detailText: "No Windows host telemetry collected yet.",
      nextAction: "Run a read-only scan in Sentinel.",
      percentage: null,
      tone: "neutral",
    };
  }

  const pct = Math.round(domain.score * 100);
  return {
    state: "RESULT_AVAILABLE",
    badgeLabel: "RESULT_AVAILABLE",
    valueLabel: `${pct}% risk`,
    detailText: `${domain.failed_count || 0} failed / ${domain.rdp_or_reconnect_count || 0} remote logons`,
    percentage: pct,
    tone: pct >= 55 ? "danger" : pct >= 25 ? "warning" : "safe",
  };
}

export function resolveLiveChannelState(
  channelValue: string | undefined,
  status: SystemStatus | null
): {
  state: SecurityReadinessState;
  label: string;
  tone: ReadinessTone;
} {
  if (status?.monitoring?.last_error) {
    return { state: "ERROR", label: "Error", tone: "danger" };
  }
  if (channelValue === "inferring") {
    return { state: "ANALYZING", label: "Analyzing", tone: "info" };
  }
  if (channelValue === "concerning_evidence") {
    return { state: "RESULT_AVAILABLE", label: "Anomaly Flagged", tone: "danger" };
  }
  if (channelValue === "authentic" && status?.monitoring?.active) {
    return { state: "RESULT_AVAILABLE", label: "No Anomaly", tone: "safe" };
  }
  if (status?.monitoring?.active) {
    if ((status?.models?.loaded ?? 0) === 0) {
      return { state: "DETECTOR_NOT_LOADED", label: "Detector Not Loaded", tone: "warning" };
    }
    return { state: "MONITORING", label: "Monitoring", tone: "info" };
  }
  if (status?.monitoring_enabled) {
    return { state: "READY", label: "Ready (Idle)", tone: "info" };
  }
  return { state: "NOT_MONITORED", label: "Not Monitored", tone: "neutral" };
}
