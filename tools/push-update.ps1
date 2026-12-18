# Qumrh - puts the newest setup (dist\Qumrh-Setup-<version>.exe) on our own storage, so the update can be published
# with the link https://qumrh.com/dl/Qumrh-Setup-<version>.exe (the small update inside it is served by /api/patch).
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Start-Transcript -Path (Join-Path $Root 'push-update-log.txt') -Force | Out-Null
$ver = [regex]::Match((Get-Content (Join-Path $Root 'app\package.json') -Raw), '"version":\s*"([^"]+)"').Groups[1].Value
$name = "Qumrh-Setup-$ver.exe"
$file = Join-Path $Root "dist\$name"
if (-not (Test-Path $file)) { Write-Host "    !!  $name not found in dist (run UPDATE.bat first)" -ForegroundColor Red; Stop-Transcript | Out-Null; Start-Sleep -Seconds 8; exit 1 }
Write-Host "uploading $name ($([math]::Round((Get-Item $file).Length / 1MB, 1)) MB)" -ForegroundColor Yellow
Push-Location (Join-Path $Root 'cloud')
& npx --yes wrangler@latest r2 object put "rewynd-clips/dl/$name" --file "$file" --content-type 'application/octet-stream' --remote 2>&1 | Out-Host
$ok = $LASTEXITCODE -eq 0
Pop-Location
$url = "https://qumrh.com/dl/$name"
if ($ok) {
  try { $h = Invoke-WebRequest -Method Head -Uri $url -UseBasicParsing; Write-Host "    OK  online: $url ($($h.Headers['Content-Length']) bytes)" -ForegroundColor Green }
  catch { Write-Host "    !!  uploaded, but $url does not answer yet: $($_.Exception.Message)" -ForegroundColor DarkYellow }
  Set-Content -Path (Join-Path $Root 'dist\update-url.txt') -Value $url -Encoding UTF8
} else { Write-Host "    !!  upload failed" -ForegroundColor Red }
Stop-Transcript | Out-Null
Start-Sleep -Seconds 3
