import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import {
  CadencePage,
  computeLiveCadenceStats,
  mapPhysicalKeyClass,
} from "../pages/CadencePage";
import { CadenceLockScreen } from "../components/CadenceLockScreen";

describe("Genjutsu Cadence Behavioral Biometrics", () => {
  it("maps physical key classes without storing plaintext characters", () => {
    expect(mapPhysicalKeyClass("ShiftLeft", false, false).key_class).toBe("shift_left");
    expect(mapPhysicalKeyClass("KeyA", false, false).key_class).toBe("alpha");
    expect(mapPhysicalKeyClass("Numpad5", false, false).key_class).toBe("digit_numpad");
    expect(mapPhysicalKeyClass("Digit5", false, false).key_class).toBe("digit_top");
    expect(mapPhysicalKeyClass("Backspace", false, false).key_class).toBe("backspace");
    expect(mapPhysicalKeyClass("NumpadEnter", false, false).key_class).toBe("enter_numpad");
  });

  it("computes real keyboard dynamics, correction streaks, and mouse counts", () => {
    const keys = [
      { key_class: "alpha", dwell_ms: 80, flight_ms: null },
      { key_class: "alpha", dwell_ms: 100, flight_ms: 120 },
      { key_class: "backspace", dwell_ms: 70, flight_ms: 500 },
      { key_class: "backspace", dwell_ms: 75, flight_ms: 90 },
      { key_class: "enter_main", dwell_ms: 90, flight_ms: 140 },
    ];
    const mouse = [
      { event_type: "move" },
      { event_type: "move" },
      { event_type: "click" },
    ];
    const stats = computeLiveCadenceStats(keys, mouse);
    expect(stats.keyCount).toBe(5);
    expect(stats.medianDwellMs).toBe(80);
    expect(stats.pauseCount).toBe(1);
    expect(stats.backspaceCount).toBe(2);
    expect(stats.backspaceRatePct).toBe(40);
    expect(stats.consecutiveCorrections).toBe(2);
    expect(stats.enterMainCount).toBe(1);
    expect(stats.mouseMoveCount).toBe(2);
    expect(stats.mouseClickCount).toBe(1);
    expect(stats.sampleQuality).toBe("Insufficient");
  });

  it("renders consent-gated unenrolled state and enrolled session comparison safely", () => {
    const emptyHtml = renderToStaticMarkup(
      <MemoryRouter>
        <CadencePage autoLoad={false} />
      </MemoryRouter>
    );
    expect(emptyHtml).toContain("Zero Plaintext Stored");
    expect(emptyHtml).toContain("Not enrolled yet");
    expect(emptyHtml).toContain("does not infer spelling or grammatical intent");
    expect(emptyHtml).toContain("Reference Paragraph — Round 1 of 3");
    expect(emptyHtml).toContain("The quick signal checks Shift-case rhythm");
    expect(emptyHtml).toContain("Typos are fine");
    expect(emptyHtml).toContain("New Para");

    const enrolledHtml = renderToStaticMarkup(
      <MemoryRouter>
        <CadencePage
          autoLoad={false}
          initialProfile={{
            enrolled: true,
            consented: true,
            sample_count: 3,
            keyboard_events_count: 42,
            baseline_medians: { left_shift_ratio: 0.75, numpad_digit_ratio: 0.2 },
            habits: ["Left-Shift dominant"],
          }}
          initialVerifyResult={{
            status: "verified",
            consistency_score: 0.87,
            explanation: "Timing aligns with enrolled baseline.",
            top_deviations: [],
          }}
        />
      </MemoryRouter>
    );
    expect(enrolledHtml).toContain("Encrypted Baseline Active");
    expect(enrolledHtml).toContain("Delete Baseline");
    expect(enrolledHtml).toContain("Session Comparison: verified");
    expect(enrolledHtml).toContain("87% match");
    expect(enrolledHtml).toContain("PROVISIONAL");
    expect(enrolledHtml).toContain("Biometric Fingerprint &amp; Weights");
    expect(enrolledHtml).toContain("Enhanced Identity — Word Choice &amp; Hinglish Analysis");
    expect(enrolledHtml).toContain("Cadence Lock &amp; Recovery");
    expect(enrolledHtml).toContain("Encrypted Folders");
    expect(enrolledHtml).toContain("Protected Applications");
    expect(enrolledHtml).toContain("Calibration Laboratory &amp; Security Evaluation");
    expect(enrolledHtml).toContain("Run Ablation &amp; Security Suite");
    expect(enrolledHtml).toContain("Strengthen Baseline (New Para)");
    expect(enrolledHtml).toContain("always locks &amp; hides the folder from File Explorer");
    expect(enrolledHtml).not.toContain("type=\"checkbox\" checked=\"\"/><span class=\"\">True Lock");
    expect(enrolledHtml).toContain("Discover Windows Apps");
  });

  it("renders CadenceLockScreen with challenge prompt, recovery option, and zero leaked similarity scores", () => {
    const lockHtml = renderToStaticMarkup(
      <CadenceLockScreen
        autoLoad={false}
        onUnlocked={() => {}}
        initialChallenge={{
          challenge_id: "chg_test_123",
          paragraph: "Type this exact verification paragraph naturally without pasting.",
          assurance_level: 1,
          stylometry_required: false,
          expires_at: Math.floor(Date.now() / 1000) + 120,
        }}
      />
    );
    expect(lockHtml).toContain("CADENCE LOCK");
    expect(lockHtml).toContain("Type this exact verification paragraph naturally without pasting.");
    expect(lockHtml).toContain("Unlock Genjutsu");
    expect(lockHtml).toContain("Use Recovery Key");
    expect(lockHtml).toContain("paste disabled");
    expect(lockHtml).not.toContain("consistency_score");
    expect(lockHtml).not.toContain("threshold");
    expect(lockHtml).not.toContain("0.68");
  });
});
