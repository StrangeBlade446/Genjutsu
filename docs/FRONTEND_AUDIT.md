# GENJUTSU Frontend — Repository & Skill Audit Baseline

- **Audit Date:** 2026-11-29
- **Branch / Head:** `dev/genjutsu-complete-integration` (`86a56e0`)
- **Remote:** `origin` -> `https://github.com/StrangeBlade446/Genjutsu.git`
- **Working Tree at Audit Start:** Clean (0 uncommitted changes)

---

## 1. Installed Skills Discovered & Relevance

### Active Skills Inspected & Applicable
| Skill | Location | Relevance to Subsequent Stages |
| :--- | :--- | :--- |
| **`modern-web-guidance`** | Global plugin (`modern-web-guidance@latest`) | Authoritative rules for `color` (WCAG contrast, `forced-colors`), `motion` (`prefers-reduced-motion`, compositor properties), and `accessibility` (landmarks, semantic tables, `:focus-visible`, ARIA states). |
| **`design-system`** | `.agents/skills/design-system/SKILL.md` | Three-layer token architecture (primitive -> semantic -> component) and systematic state variants. |
| **`ui-ux-pro-max`** | `.agents/skills/ui-ux-pro-max/SKILL.md` | Searchable style/UX catalog (`dark-mode-oled`, keyboard focus, compact control semantics, `tabular-nums`). |
| **`design-taste-frontend`** | `.agents/skills/design-taste-frontend/SKILL.md` | Anti-slop UI discipline: restrained visual density, no generic identical card grids, equal edges, deliberate micro-interactions. |
| **`ui-styling`** | `.agents/skills/ui-styling/SKILL.md` | Tailwind utility composition, accessible component primitives, responsive grids. |

### Other Present Workspace Skills (Non-Primary)
`banner-design`, `brand`, `design`, `diagram-design`, `frontend-slides`, `slides`, `gravitas`, `humanizer`, `stop-slop`, `tdd-red-green-refactor`, `typed-service-contracts`, `understand*`.

---

## 2. Stack & Dependencies (`frontend/package.json`)

- **Core Runtime:** React `^18.3.1`, React DOM `^18.3.1`, React Router DOM `^7.1.1`, TypeScript `^5.7.2`
- **Build & Test:** Vite `^6.0.6`, Vitest `^2.1.8`, Tailwind CSS `^3.4.17`, PostCSS `^8.4.49`, Autoprefixer `^10.4.20`
- **Motion & 3D Graphics:** `motion` `^14.14.0`, `framer-motion` `^11.18.0`, `gsap` `^3.15.1`, `three` `^0.187.0`, `@react-three/fiber` `^8.18.0`, `@react-three/drei` `^9.122.0`
- **Icons & Desktop Shell:** `lucide-react` `^0.469.0`, Electron `^45.3.2` (`frontend/electron/main.cjs`)

---

## 3. Protected Landing Page Baseline (Visual Source of Truth)

Verified unchanged (`15 / 15` files match SHA-256 hashes in `docs/LANDING_BASELINE.json`):
- `frontend/src/pages/LandingPage.tsx`, `frontend/src/utils/heroMath.ts`, `frontend/src/styles/globals.css`, `frontend/index.html`
- `frontend/src/components/{GenjutsuEyeLogo,GenjutsuEyeLoader,StatsArc,ActionModal}.tsx`
- `frontend/src/components/3d/{RobotHumanMorphCanvas,BiometricShieldCanvas}.tsx`
- `frontend/public/assets/**`

**Authoritative Visual Tokens Observed:**
- Obsidian canvas `#0d0204` / `#120204`, elevated burgundy-obsidian surfaces `#180306` / `#1c0407` / `#2e070c`, hairline burgundy borders `#2d050a` / `#3a060c` / `#4a070d`, brand Crimson `#C52B3A` (gradient `#7F131E`), signal Coral `#FF4D5E`, white/silver text (`#FFFFFF`, `#AEB8C3`, `#94A3B8`), `Sora` + `JetBrains Mono` / `IBM Plex Mono`, subtle `48px` coordinate grid, and `hud-corner` brackets.

