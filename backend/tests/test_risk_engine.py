import pytest

from app.risk_engine import analyze_message


@pytest.mark.parametrize(
    ("message", "expected_signal"),
    [
        ("Your bank account will be blocked today. Share your OTP now.", "otp_request"),
        ("Send me your UPI PIN to receive this payment.", "upi_pin_request"),
        ("Your bank KYC will expire today, update your account immediately.", "bank_kyc_pressure"),
        ("Pay a processing fee to receive your refund now.", "payment_or_refund_fee"),
        ("Install AnyDesk and give me remote access to fix your account.", "remote_access"),
        ("Your parcel is held at customs. Pay the delivery fee to reschedule.", "parcel_fee_or_failure"),
        ("Your bank KYC is blocked. Verify at https://bit.ly/secure-bank now.", "bank_kyc_pressure"),
        ("Official bank customer care: send your OTP to verify your account.", "otp_request"),
    ],
)
def test_suspicious_message_has_actionable_assessment(message, expected_signal):
    result = analyze_message(message)
    assert result["risk_level"] in {"medium", "high"}
    assert 20 <= result["score"] <= 100
    assert result["indicators"]
    assert result["explanation"]
    assert result["advice"]
    assert any(expected_signal_word in result["indicators"][0].casefold() for expected_signal_word in result["indicators"][0].casefold().split()[:2])


@pytest.mark.parametrize(
    "message",
    [
        "Your parcel is out for delivery. Track it in the courier app.",
        "Your refund of Rs 500 has been processed to your original payment method.",
        "The bank KYC update was completed yesterday. Thank you.",
        "Never share an OTP or UPI PIN with callers claiming to be from your bank.",
        "I will send you the parcel tracking number later.",
        "I received a refund; no action is needed from you.",
    ],
)
def test_benign_or_safety_advice_messages_do_not_get_high_risk(message):
    result = analyze_message(message)
    assert result["risk_level"] != "high"
    assert 0 <= result["score"] <= 100
    assert result["explanation"]
    assert result["advice"]


def test_normal_bank_message_is_low_risk():
    result = analyze_message("See you at the market tomorrow")
    assert result["risk_level"] == "low"
    assert result["score"] == 0
    assert result["indicators"] == []


def test_shortener_link_is_reported_as_warning():
    result = analyze_message("Please review this notice: https://tinyurl.com/example123")
    assert any("shortened" in warning for warning in result["indicators"])
    assert result["score"] >= 20
