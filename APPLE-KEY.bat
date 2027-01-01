@echo off
title Qumrh - Apple key
rem Copies the Apple key file (AuthKey_XXXX.p8) to the clipboard and opens the page on GitHub where it is kept. Nothing is sent from here.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$f = Get-ChildItem -Path ($env:USERPROFILE + '\Downloads'), ($env:USERPROFILE + '\Desktop') -Filter 'AuthKey_*.p8' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1; if (-not $f) { exit 1 }; Set-Clipboard -Value (Get-Content -Raw $f.FullName); Write-Host ('  Copied: ' + $f.Name)"
if errorlevel 1 (
  echo.
  echo  The key file was not found in Downloads or on the Desktop.
  echo  Download it from App Store Connect first, then run this again.
  echo.
  pause
  exit /b 1
)
echo.
echo  On the page that opens:
echo    Name   :  APPLE_KEY
echo    Secret :  press Ctrl+V
echo    then press  Add secret
echo.
start "" "https://github.com/ISPANOVA/Rewynd-source/settings/secrets/actions/new"
pause
