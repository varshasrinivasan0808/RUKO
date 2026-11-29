from __future__ import annotations

import re

RULES: tuple[tuple[str, str, int], ...] = (
    ("otp", r"\botp\b|one[- ]time password|verification code", 42),
    ("upi_pin", r"\bupi\b.{0,30}\bpin\b|\bpin\b.{0,30}\bupi\b", 42),
    ("urgent_pressure", r"\b(now|immediately|urgent|today|within\s+\d+\s+minutes?|act fast|last chance|expire|blocked?)\b", 18),
    ("threat", r"\b(arrest|police|account.{0,20}(?:freeze|suspend|block)|legal action|disconnected|fine)\b", 24),
    ("payment_demand", r"\b(pay|transfer|send|deposit|processing fee|collect request|refund)\b", 17),
    ("remote_access", r"\b(screen share|remote access|anydesk|teamviewer|install.{0,20}app)\b", 30),
    ("prize_or_reward", r"\b(won|winner|prize|lottery|reward|claim.{0,20}(?:cash|prize|gift))\b", 20),
    ("sensitive_data", r"\b(password|cvv|card number|bank details|aadhaar|aadhar|pan number)\b", 28),
    ("impersonation", r"\b(bank official|customer care|government officer|income tax|customs officer|police officer)\b", 16),
)

ADVICE = {
    "high": [
        "Do not share OTPs, UPI PINs, passwords, or screen access.",
        "Do not pay or tap links in the message. Contact your bank using its official app or the number on your card.",
        "If you already lost money, call your bank immediately and report it at cybercrime.gov.in or 1930 in India.",
    ],
    "medium": [
        "Pause before acting; real urgency is a reason to verify, not rush.",
        "Find the organisation's official contact details yourself and ask whether the request is genuine.",
        "Never approve a UPI collect request to receive money; entering your PIN sends money.",
    ],
    "low": [
        "No common scam signals were found, but this check cannot prove a request is safe.",
        "Verify payment and identity requests through a trusted official channel before sharing anything.",
    ],
}

DESCRIPTIONS = {
    "otp": "It asks for an OTP or verification code. Never share a code with someone who contacts you.",
    "upi_pin": "It mentions a UPI PIN. A PIN authorises money leaving your account; it is never needed to receive money.",
    "urgent_pressure": "It uses urgency or a deadline to pressure you into acting quickly.",
    "threat": "It uses a threat or account-blocking claim to create fear.",
    "payment_demand": "It asks you to pay, transfer money, or approve a payment request.",
    "remote_access": "It suggests remote access or screen sharing, which can expose your banking activity.",
    "prize_or_reward": "A prize or reward claim can be used to lure people into paying a fee or sharing details.",
    "sensitive_data": "It mentions sensitive personal or financial information.",
    "impersonation": "It may be using the name of an institution or official to gain trust.",
}


def analyze_message(message: str) -> dict:
    """Return a transparent, local heuristic assessment; this is not an AI verdict."""
    normalized = message.casefold()
    matched: list[str] = []
    raw_score = 0
    for key, pattern, weight in RULES:
        if re.search(pattern, normalized):
            matched.append(key)
            raw_score += weight
    score = min(raw_score, 100)
    if score >= 45:
        risk_level = "high"
    elif score >= 20:
        risk_level = "medium"
    else:
        risk_level = "low"
    indicators = [DESCRIPTIONS[key] for key in matched]
    return {"risk_level": risk_level, "score": score, "indicators": indicators, "advice": ADVICE[risk_level].copy()}
