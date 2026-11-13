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
    source?: string | { id: string; title: string; kind?: string };
    source_id?: string;
    frames_captured?: number;
    audio_chunks?: number;
    last_error?: string | null;
  };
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

export async function analyzeMedia(file: File): Promise<MediaAnalysisResult> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    body: form,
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
