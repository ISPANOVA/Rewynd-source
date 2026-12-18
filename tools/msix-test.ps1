# Qumrh - install the Store package on THIS PC to try it before uploading (needs admin once, for the test certificate).
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Start-Transcript -Path (Join-Path $Root 'msix-test-log.txt') -Force | Out-Null
try {
  $pkg = Get-ChildItem (Join-Path $Root 'store') -Filter '*.msix' | Where-Object { $_.Name -notlike '*-signed*' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $pkg) { throw 'No package in the store folder. Run MSIX.bat first.' }
  # the publisher written inside the package
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $z = [IO.Compression.ZipFile]::OpenRead($pkg.FullName)
  $e = $z.Entries | Where-Object { $_.FullName -eq 'AppxManifest.xml' }
  $r = New-Object IO.StreamReader($e.Open()); [xml]$m = $r.ReadToEnd(); $r.Close(); $z.Dispose()
  $pub = $m.Package.Identity.Publisher
  Write-Host "[1] Test certificate for $pub" -ForegroundColor Yellow
  $cert = Get-ChildItem Cert:\CurrentUser\My | Where-Object { $_.Subject -eq $pub -and $_.HasPrivateKey } | Select-Object -First 1
  if (-not $cert) { $cert = New-SelfSignedCertificate -Type Custom -Subject $pub -KeyUsage DigitalSignature -FriendlyName 'Qumrh test' -CertStoreLocation Cert:\CurrentUser\My -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}') }
  $cer = Join-Path $env:TEMP 'qumrh-test.cer'; Export-Certificate -Cert $cert -FilePath $cer | Out-Null
  Import-Certificate -FilePath $cer -CertStoreLocation Cert:\LocalMachine\TrustedPeople | Out-Null
  Write-Host "[2] Signing a test copy" -ForegroundColor Yellow
  # a new enough signtool: the Windows SDK's, or Microsoft's own build-tools package (downloaded once); the old one that
  # comes with the app builder can't sign this kind of package on Windows 11 ("A required function is not present")
  $signtool = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin" -Recurse -Filter signtool.exe -ErrorAction SilentlyContinue | Where-Object { $_.FullName -like '*\x64\*' } | Sort-Object FullName -Descending | Select-Object -First 1
  if (-not $signtool) {
    $sdk = Join-Path $env:LOCALAPPDATA 'qumrh-sdk'
    $signtool = Get-ChildItem $sdk -Recurse -Filter signtool.exe -ErrorAction SilentlyContinue | Where-Object { $_.FullName -like '*\x64\*' } | Select-Object -First 1
    if (-not $signtool) {
      Write-Host "    getting Microsoft's signing tool (Windows SDK build tools, once)..." -ForegroundColor DarkGray
      [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
      $vers = (Invoke-RestMethod 'https://api.nuget.org/v3-flatcontainer/microsoft.windows.sdk.buildtools/index.json').versions | Where-Object { $_ -notmatch '-' }
      $v = $vers[-1]; $zip = Join-Path $env:TEMP 'qumrh-sdk.zip'
      Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.windows.sdk.buildtools/$v/microsoft.windows.sdk.buildtools.$v.nupkg" -OutFile $zip -UseBasicParsing
      if (Test-Path $sdk) { Remove-Item $sdk -Recurse -Force }
      Expand-Archive $zip $sdk -Force; Remove-Item $zip -Force
      $signtool = Get-ChildItem $sdk -Recurse -Filter signtool.exe | Where-Object { $_.FullName -like '*\x64\*' } | Select-Object -First 1
    }
  }
  if (-not $signtool) { throw 'signtool.exe not found' }
  $signed = Join-Path $pkg.DirectoryName ($pkg.BaseName + '-signed.msix'); Copy-Item $pkg.FullName $signed -Force
  & $signtool.FullName sign /fd SHA256 /sha1 $cert.Thumbprint /s My $signed
  if ($LASTEXITCODE -ne 0) { throw 'signing failed' }
  Write-Host "[3] Installing" -ForegroundColor Yellow
  Get-Process -Name 'Qumrh' -ErrorAction SilentlyContinue | Stop-Process -Force
  Get-AppxPackage -Name $m.Package.Identity.Name | Remove-AppxPackage -ErrorAction SilentlyContinue
  Add-AppxPackage -Path $signed
  Write-Host "    OK  installed - open Qumrh from the Start menu (the Store version)" -ForegroundColor Green
} catch { Write-Host "    !!  $($_.Exception.Message)" -ForegroundColor Red }
Stop-Transcript | Out-Null
Start-Sleep 15
