@echo off
chcp 65001 >nul
cd /d "%~dp0cloud"
echo.
echo  ==== Qumrh - turn on YouTube upload ====
echo  Do this only after "YouTube Data API v3" is enabled in Google Cloud
echo  and the youtube.upload scope + the /auth/yt/callback link are added.
echo.
echo  Type 1 then press Enter:
call npx --yes wrangler@latest secret put YOUTUBE_ON
echo.
if errorlevel 1 (echo  !! Not saved) else (echo  OK  YouTube upload is on)
echo.
pause
