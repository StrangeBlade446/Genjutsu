import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import {
  SettingsPage,
  groupModelsByModule,
  resolveDetectorReadiness,
} from "../pages/SettingsPage";
import { ModelCard } from "../services/api";

const baseModel: ModelCard = {
  id: "vit-df-v2",
  name: "ViT Deepfake v2",
  modality: "video",
  framework: "transformers",
  installed: true,
  loaded: false,
  size_mb: 340,
};

describe("Genjutsu Governance & Detector Readiness", () => {
  it("distinguishes configured/unloaded, loading, loaded, missing-weights, missing-dependency, unsupported-device, and error states", () => {
    expect(resolveDetectorReadiness(baseModel, { device: "cpu" }).state).toBe("UNLOADED");
    expect(resolveDetectorReadiness(baseModel, { loadingModelId: "vit-df-v2" }).state).toBe("LOADING");
    expect(resolveDetectorReadiness({ ...baseModel, loaded: true }).state).toBe("LOADED");
    expect(resolveDetectorReadiness({ ...baseModel, installed: false }).state).toBe("WEIGHTS_MISSING");
    expect(
      resolveDetectorReadiness({ ...baseModel, error: "No module named 'torchaudio'" }).state
    ).toBe("MISSING_DEPENDENCY");
    expect(
      resolveDetectorReadiness({ ...baseModel, error: "CUDA device unsupported on this host" }).state
    ).toBe("UNSUPPORTED_DEVICE");
    expect(
      resolveDetectorReadiness({ ...baseModel, error: "Checksum mismatch" }).state
    ).toBe("ERROR");
  });

  it("groups detectors by owning module and renders accurate registry counts and separated settings sections", () => {
    const models: ModelCard[] = [
      { ...baseModel, loaded: true },
      { id: "wav2vec-spoof", name: "Wav2Vec2 Spoof", modality: "audio", framework: "onnx", installed: true, loaded: false, size_mb: 120 },
      { id: "whisper-tiny", name: "Whisper Tiny", modality: "text", framework: "faster-whisper", installed: false, loaded: false, size_mb: 75 },
    ];

    const grouped = groupModelsByModule(models);
    expect(grouped.map((g) => g.key)).toEqual(["video", "audio", "other"]);

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SettingsPage
          autoLoad={false}
          status={null}
          onRefresh={vi.fn()}
          onToggleTheme={vi.fn()}
          initialModels={models}
        />
      </MemoryRouter>
    );

    expect(html).toContain("1 loaded");
    expect(html).toContain("2 cached / 3 configured");
    expect(html).toContain("Genjutsu Vision (Video Forensics)");
    expect(html).toContain("Genjutsu Echo (Audio &amp; Call Forensics)");
    expect(html).toContain("Privacy Controls");
    expect(html).toContain("Runtime &amp; Hardware");
    expect(html).toContain("Workspace Theme");
    expect(html).toContain("Maintenance &amp; Diagnostics");
  });
});
