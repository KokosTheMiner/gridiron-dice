#!/bin/bash
# Nach jeder Änderung an modelle/ ausführen: Größe und Prüfsumme je Datei. Ohne neue Liste behalten Browser das alte Modell.
cd "$(dirname "$0")/../modelle" || exit 1
{ echo '{'; { find . -type f \( -name '*.bin' -o -name '*.glb' \) | sed 's#^\./##'; ls ../bilder/depot.jpg ../bilder/hangar.jpg ../bilder/kasernenhof.jpg; } | LC_ALL=C sort | while read -r f; do printf '"%s":[%s,"%s"]\n' "$f" "$(stat -c %s "$f")" "$(sha1sum "$f" | cut -c1-10)"; done | sed '$!s/$/,/'; echo '}'; } > liste.json
grep -c : liste.json
# dasselbe für Bilder, Filme und Töne, die sich die installierte Fassung holt (app.js). Der kleine Paradefilm und die drei nicht mehr benutzten Filme fehlen mit Absicht
cd .. || exit 1
{ echo '{'; { find bilder musik sounds filme -type f \( -name '*.jpg' -o -name '*.png' -o -name '*.webp' -o -name '*.mp3' -o -name '*.mp4' \) | grep -v -E '^filme/(parade-klein|hq|hq-sieg|hq-frei)\.mp4$|^bilder/(depot|hangar|kasernenhof)\.jpg$' | LC_ALL=C sort | while read -r f; do printf '"%s":[%s,"%s"]\n' "$f" "$(stat -c %s "$f")" "$(sha1sum "$f" | cut -c1-10)"; done; } | sed '$!s/$/,/'; echo '}'; } > app-liste.json
grep -c : app-liste.json
