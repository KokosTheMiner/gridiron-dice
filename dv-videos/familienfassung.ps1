# Kurzweilige Familienfassung: schnelle Gesichter-Montage mit Titel, Schnitte nach Schnittliste,
# flotte Musik durchgehend (automatisch leiser, wenn gesprochen wird), kurzer Abspann.
# Voraussetzung: finalisieren.ps1 lief fuer dieses Video (stabilisierter Film main.mkv liegt im TEMP).
# Aufruf:  .\familienfassung.ps1 -Config .\videos\1994_05_familie.psd1
param(
    [Parameter(Mandatory)] [string]$Config,
    [string]$Film,
    [string]$Musik = 'D:\DV-Videos fertig\_Vorlagen\Musik\happy-strums_sonican_pixabay.mp3'
)
$ErrorActionPreference = 'Stop'
(Get-Process -Id $PID).PriorityClass = 'Idle'   # Browser hat Vorrang
$bin = 'C:\Users\herma\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin'
$ff  = Join-Path $bin 'ffmpeg.exe'
$ffp = Join-Path $bin 'ffprobe.exe'
$inv = [Globalization.CultureInfo]::InvariantCulture
function N($x) { ([double]$x).ToString('0.###', $inv) }

$c = Invoke-Expression (Get-Content -Raw -Encoding UTF8 $Config)
$basis = [IO.Path]::GetFileNameWithoutExtension($Config) -replace '_familie$', ''
if (-not $Film) { $Film = Join-Path $env:TEMP "dvfin_$basis\main.mkv" }
if (-not (Test-Path $Film)) { throw "Film fehlt: $Film - zuerst finalisieren.ps1 laufen lassen" }
$work = Join-Path $env:TEMP "dvfam_$basis"
New-Item -ItemType Directory -Force $work | Out-Null
$utf8 = New-Object Text.UTF8Encoding $false
function Save-Text($name, $text) { $p = Join-Path $work $name; [IO.File]::WriteAllText($p, $text, $utf8); return ($p -replace '\\','/' -replace ':','\:') }
function Get-Font($f) { "C\:/Windows/Fonts/$f" }
function Invoke-FF { param([string[]]$a)
    $ErrorActionPreference = 'Continue'
    $out = & $ff -hide_banner -loglevel error -y @a 2>&1
    if ($LASTEXITCODE) { $out | ForEach-Object { "$_" } | Write-Host; throw "ffmpeg Fehler ($LASTEXITCODE)" } }
$enc = @('-c:v', 'libx264', '-crf', '12', '-preset', 'fast', '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2')

$W = 768; $H = 576; $gold = '0xE8C77A'
$fTitel = Get-Font 'georgiab.ttf'; $fKursiv = Get-Font 'georgiai.ttf'; $fLeicht = Get-Font 'segoeuil.ttf'
$schatten = "shadowcolor=black@0.7:shadowx=2:shadowy=2"
$norm = "fps=50,format=yuv420p,setsar=1,settb=1/50"
function Spaced($s) { ($s.ToUpper().ToCharArray() -join ' ') -replace '   ', '     ' }
$tTitel = Save-Text 'titel.txt' $c.Titel
$tUnter = Save-Text 'unter.txt' "$($c.Zeit)  ·  $($c.Untertitel)"

# ---------- 1) Intro: Gesichter-Montage + Titel (ca. 6,5 s) ----------
Write-Host '1/4 Intro ...'
$gs = $c.IntroGesichter; $len = 1.3; $d = 0.25
$in = @(); foreach ($s in $gs) { $in += @('-ss', (N $s), '-t', (N $len), '-i', $Film) }
$g = @()
for ($i = 0; $i -lt $gs.Count; $i++) { $g += "[${i}:v]setpts=PTS-STARTPTS,$norm[g$i]" }
$prev = 'g0'; $tot = $len
for ($i = 1; $i -lt $gs.Count; $i++) {
    $g += "[$prev][g$i]xfade=transition=zoomin:duration=$(N $d):offset=$(N ($tot - $d))[m$i]"; $prev = "m$i"; $tot += $len - $d }
