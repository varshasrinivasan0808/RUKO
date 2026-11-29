import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import database, main


@pytest.fixture
def client(monkeypatch):
    """Run each test with an isolated in-memory database and app lifespan."""
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    test_session = sessionmaker(
        bind=test_engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )
    monkeypatch.setattr(database, "SessionLocal", test_session)
    monkeypatch.setattr(main, "engine", test_engine)

    # Entering TestClient as a context manager is required to exercise startup
    # and shutdown, including the production schema-initialization lifespan.
    with TestClient(main.app) as test_client:
        yield test_client

    test_engine.dispose()


def test_health_includes_database_status(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "ruko-api",
        "database": "ok",
    }


def test_versioned_health_is_available(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["database"] == "ok"


def test_high_risk_check_is_saved_and_listed(client):
    created = client.post(
        "/api/v1/checks",
        json={"message": "Your bank account will be blocked today. Share your OTP now."},
    )
    assert created.status_code == 201
    body = created.json()
    assert body["risk_level"] == "high"
    assert body["score"] >= 45
    assert body["indicators"]
    assert body["advice"]

    # This is a separate HTTP request/session, so the assertion verifies that
    # the saved record can be read back through the API, not just returned.
    listing = client.get("/api/v1/checks?limit=5")
    assert listing.status_code == 200
    assert any(item["id"] == body["id"] for item in listing.json()["items"])


def test_input_is_validated(client):
    assert client.post("/api/v1/checks", json={"message": "no"}).status_code == 422
    assert client.post("/api/v1/checks", json={"message": "     "}).status_code == 422
    assert client.post("/api/v1/checks", json={"message": "x" * 5001}).status_code == 422


def test_check_list_limit_is_validated(client):
    assert client.get("/api/v1/checks?limit=0").status_code == 422
    assert client.get("/api/v1/checks?limit=51").status_code == 422


def test_risk_engine_does_not_overstate_plain_messages():
    from app.risk_engine import analyze_message

    result = analyze_message("See you at the market tomorrow")
    assert result["risk_level"] == "low"
    assert result["score"] == 0
