@echo off
title Qumrh - put the setup online
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\push-update.ps1"
