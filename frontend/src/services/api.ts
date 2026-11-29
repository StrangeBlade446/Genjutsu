export interface HealthResponse {
  ok: boolean;
  name: string;
  bind: string;
}

export interface CaptureSource {
  id: string;
  name: string;
  kind?: "display" | "window" | string;
  width?: number;
  height?: number;
  title?: string;
}

export interface CaptureSourcesData {
  sources: CaptureSource[];
  audio_loopback_available: boolean;
  audio_detail: string;
  limitations: string[];
}

export interface ModelCard {
  id: string;
  name: string;
  modality: "video" | "audio" | "text" | "fusion" | string;
  framework: string;
  installed: boolean;
  loaded: boolean;
  size_mb: number;
  description?: string;
  error?: string | null;
}

export interface SystemStatus {
  monitoring: {
    active: boolean;
    status: string;
    source?: string | { id: string; title: string; kind?: string; process_name?: string };
    source_id?: string;
    frames_captured?: number;
    audio_chunks?: number;
    last_error?: string | null;
  };
  monitoring_enabled?: boolean;
  active_source_scope?: string | null;
  live_status: {
    video: "idle" | "inferring" | "authentic" | "concerning_evidence" | string;
    audio: "idle" | "inferring" | "authentic" | "concerning_evidence" | string;
    financial: "idle" | "clear" | "caution" | "danger" | string;
  };
  models: {
    installed: number;
    loaded: number;
    total: number;
  };
  resources: {
    process_rss_mb: number;
    process_cpu_percent: number;
    system_ram_percent: number;
    device: string;
  };
  privacy: {
    max_retention_seconds: number;
    temp_dir: string;
    transcript_preview: boolean;
    local_processing: boolean;
    dpapi_active?: boolean;
  };
  alerts_mute: boolean;
  low_resource_mode: boolean;
}

export interface AlertItem {
  id?: number;
  ts: number;
  kind: "video" | "audio" | "financial" | "system";
  severity: "info" | "caution" | "danger" | "critical";
  title: string;
  message: string;
  category?: string;
  evidence?: any[];
}

export interface FinancialAnalysis {
  alert: boolean;
  severity: "clear" | "caution" | "danger";
  score: number;
  reason: string;
  categories: string[];
  evidence: Array<{
    category: string;
    term: string;
    weight: number;
    explanation: string;
  }>;
  window_text?: string;
}

export interface MediaAnalysisResult {
  job_id?: string;
  filename: string;
  status?: string;
  kind?: string;
  size_bytes?: number;
  duration_seconds: number;
  analysis_seconds?: number;
  frames_analysed?: number;
  overall?: {
    label: "no_concerning_evidence" | "concerning_evidence" | "unable_to_determine" | "disagreement" | string;
    summary: string;
  };
  video?: {
    label?: string;
    successful_inferences?: number;
    agreement?: string;
    explanation?: string;
    unavailable?: string[];
    failed?: string[];
    results?: Array<{
      model_id: string;
      status: string;
      decision?: string;
      raw_score?: number;
      detail?: string;
      error?: string | null;
    }>;
    classification?: string;
    confidence_score?: number;
    frames_analyzed?: number;
    suspicious_frames_count?: number;
    suspicious_timestamps?: number[];
    evidence_summary?: string;
    synthid_watermark_score?: number;
  };
  audio?: {
    label?: string;
    successful_inferences?: number;
    agreement?: string;
    explanation?: string;
    unavailable?: string[];
    failed?: string[];
    results?: Array<{
      model_id: string;
      status: string;
      decision?: string;
      raw_score?: number;
      detail?: string;
      error?: string | null;
    }>;
    classification?: string;
    confidence_score?: number;
    duration_seconds?: number;
    chunks_analyzed?: number;
    suspicious_time_ranges?: Array<[number, number]>;
    evidence_summary?: string;
  };
  fusion?: {
    label: string;
    confidence?: number;
    explanation: string;
  };
  audio_summary?: {
    duration_sec: number;
    sample_rate: number;
    rms: number;
    peak_db: number;
    bins: number[];
  } | null;
  media_sha256?: string;
  record_id?: string;
  source_scope?: string;
  financial?: FinancialAnalysis | null;
  transcript?: {
    status?: string;
    text?: string;
    detail?: string;
  };
  notes?: string[];
}

