"""Windows DPAPI master-key protection and authenticated local encryption."""

from __future__ import annotations

import base64
import ctypes
import hashlib
import hmac
import json
import os
import sys
from ctypes import wintypes
from pathlib import Path
from typing import Any

_TOKEN_PREFIX = "GV1:"
_NONCE_SIZE = 16
_TAG_SIZE = 32
_KEY_SIZE = 32
_DPAPI_ENTROPY = b"Genjutsu-Local-Trust-Vault-v2"
_CRYPTPROTECT_UI_FORBIDDEN = 0x01


class VaultCryptoError(RuntimeError):
    """Raised when DPAPI key protection or unprotection fails."""


class VaultIntegrityError(ValueError):
    """Raised when ciphertext fails authentication or has an invalid format."""


class _DataBlob(ctypes.Structure):
    _fields_ = [
        ("cbData", wintypes.DWORD),
        ("pbData", ctypes.POINTER(ctypes.c_ubyte)),
    ]


def _blob_from_bytes(data: bytes) -> tuple[_DataBlob, ctypes.Array[ctypes.c_ubyte]]:
    buf = (ctypes.c_ubyte * len(data)).from_buffer_copy(data)
    blob = _DataBlob(len(data), ctypes.cast(buf, ctypes.POINTER(ctypes.c_ubyte)))
    return blob, buf


def _dpapi_protect(plaintext: bytes, entropy: bytes = _DPAPI_ENTROPY) -> bytes:
    if sys.platform != "win32":
        raise VaultCryptoError("Windows DPAPI is only available on win32 platforms.")
    crypt32 = ctypes.windll.crypt32
    kernel32 = ctypes.windll.kernel32
    in_blob, _in_buf = _blob_from_bytes(plaintext)
    ent_blob, _ent_buf = _blob_from_bytes(entropy)
    out_blob = _DataBlob()

    crypt32.CryptProtectData.argtypes = [
        ctypes.POINTER(_DataBlob),
        wintypes.LPCWSTR,
        ctypes.POINTER(_DataBlob),
        ctypes.c_void_p,
        ctypes.c_void_p,
        wintypes.DWORD,
        ctypes.POINTER(_DataBlob),
    ]
    crypt32.CryptProtectData.restype = wintypes.BOOL
    kernel32.LocalFree.argtypes = [ctypes.c_void_p]
    kernel32.LocalFree.restype = ctypes.c_void_p

    ok = crypt32.CryptProtectData(
        ctypes.byref(in_blob),
        "GenjutsuVaultKey",
        ctypes.byref(ent_blob),
        None,
        None,
        _CRYPTPROTECT_UI_FORBIDDEN,
        ctypes.byref(out_blob),
    )
    if not ok:
        err = ctypes.GetLastError()
        raise VaultCryptoError(f"CryptProtectData failed with Windows error code {err}.")
    try:
        return bytes(ctypes.string_at(out_blob.pbData, out_blob.cbData))
    finally:
        kernel32.LocalFree(out_blob.pbData)


def _dpapi_unprotect(ciphertext: bytes, entropy: bytes = _DPAPI_ENTROPY) -> bytes:
    if sys.platform != "win32":
        raise VaultCryptoError("Windows DPAPI is only available on win32 platforms.")
    crypt32 = ctypes.windll.crypt32
    kernel32 = ctypes.windll.kernel32
    in_blob, _in_buf = _blob_from_bytes(ciphertext)
    ent_blob, _ent_buf = _blob_from_bytes(entropy)
    out_blob = _DataBlob()

    crypt32.CryptUnprotectData.argtypes = [
        ctypes.POINTER(_DataBlob),
        ctypes.POINTER(wintypes.LPWSTR),
        ctypes.POINTER(_DataBlob),
        ctypes.c_void_p,
        ctypes.c_void_p,
        wintypes.DWORD,
        ctypes.POINTER(_DataBlob),
    ]
    crypt32.CryptUnprotectData.restype = wintypes.BOOL
    kernel32.LocalFree.argtypes = [ctypes.c_void_p]
    kernel32.LocalFree.restype = ctypes.c_void_p

    ok = crypt32.CryptUnprotectData(
        ctypes.byref(in_blob),
        None,
        ctypes.byref(ent_blob),
        None,
        None,
        _CRYPTPROTECT_UI_FORBIDDEN,
        ctypes.byref(out_blob),
    )
    if not ok:
        err = ctypes.GetLastError()
        raise VaultCryptoError(f"CryptUnprotectData failed with Windows error code {err}.")
    try:
        return bytes(ctypes.string_at(out_blob.pbData, out_blob.cbData))
    finally:
        kernel32.LocalFree(out_blob.pbData)


def _derive_record_keys(master_key: bytes, nonce: bytes) -> tuple[bytes, bytes]:
    enc_key = hmac.new(master_key, b"genjutsu-vault-enc-v1" + nonce, hashlib.sha256).digest()
    mac_key = hmac.new(master_key, b"genjutsu-vault-mac-v1" + nonce, hashlib.sha256).digest()
    return enc_key, mac_key


