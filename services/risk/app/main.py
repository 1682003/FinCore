from decimal import Decimal
from fastapi import FastAPI
from pydantic import BaseModel, Field, field_validator

app = FastAPI(
    title="FinCore Risk Analytics API",
    description="Synthetic financial transaction risk analysis",
    version="1.1.0"
)

class TransactionRiskRequest(BaseModel):
    amount: Decimal = Field(gt=Decimal("0"), max_digits=18, decimal_places=2)
    currency: str = Field(min_length=3, max_length=3)
    transaction_count: int = Field(ge=0)
    account_age_days: int = Field(ge=0)

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, value):
        value = value.upper()
        if value != "INR":
            raise ValueError("Only INR is currently supported")
        return value

class FinancialCalculationRequest(BaseModel):
    amount: Decimal = Field(gt=Decimal("0"), max_digits=18, decimal_places=2)
    fee_percentage: Decimal = Field(ge=0, le=100)
    
@app.get("/health")
def health():
    return {"status": "healthy", "service": "FinCore Risk Analytics"}

@app.post("/api/v1/risk/evaluate")
def evaluate_risk(transaction: TransactionRiskRequest):
    score = 0

    if transaction.amount > Decimal("50000"):
        score += 40
    if transaction.transaction_count > 10:
        score += 30
    if transaction.account_age_days < 7:
        score += 30

    level = "HIGH" if score >= 60 else "MEDIUM" if score >= 30 else "LOW"

    return {
        "risk_score": score,
        "risk_level": level,
        "requires_review": level == "HIGH"
    }

@app.post("/api/v1/finance/calculate")
def calculate_financial_amount(data: FinancialCalculationRequest):
    fee = (data.amount * data.fee_percentage / Decimal("100")).quantize(Decimal("0.01"))
    total = data.amount + fee

    return {
        "amount": str(data.amount),
        "fee_percentage": str(data.fee_percentage),
        "fee": str(fee),
        "total": str(total),
        "currency": "INR"
    }
