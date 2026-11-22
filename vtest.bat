@echo off
cd /d "%~dp0"
timeout /t 6 >nul | "%~dp0app\bin\rewynd-voice.exe" run "%APPDATA%\Rewynd\voice\config.txt" > captest\voice_out.txt 2> captest\voice_err.txt
"%~dp0app\bin\rewynd-audio.exe" list-mics > captest\mics.txt 2>&1
echo done> captest\vdone.txt
