# The key that lets Qumrh's server send activation codes (Resend, free plan). It is typed here hidden, tested with one mail to
# Resend's own test address, then goes straight into Cloudflare: never shown, never written to a file.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$cloud = Join-Path (Split-Path $PSScriptRoot -Parent) 'cloud'
Write-Host ''
Write-Host '  ==== Qumrh - activation mail key ===='
Write-Host '  1. In the page that opens now: "Create API key", name it Qumrh, permission "Sending access", then Add.'
Write-Host '  2. Copy the key (it starts with re_), come back here, right-click to paste, then press Enter.'
Write-Host '     Nothing shows while you paste. That is normal.'
Write-Host ''
Start-Process 'https://resend.com/api-keys'
$s = Read-Host '  Key' -AsSecureString
$b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
try { $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b).Trim() } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
if ($key -notmatch '^re_[A-Za-z0-9_\-]{10,}$') { Write-Host '  !! That is not a Resend key (it starts with re_). Nothing was saved.'; exit 1 }
Write-Host '  Testing the key...'
try {
  $body = @{ from = 'Qumrh <account@qumrh.com>'; to = @('delivered@resend.dev'); subject = 'Qumrh key test'; text = 'Qumrh key test' } | ConvertTo-Json
  $null = Invoke-RestMethod -Method Post -Uri 'https://api.resend.com/emails' -Headers @{ Authorization = "Bearer $key" } -ContentType 'application/json' -Body $body -UserAgent 'Qumrh'
} catch {
  $code = 0; try { $code = [int]$_.Exception.Response.StatusCode } catch {}
  if ($code -eq 401) { Write-Host '  !! Resend does not know this key. Copy it again.' }
  elseif ($code -eq 403) { Write-Host '  !! qumrh.com is not verified in Resend yet. Try again after it says "Verified".' }
  elseif ($code -eq 429) { Write-Host '  !! Today''s free mails are used up. Try again tomorrow.' }
  else { Write-Host "  !! Resend did not take the test mail ($code). Nothing was saved." }
  exit 1
}
Write-Host '  OK  The key works.'
Push-Location $cloud
$ErrorActionPreference = 'Continue'
# (in a UTF-8 window PowerShell puts an invisible mark in front of what it hands over: plain text without it)
try { [Console]::InputEncoding = New-Object Text.UTF8Encoding $false } catch {}
$OutputEncoding = New-Object Text.UTF8Encoding $false
$ok = $false
try {
  for ($i = 1; $i -le 5 -and -not $ok; $i++) {
    if ($i -gt 1) { Write-Host "  Trying again ($i of 5)..."; Start-Sleep -Seconds 8 }
    $key | cmd /c 'npx --yes wrangler@latest secret put RESEND_API_KEY'
    $ok = $LASTEXITCODE -eq 0
  }
} finally { Pop-Location; $key = $null }
if (-not $ok) { Write-Host '  !! Not saved.'; exit 1 }
Write-Host ''
Write-Host '  OK  Saved. Activation is on for your own account only.'
Write-Host '  To turn it on for everyone: Qumrh - control panel - Announcements - Account activation.'
