# Rewynd - one-click setup: tools, native helpers, Cloudflare (free), installer.
$ErrorActionPreference = 'Continue'   # native tools write progress to stderr; we check exit codes ourselves
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Root  = Split-Path -Parent $PSScriptRoot
$App   = Join-Path $Root 'app'
$Cloud = Join-Path $Root 'cloud'
$Bin   = Join-Path $App 'bin'
$Log   = Join-Path $Root 'setup-log.txt'
New-Item -ItemType Directory -Force -Path $Bin | Out-Null
Start-Transcript -Path $Log -Force | Out-Null

function Step($n, $t) { Write-Host ""; Write-Host "[$n] $t" -ForegroundColor Yellow }
function Ok($t) { Write-Host "    OK  $t" -ForegroundColor Green }
function Warn($t) { Write-Host "    !!  $t" -ForegroundColor DarkYellow }
function Refresh-Path { $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') }
function Download($url, $out) {
  for ($i = 0; $i -lt 3; $i++) {
    try { & curl.exe -L --fail --silent --show-error -o $out $url; if ($LASTEXITCODE -eq 0 -and (Test-Path $out)) { return $true } } catch {}
    Start-Sleep 2
  }
  return $false
}

Write-Host "==============================================" -ForegroundColor DarkYellow
Write-Host "        REWYND  -  setup (free forever)      " -ForegroundColor Yellow
Write-Host "==============================================" -ForegroundColor DarkYellow

# ---------------------------------------------------------------- 1. Node.js
Step 1 'Node.js'
Refresh-Path
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Warn 'Node.js not found - installing Node.js LTS with winget...'
  & winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements --silent
  Refresh-Path
  $node = Get-Command node -ErrorAction SilentlyContinue
  if (-not $node) { throw 'Node.js install failed. Install it from https://nodejs.org then run SETUP.bat again.' }
}
Ok ("node " + (& node -v))

