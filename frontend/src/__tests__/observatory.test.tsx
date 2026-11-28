import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { DashboardPage, deriveObservatorySummary } from "../pages/DashboardPage";
import { SystemStatus } from "../services/api";

function makeStatus(overrides: Partial<SystemStatus> = {}): SystemStatus {
  return {
    monitoring: { active: false, status: "idle", frames_captured: 0, audio_chunks: 0, last_error: null },
    monitoring_enabled: false,
    live_status: { video: "idle", audio: "idle", financial: "idle" },
    models: { installed: 3, loaded: 2, total: 8 },
    resources: { process_rss_mb: 120, process_cpu_percent: 2, system_ram_percent: 45, device: "cpu" },
    privacy: { max_retention_seconds: 900, temp_dir: "tmp", transcript_preview: true, local_processing: true },
    alerts_mute: false,
    low_resource_mode: false,
    ...overrides,
  };
}

describe("Observatory Operational Overview", () => {
  it("prioritizes open incidents over idle/active states", () => {
    const res = deriveObservatorySummary(makeStatus(), null, 3);
    expect(res.tone).toBe("danger");
    expect(res.headline).toContain("3 open security incidents");
    expect(res.nextRoute).toBe("/shield");
  });

  it("reports unavailable detectors during active capture", () => {
    const res = deriveObservatorySummary(
      makeStatus({
        monitoring: { active: true, status: "running" },
        monitoring_enabled: true,
        models: { installed: 3, loaded: 0, total: 8 },
      }),
      null,
      0
    );
    expect(res.tone).toBe("warning");
    expect(res.headline).toContain("detectors are not loaded");
    expect(res.nextRoute).toBe("/settings");
  });

  it("reports active monitoring when capture and detectors are running", () => {
    const res = deriveObservatorySummary(
      makeStatus({
        monitoring: { active: true, status: "running" },
        monitoring_enabled: true,
        active_source_scope: "protected_communication",
      }),
      null,
      0
    );
    expect(res.tone).toBe("safe");
    expect(res.headline).toBe("Live scoped monitoring active");
    expect(res.nextRoute).toBe("/vision");
  });

  it("reports permissions disabled (safe default) and renders actionable empty states without exposing SID", () => {
    const status = makeStatus({ monitoring_enabled: false });
    const summary = deriveObservatorySummary(status, null, 0);
    expect(summary.headline).toContain("Live monitoring paused");

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DashboardPage
          status={status}
          alerts={[]}
          sources={[{ id: "monitor:0", name: "Primary Display", kind: "display" }]}
          isConnected={true}
          onRefresh={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(html).toContain("Session details");
    expect(html).not.toContain("SID:");
    expect(html).toContain("No Recent Alerts or Evidence");
    expect(html).toContain("Inspect Video");
    expect(html).toContain("Inspect Audio");
    expect(html).not.toContain("0% risk");
  });
});
