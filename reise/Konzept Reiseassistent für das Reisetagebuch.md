# Konzept: Reiseassistent für das Reisetagebuch

Stand: 27.11.2026 · Entwurf 1 (zum Kommentieren)

## Ziel

Am Vorabend eines Reisetags schlägt die App Ziele und Übernachtungsplätze vor, du entscheidest, und die App bereitet die Buchung vor. Geplant wird weiter nur einen Tag im Voraus, nichts davon verpflichtet zu einer Vorausplanung.

## Was die App heute schon kann

- Offline-App (PWA) mit eigenem Speicher auf dem Handy, Offline-Karten, GPS und Tagesposition
- Reiter **Plan** mit Orte, Tage, Packen, To-dos, Buchung. Orte lassen sich suchen und einem Tag zuweisen
- Ortssuche und Karte über OpenStreetMap, Wetter über Open-Meteo
- Heimserver (Tailscale) für Abgleich, Fotos und Erinnerungen
- Eine Ausgaben-Funktion (Geld) scheint schon vorhanden zu sein, das muss Opus prüfen

## Ablauf im Urlaub (Vorschlag)

1. Abends Region oder Tagesziel eingeben (Ortssuche wie bisher)
2. App zeigt Vorschläge für Sehenswürdigkeiten, du merkst dir welche und weist sie dem Tag zu
3. App zeigt 3–4 Übernachtungsplätze in der Nähe des letzten Ziels
4. Du drückst „Auswählen“, der Platz landet im Reiter Buchung
5. App erzeugt den Buchungstext, du schickst ihn selbst ab
6. Am Tag selbst warnt die App, wenn die Ankunft nach Rezeptionsschluss droht

## Funktion 1: Sehenswürdigkeiten

Jede Karte enthält immer:

- Name, zwei Sätze Kurzinfo auf Deutsch
- Entfernung und Fahrzeit mit dem Auto (vom Standort bzw. vom Platz)
- Eintritt, oder „frei“, oder „nicht gefunden“
- Link zur offiziellen Seite, dazu „Auf Deutsch öffnen“ (Übersetzungslink)
- Parkinfo als eigene Zeile: Gebühr, Höhenbeschränkung, Zeiten
- Buttons „Merken“ und „Einem Tag zuweisen“

Regeln: Quelle und Abrufdatum anzeigen, nie einen Preis schätzen, fehlende Angaben als „nicht gefunden“ kennzeichnen.

Liste und Rubriken: Jede Karte trägt oben deutlich sichtbar ihre Art mit Symbol, zum Beispiel Burg oder Schloss, Stadt oder Ort, Park oder Garten, Natur und Aussichtspunkt, Museum, Kirche, Kloster oder Ruine, Sonstiges. Oben in der Liste kannst du nach Art filtern. Sortiert wird nach Entfernung oder nach Bewertung, du schaltest um.

Menge: Die erste Liste zeigt mindestens 5 verschiedene Ziele. Mit dem Button „Weitere laden“ kommen jeweils weitere dazu, bis nichts Passendes mehr gefunden wird.

Bewertung: Wo eine Quelle Sterne liefert, zeigt die Karte die Sterne und die Zahl der Bewertungen mit Quellenangabe (wenige Bewertungen sind weniger aussagekräftig, das steht dann dabei). Ohne Bewertung steht „keine Bewertung“, die App schätzt keine Sterne. Welche Quelle für die Sterne in Frage kommt und unter welchen Nutzungsbedingungen, klärt Opus.

## Funktion 2: Übernachtungsplätze

Pro Anfrage 3–4 Vorschläge, davon 2–3 Campingplätze und 1–2 Freisteh-Plätze (nur wenn plausibel möglich).

Jede Karte enthält:

- Name, Entfernung und Fahrzeit vom Tagesziel
- Preis pro Nacht (mit Quelle und Datum) oder „nicht gefunden“
- Öffnungs- und Rezeptionszeiten
- Link zur offiziellen Website, dazu „Auf Deutsch öffnen“
- Button „In Campercontact öffnen“
- Button „Auswählen“

Vorlaufzeit: Jede Platzkarte zeigt auch, wie früh man buchen muss (zum Beispiel „mind. 2 Tage vorher“, „nur online“, „keine Reservierung nötig“). Steht dazu nichts auf der Website, heißt es „Vorlaufzeit unbekannt, bitte anfragen“. Plätze, die für morgen nicht mehr buchbar wären, werden markiert oder nach hinten gereiht.

Art und Bewertung: Jede Platzkarte zeigt oben deutlich die Art mit Symbol (Campingplatz, Stellplatz, Freisteh-Platz). Wo eine Quelle Sterne liefert, steht die Sternebewertung mit Zahl der Bewertungen und Quellenangabe dabei, sonst „keine Bewertung“. Mit dem Button „Weitere laden“ kommen mehr Plätze, wenn die ersten 3–4 nicht passen. Die Sternquelle ist wie in Funktion 1 noch offen.

