import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { VaultPage, extractRecordSummary, formatVaultTimestamp } from "../pages/VaultPage";

describe("Genjutsu Vault Evidence Management", () => {
  it("extracts readable summaries and formats timestamps safely", () => {
    expect(extractRecordSummary({ summary: "No synthetic seams" })).toBe("No synthetic seams");
    expect(extractRecordSummary({ overall: { label: "concerning_evidence" } })).toBe("concerning_evidence");
    expect(formatVaultTimestamp(null)).toBe("—");
    expect(formatVaultTimestamp(1700000000)).not.toBe("—");
  });

  it("renders empty ledger explanation and separated destructive-actions section", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <VaultPage
          autoLoad={false}
          initialRecords={[]}
          initialStatus={{
            crypto: { dpapi_active: true, protection_mode: "DPAPI AES-GCM" },
            db_size_bytes: 16384,
            counts: { analysis_records: 0, saved_evidence: 0, cadence_enrollments: 1 },
          }}
        />
      </MemoryRouter>
    );

    expect(html).toContain("Windows DPAPI Active");
    expect(html).toContain("No Evidence Records Stored");
    expect(html).toContain("Destructive Actions — Purge Vault Records");
    expect(html).not.toContain('role="dialog"');
  });

  it("renders record inspector details and explicit VACUUM confirmation dialog", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <VaultPage
          autoLoad={false}
          initialPurgeDialogOpen={true}
          initialStatus={{
            crypto: { dpapi_active: true, protection_mode: "DPAPI AES-GCM" },
            db_size_bytes: 32768,
            counts: { analysis_records: 2, saved_evidence: 1, cadence_enrollments: 1 },
          }}
          initialRecords={[
            {
              id: "rec-101",
              module: "vision",
              ts: 1700000000,
              source_scope: "protected_communication",
              flagged_saved: true,
              incident_id: "inc-9",
              summary: { summary: "Face-swap seam flagged at 4.2s" },
            },
          ]}
        />
      </MemoryRouter>
    );

    expect(html).toContain("Face-swap seam flagged at 4.2s");
    expect(html).toContain("Encrypted Kept");
    expect(html).toContain("Linked Incident: inc-9");
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain("does not guarantee forensic cryptographic erasure");
    expect(html).toContain("Confirm Permanent Purge");
  });
});
