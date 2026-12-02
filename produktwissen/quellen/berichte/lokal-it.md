# Bericht lokal-it – lokale Vorarbeiten zu SCHÄFER IT-Systems (Zwischenstand)

Stand: 02.12.2026, in Arbeit. Agent `lokal-it`, Phase 1.

## Arbeitsstand
- [x] ARBEITSWEISE/PLAN gelesen; kein Vorlauf in eigenen Pfaden gefunden (Neustart).
- [x] Die fünf PDFs der Rack-/Cooling-Bibliothek sind bereits von anderen Agenten digitalisiert (gleiche SHA-256):
  `it-rack` (IT_Rack_D.pdf, 92 S.), `it-cooling` (IT_Cooling_DE.pdf, 76 S.), `it-manual-sidecooler-cw-2022` (82 S.),
  `it-quickstart-sidecooler-2017` (7 S.), `it-sidecooler-wue-2019` (6 S.). Seitenzählung der Bibliothek (`pdf_page`) = Seitennummer dieser Dokumente (geprüft an it-rack S. 16, it-manual-sidecooler-cw-2022 S. 20/21).
- [x] 1. Bibliothek gelesen (README, EXAKTHEIT, OFFENE_MASSE, data/*, sources/*, build_blender.py, qa/). Artikeltabelle extrahiert nach `quellen/roh/lokal-it/auswertung/bibliothek-artikel.json` (237 Rackzeilen/235 Nummern, 33 NT, 351 Zubehör, 100 Cooling, 517 Module). Alle 721 Nummern auf der zitierten Seite der Dokumente it-rack/it-cooling wiedergefunden.
  Befunde bisher: Breiten/Tiefen-Tabelle it-rack S. 15 (C=N−3, D=N−90, E=N−65,5; +4,5 je Seitenwand, +6 je Tür, Dach +4,5/+10,5, Füße min. 16) Klasse A; Höhentabelle S. 15 im Druck verschoben (Konflikt R15 bestätigt). IS-1-Türlochung „Hexagonallochung SW 6-6.7, 81 %“ (it-rack S. 18): Bibliothek baut Loch 6,7/Teilung 7,44 statt SW 6/Teilung 6,7. PX „Rv 3,8-4,5, 64,7 %“ korrekt umgesetzt.
- [ ] 2. Archiv-Recherche A–D
- [ ] 3. Live-Rack
- [ ] 4. DXF-Aufstellplan
