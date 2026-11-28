# Genjutsu Privacy & Security Architecture

## 1. Encryption at Rest (Windows DPAPI + Authenticated Ciphertext)

`backend/vault/crypto.py` (`VaultCrypto`) protects a 32-byte CSPRNG master key in `vault_data/vault.key.dpapi` via Windows `crypt32.CryptProtectData` (`CRYPTPROTECT_UI_FORBIDDEN`, bound to the active Windows user account + `Genjutsu-Local-Trust-Vault-v2` entropy).

Every sensitive Vault payload (Cadence behavioral statistics and user-approved flagged evidence) derives independent per-record encryption and MAC keys using fresh 128-bit CSPRNG nonces (`GV1:` authenticated SHA-256 CTR + Encrypt-then-MAC HMAC-SHA256 bound to record AAD such as `cadence:<user_sid>` or `evidence:<record_id>`). Tampered ciphertext or cross-record AAD mismatches raise `VaultIntegrityError`.

## 2. Retention Ceiling & Transient Cleanup

- Default transient upload directory (`tmp/`) enforces `max_retention_seconds <= 900` (15 minutes max) via `RetentionManager` plus immediate `try...finally` file deletion after upload analysis completes.
- Uploaded files store only analysis summary JSON + SHA-256 hash unless the operator explicitly selects **Save Evidence to Vault**.
- `POST /api/vault/purge` performs hard SQLite row deletion followed by `VACUUM` and WAL checkpoint truncation.

## 3. Non-Punitive & Localhost Constraints

- Backend FastAPI middleware permits requests only from loopback clients (`127.0.0.1`, `::1`, `localhost`, `testclient`).
- Zero telemetry leaves the workstation; HuggingFace weights resolve strictly from local cache paths unless explicitly loaded by operator action.
