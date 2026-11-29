# Qumrh - make the small update (patch) from the build in dist\win-unpacked:
#   the app itself + Qumrh's own small programs, and manifest.json with the fingerprint of every other file.
# Called by UPDATE.bat / PUBLISH-UPDATE.bat after the installer is built. Output: <build folder>\Qumrh-Patch-<version>.zip
param([string]$Root = (Split-Path -Parent $PSScriptRoot), [string]$Out = '')
if (-not $Out) { $Out = Join-Path $Root 'dist' }
$ErrorActionPreference = 'Stop'
$wu = Join-Path $Out 'win-unpacked'
if (-not (Test-Path $wu)) { Write-Host '    !!  no build to make a small update from' -ForegroundColor DarkYellow; return }
$ver = (Get-Content (Join-Path $Root 'app\package.json') -Raw | ConvertFrom-Json).version
function IsPatched($rel) { return ($rel -eq 'resources/app.asar') -or ($rel -match '^resources/bin/(rewynd|qumrh)-[a-z]+\.exe$') -or ($rel -match '^resources/obs/bin/64bit/(rewynd|qumrh)-record\.exe$') }
function IsSkipped($rel) { return (IsPatched $rel) -or (($rel -match '^[^/]+\.exe$') -and ($rel -ne 'elevate.exe')) -or ($rel -match '^uninstall ') }
$lines = New-Object System.Collections.Generic.List[string]
$files = New-Object System.Collections.Generic.List[string]
foreach ($f in Get-ChildItem -LiteralPath $wu -Recurse -File -Force) {
  # the path after ...\win-unpacked\ (works whether the folder was given by its long or its short 8.3 name)
  $full = $f.FullName; $cut = $full.ToLowerInvariant().IndexOf('\win-unpacked\') + '\win-unpacked\'.Length
  $relRaw = $full.Substring($cut)
  $rel = $relRaw.Replace('\', '/').ToLowerInvariant()
  if (IsPatched $rel) { $files.Add($relRaw) }
  if (-not (IsSkipped $rel)) { $lines.Add("$rel|$($f.Length)") }
}
$arr = $lines.ToArray(); [Array]::Sort($arr, [StringComparer]::Ordinal)
$sha = [Security.Cryptography.SHA256]::Create()
$base = -join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes(($arr -join "`n"))) | ForEach-Object { $_.ToString('x2') })
$stage = Join-Path $env:TEMP 'qumrh-patch-build'
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path $stage | Out-Null
foreach ($r in $files) { $t = Join-Path $stage $r; New-Item -ItemType Directory -Force -Path (Split-Path $t) | Out-Null; Copy-Item -LiteralPath (Join-Path $wu $r) -Destination $t -Force }
@{ version = $ver; base = $base; files = @($files | ForEach-Object { $_.Replace('\', '/') }) } | ConvertTo-Json | Set-Content -Path (Join-Path $stage 'manifest.json') -Encoding UTF8
$zip = Join-Path $Out "Qumrh-Patch-$ver.zip"
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zip -CompressionLevel Optimal
Remove-Item $stage -Recurse -Force
Write-Host ("    OK  small update: Qumrh-Patch-$ver.zip ({0:N1} MB)" -f ((Get-Item $zip).Length / 1MB)) -ForegroundColor Green
