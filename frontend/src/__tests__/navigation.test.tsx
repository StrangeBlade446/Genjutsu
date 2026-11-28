import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { Sidebar, CORE_MODULE_ITEMS, GOVERNANCE_ITEMS } from "../components/Sidebar";
import { CircularNav } from "../components/CircularNav";

const baseStatus: any = {
  monitoring: { active: false, status: "idle" },
  live_status: { video: "idle", audio: "idle", financial: "idle" },
  models: { installed: 3, loaded: 0, total: 8 },
  resources: { process_rss_mb: 120, process_cpu_percent: 2, system_ram_percent: 45, device: "cpu" },
  privacy: { max_retention_seconds: 900, temp_dir: "tmp", transcript_preview: true, local_processing: true },
  alerts_mute: false,
  low_resource_mode: false,
};

describe("Genjutsu Navigation Shell", () => {
  it("renders grouped primary and governance items when expanded and marks active route", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/vision"]}>
        <Sidebar
          status={baseStatus}
          isConnected={true}
          isPinned={true}
          onTogglePin={vi.fn()}
          onRefresh={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(html).toContain("Core Modules");
    expect(html).toContain("Scope &amp; Vault");
    expect(html).toContain("Collapse sidebar");
    expect(html).toContain('aria-current="page"');
    for (const item of [...CORE_MODULE_ITEMS, ...GOVERNANCE_ITEMS]) {
      expect(html).toContain(item.label);
    }
  });

  it("renders icon-only collapsed state with accessible labels and expand control", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar
          status={baseStatus}
          isConnected={true}
          isPinned={false}
          onTogglePin={vi.fn()}
          onRefresh={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(html).toContain("Expand sidebar");
    expect(html).not.toContain("Core Modules");
    expect(html).toContain('aria-label="Observatory — Trust Overview"');
    expect(html).toContain('aria-label="Monitoring Scope — Per-App Audio &amp; Video"');
  });

  it("exposes emergency stop button in sidebar footer only when monitoring is active", () => {
    const idleHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar status={baseStatus} isConnected={true} isPinned={true} onRefresh={vi.fn()} onEmergencyStop={vi.fn()} />
      </MemoryRouter>
    );
    expect(idleHtml).not.toContain("Emergency Stop");

    const activeStatus = { ...baseStatus, monitoring: { active: true, status: "running" } };
    const activeHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar status={activeStatus} isConnected={true} isPinned={true} onRefresh={vi.fn()} onEmergencyStop={vi.fn()} />
      </MemoryRouter>
    );
    expect(activeHtml).toContain("Emergency Stop");
  });

  it("renders CircularNav orb with accessible expansion state", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/echo"]}>
        <CircularNav isConnected={true} />
      </MemoryRouter>
    );
    expect(html).toContain("Open Genjutsu Radial Navigation");
    expect(html).toContain('aria-expanded="false"');
  });

  it("restricts GenjutsuEyeLoader to initial startup without blocking route transitions", () => {
    const appSource = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");
    expect(appSource).toContain("!hasCalibrated");
    expect(appSource).toContain("isInitialLaunch={true}");
    expect(appSource).not.toContain("pendingNavTarget");
    expect(appSource).not.toContain("isInitialLaunch={false}");
    expect(appSource).toContain('<MotionConfig reducedMotion="user">');
  });
});