Quellen: OpenStreetMap, iOverlander, Google Places und eine Websuche des Assistenten, zusammengeführt (doppelte Plätze werden vereint). Wenn eine Region schwach abgedeckt ist, sagt die App das offen.

Campercontact: Die App liest dort nichts aus (keine Schnittstelle gefunden, AGB schränken Vervielfältigung ein). Der Button öffnet nur Campercontact an der richtigen Stelle, damit du selbst nachsiehst. Ob ein direkter Sprung auf den einzelnen Platz funktioniert, ist ungeprüft und muss am Handy getestet werden.

Freistehen: Eine Tabelle mit den Regeln pro Land, die du selbst pflegst und prüfst. Der Assistent schlägt nur Freisteh-Plätze vor, wenn das Land in der Tabelle als möglich eingetragen ist, und zeigt die Regel dazu an.

Startländer der Tabelle: Schottland, England, Wales und Deutschland. Weitere Länder kommen je nach Reiseplanung dazu.

## Funktion 3: Buchungsassistent

- Fertiger Text in der Landessprache (in Schottland Englisch) mit Fahrzeugdaten, Anzahl Nächte und Ankunftszeit
- Zweite Variante für späte Ankunft (Self-Check-in oder späte Rezeption erfragen)
- Die App sendet nie selbst. Du siehst den Text und schickst ihn per E-Mail, WhatsApp oder SMS-Link

Der Buchungstext berücksichtigt die Vorlaufzeit: Ist sie kürzer, als bis zur Ankunft bleibt, fragt der Text ausdrücklich nach einer Ausnahme oder einem freien Platz für heute oder morgen. Bei Plätzen mit längerer Vorlaufzeit schlägt die App im Ablauf früher eine Anfrage vor (zum Beispiel schon am übernächsten Tag, wenn du die Route absehen kannst).

## Funktion 4: Ankunftswarnung

Aus dem Tagesplan und den Fahrzeiten schätzt die App die Ankunftszeit. Liegt sie nach dem Rezeptionsschluss, warnt sie und bietet den Spätankunfts-Text an.

## Funktion 5: Fahrzeugprofil

Einmal eingetragen und in allen Vorschlägen berücksichtigt:

- Daten: Höhe, Breite, Länge (mit Anbauten wie Fahrradträger oder Dachluke), Gewicht, Kraftstoff (Diesel) und Abgasnorm (Euro-Norm), Tankgröße und Verbrauch, Wassertank- und Grauwassertank-Größe
- Parkplätze und Sehenswürdigkeiten: Die Parkzeile zeigt Höhenschranken und Stellflächen im Vergleich zum Fahrzeug, mit Warnung „Passt nicht“ oder „knapp“
- Campingplätze: Warnung bei Plätzen mit Größenbeschränkung oder sehr engen Zufahrten, aus der Website und aus den Kommentaren der Bewertungen (siehe unten)
- Fähren und Buchungstext: Länge und Höhe werden automatisch in Anfragen eingesetzt, da Fährpreise oft von der Fahrzeuglänge abhängen
- Routen: Hinweis auf Single-Track-Roads, Brücken und Höhenbegrenzungen, soweit auf der Strecke bekannt

Grenze: Die Warnungen kommen aus den gefundenen Angaben. Fehlt eine Angabe (zum Beispiel die Höhengrenze), sagt die App „Höhe unbekannt“ und nicht „passt“. Die genauen Maße trägst du selbst ein.

Hinweise aus Bewertungen: Schwierige Zufahrten, Enge, Steigungen, Bodenverhältnisse und Platzprobleme stehen oft nur in den Kommentaren der Bewertungen, nicht auf der Website. Der Assistent wertet die Kommentare deshalb mit aus und zeigt auf der Karte (Funktion 1 und 2) eine Zeile „Hinweis aus Bewertungen“, etwa „3 von 12 Kommentaren nennen eine enge Zufahrt“. Die Zeile ist zusammengefasst und nicht wörtlich zitiert, mit Zahl der Kommentare, Datum der neuesten und Quelle. Ob ein Kommentar auf ein größeres Fahrzeug passt, ist offen (Kommentare sind subjektiv und können veraltet sein), darum zeigt die App Hinweise an und entscheidet nicht allein. Gibt es keine Kommentare, steht „keine Hinweise gefunden“. Welche Quelle den Zugriff auf Kommentartexte erlaubt, klärt Opus (Nutzungsbedingungen).

