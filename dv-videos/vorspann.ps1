# 10-s-Titelvorspann (Titeltafel + Musik) als eigener Clip zum Einfuegen in MAGIX Video deluxe
# Aufruf:  .\vorspann.ps1 -Config .\videos\1994_03.psd1
# Ergebnis: D:\DV-Videos fertig\Vorspann\<Name der Config> Vorspann.mp4  (720x576 4:3, 25 B/s, H.264 + AAC)
param(
    [Parameter(Mandatory)] [string]$Config,
    [double]$Dauer = 10,
    [string]$Musik = 'D:\DV-Videos fertig\_Vorlagen\Musik\gentle-acoustic-guitar_fidelfortune_pixabay.mp3',
    [string]$ZielOrdner = 'D:\DV-Videos fertig\Vorspann'
)
$ErrorActionPreference = 'Stop'
(Get-Process -Id $PID).PriorityClass = 'Idle'   # Brave hat Vorrang
$bin = 'C:\Users\herma\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin'
$ff = Join-Path $bin 'ffmpeg.exe'
$c = Invoke-Expression (Get-Content -Raw -Encoding UTF8 $Config)
$inv = [Globalization.CultureInfo]::InvariantCulture
if ($c.Musik) { $Musik = Join-Path 'D:\DV-Videos fertig\_Vorlagen\Musik' $c.Musik }
$work = Join-Path $env:TEMP ('dvvor_' + [IO.Path]::GetFileNameWithoutExtension($Config))
New-Item -ItemType Directory -Force $work, $ZielOrdner | Out-Null
$utf8 = New-Object Text.UTF8Encoding $false
function Save-Text($name, $text) { $p = Join-Path $work $name; [IO.File]::WriteAllText($p, $text, $utf8); return ($p -replace '\\','/' -replace ':','\:') }
function Get-Font($f) { "C\:/Windows/Fonts/$f" }
function Spaced($s) { ($s.ToUpper().ToCharArray() -join ' ') -replace '   ', '     ' }
function Ein($a, $d = 1.0) { "alpha='clip((t-$a)/$d,0,1)'" }
function N($x) { ([double]$x).ToString('0.###', $inv) }

$gold = '0xE8C77A'; $schatten = 'shadowcolor=black@0.6:shadowx=2:shadowy=2'
$fTitel = Get-Font 'georgia.ttf'; $fKursiv = Get-Font 'georgiai.ttf'; $fLeicht = Get-Font 'segoeuil.ttf'; $fNormal = Get-Font 'segoeui.ttf'
$besch = if ($c.Beschnitt) { $c.Beschnitt } else { 'crop=698:562:8:4' }
$tZeit = Save-Text 'zeit.txt' (Spaced $c.Zeit); $tTitel = Save-Text 'titel.txt' $c.Titel; $tUnter = Save-Text 'unter.txt' $c.Untertitel

# bewegter, weichgezeichneter Hintergrund aus dem Film; Texte nacheinander einblenden; Ende: Bild und Musik ausblenden
$aus = $Dauer - 1.2
$v = "bwdif=mode=send_frame,$besch,scale=768:576:flags=lanczos,setsar=1,fps=25,setpts=PTS-STARTPTS"
$v += ",gblur=sigma=9,eq=brightness=-0.2:saturation=0.7,vignette=PI/4,drawbox=x=0:y=0:w=iw:h=ih:color=black@0.15:t=fill"
$v += ",drawtext=fontfile='$fLeicht':textfile='$tZeit':fontsize=26:fontcolor=$($gold):x=(w-text_w)/2:y=150:$(Ein 0.8)"
$v += ",drawtext=fontfile='$fTitel':textfile='$tTitel':fontsize=62:fontcolor=white:$($schatten):x=(w-text_w)/2:y='192+22*pow(1-clip((t-1.2)/1.1,0,1),3)':$(Ein 1.2 1.1)"
$v += ",drawbox=x='(iw-260*clip((t-2.0)/0.9,0,1))/2':y=282:w='max(2,260*clip((t-2.0)/0.9,0,1))':h=2:color=$($gold)@0.9:t=fill:enable='gte(t,2.0)'"
$v += ",drawtext=fontfile='$fKursiv':textfile='$tUnter':fontsize=34:fontcolor=white:$($schatten):x=(w-text_w)/2:y=300:$(Ein 2.4)"
$y = 392
for ($k = 0; $k -lt $c.Inhalt.Count; $k++) {
    $tk = Save-Text "inhalt$k.txt" $c.Inhalt[$k]
    $v += ",drawtext=fontfile='$fNormal':textfile='$tk':fontsize=24:fontcolor=white:$($schatten):x=(w-text_w)/2:y=$($y):$(Ein (3.4 + 0.35*$k))"
    $y += 34
}
# auf das DV-Format des MAGIX-Projekts bringen: 720x576, Pixel 16:15 (= 4:3)
$v += ",fade=t=in:d=0.6,fade=t=out:st=$(N $aus):d=1.2,scale=720:576:flags=lanczos,setsar=16/15,format=yuv420p"
$a = "aresample=48000,afade=t=in:d=0.5,afade=t=out:st=$(N ($Dauer - 2.5)):d=2.5,volume=0.9"

$ziel = Join-Path $ZielOrdner ("{0} Vorspann.mp4" -f [IO.Path]::GetFileNameWithoutExtension($c.Ziel))
$ErrorActionPreference = 'Continue'
& $ff -hide_banner -loglevel error -y -ss "$($c.TitelBild)" -t (N ($Dauer + 0.5)) -i $c.Quelle -ss 0 -t (N $Dauer) -i $Musik `
    -map 0:v -map 1:a -vf $v -af $a -t (N $Dauer) `
    -c:v libx264 -preset slow -crf 16 -profile:v high -pix_fmt yuv420p -r 25 -c:a aac -b:a 192k -ar 48000 -movflags +faststart $ziel
if ($LASTEXITCODE) { throw "ffmpeg Fehler ($LASTEXITCODE)" }
Write-Host "Fertig: $ziel"