$IL = $tot
$g += "color=c=black:s=${W}x150:d=$(N $IL),format=yuva420p,colorchannelmixer=aa=0.55,fade=t=in:st=0.2:d=0.4:alpha=1,fade=t=out:st=$(N ($IL-0.7)):d=0.5:alpha=1[band]"
$ein = "alpha='clip((t-0.35)/0.4,0,1)*clip(($(N ($IL-0.2))-t)/0.5,0,1)'"
$g += "[$prev][band]overlay=0:(H-h)/2,drawtext=fontfile='$fTitel':textfile='$tTitel':fontsize=58:fontcolor=white:$($schatten):x='(w-text_w)/2-w*pow(1-clip((t-0.3)/0.7,0,1),3)':y=(h/2)-58:$ein" +
      ",drawtext=fontfile='$fKursiv':textfile='$tUnter':fontsize=28:fontcolor=$($gold):$($schatten):x='(w-text_w)/2+w*pow(1-clip((t-0.7)/0.7,0,1),3)':y=(h/2)+18:$ein[v]"
$g += "anullsrc=r=48000:cl=stereo,atrim=0:$(N $IL)[a]"
Save-Text 'intro.txt' ($g -join ";`n") | Out-Null
Invoke-FF ($in + @('-/filter_complex', (Join-Path $work 'intro.txt'), '-map', '[v]', '-map', '[a]') + $enc + @((Join-Path $work 'intro.mkv')))

# ---------- 2) Hauptteil nach Schnittliste ----------
Write-Host '2/4 Schnitte ...'
# Szenenwechsel im Film (einmal ermitteln, dann zwischengespeichert)
$scFile = Join-Path (Split-Path $Film) 'szenenwechsel.txt'
if (-not (Test-Path $scFile)) {
    $ErrorActionPreference = 'Continue'
    $r = & $ff -hide_banner -i $Film -an -vf 'scale=192:144,scdet=threshold=12' -f null - 2>&1 | Out-String
    $ErrorActionPreference = 'Stop'
    $sc = [regex]::Matches($r, 'lavfi\.scd\.time:\s*([\d\.]+)') | ForEach-Object { $_.Groups[1].Value }
    [IO.File]::WriteAllText($scFile, ($sc -join "`n"))
}
$cuts = [IO.File]::ReadAllLines($scFile) | Where-Object { $_ } | ForEach-Object { [double]::Parse($_, $inv) }
# Schnitte an Szenenwechsel anpassen: liegt ein Wechsel knapp nach dem Start oder knapp vor dem Ende,
# wird der Schnitt dorthin verschoben (sonst rutscht ein kurzer Fetzen der Nachbarszene hinein)
$sl = @()
foreach ($row in $c.Schnitte) {
    $r2 = @($row); $s = [double]$r2[0]; $e = [double]$r2[1]
    foreach ($k in $cuts) {
        if ($k -gt $s -and $k -le $s + 1.5) { $s = $k + 0.08 }
        if ($k -lt $e -and $k -ge $e - 1.5) { $e = $k - 0.08 }
    }
    if ($s -ne [double]$r2[0] -or $e -ne [double]$r2[1]) { Write-Host ("   Schnitt {0}-{1} angepasst auf {2}-{3}" -f $r2[0], $r2[1], (N $s), (N $e)) }
    $r2[0] = $s; $r2[1] = $e; $sl += ,$r2
}
$in = @(); $g = @(); $lens = @()
for ($i = 0; $i -lt $sl.Count; $i++) {
    $s = [double]$sl[$i][0]; $e = [double]$sl[$i][1]; $ton = $sl[$i][2]
    $sp = if ($sl[$i].Count -ge 5) { [double]$sl[$i][4] } else { 1.0 }
    $L = ($e - $s) / $sp; $lens += $L
    $in += @('-ss', (N $s), '-t', (N ($e - $s)), '-i', $Film)
    $vol = if ($ton -eq 'ton') { '1.0' } else { '0.3' }
    $tempoV = if ($sp -ne 1) { ",setpts=PTS/$(N $sp)" } else { '' }
    $tempoA = if ($sp -ne 1) { ",atempo=$(N $sp)" } else { '' }
    $g += "[${i}:v]setpts=PTS-STARTPTS$tempoV,$norm,trim=0:$(N $L),setpts=PTS-STARTPTS[v$i]"
    $g += "[${i}:a]asetpts=PTS-STARTPTS$tempoA,volume=$vol,apad,atrim=0:$(N $L),asetpts=PTS-STARTPTS[a$i]"
}
$pv = 'v0'; $pa = 'a0'; $tot = $lens[0]
for ($i = 1; $i -lt $sl.Count; $i++) {
    $tr = $sl[$i][3]
    if ($tr -eq 'cut') { $tr = 'fade'; $dd = 0.04 } else { $dd = 0.5 }
    $g += "[$pv][v$i]xfade=transition=$($tr):duration=$(N $dd):offset=$(N ($tot - $dd))[xv$i]"
    $g += "[$pa][a$i]acrossfade=d=$(N $dd):c1=tri:c2=tri[xa$i]"
    $pv = "xv$i"; $pa = "xa$i"; $tot += $lens[$i] - $dd
}
$BL = $tot
$g[-2] = $g[-2] -replace "\[$pv\]$", '[v]'; $g[-1] = $g[-1] -replace "\[$pa\]$", '[a]'
Save-Text 'body.txt' ($g -join ";`n") | Out-Null
Invoke-FF ($in + @('-/filter_complex', (Join-Path $work 'body.txt'), '-map', '[v]', '-map', '[a]') + $enc + @((Join-Path $work 'body.mkv')))