Mautwarnung: Die App warnt vor Mautstrecken auf der geplanten Route, bei Autobahnmaut, Brückenmaut, Tunnelmaut und Stadtmaut. Die Warnung kommt zweimal, am Vorabend in der Tagesvorschau („Auf deiner Route liegt eine Maut“, mit Stelle und Kosten für dein Fahrzeug) und am Tag selbst rechtzeitig vor der Stelle (zum Beispiel 20 km vorher), solange noch eine andere Route möglich ist. Dazu steht, wie bezahlt wird (Online-Vignette, Kennzeichen-Erfassung mit Nachzahlung, Bargeld oder Karte am Schranken) und bis wann, falls es eine Frist gibt. Die Kosten richten sich nach dem Fahrzeugprofil. Fehlen verlässliche Mautdaten für eine Strecke, steht „Maut unbekannt“ und nicht „keine Maut“. Die länderspezifischen Regeln (Vignetten, Umweltzonen) kommen aus Funktion 10. Welcher Dienst die Mautstellen auf der Route liefert, entscheidet Opus.

Bereits bezahlte Maut: Du trägst im Fahrzeugprofil ein, was du schon gekauft hast, zum Beispiel die Jahresvignette für Österreich mit Gültigkeit bis zu einem Datum. Eingetragen werden Land, Art (Jahresvignette, Kurzzeitvignette, Streckenmaut, Registrierung) und Gültigkeit. Für Strecken, die dadurch gedeckt sind, kommt keine Warnung mehr. Die App meldet sich nur noch in zwei Fällen: wenn die Vignette bald abläuft (vor der Reise und während der Reise) und wenn die Route eine Strecke enthält, die die Vignette nicht deckt (in Österreich zum Beispiel einzelne Tunnel- und Passstrecken mit eigener Maut, das prüft die App über die Länder-Infos in Funktion 10). Gleiches gilt für bereits bezahlte Registrierungen bei Umweltzonen.

Kauflink und Ausfüllhilfe: Jede Mautwarnung enthält einen Link zum offiziellen Anbieter, bei dem du die Vignette oder die Maut kaufst, damit es schnell geht. Dazu gibt es eine Ausfüllhilfe: Die App zeigt die benötigten Angaben (Kennzeichen, Zulassungsland, Fahrzeugklasse, gewünschter Startzeitpunkt) aus dem Fahrzeugprofil, jede mit einem Knopf zum Kopieren, damit du sie auf der Seite einfügst. Die App füllt keine Formulare selbst aus und bezahlt nie für dich, Eingabe und Zahlung machst du selbst. Verlinkt werden nur offizielle Anbieter, die in den Länder-Infos (Funktion 10) gepflegt und geprüft sind, keine Wiederverkäufer. Das ist wichtig, weil es bei Vignetten viele Seiten gibt, die gegen Aufpreis weiterverkaufen. Die Seite öffnet sich im Browser, die gekaufte Vignette trägst du danach unter „Bereits bezahlte Maut“ ein.

Durchfahrtsländer schon bei der Planung: Sobald du eine Route oder Etappe planst, prüft die App, durch welche Länder sie führt, und sagt schon dann, welche Vignette oder Maut dort nötig ist. Beispiel: Von Österreich nach Kroatien durch Slowenien meldet die App bei der Planung „Vignette für Slowenien nötig“, mit Direktlink zum offiziellen Anbieter und der Ausfüllhilfe mit deinen Fahrzeugdaten. Die Zahlung, zum Beispiel mit PayPal, bestätigst du selbst auf der Seite des Anbieters (ob PayPal dort angeboten wird, hängt vom Anbieter ab). Die App nimmt keine Zahlungsdaten an und bezahlt nie.

Umweltzonen: Weil dein Fahrzeug Diesel fährt, spielt die Zulassung in Umweltzonen vieler Städte eine Rolle. Du trägst Kraftstoff und Abgasnorm einmal im Fahrzeugprofil ein, danach warnt die App automatisch und rechtzeitig. Die Warnung kommt in der Tagesvorschau am Vorabend („Dein Ziel oder Platz liegt in einer Umweltzone“) und am Tag selbst vor der Stadt. Sie sagt, ob dein Fahrzeug dort fahren darf, ob eine Registrierung oder Gebühr nötig ist und bis wann. Das gilt für die Route, das Tagesziel, die Sehenswürdigkeit und den Übernachtungsplatz, damit zum Beispiel ein Campingplatz in einer Zone nicht überraschend ist. Ohne verlässliche Angabe steht „Umweltzone unbekannt“, nicht „erlaubt“. Die Regeln je Land und Stadt kommen aus Funktion 10 mit Quelle und Datum.

## Funktion 6: Versorgung und Übernachtungsrhythmus

