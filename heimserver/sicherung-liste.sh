#!/bin/sh
# Listet Dateien für die PC-Sicherung (hole-sicherung.ps1): Pfad<TAB>Größe<TAB>Änderungszeit
# Erlaubt sind nur die Ordner reise-fotos und assist; Zwischenspeicher, Reisepakete und Geofabrik-Kartendateien (jederzeit neu holbar) und Fehlersuch-Datei werden ausgelassen.
case "$1" in reise-fotos|assist) ;; *) exit 1 ;; esac
cd "/opt/heimserver/data/$1" 2>/dev/null || exit 0
find . -type f -not -path './cache/*' -not -path './pakete/*' -not -path './osm/*' -not -name '*.tmp' -not -name 'letzte-antwort.json' -printf '%P\t%s\t%T@\n'
