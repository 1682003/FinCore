# FinCore

Synthetic digital wallet and financial ledger platform.

## Technology Stack
- Next.js, React, TypeScript, Tailwind CSS
- Express REST API
- PostgreSQL and Prisma ORM
- Redis
- Python FastAPI
- Docker Compose

## Backend Setup
1. Open PowerShell.
2. Navigate to apps/api.
3. Run npm install.
4. Run npm run dev.

## API Endpoints
- GET /health
- GET /health/ready
- POST /api/v1/customers/register
- POST /api/v1/auth/login
- GET /api/v1/auth/me
- GET /api/v1/wallets
- GET /api/v1/wallets/:id
- GET /api/v1/beneficiaries
- POST /api/v1/beneficiaries
- DELETE /api/v1/beneficiaries/:id
- POST /api/v1/transfers
- GET /api/v1/transfers
- GET /api/v1/ledger/entries

## Security
- JWT authentication
- Role-based access control
- Password hashing
- Idempotent transfer requests
- Environment variables for secrets

## Testing
Run API build and automated tests before deployment.

All financial activity is synthetic and for assessment/testing only.
