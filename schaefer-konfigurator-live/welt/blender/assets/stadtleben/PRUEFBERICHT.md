# Prüfbericht zum Asset-Paket „Stadtleben“

Stand 27.11.2026, 19:10 Uhr (Europe/Berlin) · AgentHub-Auftrag #49 · Blender-Zielversion 4.5 LTS

Alle zwölf Bausteine bestehen die Geometrieprüfung in Python. Die größte Sammlung ist die Marktstandreihe mit 32.220 Dreiecken. Unter den Gebäuden hat das Eckhaus mit 21.200 Dreiecken die höchste Zahl. Der Host-Build der Bibliothek und die Sichtprüfung der Cycles-Bilder stehen aus.

## Maße und Dreiecksbudget

Die Maße beschreiben die gesamte Geometrie einschließlich Gehwegen, Markisen und Dachaufbauten. Bei Bus und Tram verläuft die Länge entlang Y und die Front zeigt nach −Y. Die Dreiecke sind aus den Quellpolygonen mit jeweils `Eckenzahl − 2` berechnet. Jedes Vorkommen eines verknüpften Meshes zählt mit. Die Host-Prüfung ermittelt die Blender-Werte erneut aus `loop_triangles`.

| Sammlung | X × Y × Z in m | Dreiecke, geschätzt | Merkmale |
|---|---:|---:|---|
| `geschaeftshaus_1` | 19,75 × 14,25 × 17,38 | 10.640 | 4 Geschosse, heller Putz, Schieferdach mit drei Gauben, Balkone und rote Markisen |
| `geschaeftshaus_2` | 24,05 × 14,95 × 21,20 | 12.784 | 5 Geschosse, Ziegelmauerwerk, Gesimse, Gauben und gelbe Markisen |
| `geschaeftshaus_3` | 27,75 × 15,75 × 20,70 | 18.380 | 6 Geschosse, Anthrazitfassade, Balkone, Oberlichter und Dachlüftung |
| `eckhaus` | 30,00 × 30,00 × 20,30 | 21.200 | L-förmiger Blockrand mit freiem Hof, Eckpavillon und Straßencafé mit Tassenschild und Tageskarte |
| `marktstand_reihe` | 24,00 × 4,00 × 3,32 | 32.220 | 6 gestreifte Stände, 24 Kisten auf den Theken, 12 Vorkisten, Kundschaft und Marktpersonal |
| `cafe_terrasse` | 12,00 × 8,00 × 3,08 | 12.404 | 8 Tische, 16 Stühle, 4 Sonnenschirme und 4 sitzende Gäste |
| `brunnen` | 10,00 × 10,00 × 4,39 | 8.044 | Steinbecken, Wasserspiegel, zentrale Fontäne und 8 Wasserbögen mit Wellenringen |
| `stadtmoebel` | 10,00 × 3,00 × 4,09 | 6.632 | 2 Bänke, 2 Laternen, 5 Anlehnbügel, 3 Fahrräder und 3 Pflanzkübel |
| `bus` | 2,62 × 12,02 × 3,39 | 4.440 | SCHÄFER-Blau `#009FE3`, weißes Band, 4 separate Räder und Linienanzeige 24 |
| `strassenbahn` | 2,67 × 30,08 × 4,75 | 9.880 | 2 Wagen, Faltenbalg, 8 Räder, Scherenstromabnehmer und Linienanzeige 06 |
| `spielplatz` | 15,00 × 12,00 × 3,93 | 3.028 | Sandkasten, überdachter Rutschenturm, Doppelschaukel und Klettergerüst |
| `baustelle` | 25,00 × 20,00 × 35,24 | 19.452 | Turmdrehkran, dreigeschossiger Rohbau, Bauzaun mit Einfahrt und Container |

## Ausgeführte Prüfungen

- `python3 -m py_compile stadtleben.py pruefen.py` lief mit Exitcode 0. Der Bytecode lag in einem temporären Unterordner des Pakets.
- `python3 -B pruefen.py --geometrie` lief mit Exitcode 0. Alle zwölf Sammlungen liegen mit ihrer Grundrissmitte im Ursprung und mit ihrer Unterkante bei Z = 0,000 m. Die Prüfung umfasst zusätzlich Polygonindizes, Flächeninhalte, Materialzuordnungen, Maße, Budgets und sammlungsspezifische Merkmale.
- Drei gezielte Gegenproben im Arbeitsspeicher wurden wie erwartet abgewiesen. Geprüft wurden ein um 20 cm verschobener Radursprung, ein um 20 cm versetzter Krandrehpunkt und ein Gebäude mit exakt 25.000 Dreiecken.
- Die Geometrie wurde in schematischen Schrägansichten aus den Python-Quellpolygonen gesichtet. Dabei wurden unter anderem die zentrale Fontäne aufgefächert, der Sandkasten farblich vom Fallschutz abgesetzt und die freien Tram-Enden verjüngt. Materialwirkung, Cycles-Schatten und Integration der gespeicherten Datei sind auf dem Host zu prüfen.

## Auf dem Host bauen und prüfen

Der folgende Befehl erzeugt im Paketordner `stadtleben.blend` und unter `vorschau/` je Sammlung eine Cycles-Schrägansicht mit 1600 × 1000 Pixeln. Der Generator speichert die Bibliothek, bevor er Kamera, Sonne und Vorschaugrund in der Hilfssammlung anlegt.

```sh
cd '/Users/jakobheinbach/Documents/Documents/Schäfer IT Systeme/schaefer-konfigurator-live/welt/blender/assets/stadtleben' && /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python stadtleben.py
```

Anschließend die gespeicherte Datei in einem frischen Blender-Prozess prüfen. Der Befehl liefert bei einem Python-Fehler Exitcode 1.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python '/Users/jakobheinbach/Documents/Documents/Schäfer IT Systeme/schaefer-konfigurator-live/welt/blender/assets/stadtleben/pruefen.py'
```

Das Prüfskript kontrolliert die Sammlungen, das metrische Maßsystem, die tatsächlich ausgewerteten Dreiecke, die Objektursprünge und die prozeduralen Materialien. Es prüft außerdem, dass die Bibliothek frei von Kamera, Lampen und externen Bildern ist. Für die zwölf PNGs prüft es Dateistruktur, Prüfsummen und Auflösung. Für die Sichtprüfung nach SPEC.md die Schrägansichten auf Ladenfronten und Straßenmöbel, die Fahrzeugsilhouetten sowie die Sichtbarkeit der Fontäne und des Kranfachwerks beurteilen und die visuellen Verbesserungsrunden am Host durchführen.

## Übergabe

Repository `JHeinbach/Schaefer_Konfigurator`, lokaler Checkout `/Users/jakobheinbach/Documents/Documents/Schäfer IT Systeme`, Branch `feat/produktwelt`, Basis `b2f459ee4d1f`. Die drei neuen Paketdateien liegen lokal und uncommittet vor. Dieser Bericht enthält den Übergabestand für die bestehende Obsidian-Projektnotiz „SCHÄFER Konfigurator“. Die redaktionelle Übernahme durch die Koordination ist offen.