# ---------------------------------------------------------------- 2. FFmpeg
Step 2 'FFmpeg (capture + GPU encoding engine)'
if (-not (Test-Path (Join-Path $Bin 'ffmpeg.exe'))) {
  $zip = Join-Path $env:TEMP 'smrh-ffmpeg.zip'
  # pinned to FFmpeg 7.1.1: its NVENC works with NVIDIA drivers 551+ (FFmpeg 8 needs 610+, too new for many players)
  if (-not (Download 'https://github.com/GyanD/codexffmpeg/releases/download/7.1.1/ffmpeg-7.1.1-essentials_build.zip' $zip)) {
    if (-not (Download 'https://github.com/GyanD/codexffmpeg/releases/download/7.1/ffmpeg-7.1-essentials_build.zip' $zip)) { throw 'Could not download FFmpeg' }
  }
  $tmp = Join-Path $env:TEMP 'smrh-ffmpeg'
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  Expand-Archive $zip $tmp -Force
  Get-ChildItem $tmp -Recurse -Include ffmpeg.exe, ffprobe.exe | ForEach-Object { Copy-Item $_.FullName $Bin -Force }
  Remove-Item $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
& (Join-Path $Bin 'ffmpeg.exe') -hide_banner -filters 2>$null | Select-String 'ddagrab' | Out-Null
Ok 'ffmpeg.exe + ffprobe.exe'

# ---------------------------------------------------------------- 3. noise model + fonts
Step 3 'AI noise-removal model and fonts'
if (-not (Test-Path (Join-Path $Bin 'std.rnnn'))) {
  if (Download 'https://raw.githubusercontent.com/richardpl/arnndn-models/master/std.rnnn' (Join-Path $Bin 'std.rnnn')) { Ok 'std.rnnn' } else { Warn 'noise model not downloaded - the app will use the built-in filter instead' }
}
$fonts = Join-Path $App 'renderer\fonts'
New-Item -ItemType Directory -Force -Path $fonts | Out-Null
$fontList = @{
  'Alexandria.ttf' = 'https://github.com/google/fonts/raw/main/ofl/alexandria/Alexandria%5Bwght%5D.ttf'
  'Amiri-Regular.ttf' = 'https://github.com/google/fonts/raw/main/ofl/amiri/Amiri-Regular.ttf'
  'Amiri-Bold.ttf' = 'https://github.com/google/fonts/raw/main/ofl/amiri/Amiri-Bold.ttf'
  'InstrumentSerif-Regular.ttf' = 'https://github.com/google/fonts/raw/main/ofl/instrumentserif/InstrumentSerif-Regular.ttf'
  'InstrumentSerif-Italic.ttf' = 'https://github.com/google/fonts/raw/main/ofl/instrumentserif/InstrumentSerif-Italic.ttf'
  'IBMPlexSansArabic-Regular.ttf' = 'https://github.com/google/fonts/raw/main/ofl/ibmplexsansarabic/IBMPlexSansArabic-Regular.ttf'
  'IBMPlexSansArabic-SemiBold.ttf' = 'https://github.com/google/fonts/raw/main/ofl/ibmplexsansarabic/IBMPlexSansArabic-SemiBold.ttf'
}
foreach ($f in $fontList.Keys) { $p = Join-Path $fonts $f; if (-not (Test-Path $p)) { if (Download $fontList[$f] $p) { Ok $f } else { Warn "$f skipped (Windows fonts will be used)" } } }

# ---------------------------------------------------------------- 4. native helpers
Step 4 'Building native audio + voice helpers (C#, uses the compiler built into Windows)'
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw '.NET Framework 4 compiler not found (it ships with Windows 10/11).' }
$speech = Get-ChildItem (Join-Path $env:WINDIR 'Microsoft.NET') -Recurse -Filter 'System.Speech.dll' -ErrorAction SilentlyContinue | Select-Object -First 1
$native = Join-Path $App 'native'
& $csc /nologo /optimize+ /platform:x64 /target:winexe "/win32icon:$PSScriptRoot\..\app\assets\icon.ico" "/out:$Bin\qumrh-audio.exe" "$native\Wasapi.cs" "$native\SmrhAudio.cs" "$native\SmrhPc.cs"
if ($LASTEXITCODE -ne 0) { throw 'qumrh-audio build failed (see messages above)' }
Ok 'qumrh-audio.exe'
$ref = @(); if ($speech) { $ref = @("/r:$($speech.FullName)") }
& $csc /nologo /optimize+ /platform:x64 /target:winexe "/win32icon:$PSScriptRoot\..\app\assets\icon.ico" @ref "/out:$Bin\qumrh-voice.exe" "$native\Wasapi.cs" "$native\SmrhVoice.cs"
if ($LASTEXITCODE -ne 0) { throw 'qumrh-voice build failed (see messages above)' }
Ok 'qumrh-voice.exe'

