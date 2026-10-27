# Qualitätsstand - lokale Offline-Bibliothek

Stand: 2026-10-27T11:56:33+01:00 (Europe/Berlin). Version0.1.0, geometrische Rekonstruktion.

- **517 Modul-Collections** in der erneut geöffneten Blender-Datei;13 Inspektionsszenen.
- **525 GLB-Dateien**: Khronos vollständig ohne Meldungslimit; 525 bestanden, 0 fehlgeschlagen. Bestehende Plattform-Prüfung für Container, Namen, Metadaten und erzeugte Modellzuordnungen ebenfalls berücksichtigt.
- **666 native Geometrie-/Metadatenprüfungen bestanden**, 0 fehlgeschlagen: maßhaltige19-Zoll-Raster, Loch-Abzugsvolumen, Außenmaße der geprüften Kühler/NT-Module, geschlossene Meshgrenzen, Flächen ohne Nullfläche, positive Volumenorientierung, Quelleneigenschaften, Lüfterzahl/-höhen und Farbzonen.
- **13/13 STEP-Schnittstellenreferenzen**: OpenCascade gültig; Höhe und analytisches Loch-Abzugsvolumen stimmen.
- **17 Katalog-/Konfigurationsprüfungen** erfolgreich; insbesondere235 Rack-Artikel unabhängig gegen vorhandenes Katalogregister abgeglichen, Colocation-HE, PX/IS1-Fußabstände, getrennte Codegenerationen, ungültige Lüfter-/Sonderkonfigurationen und Cooling-Artikelzuordnung.
- **Drei reale CLI-Montagen** als zusätzlicher Ende-zu-Ende-Nachweis (Rack, SideCooler-Hybrid mit4Lüftern/Anschlussoben, dreiteilige NT Box); alle drei Abschlussprotokolle bestätigen ASSEMBLED.
- Größte geprüfte GLB: 26.61MiB; alle unter80MiB. 5 detailreiche Komplettmodelle über15MiB; Web-LOD ist noch offen.
- Ursprungsdokumente:263 Seiten; fünf Originaldateien perSHA256 erhalten;399 eindeutige Originalbilder/418 Seitenvorkommen;1062 Roh-Tabellenzeilen.

## Aussagegrenzen

Diese Prüfungen bestätigen Dateistruktur, die genannten Schnittstellen und den dokumentierten Rekonstruktionsstand. Sie bestätigen **keine** vollständige Hersteller-CAD-Übereinstimmung, keine flächendeckende Kollisionsfreiheit oder thermische/fertigungstechnische Freigabe. Viele proprietäre Konturen und Befestigungslagen bleibenB/D. Einige Module (z.B.WallCooler/ProtectaCool-Innenaufbau) fehlen als belastbar vermaßte Geometrie; siehe `OFFENE_MASSE.md`.

Nicht jede denkbare Optionskombination wurde als eigene Komplettdatei dupliziert. Vorbereitet sind Einzelmodule, dokumentierte Artikelrezepte und ein lokaler Montageschritt. Die Website wurde nicht geändert oder veröffentlicht. Native CAD-/Blender-Ergebnisse sind lokal; die automatische GitHub-Sicherung ist davon getrennt und lässt große Dateien aus.

Detailprotokolle: `blender-measurements.json`, `glb-validation.json`, `cad-interfaces.json`, `catalog-tests.log`, `assemble-*.log`. Maße je Modul stehen in `blender-measurements.json`, Quellenkonflikte in `data/conflicts.json`.
