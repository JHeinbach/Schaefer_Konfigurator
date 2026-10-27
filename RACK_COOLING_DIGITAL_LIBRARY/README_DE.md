# SCHÄFER Rack / Cooling - modulare Offline-Bibliothek

Stand: 27.10.2026. Version 0.1.0. Projektstatus und Verlauf: Obsidian `01 Projekte/SCHÄFER Konfigurator.md`.

**517 separat exportierte geometrische Bausteine und eine editierbare Blender-Assetbibliothek mit 13 Inspektionsszenen.** Die fünf gelieferten PDFs sind vollständig digitalisiert. Die Geometrie ist eine quellenreferenzierte Rekonstruktion; fehlende Fertigungszeichnungen begrenzen die Genauigkeit einzelner Konturen und Montagepositionen. Die Bibliothek ist noch nicht auf der Website integriert.

## In Blender ansehen

`blender/SCHAEFER_Rack_Cooling_Library.blend` öffnen (Blender 4.5.4 LTS). Die Datei startet mit zwei Racks und SideCooler. Oben im Szenenmenü wechseln:

| Szene | Inhalt |
|---|---|
| 01 | IS-1 Serverrack 800 x 2200 x 1200, perforierte Türen |
| 02 | SideCooler Enterprise, Türen geöffnet, EC-Module und V-Wärmeübertrager |
| 03 | Geschlossene Rack-/SideCooler-Beispielbaugruppe mit Glasfronten und äußeren Seitenwänden |
| 04 | BackCooler und separat dahinter angeordnete IVU zur Bauteilinspektion |
| 05 | Slot-InCooler |
| 06 | NT Box, Flat-Pack, dreiteilige Box, Mini Rack und Slimline |
| 07 | Einhausung mit Schiebetür und PC-Dach |
| 08 | DLC-Einschub und Manifolds |
| 09 | Auswahl von Kabelmanagement, Lochwinkeln, Fachböden, Schublade, Lüftern und Kleinteilen |
| 10 | Außenkühlgeräte |
| 11 | Colocationrack, drei Abteile |
| 12 | PX Rack |
| 13 | CW2022 als gesonderter Konstruktionsstand |

Mit `Z` -> Materialvorschau die Materialien einschalten. Die Kameraansicht ist voreingestellt; mittlere Maustaste dreht die Ansicht. Im Outliner Baugruppen öffnen. Türgelenke beginnen mit `DOOR_LEFT`, `DOOR_RIGHT` oder `BACKCOOLER_DOOR`, Auszüge mit `DRAWER_1`/`SLIDE_TRAY`. Einzelteile sind eigene Objekte; Meshdaten wiederholter Teile werden bewusst geteilt. Für Änderungen nur an einer Kopie bei Bedarf zuerst eine Einzelbenutzerkopie des Meshs erstellen.

Alle 517 Modul-Collections sind als Assets markiert. Die Datei kann in Blenders Asset Browser als Bibliotheksdatei verwendet werden. Dabei wird keine globale Blender-Einstellung automatisch verändert. `File > Append > ...blend > Collection` funktioniert ebenfalls. Bauteile sind am Modulursprung abgelegt; die Inspektionsszenen verwenden Kopien mit geteilten Meshdaten.

## Was ist vorbereitet?

