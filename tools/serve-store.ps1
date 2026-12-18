# Qumrh - hands the Store package and the Store pictures to the Partner Center page open in the Claude app's browser,
# so they can be uploaded without a file picker. Listens only on this PC (127.0.0.1), only answers partner.microsoft.com,
# serves only the files in the store folder, and closes by itself after 40 minutes.
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
$Dir = Join-Path $Root 'store'
$Port = 47711
$Origin = 'https://partner.microsoft.com'
Start-Transcript -Path (Join-Path $Root 'serve-log.txt') -Force | Out-Null
$l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
$l.Start()
Write-Host "Qumrh store files on http://127.0.0.1:$Port/ (closes in 40 minutes)" -ForegroundColor Green
$end = (Get-Date).AddMinutes(40)
function Send($s, $status, $hdr, $bytes) {
  $h = "HTTP/1.1 $status`r`n" + (($hdr.GetEnumerator() | ForEach-Object { "$($_.Key): $($_.Value)" }) -join "`r`n") + "`r`nConnection: close`r`n`r`n"
  $b = [Text.Encoding]::ASCII.GetBytes($h); $s.Write($b, 0, $b.Length); if ($bytes) { $s.Write($bytes, 0, $bytes.Length) }
}
while ((Get-Date) -lt $end) {
  if (-not $l.Pending()) { Start-Sleep -Milliseconds 100; continue }
  $c = $l.AcceptTcpClient()
  try {
    $s = $c.GetStream(); $r = [IO.StreamReader]::new($s, [Text.Encoding]::ASCII, $false, 4096, $true)
    $line = $r.ReadLine(); $hdrs = @{}
    while (($h = $r.ReadLine()) -and $h.Length) { $i = $h.IndexOf(':'); if ($i -gt 0) { $hdrs[$h.Substring(0, $i).Trim().ToLower()] = $h.Substring($i + 1).Trim() } }
    $parts = "$line".Split(' '); $method = $parts[0]; $path = [Uri]::UnescapeDataString(($parts[1] -split '\?')[0].TrimStart('/'))
    $cors = @{ 'Access-Control-Allow-Origin' = $Origin; 'Access-Control-Allow-Private-Network' = 'true'; 'Access-Control-Allow-Methods' = 'GET, OPTIONS'; 'Access-Control-Allow-Headers' = '*'; 'Cache-Control' = 'no-store' }
    if ($hdrs['origin'] -and $hdrs['origin'] -ne $Origin) { Send $s '403 Forbidden' @{ 'Content-Length' = 0 } $null; continue }
    if ($method -eq 'OPTIONS') { $cors['Content-Length'] = 0; Send $s '204 No Content' $cors $null; continue }
    $f = Join-Path $Dir ($path -replace '/', '\')
    $full = [IO.Path]::GetFullPath($f)
    if ($method -ne 'GET' -or -not $full.StartsWith([IO.Path]::GetFullPath($Dir)) -or -not (Test-Path -LiteralPath $full -PathType Leaf)) { $cors['Content-Length'] = 0; Send $s '404 Not Found' $cors $null; Write-Host "404 $path"; continue }
    $len = (Get-Item -LiteralPath $full).Length
    $cors['Content-Type'] = 'application/octet-stream'; $cors['Content-Length'] = $len
    Send $s '200 OK' $cors $null
    $fs = [IO.File]::OpenRead($full); $fs.CopyTo($s, 1MB); $fs.Close()
    Write-Host "sent $path ($len bytes)"
  } catch { Write-Host "error: $_" } finally { $c.Close() }
}
$l.Stop()
Stop-Transcript | Out-Null
