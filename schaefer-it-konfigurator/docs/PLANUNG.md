# Planung: bestückte Racks und ganze Serverräume

Zwei Produkte greifen ineinander: Im **IS-1 Rack** plant man den Inhalt eines Schranks, im **Serverraum** den ganzen Raum. Beide nutzen dieselben Bauteile.

## Im IS-1 Rack

- Schritt „Bestückung“: Plan je Höheneinheit mit Servern, Speicher, Switches, Patchfeldern, USV und den SCHÄFER-Einbauten. Vorlagen füllen den Schrank mit einem Klick.
- Zu tiefe Geräte sind gesperrt und nennen die nötige Racktiefe. 60 mm bleiben hinten für Stecker und Kabel frei.
- „Beispielkabel“ verlegt alles automatisch: Server zu Patchfeld, Patchfeld zu Switch, Glasfaser nach draußen, Netzteil A und B an getrennte PDUs. Jedes Kabel hat eine eigene Spur: waagerecht hinter dem Gerät, senkrecht neben der PDU oder im Bündel an der Seitenwand, vorn durch die Lücken des Rangierpanels.
- Unter dem Plan steht, ob eine PDU das ganze Rack trägt. Reicht sie nicht, wechselt ein Knopf auf 3 × 32 A.
- „Kabeltrasse über dem Rack“ setzt zwei Systemträger und einen Kanal mit Seitenauslass aufs Dach.

## Im Serverraum

- Schritt „Raumplan“: Reihen ziehen, drehen, verdoppeln, gegenüber ergänzen; je Platz ein Racktyp, ein SideCooler oder eine Lücke. Reihen rasten an Fluchten und Gangbreiten ein. Säulen und Raumtüren lassen sich setzen und ziehen.
- „Bestückung ändern“ gilt für alle Racks dieses Typs. „Eigener Typ“ macht aus einem Rack einen neuen Typ mit eigenem Namen, eigener Breite (600 oder 800 mm) und eigenem Inhalt, der sich mehrfach einsetzen lässt (bis zu acht).
- Zwei gleich lange Reihen, deren Fronten sich mit 1.000, 1.200 oder 1.800 mm gegenüberstehen, bilden einen Kaltgang und werden eingehaust.
- „Doppelboden im Bild: geöffnet“ zeigt Rohre, Kabelrinnen und Stützen. Ohne Doppelboden laufen Rohre und Kabel über den Racks.
- Die Stückliste rechnet alles aus dem Plan: Racks je Breite, Seitenwände, Anreihsätze, Schottsets, Blindblenden, Gangdach, Türen, SideCooler, Anschluss-Sets, Kaltwassersätze, Leckagesensoren, Trassen, PDUs und Einbauten.

## Technische Prüfung

Unter dem Raumplan steht für jeden Punkt, ob er passt. Was sich mit einem Klick lösen lässt, hat einen Knopf dafür: SideCooler ergänzen, Reihen angleichen, Doppelboden oder Raumhöhe anpassen. Alle fünf Vorlagen bestehen die Prüfung in jeder Größe (Test).

| Prüfung | Regel | Quelle |
|---|---|---|
| Platz und Wege | vorn 1.000 mm, hinten 900 mm frei; jede Rackseite von einer Raumtür auf einem 900 mm breiten Weg erreichbar | kleinste Gangbreite der Einhausung; ASR A2.3 (0,90 m bis 5 Personen) |
| Strom je Rack | Zwei PDUs an zwei Einspeisungen, eine allein trägt das ganze Rack: 3 × 16 A = 10,5 kW, 3 × 32 A = 21 kW. Der Konfigurator nimmt die kleinere, die reicht | Power-Katalog S. 24–27; Leistungsfaktor 0,95 angenommen |
| Steckdosen | C20-Stecker nur an C19, je Gruppe höchstens 16 A, auch wenn eine PDU ausfällt | Power-Katalog S. 24–27 |
| USV | Leistungsmodule zu 25 kW tragen die ganze Technik. Feed A kommt von der USV, Feed B direkt vom Netz | neutrale Technik, Richtwerte |
| Kühlung | je Kaltgang Nennleistung bei 18/24 °C, auch bei Ausfall eines Kühlers: Enterprise 30 kW (2.000 mm) oder 40 kW (2.200 mm), HPC 60 kW, DX 25 kW | Cooling-Katalog S. 41, 45, 49 |
| Kaltwasser | Rohre auf den Nennvolumenstrom aller Kühler, höchstens 1,5 m/s; Doppelboden hoch genug für zwei Rohrlagen | Cooling-Katalog S. 41, 45; Richtwert für Hauptverteilungen |
| Kaltwassersätze | kleinste Größe mit der geringsten Stückzahl, dazu ein Gerät Reserve; ab zwei Geräten führt ein Master | Cooling-Katalog S. 69 |
| Kältemittel (DX) | je Kühler ein Außengerät, höchstens 50 m Leitung und 30 m Höhe; R32 ist schwer entflammbar | Cooling-Katalog S. 47 und 49 |
| Luftführung | Schottsets und Blindblenden, sobald Einhausung oder SideCooler im Raum sind; Lochplatten nur in Kaltgängen ohne SideCooler | Rack-Katalog S. 30 und 35 |
| Gewicht | Technik je Rack höchstens 1.800 kg | Rack-Katalog S. 16 |
| Kabel und Höhe | Trassen und Rohre unter der Decke; ohne Doppelboden beide Trassen über den Racks | aus den Maßen der Bauteile |

Die Prüfung ersetzt keine Fachplanung. Leitungsschutz, Selektivität, Rohrstatik, Brandschutz und Bodenlast gehören zum Projekt.

## So ist es gebaut