Grundlage sind eure Angaben: 22 Liter Frischwasser und 15 Liter Abwasser reichen für 3–4 Tage (Trinken, Kochen, Zähneputzen). Es gibt keine Dusche im Fahrzeug, daher soll höchstens ein Tag ohne Dusche vergehen.

- **Rhythmus:** Auf eine Freisteh-Nacht folgt immer ein Campingplatz. War die letzte Nacht freistehen, zeigt die App in Funktion 2 nur Campingplätze und keine Freisteh-Plätze
- **Campingplatz-Pflichtangaben:** Dusche vorhanden, Frischwasser auffüllen, Abwasser entleeren. Plätze ohne Dusche werden an solchen Tagen nicht vorgeschlagen
- **Toilette:** Die Toilette mit Verschweißfunktion braucht keine Chemie-Entsorgung, die Pakete kommen in den Restmüll. Eine Entsorgungsstation für Toiletten ist deshalb kein Auswahlkriterium
- **Einkauf:** Alle 2 Tage plant die App einen Supermarkt ein. Sie merkt sich den letzten Einkauf und schlägt einen Markt in der Nähe des Tagesziels oder Platzes vor, mit Öffnungszeiten (besonders sonntags und an Feiertagen)
- **Wasserstand:** Du bestätigst in der App nur „Aufgefüllt“ und „Abwasser geleert“. Die App zählt die Tage seit dem letzten Mal und warnt, wenn 3 Tage erreicht sind

Die Zahlen (22 Liter, 15 Liter, 3–4 Tage, 2 Tage Einkauf) sind in den Einstellungen änderbar, falls sich das Fahrzeug oder der Verbrauch ändert.

## Funktion 7: Wetter- und Windwarnung

Die App nutzt schon Open-Meteo für das Wetter, dafür braucht es keine neue Quelle.

- Vorhersage für den nächsten Tag am Tagesziel und am gewählten Platz: Regen, Wind und Böen, Temperatur
- Warnung bei starkem Wind oder Dauerregen, die Schwelle stellst du in den Einstellungen ein
- Bei Regen schlägt der Assistent in Funktion 1 bevorzugt Ziele vor, die drinnen oder geschützt sind (Vorschlag, bitte prüfen)
- Inselfähren: Bei starkem Wind erscheint ein Hinweis „Ausfallrisiko“ mit Link zur Seite der Fährgesellschaft. Die App sagt keinen Ausfall voraus, sie zeigt nur den Wind und verweist auf die offizielle Statusseite
- Die letzte Vorhersage wird im Handy gespeichert und ist ohne Netz lesbar

## Funktion 8: Fähren und Ticket-Ablage

Die App hat schon den Reiter Buchung, dort kommt die Fährübersicht hin, mit einer Ablage für Tickets.

- **Fährübersicht:** Je Fähre Abfahrtszeit, Check-in-Frist, Puffer zur Anfahrt (Fahrzeit zum Hafen) und Hafen. Die App warnt, wenn die Anfahrt knapp wird
- **Ticket-Ablage:** Zu jeder Fähre (und jeder anderen Buchung) hängst du einen Screenshot, ein Foto oder ein PDF des Tickets an. Es liegt im Handy und ist ohne Netz verfügbar
- **Herzeig-Ansicht:** Ein Tipp auf die Fähre öffnet das Ticket im Vollbild, mit hoher Bildschirmhelligkeit und ohne Menüs, damit der QR-Code am Hafen gescannt werden kann
- **Schnellzugriff:** Am Reisetag einer Fähre steht das Ticket als Knopf ganz oben auf der Startseite, ohne Suchen in E-Mails
- **Datenschutz:** Tickets werden nie mit Freunden geteilt, wie schon bei den anderen Buchungen

Entschieden: Eine Kopie jedes Tickets wird zusätzlich auf dem Heimserver gesichert, falls das Handy verloren geht. Sie bleibt dort privat und wird nie mit Freunden geteilt.

## Funktion 9: Reisekasse mit Belegfoto

Die App hat schon eine Ausgaben-Funktion (Geld), Opus soll prüfen, was dort vorhanden ist, und darauf aufbauen.

