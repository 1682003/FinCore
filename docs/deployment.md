# FinCore Deployment Guide

## Architecture
- Frontend: Next.js, React and TypeScript
- Backend: Express and TypeScript
- Database: PostgreSQL 17
- Cache: Redis 7
- Risk service: Python FastAPI
- ORM: Prisma
- CI/CD: GitHub Actions

## Environment Configuration

Required environment variables:
- FINCORE_DB_PASSWORD
- DATABASE_URL
- REDIS_URL
- JWT_SECRET
- PAYMENT_WEBHOOK_SECRET

Keep all secrets in environment variables.
Never commit .env files to GitHub.

## Local Infrastructure

Start PostgreSQL and Redis using Docker Compose:
docker compose up -d postgres redis

Check container health:
docker compose ps

## Backend Setup

Navigate to apps/api.

Install dependencies:
npm ci

Generate Prisma client:
npx prisma generate

Apply existing migrations:
npx prisma migrate deploy

Run tests:
npm test

Build:
npm run build

Start production API:
npm start

## Frontend Setup

Navigate to apps/web.

Install dependencies:
npm ci

Build:
npm run build

Start:
npm start

## Risk Service Setup

Navigate to services/risk.

Install dependencies:
python -m pip install -r requirements.txt

Run tests:
python -m pytest -q

Start service:
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000

## Health Checks

API health endpoint: /health
API readiness endpoint: /health/ready

## Database Safety

- Back up PostgreSQL before migrations.
- Use prisma migrate deploy in production.
- Never use migration reset commands against production.
- Never delete persistent database volumes during routine deployment.

## Financial Safety

FinCore currently uses synthetic assessment data.
Do not process real customer funds without provider-specific payment verification,
security review, reconciliation and operational controls.
