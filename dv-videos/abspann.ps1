# 8-s-Abspann ("Ende" + Jahr, Musikschluss) als eigener Clip zum Einfuegen in MAGIX Video deluxe
# Aufruf:  .\abspann.ps1 -Config .\videos\1994_03.psd1
# Ergebnis: D:\DV-Videos fertig\Vorspann\<Name der Config> Abspann.mp4  (720x576 4:3, 25 B/s, H.264 + AAC)
param(
    [Parameter(Mandatory)] [string]$Config,
    [double]$Dauer = 8,
    [string]$Musik = 'D:\DV-Videos fertig\_Vorlagen\Musik\gentle-acoustic-guitar_fidelfortune_pixabay.mp3',
    [string]$ZielOrdner = 'D:\DV-Videos fertig\Vorspann'
)
$ErrorActionPreference = 'Stop'
(Get-Process -Id $PID).PriorityClass = 'Idle'   # Brave hat Vorrang
$bin = 'C:\Users\herma\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin'
$ff = Join-Path $bin 'ffmpeg.exe'; $ffp = Join-Path $bin 'ffprobe.exe'
$c = Invoke-Expression (Get-Content -Raw -Encoding UTF8 $Config)
$inv = [Globalization.CultureInfo]::InvariantCulture
if ($c.Musik) { $Musik = Join-Path 'D:\DV-Videos fertig\_Vorlagen\Musik' $c.Musik }
$work = Join-Path $env:TEMP ('dvabs_' + [IO.Path]::GetFileNameWithoutExtension($Config))
New-Item -ItemType Directory -Force $work, $ZielOrdner | Out-Null
$utf8 = New-Object Text.UTF8Encoding $false
function Save-Text($name, $text) { $p = Join-Path $work $name; [IO.File]::WriteAllText($p, $text, $utf8); return ($p -replace '\\','/' -replace ':','\:') }
function Spaced($s) { ($s.ToUpper().ToCharArray() -join ' ') -replace '   ', '     ' }
function N($x) { ([double]$x).ToString('0.###', $inv) }

$gold = '0xE8C77A'; $schatten = 'shadowcolor=black@0.6:shadowx=2:shadowy=2'
$fKursiv = 'C\:/Windows/Fonts/georgiai.ttf'; $fLeicht = 'C\:/Windows/Fonts/segoeuil.ttf'
$besch = if ($c.Beschnitt) { $c.Beschnitt } else { 'crop=698:562:8:4' }
$tEnde = Save-Text 'ende.txt' 'Ende'; $tJahr = Save-Text 'jahr.txt' (Spaced $c.Jahr)
$bild = if ($c.AbspannBild) { $c.AbspannBild } else { 0 }

# Hintergrund weichgezeichnet; "Ende" gleitet ein, goldene Linie waechst, Jahr darunter; Bild und Musik klingen aus
$v = "bwdif=mode=send_frame,$besch,scale=768:576:flags=lanczos,setsar=1,fps=25,setpts=PTS-STARTPTS"
$v += ",gblur=sigma=9,eq=brightness=-0.25:saturation=0.7,vignette=PI/4"
$v += ",drawtext=fontfile='$fKursiv':textfile='$tEnde':fontsize=78:fontcolor=white:$($schatten):x=(w-text_w)/2:y='220+18*pow(1-clip((t-0.8)/1.2,0,1),3)':alpha='clip((t-0.8)/1.2,0,1)'"
$v += ",drawbox=x='(iw-200*clip((t-1.6)/0.8,0,1))/2':y=330:w='max(2,200*clip((t-1.6)/0.8,0,1))':h=2:color=$($gold)@0.9:t=fill:enable='gte(t,1.6)'"
$v += ",drawtext=fontfile='$fLeicht':textfile='$tJahr':fontsize=32:fontcolor=$($gold):x=(w-text_w)/2:y=348:alpha='clip((t-2.0)/1.0,0,1)'"
$v += ",fade=t=in:d=0.6,fade=t=out:st=$(N ($Dauer - 1.5)):d=1.5,scale=720:576:flags=lanczos,setsar=16/15,format=yuv420p"
# Musik: die letzten Sekunden des Stuecks (natuerlicher Schluss)
$md = [double](& $ffp -v error -show_entries format=duration -of csv=p=0 $Musik)
$a = "aresample=48000,afade=t=in:d=0.8,afade=t=out:st=$(N ($Dauer - 2.5)):d=2.5,volume=0.9"

$ziel = Join-Path $ZielOrdner ("{0} Abspann.mp4" -f [IO.Path]::GetFileNameWithoutExtension($c.Ziel))
$ErrorActionPreference = 'Continue'
& $ff -hide_banner -loglevel error -y -ss "$bild" -t (N ($Dauer + 0.5)) -i $c.Quelle -ss (N ([math]::Max(0, $md - $Dauer - 0.5))) -t (N $Dauer) -i $Musik `
    -map 0:v -map 1:a -vf $v -af $a -t (N $Dauer) `
    -c:v libx264 -preset slow -crf 16 -profile:v high -pix_fmt yuv420p -r 25 -c:a aac -b:a 192k -ar 48000 -movflags +faststart $ziel
if ($LASTEXITCODE) { throw "ffmpeg Fehler ($LASTEXITCODE)" }
Write-Host "Fertig: $ziel"
