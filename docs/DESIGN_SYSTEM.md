# Genjutsu Design System Specification

## Protected Heritage Portal (`/`)

- **Immutable Surfaces:** `LandingPage.tsx`, `heroMath.ts`, `GenjutsuEyeLogo.tsx`, `GenjutsuEyeLoader.tsx`, `StatsArc.tsx`, `ActionModal.tsx`, `RobotHumanMorphCanvas.tsx`, `BiometricShieldCanvas.tsx`, `globals.css`, `index.html`, and `/public/assets/**`.
- **Navigation Signature:** Preserved permanent obsidian left circular rail (`Sidebar.tsx`) and expandable radial orb (`CircularNav.tsx`) with Mangekyō eye transitions between routes.

## Internal Workspace Tokens (`frontend/src/styles/genjutsu-modules.css`)

| Token | Porcelain Light (Default) | Obsidian Dark (Optional Toggle) | Usage |
| :--- | :--- | :--- | :--- |
| `--gj-bg` | `#F8F9FA` | `#0C0204` | Page canvas |
| `--gj-surface` | `#FFFFFF` | `#180407` | Primary cards & panels |
| `--gj-surface-muted` | `#F4F6F9` | `#22060B` | Nested tables & readouts |
| `--gj-border` | `#E4E7EC` | `rgba(197,43,58,0.28)` | Crisp card hairlines |
| `--gj-text` | `#17191D` | `#F8FAFC` | Primary headings & figures |
| `--gj-crimson` | `#C52B3A` | `#FF4D5E` | Active states, alerts, CTAs |
| `--gj-emerald` | `#0F9D6E` | `#34D399` | Clear / DPAPI active state |

## Typography

- Primary UI: `Sora`, `Inter`, `Segoe UI`
- Telemetry / SIDs / Hashes: `JetBrains Mono`, `IBM Plex Mono`, `Consolas`
