# The key that lets Qumrh's server send phone notices (Firebase). It goes from the file Google gives straight into Cloudflare:
# it is never shown, never copied into this folder, and the file can be deleted at the end.
$ErrorActionPreference = 'Stop'
$cloud = Join-Path (Split-Path $PSScriptRoot -Parent) 'cloud'
$places = @((New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path, [Environment]::GetFolderPath('Desktop')) | Where-Object { $_ -and (Test-Path $_) }
function Find-Key {
  Get-ChildItem -Path $places -Filter 'qumrh-app-*.json' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Where-Object {
    try { $j = Get-Content -LiteralPath $_.FullName -Raw | ConvertFrom-Json; $j.type -eq 'service_account' -and $j.project_id -eq 'qumrh-app' -and $j.private_key } catch { $false }
  } | Select-Object -First 1
}
Write-Host ''
Write-Host '  ==== Qumrh - phone notices key ===='
$f = Find-Key
if (-not $f) {
  Write-Host '  1. In the page that opens now, press "Generate new private key", then "Generate key".'
  Write-Host '  2. Leave the file in Downloads. This window sees it by itself.'
  Start-Process 'https://console.firebase.google.com/project/qumrh-app/settings/serviceaccounts/adminsdk'
  $end = (Get-Date).AddMinutes(15)
  while (-not $f -and (Get-Date) -lt $end) { Start-Sleep -Seconds 2; $f = Find-Key }
}
if (-not $f) { Write-Host '  !! No key file was found.'; exit 1 }
Write-Host "  Found: $($f.Name)"
Push-Location $cloud
# Cloudflare sometimes answers "modified concurrently, try again" (11024): so it is tried again, up to 5 times
$ok = $false
try {
  for ($i = 1; $i -le 5 -and -not $ok; $i++) {
    if ($i -gt 1) { Write-Host "  Trying again ($i of 5)..."; Start-Sleep -Seconds 8 }
    cmd /c "type ""$($f.FullName)"" | npx --yes wrangler@latest secret put FCM_KEY"
    $ok = $LASTEXITCODE -eq 0
  }
} finally { Pop-Location }
if (-not $ok) { Write-Host '  !! Not saved.'; exit 1 }
Write-Host ''
Write-Host '  OK  Key saved. Phone notices are on.'
$a = Read-Host '  The file is not needed any more. Delete it from this PC? (Y/N)'
if ($a -match '^[yY]') { Remove-Item -LiteralPath $f.FullName; Write-Host '  OK  Deleted.' }
