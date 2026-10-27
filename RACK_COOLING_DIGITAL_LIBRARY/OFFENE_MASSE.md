# Offene Geometrie und Quellenkonflikte

Die Digitalisierung der Quellen ist vollständig. Eine lückenlos millimetergenaue Herstellergeometrie sämtlicher Komponenten ist mit diesen fünf PDFs nicht nachweisbar. Diese Liste beschreibt die verbleibende Arbeit für eine vollständig verifizierte Endfassung.

| Bereich | Vorhanden | Für endgültige Maßfreigabe benötigt |
|---|---|---|
| IS-1 / PX Rahmen | Nennmaße, Innenmaße/Fußabstände, Blechstärken, Lochraster, Fotos | echte Profilzeichnungen, Biegeradien, Rahmenhöhe, Befestigungsbohrungen; widersprüchliche Höhentabelle klären |
| Türen / Seitenwände | Typen, Materialstärken, Glasdicke, Varianten, Lochart | exakte Zuschnitt-/Falzmaße, Scharniere, Achsen, Griffe, Verriegelungsstangen und Befestigungspositionen |
| NT-Familie | 33 Ausführungen, Hauptmaße, HE, Fotos | Slimline-Montagewinkel und genaue Schwenkachsen, Lüftungsschlitze und Falze |
| SideCooler Enterprise/HPC/DX | Hauptmaße, Bauformen, Lüfterzahlen, Explosionsfotos | Generationseindeutige CAD-Baugruppen, EC-Modul-Konturen, HPC-Impeller, Wärmetauscher/Finnen/Verrohrung, Sockel und alle Optionen |
| CW2022 | zusätzliche Öffnungs-/Anschluss-/Fußmaßzeichnungen | fehlende Gehäusehöhe/-profile, Innenbauteilmaße; Deckel298/Rahmen297/Nenn300 getrennt bestätigen |
| Slot-InCooler | Hauptmaße, 16 Artikel, links/rechts, oben/unten | genaue Anschlussbox-/Rohr-/Lüfterkonturen, Haltewinkel und Montagehöhen |
| BackCooler / IVU | Hauptmaße, Artikel, Türanschlag und Anschlussrichtung | Drehgelenk-/Schlauchführung, Filter-/Lamellenkontur, Scharniere; Typ23 gegenüber19/30kW-Leistungstabelle klären |
| DLC / Manifold | Gehäuse-/Einschubmaße, Anschlussanzahl/-typen, Bilder | Innenbaugruppen, Pumpen, UQD02/04/06/08-Kupplungs-CAD, exakte Anschlusslagen und Halter |
| ProtectaCool | Beschreibung, Funktionsgruppen, Fotos digital erhalten | vermaßtes Rack und vollständige Hydraulik-/Komponentenzeichnungen; Geometrie nicht fertig |
| WallCooler | Erwähnung im Quellenumfeld | eigene Zeichnung/Datenblatt; keine belastbar vermaßte Geometrie erstellt |
| Einhausung | Gangbreiten, PC-/Glas-/Profilstärken, Türen, Varianten | exakte Schienen-/Schließer-/Laufrollen-/Dichtungsmaße; LED-Montage beiGB1800 trotz1197mm-Leuchte |
| Kabeltrassen / kleine Halter | PDF-Text und Originalabbildungen | genaue Bögen/Abzweige/Radien, universelle Winkel und PDU-Halter; nicht vollständig als Geometrie erstellt |
| Sensor-/Steuerungsoptionen | Codes, einige Hauptmaße, Anschlussdaten | nicht vermaßte Rauchmelder, Pumpen, Wärme-/Volumenstromzähler, Notöffner und A/B-Komponenten |

Rekonstruierte Konturen sind mit B/D gekennzeichnet und später austauschbar. Auch bei korrektem Nennmaß werden sie nicht zu Klasse-A-Produktionsdaten hochgestuft. Die elf konkreten Widersprüche mit Seitenbezug stehen in `data/conflicts.json`.

Das Ziel bleibt eine herstellergetreue Bibliothek für jede freigegebene Konfiguration. Der gelieferte Stand ermöglicht die lokale Sichtprüfung und die vorbereitete Montage dokumentierter Varianten; die offenen Geometrien und Freigaben sind noch nicht abgeschlossen.
