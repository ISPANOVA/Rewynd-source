# Rewynd - publish the website only (no app build, no reinstall).
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Start-Transcript -Path (Join-Path $Root 'site-log.txt') -Force | Out-Null
Write-Host "[1] Website (Cloudflare)" -ForegroundColor Yellow
Push-Location (Join-Path $Root 'cloud')
& npx --yes wrangler@latest deploy 2>&1 | Out-Host
$ok = $LASTEXITCODE -eq 0
Pop-Location
if ($ok) { Write-Host "    OK  site published" -ForegroundColor Green } else { Write-Host "    !!  site publish failed" -ForegroundColor Red }
Stop-Transcript | Out-Null
Start-Sleep -Seconds 3
