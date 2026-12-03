from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(
    title="FinCore Risk Analytics API",
    description="Synthetic financial transaction risk analysis service",
    version="1.0.0"
)


class TransactionRiskRequest(BaseModel):
    amount: float = Field(gt=0)
    currency: str = Field(min_length=3, max_length=3)
    transaction_count: int = Field(ge=0)
    account_age_days: int = Field(ge=0)


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "FinCore Risk Analytics"
    }


@app.post("/api/v1/risk/evaluate")
def evaluate_risk(transaction: TransactionRiskRequest):
    score = 0

    if transaction.amount > 50000:
        score += 40

    if transaction.transaction_count > 10:
        score += 30

    if transaction.account_age_days < 7:
        score += 30

    if score >= 60:
        level = "HIGH"
    elif score >= 30:
        level = "MEDIUM"
    else:
        level = "LOW"

    return {
        "risk_score": score,
        "risk_level": level,
        "requires_review": level == "HIGH"
    }