export interface SettingsData {
  transcript_preview: boolean;
  mute: boolean;
  sound_enabled: boolean;
  low_resource_mode: boolean;
  max_retention_seconds: number;
}

const API_BASE = "";

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) throw new Error("Health check failed");
  return res.json();
}

export async function fetchStatus(): Promise<SystemStatus> {
  const res = await fetch(`${API_BASE}/api/status`);
  if (!res.ok) throw new Error("Status check failed");
  return res.json();
}

export async function fetchModels(): Promise<ModelCard[]> {
  const res = await fetch(`${API_BASE}/api/models`);
  if (!res.ok) throw new Error("Failed to fetch models");
  const data = await res.json();
  return data.models || [];
}

export async function loadModel(modelId: string): Promise<any> {
  const res = await fetch(`${API_BASE}/api/models/load`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model_id: modelId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to load model");
  }
  return res.json();
}

export async function fetchCaptureSources(): Promise<CaptureSource[]> {
  const res = await fetch(`${API_BASE}/api/capture/sources`);
  if (!res.ok) throw new Error("Failed to fetch capture sources");
  const data = await res.json();

  if (Array.isArray(data)) {
    return data.map((s) => ({ ...s, name: s.name || s.title || s.id }));
  }

  const items: CaptureSource[] = [];
  if (Array.isArray(data.monitors)) {
    for (const m of data.monitors) {
      items.push({
        id: m.id,
        name: m.title || `Display (${m.width}x${m.height})`,
        kind: "display",
        width: m.width,
        height: m.height,
        title: m.title,
      });
    }
  }

  if (Array.isArray(data.windows)) {
    for (const w of data.windows) {
      items.push({
        id: w.id,
        name: `Window: ${w.title}`,
        kind: "window",
        width: w.width,
        height: w.height,
        title: w.title,
      });
    }
  }

  if (items.length > 0) {
    return items;
  }

  if (Array.isArray(data.sources)) {
    return data.sources.map((s: any) => ({ ...s, name: s.name || s.title || s.id }));
  }

  return [];
}

export async function fetchCaptureSourcesMeta(): Promise<CaptureSourcesData> {
  const res = await fetch(`${API_BASE}/api/capture/sources`);
  if (!res.ok) throw new Error("Failed to fetch capture metadata");
  const data = await res.json();
  const sources = await fetchCaptureSources();
  return {
    sources,
    audio_loopback_available: Boolean(data.audio_loopback_available),
    audio_detail: data.audio_detail || "",
    limitations: data.limitations || [],
  };
}

export async function startMonitor(sourceId: string): Promise<any> {
  const res = await fetch(`${API_BASE}/api/monitor/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source_id: sourceId, acknowledged: true }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to start monitor");
  }
  return res.json();
}

export async function stopMonitor(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/monitor/stop`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to stop monitor");
  return res.json();
}

export async function analyzeMedia(file: File, signal?: AbortSignal): Promise<MediaAnalysisResult> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    body: form,
    signal,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Media analysis failed");
  }
  return res.json();
}

export async function fetchAlerts(limit = 100): Promise<AlertItem[]> {
  const res = await fetch(`${API_BASE}/api/alerts?limit=${limit}`);
  if (!res.ok) throw new Error("Failed to fetch alerts");
  const data = await res.json();
  return data.alerts || [];
}

