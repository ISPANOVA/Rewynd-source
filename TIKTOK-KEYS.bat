@echo off
chcp 65001 >nul
cd /d "%~dp0cloud"
echo.
echo  ==== Qumrh - TikTok upload keys ====
echo  From developers.tiktok.com - your app - "Client key" and "Client secret".
echo.
echo  1) Paste the CLIENT KEY (right-click to paste), then press Enter:
call npx --yes wrangler@latest secret put TIKTOK_CLIENT_KEY
echo.
echo  2) Paste the CLIENT SECRET, then press Enter:
call npx --yes wrangler@latest secret put TIKTOK_CLIENT_SECRET
echo.
if errorlevel 1 (echo  !! Not saved) else (echo  OK  Keys saved - TikTok upload is on)
echo.
pause
