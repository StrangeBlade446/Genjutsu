import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  fetchHealth,
  fetchStatus,
  fetchModels,
  fetchCaptureSources,
  previewFinancial,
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
      monitoring: { active: true, status: "running", source: "screen:0" },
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
});
