# TRUSTWIRE DESIGN SYSTEM (DESIGN.md)
**Version:** 3.0.0  
**Classification:** Enterprise Dark-Mode Cybersecurity Interface & 3D Interactive Defense System  
**Product:** Trustwire On-Device AI Deception Defense & Deepfake Shield  

---

## 1. DESIGN PHILOSOPHY & CORE PRINCIPLES

Trustwire is an on-device, mission-critical cybersecurity system designed to defend enterprise financial transactions, executive communications, and corporate operations against synthetic media (deepfakes) and multi-vector social engineering scams.

### 1.1 Invariant Principles
1. **Honest Telemetry & Zero Fabrication**:
   - Every metric, reticle, and status indicator must reflect verified backend state.
   - Never simulate live telemetry or synthesize confidence scores when the system is idle or disconnected.
   - Raw detector scores are deterministic threshold evaluations, not calibrated probabilities.
   - Multi-detector disagreement is presented explicitly as "Disagreement", never as an averaged probability.
2. **Restraint Over Decoration**:
   - No excessive neon glows, blinding scanlines, or pseudo-futuristic glass washouts that impede analyst legibility.
   - High visual energy (amber/rose) is strictly reserved for actionable threats and anomalies.
3. **High-Density Operational Ergonomics**:
   - Information hierarchy is optimized for rapid forensic triage.
   - 1px structural borders, tabular numerals (`font-mono tabular-nums`), consistent badge nomenclature, and clear visual contrast.
4. **Zero-Trust Privacy & Local Sovereignty**:
   - The interface communicates unambiguous consent boundaries, local-only processing guarantees, and ephemeral retention limits (15-minute diagnostic lifespan).
   - Zero telemetry egresses the machine (`127.0.0.1:8765`).
5. **Accessibility & Keyboard Parity (WCAG 2.1 AA)**:
   - Full keyboard navigation across all modals, tabs, and interactive triggers.
   - Explicit focus rings (`#00D8F6`), semantic ARIA attributes (`role="tablist"`, `role="tabpanel"`, `role="dialog"`, `role="tooltip"`, `role="alert"`), and strict adherence to `prefers-reduced-motion`.

---

## 2. TOKEN ARCHITECTURE & COLOR SYSTEM

Trustwire uses a 3-layer token architecture:
**Primitive Tokens** (raw color and spacing values) → **Semantic Tokens** (purpose-based aliases) → **Component Tokens** (component-scoped bindings).

### 2.1 Surface & Background Tokens
| Token | Hex Value | Role |
| :--- | :--- | :--- |
| `surface-canvas` | `#070A0F` | Global desktop canvas background |
| `surface-subtle` | `#0B0F17` | Navigation bar, secondary panels, well wells |
| `surface-card` | `#101722` | Component card surface |
| `surface-overlay` | `#162032` | Dropdowns, popovers, modals |
| `surface-contrast` | `#1A2438` | Interactive input containers |

### 2.2 Structural & Border Tokens
| Token | Value | Role |
| :--- | :--- | :--- |
| `border-subtle` | `rgba(255, 255, 255, 0.06)` | Secondary dividers |
| `border-default` | `rgba(255, 255, 255, 0.08)` | Standard card and container borders |
| `border-strong` | `rgba(255, 255, 255, 0.15)` | Interactive element borders and focus rings |
| `border-focus` | `#00D8F6` | Keyboard focus indicator (2px solid, 2px offset) |
| `border-danger` | `rgba(239, 68, 68, 0.35)` | Critical threat highlight |
| `border-warning` | `rgba(245, 158, 11, 0.30)` | Cautionary / elevated risk highlight |
| `border-safe` | `rgba(16, 185, 129, 0.30)` | Verified authentic highlight |

