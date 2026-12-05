#!/bin/bash
# Entfernt AdGuard Home vom Heimserver, sobald kein Geraet im Heimnetz mehr danach fragt,
# spaetestens am FRIST-Datum. Laeuft als root ueber adguard-abbau.timer (alle 6 Stunden).
# Hintergrund: Fritz!Box-DNS wurde am 5.12.2026 wieder auf die Fritz!Box gestellt; Geraete mit altem
# DHCP-Lease fragen AdGuard noch eine Weile.  Aufruf mit "probe" = nur pruefen, nichts loeschen.
FRIST=2026-12-15
ZUGANG=/opt/heimserver/data/module/adguard.json
EIGENE="127.0.0.1 ::1 192.168.133.167 192.168.133.169"

fertig() {
  systemctl disable --now adguard-abbau.timer >/dev/null 2>&1
  echo "$1"; exit 0
}

[ -x /opt/AdGuardHome/AdGuardHome ] || fertig "AdGuard ist nicht (mehr) installiert - Timer abgeschaltet."

geraete=$(python3 - "$ZUGANG" "$EIGENE" <<'EOF'
import json, sys, base64, urllib.request, datetime
z = json.load(open(sys.argv[1])); eigene = set(sys.argv[2].split())
req = urllib.request.Request("http://127.0.0.1:3000/control/querylog?limit=1000",
  headers={"Authorization": "Basic " + base64.b64encode((z["name"] + ":" + z["passwort"]).encode()).decode()})
d = json.load(urllib.request.urlopen(req, timeout=20))["data"]
jetzt = datetime.datetime.now(datetime.timezone.utc); g = set()
for x in d:
    t = datetime.datetime.fromisoformat(x["time"].replace("Z", "+00:00"))
    if (jetzt - t).total_seconds() < 24 * 3600 and x["client"] not in eigene:
        g.add(x["client"] + "(" + ((x.get("client_info") or {}).get("name") or "?") + ")")
print(" ".join(sorted(g)))
EOF
) || { echo "AdGuard-Abfrage fehlgeschlagen"; geraete="?"; }

heute=$(date +%F)
if [ -z "$geraete" ]; then grund="seit 24 Stunden fragt kein Geraet mehr"
elif [ ! "$heute" \< "$FRIST" ]; then grund="Frist $FRIST erreicht (fragen noch: $geraete)"
else echo "AdGuard bleibt noch - es fragen in den letzten 24 h: $geraete"; exit 0
fi

[ "$1" = probe ] && { echo "PROBE: wuerde jetzt entfernen, weil $grund"; exit 0; }
echo "Entferne AdGuard: $grund"
/usr/local/sbin/zentrale-helfer entferne adguard
rm -f "$ZUGANG"
fertig "AdGuard entfernt ($heute) - Timer abgeschaltet."
