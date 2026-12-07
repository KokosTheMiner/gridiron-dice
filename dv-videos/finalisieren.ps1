# DV-Rohschnitt finalisieren: Intro (20 s) + Film + Abspann (8 s) -> MP4 mit Vorschaubild
# Aufruf:  .\finalisieren.ps1 -Config .\videos\1994_05.psd1
param(
    [Parameter(Mandatory)] [string]$Config,
    [string]$Musik = 'D:\DV-Videos fertig\_Vorlagen\Musik\gentle-acoustic-guitar_fidelfortune_pixabay.mp3'
)
$ErrorActionPreference = 'Stop'
# Niedrige Prioritaet: Browser (Brave) und andere Arbeit am PC haben Vorrang.
# ffmpeg erbt die Prioritaet "Leerlauf" von diesem Prozess.
(Get-Process -Id $PID).PriorityClass = 'Idle'
$bin = 'C:\Users\herma\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin'
$ff  = Join-Path $bin 'ffmpeg.exe'
$ffp = Join-Path $bin 'ffprobe.exe'

$c = Invoke-Expression (Get-Content -Raw -Encoding UTF8 $Config)
$inv = [Globalization.CultureInfo]::InvariantCulture
# eigene Musik pro Video (Dateiname im Vorlagen-Ordner); ein Stueck hoechstens fuer 6 Videos verwenden, siehe MUSIK.md
if ($c.Musik) { $Musik = Join-Path 'D:\DV-Videos fertig\_Vorlagen\Musik' $c.Musik }
$work = Join-Path $env:TEMP ('dvfin_' + [IO.Path]::GetFileNameWithoutExtension($Config))
New-Item -ItemType Directory -Force $work | Out-Null
$utf8 = New-Object Text.UTF8Encoding $false
function Save-Text($name, $text) { $p = Join-Path $work $name; [IO.File]::WriteAllText($p, $text, $utf8); return ($p -replace '\\','/' -replace ':','\:') }
function Get-Font($f) { "C\:/Windows/Fonts/$f" }
function Invoke-FF { param([string[]]$a)
    $ErrorActionPreference = 'Continue'
    $out = & $ff -hide_banner -loglevel error -y @a 2>&1
    if ($LASTEXITCODE) { $out | ForEach-Object { "$_" } | Write-Host; throw "ffmpeg Fehler ($LASTEXITCODE)" } }

# ---------- Stil ----------
$W = 768; $H = 576; $FPS = 50
$gold  = '0xE8C77A'
# Beschnitt der DV-Raender (Flimmern unten, unscharfe Kanten) - pro Video ueberschreibbar
$besch = if ($c.Beschnitt) { $c.Beschnitt } else { 'crop=698:562:8:4' }
$deint = "bwdif=mode=send_field,$besch"
# Filmbild etwas kleiner mit schwarzem Rand
$rand  = "scale=720:540:flags=lanczos,setsar=1,pad=${W}:${H}:24:18:black,fps=$FPS,format=yuv420p"
# volles Bild (fuer Titeltafel, Abspann, Vorschaubild)
$voll  = "scale=${W}:${H}:flags=lanczos,setsar=1,fps=$FPS,format=yuv420p"
$prep  = "$deint,$rand"
$prepV = "$deint,$voll"
$fTitel = Get-Font 'georgia.ttf'; $fKursiv = Get-Font 'georgiai.ttf'; $fLeicht = Get-Font 'segoeuil.ttf'; $fNormal = Get-Font 'segoeui.ttf'
$schatten = "shadowcolor=black@0.6:shadowx=2:shadowy=2"
function Spaced($s) { ($s.ToUpper().ToCharArray() -join ' ') -replace '   ', '     ' }
# weiches Einblenden: alpha 0->1 zwischen $a und $a+$d
function Ein($a, $d = 1.0) { "alpha='clip((t-$a)/$d,0,1)'" }

$tZeit  = Save-Text 'zeit.txt'  (Spaced $c.Zeit)
$tTitel = Save-Text 'titel.txt' $c.Titel
$tUnter = Save-Text 'unter.txt' $c.Untertitel
$tJahr  = Save-Text 'jahr.txt'  (Spaced $c.Jahr)
$tEnde  = Save-Text 'ende.txt'  'Ende'
$tKlein = Save-Text 'klein.txt' $c.Zeit

