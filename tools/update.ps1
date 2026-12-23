# Rewynd - apply local changes: fonts, website redeploy, rebuild installer, reinstall on this PC. No questions asked.
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$Root = Split-Path -Parent $PSScriptRoot
$App = Join-Path $Root 'app'
$Cloud = Join-Path $Root 'cloud'
Start-Transcript -Path (Join-Path $Root 'update-log.txt') -Force | Out-Null
function Ok($t) { Write-Host "    OK  $t" -ForegroundColor Green }
function Warn($t) { Write-Host "    !!  $t" -ForegroundColor DarkYellow }

Write-Host "[1] Fonts" -ForegroundColor Yellow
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
foreach ($f in $fontList.Keys) {
  $p = Join-Path $fonts $f
  if (-not (Test-Path $p)) { & curl.exe -L --fail --silent -o $p $fontList[$f]; if ($LASTEXITCODE -eq 0) { Ok $f } else { Warn "$f skipped" } }
}

Write-Host "[1b] FFmpeg 7.1.1 (works with older NVIDIA drivers)" -ForegroundColor Yellow
$Bin = Join-Path $App 'bin'
$ver = (& (Join-Path $Bin 'ffmpeg.exe') -version 2>$null | Select-Object -First 1)
if ($ver -notmatch 'version 7\.1') {
  $zip = Join-Path $env:TEMP 'rewynd-ffmpeg71.zip'; $tmp = Join-Path $env:TEMP 'rewynd-ffmpeg71'
  & curl.exe -L --fail --silent -o $zip 'https://github.com/GyanD/codexffmpeg/releases/download/7.1.1/ffmpeg-7.1.1-essentials_build.zip'
  if ($LASTEXITCODE -ne 0) { & curl.exe -L --fail --silent -o $zip 'https://github.com/GyanD/codexffmpeg/releases/download/7.1/ffmpeg-7.1-essentials_build.zip' }
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  Expand-Archive $zip $tmp -Force
  Get-ChildItem $tmp -Recurse -Include ffmpeg.exe, ffprobe.exe | ForEach-Object { Copy-Item $_.FullName $Bin -Force }
  Remove-Item $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
Ok ((& (Join-Path $Bin 'ffmpeg.exe') -version 2>$null | Select-Object -First 1))

Write-Host "[1c] Native helpers" -ForegroundColor Yellow
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$native = Join-Path $App 'native'
$speech = Get-ChildItem (Join-Path $env:WINDIR 'Microsoft.NET') -Recurse -Filter 'System.Speech.dll' -ErrorAction SilentlyContinue | Select-Object -First 1
& $csc /nologo /optimize+ /platform:x64 /target:winexe "/win32icon:$PSScriptRoot\..\app\assets\icon.ico" "/out:$Bin\qumrh-audio.exe" "$native\Wasapi.cs" "$native\SmrhAudio.cs" "$native\SmrhPc.cs"
$ref = @(); if ($speech) { $ref = @("/r:$($speech.FullName)") }
& $csc /nologo /optimize+ /platform:x64 /target:winexe "/win32icon:$PSScriptRoot\..\app\assets\icon.ico" @ref "/out:$Bin\qumrh-voice.exe" "$native\Wasapi.cs" "$native\SmrhVoice.cs"
if ($LASTEXITCODE -eq 0) { Ok 'helpers rebuilt' }
# the window Qumrh shows its updates in (the same one as the setup)
try { & (Join-Path $PSScriptRoot 'installer.ps1') -Root $Root -LoaderOut (Join-Path $Bin 'qumrh-update.exe'); Ok 'update window built' } catch { Warn "update window not built ($($_.Exception.Message))" }

Write-Host "[1e] OBS capture engine (libobs 32.2.2)" -ForegroundColor Yellow
$Obs = Join-Path $App 'obs'
if (-not (Test-Path (Join-Path $Obs 'bin\64bit\obs.dll'))) {
  $zip = Join-Path $env:TEMP 'rewynd-obs.zip'; $tmp = Join-Path $env:TEMP 'rewynd-obs'
  & curl.exe -L --fail --silent -o $zip 'https://github.com/obsproject/obs-studio/releases/download/32.2.2/OBS-Studio-32.2.2-Windows-x64.zip'
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  Expand-Archive $zip $tmp -Force
  New-Item -ItemType Directory -Force -Path (Join-Path $Obs 'bin\64bit'), (Join-Path $Obs 'obs-plugins\64bit'), (Join-Path $Obs 'data\obs-plugins') | Out-Null
  Get-ChildItem (Join-Path $tmp 'bin\64bit') -File | Where-Object { $_.Name -notmatch '^(Qt6|obs64\.exe|obs-frontend|obs-scripting|lua51|.*\.pdb$)' } | ForEach-Object { Copy-Item $_.FullName (Join-Path $Obs 'bin\64bit') -Force }
  Copy-Item (Join-Path $tmp 'data\libobs') (Join-Path $Obs 'data') -Recurse -Force
  foreach ($m in 'win-capture','obs-nvenc','obs-ffmpeg','obs-x264','obs-qsv11','obs-filters','obs-outputs') {
    $dll = Join-Path $tmp "obs-plugins\64bit\$m.dll"; if (Test-Path $dll) { Copy-Item $dll (Join-Path $Obs 'obs-plugins\64bit') -Force }
    $dd = Join-Path $tmp "data\obs-plugins\$m"; if (Test-Path $dd) { Copy-Item $dd (Join-Path $Obs 'data\obs-plugins') -Recurse -Force }
  }
  Remove-Item $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
# facecam needs OBS' camera plugin (added in 1.0.5; older installs got the engine without it)
if (-not (Test-Path (Join-Path $Obs 'obs-plugins\64bit\win-dshow.dll'))) {
  $zip = Join-Path $env:TEMP 'rewynd-obs.zip'; $tmp = Join-Path $env:TEMP 'rewynd-obs'
  & curl.exe -L --fail --silent -o $zip 'https://github.com/obsproject/obs-studio/releases/download/32.2.2/OBS-Studio-32.2.2-Windows-x64.zip'
  if ($LASTEXITCODE -eq 0) {
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    Expand-Archive $zip $tmp -Force
    Copy-Item (Join-Path $tmp 'obs-plugins\64bit\win-dshow.dll') (Join-Path $Obs 'obs-plugins\64bit') -Force
    $dd = Join-Path $tmp 'data\obs-plugins\win-dshow'; if (Test-Path $dd) { Copy-Item $dd (Join-Path $Obs 'data\obs-plugins') -Recurse -Force }
    Remove-Item $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue
    Ok 'camera plugin added'
  } else { Warn 'camera plugin download failed' }
}
# 1.0.10: clip files are written inside the engine itself (needs the outputs plugin; older installs did not have it)
if (-not (Test-Path (Join-Path $Obs 'obs-plugins\64bit\obs-outputs.dll'))) {
  $zip = Join-Path $env:TEMP 'rewynd-eng.zip'; $tmp = Join-Path $env:TEMP 'rewynd-eng'
  & curl.exe -L --fail --silent -o $zip 'https://github.com/obsproject/obs-studio/releases/download/32.2.2/OBS-Studio-32.2.2-Windows-x64.zip'
  if ($LASTEXITCODE -eq 0) {
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    Expand-Archive $zip $tmp -Force
    Copy-Item (Join-Path $tmp 'obs-plugins\64bit\obs-outputs.dll') (Join-Path $Obs 'obs-plugins\64bit') -Force
    $dd = Join-Path $tmp 'data\obs-plugins\obs-outputs'; if (Test-Path $dd) { Copy-Item $dd (Join-Path $Obs 'data\obs-plugins') -Recurse -Force }
    Get-ChildItem (Join-Path $tmp 'bin\64bit') -File -Filter '*.dll' | Where-Object { $_.Name -notmatch '^(Qt6|obs-frontend|obs-scripting|lua51)' } | ForEach-Object { $d = Join-Path $Obs ('bin\64bit\' + $_.Name); if (-not (Test-Path $d)) { Copy-Item $_.FullName $d } }
    Remove-Item $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue
    Ok 'outputs plugin added'
  } else { Warn 'outputs plugin download failed (the older writer is used)' }
}
# Qumrh's own programs carry its name (older builds called them rewynd-*: those copies are removed so they are never packaged)
foreach ($o in @((Join-Path $Obs 'bin\64bit\rewynd-obs.exe'), (Join-Path $Obs 'bin\64bit\rewynd-record.exe'), (Join-Path $Bin 'rewynd-audio.exe'), (Join-Path $Bin 'rewynd-voice.exe'))) { Remove-Item $o -Force -ErrorAction SilentlyContinue }
& $csc /nologo /optimize+ /platform:x64 /target:winexe "/win32icon:$PSScriptRoot\..\app\assets\icon.ico" "/out:$Obs\bin\64bit\qumrh-record.exe" "$native\Wasapi.cs" "$native\RewyndObs.cs"
if ($LASTEXITCODE -eq 0) { Ok 'record engine built' } else { Warn 'record engine build failed' }
# Qumrh's own capture engine: built beforehand from app\native\rec (nothing here can compile it), copied next to the other programs
$own = Join-Path $native 'rec\qumrh-capture.exe'
if (Test-Path $own) { Copy-Item $own (Join-Path $Bin 'qumrh-capture.exe') -Force; Ok 'own capture engine copied' } else { Warn 'own capture engine missing' }
# 1.3.8: the Microsoft Store bridge for Qumrh Pro, built against the Store parts every Windows 10/11 has (WinMetadata)
$wm = Join-Path $env:WINDIR 'System32\WinMetadata'; $fw = [Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()
$gac = Join-Path $env:WINDIR 'Microsoft.NET\assembly\GAC_MSIL'
$refs = @((Join-Path $wm 'Windows.Foundation.winmd'), (Join-Path $wm 'Windows.Services.winmd'))
foreach ($n in 'System.Runtime', 'System.Threading.Tasks', 'System.Runtime.InteropServices.WindowsRuntime') { $f = Get-ChildItem (Join-Path $gac $n) -Recurse -Filter "$n.dll" -ErrorAction SilentlyContinue | Select-Object -First 1; if ($f) { $refs += $f.FullName } }
& $csc /nologo /optimize+ /platform:x64 /target:exe "/out:$Bin\qumrh-store.exe" ($refs | ForEach-Object { "/r:$_" }) "$native\QumrhStore.cs"
if ($LASTEXITCODE -eq 0) { Ok 'store bridge built' } else { Warn 'store bridge build failed' }
# every bundled program shows as "Qumrh" (with its icon) in Task Manager
$rc = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'electron-builder\Cache\winCodeSign') -Recurse -Filter 'rcedit-x64.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($rc) {
  $ico = Join-Path $PSScriptRoot '..\app\assets\icon.ico'
  foreach ($e in @(Get-ChildItem $Bin -Recurse -Filter '*.exe') + @(Get-ChildItem (Join-Path $Obs 'bin\64bit') -Filter '*.exe')) {
    if ($e.Name -like 'rewynd-*' -or $e.Name -like 'qumrh-*') { continue }
    & $rc.FullName $e.FullName --set-version-string FileDescription 'Qumrh' --set-version-string ProductName 'Qumrh' --set-version-string CompanyName 'Qumrh' --set-icon $ico 2>$null
  }
  # renaming a signed program leaves its old signature in the middle of the file: that signature is no longer valid, and a
  # broken one stops the Microsoft Store package from being signed ("bad PE certificate") - so the broken reference is removed
  $dropped = 0
  foreach ($e in @(Get-ChildItem $Bin -Recurse -Include '*.exe', '*.dll') + @(Get-ChildItem (Join-Path $Obs 'bin\64bit') -Include '*.exe', '*.dll' -Recurse)) {
    try {
      $b = [IO.File]::ReadAllBytes($e.FullName); if ($b.Length -lt 512 -or $b[0] -ne 0x4D -or $b[1] -ne 0x5A) { continue }
      $pe = [BitConverter]::ToInt32($b, 60); $opt = $pe + 24; $magic = [BitConverter]::ToUInt16($b, $opt)
      $dd = $opt + $(if ($magic -eq 0x10b) { 96 } else { 112 }) + 32
      $off = [BitConverter]::ToUInt32($b, $dd); $size = [BitConverter]::ToUInt32($b, $dd + 4)
      if ($size -eq 0 -or ($off + $size) -eq $b.Length) { continue }
      for ($i = 0; $i -lt 8; $i++) { $b[$dd + $i] = 0 }
      [IO.File]::WriteAllBytes($e.FullName, $b); $dropped++
    } catch {}
  }
  if ($dropped) { Ok "broken old signatures removed from $dropped renamed programs" }
  Ok 'names set'
} else { Warn 'name tool not found yet (set on the next build)' }

Write-Host "[1f] Captions engine (whisper.cpp)" -ForegroundColor Yellow
$Wh = Join-Path $Bin 'whisper'
if (-not (Test-Path (Join-Path $Wh 'whisper-cli.exe'))) {
  $zip = Join-Path $env:TEMP 'rewynd-whisper.zip'; $tmp = Join-Path $env:TEMP 'rewynd-whisper'
  & curl.exe -L --fail --silent -o $zip 'https://github.com/ggml-org/whisper.cpp/releases/download/b4938/whisper-bin-x64.zip'
  if ($LASTEXITCODE -ne 0) { & curl.exe -L --fail --silent -o $zip 'https://github.com/ggml-org/whisper.cpp/releases/latest/download/whisper-bin-x64.zip' }
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  Expand-Archive $zip $tmp -Force
  New-Item -ItemType Directory -Force -Path $Wh | Out-Null
  $cli = Get-ChildItem $tmp -Recurse -Filter 'whisper-cli.exe' | Select-Object -First 1
  if ($cli) { Get-ChildItem $cli.DirectoryName -File | Where-Object { $_.Extension -in '.exe', '.dll' } | ForEach-Object { Copy-Item $_.FullName $Wh -Force } }
  Remove-Item $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
if (Test-Path (Join-Path $Wh 'whisper-cli.exe')) { Ok 'whisper ready' } else { Warn 'whisper missing' }

Write-Host "[1d] Smart Save engine (onnxruntime)" -ForegroundColor Yellow
Push-Location $App
& npm install --no-audit --no-fund --loglevel=error 2>&1 | Out-Host
Pop-Location
if (Test-Path (Join-Path $App 'node_modules\onnxruntime-node')) { Ok 'onnxruntime ready' } else { Warn 'onnxruntime missing' }

Write-Host "[2] Website (Cloudflare)" -ForegroundColor Yellow
Push-Location $Cloud
& npx wrangler deploy 2>&1 | Out-Host
Pop-Location

Write-Host "[3] Installer" -ForegroundColor Yellow
# built in a work folder outside the project; only the finished files are put in dist (no extra folders there)
$Dist = Join-Path $Root 'dist'; New-Item -ItemType Directory -Force -Path $Dist | Out-Null
$Out = Join-Path $env:LOCALAPPDATA 'Temp\qumrh-build' # the long path (TEMP can be a short 8.3 name)
try { if (Test-Path $Out) { Remove-Item $Out -Recurse -Force -ErrorAction Stop } }
catch { $Out = Join-Path $env:LOCALAPPDATA ('Temp\qumrh-build-' + (Get-Date -Format 'MMddHHmmss')) }
Push-Location $App
& npx electron-builder --win nsis --x64 "-c.directories.output=$Out"
Pop-Location
& (Join-Path $PSScriptRoot 'patch.ps1') -Root $Root -Out $Out
$ver = (Get-Content (Join-Path $App 'package.json') -Raw | ConvertFrom-Json).version
# the installer people download opens in Qumrh's own setup window (the plain one stays as a fallback)
$plainIn = Join-Path $Out "Qumrh-Setup-$ver.exe"
if (Test-Path $plainIn) {
  $plainKeep = Join-Path $Out "Qumrh-Setup-$ver-plain.exe"
  Move-Item -LiteralPath $plainIn -Destination $plainKeep -Force
  try { & (Join-Path $PSScriptRoot 'installer.ps1') -Root $Root -Inner $plainKeep -OutExe $plainIn -Unpacked (Join-Path $Out 'win-unpacked') -Patch (Join-Path $Out "Qumrh-Patch-$ver.zip"); Write-Host "    OK  setup window ready" -ForegroundColor Green }
  catch { Write-Host "    !!  setup window not built ($($_.Exception.Message)) - the plain installer is used" -ForegroundColor DarkYellow; Copy-Item -LiteralPath $plainKeep -Destination $plainIn -Force }
}
# only the setup goes to dist: the small update rides inside it
foreach ($n in @("Qumrh-Setup-$ver.exe")) { $f = Join-Path $Out $n; if (Test-Path $f) { Copy-Item $f $Dist -Force } }
$setup = Get-Item (Join-Path $Dist "Qumrh-Setup-$ver.exe")
Ok "release file in dist: Qumrh-Setup-$ver.exe (the small update is inside it)"

Write-Host "[4] Reinstalling on this PC" -ForegroundColor Yellow
Get-Process -Name 'Rewynd', 'Qumrh' -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep 1
Start-Process $setup.FullName -ArgumentList '/S', '--force-run' -Wait
Ok "installed $($setup.Name)"
Stop-Transcript | Out-Null
Write-Host "DONE - this window closes in 10 seconds." -ForegroundColor Green
Start-Sleep 10
