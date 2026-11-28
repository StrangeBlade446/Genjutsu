import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { EchoPage, computeWaveformBins, validateAudioFile } from "../pages/EchoPage";

describe("Genjutsu Echo Acoustic Forensics Workspace", () => {
  it("validates supported audio formats and rejects empty or non-audio files", () => {
    expect(validateAudioFile(new File(["abc"], "call.wav", { type: "audio/wav" }))).toBeNull();
    expect(validateAudioFile(new File(["abc"], "voice.flac", { type: "" }))).toBeNull();
    expect(validateAudioFile(new File([], "empty.wav", { type: "audio/wav" }))).toContain("empty");
    expect(validateAudioFile(new File(["hi"], "readme.md", { type: "text/markdown" }))).toContain("Unsupported format");
  });

  it("computes normalized waveform bins from real PCM samples without random fabrication", () => {
    expect(computeWaveformBins(new Float32Array([]), 16)).toEqual([]);
    const samples = new Float32Array([0, 0.25, -0.5, 1.0, 0.1, -0.2, 0.0, 0.5]);
    const bins = computeWaveformBins(samples, 4);
    expect(bins).toHaveLength(4);
    expect(bins[1]).toBe(1);
    expect(bins[0]).toBeCloseTo(0.25, 4);
  });

  it("renders meaningful idle state without fake waveform bars and keeps microphone off by default", () => {
    const idleHtml = renderToStaticMarkup(
      <MemoryRouter>
        <EchoPage
          status={{
            monitoring: { active: false, status: "idle", audio_chunks: 0 },
            monitoring_enabled: false,
            live_status: { video: "idle", audio: "idle", financial: "idle" },
            models: { installed: 3, loaded: 2, total: 8 },
            resources: { process_rss_mb: 120, process_cpu_percent: 2, system_ram_percent: 45, device: "cpu" },
            privacy: { max_retention_seconds: 900, temp_dir: "tmp", transcript_preview: true, local_processing: true },
            alerts_mute: false,
            low_resource_mode: false,
          }}
          sources={[{ id: "monitor:0", name: "Primary Display", kind: "display" }]}
          waveformBins={[]}
          onRefresh={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(idleHtml).toContain("No audio source loaded");
    expect(idleHtml).toContain("Select Audio File");
    expect(idleHtml).toContain("Microphone: OFF");
    expect(idleHtml).not.toContain('aria-label="Audio amplitude waveform"');

    const liveHtml = renderToStaticMarkup(
      <MemoryRouter>
        <EchoPage
          status={{
            monitoring: { active: true, status: "running", audio_chunks: 8 },
            monitoring_enabled: true,
            live_status: { video: "idle", audio: "inferring", financial: "idle" },
            models: { installed: 3, loaded: 2, total: 8 },
            resources: { process_rss_mb: 120, process_cpu_percent: 2, system_ram_percent: 45, device: "cpu" },
            privacy: { max_retention_seconds: 900, temp_dir: "tmp", transcript_preview: true, local_processing: true },
            alerts_mute: false,
            low_resource_mode: false,
          }}
          sources={[{ id: "monitor:0", name: "Primary Display", kind: "display" }]}
          waveformBins={[0.2, 0.8, 0.5, 0.3]}
          onRefresh={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(liveHtml).toContain('aria-label="Audio amplitude waveform"');
    expect(liveHtml).toContain("Analyzing");
  });
});
