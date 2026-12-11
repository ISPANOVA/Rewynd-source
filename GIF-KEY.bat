@echo off
chcp 65001 >nul
cd /d "%~dp0cloud"
echo.
echo  ==== Qumrh - GIF search key ====
echo  Paste the KLIPY key below (right-click to paste), then press Enter.
echo.
call npx --yes wrangler@latest secret put KLIPY_KEY
echo.
if errorlevel 1 (echo  !! Not saved) else (echo  OK  Key saved - GIF search is on)
echo.
pause
