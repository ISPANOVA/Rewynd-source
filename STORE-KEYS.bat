@echo off
chcp 65001 >nul
cd /d "%~dp0cloud"
echo.
echo  ==== Qumrh - Microsoft Store subscription check ====
echo  Three values from the Microsoft Entra page (entra.microsoft.com - App registrations - your app).
echo  Paste with a right-click, then press Enter.
echo.
echo  1) Directory (tenant) ID:
call npx --yes wrangler@latest secret put MS_TENANT_ID
echo.
echo  2) Application (client) ID:
call npx --yes wrangler@latest secret put MS_CLIENT_ID
echo.
echo  3) Client secret - the "Value" column, not the "Secret ID":
call npx --yes wrangler@latest secret put MS_CLIENT_SECRET
echo.
if errorlevel 1 (echo  !! Not saved) else (echo  OK  Keys saved)
echo.
pause
