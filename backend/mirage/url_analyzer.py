"""Static URL parsing, homograph detection, brand impersonation, and SSRF/DNS guards."""

from __future__ import annotations

import ipaddress
import re
import socket
import unicodedata
from typing import Any
from urllib.parse import unquote, urlsplit

ALLOWED_SCHEMES = {"http", "https"}

URL_SHORTENERS = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "ow.ly",
    "is.gd",
    "buff.ly",
    "rb.gy",
    "cutt.ly",
    "shorturl.at",
    "short.example",
}

SUSPICIOUS_TLDS = {
    "tk",
    "ml",
    "ga",
    "cf",
    "gq",
    "xyz",
    "top",
    "click",
    "zip",
    "mov",
    "work",
    "support",
    "invalid",
}

OFFICIAL_BRANDS: dict[str, set[str]] = {
    "paypal": {"paypal.com"},
    "microsoft": {"microsoft.com", "live.com", "office.com", "microsoftonline.com"},
    "google": {"google.com", "accounts.google.com", "gmail.com"},
    "apple": {"apple.com", "icloud.com"},
    "amazon": {"amazon.com", "amazon.co.uk", "amazon.de"},
    "chase": {"chase.com"},
    "bankofamerica": {"bankofamerica.com"},
    "binance": {"binance.com"},
    "coinbase": {"coinbase.com"},
    "netflix": {"netflix.com"},
    "dhl": {"dhl.com"},
    "fedex": {"fedex.com"},
}

SUSPICIOUS_URL_KEYWORDS = (
    "login",
    "signin",
    "verify",
    "verification",
    "secure",
    "update",
    "account",
    "wallet",
    "seed",
    "airdrop",
    "password",
    "reset",
    "billing",
    "unlock",
)

URL_EXTRACT_RE = re.compile(r"https?://[^\s<>'\"\)\]]+", re.IGNORECASE)


def extract_urls_from_text(text: str, limit: int = 20) -> list[str]:
    """Extract unique HTTP(S) URLs from user-approved message text."""
    seen: set[str] = set()
    out: list[str] = []
    for match in URL_EXTRACT_RE.findall(text or ""):
        cleaned = match.rstrip(".,;:!?")
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            out.append(cleaned)
        if len(out) >= limit:
            break
    return out


def _is_restricted_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    )


def validate_public_network_target(
    hostname: str,
    *,
    resolve_dns: bool = True,
) -> tuple[bool, str | None, list[str]]:
    """Verify hostname is not localhost, private, link-local, or DNS-rebound to restricted IPs."""
    host = (hostname or "").strip().lower().rstrip(".")
    if not host:
        return False, "Missing hostname in URL.", []

    if host in {"localhost", "localhost.localdomain"} or host.endswith(
        (".local", ".internal", ".localhost", ".lan", ".home")
    ):
        return False, f"Blocked local/internal hostname '{host}'.", []

    # Direct IP literal check (including IPv4/IPv6)
    try:
        ip_obj = ipaddress.ip_address(host.strip("[]"))
        if _is_restricted_ip(ip_obj):
            return False, f"Blocked restricted IP address '{ip_obj}'.", [str(ip_obj)]
        return True, None, [str(ip_obj)]
    except ValueError:
        pass

    # Integer / octal / hex IP obfuscation check (e.g., 2130706433 or 0x7f000001)
    if re.fullmatch(r"(0x[0-9a-f]+|\d+)", host):
        return False, f"Blocked numeric/obfuscated IP hostname '{host}'.", []

    if not resolve_dns:
        return True, None, []

    resolved_ips: list[str] = []
    try:
        infos = socket.getaddrinfo(host, None, type=socket.SOCK_STREAM)
        for info in infos:
            addr = info[4][0]
            resolved_ips.append(addr)
            ip_obj = ipaddress.ip_address(addr.split("%")[0])
            if _is_restricted_ip(ip_obj):
                return (
                    False,
                    f"Blocked DNS resolution of '{host}' to restricted address '{addr}'.",
                    resolved_ips,
                )
    except socket.gaierror:
        # Unresolvable domain (e.g., offline or synthetic .example fixture)
        return True, None, []
    return True, None, sorted(set(resolved_ips))


def _registrable_domain(host: str) -> str:
    parts = [p for p in host.lower().strip(".").split(".") if p]
    if len(parts) <= 2:
        return ".".join(parts)
    return ".".join(parts[-2:])


def _has_mixed_scripts(label: str) -> bool:
    scripts: set[str] = set()
    for ch in label:
        if not ch.isalpha():
            continue
        name = unicodedata.name(ch, "")
        if "LATIN" in name:
            scripts.add("LATIN")
        elif "CYRILLIC" in name:
            scripts.add("CYRILLIC")
        elif "GREEK" in name:
            scripts.add("GREEK")
        else:
            scripts.add("OTHER")
    return len(scripts) > 1 or ("CYRILLIC" in scripts or "GREEK" in scripts)