- **Belegfoto:** Du fotografierst den Beleg. Die App liest Betrag, Währung, Datum und Händler aus und schlägt eine Rubrik vor, die du mit einem Tipp bestätigst oder änderst. Lange Belege nimmst du mit 2 oder mehr Fotos auf, die sich überschneiden dürfen. Die App setzt sie zu einem Beleg zusammen und zählt Zeilen im Überschneidungsbereich nicht doppelt. Die Fotos bleiben am Eintrag gespeichert
- **Rubriken (Vorschlag):** Campingplatz, Parken, Sprit, Lebensmittel, Essen, Eintritte, Fähre, Maut, Sonstiges. Du kannst Rubriken verändern
- **Automatische Einträge:** Der Platzpreis aus „Auswählen“ (Funktion 2) und die Fährpreise (Funktion 8) tragen sich als Ausgabe ein, ohne Beleg abzutippen
- **Fremdwährung:** Beträge in Pfund oder anderen Währungen werden zusätzlich in Euro angezeigt, mit dem Kurs des Tages. Welche Kursquelle genutzt wird, entscheidet Opus (kostenlose Kursquelle nötig)
- **Auswertung:** Summen pro Tag, pro Rubrik, pro Land und für die ganze Reise, dazu Durchschnitt pro Tag und pro Übernachtung. Eine Tabelle zum Herunterladen als Datei ist denkbar
- **Prüfung statt Vertrauen:** Gelesene Werte werden immer angezeigt, bevor sie gespeichert werden. Bei unlesbaren Stellen fragt die App nach, sie rät nicht
- **Datenschutz:** Zum Auslesen geht das Foto über den Heimserver an den KI-Dienst. Gespeichert werden nur Betrag, Datum, Händler und Rubrik, keine Kartennummern, die auf dem Beleg stehen könnten

Beantwortet: Soll das Auslesen auch ohne Netz möglich sein (dann erst am Abend mit Verbindung), oder reicht es, wenn die Belege am Abend gesammelt ausgelesen werden?

Entschieden: Das Foto wird sofort gespeichert. Ist gerade kein Netz da, wird der Beleg ausgelesen, sobald wieder eine Verbindung besteht. Eine Warteschlange zeigt, welche Belege noch ausstehen, danach erscheint der Eintrag zur Bestätigung.

## Funktion 10: Länder-Infos

Eine Infokarte pro Reiseland, die die App von allein zeigt, sobald das GPS das Land erkennt, oder vorab für geplante Reiseländer.

- Maut und Vignette: Pflicht ja oder nein, wo und wie man sie kauft
- Umweltzonen in Städten und was dort für dein Fahrzeug gilt
- Verkehrsregeln mit Besonderheiten (zum Beispiel Linksverkehr) und Tempolimits
- Notrufnummern
- Freisteh-Regeln des Landes aus der Tabelle in Funktion 2, sodass sie am selben Ort stehen

Jede Angabe trägt Quelle und Abrufdatum. Weil Regeln sich ändern, erstellt der Assistent die Karten schon zu Hause vor der Reise (mit Netz), du prüfst sie, und danach sind sie offline lesbar.

Beantwortet: Für welche Länder zuerst? Ich würde mit dem nächsten Reiseziel anfangen und weitere bei Bedarf anlegen.

Entschieden: Länder werden je nach Reiseplanung hinzugefügt. Führt eine geplante Route durch ein weiteres Land (Durchfahrt), schlägt die App dessen Infokarte vor.

## Funktion 11: Tagebuchtext-Entwurf

Die App hat schon Tagestexte, Fotos, GPS-Spur, Wetter und Diktierfunktion. Daraus entsteht abends auf Knopfdruck ein Entwurf für den Tagestext.

- **Grundlage:** Fotos (Uhrzeit und Ort), Route und Kilometer des Tages, besuchte Ziele aus Funktion 1, der gewählte Platz aus Funktion 2, das Wetter und deine Stichworte (getippt oder diktiert)
- **Regel:** Der Entwurf nutzt nur diese Angaben. Was die App nicht weiß, erfindet sie nicht
- **Dein Text bleibt deiner:** Der Entwurf erscheint getrennt, du übernimmst, änderst oder verwirfst ihn. Ein bereits geschriebener Tagestext wird nie überschrieben
- **Ton:** Wir-Form im Stil eines Reisetagebuchs, Details zum Ton legst du fest (Beispieltext von dir kann später als Stilvorlage dienen)
- **Datenschutz:** An den KI-Dienst gehen nur Text und Metadaten (Zeit, Ort), die Fotos selbst nur, wenn du es für diesen Tag willst (Vorschlag, bitte prüfen)
- **Voraussetzung:** Netz und Heimserver, also am Abend mit Verbindung. Das Ergebnis ist danach offline lesbar

Beantwortet: Die App kennt zwei Schreiber. Soll es einen Entwurf pro Person geben oder einen gemeinsamen?&#32;

Entschieden: Jeder bekommt seinen eigenen Entwurf, die Fotos werden gemeinsam genutzt.

## Funktion 12: Merkliste „später ansehen“

Für Orte, die ihr unterwegs entdeckt (ein Schild, ein Tipp, etwas im Vorbeifahren) und nicht sofort besucht.

