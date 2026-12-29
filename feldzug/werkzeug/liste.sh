#!/bin/bash
# Nach jeder Änderung an modelle/ ausführen: Größe und Prüfsumme je Datei. Ohne neue Liste behalten Browser das alte Modell.
cd "$(dirname "$0")/../modelle" || exit 1
{ echo '{'; find . -type f \( -name '*.bin' -o -name '*.glb' \) | sed 's#^\./##' | LC_ALL=C sort | while read -r f; do printf '"%s":[%s,"%s"]\n' "$f" "$(stat -c %s "$f")" "$(sha1sum "$f" | cut -c1-10)"; done | sed '$!s/$/,/'; echo '}'; } > liste.json
grep -c : liste.json
