@echo off
chcp 65001 >nul
rem Test: "Game only" with a program the game hook cannot hook (plain window) - the clip must show the picture, not black
cd /d "%~dp0tools\gametest"
set CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe
if not exist Games\QumrhTestGame mkdir Games\QumrhTestGame
if not exist Games\QumrhTestGame\QTGame.exe "%CSC%" /nologo /target:winexe /out:Games\QumrhTestGame\QTGame.exe FakeGame.cs
echo  Test game for 110 seconds (Qumrh saves a clip when it closes)...
start "" /wait Games\QumrhTestGame\QTGame.exe 110
echo  Done - look at the newest clip in Qumrh.
timeout /t 5 >nul
