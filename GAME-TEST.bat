@echo off
chcp 65001 >nul
cd /d "%~dp0tools\gametest"
set CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe
if not exist Games\QumrhTestGame mkdir Games\QumrhTestGame
"%CSC%" /nologo /target:winexe /out:Games\QumrhTestGame\QTLoader.exe FakeGame.cs
copy /y Games\QumrhTestGame\QTLoader.exe Games\QumrhTestGame\QTGame.exe >nul
copy /y Games\QumrhTestGame\QTLoader.exe Games\QumrhTestGame\QTShort.exe >nul
echo %date% %time% start> result.txt
echo  Test 1: something open 30 s (should NOT save a clip)
echo %time% short start>> result.txt
start "" /wait Games\QumrhTestGame\QTShort.exe 30
echo %time% short closed>> result.txt
timeout /t 35 /nobreak >nul
echo  Test 2: loading screen 25 s, then the game 130 s (one clip at the end only)
echo %time% loader start>> result.txt
start "" /wait Games\QumrhTestGame\QTLoader.exe 25 QTGame.exe 130
echo %time% loader closed, game started>> result.txt
:wait
timeout /t 2 /nobreak >nul
tasklist /FI "IMAGENAME eq QTGame.exe" | find /I "QTGame.exe" >nul && goto wait
echo %time% game closed>> result.txt
timeout /t 40 /nobreak >nul
echo %time% done>> result.txt
echo  Done.
