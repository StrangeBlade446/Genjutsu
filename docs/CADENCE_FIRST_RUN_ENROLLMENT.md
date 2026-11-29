# Cadence 2.0 First-Run Enrollment

## Onboarding Flow
1. **Explicit Consent**: Behavioral timing capture requires explicit user consent (`consented: true`). Capture does not run covertly.
2. **Minimum Baseline**: Users complete 3 guided typing rounds totaling at least 30 key events (`frontend/src/pages/CadencePage.tsx` -> `POST /api/cadence/enroll`).
3. **Provisional Status**: Immediately upon completion, Cadence issues a `PROVISIONAL` profile encrypted with Windows DPAPI (`VaultCrypto`).
4. **Optional Enhanced Identity**: Linguistic stylometry (`Enhanced Identity — Word Choice & Hinglish Analysis`) remains disabled by default and requires a separate opt-in consent step.
5. **Optional Recovery Key**: Users can generate a one-time high-entropy recovery key (`POST /api/cadence/lock/recovery/setup`) before enabling Cadence Lock for the Genjutsu application.
