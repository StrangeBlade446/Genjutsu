import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { ScopePage, resolvePolicyEffectiveState } from "../pages/ScopePage";
import { SourcePolicy } from "../services/api";

const samplePolicy: SourcePolicy = {
  source_id: "win:zoom",
  source_type: "window",
  label: "Zoom Meeting",
  process_name: "Zoom.exe",
  window_title: "Zoom Meeting",
  scope: "protected_communication",
  video_capture_allowed: true,
  audio_capture_allowed: false,
  mic_capture_allowed: false,
  updated_at: 1700000000,
};

describe("Genjutsu Monitoring Scope & Permissions", () => {
  it("distinguishes global OFF, active capture, disconnected source, standby, and ignored policies", () => {
    const sources = [{ id: "win:zoom", name: "Zoom Meeting", kind: "window" }];

    expect(
      resolvePolicyEffectiveState(samplePolicy, {
        monitoringEnabled: false,
        captureActive: false,
        sources,
      }).label
    ).toBe("Saved (Global OFF)");

    const active = resolvePolicyEffectiveState(samplePolicy, {
      monitoringEnabled: true,
      captureActive: true,
      activeSourceId: "win:zoom",
      sources,
    });
    expect(active.label).toBe("Capturing Now");
    expect(active.isCapturing).toBe(true);

    const unavailable = resolvePolicyEffectiveState(samplePolicy, {
      monitoringEnabled: true,
      captureActive: false,
      sources: [{ id: "win:other", name: "Other", kind: "window" }],
    });
    expect(unavailable.label).toBe("Source Unavailable");
    expect(unavailable.sourceUnavailable).toBe(true);

    expect(
      resolvePolicyEffectiveState(samplePolicy, {
        monitoringEnabled: true,
        captureActive: false,
        sources,
      }).label
    ).toBe("Authorized (Standby)");

    expect(
      resolvePolicyEffectiveState(
        { ...samplePolicy, scope: "ignored" },
        { monitoringEnabled: true, captureActive: true, activeSourceId: "win:zoom", sources }
      ).label
    ).toBe("Ignored (Blocked)");
  });

  it("renders global OFF warning and separate video/audio toggles for partial permissions", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ScopePage
          autoLoad={false}
          initialMonitoringEnabled={false}
          initialMicEnabled={false}
          initialPolicies={[samplePolicy]}
          sources={[{ id: "win:zoom", name: "Zoom Meeting", kind: "window" }]}
        />
      </MemoryRouter>
    );

    expect(html).toContain("Global Monitoring: OFF (Safe Default)");
    expect(html).toContain("Saved policies are inactive while Global Monitoring is OFF.");
    expect(html).toContain("Saved (Global OFF)");
    expect(html).toContain("On-Screen Video: ON");
    expect(html).toContain("On-Screen Audio: OFF");
    expect(html).toContain("Windows Browser Isolation Boundary");
  });
});