- Vollständige Originaldateien mit SHA-256 unter `sources/originals/`, Seitentext und erkannte Tabellen als JSON/TXT für alle 263 Seiten.
- 399 eindeutige eingebettete Originalbilder, 418 Seitenverwendungen, Bildregister `sources/visual-index.json`.
- Seitenvorschauen für alle Dokumente und vergrößerte PNG-/SVG-Seiten unter `sources/drawings/`.
- 237 Rack-Rezeptzeilen mit **235 eindeutigen Original-Bestellnummern**, 33 NT-Varianten, 100 Cooling-Artikelzuordnungen und zusätzliche Zubehörzuordnungen.
- Einzel-GLBs unter `exports/modules/`; zusammengesetzte Beispiele unter `exports/assemblies/`.
- Materialzonen `ZONE_*`, feste Materialien `MAT_*`, Quellen-/A-D-Metadaten je Mesh und Montageanker.
- `exports/mappings/*.model.json`: aus den tatsächlichen GLB-Knoten abgeleitete Material- und Bewegungszuordnung. Bewegungen sind Daten, keine eingebrannten GLB-Animationsclips.
- `exports/asset-index.json`: Pfade, Prüfsummen, Quellen, Dateigrößen, Zuordnungen.
- `exports/kit.json`: modulare Bausteinliste im bestehenden Kit-Schema; konkrete Rackmontagen stehen zusätzlich in `data/rack_configurations.json`.
- 13 OpenCascade-STEP-Referenzen für das 19-Zoll-Lochraster unter `cad/interfaces/`. Das sind Schnittstellenreferenzen, keine vollständigen Hersteller-Lochwinkel.

## Maßtreue und offene Punkte

**A:** explizites Herstellermaß bzw. referenzierte Standardschnittstelle. **B:** sichtbare Form im Herstellerbild. **C:** nachvollziehbar abgeleitet. **D:** Annahme, für die Hersteller-CAD oder Vermessung fehlt.

`data/parameters.json` trennt dokumentierte Schnittstellen von Annahmen. `data/conflicts.json` enthält elf Quellenkonflikte. Jedes Mesh enthält `source_reference`, `verification_level`, `component_id`, `material` und `part_group`. Die Modul-Gesamtklasse bleibt B oder D, wenn die vollständige Kontur nicht vermaßt ist. Eine nominelle Breite von 800 mm macht eine rekonstruierte Profilkontur nicht automatisch fertigungsgerecht.

Die unplausible gedruckte IS-1-Gestellhöhentabelle auf Rack-Seite 15 wurde visuell bestätigt und nicht als Fertigungsmaß übernommen. Die zwei widersprüchlichen PX-Zeilen auf Seite 57 sind gesperrt; ihre Nummern wurden nicht erfunden oder still korrigiert. SideCooler-Bestellcodes von 2017, 2022 und 2026 werden getrennt geführt: Stellenanzahl und Sockelcodes unterscheiden sich.

**Für eine vollständig herstellergetreue Endfassung fehlen insbesondere:** vollständige Profilquerschnitte und Biegeradien, genaue Tür-/Scharnier-/Verriegelungspunkte, proprietäre Lüfter-/Wärmetauschergeometrie, konkrete Hydraulik- und Zubehörzeichnungen. ProtectaCool-Innenaufbau, WallCooler und einige Kabeltrassen-/Montagekleinteile sind deshalb als offene Geometrie in `data/coverage.json` und `OFFENE_MASSE.md` vermerkt. Alle dazu vorhandenen PDF-Daten bleiben digital erhalten.

Dargestellte Schrauben, Gewindekonturen, Lüfterflügel, Ventile, Kabel und Finnen sind Rekonstruktionen. Die STEP-Dateien liefern keine Fertigungsfreigabe. Montageanker und Bewegungsgrenzen sind, soweit nicht ausdrücklich vermaßt, vorläufig. Eine allgemeine Kollisionsfreiheit, elektrische/hydraulische Auslegung oder Herstellerfreigabe wird durch Formatprüfungen nicht bestätigt.

## Varianten zusammensetzen

