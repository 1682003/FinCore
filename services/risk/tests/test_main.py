from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"

def test_low_risk():
    response = client.post("/api/v1/risk/evaluate", json={
        "amount": "1000.00",
        "currency": "INR",
        "transaction_count": 1,
        "account_age_days": 100
    })
    assert response.status_code == 200
    assert response.json()["risk_level"] == "LOW"

def test_high_risk():
    response = client.post("/api/v1/risk/evaluate", json={
        "amount": "60000.00",
        "currency": "INR",
        "transaction_count": 15,
        "account_age_days": 2
    })
    assert response.status_code == 200
    assert response.json()["risk_score"] == 100
    assert response.json()["requires_review"] is True

def test_decimal_calculation():
    response = client.post("/api/v1/finance/calculate", json={
        "amount": "100.10",
        "fee_percentage": "2.50"
    })
    assert response.status_code == 200
    data = response.json()
    assert data["fee"] == "2.50"
    assert data["total"] == "102.60"

def test_invalid_amount():
    response = client.post("/api/v1/risk/evaluate", json={
        "amount": "-100",
        "currency": "INR",
        "transaction_count": 1,
        "account_age_days": 100
    })
    assert response.status_code == 422

def test_unsupported_currency():
    response = client.post("/api/v1/risk/evaluate", json={
        "amount": "1000",
        "currency": "USD",
        "transaction_count": 1,
        "account_age_days": 100
    })
    assert response.status_code == 422