# ---------- 1) Intro: 4 Highlights (je 3 s) + Titeltafel ----------
$hl = $c.Highlights
$in = @()
foreach ($s in $hl) { $in += @('-ss', "$s", '-t', '3', '-i', $c.Quelle) }
$in += @('-ss', "$($c.TitelBild)", '-t', '10.4', '-i', $c.Quelle)
$in += @('-ss', '0', '-t', '20', '-i', $Musik)

$g = @()
for ($i = 0; $i -lt 4; $i++) { $g += "[${i}:v]$prep,setpts=PTS-STARTPTS,vignette=PI/5[h$i]" }
$g += "[h0][h1]xfade=transition=fade:duration=0.6:offset=2.4[x1]"
$g += "[x1][h2]xfade=transition=fade:duration=0.6:offset=4.8[x2]"
$g += "[x2][h3]xfade=transition=fade:duration=0.6:offset=7.2,drawtext=fontfile='$fKursiv':textfile='$tKlein':fontsize=26:fontcolor=white:$($schatten):x=w-text_w-36:y=h-text_h-30:alpha='clip((t-1)/1,0,1)*clip((9.4-t)/0.8,0,1)'[pa]"
# Titeltafel
$tb = "[4:v]$prepV,setpts=PTS-STARTPTS,gblur=sigma=9,eq=brightness=-0.2:saturation=0.7,vignette=PI/4,drawbox=x=0:y=0:w=iw:h=ih:color=black@0.15:t=fill"
$tb += ",drawtext=fontfile='$fLeicht':textfile='$tZeit':fontsize=26:fontcolor=$($gold):x=(w-text_w)/2:y=150:$(Ein 0.8)"
$tb += ",drawtext=fontfile='$fTitel':textfile='$tTitel':fontsize=62:fontcolor=white:$($schatten):x=(w-text_w)/2:y='192+22*pow(1-clip((t-1.2)/1.1,0,1),3)':$(Ein 1.2 1.1)"
$tb += ",drawbox=x='(iw-260*clip((t-2.0)/0.9,0,1))/2':y=282:w='max(2,260*clip((t-2.0)/0.9,0,1))':h=2:color=$($gold)@0.9:t=fill:enable='gte(t,2.0)'"
$tb += ",drawtext=fontfile='$fKursiv':textfile='$tUnter':fontsize=34:fontcolor=white:$($schatten):x=(w-text_w)/2:y=300:$(Ein 2.4)"
$y = 392
for ($k = 0; $k -lt $c.Inhalt.Count; $k++) {
    $tk = Save-Text "inhalt$k.txt" $c.Inhalt[$k]
    $tb += ",drawtext=fontfile='$fNormal':textfile='$tk':fontsize=24:fontcolor=white:$($schatten):x=(w-text_w)/2:y=$($y):$(Ein (3.6 + 0.35*$k))"
    $y += 34
}
$g += "$tb[pb]"
$g += "[pa][pb]xfade=transition=fade:duration=0.6:offset=9.6[v]"
$g += "[5:a]aresample=48000,afade=t=in:d=0.5,volume=0.9[a]"
$fg = Save-Text 'intro.txt' ($g -join ";`n")
Write-Host '1/4 Intro ...'
Invoke-FF ($in + @('-/filter_complex', (Join-Path $work 'intro.txt'), '-map', '[v]', '-map', '[a]', '-t', '20',
    '-c:v', 'libx264', '-crf', '12', '-preset', 'fast', '-c:a', 'pcm_s16le', '-ar', '48000', (Join-Path $work 'intro.mkv')))

