# TRUSTWIRE DESIGN SYSTEM (DESIGN.md)
**Version:** 1.0.0  
**Classification:** Enterprise Dark-Mode Cybersecurity Interface  
**Product:** Trustwire On-Device AI Deception Defense & Deepfake Shield  

---

## 1. DESIGN PHILOSOPHY & OBJECTIVES

Trustwire is an on-device, mission-critical cybersecurity system designed to defend enterprise financial transactions and executive communications against synthetic media (deepfakes) and multi-vector social engineering scams.

### Core Principles
1. **Honest Telemetry:** Every metric, status badge, and waveform must reflect true backend state. Never simulate live telemetry or synthesize confidence scores when the system is idle or disconnected.
2. **Restraint Over Decoration:** Eliminate generic "AI-tech" tropes—no oversized neon blooms, pseudo-futuristic scanlines obscuring text, or meaningless animations. Visual energy is reserved exclusively for high-risk alerts.
3. **High-Density Ergonomics:** Enterprise security analysts require rapid scanning. Information is structured hierarchically with crisp borders, tabular typography for numbers, and consistent status nomenclature.
4. **Zero-Trust Privacy:** The interface communicates clear consent boundaries, local-only processing guarantees, and ephemeral retention limits (15-minute diagnostic lifespan).
5. **Accessibility & Keyboard Parity:** All critical monitoring controls, modals, and filters are fully keyboard accessible with visible focus rings (`#00D8F6`), semantic ARIA attributes, and strict adherence to `prefers-reduced-motion`.

---

## 2. COLOR PALETTE & TOKENS

The color palette is built on deep graphite and obsidian backgrounds with high-contrast foreground text, subtle slate structural borders, and purposeful semantic accents.

### Surface & Background Tokens
| Token | Hex Value | Semantic Role |
| :--- | :--- | :--- |
| `surface-canvas` | `#070A0F` | Global application canvas background |
| `surface-subtle` | `#0B0F17` | Secondary surface background (panels, sidebars) |
| `surface-card` | `#101722` | Component card surface |
| `surface-overlay` | `#162032` | Dropdowns, popovers, modals, hover states |
| `surface-contrast` | `#1E293B` | Interactive input containers, sunken wells |

### Border Tokens
| Token | Hex Value | Usage |
| :--- | :--- | :--- |
| `border-subtle` | `rgba(255, 255, 255, 0.07)` | Standard dividing lines, card outlines |
| `border-default` | `rgba(255, 255, 255, 0.12)` | Component borders, interactive element edges |
| `border-focus` | `#00D8F6` | Keyboard focus rings and active selections |
| `border-danger` | `rgba(239, 68, 68, 0.50)` | Critical threat highlight borders |
| `border-warning` | `rgba(245, 158, 11, 0.40)` | Cautionary/elevated risk borders |
| `border-safe` | `rgba(16, 185, 129, 0.40)` | Verified authentic borders |

### Text & Typography Colors
| Token | Hex Value | Usage |
| :--- | :--- | :--- |
| `text-primary` | `#F8FAFC` | Headings, critical data values, active labels (High contrast) |
| `text-secondary` | `#94A3B8` | Body text, descriptive explanations, metric labels |
| `text-muted` | `#64748B` | Timestamps, auxiliary tags, hints, inactive states |
| `text-accent` | `#00D8F6` | Cyan accent text, verified protocols |

### Semantic State Colors
| State | Foreground | Background Tint | Border Tint | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Safe / Authentic** | `#10B981` | `rgba(16, 185, 129, 0.10)` | `rgba(16, 185, 129, 0.30)` | Human biometric verified, normal patterns |
| **Caution / Elevated** | `#F59E0B` | `rgba(245, 158, 11, 0.10)` | `rgba(245, 158, 11, 0.30)` | Suspicious syntax, single-vector coercion |
| **Danger / High Risk**| `#EF4444` | `rgba(239, 68, 68, 0.12)` | `rgba(239, 68, 68, 0.40)` | Multi-vector extortion, GAN artifacts, synthetic voice |
| **Info / Protocol** | `#00D8F6` | `rgba(0, 216, 246, 0.10)` | `rgba(0, 216, 246, 0.30)` | System telemetry, local model runtimes |
| **Neutral / Standby** | `#94A3B8` | `rgba(255, 255, 255, 0.04)`| `rgba(255, 255, 255, 0.10)`| Idle sentinel, unengaged monitor |

---

## 3. TYPOGRAPHY HIERARCHY

Trustwire couples a modern geometric sans-serif for interface clarity with a monospace typeface for forensic data, model latency, and system telemetry.

### Font Families
- **Display & UI Sans:** `Sora`, `Inter`, `-apple-system`, `Segoe UI`, `sans-serif`
- **Forensic & Data Mono:** `JetBrains Mono`, `IBM Plex Mono`, `Consolas`, `monospace`

### Scale & Weight
| Role | Size | Weight | Tracking | Case | Font Family |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Page Title (H1) | 24px (1.5rem) | 700 Bold | -0.025em | Title Case | Sans |
| Section Title (H2) | 18px (1.125rem) | 600 Semibold | -0.015em | Title Case | Sans |
| Component Header (H3)| 14px (0.875rem) | 600 Semibold | 0.00em | Title Case | Sans |
| Primary Body | 13px (0.8125rem)| 400 Regular | 0.00em | Sentence Case | Sans |
| Data / Code / Labels | 11px (0.6875rem)| 500 Medium | +0.05em | Uppercase | Mono |
| Metric Value (Large)| 28px (1.75rem) | 700 Bold | -0.02em | Normal | Mono |
| Timestamp / Meta | 10px (0.625rem) | 400 Regular | +0.02em | Normal | Mono |

---

