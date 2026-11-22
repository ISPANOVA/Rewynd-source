# Rewynd - build the Microsoft Store package (MSIX/APPX). The Store signs it; nothing to sign here.
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
$App = Join-Path $Root 'app'
Start-Transcript -Path (Join-Path $Root 'msix-log.txt') -Force | Out-Null
$cfg = Get-Content (Join-Path $PSScriptRoot 'store.json') -Raw | ConvertFrom-Json
$test = ($cfg.identityName -like 'PUT-*') -or ($cfg.publisher -like 'PUT-*')
if ($test) {
  Write-Host "!! store.json is not filled yet - building a TEST package (CN=RewyndTest). Do not upload it to the Store." -ForegroundColor DarkYellow
  $id = 'Rewynd.Test'; $pub = 'CN=RewyndTest'; $pubName = 'Rewynd'
} else { $id = $cfg.identityName; $pub = $cfg.publisher; $pubName = $cfg.publisherDisplayName }
Write-Host "[1] Building Store package  ($id)" -ForegroundColor Yellow
Push-Location $App
& npx electron-builder --win appx --x64 "-c.appx.identityName=$id" "-c.appx.publisher=$pub" "-c.appx.publisherDisplayName=$pubName"
Pop-Location
$pkg = Get-ChildItem (Join-Path $Root 'dist') -Filter 'Rewynd-*.appx' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($pkg) {
  $store = Join-Path $Root 'store'; New-Item -ItemType Directory -Force -Path $store | Out-Null
  $out = Join-Path $store ($pkg.BaseName + $(if ($test) { '-TEST' } else { '' }) + '.msix')
  Copy-Item $pkg.FullName $out -Force
  Write-Host "    OK  package ready: $out" -ForegroundColor Green
} else { Write-Host "    !!  no package was made - see the lines above" -ForegroundColor Red }
Stop-Transcript | Out-Null
Write-Host "DONE - this window closes in 15 seconds." -ForegroundColor Green
Start-Sleep 15