- **Kaltwasser:** Vorlauf und Rücklauf je Reihe im Warmgang, Hauptleitung am Kopf der Reihen, Absperrklappen und Durchführung an der Wand. Je Kühler Kugelhahn, Strangregulierventil und zwei Schläuche wie im Anschluss-Set und im Handbuch SideCooler CW (S. 26). Zwei Reihen Rücken an Rücken teilen sich eine Leitung. Stützen des Doppelbodens weichen den Rohren aus.
- **Kältemittel:** je Kühler ein eigenes Kupferpaar, 12 und 28 mm.
- **Kabel stecken nirgends ineinander.** `werkzeug/durchdringung.mjs` tastet jedes Kabel ab und meldet jede Stelle, an der es in einem Bauteil, in einem anderen Kabel oder offen endet. Ein Test verlangt null für jede Rackvorlage in den üblichen Größen und für jede Raumvorlage.
- **Rohre** werden genauso geprüft: Wasser-, Kälte- und Ansaugrohre laufen frei zwischen den Riegeln des Sockelgestells, über den Kabelrinnen und an den Stützen vorbei. Kältemittel braucht mindestens 300 mm Doppelboden, sonst meldet es die Prüfung.
- **Glasfaser:** jedes Rack mit Uplinks hat zwei Stammkabel, wenn möglich zu zwei verschiedenen Netzwerkracks. Sechs Anschlüsse gehen über einen Aufteiler in ein Stammkabel, dann durch den Schacht des Seitenauslasses in die Trasse. Ohne Netzwerkrack laufen sie zur Wand.
- **Kupfer** der Patchfelder im Netzwerkrack geht als Stammkabel (sechs Anschlüsse je Kabel) nach unten in die hintere Rinne im Doppelboden und zur Wand.
- **Zuleitungen** aller Racks und der USV laufen zur Wand. Dort sitzen die Unterverteilungen A (hinter der USV) und B.
- **Strom:** jede PDU steckt in einer CEE-Kupplung, an der Stromtrasse oder im Doppelboden. Die Anschlussleitung bleibt unter 3 m (Test).
- **Racks auf Sockelgestellen:** Sie stehen auf dem Rohboden, dort liegen keine Platten.
- **Brandfrüherkennung:** ein TITANUS RACK·SENS je fünf Racks mit Ansaugrohr durch die Öffnungen der Systemträger, zwei Ansaugstellen je Rack.

## Was belegt ist und was nicht

| Teil | Stand |
|---|---|
| Artikelnummern der Racks, Seitenwände, Anreihsätze, Schottsets, Blindblenden, Einhausung, Systemträger, PDUs, Anschluss-Sets, Kaltwassersätze, Einbauten | aus den Katalogen |
| Kabeltrassen, Seitenauslässe, Sockelgestell, SideCooler, Außengeräte, Kaltwasserleitungen | im Katalog ohne Bestellnummer, stehen als „auf Anfrage“ |
| Maße der Trassen | Breiten 100, 220, 300 und Höhe 100 aus dem Katalog; Wanddicke und Radien angenommen |
| Server, Switches, USV und andere Technik | neutrale Platzhalter, kein Lieferumfang; Tiefe, Gewicht und Leistung sind Richtwerte |
| Kabelwege, Durchmesser der Stammkabel, Aufteiler, Lage der Rinnen im Doppelboden | übliche Ausführung, keine Vorgabe von SCHÄFER |
| Seitenauslass | Form nach den Katalogfotos S. 39 und 41, Breite 110 oder 220 und Tiefe 70 angenommen |
| Scharniere in der Raumansicht | ohne die Rolle, die laut Fotovermessung 2,2 mm über die Rackbreite steht; sonst überlappen sich zwei Racks nebeneinander |
| Racks auf dem Sockelgestell | ohne Stellfüße verschraubt (angenommen) |
| Lage der Schottblenden hinter dem Kabelmanager | nach der Beschreibung im Katalog (S. 35), kein Maßbild vorhanden |
| Rohrführung, Dämmdicken, Abstände der Halter | übliche Ausführung, keine SCHÄFER-Vorgabe |
| Ein RMS 842+ und ein Leckagesensor je Reihe | Annahme |

## Wo was steht

| Datei in `werkzeug/bau/` | Inhalt |
|---|---|
| `technik.js` | Geräte mit Tiefe, Gewicht, Leistung und Anschlüssen |
| `belegung.js` | Plan je Höheneinheit, Vorlagen |
| `verkabelung.js` | Kabelwege im Schrank, eine Spur je Kabel |
| `kabelwege.js` | Kabelwege im Raum: Verbindungen, Trassennetz, Rinnen im Doppelboden |
| `trassen.js` | Systemträger, Kanäle, Bögen, Auslässe |
| `luft.js` | Pfeile für die Luftführung |
| `raumplan.js` | Raumplan, Gänge, Stückzahlen, Raumvorlagen (ohne 3D) |
| `auslegung.js` | PDU-Größe, Kühlleistung, Kaltwassersätze, Rohrweiten (nur Zahlen) |
| `raumpruefung.js` | technische Prüfung und „SideCooler ergänzen“ |
| `raum.js` | 3D-Aufbau des Raums |
| `rohre.js`, `boden.js` | Kaltwasser und Kältemittel, Doppelboden |
| `planer.js`, `raumplaner.js` | Bedienung der beiden Schritte |

Der Plan steht als Kurztext in unsichtbaren Textmerkmalen (`bestueckung`, `plan`, `typen`) und gehört damit zu Link, Merkliste, Warenkorb und SCHÄFER-Code. Prüfung: `npm test` (`tests/planung.test.mjs`) und `npm run is1`.
