# Cadence 2.0 Cryptography

## Key Protection & Authenticated Encryption
Implemented via `VaultCrypto` (`backend/vault/crypto.py`):
- **Master Key Storage**: Protected using Windows DPAPI (`CryptProtectData` / `CryptUnprotectData`) bound to the current Windows user context.
- **Authenticated Payload Format (`GV1:`)**: Uses `VaultCrypto.encrypt_bytes(plaintext, aad)` and `VaultCrypto.decrypt_bytes(token, aad)` with HMAC-SHA256 authentication and domain-separated Additional Authenticated Data (`aad`).

## What Is Encrypted
1. **Behavioral Biometric Profile**: Keystroke timing medians, IQRs, modifier ratios, pointer kinematics, `profile_history`, and optional numerical stylometry vectors.
2. **Encrypted Folder Archives (`Target B`)**: File contents and relative path manifests inside `.cadence_vault` blobs, bound to folder ID AAD.
3. **Recovery Key Verifier**: Stored as a salted PBKDF2-HMAC-SHA256 hash (`600,000` iterations) inside the DPAPI-protected lock state (`backend/cadence/lock.py`) — the plaintext recovery key is never persisted.
