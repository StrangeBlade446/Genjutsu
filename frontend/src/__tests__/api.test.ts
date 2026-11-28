import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  fetchHealth,
  fetchStatus,
  fetchModels,
  fetchCaptureSources,
  previewFinancial,
  startMonitor,
  stopMonitor,
  fetchSettings,
  updateSettings,
  clearTemp,
  clearEvents,
  startScopedMonitor,
  upsertSourcePolicy,
  enrollCadence,
  fetchShieldIncidents,
  purgeVault,
} from "../services/api";

describe("Trustwire API Services", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("fetchHealth parses 200 response successfully", async () => {
    const mockHealth = { ok: true, name: "Trustwire", bind: "127.0.0.1:8765" };
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockHealth,
    });

    const res = await fetchHealth();
    expect(res.ok).toBe(true);
    expect(res.name).toBe("Trustwire");
  });

  it("fetchStatus returns system telemetry structure", async () => {
    const mockStatus = {
      monitoring: { active: true, status: "running", source: "monitor:0" },
      live_status: { video: "authentic", audio: "authentic", financial: "clear" },
      models: { installed: 4, loaded: 4, total: 4 },
      resources: { process_rss_mb: 280, process_cpu_percent: 4.5, system_ram_percent: 42, device: "CPU" },
      privacy: { max_retention_seconds: 900, temp_dir: "tmp", transcript_preview: true, local_processing: true },
      alerts_mute: false,
      low_resource_mode: false,
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockStatus,
    });

    const res = await fetchStatus();
    expect(res.monitoring.active).toBe(true);
    expect(res.resources.device).toBe("CPU");
    expect(res.models.loaded).toBe(4);
  });

  it("fetchCaptureSources parses both monitors and windows correctly", async () => {
    const mockSourcesData = {
      monitors: [
        { id: "monitor:0", kind: "display", title: "Display 0", width: 1920, height: 1080 },
      ],
      windows: [
        { id: "window:12345", kind: "window", title: "Microsoft Teams", width: 1200, height: 800 },
      ],
      audio_loopback_available: true,
      audio_detail: "WASAPI loopback via soundcard.",
      limitations: [],
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockSourcesData,
    });

    const res = await fetchCaptureSources();
    expect(res.length).toBe(2);
    expect(res[0].id).toBe("monitor:0");
    expect(res[0].kind).toBe("display");
    expect(res[1].id).toBe("window:12345");
    expect(res[1].name).toBe("Window: Microsoft Teams");
  });

  it("startMonitor sends acknowledged flag and source_id", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, source: { id: "monitor:0" } }),
    });
    globalThis.fetch = mockFetch;

    const res = await startMonitor("monitor:0");
    expect(res.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/monitor/start",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ source_id: "monitor:0", acknowledged: true }),
      })
    );
  });

  it("stopMonitor issues POST to /api/monitor/stop", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    globalThis.fetch = mockFetch;

    const res = await stopMonitor();
    expect(res.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledWith("/api/monitor/stop", { method: "POST" });
  });

  it("fetchSettings and updateSettings handle privacy & alerts configuration", async () => {
    const mockSettings = {
      transcript_preview: true,
      mute: false,
      sound_enabled: true,
      low_resource_mode: false,
      max_retention_seconds: 900,
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockSettings,
    });

    const res = await fetchSettings();
    expect(res.transcript_preview).toBe(true);
    expect(res.max_retention_seconds).toBe(900);

    const updatedSettings = { ...mockSettings, mute: true };
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => updatedSettings,
    });

    const patched = await updateSettings({ mute: true });
    expect(patched.mute).toBe(true);
  });

  it("previewFinancial parses threat analysis result", async () => {
    const mockAnalysis = {
      alert: true,
      severity: "danger",
      score: 0.95,
      reason: "Urgent wire transfer detected",
      categories: ["Authority", "Urgency", "Wire"],
      evidence: [],
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockAnalysis,
    });

    const res = await previewFinancial("CEO urgent wire");
    expect(res.alert).toBe(true);
    expect(res.severity).toBe("danger");
    expect(res.score).toBeGreaterThan(0.9);
  });

  it("clearTemp and clearEvents invoke correct purge endpoints", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    globalThis.fetch = mockFetch;

    await clearTemp();
    expect(mockFetch).toHaveBeenCalledWith("/api/privacy/clear-temp", { method: "POST" });

    await clearEvents();
    expect(mockFetch).toHaveBeenCalledWith("/api/privacy/clear-events", { method: "POST" });
  });

  it("startScopedMonitor posts scope and mic flags", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, scope: "analysis_only" }),
    });
    globalThis.fetch = mockFetch;

    const res = await startScopedMonitor({
      sourceId: "window:12",
      scope: "analysis_only",
      includeMic: false,
      enableMonitoring: true,
    });
    expect(res.scope).toBe("analysis_only");
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/monitor/start",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("Cadence, Scope Policy, Shield, and Vault V2 clients hit expected routes", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, incidents: [], deleted: {}, policy: {} }),
    });
    globalThis.fetch = mockFetch;

    await enrollCadence(true, [{ key_events: [], mouse_events: [] }]);
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/cadence/enroll",
      expect.objectContaining({ method: "POST" })
    );

    await upsertSourcePolicy({
      source_id: "window:zoom",
      label: "Zoom",
      scope: "protected_communication",
      video_capture_allowed: true,
      audio_capture_allowed: true,
    });
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/scope/policies",
      expect.objectContaining({ method: "POST" })
    );

    await fetchShieldIncidents(25);
    expect(mockFetch).toHaveBeenCalledWith("/api/shield/incidents?limit=25");

    await purgeVault(true, false);
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/vault/purge",
      expect.objectContaining({ method: "POST" })
    );
  });
});