def analyze_static_url(
    raw_url: str,
    *,
    resolve_dns: bool = False,
) -> dict[str, Any]:
    """Parse, validate, and extract deterministic static phishing indicators from a URL."""
    url = (raw_url or "").strip()
    if not url:
        return {
            "valid": False,
            "url": raw_url,
            "error": "Empty URL provided.",
            "indicators": [],
        }

    if "://" not in url and not url.startswith(("javascript:", "data:", "file:", "vbscript:")):
        url = f"https://{url}"

    try:
        parsed = urlsplit(url)
    except ValueError as exc:
        return {
            "valid": False,
            "url": raw_url,
            "error": f"Malformed URL: {exc}",
            "indicators": [],
        }

    scheme = parsed.scheme.lower()
    if scheme not in ALLOWED_SCHEMES:
        return {
            "valid": False,
            "url": url,
            "scheme": scheme,
            "error": f"Unsupported or unsafe URL scheme '{scheme or 'none'}'. Only http and https are allowed.",
            "indicators": [
                {
                    "signal": "unsafe_scheme",
                    "severity": "high",
                    "evidence": scheme or "none",
                    "explanation": "Non-HTTP(S) schemes can execute scripts or access local files.",
                }
            ],
        }

    hostname = (parsed.hostname or "").lower().rstrip(".")
    if not hostname:
        return {
            "valid": False,
            "url": url,
            "scheme": scheme,
            "error": "URL does not contain a valid hostname.",
            "indicators": [],
        }

    indicators: list[dict[str, str]] = []

    # 1. URL length & userinfo (@) trick
    if len(url) > 120:
        indicators.append(
            {
                "signal": "excessive_url_length",
                "severity": "medium",
                "evidence": f"{len(url)} characters",
                "explanation": "Unusually long URLs are often used to obscure the true destination host.",
            }
        )
    if parsed.username or parsed.password or "@" in parsed.netloc:
        indicators.append(
            {
                "signal": "userinfo_obfuscation",
                "severity": "high",
                "evidence": parsed.netloc,
                "explanation": "URL contains '@' userinfo syntax that can mislead users about the real host.",
            }
        )

    # 2. IP-address hostname
    is_ip_host = False
    try:
        ipaddress.ip_address(hostname.strip("[]"))
        is_ip_host = True
    except ValueError:
        pass
    if is_ip_host:
        indicators.append(
            {
                "signal": "ip_literal_hostname",
                "severity": "high",
                "evidence": hostname,
                "explanation": "Direct IP hostnames bypass domain reputation and are uncommon for legitimate logins.",
            }
        )

    # 3. Subdomain depth
    labels = [lbl for lbl in hostname.split(".") if lbl]
    if len(labels) >= 4 and not is_ip_host:
        indicators.append(
            {
                "signal": "deep_subdomain_nesting",
                "severity": "medium",
                "evidence": f"{len(labels)} labels ({hostname})",
                "explanation": "Excessive subdomain nesting can disguise an unrelated registrable domain.",
            }
        )

    # 4. Excessive URL encoding / double encoding
    pct_count = url.count("%")
    if pct_count >= 6 or "%25" in url.lower():
        indicators.append(
            {
                "signal": "excessive_url_encoding",
                "severity": "medium",
                "evidence": f"{pct_count} percent-encoded sequences",
                "explanation": "Heavy or nested URL encoding can conceal keywords or redirect targets.",
            }
        )

    # 5. Unicode & Punycode confusables
    try:
        unicode_host = hostname.encode("ascii").decode("idna")
    except Exception:
        unicode_host = hostname
    if "xn--" in hostname or _has_mixed_scripts(unicode_host):
        indicators.append(
            {
                "signal": "punycode_or_homograph",
                "severity": "high",
                "evidence": f"{hostname} ({unicode_host})",
                "explanation": "Internationalized (xn--) or mixed-script characters can mimic trusted brand names.",
            }
        )

    # 6. Brand impersonation check
    reg_domain = _registrable_domain(hostname)
    joined_host_and_path = f"{hostname} {unquote(parsed.path).lower()}"
    for brand, official_domains in OFFICIAL_BRANDS.items():
        if brand in hostname and reg_domain not in official_domains:
            indicators.append(
                {
                    "signal": "brand_impersonation",
                    "severity": "high",
                    "evidence": f"Mentions '{brand}' on domain '{reg_domain}'",
                    "explanation": f"Hostname references '{brand}' but is not hosted on an official {brand} domain.",
                }
            )
            break

    # 7. URL shortener
    if hostname in URL_SHORTENERS or reg_domain in URL_SHORTENERS:
        indicators.append(
            {
                "signal": "url_shortener",
                "severity": "medium",
                "evidence": hostname,
                "explanation": "Shortened URLs hide the final destination until followed safely.",
            }
        )

    # 8. Suspicious TLD & credential-lure keywords
    tld = labels[-1] if labels else ""
    if tld in SUSPICIOUS_TLDS and not hostname.endswith(".example"):
        indicators.append(
            {
                "signal": "suspicious_tld",
                "severity": "low",
                "evidence": f".{tld}",
                "explanation": f"Top-level domain '.{tld}' is frequently abused in disposable phishing campaigns.",
            }
        )

    matched_kw = [kw for kw in SUSPICIOUS_URL_KEYWORDS if kw in joined_host_and_path]
    if len(matched_kw) >= 2:
        indicators.append(
            {
                "signal": "credential_lure_keywords",
                "severity": "medium",
                "evidence": ", ".join(matched_kw[:5]),
                "explanation": "Multiple account/credential-related lure terms appear in the hostname or path.",
            }
        )

    # 9. Non-HTTPS transport
    if scheme == "http":
        indicators.append(
            {
                "signal": "unencrypted_http",
                "severity": "low",
                "evidence": "http://",
                "explanation": "Unencrypted HTTP exposes any entered form fields in transit.",
            }
        )

    # 10. SSRF / private network check
    net_ok, net_reason, resolved_ips = validate_public_network_target(
        hostname,
        resolve_dns=resolve_dns,
    )

    return {
        "valid": True,
        "url": url,
        "scheme": scheme,
        "hostname": hostname,
        "unicode_hostname": unicode_host,
        "registrable_domain": reg_domain,
        "port": parsed.port,
        "path": parsed.path or "/",
        "query": parsed.query,
        "is_ip_host": is_ip_host,
        "public_network_allowed": net_ok,
        "network_block_reason": net_reason,
        "resolved_ips": resolved_ips,
        "indicators": indicators,
    }