export async function clearTemp(): Promise<void> {
  const res = await fetch(`${API_BASE}/api/privacy/clear-temp`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to clear temp cache");
}

export async function clearEvents(): Promise<void> {
  const res = await fetch(`${API_BASE}/api/privacy/clear-events`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to clear event logs");
}

export async function fetchSettings(): Promise<SettingsData> {
  const res = await fetch(`${API_BASE}/api/settings`);
  if (!res.ok) throw new Error("Failed to fetch settings");
  return res.json();
}

export async function updateSettings(patch: {
  transcript_preview?: boolean;
  mute?: boolean;
  sound_enabled?: boolean;
  low_resource_mode?: boolean;
}): Promise<SettingsData> {
  const res = await fetch(`${API_BASE}/api/settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error("Failed to update settings");
  return res.json();
}

export async function previewFinancial(text: string): Promise<FinancialAnalysis> {
  const res = await fetch(`${API_BASE}/api/financial/preview`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error("Failed to preview financial risk");
  return res.json();
}

// =========================================================================
// GENJUTSU V2 MODULE APIs
// =========================================================================

export type SourceScope = "protected_communication" | "analysis_only" | "ignored";

export interface SourcePolicy {
  source_id: string;
  source_type: string;
  label: string;
  process_name?: string | null;
  window_title?: string | null;
  scope: SourceScope;
  video_capture_allowed: boolean;
  audio_capture_allowed: boolean;
  mic_capture_allowed: boolean;
  updated_at: number;
  browser_limitation?: string | null;
}

export interface CoreStatus {
  identity: {
    user_sid: string;
    account_name: string;
    username: string;
    domain: string;
    hostname: string;
    is_local_admin: boolean;
    platform: string;
  };
  monitoring_enabled: boolean;
  echo_mic_enabled: boolean;
  policies_count: number;
  modules: Record<
    string,
    {
      name: string;
      status: string;
      message: string;
      last_updated: number;
      metrics?: Record<string, any>;
    }
  >;
  recent_events: Array<any>;
}

export async function startScopedMonitor(opts: {
  sourceId: string;
  scope?: SourceScope;
  videoCaptureAllowed?: boolean;
  audioCaptureAllowed?: boolean;
  includeMic?: boolean;
  enableMonitoring?: boolean;
}): Promise<any> {
  const res = await fetch(`${API_BASE}/api/monitor/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      source_id: opts.sourceId,
      acknowledged: true,
      scope: opts.scope,
      video_capture_allowed: opts.videoCaptureAllowed ?? true,
      audio_capture_allowed: opts.audioCaptureAllowed ?? true,
      include_mic: Boolean(opts.includeMic),
      enable_monitoring: Boolean(opts.enableMonitoring),
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to start scoped capture");
  }
  return res.json();
}

export async function fetchCoreStatus(): Promise<CoreStatus> {
  const res = await fetch(`${API_BASE}/api/core/status`);
  if (!res.ok) throw new Error("Failed to load Core status");
  return res.json();
}

export async function triggerEmergencyStop(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/core/emergency-stop`, { method: "POST" });
  if (!res.ok) throw new Error("Emergency stop failed");
  return res.json();
}

export async function revokeAllPermissions(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/core/revoke`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to revoke permissions");
  return res.json();
}

export async function fetchScopeState(): Promise<{
  identity: CoreStatus["identity"];
  monitoring_enabled: boolean;
  echo_mic_enabled: boolean;
  policies: SourcePolicy[];
  scope_definitions: Record<string, string>;
}> {
  const res = await fetch(`${API_BASE}/api/scope/state`);
  if (!res.ok) throw new Error("Failed to load monitoring scope state");
  return res.json();
}

export async function setMonitoringEnabled(enabled: boolean): Promise<{ ok: boolean; monitoring_enabled: boolean }> {
  const res = await fetch(`${API_BASE}/api/scope/monitoring`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) throw new Error("Failed to toggle monitoring state");
  return res.json();
}

export async function setMicEnabled(enabled: boolean): Promise<{ ok: boolean; echo_mic_enabled: boolean }> {
  const res = await fetch(`${API_BASE}/api/scope/mic`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) throw new Error("Failed to update microphone permission");
  return res.json();
}

export async function upsertSourcePolicy(policy: {
  source_id: string;
  source_type?: string;
  label: string;
  scope: SourceScope;
  process_name?: string | null;
  window_title?: string | null;
  video_capture_allowed?: boolean;
  audio_capture_allowed?: boolean;
  mic_capture_allowed?: boolean;
}): Promise<{ ok: boolean; policy: SourcePolicy }> {
  const res = await fetch(`${API_BASE}/api/scope/policies`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(policy),
  });
  if (!res.ok) throw new Error("Failed to save source policy");
  return res.json();
}

export async function deleteSourcePolicy(sourceId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/scope/policies/${encodeURIComponent(sourceId)}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete source policy");
}

// Vault APIs
export async function fetchVaultStatus(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/vault/status`);
  if (!res.ok) throw new Error("Failed to fetch Vault status");
  return res.json();
}

export async function fetchVaultRecords(module?: string, limit = 100): Promise<any[]> {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (module) qs.set("module", module);
  const res = await fetch(`${API_BASE}/api/vault/records?${qs.toString()}`);
  if (!res.ok) throw new Error("Failed to load Vault records");
  const data = await res.json();
  return data.records || [];
}

export async function approveFlaggedEvidence(recordId: string, evidence: Record<string, any>): Promise<any> {
  const res = await fetch(`${API_BASE}/api/vault/evidence/${encodeURIComponent(recordId)}/approve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ evidence }),
  });
  if (!res.ok) throw new Error("Failed to save flagged evidence");
  return res.json();
}

