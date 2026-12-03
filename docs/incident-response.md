# FinCore Incident Response and Recovery

## System Components
- Next.js frontend: port 3000
- Express API: port 4000
- PostgreSQL database: internal port 5432
- Redis cache: internal port 6379
- Python risk service: port 8000

## Initial Detection
1. Run `docker compose ps`.
2. Run `.\scripts\health-check.ps1`.
3. Inspect logs using `docker compose logs --tail=100`.
4. Check API database readiness at `/health/ready`.

## Service Recovery
Restart an unhealthy application service:
- API: `docker compose restart api`
- Frontend: `docker compose restart web`
- Risk service: `docker compose restart risk`

Verify recovery:
`.\scripts\health-check.ps1`

## Database Backup
Run:
`.\scripts\backup-database.ps1`

Backups are stored in the local `backups` directory.
Keep backups outside the application host for stronger disaster recovery.

## Database Restore
1. Stop application writes before a production restore.
2. Preserve the current database and backup files.
3. Restore into a separate database first when possible.
4. Verify tables, migrations, and critical records.
5. Only perform a production restore after authorization and validation.

## Security
- Never commit `.env` or database credentials.
- Never run `docker compose down -v` during routine recovery.
- Restrict access to backup files.
- Rotate credentials if compromise is suspected.
- Record incident time, symptoms, actions, and recovery result.

## Current Recovery Test
A PostgreSQL SQL backup was created and restored into a temporary database.
The restored database contained 11 tables.
The temporary test database was removed after verification.
