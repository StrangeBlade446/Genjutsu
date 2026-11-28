# Genjutsu Source-Aware Monitoring Policy

## Default Posture

All live capture and remote telemetry monitoring is **OFF by default** upon installation and startup (`monitoring_enabled: false`, `echo_mic_enabled: false`). Unenrolled windows and monitors evaluate to `IGNORED`.

## Three Explicit Monitoring Scopes (`backend/core/permissions.py`)

| Scope | Video & Audio Authenticity | Scam / Coercion Alerts (Sense / Shield) | Microphone Capture |
| :--- | :--- | :--- | :--- |
| **`PROTECTED COMMUNICATION`** | Active for selected source | Active (`alerts_enabled: true`) | Allowed only with dual opt-in (global + source) |
| **`ANALYSIS ONLY`** | Active for selected source | **Suppressed** (informational media notices only) | Blocked unless overridden inside policy |
| **`IGNORED`** | Blocked immediately | Blocked immediately | Blocked immediately |

## Built-In Exclusions & Honest OS Limits

- **Sensitive App Guardrail:** Credential managers (`keepass.exe`, `keepassxc.exe`, `1password.exe`, `bitwarden.exe`) are forced to `IGNORED` regardless of API request parameters.
- **Browser Tab Limitation Notice:** Windows GDI/`PrintWindow` captures only the visible foreground browser window surface and shares host loopback audio across tabs. Genjutsu surfaces this limitation directly in `/api/scope/state`, `/api/monitor/start`, Vision, and Monitoring Scope views instead of misrepresenting per-tab isolation.
- **Instant Revocation:** `POST /api/core/emergency-stop` stops live capture, resets `monitoring_enabled=false` and `echo_mic_enabled=false`, and clears temp buffers. `POST /api/core/revoke` also removes all allowlisted source policies.
