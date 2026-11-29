import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { MiragePage, mirageVerdictTone } from "../pages/MiragePage";

describe("Genjutsu Mirage Phishing Link Analyzer", () => {
  it("maps explainable verdicts to restrained semantic tones", () => {
    expect(mirageVerdictTone("Likely phishing")).toContain("gj-crimson");
    expect(mirageVerdictTone("Suspicious")).toContain("gj-amber");
    expect(mirageVerdictTone("No suspicious indicators detected")).toContain("gj-emerald");
    expect(mirageVerdictTone("Analysis unavailable")).toContain("gj-surface-muted");
  });

  it("renders Mode A simulator default with Live VM explicitly disabled", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MiragePage
          autoLoad={false}
          initialIsolationAvailable={false}
          initialScenarios={[
            {
              id: "fake_bank_login",
              title: "Fake Bank Login (Aurelia Trust)",
              category: "credential_harvesting",
              url: "https://aurelia-trust-verify.login-portal.example/auth/session",
              synthetic_label: "SYNTHETIC DEMONSTRATION FIXTURE — FICTIONAL BRAND",
              summary: "Synthetic test fixture",
            },
          ]}
        />
      </MemoryRouter>
    );

    expect(html).toContain("Phishing Link Analyzer");
    expect(html).toContain("Live VM Disabled (Safe Default)");
    expect(html).toContain("Run Safe Simulation");
    expect(html).toContain("Fake Bank Login (Aurelia Trust)");
  });

  it("renders synthetic investigation report, redirect timeline, form mismatch, and Vault export actions", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MiragePage
          autoLoad={false}
          initialReport={{
            mode: "simulator",
            verdict: "Likely phishing",
            synthetic_label: "SYNTHETIC DEMONSTRATION FIXTURE — FICTIONAL BRAND",
            scenario_id: "fake_bank_login",
            submitted_url: "https://aurelia-trust-verify.login-portal.example/auth/session",
            final_url: "https://aurelia-trust-verify.login-portal.example/auth/session",
            redirect_chain: ["https://aurelia-trust-verify.login-portal.example/auth/session"],
            page_title: "Aurelia Trust Bank — Urgent Account Verification",
            visible_text_excerpt: "URGENT: Your account will be suspended.",
            evidence_summary: "Likely phishing: 3 indicator(s) observed (2 high-severity).",
            reputation_note: "Absence of flagged indicators does not guarantee safety.",
            indicators: [
              {
                signal: "cross_origin_form_action",
                severity: "high",
                evidence: "https://collect-auth.example-bad.invalid/harvest",
                explanation: "Form submits credentials to a different host.",
              },
            ],
            dom_analysis: {
              forms: [
                {
                  action: "https://collect-auth.example-bad.invalid/harvest",
                  method: "POST",
                  cross_origin_mismatch: true,
                },
              ],
            },
            network_observations: [
              { type: "form_target", url: "https://collect-auth.example-bad.invalid/harvest", status: "blocked_in_simulator" },
            ],
            download_attempts: [],
          }}
        />
      </MemoryRouter>
    );

    expect(html).toContain("Likely phishing");
    expect(html).toContain("Cross-origin form destination mismatch");
    expect(html).toContain("Save Evidence to Vault");
    expect(html).toContain("Export Investigation Report");
  });
});