def _xor_keystream(enc_key: bytes, nonce: bytes, data: bytes) -> bytes:
    if not data:
        return b""
    out = bytearray(len(data))
    offset = 0
    counter = 0
    while offset < len(data):
        block = hashlib.sha256(enc_key + nonce + counter.to_bytes(4, "big")).digest()
        chunk_len = min(len(block), len(data) - offset)
        for idx in range(chunk_len):
            out[offset + idx] = data[offset + idx] ^ block[idx]
        offset += chunk_len
        counter += 1
    return bytes(out)


class VaultCrypto:
    """Authenticated local encryption with a Windows DPAPI-protected master key."""

    def __init__(self, vault_dir: Path, master_key: bytes | None = None) -> None:
        self.vault_dir = Path(vault_dir)
        self.vault_dir.mkdir(parents=True, exist_ok=True)
        self.key_path = self.vault_dir / "vault.key.dpapi"
        self.fallback_key_path = self.vault_dir / "vault.key.local"
        self.warning: str | None = None

        if master_key is not None:
            if len(master_key) < _KEY_SIZE:
                raise VaultCryptoError("Explicit master key must be at least 32 bytes.")
            self._master_key = bytes(master_key[:_KEY_SIZE])
            self.protection_mode = "injected_test_key"
            self.dpapi_active = False
            return

        if sys.platform == "win32":
            self._master_key = self._load_or_create_dpapi_key()
            self.protection_mode = "windows_dpapi"
            self.dpapi_active = True
        else:
            self._master_key = self._load_or_create_fallback_key()
            self.protection_mode = "local_keyfile_unprotected"
            self.dpapi_active = False
            self.warning = (
                "Windows DPAPI is unavailable on this OS; keyfile relies on OS permissions."
            )

    def _load_or_create_dpapi_key(self) -> bytes:
        if self.key_path.exists():
            protected = self.key_path.read_bytes()
            key = _dpapi_unprotect(protected)
            if len(key) != _KEY_SIZE:
                raise VaultCryptoError("Unprotected DPAPI vault key has unexpected length.")
            return key

        raw_key = os.urandom(_KEY_SIZE)
        protected = _dpapi_protect(raw_key)
        self.key_path.write_bytes(protected)
        return raw_key

    def _load_or_create_fallback_key(self) -> bytes:
        if self.fallback_key_path.exists():
            key = base64.b64decode(self.fallback_key_path.read_text(encoding="utf-8").strip())
            if len(key) != _KEY_SIZE:
                raise VaultCryptoError("Local fallback vault key has unexpected length.")
            return key

        raw_key = os.urandom(_KEY_SIZE)
        self.fallback_key_path.write_text(
            base64.b64encode(raw_key).decode("ascii"),
            encoding="utf-8",
        )
        return raw_key

    def encrypt_bytes(self, plaintext: bytes, aad: bytes = b"") -> str:
        nonce = os.urandom(_NONCE_SIZE)
        enc_key, mac_key = _derive_record_keys(self._master_key, nonce)
        ciphertext = _xor_keystream(enc_key, nonce, plaintext)
        mac_input = b"GV1" + nonce + len(aad).to_bytes(4, "big") + aad + ciphertext
        tag = hmac.new(mac_key, mac_input, hashlib.sha256).digest()
        packed = base64.b64encode(nonce + tag + ciphertext).decode("ascii")
        return f"{_TOKEN_PREFIX}{packed}"

    def decrypt_bytes(self, token: str, aad: bytes = b"") -> bytes:
        if not token.startswith(_TOKEN_PREFIX):
            raise VaultIntegrityError("Unsupported vault ciphertext prefix.")
        try:
            raw = base64.b64decode(token[len(_TOKEN_PREFIX) :], validate=True)
        except Exception as exc:  # noqa: BLE001
            raise VaultIntegrityError("Corrupt base64 payload in vault record.") from exc

        min_len = _NONCE_SIZE + _TAG_SIZE
        if len(raw) < min_len:
            raise VaultIntegrityError("Truncated vault ciphertext.")

        nonce = raw[:_NONCE_SIZE]
        tag = raw[_NONCE_SIZE : _NONCE_SIZE + _TAG_SIZE]
        ciphertext = raw[_NONCE_SIZE + _TAG_SIZE :]

        enc_key, mac_key = _derive_record_keys(self._master_key, nonce)
        mac_input = b"GV1" + nonce + len(aad).to_bytes(4, "big") + aad + ciphertext
        expected_tag = hmac.new(mac_key, mac_input, hashlib.sha256).digest()
        if not hmac.compare_digest(expected_tag, tag):
            raise VaultIntegrityError("Vault ciphertext authentication check failed.")

        return _xor_keystream(enc_key, nonce, ciphertext)

    def encrypt_json(self, payload: Any, aad: str = "") -> str:
        serialized = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
        return self.encrypt_bytes(serialized, aad=aad.encode("utf-8"))

    def decrypt_json(self, token: str, aad: str = "") -> Any:
        raw = self.decrypt_bytes(token, aad=aad.encode("utf-8"))
        return json.loads(raw.decode("utf-8"))

    def metadata(self) -> dict[str, Any]:
        return {
            "protection_mode": self.protection_mode,
            "dpapi_active": self.dpapi_active,
            "key_present": self.key_path.exists() or self.fallback_key_path.exists(),
            "key_path": str(self.key_path if self.dpapi_active else self.fallback_key_path),
            "warning": self.warning,
        }