## 4. SPACING, GRID & ELEVATION

### Layout Grid
- Max width: `1280px` (`max-w-7xl`), centered.
- Responsive container margins: `16px` on compact screens (`<768px`), `24px` on desktop (`>=1024px`).
- Card gap standard: `16px` (`gap-4`) for metric rows; `24px` (`gap-6`) between major view sections.

### Elevation & Borders
- Cards employ flat 1px borders (`border-white/10`) on deep charcoal backgrounds rather than heavy drop shadows.
- Subtle inner highlight: `inset 0 1px 0 0 rgba(255, 255, 255, 0.05)`.
- Active threat cards use a controlled colored ring (`ring-1 ring-rose-500/50`) without blur washouts.

---

## 5. COMPONENT SYSTEM SPECIFICATIONS

### 5.1 Buttons
- **Primary Action (Engage/Run):** Cyan accent (`bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold px-4 py-2 rounded-lg transition-colors`).
- **Danger Action (Disengage/Purge):** Rose tint (`bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-medium px-4 py-2 rounded-lg`).
- **Secondary / Outline:** Charcoal glass (`bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 px-3 py-1.5 rounded-lg`).
- **Ghost / Icon:** Minimal (`text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/5`).
- All buttons show clear focus rings (`focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950`).

### 5.2 Badges & Status Indicators
- **Shape:** Pill with 4px border radius (`rounded-md`).
- **Typography:** 10px monospace uppercase with letter-spacing (`tracking-wider`).
- **Dot Indicator:** 6px solid dot preceding the label. Solid when stable; pulsing ring only when actively inspecting.

### 5.3 Modals & Dialogs
- Backdropped with `bg-black/75 backdrop-blur-sm`.
- Contained within `surface-subtle` border `border-white/15` with keyboard escape (`Esc`) listener and initial focus trap.
- Consent dialogue for capture permissions clearly states: "Trustwire accesses display buffer and WASAPI speaker loopback locally. Zero data leaves your machine."

### 5.4 Form Controls & Source Selectors
- Native-styled custom controls with deep graphite background, clear chevron icons, and accessible option tags.
- Disables cleanly when monitoring is engaged to prevent mid-session handle dissociation.

---

## 6. INTERACTION & ANIMATION GUIDELINES

### Principles
- Animations must be functional, not ornamental.
- **Card Hover:** Subtle elevation step (`translateY(-2px)` over `150ms ease-out`).
- **Waveform & Reticle:** Animate only when `status.monitoring.active === true` AND incoming frames or audio chunks are detected. When idle, display a calm static standby raster.
- **Toast Alerts:** Enter from top-right with `opacity: 0, y: -10` to `opacity: 1, y: 0` in `200ms`. Auto-dismiss after 8 seconds with accessible close button.
- **Reduced Motion:** If `prefers-reduced-motion: reduce` is active, all transitions collapse to instant state swaps (`0.01ms`) and all rotational/pulsing keyframes are paused.

---

## 7. ACCESSIBILITY & COMPLIANCE (WCAG 2.1 AA)

1. **Color Contrast:** All body text meets minimum 4.5:1 contrast against `#070A0F` and `#101722`. High-contrast primary text (`#F8FAFC`) achieves 15.2:1 contrast.
2. **Interactive States:** No reliance on color alone for risk severity; every threat level is accompanied by an icon (`CheckCircle`, `AlertTriangle`, `ShieldAlert`) and explicit text (`AUTHENTIC`, `ELEVATED RISK`, `CRITICAL ANOMALY`).
3. **Screen Readers:** Landmark roles (`role="main"`, `role="navigation"`, `role="status"`), `aria-live="polite"` on real-time transcript additions and alert counters.
4. **Keyboard Navigation:** Tab-index order follows logical reading order. Dialogs return focus to trigger button upon close.

---

## 8. SYSTEM ARCHITECTURE & DATA FLOW

```mermaid
flowchart LR
    subgraph Host["Windows Host Environment"]
        Display["Display / Window (MSS / GDI)"]
        Audio["System Audio (WASAPI Loopback)"]
    end

    subgraph Core["Trustwire On-Device Core (FastAPI :8765)"]
        CapCtrl["Capture Controller"]
        
        subgraph Neural["Inference Runtime"]
            ViT["ViT-B/16 (Face Warping)"]
            Wav2Vec["Wav2Vec2 (Acoustic Vocoder)"]
            Whisper["Faster-Whisper (ASR)"]
            NLP["Compounding Risk Matrix"]
        end

        Fusion["Authenticity Fusion Engine"]
        Gate["Alert Gate & Cooldown"]
        Store[("Local SQLite Event Store")]
        Retention["15-Min Retention Janitor"]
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

## 9. SCREEN SPECIFICATION SUMMARY

| Screen Route | Title | Key Components & Purpose |
| :--- | :--- | :--- |
| `/` | Security Command Dashboard | High-level protection posture, active sentinel status, connection metrics, recent threat log, primary security actions. |
| `/monitor` | Live Monitoring (Sentinel) | Dual optical & acoustic reticles, live window/display source selector, real-time speech transcription stream with risk highlighting. |
| `/analyze` | Forensic Media Lab | Offline drag & drop media file inspector (ViT face crops, SynthID correlation, Wav2Vec2 chunks, explainable evidence timeline). |
| `/fraud-intel`| Financial Fraud Matrix | Compounding social engineering rules simulator, multi-vector taxonomy, keyword weights, educational negation handling. |
| `/history` | Incident Audit Log | Chronological security history, severity and modality filters, detailed event inspection, retention & purge actions. |
| `/settings` | Settings & Privacy Vault | Ephemeral data retention window (900s sweep), local directory info, mute/audio toggles, low-resource mode, neural model runtime graph. |
