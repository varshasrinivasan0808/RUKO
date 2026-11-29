from __future__ import annotations

import re
from dataclasses import dataclass
from urllib.parse import urlparse


@dataclass(frozen=True)
class Signal:
    key: str
    weight: int
    pattern: re.Pattern[str]
    warning: str
    explanation: str


def _signal(
    key: str,
    weight: int,
    pattern: str,
    warning: str,
    explanation: str,
) -> Signal:
    return Signal(key, weight, re.compile(pattern, re.IGNORECASE), warning, explanation)


# Rules look for a request or pressure cue rather than isolated words. This
# keeps ordinary messages that merely mention OTPs, parcels, or refunds from
# being flagged as scams. All matching happens locally; no message is sent to
# a third-party service.
SIGNALS: tuple[Signal, ...] = (
    _signal(
        "otp_request", 48,
        r"\b(?:share|tell|send|reveal|provide|enter|verify|confirm|read out|forward)\b"
        r"[^.!?\n]{0,60}\b(?:otp|one[- ]time password|verification code|security code)\b"
        r"|\b(?:otp|one[- ]time password|verification code|security code)\b"
        r"[^.!?\n]{0,60}\b(?:share|tell|send|reveal|provide|enter|read out|forward)\b",
        "Someone is asking you to share or enter a one-time verification code.",
        "A genuine bank or support agent should not ask you to disclose an OTP. Sharing it can authorize a transaction or account takeover.",
    ),
    _signal(
        "upi_pin_request", 52,
        r"\b(?:share|tell|send|enter|provide|reveal|confirm)\b[^.!?\n]{0,55}"
        r"\b(?:upi\s*)?pin\b|\bupi\b[^.!?\n]{0,55}\bpin\b"
        r"[^.!?\n]{0,35}\b(?:share|tell|send|enter|provide|reveal)\b",
        "The message asks for a UPI PIN or asks you to enter one at someone else's direction.",
        "A UPI PIN authorizes money leaving your account; it is never needed to receive a payment or refund.",
    ),
    _signal(
        "receive_money_pin", 48,
        r"\b(?:receive|get|accept)\b[^.!?\n]{0,45}\b(?:money|payment|refund)\b"
        r"[^.!?\n]{0,55}\b(?:upi\s*)?pin\b|\b(?:upi\s*)?pin\b"
        r"[^.!?\n]{0,55}\b(?:receive|get|accept)\b[^.!?\n]{0,45}\b(?:money|payment|refund)\b",
        "It claims you must enter a PIN to receive money.",
        "Entering a UPI PIN approves a debit, not a credit. Do not approve a collect request to receive money.",
    ),
    _signal(
        "bank_kyc_pressure", 24,
        r"\b(?:kyc|know your customer|bank account|account)\b[^.!?\n]{0,70}"
        r"\b(?:expire|expired|suspend|suspended|block|blocked|freeze|frozen|deactivat|update|verify|will close)\b"
        r"|\b(?:expire|expired|suspend|suspended|block|blocked|freeze|frozen|deactivat|will close)\b"
        r"[^.!?\n]{0,70}\b(?:kyc|bank account|account)\b",
        "It uses a KYC or account suspension/expiry warning.",
        "Scammers commonly create fear of losing account access to push people into opening a link or sharing credentials. Verify through your bank's official app or a number you find independently.",
    ),
    _signal(
        "bank_credential_request", 45,
        r"\b(?:bank|kyc|account)\b[^.!?\n]{0,70}"
        r"\b(?:otp|password|pin|cvv|card number|account number|aadhaar|aadhar)\b"
        r"|\b(?:otp|password|upi\s*pin|cvv|card number|aadhaar|aadhar)\b"
        r"[^.!?\n]{0,70}\b(?:bank|kyc|account|verify|update)\b",
        "A bank/KYC-themed message requests sensitive financial or identity details.",
        "Banks do not need your password, OTP, UPI PIN, or CVV over a message or call. Contact the bank using its official app or card number.",
    ),
    _signal(
        "payment_or_refund_fee", 30,
        r"\b(?:refund|cashback|reimbursement|release (?:your )?payment|receive (?:your )?money)\b"
        r"[^.!?\n]{0,65}\b(?:fee|pay|payment|transfer|deposit|processing charge|collect request)\b"
        r"|\b(?:fee|processing charge|pay|payment|transfer|deposit|collect request)\b"
        r"[^.!?\n]{0,65}\b(?:refund|cashback|reimbursement|release (?:your )?payment)\b",
        "It asks you to pay or approve a payment to receive a refund or money.",
        "A refund should not require you to pay an upfront fee or approve a collect request. Check the transaction directly in the official service or bank app.",
    ),
    _signal(
        "payment_pressure", 17,
        r"\b(?:pay|transfer|send|deposit|collect request|scan (?:this )?qr)\b"
        r"[^.!?\n]{0,50}\b(?:now|immediately|urgent|today|within \d+ minutes?|avoid (?:a )?(?:fine|block)|release|claim)\b"
        r"|\b(?:now|immediately|urgent|today|within \d+ minutes?)\b"
        r"[^.!?\n]{0,50}\b(?:pay|transfer|send|deposit|collect request)\b",
        "It combines a payment request with urgency or a threat of consequences.",
        "Urgency is a common pressure tactic. Pause and verify the request with the organization using contact details you find independently.",
    ),
    _signal(
        "remote_access", 40,
        r"\b(?:install|download|open|use)\b[^.!?\n]{0,50}"
        r"\b(?:anydesk|teamviewer|remote access|screen.?share|screen control|quick.?support|remote desktop)\b"
        r"|\b(?:anydesk|teamviewer|remote access|screen.?share|screen control|quick.?support|remote desktop)\b"
        r"[^.!?\n]{0,50}\b(?:install|download|connect|give|allow|share|access)\b",
        "It asks you to install remote-control software or share/control your screen.",
        "Remote access can let a stranger view your banking apps, read OTPs, or control your device. Do not install an app at an unsolicited caller's request.",
    ),
    _signal(
        "parcel_fee_or_failure", 22,
        r"\b(?:parcel|package|courier|delivery|shipment)\b[^.!?\n]{0,75}"
        r"\b(?:failed|held|undelivered|address|customs|fee|reschedule|pay|charge|clearance)\b"
        r"|\b(?:failed|held|undelivered|customs fee|delivery fee|reschedule delivery)\b"
        r"[^.!?\n]{0,75}\b(?:parcel|package|courier|delivery|shipment)\b",
        "It claims a parcel is held or undeliverable and asks for action or a fee.",
        "Fake delivery notices use small fees or address-update links to steal card details. Check tracking only in the courier's official app or website.",
    ),
    _signal(
        "impersonation", 18,
        r"\b(?:bank|rbi|reserve bank|income tax|customs|police|government|courier|delivery|customer care|support)\b"
        r"[^.!?\n]{0,55}\b(?:official|department|agent|officer|team|support)\b"
        r"|\b(?:official|department|agent|officer|customer care|support team)\b"
        r"[^.!?\n]{0,55}\b(?:bank|rbi|income tax|customs|police|government|courier)\b",
        "The sender claims to represent a bank, government body, or service provider.",
        "A name or logo in a message does not verify who sent it. Do not use the contact details or links in an unexpected message; find the official channel yourself.",
    ),
)