# ---------- 2) Hauptfilm ----------
Write-Host '2/4 Hauptfilm ...'
# milde Stabilisierung (2 Durchgaenge): wenig Zoom (4 %), Wackeln nur gedaempft
# optional Weg = @(,@(von, bis), ...) in Sekunden des Rohschnitts: Bandluecken (grau/stumm) herausschneiden
$selV = ''; $selA = ''
if ($c.Weg) {
    $bw = ($c.Weg | ForEach-Object { "between(t,$(([double]$_[0]).ToString($inv)),$(([double]$_[1]).ToString($inv)))" }) -join '+'
    # Zeitstempel fest aus der Bildrate der Quelle neu zaehlen - N/FRAME_RATE/TB liess hier jede Sekunde ein Bild ruckeln
    $qfps = (& $ffp -v error -select_streams v:0 -show_entries stream=r_frame_rate -of csv=p=0 $c.Quelle).Trim()
    $selV = "select='not($bw)',setpts=N/(($qfps)*TB),"
    $selA = "aselect='not($bw)',asetpts=N/SR/TB,"
}
$trf = Save-Text 'stab.trf' ''
Invoke-FF @('-i', $c.Quelle, '-an', '-vf', "$selV$deint,vidstabdetect=shakiness=5:accuracy=15:result='$trf'", '-f', 'null', '-')
$stab = "vidstabtransform=input='$trf':smoothing=15:zoom=4:optzoom=0:maxshift=12:maxangle=0.02:crop=black:interpol=bicubic,unsharp=5:5:0.4:3:3:0.2"
$fm = Save-Text 'main.txt' "$selV$deint,$stab,hqdn3d=1.5:1.5:4:4,$rand"
# Ton: Laufwerksgeraeusch der Kamera herausfiltern, Lautstaerke angleichen aber hoechstens +8 dB
# (leise Aufnahmen bestehen fast nur aus Laufwerksgeraeusch - das soll nicht hochgezogen werden)
#   bis 1997 Sony Video8 (1. Kamera), 1998-2002 Sony Video8 (2. Kamera), ab 2003 Sony TRV740 Digital8 (nur wenn noetig)
#   pro Video ueberschreibbar: Kamera = 'video8a'|'video8b'|'digital8', Entrauschen = $false oder eigener Filter-Text
$jahr = [int]$c.Jahr
$kamera = if ($c.Kamera) { $c.Kamera } elseif ($jahr -le 1997) { 'video8a' } elseif ($jahr -le 2002) { 'video8b' } else { 'digital8' }
$entr = switch ($kamera) {
    'video8a' { 'highpass=f=90,afftdn=nr=15:nf=-45:tn=1,' }
    'video8b' { 'highpass=f=90,afftdn=nr=15:nf=-45:tn=1,' }   # vorlaeufig wie video8a - beim ersten Video ab 1998 pruefen
    default   { '' } }
if ($c.Entrauschen -is [bool] -and -not $c.Entrauschen) { $entr = '' } elseif ($c.Entrauschen -is [string]) { $entr = "$($c.Entrauschen)," }
$ErrorActionPreference = 'Continue'
$lr = & $ff -hide_banner -i $c.Quelle -vn -af ebur128 -f null - 2>&1 | Out-String
$ErrorActionPreference = 'Stop'
$lI = [double]::Parse(([regex]::Matches($lr, 'I:\s+(-?[\d\.]+) LUFS') | Select-Object -Last 1).Groups[1].Value, $inv)
$gain = [math]::Max(-10, [math]::Min(8, -17 - $lI))
Write-Host ("   Ton: Kamera {0}, Original {1} LUFS, Verstaerkung {2} dB" -f $kamera, $lI.ToString('0.0', $inv), $gain.ToString('0.0', $inv))
$af = "$($selA)aresample=48000,$($entr)volume=$($gain.ToString('0.##', $inv))dB,alimiter=limit=0.9:level=0"
Invoke-FF @('-i', $c.Quelle, '-/vf', (Join-Path $work 'main.txt'), '-af', $af,
    '-c:v', 'libx264', '-crf', '12', '-preset', 'fast', '-c:a', 'pcm_s16le', '-ar', '48000', (Join-Path $work 'main.mkv'))