export async function exportVaultReport(fmt: "json" | "markdown" = "json", includeEvidence = false): Promise<{ format: string; content: string }> {
  const res = await fetch(`${API_BASE}/api/vault/export?fmt=${fmt}&include_evidence=${includeEvidence}`);
  if (!res.ok) throw new Error("Failed to export Vault report");
  return res.json();
}

export async function purgeVault(includeEnrollments = false, includePolicies = false): Promise<any> {
  const res = await fetch(`${API_BASE}/api/vault/purge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ include_enrollments: includeEnrollments, include_policies: includePolicies }),
  });
  if (!res.ok) throw new Error("Failed to purge Vault");
  return res.json();
}

// Cadence APIs
export async function fetchCadenceProfile(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/profile`);
  if (!res.ok) throw new Error("Failed to load Cadence profile");
  return res.json();
}

export async function enrollCadence(consented: boolean, samples: Array<{ key_events: any[]; mouse_events: any[] }>): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/enroll`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ consented, samples }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Cadence enrollment failed");
  }
  return res.json();
}

export async function verifyCadence(key_events: any[], mouse_events: any[]): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key_events, mouse_events }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Cadence verification failed");
  }
  return res.json();
}

export async function deleteCadenceProfile(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/profile`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete Cadence baseline");
  return res.json();
}

// Sentinel APIs
export async function fetchSentinelSummary(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/sentinel/summary`);
  if (!res.ok) throw new Error("Failed to fetch Sentinel summary");
  return res.json();
}

export async function fetchSentinelLogons(limit = 80): Promise<any> {
  const res = await fetch(`${API_BASE}/api/sentinel/logons?limit=${limit}`);
  if (!res.ok) throw new Error("Failed to fetch logon events");
  return res.json();
}

export async function fetchSentinelProcesses(limit = 120): Promise<any> {
  const res = await fetch(`${API_BASE}/api/sentinel/processes?limit=${limit}`);
  if (!res.ok) throw new Error("Failed to fetch processes");
  return res.json();
}

export async function fetchSentinelNetwork(limit = 120): Promise<any> {
  const res = await fetch(`${API_BASE}/api/sentinel/network?limit=${limit}`);
  if (!res.ok) throw new Error("Failed to fetch network sockets");
  return res.json();
}

export async function fetchSentinelPersistence(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/sentinel/persistence`);
  if (!res.ok) throw new Error("Failed to fetch startup persistence");
  return res.json();
}

// Shield APIs
export async function fetchShieldDomains(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/shield/domains`);
  if (!res.ok) throw new Error("Failed to fetch Shield domains");
  return res.json();
}

export async function fetchShieldIncidents(limit = 100): Promise<any> {
  const res = await fetch(`${API_BASE}/api/shield/incidents?limit=${limit}`);
  if (!res.ok) throw new Error("Failed to fetch Shield incidents");
  return res.json();
}

export async function sendIncidentFeedback(
  incidentId: string,
  status: "open" | "reviewed" | "false_positive" | "muted",
  feedback?: string
): Promise<any> {
  const res = await fetch(`${API_BASE}/api/shield/incidents/${encodeURIComponent(incidentId)}/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status, feedback }),
  });
  if (!res.ok) throw new Error("Failed to save incident feedback");
  return res.json();
}

