# Cadence 2.0 Windows Integration & Honest Platform Boundaries

## Protected Folders (`Target B` — Implemented)
`ProtectedFolderManager` in `backend/cadence/lock.py`:
- Packages a target directory into a JSON/base64 manifest, encrypts the payload using `VaultCrypto.encrypt_bytes(plaintext, aad=...)` (Windows DPAPI master key + `GV1:` authenticated encryption), writes a `.cadence_vault` archive, and removes the plaintext source directory upon verified encryption.
- Restoring/unlocking requires a valid unlocked Cadence Lock session (or fresh Cadence Lock / Recovery Key verification) and decrypts the archive back to a user-specified destination directory with path-traversal sanitization.

## Protected Applications (`Target C` — Launcher Gate, Platform-Limited)
`ProtectedAppManager` in `backend/cadence/lock.py`:
- Registers local Windows executable paths (`.exe`) and launches them via `subprocess.Popen` only after Cadence Lock behavioral verification or recovery-key unlock succeeds.
- **Honest Platform Limitation**: Without a Windows kernel-mode minifilter/IFEO driver or administrative OS elevation, Cadence Lock acts as a **gated launcher** rather than an OS-wide kernel intercept blocking direct execution from Windows Explorer or Command Prompt. This limitation is surfaced directly in the UI and documentation.
