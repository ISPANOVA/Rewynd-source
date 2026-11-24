# Qumrh - publish an update to every user (builds, uploads to GitHub Releases if possible, notifies the update server)
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
$App = Join-Path $Root 'app'
$pkgPath = Join-Path $App 'package.json'
$pkg = Get-Content $pkgPath -Raw
$cur = [regex]::Match($pkg, '"version":\s*"(\d+)\.(\d+)\.(\d+)"')
$suggest = "$($cur.Groups[1].Value).$($cur.Groups[2].Value).$([int]$cur.Groups[3].Value + 1)"
$cloud = (Get-Content (Join-Path $App 'config.json') -Raw | ConvertFrom-Json).cloudUrl
$pw = (Get-Content (Join-Path $Root 'ADMIN-PASSWORD.txt') -Raw).Trim().Split("`n")[0].Trim()

Write-Host "Current version: $($cur.Groups[1].Value).$($cur.Groups[2].Value).$($cur.Groups[3].Value)" -ForegroundColor Yellow
$ver = Read-Host "New version [$suggest]"; if (-not $ver) { $ver = $suggest }
$notesEn = Read-Host 'What changed? (English, one line - use | for new lines)'
$notesAr = Read-Host 'What changed? (Arabic - leave empty to reuse English)'
if (-not $notesAr) { $notesAr = $notesEn }
$mand = (Read-Host 'Mandatory update? (y/N)') -eq 'y'

$pkg = [regex]::Replace($pkg, '"version":\s*"[^"]+"', "`"version`": `"$ver`"", 1)
[IO.File]::WriteAllText($pkgPath, $pkg)

$Out = Join-Path $Root 'dist'
try { if (Test-Path (Join-Path $Out 'win-unpacked')) { Remove-Item (Join-Path $Out 'win-unpacked') -Recurse -Force -ErrorAction Stop } }
catch { $Out = Join-Path $Root ('dist\build-' + (Get-Date -Format 'MMddHHmmss')) }
Push-Location $App
& npx electron-builder --win nsis --x64 "-c.directories.output=$Out"
Pop-Location
$file = Join-Path $Out "Qumrh-Setup-$ver.exe"
& (Join-Path $PSScriptRoot 'patch.ps1') -Root $Root -Out $Out
$patchFile = Join-Path $Out "Qumrh-Patch-$ver.zip"
if (-not (Test-Path $file)) { Write-Host 'Build failed.' -ForegroundColor Red; exit 1 }

$cfgPath = Join-Path $PSScriptRoot 'publish.json'
$repo = ''
if (Test-Path $cfgPath) { $repo = (Get-Content $cfgPath -Raw | ConvertFrom-Json).repo }
if (-not $repo) { $repo = Read-Host 'GitHub repo for releases (e.g. ISPANOVA/rewynd)'; [IO.File]::WriteAllText($cfgPath, (@{ repo = $repo } | ConvertTo-Json)) }

$url = ''; $patchUrl = ''
$gh = Get-Command gh -ErrorAction SilentlyContinue
if ($gh) {
  $assets = @($file); if (Test-Path $patchFile) { $assets += $patchFile }
  & gh release create "v$ver" @assets --repo $repo --title "Qumrh $ver" --notes ($notesEn -replace '\|', "`n")
  if ($LASTEXITCODE -eq 0) { $url = "https://github.com/$repo/releases/download/v$ver/Qumrh-Setup-$ver.exe"; if (Test-Path $patchFile) { $patchUrl = "https://github.com/$repo/releases/download/v$ver/Qumrh-Patch-$ver.zip" } }
}
if (-not $url) {
  Write-Host 'Upload the installer to a new GitHub release (the page and the file location are opening now).' -ForegroundColor Yellow
  Start-Process "https://github.com/$repo/releases/new?tag=v$ver&title=Qumrh%20$ver"
  Start-Process explorer.exe "/select,`"$file`""
  $url = Read-Host 'Paste the download link of the uploaded .exe'
  $patchUrl = Read-Host 'Paste the link of the uploaded Qumrh-Patch .zip (small update; Enter to skip)'
}

$body = @{ version = $ver; url = $url; patch = $patchUrl; mandatory = $mand; notes_en = ($notesEn -replace '\|', "`n"); notes_ar = ($notesAr -replace '\|', "`n") } | ConvertTo-Json
try {
  Invoke-RestMethod -Method Post -Uri "$cloud/api/admin/update" -Headers @{ 'x-admin-key' = $pw } -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) | Out-Null
  Write-Host "Published $ver - every Qumrh will offer it (mandatory: $mand)." -ForegroundColor Green
} catch { Write-Host "Could not notify the update server: $($_.Exception.Message). Publish it from $cloud/admin.html instead." -ForegroundColor Red }
Read-Host 'Press Enter to close'