export async function muteShieldSource(sourceId: string, muted: boolean): Promise<any> {
  const res = await fetch(`${API_BASE}/api/shield/mute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source_id: sourceId, muted }),
  });
  if (!res.ok) throw new Error("Failed to update source mute");
  return res.json();
}

// Mirage Phishing Link Investigation APIs
export interface MirageIndicator {
  signal: string;
  severity: "low" | "medium" | "high" | string;
  evidence: string;
  explanation: string;
}

export interface MirageScenario {
  id: string;
  title: string;
  category: string;
  url: string;
  synthetic_label: string;
  summary: string;
}

export interface MirageReport {
  mode: "static" | "simulator" | "live_isolated" | string;
  verdict: string;
  indicators: MirageIndicator[];
  evidence_summary: string;
  reputation_note?: string;
  submitted_url?: string;
  final_url?: string;
  redirect_chain?: string[];
  page_title?: string;
  visible_text_excerpt?: string;
  synthetic_label?: string;
  scenario_id?: string;
  scenario_title?: string;
  record_id?: string;
  static_analysis?: any;
  dom_analysis?: any;
  network_observations?: Array<{ type: string; url: string; status: string | number }>;
  download_attempts?: Array<{ filename: string; mime?: string; blocked: boolean }>;
  reputation?: { queried: boolean; opt_in: boolean; provider?: string | null; disclosure: string };
}

export async function fetchMirageCapabilities(): Promise<{
  mode_a_simulator: boolean;
  mode_b_live_isolated: { available: boolean; runtime: string | null; reason: string };
  opt_in_reputation_supported: boolean;
  batch_supported: boolean;
}> {
  const res = await fetch(`${API_BASE}/api/mirage/capabilities`);
  if (!res.ok) throw new Error("Failed to fetch Mirage capabilities");
  return res.json();
}

export async function fetchMirageScenarios(): Promise<MirageScenario[]> {
  const res = await fetch(`${API_BASE}/api/mirage/scenarios`);
  if (!res.ok) throw new Error("Failed to fetch Mirage scenarios");
  const data = await res.json();
  return data.scenarios || [];
}

export async function runMirageSimulation(
  scenarioId: string,
  publishToShield = false
): Promise<MirageReport> {
  const res = await fetch(`${API_BASE}/api/mirage/simulate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scenario_id: scenarioId, publish_to_shield: publishToShield }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to run Mirage simulation");
  }
  return res.json();
}

export async function analyzeMirageUrls(params: {
  url?: string;
  urls?: string[];
  messageText?: string;
  optInReputation?: boolean;
  publishToShield?: boolean;
}): Promise<{ primary: MirageReport; batch_results: MirageReport[]; count: number }> {
  const res = await fetch(`${API_BASE}/api/mirage/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: params.url,
      urls: params.urls,
      message_text: params.messageText,
      opt_in_reputation: Boolean(params.optInReputation),
      publish_to_shield: Boolean(params.publishToShield),
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to analyze URL");
  }
  return res.json();
}

export async function saveMirageEvidence(report: MirageReport): Promise<{ ok: boolean; record_id: string }> {
  const res = await fetch(`${API_BASE}/api/mirage/save-evidence`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ report }),
  });
  if (!res.ok) throw new Error("Failed to save Mirage evidence");
  return res.json();
}

// Cadence 2.0 & Cadence Lock APIs
const SESSION_KEY = "genjutsu_cadence_session";

export function getCadenceSessionToken(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setCadenceSessionToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(SESSION_KEY, token);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

function sessionHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getCadenceSessionToken();
  return token ? { ...extra, "X-Genjutsu-Session": token } : extra;
}

export interface CadenceLockState {
  enrolled: boolean;
  calibration_status: string;
  app_lock_enabled: boolean;
  locked: boolean;
  authenticated: boolean;
  session_expires_at?: number | null;
  recovery_configured: boolean;
  stylometry_enabled: boolean;
  cooldown_remaining_seconds: number;
  failed_attempts: number;
}

export interface CadenceChallenge {
  challenge_id: string;
  paragraph: string;
  style_prompt?: string | null;
  assurance_level: number;
  stylometry_required: boolean;
  expires_at: number;
}

export async function fetchCadenceLockState(): Promise<CadenceLockState> {
  const res = await fetch(`${API_BASE}/api/cadence/lock/state`, {
    headers: sessionHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch Cadence Lock state");
  return res.json();
}

export async function setCadenceLockPolicy(enabled: boolean): Promise<CadenceLockState> {
  const res = await fetch(`${API_BASE}/api/cadence/lock/policy`, {
    method: "PUT",
    headers: sessionHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to update Cadence Lock policy");
  }
  return res.json();
}

export async function issueCadenceChallenge(assuranceLevel = 1): Promise<CadenceChallenge> {
  const res = await fetch(`${API_BASE}/api/cadence/lock/challenge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ assurance_level: assuranceLevel }),
  });
  if (!res.ok) throw new Error("Failed to issue typing challenge");
  return res.json();
}

