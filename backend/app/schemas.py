from __future__ import annotations

from datetime import datetime, timezone

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CheckCreate(BaseModel):
    message: str = Field(min_length=5, max_length=5000)

    @field_validator("message")
    @classmethod
    def message_must_contain_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 5:
            raise ValueError("Please enter at least 5 non-space characters.")
        return cleaned


class CheckResponse(BaseModel):
    id: int
    message: str
    risk_level: str
    score: int
    indicators: list[str]
    explanation: str
    advice: list[str]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @classmethod
    def from_record(cls, record):
        indicators = record.indicators_json
        import json
        decoded_indicators = json.loads(indicators)
        risk_level = record.risk_level
        if decoded_indicators:
            explanation = " ".join(decoded_indicators)
        else:
            explanation = "No specific request for credentials, urgent payment, remote access, or suspicious link was detected. This is not proof that the message is safe."
        return cls(
            id=record.id,
            message=record.message,
            risk_level=risk_level,
            score=record.score,
            indicators=decoded_indicators,
            explanation=explanation,
            advice=json.loads(record.advice_json),
            created_at=record.created_at or datetime.now(timezone.utc),
        )


class CheckList(BaseModel):
    items: list[CheckResponse]
