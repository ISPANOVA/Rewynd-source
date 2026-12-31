@echo off
chcp 65001 >nul
title Qumrh - activation mail key
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\mail-key.ps1"
echo.
pause