export async function unlockWithCadence(payload: {
  challenge_id: string;
  typed_text: string;
  key_events: any[];
  mouse_events: any[];
  style_text?: string;
  paste_detected?: boolean;
  assurance_level?: number;
}): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/lock/unlock`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = typeof data.detail === "object" ? data.detail.reason : data.detail;
    throw new Error(detail || "Verification failed");
  }
  if (data.session_token) {
    setCadenceSessionToken(data.session_token);
  }
  return data;
}

export async function logoutCadenceLock(): Promise<void> {
  await fetch(`${API_BASE}/api/cadence/lock/logout`, {
    method: "POST",
    headers: sessionHeaders(),
  }).catch(() => {});
  setCadenceSessionToken(null);
}

export async function setupCadenceRecovery(): Promise<{ recovery_code: string; recovery_configured: boolean; note: string }> {
  const res = await fetch(`${API_BASE}/api/cadence/lock/recovery/setup`, {
    method: "POST",
    headers: sessionHeaders(),
  });
  if (!res.ok) throw new Error("Failed to setup recovery key");
  return res.json();
}

export async function recoverWithCode(recoveryCode: string): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/lock/recovery/unlock`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recovery_code: recoveryCode }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || "Invalid recovery code");
  if (data.session_token) setCadenceSessionToken(data.session_token);
  return data;
}

export async function updateCadenceStylometry(enabled: boolean, styleTexts: string[] = []): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/stylometry`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled, style_texts: styleTexts }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to update Enhanced Identity");
  }
  return res.json();
}

export async function deleteCadenceStylometry(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/stylometry`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete linguistic profile");
  return res.json();
}

export async function rollbackCadenceModel(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/rollback`, { method: "POST" });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "No previous model version available");
  }
  return res.json();
}

export async function fetchProtectedFolders(): Promise<any[]> {
  const res = await fetch(`${API_BASE}/api/cadence/folders`, { headers: sessionHeaders() });
  if (!res.ok) throw new Error("Failed to fetch protected folders");
  const data = await res.json();
  return data.folders || [];
}

export async function protectFolder(
  sourceDir: string,
  label?: string,
  assuranceLevel = 2,
  removeOriginals = false
): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/folders/protect`, {
    method: "POST",
    headers: sessionHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      source_dir: sourceDir,
      label,
      assurance_level: assuranceLevel,
      remove_originals: removeOriginals,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to protect folder");
  }
  return res.json();
}

