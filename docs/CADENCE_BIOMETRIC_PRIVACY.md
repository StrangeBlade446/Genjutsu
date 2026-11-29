# Cadence Biometric Privacy

- **Zero Content in Timing Storage**: `sanitize_key_events` rejects any payload containing `char`, `text`, `password`, `otp`, `secret`, etc. (`CadenceTelemetryError`).
- **Visible Local Registration**: `CadencePage.tsx` displays typed text locally during multi-round registration so users can type naturally without errors, while transmitting only physical `key_class` and millisecond timing events.
- **Opt-In Linguistic Stylometry**: `Enhanced Identity` (`stylometry.py`) is disabled by default, restricted to explicit Cadence exercises, discards raw text immediately after computing numerical ratios, and supports independent deletion (`DELETE /api/cadence/stylometry`).
- **Encrypted Storage**: Behavioral profiles and session vectors are encrypted at rest via `VaultCrypto` (Windows DPAPI + `GV1:` authenticated encryption).