- **Schnell merken:** Ein Knopf „Hier merken“ speichert die aktuelle Position, optional mit Foto, Notiz oder Diktat. Das geht auch ohne Netz
- **Eine Liste, kein zweites System:** Der Eintrag landet in der bestehenden Orte-Liste im Reiter Plan, gekennzeichnet als „unterwegs entdeckt“
- **Am Abend:** Bei den Vorschlägen (Funktion 1) zeigt die App gemerkte Orte in der Nähe des nächsten Tagesziels zuerst. Der Assistent ergänzt dann Eintritt und Entfernung
- **Abhaken:** Besuchte Orte kannst du als erledigt markieren

## Funktion 13: Werkstatt in der Nähe

Ein einziger Button „Nächstgelegene Werkstatt finden“ für den Pannenfall. Keine Wartungsliste und keine Erinnerungen.

- **Ausgangspunkt:** Die aktuelle GPS-Position, ohne Eingabe. Ohne Netz zeigt die App „Werkstatt-Suche braucht Netz“ und die zuletzt gespeicherte Suche
- **Ergebnis:** Eine Liste der nächsten Werkstätten mit Entfernung und Fahrzeit, Öffnungszeiten (offen oder geschlossen), Telefonnummer als Anruf-Link, Link zu Google Maps für die Navigation und Sternebewertung mit Quelle, sofern vorhanden
- **Passende Werkstätten zuerst:** Ford- und Transit-fähige Werkstätten stehen oben, dazu der Hinweis, dass dein Fahrzeug eine bestimmte Höhe und Länge hat (aus dem Fahrzeugprofil), damit niemand vor einer zu niedrigen Hallentür steht
- **Regel:** Fehlende Angaben stehen als „nicht gefunden“, die App schätzt nichts und ruft nicht selbst an

Entschieden: Keine Wartungsliste, nur der Button für die nächstgelegene Werkstatt.

## Funktion 14: Grobroute und Fixtermine

Die Reise wird in Abschnitte mit Gebiet und Zeitraum eingeteilt, nicht Tag für Tag. Feste Termine (Fähren) geben den Rahmen vor, die App achtet auf die Zeit dazwischen.

- **Abschnitte statt Tagespläne:** Du legst ein Gebiet und einen Zeitraum fest, zum Beispiel „Hebriden, 5 Tage“ oder „Skye, 3 Tage“, und kannst das jederzeit verschieben. Vorschläge (Funktion 1 und 2) beziehen sich auf das Gebiet des Tages
- **Fixtermine:** Fähren mit Datum und Uhrzeit (Hauptüberfahrt hin und zurück, Inselfähren) sind feste Punkte in der Reise (siehe Funktion 8)
- **Freie Tage dazwischen:** Die App zeigt, wie viele freie Tage zwischen zwei Fixterminen bleiben und wie sie sich auf deine Abschnitte verteilen. Beispiel: 2 Inselfähren innerhalb der beiden Hauptüberfahrten
- **Rückwärts rechnen:** Vom Fixtermin aus rechnet die App rückwärts: Fahrzeit zum Hafen, Check-in-Frist und Puffer ergeben die späteste Abfahrt. Sie warnt, wenn die Zeit nach dem aktuellen Tagesplan knapp wird, und zeigt, bis wann du spätestens aufbrechen musst
- **Tag vor einer Fähre:** Vorschläge für Ziele und Plätze werden auf die Nähe des Hafens eingeschränkt, damit die Ankünft rechtzeitig klappt
- **Zeit im Tagesplan:** Aus Fahrzeiten, Besuchsdauer und Ankunft (Funktion 4) schätzt die App den Tag und meldet, wenn er mit dem nächsten Fixtermin kollidiert

Zum Routing: Navigation bleibt Google Maps, das in Großbritannien mit Meilen und Linksverkehr gut funktioniert. Die App ersetzt das Navi nicht und übergibt Ziel und Platz per Link an Google Maps. Für die Fahrzeitrechnung prüft Opus, ob ein Google-Dienst genutzt werden kann (Kosten, Nutzungsbedingungen). Google rechnet wie für einen Pkw und kennt Höhe und Breite des Fahrzeugs nicht, darum bleiben die Warnungen aus Funktion 5 eine eigene Ebene. Entschieden: Gebiete legst du als Ortsname fest (zum Beispiel „Isle of Skye“ oder „Äußere Hebriden“), nicht als Kartenbereich.

## Weitere Ideen (noch nicht entschieden)

- Fahrzeugprofil (jetzt als Funktion 5 aufgenommen)
- Versorgungsplaner für Gas und Diesel (Wasser, Entsorgung und Supermarkt sind jetzt Funktion 6) mit „zuletzt gefüllt“-Datum
- Wetter- und Windwarnung (jetzt als Funktion 7 aufgenommen)
- Fährübersicht (jetzt als Funktion 8 aufgenommen, mit Ticket-Ablage)
- Reisekasse (jetzt als Funktion 9 aufgenommen): Platzpreis aus „Auswählen“ automatisch als Ausgabe eintragen, Belegfoto auslesen
- Länder-Infos (jetzt als Funktion 10 aufgenommen)
- Merkliste (jetzt als Funktion 12 aufgenommen)
- Wartungs-Erinnerungen (verworfen) (stattdessen nur Werkstatt-Button, Funktion 13)
- Tagebuchtext-Entwurf (jetzt als Funktion 11 aufgenommen)