### 2.3 Semantic State Tokens
| Semantic Role | Foreground | Background Tint | Border Tint | Operational Meaning |
| :--- | :--- | :--- | :--- | :--- |
| **Safe / Authentic** | `#10B981` | `rgba(16, 185, 129, 0.10)` | `rgba(16, 185, 129, 0.28)` | Verified biological human traits, normal baseline |
| **Caution / Warning** | `#F59E0B` | `rgba(245, 158, 11, 0.10)` | `rgba(245, 158, 11, 0.28)` | Single-vector coercion, suspicious syntax, detector disagreement |
| **Danger / High Risk**| `#EF4444` | `rgba(239, 68, 68, 0.10)` | `rgba(239, 68, 68, 0.32)` | Multi-vector extortion, GAN facial warping, synthetic vocoder |
| **Info / Protocol** | `#00D8F6` | `rgba(0, 216, 246, 0.08)` | `rgba(0, 216, 246, 0.28)` | Active sampling, system telemetry, local runtime status |
| **Neutral / Standby** | `#94A3B8` | `rgba(255, 255, 255, 0.04)`| `rgba(255, 255, 255, 0.08)`| Idle sentinel, unengaged monitor |

---

## 3. TYPOGRAPHY HIERARCHY

Trustwire couples a modern geometric sans-serif for interface clarity with a monospace typeface for forensic data, model latency, and system telemetry.

### 3.1 Font Families
- **Display & UI Sans:** `Sora`, `Inter`, `Segoe UI`, `-apple-system`, `sans-serif`
- **Forensic & Data Mono:** `JetBrains Mono`, `IBM Plex Mono`, `Consolas`, `monospace`

### 3.2 Scale & Weight
| Role | Size | Weight | Tracking | Case | Font Family |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Page Title (H1) | 24px (1.5rem) | 700 Bold | -0.025em | Title Case | Sans |
| Section Title (H2) | 18px (1.125rem) | 600 Semibold | -0.015em | Title Case | Sans |
| Component Header (H3)| 14px (0.875rem) | 600 Semibold | 0.00em | Title Case | Sans |
| Primary Body | 13px (0.8125rem)| 400 Regular | 0.00em | Sentence Case | Sans |
| Data / Code / Labels | 11px (0.6875rem)| 500 Medium | +0.05em | Uppercase | Mono |
| Metric Value (Large)| 24px–28px | 700 Bold | -0.02em | Tabular Nums | Mono |
| Timestamp / Meta | 10px (0.625rem) | 400 Regular | +0.02em | Normal | Mono |

---

## 4. REUSABLE COMPONENT SPECIFICATIONS

### 4.1 Button (`Button.tsx`)
- **Primary**: Cyan accent (`bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold px-4 py-2 rounded-xl`).
- **Danger**: Rose tint (`bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/35 px-4 py-2 rounded-xl`).
- **Secondary**: Charcoal slate (`bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700/50 px-4 py-2 rounded-xl`).
- **Outline**: Transparent glass (`bg-transparent hover:bg-white/5 text-slate-300 border border-white/15 px-3 py-1.5 rounded-xl`).
- **Ghost**: Minimal (`text-slate-400 hover:text-white p-1.5 rounded-lg`).
- **Keyboard Focus**: `focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950`.

### 4.2 Badge (`Badge.tsx`)
- Compact pill (`rounded-md`, uppercase monospace, tracking-wider).
- Variants: `safe`, `warning`, `danger`, `info`, `neutral`.
- Optional 6px solid dot; subtle pulsing only when actively sampling or flagging critical risk.

### 4.3 Card (`Card.tsx`)
- Flat 1px borders (`border-white/10`) on charcoal background (`#101722`).
- Subtle inner highlight (`inset 0 1px 0 0 rgba(255, 255, 255, 0.04)`).
- Risk borders: `border-rose-500/40 ring-1 ring-rose-500/15` (controlled, crisp, no fuzzy blur halos).