Datei `data/examples/rack.json` beziehungsweise `sidecooler.json` anpassen und aus dem Bibliotheksordner ausführen:

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b blender/SCHAEFER_Rack_Cooling_Library.blend --python-exit-code 1 --python scripts/assemble.py -- data/examples/rack.json
```

Das schreibt eine neue `CONFIG_*.blend` und eine neue vollständige GLB. Die gemeinsame Bibliothek wird dabei nicht überschrieben. Artikel, Varianten, Dateiverweise und Quellen bleiben separat; gleiche Geometrie wird wiederverwendet. Abweichende Breiten/Tiefen haben eigene Module und werden nicht skaliert.

Die CLI prüft die dokumentierten Grenzen. SideCooler-Spezialsockel werden mangels vermaßter eigener Zeichnung nicht durch einen erfundenen Rack-Sockel ersetzt. Farbe, Steuerungsoptionen und Elektronikvarianten sind nicht pauschal eigenständige neue Geometrie. Der Daten-Codeprüfer ersetzt noch nicht die vollständige kommerzielle oder technische Konfigurationsprüfung des Herstellers.

## Koordinaten und Integration später

Blender: Meter, Z oben, vorne -Y. GLB: Meter, Y oben, vorne +Z. Montagepositionen in den Rack-Rezepten stehen ausdrücklich in Millimetern und Blender-Achsen. Sie müssen für einen Weblader umgesetzt werden: `(x,y,z)_Blender -> (x,z,-y)_glTF`.

`kit.json` beschreibt einen Bauteilkatalog. Es enthält keine automatische Aktivierung aller Teile zugleich. Die Website benötigt später einen Lader für die jeweiligen Rezepte, die Materialwahl und Bewegungsdaten. Die beigefügten GLBs und Zuordnungen werden mit dem vorhandenen Plattform-Prüfcode geprüft; daraus folgt noch keine fertige Website-Integration. Einzelne detailreiche Komplettmodelle überschreiten das 15-MB-Desktopziel des alten Modellvertrags, bleiben unter der 80-MB-Uploadgrenze. Eine zusätzliche Web-LOD kann später getrennt vom detailreichen Master erzeugt werden.

## Reproduzieren und prüfen

1. `scripts/digitize.py`: PDF-Seiten und Tabellen extrahieren (Originaldateipfade in `sources/index.json`).
2. `scripts/preserve_sources.py`: Originale und eingebettete Bilder sichern.
3. `scripts/catalog.py`: Module, Varianten, Artikel und Konfliktregister erzeugen.
4. `scripts/build_blender.py`: mit Blender ausführen; Library, Einzelmodule und Beispielbaugruppen bauen.
5. `scripts/qa_blender.py`: gespeicherte Library erneut mit Blender laden und prüfen.
6. `scripts/validate_exports.mjs`: vollständiger Khronos-Lauf ohne Meldungslimit und Prüfung der bestehenden Plattform-Zuordnungen.
7. `scripts/test_catalog.py`: Katalogvollständigkeit und wichtige Konfigurationsgrenzen.
8. `scripts/cad_interfaces.py`: CadQuery2.8/OpenCascade-Referenzen mit Volumen- und Gültigkeitsprüfung.

Tatsächliche Ergebnisse und Grenzen stehen unter `qa/`, zusammengefasst in `qa/QUALITY_REPORT.md`. Lokale generierte Dateien und Renderings sind noch keine geprüfte GitHub-Sicherung. Der AgentHub-Backupdienst lässt Dateien über 20 MiB aus; die native `.blend`, das große Rack-Quell-PDF und größere Komplett-GLBs müssen deshalb zusätzlich als lokale Artefakte erhalten bleiben. Die Quellen und Generatoren erlauben eine erneute Erzeugung.

## Hersteller-/Standard-Abgleich

Die fünf gelieferten Original-PDFs sind die primären Produktquellen. Ergänzend wurden die offiziellen [SideCooler-Produktdaten](https://www.schaefer-it-systems.de/de/angebot/sidecooler-enterprise) auf Unterschiede geprüft; Websitevarianten wurden nicht still in den PDF-Stand übernommen. Die 19-Zoll-Schnittstelle wurde zusätzlich gegen eine veröffentlichte [Herstellerzeichnung von Rittal](https://www.rittal.com/imf/none/3_9074/5302053_Technika_r_eacute_szletesen_DE) und den [EIA-Rastervergleich von Sumitomo Electric](https://sumitomoelectric.com/jp/sites/japan/files/2024-07/download_documents/0_optigate_2024.pdf) abgeglichen. Die Maßquelle für proprietäre SCHÄFER-Profile bleibt davon unberührt.
