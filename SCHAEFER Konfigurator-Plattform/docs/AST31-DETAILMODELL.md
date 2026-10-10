# AST31: Detailmodell im Konfigurator

Stand 10.10.2026. Fotobasierte Visualisierung, keine Hersteller-CAD.

## Verwendung

`/konfigurator?p=ast31&vorlage=ast31-detail` öffnet den elektrischen Grundtisch mit 1500 × 800 × 30 mm Multiplexplatte bei 820 mm. Bei Auswahl des elektrischen Gestells lädt der Arbeitstisch-Baukasten das GLB der gewählten Breite. Manueller Tisch und auswählbare Ausstattungen bleiben im bestehenden Baukasten.

Breiten 750/1500/2000 mm. Das 1500-mm-Modell basiert auf Art. 403892; weitere Breiten sind parametrisch abgeleitete Visualisierungen. Fuß-/Schrauben-/Profilquerschnitte werden dabei nicht in der Breite verzerrt; Lochbleche werden mit gleicher Lochteilung neu erzeugt. Exakte Befestigungen und innere Mechanik sind nicht durch Hersteller-CAD bestätigt.

## Bewegung und Material

Die Hubgruppe `HUB_730_bis_1155_mm` bewegt sich in glTF-Y um 425 mm. `Standfuesse_und_Innenprofile` bleibt ortsfest. Aufbauten und Unterbau-Zubehör werden synchron über die bestehende `hoehe`-Schnittstelle bewegt. Höhenänderungen erfordern kein erneutes Laden des Modells.

Multiplex: 30 mm, 730–1155 mm. Melamin: 25 mm, 725–1150 mm; nur Plattendicke und Oberfläche werden angepasst, Unterkante und Befestigungen bleiben erhalten. Bedienfeldanzeige ist als Fotodetail statisch 82; die gewählte Höhe wird in der Konfiguratoroberfläche angezeigt.

Drei Web-GLB teilen sich vier PNG-PBR-Texturen im Unterordner `textures`. Diesen Ordner zusammen mit den GLB-Dateien übertragen. Die ursprüngliche Blender-Datei und eingebettete Exportdateien liegen im separaten AST31-Artefaktprojekt. Quellen und Schätzungen: dort `README_AST31.md`, `Referenzkatalog.md`, `sources_manifest.json`.

## Code

- `shared/ast31-model.js`: Modell-URLs und Höhenbereiche.
- `public/assets/js/builders/workbench-detail.js`: gecachter Import, unabhängige Materialkopien, Hubgruppe und Plattenanpassung.
- `workbench.js`: bestehende Ausstattungen plus synchronisierte Höhe.
- `index.js`: Detailmodell für elektrisches Gestell laden.
- Produktdefinition `data/seed/products/01-ast31.json` und Generator `tools/build-seed.mjs`: Startvorlage, Höhenregeln, Quellen.
- `tests/ast31-detail.test.mjs`: Außenmaße, beide Hub-Endpunkte, getrennte Fuß-/Hubgruppen, Texturdateien, vollständige Khronos-Prüfung, stabile Artikelnummer.

Regenerierung der Webdateien: Blender-Modell mit angepassten Längen neu erzeugen; GLB-Texturen für die Webnutzung gemeinsam auslagern und ungenutzte Tangenten entfernen. Tangenten der Holz-Normalkarte bleiben erhalten. Vollständige Validierung ohne niedrige `maxIssues`-Begrenzung ausführen.

Gemeinsamer Projektstatus: `/Users/jakobheinbach/Documents/Obsidian Vault/01 Projekte/SCHÄFER Konfigurator.md`.
