# Vorspann- und Abspann-Clips fuer die DV-Familienvideos (zum Einbauen in MAGIX Video deluxe)
#
# Ordner:  K:\Rohschnitt\<Jahr>\<Videoname>\
#            <Videoname>.avi             Rohschnitt (wird NIE veraendert)
#            <Videoname>.txt             Infos vom Benutzer (frei geschrieben)
#            <Videoname> Titeltext.txt   daraus formulierter Text (schreibt Claude, Format unten)
#            ein kurzes Video            Hintergrund fuer Vor- und Abspann (beliebiger Name/Typ)
#            genau eine Musikdatei       gilt fuer alle Teile im Ordner
#          Teile: "<Name> Teil1.avi", "<Name> Teil 2.avi" ... je mit eigener .txt/Titeltext
#          (Teile in Nachbarordnern derselben Jahresebene werden ebenfalls erkannt)
#
# Titeltext.txt (UTF-8, Stichwort am Zeilenanfang, Reihenfolge egal):
#   Zeit: Sommer 1994          goldene Zeile oben (fehlt sie: Jahr aus dem Ordnernamen)
#   Titel: Xenia und die Laemmer
#   Untertitel: In Weinsteig 21
#   Inhalt: Xenia fuettert die kleinen Schafe     (beliebig viele Inhalt-Zeilen, empfohlen max. 5)
#   Abspann: Mit meinem Freund Stefan             (optional, Zeilen unter "Ende"; je Zeile +1,5 s)
#
# Ergebnis je Video/Teil im selben Ordner: "<Name> Vorspann.mp4" und "<Name> Abspann.mp4"
#   720x576, Pixel 16:15 (4:3), 25p, H.264 + AAC 48 kHz. Vorspann 15-20 s (bis 08.12. 10-20 s), Abspann 8-15 s,
#   Bild und Musik 2 s ein-, 3 s ausblenden. Neu gerechnet wird nur bei Aenderung (Pruefsumme im mp4).
#
# Aufruf:
#   powershell -NoProfile -ExecutionPolicy Bypass -File titelclips.ps1 -Ordner "K:\Rohschnitt\1994\1994_04 ..."
#   powershell -NoProfile -ExecutionPolicy Bypass -File titelclips.ps1 -Alle            (ganz K:\Rohschnitt)
#   ... -NurPruefen   zeigt nur, was zu tun waere          ... -Neu   rechnet alles neu
param(
    [string]$Ordner,
    [switch]$Alle,
    [string]$Wurzel = 'K:\Rohschnitt',
    [switch]$NurPruefen,
    [switch]$Neu,
    [double]$VorspannMin = 15   # Mindestlaenge Vorspann (Wunsch User 08.12.2026; vorher 10)
)
$ErrorActionPreference = 'Stop'
(Get-Process -Id $PID).PriorityClass = 'Idle'   # Brave hat Vorrang
$version = 'titelclips-3'
$bin = 'C:\Users\herma\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin'
$ff = Join-Path $bin 'ffmpeg.exe'; $ffp = Join-Path $bin 'ffprobe.exe'
$inv = [Globalization.CultureInfo]::InvariantCulture
$utf8 = New-Object Text.UTF8Encoding $false
Add-Type -AssemblyName System.Drawing

$videoExt = '.avi', '.mp4', '.mov', '.mts', '.m2ts', '.mpg', '.mpeg', '.mkv', '.wmv', '.m4v', '.3gp', '.dv', '.vob'
$audioExt = '.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.wma', '.opus'
$teilMuster = '^(?<vor>.*?)[\s_\-]*teil[\s_\-]*(?<nr>\d+)(?<nach>.*)$'

function N($x) { ([double]$x).ToString('0.###', $inv) }
function Spaced($s) { ($s.ToUpper().ToCharArray() -join ' ') -replace '   ', '     ' }
function Get-Font($f) { "C\:/Windows/Fonts/$f" }