# ---------- 3) Abspann (8 s) ----------
Write-Host '3/4 Abspann ...'
$md = [double](& $ffp -v error -show_entries format=duration -of csv=p=0 $Musik)
$ab = "[0:v]$prepV,setpts=PTS-STARTPTS,gblur=sigma=9,eq=brightness=-0.25:saturation=0.7,vignette=PI/4"
$ab += ",drawtext=fontfile='$fKursiv':textfile='$tEnde':fontsize=78:fontcolor=white:$($schatten):x=(w-text_w)/2:y='220+18*pow(1-clip((t-0.8)/1.2,0,1),3)':$(Ein 0.8 1.2)"
$ab += ",drawbox=x='(iw-200*clip((t-1.6)/0.8,0,1))/2':y=330:w='max(2,200*clip((t-1.6)/0.8,0,1))':h=2:color=$($gold)@0.9:t=fill:enable='gte(t,1.6)'"
$ab += ",drawtext=fontfile='$fLeicht':textfile='$tJahr':fontsize=32:fontcolor=$($gold):x=(w-text_w)/2:y=348:$(Ein 2.0)"
$ab += ",fade=t=out:st=6.5:d=1.5[v];[1:a]aresample=48000,afade=t=in:d=0.8,afade=t=out:st=5.5:d=2.5,volume=0.9[a]"
Save-Text 'outro.txt' $ab | Out-Null
Invoke-FF @('-ss', "$($c.AbspannBild)", '-t', '8', '-i', $c.Quelle, '-ss', "$([math]::Max(0, $md - 8.5))", '-t', '8', '-i', $Musik,
    '-/filter_complex', (Join-Path $work 'outro.txt'), '-map', '[v]', '-map', '[a]', '-t', '8',
    '-c:v', 'libx264', '-crf', '12', '-preset', 'fast', '-c:a', 'pcm_s16le', '-ar', '48000', (Join-Path $work 'outro.mkv'))

# ---------- 4) Zusammenfuegen + MP4 mit Vorschaubild ----------
Write-Host '4/4 MP4 ...'
$thumb = Join-Path $work 'thumb.jpg'
# Vorschaubild: buntes Standbild aus dem Film, unten dunkles Band mit Titel und Zeit
$cb = if ($c.CoverBild) { $c.CoverBild } else { $c.Highlights[0] + 1 }
$tTU = Save-Text 'cover_unter.txt' $c.Untertitel
$cv = "$prepV,eq=saturation=1.15:contrast=1.05,drawbox=x=0:y=ih*0.60:w=iw:h=ih*0.40:color=black@0.6:t=fill" +
      ",drawbox=x=0:y=ih*0.60:w=iw:h=3:color=$($gold)@0.9:t=fill" +
      ",drawtext=fontfile='$fTitel':textfile='$tTitel':fontsize=60:fontcolor=white:$($schatten):x=(w-text_w)/2:y=h*0.60+22" +
      ",drawtext=fontfile='$fKursiv':textfile='$tTU':fontsize=32:fontcolor=white:$($schatten):x=(w-text_w)/2:y=h*0.60+100" +
      ",drawtext=fontfile='$fLeicht':textfile='$tZeit':fontsize=28:fontcolor=$($gold):x=(w-text_w)/2:y=h*0.60+156"
Save-Text 'cover.txt' $cv | Out-Null
Invoke-FF @('-ss', "$cb", '-i', $c.Quelle, '-/vf', (Join-Path $work 'cover.txt'), '-frames:v', '1', '-q:v', '2', $thumb)
$lm = [double](& $ffp -v error -show_entries format=duration -of csv=p=0 (Join-Path $work 'main.mkv'))
$o1 = 19; $o2 = [math]::Round(20 + $lm - 1 - 1.5, 3)
$fj = "[0:v][1:v]xfade=transition=fade:duration=1:offset=$($o1)[j1];[j1][2:v]xfade=transition=fade:duration=1.5:offset=$($o2)[v];" +
      "[0:a][1:a]acrossfade=d=1[k1];[k1][2:a]acrossfade=d=1.5[a]"
Save-Text 'join.txt' $fj | Out-Null
New-Item -ItemType Directory -Force (Split-Path $c.Ziel) | Out-Null
$kommentar = ($c.Inhalt -join ' ')
Invoke-FF @('-i', (Join-Path $work 'intro.mkv'), '-i', (Join-Path $work 'main.mkv'), '-i', (Join-Path $work 'outro.mkv'), '-i', $thumb,
    '-/filter_complex', (Join-Path $work 'join.txt'), '-map', '[v]', '-map', '[a]', '-map', '3:v',
    '-c:v:0', 'libx264', '-preset', 'slow', '-crf', '19', '-profile:v:0', 'high', '-level:v:0', '4.0', '-pix_fmt:v:0', 'yuv420p',
    '-c:v:1', 'mjpeg', '-disposition:v:1', 'attached_pic',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
    '-metadata', "title=$($c.Titel) $($c.Untertitel) ($($c.Zeit))", '-metadata', "date=$($c.Jahr)", '-metadata', "comment=$kommentar",
    $c.Ziel)
Write-Host "Fertig: $($c.Ziel)"
