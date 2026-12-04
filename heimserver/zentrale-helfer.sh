#!/bin/sh
# Hilfsskript fuer die Heimserver-Zentrale. Laeuft als root (sudoers erlaubt dem Benutzer heimserver NUR dieses Skript).
# Es kann nur die hier fest eingetragenen Dinge tun:
#   zentrale-helfer smart                     SMART-Werte aller Platten als JSON-Zeilen (schlafende Platten werden NICHT geweckt)
#   zentrale-helfer dienst start|stop|restart <dienst>
#   zentrale-helfer log <dienst>              letzte 150 Protokollzeilen
#   zentrale-helfer samba                     wer gerade auf die Freigaben zugreift (JSON)
# Installiert nach /usr/local/sbin/zentrale-helfer (root:root, 755).

DIENSTE="heimserver bundesliga-discord tippspiel-discord jellyfin smbd nmbd tailscaled smartmontools ssh usb-hub-fix"

erlaubt() {
  for d in $DIENSTE; do [ "$d" = "$1" ] && return 0; done
  echo "Dienst nicht erlaubt: $1" >&2; exit 2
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
  *)
    echo "Aufruf: zentrale-helfer smart | dienst start|stop|restart <dienst> | log <dienst> | samba" >&2; exit 1 ;;
esac