# ---------- Text vermessen (in Pixeln der 768x576-Arbeitsflaeche) ----------
$gfx = [Drawing.Graphics]::FromImage((New-Object Drawing.Bitmap 1, 1))
$fmt = [Drawing.StringFormat]::GenericTypographic
function Breite($text, $familie, $stil, $px) {
    $font = New-Object Drawing.Font($familie, [single]$px, [Drawing.FontStyle]$stil, [Drawing.GraphicsUnit]::Pixel)
    $w = $gfx.MeasureString($text, $font, 10000, $fmt).Width
    $font.Dispose(); return $w
}
# passt Text in maxW: erst eine Zeile, dann zwei ausgewogene Zeilen, sonst kleiner (bis minFaktor)
function Einpassen($text, $familie, $stil, $px, $maxW, [int]$maxZeilen = 2, $minFaktor = 0.7) {
    $woerter = $text -split '\s+' | Where-Object { $_ }
    for ($f = 1.0; $f -ge $minFaktor - 0.001; $f -= 0.05) {
        $s = [math]::Round($px * $f)
        if ((Breite $text $familie $stil $s) -le $maxW) { return @{ Zeilen = @($text); Px = $s } }
        if ($maxZeilen -ge 2 -and $woerter.Count -ge 2) {
            $best = $null; $bestW = 1e9
            for ($i = 1; $i -lt $woerter.Count; $i++) {
                $a = $woerter[0..($i - 1)] -join ' '; $b = $woerter[$i..($woerter.Count - 1)] -join ' '
                $w = [math]::Max((Breite $a $familie $stil $s), (Breite $b $familie $stil $s))
                if ($w -lt $bestW) { $bestW = $w; $best = @($a, $b) }
            }
            if ($bestW -le $maxW) { return @{ Zeilen = $best; Px = $s } }
        }
    }
    return @{ Zeilen = @($text); Px = [math]::Round($px * $minFaktor) }   # notfalls zu breit
}

# ---------- Medien-Infos ----------
function Probe($datei) {
    $j = & $ffp -v error -print_format json -show_format -show_streams $datei | Out-String | ConvertFrom-Json
    $v = $j.streams | Where-Object codec_type -eq 'video' | Select-Object -First 1
    $r = @{ Dauer = [double]::Parse($j.format.duration, $inv) }
    if ($v) {
        $r.B = [int]$v.width; $r.H = [int]$v.height; $r.Codec = $v.codec_name
        $r.SAR = if ($v.sample_aspect_ratio -and $v.sample_aspect_ratio -ne '0:1') { $v.sample_aspect_ratio } else { '1:1' }
        $r.Zeilensprung = ($v.field_order -in 'tt', 'bb', 'tb', 'bt') -or ($v.codec_name -eq 'dvvideo')
    }
    return $r
}

# ---------- Ordner untersuchen ----------
function Get-Eintraege($dir) {
    $dateien = Get-ChildItem -LiteralPath $dir -File
    $videos = $dateien | Where-Object { $videoExt -contains $_.Extension.ToLower() }
    $txts = $dateien | Where-Object { $_.Extension -eq '.txt' -and $_.BaseName -notmatch ' Titeltext$' }
    $roh = foreach ($t in $txts) { $videos | Where-Object { $_.BaseName -eq $t.BaseName } | Select-Object -First 1 }
    $rohNamen = @($roh | ForEach-Object { $_.Name })
    # Hintergrund = jedes andere Video; alles, was mit dem Videonamen beginnt (z. B. "<Name> fertig.mp4" aus MAGIX), zaehlt nicht
    $rohBasen = @($roh | ForEach-Object { $_.BaseName })
    $hinter = @($videos | Where-Object { $b = $_.BaseName; $b -notmatch ' (Vorspann|Abspann|fertig)( v\d+)?$' -and -not ($rohBasen | Where-Object { $b.StartsWith($_, [StringComparison]::OrdinalIgnoreCase) }) })
    $musik = @($dateien | Where-Object { $audioExt -contains $_.Extension.ToLower() })
    return @{ Roh = @($roh); Hintergrund = $hinter; Musik = $musik }
}

