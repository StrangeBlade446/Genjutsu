import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { classifyOperationalError } from "../utils/errorClassification";
import { ErrorNotice } from "../components/ErrorNotice";

describe("Global Error Classification & Recovery UX", () => {
  it("differentiates all 7 operational error categories with recovery hints", () => {
    expect(classifyOperationalError('Unsupported format "notes.txt"').category).toBe("invalid_input");
    expect(classifyOperationalError("Windows Security Log permission denied (403)").category).toBe("permission_denied");
    expect(classifyOperationalError("Model weights not cached on disk").category).toBe("missing_model");
    expect(classifyOperationalError(new TypeError("Failed to fetch")).category).toBe("backend_disconnected");
    expect(classifyOperationalError("Browser tab isolation is unsupported on this host").category).toBe("unsupported_feature");
    expect(classifyOperationalError("No incidents match the filter").category).toBe("no_matches");
    expect(classifyOperationalError("FFmpeg exited with code 1").category).toBe("processing_failed");
  });

  it("renders accessible ErrorNotice with recovery actions and suppresses when null", () => {
    expect(renderToStaticMarkup(<ErrorNotice error={null} />)).toBe("");

    const html = renderToStaticMarkup(
      <ErrorNotice
        error="Failed to fetch"
        onRetry={vi.fn()}
        onDismiss={vi.fn()}
      />
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("Local Core Disconnected");
    expect(html).toContain("Verify the local Genjutsu backend is running");
    expect(html).toContain("Retry");
    expect(html).toContain('aria-label="Dismiss error"');
  });
});
