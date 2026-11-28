import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { ShieldPage, findRelatedIncidents, sortIncidentsByPriority } from "../pages/ShieldPage";

describe("Genjutsu Shield Incident Correlation Workspace", () => {
  it("orders open high-severity incidents before reviewed or low-severity items", () => {
    const sorted = sortIncidentsByPriority([
      { id: "1", status: "reviewed", severity: "critical", ts: 100 },
      { id: "2", status: "open", severity: "caution", ts: 200 },
      { id: "3", status: "open", severity: "critical", ts: 150 },
    ]);
    expect(sorted.map((i) => i.id)).toEqual(["3", "2", "1"]);
  });

  it("connects related incidents only via correlation_id or source_id", () => {
    const target = { id: "a", correlation_id: "corr-1", source_id: "win:teams" };
    const all = [
      target,
      { id: "b", correlation_id: "corr-1", source_id: "host" },
      { id: "c", correlation_id: "corr-9", source_id: "win:teams" },
      { id: "d", correlation_id: "corr-2", source_id: "win:zoom" },
    ];
    expect(findRelatedIncidents(target, all).map((i) => i.id)).toEqual(["b", "c"]);
  });

  it("distinguishes unassessed monitoring from populated incidents with incomplete evidence", () => {
    const emptyHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ShieldPage autoLoad={false} initialIncidents={[]} initialDomains={{}} />
      </MemoryRouter>
    );
    expect(emptyHtml).toContain("Monitoring Sources Currently Unassessed");
    expect(emptyHtml).not.toContain("0%");

    const populatedHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ShieldPage
          autoLoad={false}
          initialIncidents={[
            {
              id: "inc-1",
              title: "Synthetic Audio Anomaly",
              severity: "danger",
              status: "reviewed",
              source_id: "win:zoom",
              correlation_id: "corr-42",
              explanation: "Acoustic vocoder anomaly detected during active call.",
              evidence: [],
              recommended_actions: ["Verify caller out-of-band"],
            },
            {
              id: "inc-2",
              title: "Cadence Drift",
              severity: "caution",
              status: "open",
              source_id: "win:zoom",
              correlation_id: "corr-42",
              explanation: "Typing cadence diverged from baseline.",
              evidence: [{ module: "cadence", ts: 1700000000, summary: "Z-score 3.1" }],
            },
          ]}
          initialDomains={{
            mediaManipulationRisk: { score: 0.72, status: "concerning_evidence" },
          }}
        />
      </MemoryRouter>
    );

    expect(populatedHtml).toContain("Related Incidents (1)");
    expect(populatedHtml).toContain("Reopen");
    expect(populatedHtml).toContain("Incomplete evidence: no granular signal records");
  });
});