function Get-TeilInfo($rohDatei) {
    $name = $rohDatei.BaseName
    if ($name -notmatch $teilMuster) { return $null }
    $nr = [int]$Matches.nr; $schluessel = (($Matches.vor + '|' + $Matches.nach.Trim()) -replace '\s+', ' ').ToLower()
    # alle Teile: im selben Ordner und in Nachbarordnern (eine Ebene darueber)
    $suche = @($rohDatei.Directory.FullName) + @(Get-ChildItem -LiteralPath $rohDatei.Directory.Parent.FullName -Directory | ForEach-Object FullName)
    $nummern = foreach ($d in ($suche | Select-Object -Unique)) {
        Get-ChildItem -LiteralPath $d -File -Filter *.avi | ForEach-Object {
            if ($_.BaseName -match $teilMuster) {
                $k = (($Matches.vor + '|' + $Matches.nach.Trim()) -replace '\s+', ' ').ToLower()
                if ($k -eq $schluessel) { [int]$Matches.nr }
            }
        }
    }
    $max = ($nummern | Measure-Object -Maximum).Maximum
    return @{ Nr = $nr; Letzter = ($nr -ge $max) }
}

function Read-Titeltext($datei, $ordnerName) {
    $t = @{ Zeit = ''; Titel = ''; Untertitel = ''; Inhalt = @(); Abspann = @() }
    foreach ($z in [IO.File]::ReadAllLines($datei, $utf8)) {
        if ($z -match '^\s*(Zeit|Titel|Untertitel|Inhalt|Abspann)\s*:\s*(.*)$') {
            $wert = $Matches[2].Trim()
            if ($Matches[1] -in 'Inhalt', 'Abspann') { if ($wert) { $t[$Matches[1]] += $wert } } else { $t[$Matches[1]] = $wert }
        }
    }
    if (-not $t.Zeit -and $ordnerName -match '(19|20)\d\d') { $t.Zeit = $Matches[0] }
    return $t
}

# mittlere Helligkeit (Y 0..255) des Hintergrund-Videos, 1 Bild pro Sekunde
function Helligkeit($datei) {
    $ErrorActionPreference = 'Continue'
    $log = & $ff -hide_banner -loglevel info -i $datei -an -vf 'fps=1,scale=180:144,signalstats,metadata=mode=print:key=lavfi.signalstats.YAVG' -f null - 2>&1 | Out-String
    $werte = [regex]::Matches($log, 'YAVG=([\d.]+)') | ForEach-Object { [double]::Parse($_.Groups[1].Value, $inv) }
    if (-not $werte) { return 115 }
    return ($werte | Measure-Object -Average).Average
}

# ---------- Hintergrund-Filter ----------
function Hintergrund-Filter($info, $start, $brauche) {
    # Helligkeit angleichen: Ziel ca. Y 60 nach dem Abdunkeln (dunkle Clips per Gamma anheben)
    $y = $info.Helligkeit
    $gamma = [math]::Min(2.2, [math]::Max(1.0, [math]::Log($y / 255) / [math]::Log(105 / 255)))
    $hell = [math]::Max(-0.35, [math]::Min(-0.15, -0.22 - ([math]::Max(0, $y - 120) / 255) * 0.8))
    $f = @()
    if ($info.Zeilensprung) { $f += 'bwdif=mode=send_frame' }
    if ($info.B -eq 720 -and $info.H -in 576, 480) { $f += 'crop=698:' + ($info.H - 14) + ':8:4' }   # DV-Raender weg
    $f += 'scale=trunc(iw*sar/2)*2:ih', 'setsar=1'
    $f += 'scale=768:576:force_original_aspect_ratio=increase:flags=lanczos', 'crop=768:576'
    $verf = $info.Dauer - $start
    $f += 'setpts=PTS-STARTPTS'
    if ($verf -lt $brauche) { $f += 'setpts=PTS*' + (N ($brauche / [math]::Max(0.5, $verf) * 1.02)) }   # zu kurz: langsamer
    $f += 'fps=25', 'gblur=sigma=9', "eq=gamma=$(N $gamma)", "eq=brightness=$(N $hell):saturation=0.7", 'vignette=PI/4', 'drawbox=x=0:y=0:w=iw:h=ih:color=black@0.15:t=fill'
    return ($f -join ',')
}