---

## 4. Routing, Modules & Navigation Architecture

- **Router (`frontend/src/App.tsx`):** Code-split `React.lazy` routes inside `<Suspense>`:
  - `/` -> `LandingPage` (immutable)
  - `/dashboard` -> `DashboardPage` (Observatory)
  - `/vision` (aliases `/monitor`, `/analyze`) -> `VisionPage`
  - `/echo` -> `EchoPage`
  - `/cadence` -> `CadencePage`
  - `/sentinel` -> `SentinelPage`
  - `/shield` -> `ShieldPage`
  - `/vault` (alias `/history`, redirect `/privacy`) -> `VaultPage`
  - `/scope` -> `ScopePage`
  - `/settings` (redirect `/models`) -> `SettingsPage`
  - *(Note: Genjutsu Sense was intentionally removed previously per user instruction.)*
- **Navigation (`Sidebar.tsx`, `CircularNav.tsx`):**
  - Left dock (`Sidebar.tsx`) expands cleanly on hover (`80px -> 256px`) showing feature names & descriptions; top-right orb (`CircularNav.tsx`) provides GSAP-staggered radial menu.
  - Route transitions invoke `GenjutsuEyeLoader` (`1500ms`, or `150ms` under `prefers-reduced-motion: reduce`).
- **State & Backend Boundaries:**
  - `useTrustwireWS.ts` maintains live `/ws` connection (`hello`, `alert`, `video_status`, `audio_status`, `monitor`, `core_event`, `core_emergency_stop`) + 4s `/api/status` refresh.
  - `services/api.ts` connects cleanly to FastAPI on `127.0.0.1:8765` (REST endpoints for Core, Scope, Vault, Vision/Echo capture & analyze, Cadence, Sentinel, Shield, Models, Settings).

---

## 5. Identified Gaps & Ordered Improvement Plan

1. **AlertToastOverlay Theme Mismatch (`frontend/src/components/AlertToastOverlay.tsx:87`):** Still hardcodes `bg-white/95` instead of Obsidian `--gj-surface-elevated` / `--gj-border` tokens, creating a harsh white popup over the dark Obsidian workstation.
2. **Legacy Dead Pages & Unreferenced Components (`frontend/src/pages/` & `components/`):**
   - Orphaned unrouted pages remain in `frontend/src/pages/`: `ForensicLabPage.tsx`, `FraudMatrixPage.tsx`, `HistoryPage.tsx`, `LiveMonitorPage.tsx`, `ModelsPage.tsx`, `PrivacyVaultPage.tsx`.
   - Legacy unrouted components (`Navbar.tsx`, `CinematicLoader.tsx`, `AudioOscilloscope.tsx`, `VideoScanHUD.tsx`, `ui/Card.tsx` etc.) remain in `components/` — audit & either remove dead legacy pages or align shared UI primitives (`Dialog.tsx`, `Badge.tsx`, `Select.tsx`, `AlertToastOverlay.tsx`) with our Obsidian tokens.
3. **Interactive Visual & Accessibility Verification (`playwright` / Vitest DOM checks):** Expand frontend tests (`vitest`) beyond `api.test.ts` to cover component rendering, keyboard `aria-pressed` / `role="tab"` interactions, and contrast/reduced-motion compliance.
4. **Refined Live Telemetry Visualizations:** Upgrade Vision live capture HUD & Echo waveform interaction (hover timestamps/markers on waveform bins, clearer live capture status indicators) without adding decorative clutter.

---

## 6. Baseline Test & Build Status at Audit

- `npx tsc --noEmit`: 0 errors
- `npm run test` (`vitest run`): 10 passed, 0 failed (`api.test.ts`)
- `npm run build` (`vite build`): Passed (`dist/` built cleanly)
- `docs/LANDING_BASELINE.json`: 15/15 SHA-256 match