# ---------- 3) Abspann (6 s) ----------
Write-Host '3/4 Abspann ...'
$tEnde = Save-Text 'ende.txt' 'Ende'; $tJahr = Save-Text 'jahr.txt' (Spaced $c.Jahr)
$OL = 6
$ab = "[0:v]bwdif=mode=send_field,crop=698:562:8:4,scale=${W}:${H},setsar=1,$norm,setpts=PTS-STARTPTS,gblur=sigma=9,eq=brightness=-0.25:saturation=0.7,vignette=PI/4" +
      ",drawtext=fontfile='$fKursiv':textfile='$tEnde':fontsize=78:fontcolor=white:$($schatten):x=(w-text_w)/2:y='220+18*pow(1-clip((t-0.6)/1,0,1),3)':alpha='clip((t-0.6)/1,0,1)'" +
      ",drawbox=x='(iw-200*clip((t-1.3)/0.7,0,1))/2':y=330:w='max(2,200*clip((t-1.3)/0.7,0,1))':h=2:color=$($gold)@0.9:t=fill:enable='gte(t,1.3)'" +
      ",drawtext=fontfile='$fLeicht':textfile='$tJahr':fontsize=32:fontcolor=$($gold):x=(w-text_w)/2:y=348:alpha='clip((t-1.6)/1,0,1)'" +
      ",fade=t=out:st=$(N ($OL-1.5)):d=1.5[v];anullsrc=r=48000:cl=stereo,atrim=0:$OL[a]"
Save-Text 'outro.txt' $ab | Out-Null
Invoke-FF (@('-ss', (N $c.AbspannBild), '-t', (N $OL), '-i', $c.Quelle, '-/filter_complex', (Join-Path $work 'outro.txt'), '-map', '[v]', '-map', '[a]', '-t', (N $OL)) + $enc + @((Join-Path $work 'outro.mkv')))

# ---------- 4) Zusammenfuegen, Musik mit automatischem Leiserwerden bei Sprache ----------
Write-Host '4/4 MP4 ...'
$d1 = 0.4; $d2 = 1.0
$T = $IL + $BL + $OL - $d1 - $d2
# Musik: Anfang des Stuecks, dann weich in den Schluss des Stuecks, damit das Lied mit dem Video endet
$md = [double](& $ffp -v error -show_entries format=duration -of csv=p=0 $Musik)
# hoerbares Ende des Stuecks finden (Stille am Dateiende abziehen), damit die Musik bis zum Schluss des Abspanns klingt
$ErrorActionPreference = 'Continue'
$sd = & $ff -hide_banner -i $Musik -af 'silencedetect=noise=-45dB:d=0.5' -f null - 2>&1 | Out-String
$ErrorActionPreference = 'Stop'
$mEnd = $md
$lastS = [regex]::Matches($sd, 'silence_start:\s*([\d\.]+)') | Select-Object -Last 1
$lastE = [regex]::Matches($sd, 'silence_end:\s*([\d\.]+)') | Select-Object -Last 1
# Stille, die bis zum Dateiende reicht (ffmpeg meldet dort silence_end = Dateiende)
if ($lastS -and (-not $lastE -or [double]::Parse($lastE.Groups[1].Value, $inv) -ge $md - 0.2)) {
    $mEnd = [double]::Parse($lastS.Groups[1].Value, $inv) }
