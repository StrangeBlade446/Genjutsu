from backend.config import load_settings
from backend.transcription.windows import TranscriptWindowBuffer


def test_default_settings_bind_localhost_and_15_min_retention():
    settings = load_settings()
    assert settings.app.bind_host == "127.0.0.1"
    assert settings.privacy.max_retention_seconds <= 900
    assert settings.models.auto_download is False


def test_transcript_window_dedupes():
    buf = TranscriptWindowBuffer(max_items=3)
    a = buf.maybe_add("Tell me your OTP", 1.0)
    b = buf.maybe_add("tell me your otp", 2.0)
    c = buf.maybe_add("   ", 3.0)
    assert a is not None
    assert b is None
    assert c is None