function Pruefsumme($teile) {
    $s = ($teile -join "`n")
    $h = [Security.Cryptography.SHA1]::Create().ComputeHash($utf8.GetBytes($s))
    return ([BitConverter]::ToString($h) -replace '-', '').Substring(0, 16)
}
function Alte-Pruefsumme($mp4) {
    if (-not (Test-Path -LiteralPath $mp4)) { return '' }
    return (& $ffp -v error -show_entries format_tags=comment -of default=nw=1:nk=1 $mp4 | Out-String).Trim()
}
function Datei-Kennung($f) { '{0}|{1}|{2}' -f $f.Name, $f.Length, $f.LastWriteTimeUtc.Ticks }

$gold = '0xE8C77A'; $schatten = 'shadowcolor=black@0.6:shadowx=2:shadowy=2'
$fTitel = Get-Font 'georgia.ttf'; $fKursiv = Get-Font 'georgiai.ttf'; $fLeicht = Get-Font 'segoeuil.ttf'; $fNormal = Get-Font 'segoeui.ttf'
$EinSek = 2.0; $AusSek = 3.0
$maxW = 660   # nutzbare Breite auf der 768er-Flaeche (Titelsicherheit)

function Ein($a, $d = 1.0) { "alpha='clip((t-$(N $a))/$(N $d),0,1)'" }