URL_PATTERN = re.compile(r"(?:(?:https?://)|(?:www\.))[\w.-]+(?:/[^\s<>]*)?", re.IGNORECASE)
SHORTENER_HOSTS = {"bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rb.gy", "shorturl.at"}
SUSPICIOUS_TLDS = {"zip", "mov", "click", "top", "xyz", "shop", "work", "rest"}

LINK_WARNING = "It includes a shortened, IP-address-based, or unusual-domain link."
LINK_EXPLANATION = "Unexpected links can lead to lookalike sign-in or payment pages. The link alone cannot prove fraud, but don't open it from the message; visit the service through its official app or type its address yourself."

GENERAL_ADVICE = {
    "high": [
        "Stop: do not share an OTP, UPI PIN, password, CVV, or screen access, and do not send money.",
        "Verify by opening the official bank/service app yourself or calling a number from its official website or your card.",
        "If you already paid or shared credentials, contact your bank immediately; in India call cybercrime helpline 1930.",
    ],
    "medium": [
        "Pause and verify the claim using the service's official app or contact details found independently.",
        "Do not open unexpected links, install remote-access apps, or approve a collect request to receive money.",
        "Never share OTPs, UPI PINs, passwords, or CVV. If money was lost in India, contact your bank and call 1930.",
    ],
    "low": [
        "No common scam indicators were detected, but this check cannot confirm a message is genuine.",
        "Verify unexpected payment, identity, or account requests through an official channel before acting.",
    ],
}


def _suspicious_link_warning(message: str) -> bool:
    for match in URL_PATTERN.finditer(message):
        raw_url = match.group(0).rstrip(".,!?;:)")
        parsed = urlparse(raw_url if "://" in raw_url else f"https://{raw_url}")
        host = (parsed.hostname or "").casefold().rstrip(".")
        if not host:
            continue
        labels = host.split(".")
        if (
            host in SHORTENER_HOSTS
            or re.fullmatch(r"\d{1,3}(?:\.\d{1,3}){3}", host)
            or (len(labels) > 1 and labels[-1] in SUSPICIOUS_TLDS)
            or host.startswith("xn--")
        ):
            return True
    return False


def analyze_message(message: str) -> dict:
    """Return a transparent, local heuristic assessment, not an AI verdict."""
    matched = [signal for signal in SIGNALS if signal.pattern.search(message)]
    warnings = [signal.warning for signal in matched]
    explanations = [signal.explanation for signal in matched]
    raw_score = sum(signal.weight for signal in matched)

    if _suspicious_link_warning(message):
        warnings.append(LINK_WARNING)
        explanations.append(LINK_EXPLANATION)
        raw_score += 24

    # A payment/parcel/bank impersonation combined with a link is riskier than
    # either cue alone. Cap at 100 so the displayed score remains interpretable.
    if warnings and URL_PATTERN.search(message) and any(
        signal.key in {"bank_kyc_pressure", "bank_credential_request", "payment_or_refund_fee", "payment_pressure", "parcel_fee_or_failure", "impersonation"}
        for signal in matched
    ):
        raw_score += 12

    score = min(raw_score, 100)
    risk_level = "high" if score >= 45 else "medium" if score >= 20 else "low"
    if explanations:
        explanation = " ".join(explanations)
    else:
        explanation = "No specific request for credentials, urgent payment, remote access, or suspicious link was detected. This is not proof that the message is safe."

    return {
        "risk_level": risk_level,
        "score": score,
        "indicators": warnings,
        "explanation": explanation,
        "advice": GENERAL_ADVICE[risk_level].copy(),
    }
