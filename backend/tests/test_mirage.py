"""Automated security, functional, and isolation tests for GENJUTSU MIRAGE."""

from __future__ import annotations

import socket
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.app import create_app
from backend.config import load_settings
from backend.mirage import (
    analyze_mirage_url,
    analyze_static_url,
    extract_urls_from_text,
    investigate_live_isolated,
    list_scenarios,
    run_simulation,
)


def _client(tmp_path) -> TestClient:
    settings = load_settings()
    settings.vault.directory = str(tmp_path / "vault")
    settings.privacy.temp_dir = str(tmp_path / "tmp")
    return TestClient(create_app(settings))


def test_static_url_phishing_indicators():
    # Brand impersonation + deep subdomain + credential lure keywords
    res = analyze_mirage_url("https://paypal-verify.secure.login-check.example/account/update")
    signals = {i["signal"] for i in res["indicators"]}
    assert res["verdict"] in {"Likely phishing", "Suspicious"}
    assert "brand_impersonation" in signals
    assert "deep_subdomain_nesting" in signals
    assert "credential_lure_keywords" in signals

    # Excessive encoding + double encoding
    enc = analyze_mirage_url("https://example.org/login%252F%20%21%22%23%24%25")
    assert any(i["signal"] == "excessive_url_encoding" for i in enc["indicators"])

    # Punycode & mixed-script confusable
    idn = analyze_static_url("https://xn--pypal-4ve.example/login")
    assert any(i["signal"] == "punycode_or_homograph" for i in idn["indicators"])

    # URL shortener
    short = analyze_static_url("https://bit.ly/3xFakeLink")
    assert any(i["signal"] == "url_shortener" for i in short["indicators"])


def test_unsupported_schemes_and_invalid_urls():
    for bad in ("javascript:alert(1)", "data:text/html,<script>", "file:///C:/Windows/win.ini", ""):
        res = analyze_mirage_url(bad)
        assert res["verdict"] == "Analysis unavailable"
        assert res["static_analysis"]["valid"] is False


def test_ssrf_private_ip_and_dns_rebinding_defense():
    for target in (
        "http://127.0.0.1:8080/admin",
        "http://localhost/secret",
        "http://192.168.1.10/router",
        "http://169.254.169.254/latest/meta-data/",
        "http://[::1]/local",
    ):
        res = investigate_live_isolated(target)
        assert res["blocked"] is True
        assert res["verdict"] == "Analysis unavailable"

    # Simulated DNS rebinding: hostname resolves to 127.0.0.1
    fake_addr = [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 0))]
    with patch("backend.mirage.url_analyzer.socket.getaddrinfo", return_value=fake_addr):
        rebinding = investigate_live_isolated("https://rebind-attacker.example/login")
        assert rebinding["blocked"] is True
        assert "127.0.0.1" in rebinding["error"]


def test_mode_b_never_falls_back_to_host_browser(monkeypatch):
    monkeypatch.delenv("MIRAGE_ISOLATED_VM_ENDPOINT", raising=False)
    res = investigate_live_isolated("https://example.org/")
    assert res["blocked"] is True
    assert res["verdict"] == "Analysis unavailable"
    assert "disposable VM" in res["error"]


def test_opt_in_reputation_skips_private_urls():
    priv = analyze_mirage_url("http://10.0.0.5/internal", resolve_dns=False, opt_in_reputation=True)
    assert priv["reputation"]["queried"] is False
    assert "never transmitted" in priv["reputation"]["disclosure"]


def test_local_simulator_scenarios_and_benign_control():
    scenarios = list_scenarios()
    assert len(scenarios) == 7

    bank = run_simulation("fake_bank_login")
    assert bank["verdict"] == "Likely phishing"
    assert bank["mode"] == "simulator"
    assert "SYNTHETIC" in bank["synthetic_label"]
    signals = {i["signal"] for i in bank["indicators"]}
    assert "cross_origin_form_action" in signals
    assert "password_field_present" in signals

    social = run_simulation("fake_social_login")
    assert len(social["redirect_chain"]) == 2

    tech = run_simulation("fake_tech_support")
    assert len(tech["download_attempts"]) == 1

    benign = run_simulation("benign_control")
    assert benign["verdict"] == "No suspicious indicators detected"
    assert benign["indicators"] == []


def test_mirage_api_routes_vault_and_shield_integration(tmp_path):
    client = _client(tmp_path)

    caps = client.get("/api/mirage/capabilities")
    assert caps.status_code == 200
    assert caps.json()["mode_a_simulator"] is True
    assert caps.json()["mode_b_live_isolated"]["available"] is False

    # Batch + message URL extraction
    extracted = extract_urls_from_text("Urgent! Verify at https://paypal-verify.example/login or https://bit.ly/abc.")
    assert len(extracted) == 2

    sim = client.post("/api/mirage/simulate", json={"scenario_id": "fake_bank_login", "publish_to_shield": True})
    assert sim.status_code == 200
    report = sim.json()
    assert report["record_id"]

    # Explicit Vault evidence save
    saved = client.post("/api/mirage/save-evidence", json={"report": report})
    assert saved.status_code == 200
    assert saved.json()["ok"] is True

    # Shield domain reflects ingested mirage.finding
    domains = client.get("/api/shield/domains").json()["domains"]
    assert domains["mediaManipulationRisk"]["status"] in {"elevated", "advisory", "informational"}

    # Live isolated blocked cleanly with 403
    live = client.post("/api/mirage/live", json={"url": "https://example.org"})
    assert live.status_code == 403
