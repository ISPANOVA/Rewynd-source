# Qumrh - put the Windows installer inside Qumrh's own setup window (tools\installer\QumrhSetup.cs).
# The result: <OutExe> = [setup window][the real installer][the small update zip][installer length][zip length][QUMRHPK2].
# The website hands Qumrh the small update straight out of this one file (only the setup is uploaded to GitHub).
# Called by update.ps1 / publish.ps1 after electron-builder. If anything fails they keep the plain installer.
# -LoaderOut <file>: only build the window (Qumrh ships it as bin\qumrh-update.exe and shows its updates in it).
param([string]$Root = (Split-Path -Parent $PSScriptRoot), [string]$Inner, [string]$OutExe, [string]$Unpacked = '', [string]$Patch = '', [string]$LoaderOut = '', [switch]$Preview)
$ErrorActionPreference = 'Stop'
$ver = (Get-Content (Join-Path $Root 'app\package.json') -Raw | ConvertFrom-Json).version
$fw = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$csc = Join-Path $fw 'csc.exe'
$wpf = Join-Path $fw 'WPF'
$src = Join-Path $Root 'tools\installer'
[long]$size = 0
if ($Unpacked -and (Test-Path $Unpacked)) { $m = (Get-ChildItem -LiteralPath $Unpacked -Recurse -File -Force | Measure-Object Length -Sum).Sum; if ($m) { $size = [long]$m } }
$work = Join-Path $env:TEMP 'qumrh-setup-build'
New-Item -ItemType Directory -Force -Path $work | Out-Null
$info = Join-Path $work 'BuildInfo.cs'
"static class BuildInfo { public const string Version = `"$ver`"; public const long UnpackedBytes = ${size}L; }" | Set-Content -Path $info -Encoding UTF8
$loader = Join-Path $work 'QumrhSetup.exe'
if (Test-Path $loader) { Remove-Item $loader -Force }
& $csc /nologo /optimize+ /platform:x64 /target:winexe /codepage:65001 "/win32icon:$Root\app\assets\icon.ico" "/out:$loader" `
  "/r:$wpf\PresentationFramework.dll" "/r:$wpf\PresentationCore.dll" "/r:$wpf\WindowsBase.dll" "/r:$fw\System.Xaml.dll" /r:System.dll /r:System.Core.dll /r:System.Drawing.dll `
  "/resource:$src\QumrhDisplay.ttf,QumrhDisplay.ttf" "/resource:$src\QumrhSemi.ttf,QumrhSemi.ttf" "/resource:$src\QumrhText.ttf,QumrhText.ttf" `
  "$src\QumrhSetup.cs" "$info" 2>&1 | Out-Host
if (-not (Test-Path $loader)) { throw 'the setup window did not build' }
if ($LoaderOut) { Copy-Item $loader $LoaderOut -Force; return }
if ($Preview) {
  # pictures of every screen in tools\installer\preview (nothing is installed)
  $pv = Join-Path $src 'preview'
  if (Test-Path $pv) { Remove-Item $pv -Recurse -Force }
  Start-Process -FilePath $loader -ArgumentList '--shots', "`"$pv`"" -Wait
  Write-Host "    OK  preview pictures in $pv" -ForegroundColor Green
  Copy-Item $loader (Join-Path $pv 'QumrhSetup-debug.exe') -Force # the window alone (no installer inside), to try it by hand
  return
}
$out = [IO.File]::Create($OutExe)
try {
  $parts = @($loader, $Inner); [long]$plen = 0
  if ($Patch -and (Test-Path $Patch)) { $parts += $Patch; $plen = (Get-Item -LiteralPath $Patch).Length }
  foreach ($f in $parts) { $in = [IO.File]::OpenRead($f); try { $in.CopyTo($out) } finally { $in.Dispose() } }
  $len = (Get-Item -LiteralPath $Inner).Length
  $b = [BitConverter]::GetBytes([long]$len); $out.Write($b, 0, 8)
  $b = [BitConverter]::GetBytes([long]$plen); $out.Write($b, 0, 8)
  $mk = [Text.Encoding]::ASCII.GetBytes('QUMRHPK2'); $out.Write($mk, 0, 8)
} finally { $out.Dispose() }
