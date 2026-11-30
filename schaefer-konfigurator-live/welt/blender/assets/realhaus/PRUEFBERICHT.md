# Realhaus · Prüfbericht zu Auftrag 50

Am 27. November 2026 wurden alle 31 Gebäudesammlungen aus dem Generator in Python aufgebaut. Die Geometrieprüfung und die Syntaxprüfung sind bestanden. Die Freigabe der gerenderten Ansichten auf dem Blender-Host steht aus.

## Lokal ausgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `python3 -m py_compile realhaus.py pruefen.py` | Exit 0 für beide Skripte. Der Bytecode wurde in einem temporären Verzeichnis im Assetordner erzeugt. |
| `python3 -B realhaus.py --manifest` | Das Manifest enthält alle 31 benannten Sammlungen. Maße sind die Außenmaße einschließlich Anbauten, bei Einfamilien- und Reihenhäusern einschließlich Gärten. |
| `python3 -B pruefen.py --geometrie` | Exit 0. Bodenmitte, Ausrichtung, Manifestmaße, Polygonflächen, bündige Brandwände, freie Hofecken und Merkmale der Gebäudetypen geprüft. Fünf Sichtlinien pro Wohnfenster, Haustür, Schaufenster und Gauben- oder Giebelfenster passieren die Fassadenöffnung. Die Gauben haben zusätzlich eine geprüfte Öffnung in der Dachhaut. |
| Zweiter Aufbau im selben Prüflauf | Die Signaturen aus Geometrie, Materialzuordnung und Objekttransformationen sind identisch. |
| Auszählung der Quelldaten | 3.800 Platzierungen teilen sich 1.055 Meshes. Die Dreieckszahlen unten zählen jede Platzierung vollständig. |
| Poly-Haven-Karten | Alle 19 verwendeten Fototextur-Sets sind im lokalen PBR-Katalog vorhanden. 76 Bilddateien wurden mit Pillow vollständig dekodiert, je Set Diffusfarbe, Normalen, Rauheit und Umgebungsverdeckung. |

In vereinfachten Schrägansichten wurden Silhouetten, Dachformen, Erker, Staffelgeschoss, Ladenfronten und Laderampen betrachtet. Beim Trapezblech trägt die Helligkeitszeichnung des rostroten Originalfotos die hellgraue bzw. anthrazitfarbene Lackierung. Reflexionen, Texturmaßstab und Schattenwirkung im Luftbild sind auf dem Host zu beurteilen.

## Maße und Dreiecke je Sammlung

Die Anbaugrenzen liegen bei den zehn Altbauten und den ersten beiden Neubauten an ±X. Bei den drei Eckhäusern schließen die beiden Flügel an +X und +Y an. Die 8 m breite Variante `altbau_9` steht mit dem Giebel zur Straße. `altbau_10` kombiniert einen dreiseitig verglasten Erker mit Läden und Markisen. `eckhaus_3` hat ein zurückgesetztes Staffelgeschoss mit Dachterrasse.

| Sammlung | Breite × Tiefe × Höhe (m) | Dreiecke | Budget |
|---|---|---:|---:|
| `altbau_1` | 9 × 13,6 × 21,535 | 5332 | 20000 |
| `altbau_2` | 10 × 13,975 × 17,764 | 4860 | 20000 |
| `altbau_3` | 11 × 13,205 × 20,206 | 6172 | 20000 |
| `altbau_4` | 12 × 13,6 × 17,612 | 6044 | 20000 |
| `altbau_5` | 13 × 13,975 × 20,684 | 8552 | 20000 |
| `altbau_6` | 14 × 13,205 × 17,556 | 6300 | 20000 |
| `altbau_7` | 15 × 13,6 × 20,732 | 8520 | 20000 |
| `altbau_8` | 16 × 13,975 × 18,244 | 9144 | 20000 |
| `altbau_9` | 8 × 13,035 × 20,02 | 4616 | 20000 |
| `altbau_10` | 18 × 13,685 × 18,455 | 9466 | 20000 |
| `eckhaus_1` | 18 × 18 × 18,435 | 10651 | 20000 |
| `eckhaus_2` | 18 × 18 × 21,535 | 15309 | 20000 |
| `eckhaus_3` | 18 × 18 × 17,048 | 8238 | 20000 |
| `neubau_1` | 18 × 14,36 × 14,425 | 5596 | 25000 |
| `neubau_2` | 24 × 15,36 × 17,195 | 9780 | 25000 |
| `neubau_3` | 22,2 × 16,36 × 20,605 | 15192 | 25000 |
| `neubau_4` | 28,2 × 17,36 × 14,185 | 11640 | 25000 |
| `efh_1` | 18 × 26 × 9,868 | 6922 | 12000 |
| `efh_2` | 18 × 26 × 7,22 | 6116 | 12000 |
| `efh_3` | 18 × 26 × 8,342 | 6770 | 12000 |
| `efh_4` | 18 × 26 × 4,58 | 6060 | 12000 |
| `efh_5` | 18 × 26 × 10,086 | 6922 | 12000 |
| `efh_6` | 18 × 26 × 10,14 | 7038 | 12000 |
| `efh_7` | 18 × 26 × 8,418 | 6770 | 12000 |
| `efh_8` | 18 × 26 × 4,58 | 6060 | 12000 |
| `reihenhaus_1` | 30 × 23 × 10,006 | 17536 | 30000 |
| `reihenhaus_2` | 30 × 23 × 6,767 | 16526 | 30000 |
| `buero_glas_1` | 25,3 × 17,645 × 28,387 | 13200 | 30000 |
| `buero_glas_2` | 33,95 × 18,845 × 38,587 | 19860 | 30000 |
| `halle_1` | 40 × 25 × 8,5 | 3745 | 15000 |
| `halle_2` | 60 × 30 × 10,6 | 5081 | 15000 |

## Erzeugung und Abnahme auf dem Host

Vom Repository-Stamm aus erzeugt der folgende Befehl mit Blender die gepackte Bibliothek und anschließend 31 Cycles-Vorschauen.

```sh
cd schaefer-konfigurator-live/welt/blender/assets/realhaus && /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python realhaus.py
```

Der Generator nutzt die Mesh-Primitiven aus `../stadtleben/stadtleben.py` und die Fotomaterialien aus `../polyhaven/pbr.py`. Er speichert `realhaus.blend` vor dem Anlegen von Vorschaukamera, Sonne, Himmel und Vorschaugrund. Jedes Bild liegt unter `vorschau/<sammlungsname>.png` und misst 1600 × 1000 Pixel.

Zur separaten Gegenprüfung im Assetordner öffnet dieser Befehl die gespeicherte Bibliothek, misst die Blender-Meshes, kontrolliert die gepackten Bilder und liest alle Vorschau-PNGs einschließlich ihrer Prüfsummen.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python pruefen.py
```

Blender wurde in der Sandbox auftragsgemäß nicht gestartet. Der Host-Lauf, die Kontrolle der gespeicherten Datei und die Sichtprüfung der Cycles-Vorschauen stehen aus.
