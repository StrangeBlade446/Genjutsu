import { describe, it, expect } from "vitest";
import { SystemStatus } from "../services/api";
import {
  resolveBehavioralPosture,
  resolveDevicePosture,
  resolveLiveChannelState,
  resolveMediaPosture,
} from "../utils/securityReadiness";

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

describe("Security State & Readiness Semantics", () => {
  it("never reports 0% risk when media monitoring is idle or unconfigured", () => {
    const idleRes = resolveMediaPosture(undefined, makeStatus({ monitoring_enabled: false }));
    expect(idleRes.state).toBe("NOT_MONITORED");
    expect(idleRes.percentage).toBeNull();
    expect(idleRes.valueLabel).not.toContain("0%");

    const notConfigured = resolveMediaPosture(
      undefined,
      makeStatus({ models: { installed: 0, loaded: 0, total: 8 } })
    );
    expect(notConfigured.state).toBe("NOT_CONFIGURED");
    expect(notConfigured.percentage).toBeNull();
    expect(notConfigured.valueLabel).not.toContain("0%");

    const readyIdle = resolveMediaPosture(undefined, makeStatus({ monitoring_enabled: true }));
    expect(readyIdle.state).toBe("READY");
    expect(readyIdle.percentage).toBeNull();
    expect(readyIdle.valueLabel).not.toContain("0%");
  });

  it("distinguishes active capture without loaded detectors from analyzing and completed results", () => {
    const noDetectors = resolveMediaPosture(
      undefined,
      makeStatus({
        monitoring: { active: true, status: "running", frames_captured: 0 },
        monitoring_enabled: true,
        models: { installed: 3, loaded: 0, total: 8 },
      })
    );
    expect(noDetectors.state).toBe("DETECTOR_NOT_LOADED");
    expect(noDetectors.percentage).toBeNull();

    const monitoring = resolveMediaPosture(
      { score: 0, status: "idle" },
      makeStatus({
        monitoring: { active: true, status: "running", frames_captured: 0 },
        monitoring_enabled: true,
      })
    );
    expect(monitoring.state).toBe("MONITORING");
    expect(monitoring.percentage).toBeNull();

    const analyzing = resolveMediaPosture(
      undefined,
      makeStatus({
        monitoring: { active: true, status: "running" },
        live_status: { video: "inferring", audio: "idle", financial: "idle" },
      })
    );
    expect(analyzing.state).toBe("ANALYZING");
    expect(analyzing.percentage).toBeNull();

    const completed = resolveMediaPosture(
      { score: 0.72, status: "concerning_evidence" },
      makeStatus({
        monitoring: { active: true, status: "running", frames_captured: 24 },
      })
    );
    expect(completed.state).toBe("RESULT_AVAILABLE");
    expect(completed.percentage).toBe(72);
    expect(completed.valueLabel).toBe("72% risk");
  });

  it("handles insufficient evidence and error states truthfully", () => {
    const inconclusive = resolveMediaPosture({ status: "insufficient_evidence" }, makeStatus());
    expect(inconclusive.state).toBe("INSUFFICIENT_EVIDENCE");
    expect(inconclusive.percentage).toBeNull();

    const err = resolveMediaPosture(
      undefined,
      makeStatus({ monitoring: { active: false, status: "error", last_error: "WASAPI unavailable" } })
    );
    expect(err.state).toBe("ERROR");
    expect(err.percentage).toBeNull();
    expect(err.detailText).toContain("WASAPI unavailable");
  });

  it("separates behavioral enrollment, insufficient data, and scored match", () => {
    expect(resolveBehavioralPosture(undefined).state).toBe("NOT_ENROLLED");
    expect(resolveBehavioralPosture({ status: "not_enrolled" }).state).toBe("NOT_ENROLLED");
    expect(resolveBehavioralPosture({ status: "insufficient_evidence" }).state).toBe("INSUFFICIENT_EVIDENCE");

    const scored = resolveBehavioralPosture({ consistency_score: 0.88, status: "verified" });
    expect(scored.state).toBe("RESULT_AVAILABLE");
    expect(scored.percentage).toBe(88);
    expect(scored.valueLabel).toBe("88% match");
  });

  it("distinguishes Windows Security Event permission_required from no_data and scored device telemetry", () => {
    const restricted = resolveDevicePosture({ logons_available: false, score: 0 });
    expect(restricted.state).toBe("PERMISSION_REQUIRED");
    expect(restricted.percentage).toBeNull();
    expect(restricted.valueLabel).toBe("Restricted");

    const noData = resolveDevicePosture(undefined);
    expect(noData.state).toBe("NO_DATA");
    expect(noData.percentage).toBeNull();

    const assessed = resolveDevicePosture({
      logons_available: true,
      score: 0.15,
      failed_count: 1,
      rdp_or_reconnect_count: 0,
    });
    expect(assessed.state).toBe("RESULT_AVAILABLE");
    expect(assessed.percentage).toBe(15);
    expect(assessed.valueLabel).toBe("15% risk");
  });

  it("prevents live channel badge from claiming authentic when capture is inactive or detectors unloaded", () => {
    const inactiveAuthentic = resolveLiveChannelState(
      "authentic",
      makeStatus({ monitoring: { active: false, status: "idle" }, monitoring_enabled: false })
    );
    expect(inactiveAuthentic.state).toBe("NOT_MONITORED");
    expect(inactiveAuthentic.label).toBe("Not Monitored");

    const activeAuthentic = resolveLiveChannelState(
      "authentic",
      makeStatus({ monitoring: { active: true, status: "running" }, monitoring_enabled: true })
    );
    expect(activeAuthentic.state).toBe("RESULT_AVAILABLE");
    expect(activeAuthentic.label).toBe("No Anomaly");
  });
});