export async function unlockProtectedFolder(
  folderId: string,
  destinationDir?: string,
  challenge?: {
    challenge_id: string;
    typed_text: string;
    key_events: any[];
    mouse_events: any[];
    paste_detected?: boolean;
  }
): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/folders/${encodeURIComponent(folderId)}/unlock`, {
    method: "POST",
    headers: sessionHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ destination_dir: destinationDir?.trim() || null, ...(challenge || {}) }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to unlock folder");
  }
  return res.json();
}

export async function toggleFolderLock(folderId: string, locked: boolean): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/folders/${encodeURIComponent(folderId)}/toggle-lock`, {
    method: "POST",
    headers: sessionHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ locked }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to toggle folder lock");
  }
  return res.json();
}

export async function relockProtectedFolder(folderId: string): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/folders/${encodeURIComponent(folderId)}/relock`, {
    method: "POST",
    headers: sessionHeaders(),
  });
  if (!res.ok) throw new Error("Failed to relock folder");
  return res.json();
}

export async function removeFolderProtection(folderId: string): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/folders/${encodeURIComponent(folderId)}`, {
    method: "DELETE",
    headers: sessionHeaders(),
  });
  if (!res.ok) throw new Error("Failed to remove folder protection");
  return res.json();
}

export async function fetchProtectedApps(): Promise<any[]> {
  const res = await fetch(`${API_BASE}/api/cadence/apps`, { headers: sessionHeaders() });
  if (!res.ok) throw new Error("Failed to fetch protected apps");
  const data = await res.json();
  return data.apps || [];
}

export async function discoverProtectedApps(): Promise<Array<{ name: string; exe_path: string }>> {
  const res = await fetch(`${API_BASE}/api/cadence/apps/discover`, { headers: sessionHeaders() });
  if (!res.ok) return [];
  const data = await res.json();
  return data.apps || [];
}

export async function registerProtectedApp(name: string, exePath: string, requestedMode = "protected_launcher"): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/apps`, {
    method: "POST",
    headers: sessionHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ name, exe_path: exePath, requested_mode: requestedMode }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to register application");
  }
  return res.json();
}

export async function launchProtectedApp(
  appId: string,
  challenge?: {
    challenge_id: string;
    typed_text: string;
    key_events: any[];
    mouse_events: any[];
    paste_detected?: boolean;
  }
): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/apps/${encodeURIComponent(appId)}/launch`, {
    method: "POST",
    headers: sessionHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(challenge || {}),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to launch application");
  }
  return res.json();
}

export async function toggleAppLock(appId: string, locked: boolean): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/apps/${encodeURIComponent(appId)}/toggle-lock`, {
    method: "POST",
    headers: sessionHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ locked }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to toggle application lock");
  }
  return res.json();
}

export async function removeProtectedApp(appId: string): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/apps/${encodeURIComponent(appId)}`, {
    method: "DELETE",
    headers: sessionHeaders(),
  });
  if (!res.ok) throw new Error("Failed to remove application");
  return res.json();
}

export async function fetchCadenceEvaluation(): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/evaluate`, {
    headers: sessionHeaders(),
  });
  if (!res.ok) throw new Error("Failed to run Cadence evaluation suite");
  return res.json();
}

export async function fetchCadenceAuditLog(): Promise<any[]> {
  const res = await fetch(`${API_BASE}/api/cadence/lock/audit`, {
    headers: sessionHeaders(),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return data.entries || [];
}

export async function fetchCadenceParagraphs(
  count = 3,
  purpose: "enroll" | "strengthen" = "enroll"
): Promise<{ purpose: string; paragraphs: Array<{ paragraph: string; focus_reason: string }> }> {
  const res = await fetch(
    `${API_BASE}/api/cadence/paragraphs?count=${encodeURIComponent(String(count))}&purpose=${encodeURIComponent(purpose)}`,
    { headers: sessionHeaders() }
  );
  if (!res.ok) throw new Error("Failed to fetch randomized paragraphs");
  return res.json();
}

export async function calibrateCadenceSession(
  keyEvents: any[],
  mouseEvents: any[],
  styleText?: string
): Promise<any> {
  const res = await fetch(`${API_BASE}/api/cadence/calibrate`, {
    method: "POST",
    headers: sessionHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      authorized: true,
      key_events: keyEvents,
      mouse_events: mouseEvents,
      style_text: styleText || null,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to strengthen Cadence baseline");
  }
  return res.json();
}
