import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import {
  SentinelPage,
  formatSentinelTimestamp,
  resolveSentinelTableState,
} from "../pages/SentinelPage";

describe("Genjutsu Sentinel Telemetry Console", () => {
  it("resolves all collection, error, permission, and filter states truthfully", () => {
    expect(
      resolveSentinelTableState({ loading: true, error: null, rawCount: 0, filteredCount: 0 })
    ).toBe("loading");
    expect(
      resolveSentinelTableState({ loading: false, error: "RPC timeout", rawCount: 0, filteredCount: 0 })
    ).toBe("error");
    expect(
      resolveSentinelTableState({
        loading: false,
        error: null,
        permissionUnavailable: true,
        rawCount: 0,
        filteredCount: 0,
      })
    ).toBe("permission_required");
    expect(
      resolveSentinelTableState({ loading: false, error: null, rawCount: 0, filteredCount: 0 })
    ).toBe("no_events");
    expect(
      resolveSentinelTableState({ loading: false, error: null, rawCount: 40, filteredCount: 0 })
    ).toBe("no_matches");
    expect(
      resolveSentinelTableState({ loading: false, error: null, rawCount: 40, filteredCount: 12 })
    ).toBe("populated");
  });

  it("formats UTC timestamps safely", () => {
    expect(formatSentinelTimestamp(null)).toBe("—");
    expect(formatSentinelTimestamp("2026-11-28T20:15:30Z")).toBe("2026-11-28 20:15:30 UTC");
    expect(formatSentinelTimestamp("not-a-date")).toBe("not-a-date");
  });

  it("renders explicit empty state and investigation controls instead of an empty table", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SentinelPage autoLoad={false} />
      </MemoryRouter>
    );

    expect(html).toContain("Not Collected");
    expect(html).toContain("No logons telemetry records collected");
    expect(html).toContain('role="tablist"');
    expect(html).toContain("Flagged Only");
    expect(html).toContain("Newest / High");
  });
});
