$ErrorActionPreference = "Stop"
$base = "http://localhost:4000"

Write-Host "`n1. API health"
$health = Invoke-RestMethod "$base/health"
if ($health.status -ne "healthy") { throw "Health check failed" }
Write-Host "PASS"

Write-Host "`n2. Database readiness"
$ready = Invoke-RestMethod "$base/health/ready"
if ($ready.database -ne "connected") { throw "Database unavailable" }
Write-Host "PASS"

Write-Host "`n3. API information"
$info = Invoke-RestMethod "$base/api/v1"
if ($info.name -ne "FinCore Financial Platform") { throw "API info failed" }
Write-Host "PASS"

Write-Host "`n4. Customer login"
$body = @{
    email = "demo2.customer@fincore.test"
    password = "DemoPassword456!"
} | ConvertTo-Json

$login = Invoke-RestMethod "$base/api/v1/auth/login" `
    -Method POST -ContentType "application/json" -Body $body

if (!$login.accessToken) { throw "Login failed" }
$headers = @{ Authorization = "Bearer $($login.accessToken)" }
Write-Host "PASS"

Write-Host "`n5. Wallet retrieval"
$wallets = Invoke-RestMethod "$base/api/v1/wallets" -Headers $headers
if (!$wallets.wallets) { throw "Wallet retrieval failed" }
Write-Host "PASS"

Write-Host "`n6. Beneficiary retrieval"
$beneficiaries = Invoke-RestMethod "$base/api/v1/beneficiaries" -Headers $headers
if ($null -eq $beneficiaries.beneficiaries) { throw "Beneficiary retrieval failed" }
Write-Host "PASS"

Write-Host "`n7. Transfer history"
$transfers = Invoke-RestMethod "$base/api/v1/transfers" -Headers $headers
if ($null -eq $transfers.transfers) { throw "Transfer retrieval failed" }
Write-Host "PASS"

Write-Host "`n8. Ledger retrieval"
$ledger = Invoke-RestMethod "$base/api/v1/ledger/entries" -Headers $headers
if ($null -eq $ledger.entries) { throw "Ledger retrieval failed" }
Write-Host "PASS"

Write-Host "`n9. Unauthorized access rejection"
try {
    Invoke-RestMethod "$base/api/v1/wallets"
    throw "Unauthenticated request was incorrectly accepted"
}
catch {
    if ($_.Exception.Response.StatusCode.value__ -ne 401) { throw }
}
Write-Host "PASS"

Write-Host "`nALL SMOKE TESTS PASSED"
