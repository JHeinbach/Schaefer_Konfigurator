# Designer-Gebäude und Wahrzeichen · Auftrag #48

Stand 27.11.2026, 18:13 Uhr (Europe/Berlin). Alle acht Bausteine sind lokal modelliert, die statische Prüfung ist bestanden. Die Erzeugung der Blender-Bibliothek und die visuelle Abnahme auf dem Host stehen aus.

## Maße und Dreiecke

Die Maße sind die Außenmaße in Weltachsen einschließlich Podesten, Dachaufbauten und Brückenköpfen. „Platziert“ zählt jede Verwendung eines Meshes. Diese Summe muss pro Sammlung unter der Grenze von 60.000 Dreiecken liegen. „Meshdaten“ zählt jeden Mesh-Datenblock innerhalb der Sammlung einmal.

| Sammlung | X × Y × Z in m | Dreiecke platziert | Dreiecke in Meshdaten |
|---|---:|---:|---:|
| `turm_dreh` | 38,00 × 34,52 × 110,00 | 6.896 | 1.408 |
| `turm_glas_1` | 38,00 × 30,00 × 70,00 | 9.552 | 3.304 |
| `turm_glas_2` | 34,00 × 34,00 × 85,00 | 9.996 | 3.448 |
| `wohnturm_balkon` | 34,00 × 30,00 × 60,00 | 26.780 | 3.468 |
| `kulturzentrum` | 90,00 × 60,00 × 24,53 | 47.234 | 11.246 |
| `bueroriegel_design` | 120,00 × 34,40 × 23,44 | 16.324 | 3.764 |
| `bogenbruecke` | 8,40 × 77,20 × 16,19 | 11.284 | 5.516 |
| `pavillon_glas` | 24,00 × 18,00 × 7,34 | 14.300 | 3.744 |

Die Brücke spannt entlang Y über 70,00 m. Das Gehdeck ist 6,00 m breit, seine Oberkante liegt bei Z = 0. Das Bauwerk reicht von Z = −2,40 m an den Widerlagern bis Z = +13,79 m am Bogen. Der Wasserspiegel liegt bei der Platzierung 3,00 m unter der Deckoberkante.

## Durchgeführte Prüfungen

- `py_compile` mit dem Python 3.11.11 der Blender-4.5-Installation hat beide Skripte übersetzt.
- `pruefen.py --geometrie` hat mit Python 3.11.11 sämtliche acht Sammlungen geprüft. Der Standardaufruf mit System-Python 3.14.4 lieferte dieselben Werte. Geprüft wurden transformierte Eckpunkte, Flächen und UVs, Grundriss und Höhen, Dreiecke einschließlich Instanzen, Dachzuordnung und Architekturmerkmale.
- Die 30 Deckenbänder des Drehturms drehen sich je Geschoss um 1,5°. Der Balkonwohnturm verwendet 48 bepflanzte Tröge aus drei geteilten Meshes. Am Büroriegel liegen sechs verglaste Geschosse auf einer S-Kurve.
- Vier gezielt veränderte Testfälle wurden erkannt. Sie betrafen eine abweichende Geschossdrehung, kollabierte Fassaden-UVs, ein abgesenktes Brückendeck und eine Überschreitung des Dreiecksbudgets.
- Der atomare Dateitausch wurde mit einem simulierten Writer geprüft. Ein abgebrochener Schreibvorgang erhielt die vorherige Datei. Ein erfolgreicher Schreibvorgang ersetzte deren Inhalt.
- Einfache Schrägprojektionen der Geometrie wurden zur Silhouettenkontrolle angesehen. Die Cycles-Beurteilung von Licht, Glas und Materialwirkung ist auf dem Host offen.

## Host-Lauf mit Blender 4.5 LTS

```sh
ASSET_DIR='/Users/jakobheinbach/Documents/Documents/Schäfer IT Systeme/schaefer-konfigurator-live/welt/blender/assets/design'
BLENDER='/Applications/Blender.app/Contents/MacOS/Blender'
"$BLENDER" -b --factory-startup --python-exit-code 1 --python "$ASSET_DIR/design.py"
"$BLENDER" -b --factory-startup --python-exit-code 1 --python "$ASSET_DIR/pruefen.py"
```

Der erste Lauf prüft die erzeugten Sammlungen im Speicher, ersetzt `design.blend` atomar und erzeugt je eine Cycles-Schrägansicht mit 1600 × 1000 Pixeln unter `vorschau/`. Der zweite Lauf öffnet die gespeicherte Datei und prüft die Blender-Meshes, Materialien, Instanzen, Dachhierarchien und PNG-Dateien. Anschließend stehen die visuellen Verbesserungsrunden gemäß `SPEC.md` an.

## Übergabestand

Repository `JHeinbach/Schaefer_Konfigurator`, Checkout `/Users/jakobheinbach/Documents/Documents/Schäfer IT Systeme`, Branch `feat/produktwelt`, Basis `b2f459ee4d1fd426ef1bf6b81dea84ae85a64089`. Generator, Prüfskript und Bericht liegen als lokale, uncommittete Dateien im Auftragsordner. Der Stand für die gemeinsame Projektnotiz „SCHÄFER Konfigurator“ ist hier zwischengespeichert. Der redaktionelle Eintrag im Obsidian-Vault steht wegen der Schreibbeschränkung auf den Auftragsordner aus.

