# Flashes the whole screen white and plays a short beep at the same moment, 6 times, 2 s apart.
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$wav = Join-Path $env:TEMP 'rewynd-beep.wav'
$sr = 48000; $n = [int]($sr * 0.06); $ms = New-Object IO.MemoryStream; $w = New-Object IO.BinaryWriter($ms)
$w.Write([Text.Encoding]::ASCII.GetBytes('RIFF')); $w.Write([int](36 + $n * 2)); $w.Write([Text.Encoding]::ASCII.GetBytes('WAVEfmt ')); $w.Write([int]16); $w.Write([int16]1); $w.Write([int16]1); $w.Write([int]$sr); $w.Write([int]($sr * 2)); $w.Write([int16]2); $w.Write([int16]16); $w.Write([Text.Encoding]::ASCII.GetBytes('data')); $w.Write([int]($n * 2))
for ($i = 0; $i -lt $n; $i++) { $w.Write([int16](20000 * [Math]::Sin(2 * [Math]::PI * 1000 * $i / $sr))) }
[IO.File]::WriteAllBytes($wav, $ms.ToArray())
$p = New-Object Media.SoundPlayer($wav); $p.Load()
$f = New-Object Windows.Forms.Form; $f.FormBorderStyle = 'None'; $f.WindowState = 'Maximized'; $f.TopMost = $true; $f.BackColor = 'Black'; $f.Show(); $f.Refresh()
Start-Sleep -Milliseconds 1500
for ($k = 0; $k -lt 6; $k++) {
  $f.BackColor = 'White'; $f.Refresh(); $p.Play()
  Start-Sleep -Milliseconds 300; $f.BackColor = 'Black'; $f.Refresh()
  Start-Sleep -Milliseconds 1700
}
$f.Close()
