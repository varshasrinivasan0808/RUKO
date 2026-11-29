from fastapi.testclient import TestClient

from app.main import app
from app.risk_engine import analyze_message

client = TestClient(app)


def test_health_includes_database_status():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["database"] == "ok"


def test_high_risk_check_is_saved_and_listed():
    created = client.post("/api/v1/checks", json={"message": "Your bank account will be blocked today. Share your OTP now."})
    assert created.status_code == 201
    body = created.json()
    assert body["risk_level"] == "high"
    assert body["score"] >= 45
    assert body["indicators"]
    listing = client.get("/api/v1/checks?limit=5")
    assert listing.status_code == 200
    assert any(item["id"] == body["id"] for item in listing.json()["items"])


def test_input_is_validated():
    assert client.post("/api/v1/checks", json={"message": "no"}).status_code == 422
    assert client.post("/api/v1/checks", json={"message": "     "}).status_code == 422


def test_risk_engine_does_not_overstate_plain_messages():
    result = analyze_message("See you at the market tomorrow")
    assert result["risk_level"] == "low"
    assert result["score"] == 0
