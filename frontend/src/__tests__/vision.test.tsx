import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { VisionPage, formatMediaSize, validateVideoFile } from "../pages/VisionPage";

describe("Genjutsu Vision Forensic Workspace", () => {
  it("validates supported video formats and rejects empty or non-video files", () => {
    const validMp4 = new File(["1234"], "clip.mp4", { type: "video/mp4" });
    expect(validateVideoFile(validMp4)).toBeNull();

    const validMkvNoMime = new File(["1234"], "capture.mkv", { type: "" });
    expect(validateVideoFile(validMkvNoMime)).toBeNull();

    const emptyFile = new File([], "empty.mp4", { type: "video/mp4" });
    expect(validateVideoFile(emptyFile)).toContain("empty");

    const invalidTxt = new File(["hello"], "notes.txt", { type: "text/plain" });
    expect(validateVideoFile(invalidTxt)).toContain("Unsupported format");
  });

  it("formats media file sizes accurately", () => {
    expect(formatMediaSize(512)).toBe("512 B");
    expect(formatMediaSize(2048)).toBe("2.0 KB");
    expect(formatMediaSize(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("renders idle upload stage and explicit live-capture consent states", () => {
    const htmlOff = renderToStaticMarkup(
      <MemoryRouter>
        <VisionPage
          status={{
            monitoring: { active: false, status: "idle", frames_captured: 0 },
            monitoring_enabled: false,
            live_status: { video: "idle", audio: "idle", financial: "idle" },
            models: { installed: 3, loaded: 2, total: 8 },
            resources: { process_rss_mb: 120, process_cpu_percent: 2, system_ram_percent: 45, device: "cpu" },
            privacy: { max_retention_seconds: 900, temp_dir: "tmp", transcript_preview: true, local_processing: true },
            alerts_mute: false,
            low_resource_mode: false,
          }}
          sources={[{ id: "monitor:0", name: "Primary Display", kind: "display" }]}
          onRefresh={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(htmlOff).toContain("Select Video File");
    expect(htmlOff).toContain("MP4, WEBM, MOV, MKV");
    expect(htmlOff).toContain("Not Monitored");
    expect(htmlOff).toContain("Live capture OFF by default");

    const htmlOn = renderToStaticMarkup(
      <MemoryRouter>
        <VisionPage
          status={{
            monitoring: { active: true, status: "running", frames_captured: 12 },
            monitoring_enabled: true,
            live_status: { video: "authentic", audio: "idle", financial: "idle" },
            models: { installed: 3, loaded: 2, total: 8 },
            resources: { process_rss_mb: 120, process_cpu_percent: 2, system_ram_percent: 45, device: "cpu" },
            privacy: { max_retention_seconds: 900, temp_dir: "tmp", transcript_preview: true, local_processing: true },
            alerts_mute: false,
            low_resource_mode: false,
          }}
          sources={[{ id: "monitor:0", name: "Primary Display", kind: "display" }]}
          onRefresh={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(htmlOn).toContain("Live consent granted");
    expect(htmlOn).toContain("No Anomaly");
    expect(htmlOn).toContain("Stop Live Vision");
  });
});
