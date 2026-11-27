# Produktwelt · Stadtbausteine · AgentHub #47

Aktualisiert am 27.11.2026, 14:58 CET. Status **Skripte lokal erstellt und statisch geprüft, Blender-Abnahme offen**.

- Ziel sind 14 separat instanzierbare Füllgebäude für die SCHÄFER Produktwelt. Die Fensterraster werden als UV-Material auf je einem Fassadennetz erzeugt. Ein gemeinsamer Materialbestand versorgt alle Sammlungen. Die Bibliothek und die 15 Einzel- und Galerieansichten werden atomar im jeweiligen Zielordner ersetzt.
- Repository `JHeinbach/Schaefer_Konfigurator`, Checkout `/Users/jakobheinbach/Documents/Documents/Schäfer IT Systeme`, Branch `feat/produktwelt`, HEAD `fb462a52875b024165a176a97cf53e84d1c63583`. Der Auftrag begann bei `b724bd62704d640fbd3770e20228a0336de746aa`. Eigene Dateien in `schaefer-konfigurator-live/welt/blender/assets/stadt2/` sind lokal und uncommittet. Während der Arbeit rückte HEAD im gemeinsamen Checkout vor. Kein eigener Commit, Push oder Deployment.
- Skripte `stadt2.py` (Generator und Cycles-Vorschauen) und `pruefen.py` (Bibliotheks- und PNG-Abnahme mit statischem Modus).
- Gemeinsame Obsidian-Notiz `01 Projekte/SCHÄFER Konfigurator.md` im Vault `/Users/jakobheinbach/Documents/Documents/Obsidian Vault`. Der Vault ist in dieser Sitzung nur lesbar. Dieser Status liegt als Zwischenstand im Auftragsordner. Projektweite Statusdatei ist `STATUS.md` im Repository-Stamm.

## Statische Geometrie

Die Maße und Dreieckszahlen stammen aus den tatsächlich erzeugten Python-Netzen vor Blender-Bevel und Beschriftung. Alle Grundrisse liegen mittig am Ursprung und beginnen bei Z = 0.

| Sammlung | Maße X × Y × Z in m | Dreiecke im Rohnetz |
| --- | ---: | ---: |
| `mfh_1` | 30,00 × 14,00 × 17,66 | 790 |
| `mfh_2` | 36,00 × 14,00 × 18,37 | 1.584 |
| `mfh_3` | 24,00 × 16,00 × 12,42 | 930 |
| `mfh_4` | 42,00 × 14,00 × 18,78 | 1.166 |
| `mfh_5` | 20,00 × 14,00 × 11,39 | 634 |
| `reihenhaus_zeile` | 40,00 × 12,00 × 8,88 | 832 |
| `supermarkt` | 60,00 × 35,00 × 7,10 | 994 |
| `tankstelle` | 30,00 × 20,00 × 5,74 | 504 |
| `kirche` | 30,00 × 18,00 × 40,00 | 752 |
| `hotel` | 30,00 × 20,00 × 27,19 | 874 |
| `kita` | 25,00 × 18,00 × 5,85 | 430 |
| `feuerwehr` | 40,00 × 25,00 × 8,82 | 336 |
| `rathaus` | 40,00 × 25,00 × 15,11 | 1.081 |
| `bahnhof` | 60,00 × 15,00 × 8,30 | 532 |

## Prüfungen

- `python3 "/Users/jakobheinbach/Documents/Documents/Schäfer IT Systeme/schaefer-konfigurator-live/welt/blender/assets/stadt2/pruefen.py" --statisch` bestanden. Alle 14 Namen, Maße, Böden, Fronten, Materialreferenzen, UV-Flächen und die Galeriebesetzung geprüft.
- Python-Syntax beider Skripte kompiliert. Die mathematische 45°-Projektion zeigt für alle 14 geplanten Galeriefelder getrennte Bildbereiche.
- `npm run typecheck` und `npm run check` bestanden. `npm run build` in einer temporären Kopie im Auftragsordner bestanden. `npm test` in derselben Kopie endete mit Exit 1 und `listen EPERM` für lokale Testserver auf 127.0.0.1.
- Beide Blender-Aufrufe unten endeten hier mit Exit 139 in der Metal-Initialisierung (`MTLBackend::metal_is_supported`), vor Python. `stadt2.blend`, die 15 PNGs, visuelle Verbesserungsrunden und ausgewertete Dreieckszahlen stehen aus.

## Lokale Blender-Abnahme

```bash
blender='/Applications/Blender.app/Contents/MacOS/Blender'
asset='/Users/jakobheinbach/Documents/Documents/Schäfer IT Systeme/schaefer-konfigurator-live/welt/blender/assets/stadt2'
"$blender" -b --factory-startup --python-exit-code 1 --python "$asset/stadt2.py"
"$blender" -b --factory-startup --python-exit-code 1 --python "$asset/pruefen.py"
```
