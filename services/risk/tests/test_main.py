from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_low_risk_transaction():
    response = client.post(
        "/api/v1/risk/evaluate",
        json={
            "amount": 1000,
            "currency": "INR",
            "transaction_count": 2,
            "account_age_days": 100
        }
    )

    assert response.status_code == 200
    assert response.json()["risk_level"] == "LOW"


def test_high_risk_transaction():
    response = client.post(
        "/api/v1/risk/evaluate",
        json={
            "amount": 100000,
            "currency": "INR",
            "transaction_count": 15,
            "account_age_days": 2
        }
    )

    assert response.status_code == 200
    assert response.json()["risk_level"] == "HIGH"