## Kostenschutz

Ziel: Die Kosten bleiben vorhersehbar, auch in der Testphase und bei mehreren Reisen im Jahr. Geschätzt sind es rund 10 US-Dollar pro zweiwöchiger Reise für die KI (Sonnet 5.5 mit Websuche, grobe Rechnung mit Annahmen). Die Google-Kosten sind noch offen und werden von Opus mit dem Preisrechner von Google geprüft.

- **Keine laufenden Kosten:** Anthropic (Prepaid-Guthaben) und Google (nach Verbrauch) verlangen keine Grundgebühr. Ohne Nutzung fällt nichts an
- **Kleines Guthaben bei Anthropic:** Zum Start 10 bis 20 US-Dollar, Auto-Reload bleibt aus. Ist das Guthaben leer, stoppt die API, mehr kann nicht anfallen. Gekaufte Credits verfallen nach einem Jahr
- **Tageslimit in der App:** Höchstens eine einstellbare Zahl von KI-Anfragen pro Tag (Vorschlag: 15), danach ein Hinweis statt eines Aufrufs. Das Limit stellst du selbst ein
- **Kostenanzeige:** Die App zeigt die Kosten des Tages und der Reise an, damit du den Verbrauch siehst
- **Google-Kontingent:** Bei den Google-Diensten ein niedriges Kontingent (Quota) setzen, das die Anfragen begrenzt, dazu eine Budget-Warnung. Budget-Warnungen melden nur, das Kontingent stoppt
- **Günstigeres Modell für einfache Aufgaben:** Belege auslesen und Buchungstexte laufen mit Haiku 5.5, Vorschläge und Bewertungen mit Sonnet 5.5
- **Testphase:** Die App meldet in den ersten Wochen jede teure Anfrage (viele Suchen) im Voraus und lässt dich bestätigen
- **Wenig Aufrufe:** Ergebnisse werden im Handy gespeichert und nicht neu abgerufen, „Weitere laden“ ruft nur das Fehlende ab

## Technik (Entwurf)

- Der Assistent läuft auf dem Heimserver, der API-Schlüssel liegt nur dort
- Ergebnisse werden im Handy gespeichert und sind offline lesbar
- Der Assistent selbst braucht Internet, Tailscale und den laufenden Heimserver. Ohne das zeigt die App „Heimserver nicht erreichbar“ und die gespeicherten Vorschläge
- Alternative: nur der Schlüssel-Teil in der Cloud (unabhängig vom Heimserver), entfällt, entschieden ist nur der Heimserver
- Die KI-Nutzung wird pro Anfrage abgerechnet, Anthropic-API-Schlüssel nötig

## Offene Entscheidungen

- Reihenfolge des Baus: in Stufen mit Test am Handy nach jeder Stufe (siehe Prompt für Opus)
- Heimserver für den Assistenten: entschieden, nur Heimserver, keine Cloud-Variante
- Anthropic-API-Schlüssel nicht vorhanden, wird vor dem Bau angelegt: Konto in der Claude Console, 10 bis 20 US-Dollar Guthaben, Auto-Reload aus, Schlüssel nur auf dem Heimserver speichern
- Länder der Freisteh-Tabelle: entschieden, Schottland, England, Wales, Deutschland
- Sprache der Buchungstexte: entschieden, je Land in der Landessprache

## Prompt für Opus

Diesen Text kopierst du komplett in Opus. Das Konzept oben (Funktion 1 bis 14 und Kostenschutz) gibst du Opus als Anhang oder Link mit.

**Auftrag**

Erweitere mein Reisetagebuch (C:\\Claude\\reise\\index.html, sw.js, manifest.webmanifest) um einen Reiseassistenten, so wie im beigelegten Konzept beschrieben. Lies zuerst die vorhandene App und den Heimserver-Code (liegt auf dem Heimserver-Laptop, nicht im Projektordner) und sag mir, was schon vorhanden ist (Plan-Reiter, Ausgaben-Funktion, Buchungs-Reiter, Benachrichtigungen, Sync, Fotos). Baue darauf auf, ersetze nichts, was funktioniert, und verändere keine bestehenden Daten.

**Feste Vorgaben**

