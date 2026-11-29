# GENJUTSU Cadence 2.0 — Architecture Audit

## 1. Existing Cadence Implementation (Verified)
- **Feature Extraction (`backend/cadence/features.py`)**:
  - Sanitizes key and mouse events (`sanitize_key_events`, `sanitize_mouse_events`), rejecting forbidden plaintext fields (`_FORBIDDEN_TEXT_FIELDS`) with `CadenceTelemetryError`.
  - Extracts 21 features: dwell median/IQR, flight median/IQR, rollover ratio, pause burst ratio, CPM estimate, Left/Right Shift/Ctrl/Alt ratios, Numpad vs top-row digit ratio, Numpad vs main Enter ratio, Backspace vs Delete ratio, error correction rate, shortcut ratio, and mouse speed/acceleration/curvature/click dwell/drag ratio.
- **Verification Engine (`backend/cadence/model.py`)**:
  - `CadenceEngine` enforces `MIN_ENROLLMENT_SAMPLES = 3`, `MIN_ENROLLMENT_KEY_EVENTS = 30`, `MIN_PROBE_EVENTS = 12`.
  - Computes robust median + MAD (`1.4826 * MAD` floored by `floor_scale`) and weighted z-score distance -> `consistency_score` in `[0, 1]`.
- **Storage & Cryptography (`backend/vault/crypto.py`, `backend/vault/store.py`)**:
  - `VaultStore` stores `cadence_enrollment` encrypted with `VaultCrypto` (Windows DPAPI-protected master key + authenticated symmetric token `GV1:`).
- **API & Frontend (`backend/api/cadence_routes.py`, `frontend/src/pages/CadencePage.tsx`)**:
  - Endpoints: `GET /api/cadence/profile`, `POST /api/cadence/enroll`, `POST /api/cadence/verify`, `DELETE /api/cadence/profile`.
  - Frontend: Consent-gated masked timing pad (`"•".repeat(padTextCount)`), live kinematics/correction metrics, and session comparison table.

## 2. Gaps Addressed in Cadence 2.0
1. **Research-Grounded Feature Weights & Adaptive Calibration**: Missing explicit engineering-prior group allocations (48% Temporal, 14% Correction, 9% Modifiers, 8% Alternative Keys, 13% Mouse/Touchpad, 8% Optional Linguistic Stylometry, 0% Force), WASD vs Arrow support, digraph/trigraph latency tracking, and dynamic weight renormalization when hardware/consent disables features.
2. **Provisional vs Validated Lifecycle & Cross-Session Calibration**: Existing enrollment immediately treated a single 3-round session as a complete profile without marking it `PROVISIONAL` or tracking cross-session drift/consistency.
3. **Optional Enhanced Identity (Linguistic Stylometry)**: No opt-in English/Hinglish/expressive typing stylometry layer with separate consent and separate deletion.
4. **Randomized Challenge Engine**: No unpredictable challenge paragraph generator, expiry/replay defense, paste/automation anti-spoofing, or open-response style prompt.
5. **Cadence Lock & Resource Protection**: No backend-enforced application lock/session gate, recovery mechanism, AES-GCM encrypted folder vault, or honest Windows application launcher/control modes.
