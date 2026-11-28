# Genjutsu Design System Specification

## Source of Truth & Protected Surfaces

Derived programmatically from `LandingPage.tsx`, `globals.css`, `Sidebar.tsx`, and `CircularNav.tsx`. The landing page (`/`) and all 15 protected assets in `docs/LANDING_BASELINE.json` remain unmodified.

---

## Layer 1 — Extracted Primitive Palette

| Primitive Token | Hex / Value | Source Origin |
| :--- | :--- | :--- |
| `--gj-p-obsidian-950` | `#0d0204` | `globals.css` (`--bg-primary`), `App.tsx` |
| `--gj-p-obsidian-900` | `#120204` | `LandingPage.tsx`, `Sidebar.tsx` |
| `--gj-p-obsidian-800` | `#180306` | `globals.css` (`--bg-surface`, `.surface-card`) |
| `--gj-p-obsidian-750` | `#1a0407` | `globals.css` (`.surface-overlay`) |
| `--gj-p-obsidian-700` | `#1c0407` | `Sidebar.tsx`, `CircularNav.tsx` |
| `--gj-p-obsidian-600` | `#2e070c` | `Sidebar.tsx`, `CircularNav.tsx` hover states |
| `--gj-p-burgundy-700` | `#2d050a` | `globals.css` (`.surface-subtle` border) |
| `--gj-p-burgundy-600` | `#3a060c` | `globals.css` (`.surface-card` border) |
| `--gj-p-burgundy-500` | `#4a070d` | `LandingPage.tsx` hero, `.surface-overlay` border |
| `--gj-p-crimson` | `#c52b3a` | Brand crimson (`globals.css`, `Sidebar.tsx`, `CircularNav.tsx`) |
| `--gj-p-crimson-deep` | `#7f131e` | Active crimson gradient end (`Sidebar.tsx`) |
| `--gj-p-coral` | `#ff4d5e` | Signal coral (`LandingPage.tsx` subhead & SVG grid) |
| `--gj-p-white` | `#ffffff` | Primary high-contrast text & Landing primary CTA |
| `--gj-p-silver` | `#aeb8c3` | Secondary UI labels (`globals.css`, `Sidebar.tsx`) |
| `--gj-p-slate` | `#94a3b8` | Muted metadata (`globals.css`) |
| `--gj-p-emerald` | `#10b981` | Active/healthy status indicator |
| `--gj-p-amber` | `#f59e0b` | Advisory/warning status indicator |

---

## Layer 2 — Semantic Workstation Tokens (`frontend/src/styles/genjutsu-modules.css`)

| Semantic Token | Obsidian Default | Role |
| :--- | :--- | :--- |
| `--gj-bg` | `#0d0204` | Primary page canvas (`48px` subtle SVG/CSS grid backdrop) |
| `--gj-nav` / `--gj-nav-border` | `#120204` / `#3a060c` | Sidebar & radial dock surfaces |
| `--gj-surface` | `#180306` | Primary elevated module cards (`.gj-card`, `.gj-hud-panel`) |
| `--gj-surface-elevated` | `#1c0407` | Secondary interactive surfaces, toasts (`AlertToastOverlay`), controls |
| `--gj-surface-muted` | `#140305` | Inset data wells, inputs (`.gj-input`), table strips |
| `--gj-border` / `--gj-border-strong` | `#3a060c` / `#4a070d` | Component boundaries with clear visual separation |
| `--gj-text` / `--gj-text-secondary` / `--gj-text-muted` | `#ffffff` / `#aeb8c3` / `#94a3b8` | High-contrast typographic hierarchy |
| `--gj-selection-bg` / `--gj-selection-text` | `#c52b3a` / `#ffffff` | Branded text selection highlight |
| `--gj-focus-ring` | `#ff4d5e` | 2px `:focus-visible` ring with 2px offset |

---

## Layer 3 — Semantic Restraint & Component Rules

- **Primary Action (`.gj-btn-primary`):** High-contrast white pill CTA matching `LandingPage.tsx` (`Enter Defense Console`), keeping red/crimson accents meaningful rather than flooding every button.
- **Destructive / Stop Action (`.gj-btn-destructive`):** Reserved strictly for emergency capture stop, permanent Vault purge, or revocation.
- **Secondary Action (`.gj-btn-secondary`):** Calm `#1c0407` control with `#3a060c` hairline border — zero unnecessary glow.
- **Typography:** `Sora` for headings/UI, `JetBrains Mono` / `IBM Plex Mono` (`tabular-nums`) for SIDs, hashes, scores, and telemetry tables.
