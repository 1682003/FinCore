# FinCore Architecture

## Services

- Web: Next.js frontend
- API: Express REST API
- Database: PostgreSQL
- ORM: Prisma
- Cache and queue infrastructure: Redis
- Risk analytics: Python FastAPI

## Security

- JWT authentication
- Password hashing
- Role-based authorization
- Environment-based configuration
- Idempotency support for transfers

## Financial Integrity

- Transactional wallet updates
- Double-entry ledger records
- Transfer history
- Synthetic INR balances

## Testing

- API smoke tests: scripts/smoke-test.ps1
- Risk service tests: services/risk/tests
- TypeScript compilation: npm run build

All transactions use synthetic data. No real funds are processed.