- Der Assistent läuft nur auf dem Heimserver. Der Anthropic-API-Schlüssel liegt nur dort, nie in der App, nie im Browser-Code, nie im Sync.
- Die App nutzt nur Datenquellen, deren Nutzungsbedingungen das erlauben. Campercontact wird nicht ausgelesen und nicht gescrapt, es gibt nur den Button „In Campercontact öffnen“. Teste am Handy, ob ein direkter Sprung auf den einzelnen Platz geht, und sag mir das Ergebnis.
- Die App sendet, bucht und bezahlt nie selbst. Sie bereitet nur vor (Texte, Links, Kopier-Knöpfe). Maut und Vignetten werden nur über offizielle Anbieter verlinkt.
- Nichts erfinden: Preise, Sterne, Öffnungszeiten, Höhengrenzen und Mautdaten immer mit Quelle und Abrufdatum anzeigen. Fehlt eine Angabe, steht „nicht gefunden“ bzw. „unbekannt“, nie eine Schätzung und nie „passt“ oder „keine Maut“ aus Mangel an Daten.
- Alles Nutzer-Sichtbare ist auf Deutsch. Buchungstexte werden in der Landessprache des Platzes geschrieben.
- Gelesene und gespeicherte Daten bleiben offline lesbar (IndexedDB wie bisher). Der Assistent selbst braucht Netz und Heimserver, ohne beides zeigt die App „Heimserver nicht erreichbar“ und die gespeicherten Ergebnisse.
- Tickets, Belege und Tagebuchentwürfe werden nie mit Freunden geteilt. Jeder der zwei Schreiber hat seinen eigenen Tagebuchentwurf, Fotos werden gemeinsam genutzt.
- Kostenschutz ist Pflicht und kein Zusatz: einstellbares Tageslimit für KI-Anfragen (Vorschlag 15), Kostenanzeige pro Tag und Reise, Haiku 5.5 für einfache Aufgaben (Belege, Buchungstexte), Sonnet 5.5 für Vorschläge und Bewertungen, Zwischenspeicherung der Ergebnisse, in der Testphase Bestätigung vor teuren Anfragen. Bei Google-Diensten klärst du mit dem Preisrechner die Kosten, setzt ein niedriges Kontingent und sagst mir, wie ich eine Budget-Warnung einrichte.
- Navigation bleibt Google Maps. Die App übergibt Ziele per Link.

**Bau in Stufen**

Baue nicht alles auf einmal. Nach jeder Stufe sagst du mir kurz, was ich am Handy testen soll, und wartest auf mein „weiter“. Jede Stufe darf die App nie in einen halb funktionierenden Zustand bringen (Service-Worker-Version erhöhen, Rückfall möglich).

1. **Stufe 1, Kern:** Funktion 1 (Sehenswürdigkeiten mit Rubriken, Sternen, mindestens 5 Ergebnissen und „Weitere laden“), Funktion 2 (Übernachtungsplätze, Vorlaufzeit, „Auswählen“, Campercontact-Button, Freisteh-Tabelle mit Schottland, England, Wales, Deutschland), Funktion 3 und 4 (Buchungstext, Ankunftswarnung), dazu die Grundlage Kostenschutz und der Heimserver-Teil mit dem API-Schlüssel. Zuerst nur diese Stufe.
2. **Stufe 2, Fahrzeug und Reise:** Funktion 5 (Fahrzeugprofil), 6 (Versorgung und Rhythmus), 8 (Fähren, Ticket-Ablage im Handy und zusätzlich auf dem Heimserver), 14 (Grobroute, Gebiete als Ortsname, Fixtermine, Rückwärtsrechnen), 13 (Button „Nächstgelegene Werkstatt finden“).
3. **Stufe 3, Warnungen und Komfort:** Funktion 5 Teil Maut, Vignette, Umweltzonen und Hinweise aus Bewertungen, Funktion 10 (Länder-Infos, Durchfahrtsländer), Funktion 7 (Wetter und Wind), Funktion 9 (Reisekasse mit Belegfoto, auch mehrere überlappende Fotos, Auslesen später bei Netz), Funktion 11 (Tagebuchtext), Funktion 12 (Merkliste).

**Was du vor Stufe 1 klären sollst (kurz, ohne alles zu bauen)**

- Welche Quelle liefert Sterne und Kommentartexte, und unter welchen Nutzungsbedingungen (zum Beispiel Google Places)?
- Welcher Dienst liefert Fahrzeiten und Mautstellen, und was kostet er?
- Wie kommen Entscheidungen aus dem Konzept in die Datenstruktur, ohne bestehende Einträge zu ändern?

Stelle mir höchstens die Fragen, die du nicht selbst aus App und Konzept beantworten kannst. Den Anthropic-API-Schlüssel lege ich selbst an (Konto in der Claude Console, 10 bis 20 US-Dollar Guthaben, Auto-Reload aus) und trage ihn nur auf dem Heimserver ein.
