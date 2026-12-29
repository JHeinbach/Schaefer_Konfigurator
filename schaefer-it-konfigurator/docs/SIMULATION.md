# Klimasimulation: was sie rechnet und wie genau sie ist

Stand: 29.12.2026. Alle Zahlen auf dieser Seite sind mit dem Code in `planer/kern/luft/` nachgerechnet. Quellen und Messwerte der Vergleichsfälle: [`recherche/SIMULATION-VERGLEICHSFAELLE.md`](recherche/SIMULATION-VERGLEICHSFAELLE.md).

**Die Simulation hilft beim Planen und Zeigen. Sie ersetzt keine Abnahme und keine Messung.**

## Drei Rechnungen

| Rechnung | wann | Dauer | wofür |
|---|---|---|---|
| Schnellrechnung (`schnell.js`) | bei jeder Änderung | unter 50 ms | erste Schätzung, Prüfregeln, Wirkung der Vorschläge |
| Simulation (`lauf.js`, `stationaer`) | 0,5 s nach der letzten Änderung | Vorschau nach 2 bis 7 s, genau nach 7 bis 35 s | Bild und Ergebnis im Modul Klima |
| Ausfall im Zeitverlauf (`lauf.js`, `verlauf`) | wenn ein Ausfall gewählt ist | rund 15 s für 10 Minuten Ausfall | Zeitleiste, Zeit bis 32 °C |

Die Simulation löst Strömung, Auftrieb und Temperatur auf einem Gitter: zuerst mit 20 cm, dann mit 11 cm Zellen (bei großen Räumen etwas gröber, höchstens etwa 220.000 Zellen). Sie läuft im Hintergrund im Browser, es gehen keine Daten an einen Server.

| Vorlage | Schränke | Vorschau | genau | wärmster Eintritt |
|---|---|---|---|---|
| Kleiner Technikraum | 4 | 2,8 s | 10,4 s | 40,8 °C |
| Eine Reihe | 6 | 2,9 s | 19,2 s | 40,6 °C |
| Kaltgang | 12 | 1,7 s | 6,7 s | 24,5 °C |
| Zwei Kaltgänge | 36 | 6,6 s | 35,1 s | 25,6 °C |
| KI-Raum | 10 | 1,6 s | 6,4 s | 24,3 °C |

Mit Node auf einem MacBook gerechnet, Zuluft 24 °C, Last 100 %. Energiefehler: 0,5 % im kleinen Technikraum, 0,4 % bei zwei Kaltgängen.

## Vergleich mit veröffentlichten Werten

| Fall | geprüft | Ergebnis |
|---|---|---|
| Beheizte Nische (de Vahl Davis 1983), Ra 10³ bis 10⁶ | Auftrieb, Wärmestrom, Geschwindigkeit | höchstens 1,1 % daneben |
| Laminarer Kanal | Reibung | 1,9 % daneben |
| Deckenstrahl (IEA Annex 20) | Strahl und Umlauf im Raum | im Mittel 0,20 der Zuluftgeschwindigkeit daneben |
| Serverraum mit Doppelboden (Fall A) | Eintritt an 20 Stellen, veröffentlichte Rechnungen | im Mittel 1,1 °C daneben, größte Abweichung 3,4 °C |
| Gemessener Serverraum (Fall B) | Austritt an 7 Schränken | im Mittel 0,8 °C daneben, größte Abweichung 2,4 °C |

Daraus kommt der Hinweis in der Oberfläche: typisch 1 bis 2 °C, oben im Schrank bis 4 °C. `npm test` rechnet diese Fälle jedes Mal nach.

## Bekannte Grenzen

- **Reibung an glatten Wänden** ist bei turbulenter Strömung etwa zehnfach zu hoch (Turbulenter Kanal). In Räumen mit Schränken bestimmen Lüfter, Lochbleche und Auftrieb die Strömung, deshalb wirkt sich das dort kaum aus.
- **Offene Räume kommen nie ganz zur Ruhe.** Gezeigt wird ein Mittelwert, die Schwankung steht unter „Einzelheiten“.
- **Ausfall eines Kühlers:** Die Schnellrechnung ist deutlich vorsichtiger als die Simulation. Beispiel Kaltgang mit 12 Schränken und 4 Kühlern: Schnellrechnung 27 s bis 32 °C, Simulation 89 s und 160 s bei zwei Kühlern, bei den anderen beiden wird die Grenze in 10 Minuten nicht erreicht. Bei Stromausfall liegen beide nah beieinander (3 s und 5 s). Die Prüfregeln nutzen die Schnellrechnung.
- **Geräte** sind neutrale Platzhalter mit typischer Leistung und Luftmenge. Mit echten Herstellerwerten ändert sich das Ergebnis.
- **Wärme durch Wände, Türen, Licht und Personen** ist nicht enthalten.

Annahmen und ihre Belege stehen in `planer/kern/luft/annahmen.js`.

## So ist die Oberfläche gebaut (`planer/seite/klima/`)

| Datei | Inhalt |
|---|---|
| `lage.js` | gemeinsamer Zustand der drei Spalten, Lastfall je Raum |
| `simulation.js` | startet und beendet Rechnungen, wählt das Bild (Dauerzustand, Vergleich, Ausfall) |
| `rechner.js` | Web Worker, behält die letzten zehn Ergebnisse |
| `flaeche.js` | Mitte: 3D, Grundriss, Leisten, Zeitleiste |
| `bild3d.js`, `waermeplan.js` | Zeichnung in 3D und im Grundriss |
| `bild.js` | Bild zum Speichern mit Farbleiste und Hinweis |
| `links.js`, `rechts.js`, `vorschlaege.js` | Lastfall, Ergebnis, Vorschläge |

Ein Lastfall ändert die Planung nicht. Erst „In die Planung übernehmen“ schreibt Zuluft, Einhausung und Blenden hinein. Andere Module holen das letzte Ergebnis mit `ergebnisVon(raumId)` und prüfen mit `istAktuell`, ob es noch passt (`kern/luft/index.js`).