### 4.4 Dialog / Modal (`Dialog.tsx`)
- Backdrop: `bg-black/80 backdrop-blur-sm`.
- Container: `#0F172A` with `border-white/15`, `rounded-2xl`, max height `90vh` with inner scroll.
- Escape key listener and click-outside dismissal.
- Full ARIA markup (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`).

### 4.5 Tabs (`Tabs.tsx`)
- Tab container (`TabsList`) with `role="tablist"` and keyboard navigation.
- Individual tab triggers (`TabsTrigger`) with `role="tab"`, `aria-selected`, and clean active indicator.
- Content panel (`TabsContent`) with `role="tabpanel"`.

### 4.6 Tooltip (`Tooltip.tsx`)
- Accessible hover and keyboard-focus tooltip with `role="tooltip"` and `aria-describedby`.
- 100ms micro-transition with subtle scale.

### 4.7 Select / Dropdown (`Select.tsx`)
- Custom styled select with chevron, accessible label, error message, and keyboard focus ring.

### 4.8 AlertBanner (`AlertBanner.tsx`)
- Standardized inline banner for system state (Offline, Threat Warning, Success Confirmation).

### 4.9 EmptyState (`EmptyState.tsx`)
- Clean, reassuring empty state with icon, title, description, and optional action.

---

## 5. INTERACTION & ANIMATION GUIDELINES

### 5.1 Principles
- Motion must be purposeful and communicate state transitions.
- **Card Hover**: Subtle lift (`translateY(-2px)` over 150ms).
- **Oscilloscope Waveform**: Animates exclusively when `isMonitoring === true` AND audio RMS exceeds the 0.008 silence gate. When idle, renders a calm static standby raster.
- **Optical Reticle**: Animate scanning line only during active inspection.
- **Reduced Motion**: Under `prefers-reduced-motion: reduce`, all animations collapse to 0.01ms state swaps, canvas waveforms render static snapshots, and looping keyframes are halted.

---

## 6. SYSTEM ARCHITECTURE & DATA FLOW

```mermaid
flowchart LR
    subgraph Host["Windows Host Environment"]
        Display["Screen / Window Buffer (MSS / GDI)"]
        Audio["Speaker Loopback (WASAPI)"]
    end

    subgraph Core["Trustwire On-Device Core (FastAPI :8765)"]
        CapCtrl["Capture Controller"]
        
        subgraph Neural["On-Device Inference Sandbox"]
            ViT["ViT-B/16 (Face Seam Warping)"]
            Wav2Vec["Wav2Vec2 (Neural Vocoder)"]
            Whisper["Faster-Whisper (On-Device ASR)"]
            NLP["Compounding Risk Matrix"]
        end

        Fusion["Authenticity Fusion Engine"]
        Gate["Alert Gate & Cooldown"]
        Store[("Local SQLite Event Store")]
        Retention["15-Minute Retention Janitor"]
    end

    subgraph UI["Desktop Frontend (React 18 / Vite)"]
        WS["WebSocket /ws"]
        REST["REST API /api/*"]
        HUD["Sentinel HUD & Telemetry"]
    end

    Display --> CapCtrl
    Audio --> CapCtrl
    CapCtrl --> ViT & Wav2Vec & Whisper
    Whisper --> NLP
    ViT & Wav2Vec --> Fusion
    Fusion & NLP --> Gate
    Gate --> Store
    Gate --> WS
    WS & REST --> HUD
    Retention -.-> CapCtrl
```

---

## 7. SCREEN SPECIFICATIONS SUMMARY

| Route | Title | Key Components & Purpose |
| :--- | :--- | :--- |
| `/` | 3D Biometric Sentinel Landing Experience | Interactive WebGL 3D holographic neural shield, biometric landmark mesh, acoustic vocoder rings, mode switcher, live sovereignty proof, instant application entry transition. |
| `/dashboard` | Security Command Dashboard | High-level protection posture, active sentinel status, supported application indicators, recent threat log, primary security actions. |
| `/monitor` | Live Sentinel HUD | Dual optical ViT & acoustic vocoder reticles, live window/display source selector, real-time speech transcription stream with risk highlighting. |
| `/analyze` | Forensic Media Lab | Offline drag & drop media file inspector (ViT face crops, Wav2Vec2 chunks, multi-model fusion agreement/disagreement). |
| `/fraud-intel`| Financial Fraud Matrix | Compounding social engineering rules simulator, 6-category taxonomy, keyword weights, educational negation handling. |
| `/history` | Incident Audit Log | Chronological security history, severity and modality filters, detailed event inspection, retention & purge actions. |
| `/settings` | Settings & Privacy Vault | Ephemeral data retention window (900s sweep), local directory info, mute/audio toggles, low-resource mode, neural model runtime registry. |

---

## 8. WINDOWS DESKTOP ERGONOMICS & SCALING

1. **Display Scaling**: Tested and optimized for 100%, 125%, 150%, and 175% Windows DPI scaling.
2. **Minimum Window Resolution**: `1024x768px`. Optimal desktop experience: `1440x900px` to `4K`.
3. **Contrast Compliance**: Primary text achieves 15.2:1 contrast against `#070A0F`. Muted text achieves minimum 4.8:1 contrast.

---

## 9. 3D BIOMETRIC NEURAL SHIELD SPECIFICATION (WEBGL / GLSL)

The flagship 3D centerpiece (`BiometricShieldCanvas.tsx`) renders an interactive holographic representation of Trustwire's dual-modality deepfake detection engine without external runtime dependencies.

### 9.1 Mathematical Formulation
1. **Biometric Face Mesh**:
   - 28 anatomical 3D facial landmarks (crown, glabella, orbital sockets, nose bridge, philtrum, cheekbones, jaw angles, chin contour).
   - Normalized coordinate space `[-1.0, 1.0]` with procedural vertex breathing:
     $$\Delta z = \sin(y \cdot 3.0 + t \cdot 2.0) \cdot 0.04$$
2. **Acoustic Vocoder Harmonic Rings**:
   - Concentric orbital rings at radii $R \in \{1.6, 1.9, 2.2\}$ tilted along azimuthal offsets.
   - Harmonic wave displacement:
     $$\Delta y = \sin(\theta \cdot 4.0 + \text{ringIdx}) \cdot 0.08$$
3. **Outer Cryptographic Shield**:
   - Polyhedral 8-slice icosahedral cage with breathing factor $\sin(t \cdot 1.5) \cdot 0.03$.
4. **Interactive Camera Matrix**:
   - Dynamic Model-View-Projection (MVP) matrix with $48^\circ$ field-of-view.
   - Pointer-reactive pitch and yaw with exponential inertial damping:
     $$\vec{p}_{t+1} = \vec{p}_t + (\vec{p}_{\text{target}} - \vec{p}_t) \cdot 0.06$$

### 9.2 GPU Memory & Lifecycle Invariants
- `requestAnimationFrame` loop automatically terminated on unmount or navigation.
- Buffers (`posBuffer`, `colorBuffer`, `typeBuffer`, `indexBuffer`), shaders, and GL program explicitly purged on component unmount.
- Zero WebGL context or memory leak across route changes.

---

## 10. CINEMATIC STARTUP CALIBRATION SYSTEM

Implemented in `CinematicLoader.tsx`:
1. **Local Core Probe**: Checks `127.0.0.1:8765` loopback connectivity via `fetchHealth()`.
2. **Shader Pipeline Compilation**: Verifies hardware acceleration and compiles GLSL programs.
3. **Neural Weights Audit**: Audits loaded ViT-B/16 and Wav2Vec2 weights via `fetchStatus()`.
4. **Audio Harvester Handshake**: Validates Windows WASAPI speaker loopback availability.
5. **Storage Verification**: Confirms SQLite 15-minute ephemeral retention janitor.
6. **Non-Blocking Architecture**: Users can bypass calibration instantly via keyboard or mouse.

---

## 11. CODE SPLITTING & LAZY LOADING BUDGETS

- Route-level lazy loading (`React.lazy` + `Suspense`) splits the bundle into discrete chunks:
  - Landing Page: ~28 kB (~8.7 kB gzip)
  - Dashboard Page: ~14 kB (~4.8 kB gzip)
  - Live Monitor HUD: ~19 kB (~6.1 kB gzip)
  - Forensic Media Lab: ~14 kB (~4.1 kB gzip)
  - Fraud Matrix: ~15 kB (~5.2 kB gzip)
  - Settings & Privacy: ~14 kB (~4.5 kB gzip)
- Total initial shell load is minimized, ensuring rapid load time on constrained hardware.