Write-Host ("   Musik klingt bis {0} s" -f (N $mEnd))
$mEnd = [math]::Min($md, $mEnd + 0.3)
# Schlussteil des Stuecks hoechstens 103 s, bei kurzen Videos kuerzer (damit vorne noch Musik-Anfang bleibt)
$tail = [math]::Min(103, [math]::Max(8, $T - 8))
$Bs = [math]::Max(0, $mEnd - $tail); $BLm = $mEnd - $Bs; $xf = 3
$A = $T - $BLm + $xf
$thumb = Join-Path $work 'thumb.jpg'
$tTU = Save-Text 'cover_unter.txt' $c.Untertitel; $tZ = Save-Text 'cover_zeit.txt' (Spaced "$($c.Zeit)")
$tF = Save-Text 'cover_fam.txt' 'Familienfassung'
$cv = "bwdif=mode=send_frame,crop=698:562:8:4,scale=${W}:${H},setsar=1,eq=saturation=1.15:contrast=1.05,drawbox=x=0:y=ih*0.60:w=iw:h=ih*0.40:color=black@0.6:t=fill" +
      ",drawbox=x=0:y=ih*0.60:w=iw:h=3:color=$($gold)@0.9:t=fill" +
      ",drawtext=fontfile='$fTitel':textfile='$tTitel':fontsize=58:fontcolor=white:$($schatten):x=(w-text_w)/2:y=h*0.60+20" +
      ",drawtext=fontfile='$fKursiv':textfile='$tTU':fontsize=30:fontcolor=white:$($schatten):x=(w-text_w)/2:y=h*0.60+96" +
      ",drawtext=fontfile='$fLeicht':textfile='$tZ':fontsize=26:fontcolor=$($gold):x=(w-text_w)/2:y=h*0.60+150" +
      ",drawbox=x=iw-250:y=24:w=226:h=44:color=$($gold)@0.9:t=fill,drawtext=fontfile='$fKursiv':textfile='$tF':fontsize=26:fontcolor=black:x=w-237:y=31"
Save-Text 'cover.txt' $cv | Out-Null
Invoke-FF @('-ss', (N $c.CoverBild), '-i', $c.Quelle, '-/vf', (Join-Path $work 'cover.txt'), '-frames:v', '1', '-q:v', '2', $thumb)

$fj = "[0:v][1:v]xfade=transition=fade:duration=$(N $d1):offset=$(N ($IL-$d1))[j1];[j1][2:v]xfade=transition=fade:duration=$(N $d2):offset=$(N ($IL+$BL-$d1-$d2))[v];" +
      "[0:a][1:a]acrossfade=d=$(N $d1)[k1];[k1][2:a]acrossfade=d=$(N $d2)[orig];" +
      "[3:a]aresample=48000,atrim=0:$(N $A),asetpts=PTS-STARTPTS[mA];[4:a]aresample=48000,atrim=$(N $Bs):$(N $mEnd),asetpts=PTS-STARTPTS[mB];" +
      "[mA][mB]acrossfade=d=$($xf),afade=t=in:d=0.3,volume=0.42,apad,atrim=0:$(N $T),afade=t=out:st=$(N ($T-1.5)):d=1.5[mus];" +
      "[orig]asplit[o1][o2];[mus][o1]sidechaincompress=threshold=0.03:ratio=6:attack=60:release=800[duck];" +
      "[duck][o2]amix=inputs=2:normalize=0,alimiter=limit=0.95[a]"
Save-Text 'join.txt' $fj | Out-Null
New-Item -ItemType Directory -Force (Split-Path $c.Ziel) | Out-Null
Invoke-FF @('-i', (Join-Path $work 'intro.mkv'), '-i', (Join-Path $work 'body.mkv'), '-i', (Join-Path $work 'outro.mkv'), '-i', $Musik, '-i', $Musik, '-i', $thumb,
    '-/filter_complex', (Join-Path $work 'join.txt'), '-map', '[v]', '-map', '[a]', '-map', '5:v',
    '-c:v:0', 'libx264', '-preset', 'slow', '-crf', '19', '-profile:v:0', 'high', '-level:v:0', '4.0', '-pix_fmt:v:0', 'yuv420p',
    '-c:v:1', 'mjpeg', '-disposition:v:1', 'attached_pic',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
    '-metadata', "title=$($c.Titel) $($c.Untertitel) ($($c.Zeit)) - Familienfassung", '-metadata', "date=$($c.Jahr)",
    $c.Ziel)
Write-Host ("Fertig: {0}  (Laenge {1:0} s, Intro {2:0.0} s, Hauptteil {3:0.0} s)" -f $c.Ziel, $T, $IL, $BL)