function Render($ziel, $vf, $af, $dauer, $hg, $hgStart, $musik, $musikStart, $summe, $work) {
    $ErrorActionPreference = 'Continue'
    $tmp = Join-Path $work 'out.mp4'
    $vfDatei = Join-Path $work 'vf.txt'; [IO.File]::WriteAllText($vfDatei, $vf, $utf8)
    & $ff -hide_banner -loglevel error -y -ss (N $hgStart) -i $hg.FullName -ss (N $musikStart) -stream_loop -1 -i $musik.FullName `
        -map 0:v -map 1:a -/vf $vfDatei -af $af -t (N $dauer) `
        -c:v libx264 -preset slow -crf 16 -profile:v high -pix_fmt yuv420p -r 25 `
        -c:a aac -b:a 192k -ar 48000 -ac 2 -metadata comment=$summe -movflags +faststart $tmp
    if ($LASTEXITCODE) { throw "ffmpeg Fehler ($LASTEXITCODE) bei $ziel" }
    # gesperrt (z. B. in MAGIX geoeffnet)? -> unter naechstem freien Namen "... v2.mp4", "... v3.mp4" speichern (Wunsch User)
    try { Move-Item -LiteralPath $tmp -Destination $ziel -Force -ErrorAction Stop; return $ziel }
    catch {
        $basis = [IO.Path]::Combine((Split-Path $ziel), ([IO.Path]::GetFileNameWithoutExtension($ziel) -replace ' v\d+$', ''))
        for ($k = 2; $k -lt 100; $k++) {
            $neu = "$basis v$k.mp4"
            if (Test-Path -LiteralPath $neu) { continue }
            Move-Item -LiteralPath $tmp -Destination $neu -ErrorAction Stop; return $neu
        }
        throw "kein freier Dateiname fuer $ziel"
    }
}
# neueste vorhandene Fassung: "<basis>.mp4" oder "<basis> vN.mp4" mit hoechstem N
function Neueste-Fassung($dir, $basis) {
    $best = Join-Path $dir "$basis.mp4"; $max = 1
    Get-ChildItem -LiteralPath $dir -File -Filter "$basis v*.mp4" | ForEach-Object {
        if ($_.BaseName -match ' v(\d+)$' -and [int]$Matches[1] -gt $max) { $max = [int]$Matches[1]; $best = $_.FullName }
    }
    return $best
}

# ---------- Vorspann ----------
function Vorspann($e) {
    $t = $e.Text; $work = $e.Work
    $n = 0
    function Save-Text($text) { $script:tn++; $p = Join-Path $work "t$script:tn.txt"; [IO.File]::WriteAllText($p, $text, $utf8); return ($p -replace '\\', '/' -replace ':', '\:') }

    $titel = Einpassen $t.Titel 'Georgia' 0 62 $maxW 2 0.7
    $unter = if ($t.Untertitel) { Einpassen $t.Untertitel 'Georgia' 2 34 $maxW 2 0.75 } else { $null }
    $teilZeile = if ($e.Teil) { "Teil $($e.Teil.Nr)" } else { '' }
    $inhalt = @(); $inhPx = 24
    foreach ($z in $t.Inhalt) { $p = Einpassen $z 'Segoe UI' 0 24 $maxW 1 0.8; $inhPx = [math]::Min($inhPx, $p.Px); $inhalt += $z }

    # Hoehen berechnen und Block senkrecht mittig setzen (sicherer Bereich 50..526)
    $hZeit = if ($t.Zeit) { 42 } else { 0 }
    $hTitel = $titel.Zeilen.Count * [math]::Round($titel.Px * 1.18)
    $hLinie = 26
    $hUnter = if ($unter) { $unter.Zeilen.Count * [math]::Round($unter.Px * 1.3) } else { 0 }
    $hTeil = if ($teilZeile) { 40 } else { 0 }
    $inhAbst = [math]::Round($inhPx * 1.42)
    $hInhalt = if ($inhalt.Count) { 26 + $inhalt.Count * $inhAbst } else { 0 }
    $gesamt = $hZeit + $hTitel + $hLinie + $hUnter + $hTeil + $hInhalt
    $y = [math]::Max(40, [math]::Round((576 - $gesamt) / 2) - 10)

    $zeitpunkt = $EinSek - 0.6   # erster Text, waehrend das Bild noch einblendet
    $v = @()
    if ($t.Zeit) {
        $v += "drawtext=fontfile='$fLeicht':textfile='$(Save-Text (Spaced $t.Zeit))':expansion=none:fontsize=26:fontcolor=$($gold):x=(w-text_w)/2:y=$($y):$(Ein $zeitpunkt)"
        $y += $hZeit; $zeitpunkt += 0.5
    }
    foreach ($z in $titel.Zeilen) {
        $v += "drawtext=fontfile='$fTitel':textfile='$(Save-Text $z)':expansion=none:fontsize=$($titel.Px):fontcolor=white:$($schatten):x=(w-text_w)/2:y='$($y)+22*pow(1-clip((t-$(N $zeitpunkt))/1.1,0,1),3)':$(Ein $zeitpunkt 1.1)"
        $y += [math]::Round($titel.Px * 1.18); $zeitpunkt += 0.4
    }
    $yl = $y + 6; $tl = $zeitpunkt + 0.3
    $v += "drawbox=x='(iw-260*clip((t-$(N $tl))/0.9,0,1))/2':y=$($yl):w='max(2,260*clip((t-$(N $tl))/0.9,0,1))':h=2:color=$($gold)@0.9:t=fill:enable='gte(t,$(N $tl))'"
    $y += $hLinie; $zeitpunkt = $tl + 0.5
    if ($unter) {
        foreach ($z in $unter.Zeilen) {
            $v += "drawtext=fontfile='$fKursiv':textfile='$(Save-Text $z)':expansion=none:fontsize=$($unter.Px):fontcolor=white:$($schatten):x=(w-text_w)/2:y=$($y):$(Ein $zeitpunkt)"
            $y += [math]::Round($unter.Px * 1.3); $zeitpunkt += 0.3
        }
    }
    if ($teilZeile) {
        $v += "drawtext=fontfile='$fLeicht':textfile='$(Save-Text (Spaced $teilZeile))':expansion=none:fontsize=26:fontcolor=$($gold):x=(w-text_w)/2:y=$($y + 6):$(Ein $zeitpunkt)"
        $y += $hTeil; $zeitpunkt += 0.4
    }
    if ($inhalt.Count) {
        $y += 26; $zeitpunkt += 0.6
        foreach ($z in $inhalt) {
            $v += "drawtext=fontfile='$fNormal':textfile='$(Save-Text $z)':expansion=none:fontsize=$($inhPx):fontcolor=white:$($schatten):x=(w-text_w)/2:y=$($y):$(Ein $zeitpunkt)"
            $y += $inhAbst; $zeitpunkt += 0.45
        }
    }
    # Dauer: bis alles da ist + Lesezeit (ca. 3 Woerter/s, mind. 3 s) + Ausblenden; 10..20 s
    $woerter = (($t.Titel, $t.Untertitel) + $t.Inhalt -join ' ' -split '\s+' | Where-Object { $_ }).Count
    $dauer = [math]::Round([math]::Min(20, [math]::Max($VorspannMin, $zeitpunkt + 0.5 + [math]::Max(3, $woerter / 3.0) + $AusSek)), 1)

    $vf = (Hintergrund-Filter $e.HgInfo $e.HgStartV ($dauer + 0.5)) + ',' + ($v -join ',')
    $vf += ",fade=t=in:d=$(N $EinSek),fade=t=out:st=$(N ($dauer - $AusSek)):d=$(N $AusSek),scale=720:576:flags=lanczos,setsar=16/15,format=yuv420p"
    $af = "aresample=48000,afade=t=in:d=$(N $EinSek),afade=t=out:st=$(N ($dauer - $AusSek)):d=$(N $AusSek),volume=0.9"
    return @{ VF = $vf; AF = $af; Dauer = $dauer }
}

# ---------- Abspann ----------
function Abspann($e) {
    $work = $e.Work
    function Save-Text($text) { $script:tn++; $p = Join-Path $work "t$script:tn.txt"; [IO.File]::WriteAllText($p, $text, $utf8); return ($p -replace '\\', '/' -replace ':', '\:') }
    $mitTeil = $e.Teil -and -not $e.Teil.Letzter
    $ende = if ($e.Teil) { "Ende Teil $($e.Teil.Nr)" } else { 'Ende' }
    if ($e.Teil -and $e.Teil.Letzter) { $ende = 'Ende' }
    $px = if ($ende.Length -gt 6) { 64 } else { 78 }
    $extra = @($e.Text.Abspann)
    $y0 = 222 - ($(if ($mitTeil) { 22 } else { 0 })) - 20 * $extra.Count
    $v = @()
    $v += "drawtext=fontfile='$fKursiv':textfile='$(Save-Text $ende)':expansion=none:fontsize=$($px):fontcolor=white:$($schatten):x=(w-text_w)/2:y='$($y0)+18*pow(1-clip((t-1.4)/1.2,0,1),3)':$(Ein 1.4 1.2)"
    $yl = $y0 + [math]::Round($px * 1.35)
    $v += "drawbox=x='(iw-200*clip((t-2.2)/0.8,0,1))/2':y=$($yl):w='max(2,200*clip((t-2.2)/0.8,0,1))':h=2:color=$($gold)@0.9:t=fill:enable='gte(t,2.2)'"
    if ($mitTeil) {
        $v += "drawtext=fontfile='$fLeicht':textfile='$(Save-Text "weiter mit Teil $($e.Teil.Nr + 1)")':expansion=none:fontsize=32:fontcolor=$($gold):x=(w-text_w)/2:y=$($yl + 20):$(Ein 2.8)"
        $yl += 46
    }
    # zusaetzliche Zeilen aus dem Titeltext ("Abspann: ..."), weiss, unter der Linie
    $yz = $yl + 24; $tz = if ($mitTeil) { 3.4 } else { 2.8 }
    foreach ($z in $extra) {
        $p = Einpassen $z 'Segoe UI' 0 26 $maxW 1 0.8
        $v += "drawtext=fontfile='$fNormal':textfile='$(Save-Text $z)':expansion=none:fontsize=$($p.Px):fontcolor=white:$($schatten):x=(w-text_w)/2:y=$($yz):$(Ein $tz)"
        $yz += 38; $tz += 0.5
    }
    $dauer = [math]::Min(15, $(if ($mitTeil) { 10 } else { 8 }) + 1.5 * $extra.Count)
    $vf = (Hintergrund-Filter $e.HgInfo $e.HgStartA ($dauer + 0.5)) + ',' + ($v -join ',')
    $vf += ",fade=t=in:d=$(N $EinSek),fade=t=out:st=$(N ($dauer - $AusSek)):d=$(N $AusSek),scale=720:576:flags=lanczos,setsar=16/15,format=yuv420p"
    $af = "aresample=48000,afade=t=in:d=$(N $EinSek),afade=t=out:st=$(N ($dauer - $AusSek)):d=$(N $AusSek),volume=0.9"
    return @{ VF = $vf; AF = $af; Dauer = $dauer }
}

# ================= Hauptteil =================
if ($Ordner) { $ordnerListe = @((Resolve-Path -LiteralPath $Ordner).Path) }
elseif ($Alle) { $ordnerListe = Get-ChildItem -LiteralPath $Wurzel -Directory -Recurse | ForEach-Object FullName }
else { throw 'Bitte -Ordner "<Pfad>" oder -Alle angeben.' }

$bericht = New-Object Collections.Generic.List[string]
$script:tn = 0
foreach ($dir in $ordnerListe) {
    $ein = Get-Eintraege $dir
    if (-not $ein.Roh.Count) { continue }
    $kurz = $dir.Substring([math]::Min($dir.Length, $Wurzel.Length)).TrimStart('\')
    if (-not $kurz) { $kurz = $dir }
    foreach ($roh in $ein.Roh) {
        $rohName = $roh.BaseName
        $infoTxt = Join-Path $dir "$rohName.txt"
        $hatInfo = (Get-Item -LiteralPath $infoTxt).Length -gt 0
        # Auftraege: normal einer; liegen "<Name> Teil N Titeltext.txt" daneben (eine .avi, in MAGIX in Teile geschnitten),
        # dann einer je Teil -> "<Name> Teil N Vorspann.mp4"; Hintergrund = Video mit "teil N" im Namen (sonst das einzige)
        $auftraege = @()
        $teilTexte = @(Get-ChildItem -LiteralPath $dir -File -Filter "$rohName Teil * Titeltext.txt" | Where-Object { $_.Name -match ' Teil (\d+) Titeltext\.txt$' })
        if ($teilTexte.Count) {
            $nrs = $teilTexte | ForEach-Object { if ($_.Name -match ' Teil (\d+) Titeltext\.txt$') { [int]$Matches[1] } }
            $maxNr = ($nrs | Measure-Object -Maximum).Maximum
            foreach ($nr in ($nrs | Sort-Object)) {
                $hgTeil = @($ein.Hintergrund | Where-Object { $_.BaseName -match "teil\s*0*$nr(\D|$)" })
                if (-not $hgTeil.Count -and $ein.Hintergrund.Count -eq 1) { $hgTeil = $ein.Hintergrund }
                $auftraege += @{ Name = "$rohName Teil $nr"; TitelTxt = (Join-Path $dir "$rohName Teil $nr Titeltext.txt"); Teil = @{ Nr = $nr; Letzter = ($nr -ge $maxNr) }; Hg = $hgTeil }
            }
        } else {
            $auftraege += @{ Name = $rohName; TitelTxt = (Join-Path $dir "$rohName Titeltext.txt"); Teil = (Get-TeilInfo $roh); Hg = $ein.Hintergrund }
        }
    foreach ($auf in $auftraege) {
        $name = $auf.Name; $titelTxt = $auf.TitelTxt
        if (-not (Test-Path -LiteralPath $titelTxt)) {
            if ($hatInfo) { $bericht.Add("FEHLT TITELTEXT  $kurz\$name  (Infos da - Claude formuliert den Text)") }
            else { $bericht.Add("leer             $kurz\$name") }
            continue
        }
        if (@($auf.Hg).Count -ne 1) { $bericht.Add("HINTERGRUND?     $kurz\$name  ($(@($auf.Hg).Count) passende Videos statt genau 1; im Ordner: $($ein.Hintergrund.Name -join ', '))"); continue }
        if ($ein.Musik.Count -ne 1) { $bericht.Add("MUSIK?           $kurz\$name  ($($ein.Musik.Count) Musikdateien statt genau 1)"); continue }
        if ($hatInfo -and (Get-Item -LiteralPath $infoTxt).LastWriteTime -gt (Get-Item -LiteralPath $titelTxt).LastWriteTime) {
            $bericht.Add("HINWEIS          $kurz\$name  (.txt neuer als Titeltext - Text evtl. neu formulieren)")
        }
        $hg = @($auf.Hg)[0]; $musik = $ein.Musik[0]
        $text = Read-Titeltext $titelTxt (Split-Path $dir -Leaf)
        if (-not $text.Titel) { $bericht.Add("KEIN TITEL       $kurz\$name  (Zeile 'Titel:' fehlt im Titeltext)"); continue }
        $teil = $auf.Teil
        $grund = @($version, (Datei-Kennung $hg), (Datei-Kennung $musik), [IO.File]::ReadAllText($titelTxt, $utf8))
        if ($teil) { $grund += "Teil $($teil.Nr) letzter=$($teil.Letzter)" }
        $summeV = Pruefsumme ($grund + 'V'); $summeA = Pruefsumme ($grund + 'A')
        $zielV = Neueste-Fassung $dir "$name Vorspann"; $zielA = Neueste-Fassung $dir "$name Abspann"
        $tunV = $Neu -or (Alte-Pruefsumme $zielV) -ne $summeV
        $tunA = $Neu -or (Alte-Pruefsumme $zielA) -ne $summeA
        if (-not ($tunV -or $tunA)) { $bericht.Add("aktuell          $kurz\$name"); continue }
        if ($NurPruefen) { $bericht.Add("ZU RECHNEN       $kurz\$name  (" + (@(if ($tunV) { 'Vorspann' }; if ($tunA) { 'Abspann' }) -join ' + ') + ')'); continue }

        $hgInfo = Probe $hg.FullName; $mInfo = Probe $musik.FullName
        $hgInfo.Helligkeit = Helligkeit $hg.FullName
        $work = Join-Path $env:TEMP ('titelclips_' + (Pruefsumme @($dir, $name)))
        New-Item -ItemType Directory -Force $work | Out-Null
        $e = @{ Text = $text; Teil = $teil; HgInfo = $hgInfo; Work = $work; HgStartV = 0; HgStartA = 0 }
        $erg = @()
        try {
            if ($tunV) {
                $r = Vorspann $e
                $p = Render $zielV $r.VF $r.AF $r.Dauer $hg 0 $musik 0 $summeV $work
                $erg += "Vorspann $($r.Dauer) s" + $(if ($p -ne $zielV) { " -> GESPERRT, neu als: $(Split-Path $p -Leaf)" })
            }
            if ($tunA) {
                # Abspann: Ende des Hintergrund-Videos und natuerlicher Schluss der Musik
                $r0 = Abspann $e
                $e.HgStartA = [math]::Max(0, $hgInfo.Dauer - $r0.Dauer - 0.5)
                $r = Abspann $e
                $mStart = [math]::Max(0, $mInfo.Dauer - $r.Dauer - 0.3)
                $p = Render $zielA $r.VF $r.AF $r.Dauer $hg $e.HgStartA $musik $mStart $summeA $work
                $erg += "Abspann $($r.Dauer) s" + $(if ($p -ne $zielA) { " -> GESPERRT, neu als: $(Split-Path $p -Leaf)" })
            }
            $bericht.Add("GERECHNET        $kurz\$name  (" + ($erg -join ', ') + ')')
        } catch { $bericht.Add("FEHLER           $kurz\$name  ($($_.Exception.Message) @ Zeile $($_.InvocationInfo.ScriptLineNumber))") }
    }
    }
}
''
'===== Ergebnis ====='
$bericht | ForEach-Object { $_ }
