# Planung: bestückte Racks und ganze Serverräume

Zwei Produkte greifen ineinander: Im **IS-1 Rack** plant man den Inhalt eines Schranks, im **Serverraum** den ganzen Raum. Beide nutzen dieselben Bauteile.

## Im IS-1 Rack

- Schritt „Bestückung“: Plan je Höheneinheit mit Servern, Speicher, Switches, Patchfeldern, USV und den SCHÄFER-Einbauten. Vorlagen füllen den Schrank mit einem Klick.
- Zu tiefe Geräte sind gesperrt und nennen die nötige Racktiefe. 60 mm bleiben hinten für Stecker und Kabel frei.
- „Beispielkabel“ verlegt alles automatisch: Server zu Patchfeld, Patchfeld zu Switch, Glasfaser nach draußen, Netzteil A und B an getrennte PDUs.
- „Kabeltrasse über dem Rack“ setzt zwei Systemträger und einen Kanal mit Seitenauslass aufs Dach.

## Im Serverraum

- Schritt „Raumplan“: Reihen ziehen, drehen, verdoppeln, gegenüber ergänzen; je Platz ein Racktyp, ein SideCooler oder eine Lücke. Reihen rasten an Fluchten und Gangbreiten ein.
- „Bestückung ändern“ gilt für alle Racks dieses Typs im Raum.
- Zwei gleich lange Reihen, deren Fronten sich mit 1.000, 1.200 oder 1.800 mm gegenüberstehen, bilden einen Kaltgang und werden eingehaust.
- Säulen und Raumtüren lassen sich setzen und ziehen. Steht eine Reihe im Weg, erscheint ein Hinweis.
- In 800 mm breiten Racks sitzen Kabelmanager (vorn) oder Kabelrinnen (hinten), je zwei pro Rack.
- Auf Wunsch: Stromtrasse zu den USV-Racks, Brandfrüherkennung (ein TITANUS RACK·SENS je fünf Racks, so steht es im Gesamtkatalog S. 158), Überwachung mit einem RMS 842+ je Reihe, Luftführung als Pfeile.
- Die Stückliste rechnet Racks, Seitenwände je Reihenende, Anreihsätze, Gangdach, Türen, Systemträger, PDUs und Einbauten aus dem Plan.

## Was belegt ist und was nicht

| Teil | Stand |
|---|---|
| Artikelnummern der Racks, Seitenwände, Anreihsätze, Einhausung, Systemträger, PDUs, Einbauten | aus den Katalogen |
| Kabeltrassen, Seitenauslässe, Sockelgestell, SideCooler | im Katalog ohne Bestellnummer, stehen als „auf Anfrage“ |
| Maße der Trassen | Breiten 100, 220, 300 und Höhe 100 aus dem Katalog; Wanddicke und Radien angenommen |
| Server, Switches, USV und andere Technik | neutrale Platzhalter, kein Lieferumfang; Tiefe, Gewicht und Leistung sind Richtwerte |
| Ein RMS 842+ je Reihe | Annahme, das Gerät hat 8 Sensoreingänge |
| Kühlleistung der SideCooler | Höchstwert aus dem Cooling-Katalog, keine Auslegung |

## Wo was steht

| Datei in `werkzeug/bau/` | Inhalt |
|---|---|
| `technik.js` | Geräte mit Tiefe, Gewicht, Leistung und Anschlüssen |
| `belegung.js` | Plan je Höheneinheit, Vorlagen |
| `verkabelung.js` | Kabelwege im Schrank |
| `trassen.js` | Systemträger, Kanäle, Bögen, Auslässe |
| `luft.js` | Pfeile für die Luftführung |
| `raumplan.js` | Raumplan, Gänge, Stückzahlen, Raumvorlagen (ohne 3D) |
| `raum.js` | 3D-Aufbau des Raums |
| `planer.js`, `raumplaner.js` | Bedienung der beiden Schritte |

Der Plan steht als Kurztext in unsichtbaren Textmerkmalen (`bestueckung`, `plan`, `typen`) und gehört damit zu Link, Merkliste, Warenkorb und SCHÄFER-Code. Prüfung: `npm test` (`tests/planung.test.mjs`) und `npm run is1`.
