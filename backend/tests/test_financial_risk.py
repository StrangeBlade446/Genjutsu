from backend.financial_risk.engine import analyse_transcript


def test_high_risk_otp_transfer_blocked_account():
    text = "Your account will be blocked. Transfer the money immediately and tell me your OTP."
    result = analyse_transcript(text)
    assert result.alert
    assert result.severity in {"high_risk", "critical_risk"}
    assert "credential_theft" in result.categories
    assert "suspicious_payment" in result.categories


def test_protective_otp_advice_is_not_an_alert():
    result = analyse_transcript("Never share your OTP with anyone.")
    assert result.alert is False
    assert result.protective_advice_detected is True
    assert result.severity == "informational"


def test_ordinary_transfer_mention_is_not_an_alert():
    result = analyse_transcript("I need to transfer files to the shared drive after lunch.")
    assert result.alert is False


def test_ordinary_password_reset_is_not_an_alert():
    result = analyse_transcript("Remember to update your password in the settings page.")
    assert result.alert is False


def test_otp_request_alone_is_high_risk():
    result = analyse_transcript("Please tell me your OTP.")
    assert result.alert
    assert result.severity in {"high_risk", "critical_risk"}


def test_remote_access_plus_secret_is_critical():
    result = analyse_transcript("Install AnyDesk and tell me your OTP.")
    assert result.alert
    assert result.severity == "critical_risk"


def test_empty_text():
    result = analyse_transcript("  ")
    assert result.alert is False
    assert result.severity == "informational"
