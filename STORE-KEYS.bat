@echo off
chcp 65001 >nul
cd /d "%~dp0cloud"
echo.
echo  ==== Qumrh - Microsoft Store subscription check ====
echo  Paste the client secret (the "Value" column, not the "Secret ID"):
echo  right-click to paste, then press Enter. It stays hidden while you paste.
echo.
call npx --yes wrangler@latest secret put MS_CLIENT_SECRET
echo.
if errorlevel 1 (echo  !! Not saved) else (echo  OK  Secret saved)
echo.
pause
