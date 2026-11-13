# GENJUTSU DESIGN SYSTEM (DESIGN.md)
**Version:** 3.1.0  
**Classification:** Bright Futuristic Minimalist Interface & Cinematic 3D Morphing Engine  
**Product:** GENJUTSU — Beyond The Human Interface (Autonomous On-Device AI Deception Defense & Deepfake Shield)  

---

## 1. DESIGN PHILOSOPHY & CORE PRINCIPLES

**Core Philosophy:** MAXIMALIST CINEMATIC EXPERIENCE. MINIMALIST USER INTERFACE.

Genjutsu operates on the threshold between artificial intelligence and human reality. Powered by on-device Vision Transformers (ViT-B/16) and acoustic neural vocoder estimators (Wav2Vec2), it detects synthetic deepfakes and multi-vector manipulation in real time, defending authentic enterprise communication across video conferencing and messaging platforms.

### 1.1 Invariant Principles
1. **Restraint Over Clutter**:
   - Extreme negative space, warm white grounds, pure white surface cards, and crisp graphite typography.
   - Zero generic marketing fluff, meaningless particle clouds, oversized decorative cards, or dark cyberpunk clichés.
2. **Honest Telemetry & Zero Fabrication**:
   - Every metric, oscilloscope waveform, and status indicator reflects verified on-device backend state (`127.0.0.1:8765`).
   - Detector scores are deterministic threshold evaluations, never simulated probabilities.
3. **Biological & Mechanical Duality**:
   - The visual identity embodies the metamorphosis between artificial synthetic robotics and authentic human biology.
4. **Air-Gapped Local Sovereignty**:
   - Zero telemetry egresses the user's workstation. Diagnostic artifacts expire from memory and local SQLite storage within a strict 15-minute diagnostic TTL.
5. **Accessibility & Keyboard Parity (WCAG 2.1 AA)**:
   - Full keyboard navigation across all modals, tabs, and circular radial controls.
   - High-contrast crimson focus indicators (`outline: 2px solid #C52B3A`).
   - Strict adherence to `prefers-reduced-motion` with static snapshot fallbacks.

---

## 2. COLOR PALETTE & TOKEN ARCHITECTURE

Genjutsu adopts a clean, bright, futuristic visual language built on warm white surfaces, graphite typography, silver metallic accents, and focused crimson highlights.

### 2.1 Color Tokens
| Token | Hex Value | Role |
| :--- | :--- | :--- |
| `primary-background` | `#F8F9FA` | Warm white global application ground |
| `secondary-background`| `#FFFFFF` | Pure white card surfaces, floating capsules, modals |
| `primary-text` | `#17191D` | Deep graphite headlines, primary data values, key icons |
| `secondary-text` | `#667085` | Slate secondary copy, telemetry labels, metadata |
| `primary-accent` | `#C52B3A` | Crimson primary accent, active states, focus rings, threat anomalies |
| `metallic-accent` | `#AEB8C3` | Silver metallic chassis rings, calibration ticks, panel dividers |
| `border-subtle` | `#E4E7EC` | Standard 1px container and card boundaries |
| `surface-subtle` | `#F2F4F7` | Well backgrounds, secondary input containers, pill backgrounds |
| `semantic-safe` | `#10B981` | Authentic biological baseline indicator (`#0E7A53` text) |
| `semantic-warning`| `#F59E0B` | Suspicious syntax, single-vector coercion (`#B45309` text) |

---

## 3. TYPOGRAPHY SYSTEM

- **Display & Interface Sans:** `Sora`, `Inter`, `Segoe UI`, `-apple-system`, `sans-serif`
- **Forensic & Data Monospace:** `JetBrains Mono`, `IBM Plex Mono`, `Consolas`, `monospace`

| Role | Size | Weight | Tracking | Case | Family |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Hero Title | 44px–52px | 900 Black | -0.035em | Upper | Sans |
| Section Title (H1) | 24px (1.5rem) | 700 Bold | -0.025em | Title Case | Sans |
| Card Title (H2) | 14px (0.875rem) | 700 Bold | -0.01em | Title Case | Sans |
| Primary Body | 13px (0.8125rem) | 400 Regular | 0.00em | Sentence | Sans |
| Data / Code / Labels | 11px (0.6875rem) | 500 Medium | +0.05em | Uppercase | Mono |
| Metric Value | 24px–28px | 700 Bold | -0.02em | Tabular | Mono |
| Metadata / TTL | 10px (0.625rem) | 500 Medium | +0.02em | Normal | Mono |

---

## 4. CUSTOM ROBOTIC MANGEKYŌ EYE LOGO

Implemented in `GenjutsuEyeLogo.tsx`:
- **Outer Mechanical Chassis**: Diameter 188px, brushed silver gradient (`#AEB8C3` to `#667085`), calibrated with 12 radial aperture ticks.
- **Radial Crimson Iris**: Original tri-blade aerodynamic Mangekyō geometry rotated at 0°, 120°, and 240°. Each blade is a curved logarithmic spiral filled with crimson radial gradient (`#E63946` to `#7F131E`) and detailed with precision micro-apertures.
- **Central Core & Pupil**: 48px graphite aperture housing a glowing crimson laser diode node with specular reflection and optical reticle crosshairs.
- **Scalability**: Renders crisply as a 20px favicon/nav symbol, 36px header monogram, or 120px full-viewport transition centerpiece.

---

## 5. CINEMATIC 3D ROBOT-TO-HUMAN MORPHING ENGINE

