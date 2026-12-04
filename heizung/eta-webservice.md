# ETA-Kessel – Webservice (nur lesen!)

ETAtouch SH40 Twin, `http://192.168.133.38:8080`, API 1.2, freigeschaltet am 4.12.2026.
Nur GET verwenden – POST auf /user/var würde Werte am Kessel ändern.

- `/user/menu` – ganzer Menübaum (~85 kB, langsam, Antwort kann abbrechen → neu laden)
- `/user/var/<uri>` – ein Wert: `strValue` (fertig formatiert) + Rohwert/`scaleFactor`
- `/user/errors` – aktive Störungen (`<error>`-Elemente je fub)

| Wert | URI | Beispiel 4.12. |
|---|---|---|
| Holzkessel Zustand | /48/10391/0/0/12000 | Heizen |
| Pelletsbrenner Zustand | /40/10401/0/0/19402 | Ausgeschaltet |
| Kesseltemperatur / Soll | /48/10391/0/11109/0, /48/10391/0/0/12001 | 76 / 80 °C |
| Abgas | /48/10391/0/11110/0 | 216 °C |
| Restsauerstoff | /48/10391/0/11108/2060 | 4,1 % |
| Kesseldruck | /48/10391/0/0/12180 | 1,58 bar |
| Isoliertür | /48/10391/0/11193/0 | Geschlossen |
| Puffer Ladezustand | /120/10601/0/0/12528 | 27 % |
| Puffer Fühler 1–4 | /120/10601/0/11327/0 … 11330/0 | 69/35/35/34 °C |
| Puffer Status | /120/10601/0/0/12208 | Laden |
| Außentemperatur | /120/10601/0/0/12197 | 0,8 °C |
| Warmwasser (FWM) | /79/10531/0/11148/0 | 38 °C |
| Heizkreise Status | /120/10101, 10102 (FBH), 10103 + /0/0/12090 | Ein [Heizen] |
| Holz Volllaststunden | /48/10391/0/0/12153 | 3791 h |
| Holz Heizbetriebe / Zündungen | /48/10391/0/0/12017, 12018 | 838 / 370 |
| Laufzeit Abgasgebläse | /48/10391/0/0/12299 | 5178 h |
| Pellet Volllaststunden | /40/10401/0/0/12153 | 187 h |
| Pellet Gesamtverbrauch | /40/10401/0/0/12016 | 1460 kg |
| Pellet Heizbetriebe | /40/10401/0/0/12017 | 190 |
| Inhalt Pelletsbehälter | /40/10401/0/0/12011 | 60 kg |
| Pelletslager Vorrat | /40/10201/0/0/12015 | 195 kg |

Wärmemengenzähler (/48/10391/14877/…) liefert "xxx" → nicht verbaut.
