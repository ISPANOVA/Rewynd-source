@echo off
chcp 65001 >nul
title Qumrh - phone notices key
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\push-key.ps1"
echo.
pause
