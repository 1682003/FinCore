$ErrorActionPreference = "Stop"

$checks = @(
    @{ Name = "API"; Url = "http://localhost:4000/health" },
    @{ Name = "API Database Readiness"; Url = "http://localhost:4000/health/ready" },
    @{ Name = "Frontend"; Url = "http://localhost:3000" },
    @{ Name = "Risk Service"; Url = "http://localhost:8000/health" }
)

$failed = 0

foreach ($check in $checks) {
    try {
        $response = Invoke-WebRequest -Uri $check.Url -UseBasicParsing -TimeoutSec 10
        if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 300) {
            Write-Host "[PASS] $($check.Name) - HTTP $($response.StatusCode)" -ForegroundColor Green
        } else {
            Write-Host "[FAIL] $($check.Name)" -ForegroundColor Red
            $failed++
        }
    } catch {
        Write-Host "[FAIL] $($check.Name): $($_.Exception.Message)" -ForegroundColor Red
        $failed++
    }
}

if ($failed -gt 0) {
    throw "$failed health check(s) failed."
}

Write-Host "`nALL SERVICE HEALTH CHECKS PASSED." -ForegroundColor Green
