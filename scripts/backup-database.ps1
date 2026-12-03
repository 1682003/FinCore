$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

New-Item -ItemType Directory -Force .\backups | Out-Null

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$backup = "fincore_backup_$stamp.sql"

docker exec fincore-postgres pg_dump -U fincore_app -d fincore -f "/tmp/$backup"
if ($LASTEXITCODE -ne 0) { throw "Database backup failed." }

docker cp "fincore-postgres:/tmp/$backup" ".\backups\$backup"
if ($LASTEXITCODE -ne 0) { throw "Backup copy failed." }

$file = Get-Item ".\backups\$backup"
Write-Host "Backup completed: $($file.FullName)" -ForegroundColor Green
Write-Host "Size: $($file.Length) bytes"
