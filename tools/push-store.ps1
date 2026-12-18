# Qumrh - puts the Store package and the Store pictures where the Partner Center page can pick them up (Cloudflare R2,
# a random folder nobody can guess). The addresses are written to store\pkg-urls.txt.
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Start-Transcript -Path (Join-Path $Root 'push-store-log.txt') -Force | Out-Null
$Store = Join-Path $Root 'store'
$id = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ })
$files = @(Get-ChildItem (Join-Path $Store 'Qumrh-*.msix') | Where-Object { $_.Name -notmatch 'TEST' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1)
$files += Get-ChildItem (Join-Path $Store 'screens\*.png')
$urls = @()
Push-Location (Join-Path $Root 'cloud')
foreach ($f in $files) {
  Write-Host "uploading $($f.Name) ($([math]::Round($f.Length / 1MB, 1)) MB)" -ForegroundColor Yellow
  & npx --yes wrangler@latest r2 object put "rewynd-clips/pkg/$id/$($f.Name)" --file "$($f.FullName)" --remote 2>&1 | Out-Host
  if ($LASTEXITCODE -eq 0) { $urls += "https://qumrh.com/pkg/$id/$($f.Name)"; Write-Host "    OK  $($f.Name)" -ForegroundColor Green } else { Write-Host "    !!  $($f.Name) failed" -ForegroundColor Red }
}
Pop-Location
$urls | Set-Content -Path (Join-Path $Store 'pkg-urls.txt') -Encoding UTF8
Write-Host "    OK  done: $($urls.Count) files" -ForegroundColor Green
Stop-Transcript | Out-Null
Start-Sleep -Seconds 3
