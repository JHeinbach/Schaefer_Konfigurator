# Prüfbericht · Realbaum

**Stand vom 27. November 2026.** Alle 17 Pflanzen halten im Python-Geometriemodell die vorgegebenen Höhen und Dreiecksbudgets ein. Die Hecke hat mit 72 freien Dreiecken die kleinste Reserve. Die gespeicherte Blender-Bibliothek und die Cycles-Vorschauen stehen zur Prüfung auf dem Host aus.

## Maße und Dreiecke je Sammlung

X, Y und Z beschreiben die äußere Hülle aller Holz- und Karten-Eckpunkte in Metern. Die transparenten Kartenränder zählen zur Hülle. Die Dreiecksschätzung umfasst Stamm, Äste und Laub. Ein Polygon mit *n* Ecken zählt als *n − 2* Dreiecke, eine Blattkarte als zwei. Beim Hostlauf prüft das Skript das Budget zusätzlich an Blenders trianguliertem Mesh.

| Sammlung | X (m) | Y (m) | Z (m) | Karten | Dreiecke | Budget |
|---|---:|---:|---:|---:|---:|---:|
| `linde_1` | 12,246 | 11,554 | 16,500 | 4.488 | 26.932 | 60.000 |
| `linde_2` | 9,961 | 9,639 | 14,800 | 3.876 | 23.308 | 60.000 |
| `ahorn_1` | 11,309 | 11,691 | 14,700 | 3.876 | 23.308 | 60.000 |
| `ahorn_2` | 9,000 | 8,400 | 12,900 | 3.672 | 22.100 | 60.000 |
| `eiche_1` | 18,474 | 17,726 | 18,400 | 4.488 | 26.932 | 60.000 |
| `birke_1` | 6,987 | 6,613 | 14,600 | 3.876 | 23.308 | 60.000 |
| `birke_2` | 5,555 | 5,845 | 12,700 | 3.468 | 20.892 | 60.000 |
| `kastanie_1` | 11,565 | 13,835 | 14,000 | 4.080 | 24.516 | 60.000 |
| `platane_1` | 13,874 | 14,326 | 18,000 | 4.080 | 24.516 | 60.000 |
| `strassenbaum_1` | 4,495 | 4,705 | 8,400 | 2.142 | 13.320 | 30.000 |
| `strassenbaum_2` | 5,219 | 5,781 | 9,600 | 2.295 | 14.246 | 30.000 |
| `obstbaum_1` | 5,944 | 5,056 | 5,000 | 2.856 | 17.268 | 60.000 |
| `busch_1` | 3,319 | 3,681 | 2,900 | 1.275 | 9.180 | 12.000 |
| `busch_2` | 2,969 | 2,631 | 2,200 | 1.275 | 9.180 | 12.000 |
| `busch_3` | 2,041 | 2,159 | 1,600 | 1.275 | 9.180 | 12.000 |
| `hecke_10m` | 10,000 | 0,800 | 1,600 | 2.544 | 14.928 | 15.000 |
| `nadelbaum_1` | 7,329 | 6,871 | 18,000 | 7.575 | 47.380 | 60.000 |

## Ausgeführte Prüfungen

- `py_compile.compile(..., doraise=True)` lief für `realbaum.py` und `pruefen.py` unter Python 3.14.4 und 3.11.11 fehlerfrei.
- `python3 -B pruefen.py` erzeugte jede Geometrie zweimal mit ihrem festen Seed. Beide Durchläufe lieferten identische Eckpunkte, Flächen und Motivreihenfolgen. Alle Stammfüße bzw. die Bodenmitte der Hecke liegen am Ursprung, der kleinste Z-Wert beträgt bei allen Pflanzen 0 m. Beide Straßenbäume haben über 3,8 m Abstand zwischen Boden und unterster Blattkarte.
- Der Geometrietest prüfte gültige Polygonindizes, Flächeninhalt, positive Astradien, vier Atlasvarianten pro Pflanze und ausschließlich Quads für das Laub. Der Wiederholungslauf mit dem isolierten Python 3.11.11 aus dem Blender-4.5-Paket lieferte dieselbe Ergebnistabelle.
- Der Pixeltest berechnete die 12 RGBA-Atlanten mit je 512 × 512 Pixeln im Speicher. Alle 48 Motive besitzen transparente Ränder, deckende Blatt- bzw. Nadelbereiche und geglättete Konturen. Die vier Masken jeder Art unterscheiden sich. Die mittlere Alpha-Deckung je Art reicht von 15,3 % (Fichte) bis 40,8 % (Linde).
- Vereinfachte Schrägprojektionen zeigten die Verzweigung und die Verteilung der Karten. Nach der ersten Prüfung wurden die unteren Fichtenäste angehoben und die Hecke am Boden verdichtet. Die Lichtwirkung, die Rindenschattierung und die Lesbarkeit in der 4K-Produktwelt sind auf dem Host zu beurteilen.

## Hostlauf mit Blender 4.5 LTS

Aus dem Repository-Stamm ausführen.

```sh
cd schaefer-konfigurator-live/welt/blender/assets/realbaum && /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python realbaum.py
```

Der Generator schreibt `realbaum.blend` und die zwölf RGBA-PNGs unter `texturen/`. Dieselben PNG-Daten werden in die Bibliothek gepackt. Anschließend rendert eine eigene Vorschauszene mit Himmel, Sonne und Boden für jede Sammlung eine Schrägansicht unter `vorschau/<name>.png` mit 1600 × 1000 Pixeln. Die Asset-Bibliothek wird vor dem Aufbau dieser Vorschauszene gespeichert.

Die unabhängige Prüfung öffnet die gespeicherte Datei erneut. Sie kontrolliert Sammlungshierarchie, Maße, Dreiecke, UVs, Materialien, die eingebetteten PNG-Daten gegen die Texturdateien sowie Format und Prüfsummen der 17 Vorschaubilder. Im Asset-Ordner ausführen.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python pruefen.py
```
