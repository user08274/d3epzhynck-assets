param([string]$GameRoot)
$ErrorActionPreference='Stop'
$steam=(Get-ItemProperty 'HKCU:\Software\Valve\Steam').SteamPath
$steamExe=Join-Path $steam 'steam.exe'
if(!(Test-Path -LiteralPath $steamExe)){throw 'Start Steam once first.'}
if(!$GameRoot){
 $libs=@($steam)
 foreach($line in Get-Content -LiteralPath "$steam/steamapps/libraryfolders.vdf" -Encoding UTF8){
  if($line -match '"path"\s+"([^"]+)"'){$libs+=$Matches[1].Replace('\\','\')}
 }
 foreach($lib in $libs){
  $acf="$lib/steamapps/appmanifest_4465480.acf"
  if((Test-Path -LiteralPath $acf) -and ((Get-Content -LiteralPath $acf -Raw -Encoding UTF8) -match '"installdir"\s+"([^"\\/]+)"')){
   $candidate="$lib/steamapps/common/"+$Matches[1]
   if(Test-Path -LiteralPath "$candidate/csgo.exe"){$GameRoot=$candidate;break}
  }
 }
}
if(!$GameRoot -or !(Test-Path -LiteralPath "$GameRoot/csgo/gameinfo.txt")){throw 'CS:GO Legacy not found. Set -GameRoot to its folder.'}
$node=$null
foreach($exe in @((Get-Command node.exe -ErrorAction SilentlyContinue).Source,"$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe")){
 if($exe -and (Test-Path -LiteralPath $exe) -and ((& $exe -p "typeof require('zlib').crc32") -eq 'function')){$node=$exe;break}
}
if(!$node){
 $dist='node-v24.24.0-win-x64'
 $cache="$env:LOCALAPPDATA\d3epzhynck\runtime"
 New-Item -ItemType Directory -Force -Path $cache|Out-Null
 $zip="$cache\$dist.zip"
 $sha='97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'
 if(!(Test-Path $zip) -or (Get-FileHash $zip).Hash -ne $sha){
  Invoke-WebRequest -UseBasicParsing "https://nodejs.org/dist/v24.24.0/$dist.zip" -OutFile $zip
 }
 if((Get-FileHash $zip).Hash -ne $sha){throw 'Node archive checksum mismatch'}
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $archive=[IO.Compression.ZipFile]::OpenRead($zip)
 $node="$cache\node.exe"
 try{[IO.Compression.ZipFileExtensions]::ExtractToFile($archive.GetEntry("$dist/node.exe"),$node,$true)}finally{$archive.Dispose()}
}
$desktop=[Environment]::GetFolderPath('Desktop')
& $node "$PSScriptRoot/install.cjs" $GameRoot "$desktop/assets" "$env:LOCALAPPDATA/d3epzhynck" 'C:\dzerzhynsk'
if($LASTEXITCODE -ne 0){throw 'Asset installation failed'}
$path=Join-Path $desktop 'd3epzhynck Quiet.lnk'
$w=New-Object -ComObject WScript.Shell
$s=$w.CreateShortcut($path)
$argsLine='-applaunch 4465480 -game migi/quiet/csgo +exec dzy_music.cfg'
if($s.TargetPath -ne $steamExe.Replace('/','\') -or $s.Arguments -ne $argsLine){
 if(Test-Path -LiteralPath $path){Copy-Item -LiteralPath $path -Destination "$path.$([guid]::NewGuid()).bak"}
 $s.TargetPath=$steamExe;$s.WorkingDirectory=$steam;$s.Arguments=$argsLine;$s.Save()
}
Write-Host "Ready: $path"