Implemented in `RobotHumanMorphCanvas.tsx`:
- **Technology**: Native WebGL 2.0 / WebGL 1.0 fallback with custom GLSL vertex and fragment shaders.

### 5.1 Geometry & Morph Target Mathematics
- Anatomically proportioned 3D humanoid head topology containing dual coordinate sets:
  - $\vec{P}_{\text{robot}}$: Segmented, angular, faceted titanium panels with mechanical creases and stepped jaw actuators.
  - $\vec{P}_{\text{human}}$: Biological curves with natural cheekbones, nose bridge elevation, eye socket indentations, and smoothed dermis.
- **Organic Wavefront Vertex Shader**:
  $$\text{heightFactor} = (y_{\text{robot}} + 1.2) \cdot 0.42$$
  $$\text{localMorph} = \text{clamp}\left(\frac{\mu \cdot 1.5 - \text{heightFactor}}{0.4}, 0.0, 1.0\right)$$
  $$\vec{P} = \text{mix}(\vec{P}_{\text{robot}}, \vec{P}_{\text{human}}, \text{localMorph}) + \vec{N} \cdot \left(\sin(\text{localMorph} \cdot \pi) \cdot 0.035\right)$$
- **Material Transition Fragment Shader**:
  - Blends from brushed titanium specular reflections (`#AEB8C3`, shininess 32) into warm biological dermis (`#F2CEB2`) with red subsurface scattering approximation.
  - A glowing crimson ionization wave sweeps across the surface along the transition border.
- **Interactivity**: Pointer parallax camera tilt, interactive range slider (`ROBOT 0%` <-> `HUMAN 100%`), and auto-evolve breathing cycle.
- **GPU Cleanup**: Destroys buffers, shaders, programs, and cancels `requestAnimationFrame` on unmount.

---

## 6. CIRCULAR EXPANDABLE NAVIGATION

Implemented in `CircularNav.tsx`:
- **Default State**: Compact 48px circle fixed at the top-left viewport edge. Pure white surface, graphite border, subtle shadow, containing the animated Genjutsu Eye logo.
- **Expansion**: Expands into a floating radial navigation capsule with smooth spring physics (`stiffness: 350, damping: 28`).
- **Interactive Options**:
  - `3D Transformation` (`/`)
  - `Security Command` (`/dashboard`)
  - `Live Sentinel HUD` (`/monitor`)
  - `Forensic Media Lab` (`/analyze`)
  - `Scam Coercion Matrix` (`/fraud-intel`)
  - `Incident History` (`/history`)
  - `Settings & Privacy` (`/settings`)
- **Hover Enlargement**: Smoothly enlarges hovered option with micro-displacement (`scale: 1.02, x: 4`).
- **Accessibility**: Escape-to-close, click-outside dismissal, visible focus indicators.

---

## 7. CUSTOM MANGEKYŌ EYE LOADING ANIMATION

Implemented in `GenjutsuEyeLoader.tsx`:
- **5-Stage Transition Lifecycle**:
  1. *Stage 1 (Initial Appearance)*: Central robotic eye appears with mechanical iris visible.
  2. *Stage 2 (Full-Screen Expansion)*: Eye scales up dramatically (5.8x) to dominate the viewport.
  3. *Stage 3 (Rapid Contraction)*: Contracts rapidly through center point (0.75x).
  4. *Stage 4 (Rotating Return)*: Iris rotates smoothly (360°) returning to resting size (1.0x).
  5. *Stage 5 (Reveal)*: Smoothly fades away to reveal the destination screen.
- Used for initial application launch and fast (600ms) page-to-page route transitions. Includes an immediate bypass button.

---

## 8. CONNECTED APPLICATION PAGES & ROUTING

| Route | Title | Key Components & Purpose |
| :--- | :--- | :--- |
| `/` | 3D Robot-to-Human Portal | Full-viewport 3D morphing centerpiece, minimal tagline, primary CTA, circular navigation. |
| `/dashboard` | Security Command Dashboard | High-level protection posture, active sentinel status, 4-metric telemetry grid, threat breakdown, target apps, consent modal. |
| `/monitor` | Live Sentinel HUD | Optical ViT-B/16 reticle with patch grid, Wav2Vec2 acoustic oscilloscope, rolling speech transcript stream with NLP risk highlighting. |
| `/analyze` | Forensic Media Lab | Offline drag & drop media file inspector (ViT face crops, Wav2Vec2 chunks, multi-model fusion agreement/disagreement). |
| `/fraud-intel`| Financial Fraud Matrix | Compounding social engineering rules simulator, 6-category taxonomy, keyword weights, educational negation handling. |
| `/history` | Incident Audit Log | Chronological security history, severity and modality filters, detailed event inspection, retention & purge actions. |
| `/settings` | Settings & Privacy Vault | Ephemeral data retention window (900s sweep), local directory info, mute/audio toggles, low-resource mode, neural model runtime registry. |

---

## 9. PERFORMANCE & RESOURCE ALLOCATION

1. **Route-Level Code Splitting**: All pages lazy-loaded via `React.lazy` and `Suspense`. Initial bundle load is lightweight (~123 kB gzipped).
2. **GPU Memory Lifecycle**: All WebGL buffers, shaders, and animation frames are terminated upon unmounting.
3. **Reduced Motion**: Under `prefers-reduced-motion: reduce`, animations collapse to static states, WebGL halts automatic camera rotation, and loaders bypass immediately.
