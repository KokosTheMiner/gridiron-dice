#!/bin/sh
# Hilfsskript fuer die Heimserver-Zentrale. Laeuft als root (sudoers erlaubt dem Benutzer heimserver NUR dieses Skript).
# Es kann nur die hier fest eingetragenen Dinge tun:
#   zentrale-helfer smart                     SMART-Werte aller Platten als JSON-Zeilen (schlafende Platten werden NICHT geweckt)
#   zentrale-helfer dienst start|stop|restart <dienst>
#   zentrale-helfer log <dienst>              letzte 150 Protokollzeilen
#   zentrale-helfer samba                     wer gerade auf die Freigaben zugreift (JSON)
#   zentrale-helfer installiere <modul>       Modul installieren (nur die unten eingetragenen)
#   zentrale-helfer entferne <modul>          Modul wieder entfernen
# Installiert nach /usr/local/sbin/zentrale-helfer (root:root, 755).

DIENSTE="heimserver bundesliga-discord tippspiel-discord jellyfin smbd nmbd tailscaled smartmontools ssh usb-hub-fix AdGuardHome"

erlaubt() {
  for d in $DIENSTE; do [ "$d" = "$1" ] && return 0; done
  echo "Dienst nicht erlaubt: $1" >&2; exit 2
}

installiere_adguard() {
  set -e
  [ -x /opt/AdGuardHome/AdGuardHome ] && { echo "AdGuard Home ist schon installiert"; exit 0; }
  T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
  U=https://github.com/AdguardTeam/AdGuardHome/releases/latest/download
  echo "Lade AdGuard Home von GitHub ..."
  curl -fsSL --retry 3 -o "$T/checksums.txt" "$U/checksums.txt"
  curl -fsSL --retry 3 -o "$T/AdGuardHome_linux_amd64.tar.gz" "$U/AdGuardHome_linux_amd64.tar.gz"
  soll=$(grep -E '[ /]AdGuardHome_linux_amd64\.tar\.gz$' "$T/checksums.txt" | awk '{print $1}')
  ist=$(sha256sum "$T/AdGuardHome_linux_amd64.tar.gz" | awk '{print $1}')
  [ -n "$soll" ] && [ "$soll" = "$ist" ] || { echo "Pruefsumme stimmt nicht - Abbruch" >&2; exit 3; }
  echo "Pruefsumme OK, entpacke nach /opt/AdGuardHome ..."
  tar -xzf "$T/AdGuardHome_linux_amd64.tar.gz" -C /opt
  echo "Richte Dienst ein ..."
  # AdGuard merkt sich den aktuellen Ordner als Arbeitsordner -> vorher hineinwechseln
  cd /opt/AdGuardHome
  /opt/AdGuardHome/AdGuardHome -s install >/dev/null 2>&1
  systemctl is-active --quiet AdGuardHome && echo "AdGuard Home laeuft."
}

# Nach der Einrichtung: /etc/hosts nicht ausliefern (sonst bekaemen Geraete fuer heimserver.fritz.box 127.0.1.1)
feinschliff_adguard() {
  Y=/opt/AdGuardHome/AdGuardHome.yaml
  [ -f "$Y" ] || { echo "AdGuard noch nicht eingerichtet" >&2; exit 2; }
  grep -q '^  hostsfile_enabled: true' "$Y" || exit 0
  systemctl stop AdGuardHome
  sed -i 's/^  hostsfile_enabled: true/  hostsfile_enabled: false/' "$Y"
  systemctl start AdGuardHome
  echo "Hosts-Datei ausgeschaltet."
}

entferne_adguard() {
  if [ -x /opt/AdGuardHome/AdGuardHome ]; then /opt/AdGuardHome/AdGuardHome -s uninstall >/dev/null 2>&1 || true; fi
  systemctl stop AdGuardHome 2>/dev/null || true
  rm -rf /opt/AdGuardHome /etc/systemd/system/AdGuardHome.service
  systemctl daemon-reload
  echo "AdGuard Home entfernt."
}

case "$1" in
  smart)
    for d in /sys/block/sd*; do
      [ -e "$d" ] || continue
      dev=/dev/$(basename "$d")
      if readlink -f "$d" | grep -q /usb; then
        out=$(smartctl -n standby -j -a -d sat "$dev" 2>/dev/null)
        # manche USB-Gehaeuse koennen kein SAT -> automatisch probieren
        echo "$out" | grep -q -e '"model_name"' -e STANDBY || out=$(smartctl -n standby -j -a "$dev" 2>/dev/null)
      else
        out=$(smartctl -n standby -j -a "$dev" 2>/dev/null)
      fi
      printf '%s\n' "$out" | tr -d '\n'
      echo
    done ;;
  dienst)
    case "$2" in start|stop|restart) ;; *) echo "Aktion nicht erlaubt" >&2; exit 2 ;; esac
    erlaubt "$3"
    # Ohne diese Dienste kaeme man nicht mehr an den Server heran -> nie stoppen, nur neu starten
    case "$3" in heimserver|ssh|tailscaled) [ "$2" = stop ] && { echo "$3 darf nicht gestoppt werden" >&2; exit 2; } ;; esac
    exec systemctl --no-block "$2" "$3.service" ;;
  log)
    erlaubt "$2"
    exec journalctl -u "$2.service" -n 150 --no-pager -o short-iso ;;
  samba)
    exec smbstatus --json ;;
  monatssicherung)
    # Status der monatlichen Plattensicherung (Skript von kokos, nur diese eine Datei lesen)
    F=/home/kokos/plattencheck/monatlich-status.json
    if [ -f "$F" ]; then head -c 4000 "$F"; else echo null; fi ;;
  installiere)
    case "$2" in adguard) installiere_adguard ;; *) echo "Unbekanntes Modul: $2" >&2; exit 2 ;; esac ;;
  entferne)
    case "$2" in adguard) entferne_adguard ;; *) echo "Unbekanntes Modul: $2" >&2; exit 2 ;; esac ;;
  feinschliff)
    case "$2" in adguard) feinschliff_adguard ;; *) echo "Unbekanntes Modul: $2" >&2; exit 2 ;; esac ;;
  *)
    echo "Aufruf: zentrale-helfer smart | dienst start|stop|restart <dienst> | log <dienst> | samba | installiere|entferne <modul>" >&2; exit 1 ;;
esac
