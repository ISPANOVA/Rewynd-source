@echo off
powershell -NoProfile -ExecutionPolicy Bypass -Command "& '%~dp0installer.ps1' -Preview *> '%~dp0installer\preview-log.txt'"
