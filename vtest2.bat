@echo off
cd /d "%~dp0"
set CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe
"%CSC%" /nologo /optimize+ /platform:x64 /target:exe /lib:%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\WPF /r:System.Speech.dll /out:captest\vt.exe app\native\Wasapi.cs app\native\SmrhVoice.cs > captest\vt_build.txt 2>&1
start "" powershell -NoProfile -WindowStyle Hidden -Command "Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; Start-Sleep 2; $s.Speak('testing one two three, testing the microphone level')"
timeout /t 7 >nul | captest\vt.exe run "%APPDATA%\Rewynd\voice\config.txt" > captest\voice_out2.txt 2>&1
echo done> captest\vdone2.txt
