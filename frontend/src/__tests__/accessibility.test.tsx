import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { VaultPage } from "../pages/VaultPage";

const ACTIVE_WORKSPACE_FILES = [
  "../App.tsx",
  "../components/Sidebar.tsx",
  "../components/CircularNav.tsx",
  "../components/ModuleHeader.tsx",
  "../components/ErrorNotice.tsx",
  "../pages/DashboardPage.tsx",
  "../pages/VisionPage.tsx",
  "../pages/EchoPage.tsx",
  "../pages/CadencePage.tsx",
  "../pages/SentinelPage.tsx",
  "../pages/ShieldPage.tsx",
  "../pages/VaultPage.tsx",
  "../pages/ScopePage.tsx",
  "../pages/SettingsPage.tsx",
];

describe("Accessibility & Responsive Safeguards (WCAG 2.2 AA)", () => {
  it("prevents flex horizontal overflow and mobile top-trigger overlap in App shell", () => {
    const appSrc = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");
    expect(appSrc).toContain("flex-1 min-w-0");
    expect(appSrc).toContain("pt-16 md:pt-6");
    expect(appSrc).toContain("Skip to main content");
    expect(appSrc).toContain('id="main-content"');
  });

  it("enforces focus-visible, reduced-motion, coarse-pointer targets, and forced-colors in CSS", () => {
    const css = readFileSync(resolve(__dirname, "../styles/genjutsu-modules.css"), "utf8");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("@media (pointer: coarse)");
    expect(css).toContain("@media (forced-colors: active)");
  });

  it("contains zero sub-11px text utility classes across active workspace modules", () => {
    for (const rel of ACTIVE_WORKSPACE_FILES) {
      const content = readFileSync(resolve(__dirname, rel), "utf8");
      expect(content).not.toMatch(/text-\[(8|9|10)px\]/);
    }
  });

  it("renders keyboard-scrollable table region in VaultPage", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <VaultPage
          autoLoad={false}
          initialRecords={[
            {
              id: "r1",
              module: "vision",
              ts: 1700000000,
              source_scope: "analysis_only",
              flagged_saved: false,
              summary: { summary: "Clean" },
            },
          ]}
        />
      </MemoryRouter>
    );
    expect(html).toContain('aria-label="Scrollable encrypted vault ledger"');
    expect(html).toContain('tabindex="0"');
  });
});
