@echo off
cd /d "%~dp0"
if not exist captest\tts mkdir captest\tts
powershell -NoProfile -ExecutionPolicy Bypass -Command "Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; $f=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono); $d='%~dp0captest\tts'; function W($n,$t,$r){ $s.Rate=$r; $s.SetOutputToWaveFile(\"$d\$n.wav\",$f); $s.Speak($t); $s.SetOutputToNull() }; W 'p1' 'Rewind, clip that' 0; W 'p2' 'Rewind, clip that' -1; W 'p3' 'Rewind, clip that' 1; W 'pos1' 'Rewind, clip that' 2; W 'pos2' 'Rewind, clip that' -2; W 'neg1' 'hello everyone how are you' 0; W 'neg2' 'clip it for me please' 0; W 'neg3' 'I think we can win this round' 0; W 'neg4' 'remind me to call him' 0; $s.Rate=0; $s.SetOutputToWaveFile(\"$d\stream.wav\",$f); $p=New-Object System.Speech.Synthesis.PromptBuilder; $p.AppendBreak([TimeSpan]::FromSeconds(1)); $p.AppendText('okay guys lets push now'); $p.AppendBreak([TimeSpan]::FromSeconds(1.5)); $p.AppendText('Rewind, clip that'); $p.AppendBreak([TimeSpan]::FromSeconds(1.5)); $p.AppendText('that was so close, I almost had him'); $p.AppendBreak([TimeSpan]::FromSeconds(1.5)); $p.AppendText('Rewind, clip that'); $p.AppendBreak([TimeSpan]::FromSeconds(1.5)); $s.Speak($p); $s.SetOutputToNull()"
cd app
call npm install --no-audit --no-fund --loglevel=error > "%~dp0captest\npm.txt" 2>&1
node tools-voicetest.js "%~dp0captest\tts" > "%~dp0captest\voicetest.txt" 2>&1
echo done> "%~dp0captest\vdone3.txt"
