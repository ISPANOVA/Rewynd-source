# Qumrh - try the update window on this PC without publishing anything:
# it "updates" Qumrh with copies of its own files (nothing changes), the same way a real small update runs:
# Qumrh closes, the window copies the files, notes the version and opens Qumrh again.
$ErrorActionPreference = 'Stop'
Start-Transcript -Path (Join-Path $PSScriptRoot 'test-update-window-log.txt') -Force | Out-Null
$i = Get-ChildItem 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall' | ForEach-Object { Get-ItemProperty $_.PSPath } | Where-Object { $_.DisplayName -like 'Qumrh*' } | Select-Object -First 1
if (-not $i) { Write-Host 'Qumrh is not installed.' -ForegroundColor Red; Start-Sleep 5; exit 1 }
$exe = ($i.DisplayIcon -split ',')[0].Trim('"'); if (-not (Test-Path $exe)) { $exe = Join-Path $i.InstallLocation 'Qumrh.exe' }
$root = Split-Path $exe; $ver = $i.DisplayVersion
Write-Host "Qumrh $ver in $root"
$win = Join-Path $root 'resources\bin\qumrh-update.exe'
if (-not (Test-Path $win)) { Write-Host 'This install has no update window yet (run UPDATE.bat first).' -ForegroundColor Red; Start-Sleep 5; exit 1 }
$d = Join-Path $env:TEMP 'qumrh-apply-test'
if (Test-Path $d) { Remove-Item $d -Recurse -Force }
New-Item -ItemType Directory -Force -Path (Join-Path $d 'resources\bin') | Out-Null
Copy-Item (Join-Path $root 'resources\app.asar') (Join-Path $d 'resources') -Force
Copy-Item $win (Join-Path $d 'resources\bin') -Force
$run = Join-Path $env:TEMP 'qumrh-update-test.exe'; Copy-Item $win $run -Force
$p = Get-Process -Name 'Qumrh' -ErrorAction SilentlyContinue | Select-Object -First 1
$id = 0; if ($p) { $id = $p.Id }
$lang = 'ar'; if ($args.Count -gt 0) { $lang = $args[0] }
Write-Host "starting the update window (Qumrh pid $id)"
Stop-Transcript | Out-Null
Start-Process -FilePath $run -ArgumentList '--apply', "`"$d`"", '--pid', "$id", '--exe', "`"$exe`"", '--from', $ver, '--to', $ver, '--lang', $lang, '--start', '0.55'