# ---------------------------------------------------------------- 5. Cloudflare (free)
Step 5 'Cloudflare: website + share links + update server + admin panel (free plan)'
$cfgFile = Join-Path $App 'config.json'
$cloudUrl = ''
if (Test-Path $cfgFile) { try { $cloudUrl = (Get-Content $cfgFile -Raw | ConvertFrom-Json).cloudUrl } catch {} }
Push-Location $Cloud
try {
  & npm install --no-audit --no-fund --loglevel=error
  $who = (& npx wrangler whoami 2>&1) -join "`n"
  if ($who -match 'not authenticated|You are not logged in') {
    Warn 'A browser window will open - sign in to Cloudflare (free account) and press Allow.'
    & npx wrangler login
  }
  Ok 'signed in to Cloudflare'

  # D1 database (free: 5 GB)
  $dbId = ''
  try { $list = (& npx wrangler d1 list --json 2>$null) -join "`n" | ConvertFrom-Json; $hit = $list | Where-Object { $_.name -eq 'rewynd' } | Select-Object -First 1; if ($hit) { $dbId = $hit.uuid } } catch {}
  if (-not $dbId) {
    $out = (& npx wrangler d1 create rewynd 2>&1) -join "`n"
    $m = [regex]::Match($out, '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')
    if ($m.Success) { $dbId = $m.Value } else { Write-Host $out; throw 'Could not create the D1 database' }
  }
  Ok "D1 database $dbId"

  # R2 bucket (free: 10 GB, free egress). If R2 is not enabled on the account we keep going without it.
  $useR2 = $true
  $r2 = (& npx wrangler r2 bucket create rewynd-clips 2>&1) -join "`n"
  if ($r2 -match 'already exists|Created bucket|created') { Ok 'R2 bucket rewynd-clips' }
  else {
    $useR2 = $false
    Warn 'R2 is not enabled on this Cloudflare account - share links will use a free external host (72h links).'
    Warn 'Optional: enable R2 (free plan) in the Cloudflare dashboard and run SETUP.bat again to host clips yourself.'
  }
  if ($useR2) { & npx wrangler r2 bucket lifecycle add rewynd-clips expire-clips clips/ --expire-days 8 -y 2>$null | Out-Null }

  $toml = Get-Content (Join-Path $Cloud 'wrangler.template.toml') -Raw
  $toml = $toml.Replace('__D1_ID__', $dbId)
  if (-not $useR2) { $toml = [regex]::Replace($toml, '(?s)#R2_START.*?#R2_END', '') }
  [IO.File]::WriteAllText((Join-Path $Cloud 'wrangler.toml'), $toml)

  'y' | & npx wrangler d1 execute rewynd --remote --file=schema.sql 2>&1 | Out-Host
  Ok 'database tables'

  $dep = (& npx wrangler deploy 2>&1) -join "`n"
  Write-Host $dep
  $m = [regex]::Match($dep, 'https://[a-z0-9\.\-]+\.workers\.dev')
  if (-not $m.Success) {
    # first time on workers.dev: wrangler needs you to pick a free subdomain -> run it interactively once
    Warn 'Cloudflare needs a free workers.dev name for your account - answer the question below.'
    & npx wrangler deploy
    $dep = (& npx wrangler deploy 2>&1) -join "`n"
    $m = [regex]::Match($dep, 'https://[a-z0-9\.\-]+\.workers\.dev')
  }
  if ($m.Success) { $cloudUrl = $m.Value }
  if (-not $cloudUrl) { throw 'Deploy did not return a workers.dev URL (see above).' }
  Ok "deployed: $cloudUrl"

  $pwFile = Join-Path $Root 'ADMIN-PASSWORD.txt'
  if (Test-Path $pwFile) { $pw = (Get-Content $pwFile -Raw).Trim().Split("`n")[0].Trim() }
  else {
    $chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'.ToCharArray()
    $pw = -join (1..18 | ForEach-Object { $chars | Get-Random })
    [IO.File]::WriteAllText($pwFile, "$pw`r`n`r`nControl panel: inside Qumrh (the shield on the left)`r`nKeep this file private.`r`n")
  }
  $pw | & npx wrangler secret put ADMIN_KEY 2>&1 | Out-Host
  Ok 'admin password set (saved in ADMIN-PASSWORD.txt)'
}
catch { Warn ("Cloudflare step failed: " + $_.Exception.Message); Warn 'The app still works fully offline; run SETUP.bat again later to finish the website/links.' }
finally { Pop-Location }
[IO.File]::WriteAllText($cfgFile, (@{ cloudUrl = $cloudUrl } | ConvertTo-Json))

# ---------------------------------------------------------------- 6. installer
Step 6 'Building the Windows installer'
Push-Location $App
& npm install --no-audit --no-fund --loglevel=error
if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'npm install failed' }
& npx electron-builder --win nsis --x64
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { throw 'electron-builder failed (see above)' }
$setup = Get-ChildItem (Join-Path $Root 'dist') -Filter 'Rewynd-Setup-*.exe' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
Ok $setup.FullName

Write-Host ""
Write-Host "==============================================" -ForegroundColor Green
Write-Host " DONE." -ForegroundColor Green
Write-Host " Installer : $($setup.FullName)"
if ($cloudUrl) { Write-Host " Website   : $cloudUrl"; Write-Host " Panel     : inside Qumrh (the shield on the left)" }
Write-Host "==============================================" -ForegroundColor Green
Stop-Transcript | Out-Null
Start-Process explorer.exe (Join-Path $Root 'dist')
if ($cloudUrl) { Start-Process "$cloudUrl" }
$ans = Read-Host 'Install Rewynd on this PC now? (Y/n)'
if ($ans -ne 'n') { Start-Process $setup.FullName }
