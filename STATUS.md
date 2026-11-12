<!-- claude:anteros-echt-bilder-20261112:start -->
## IT-Racks: nur ANTEROS-Daten, Bilder aus BMEcat, Bildergalerie – 12.11.2026, Claude Code

- **Auftrag (Jakob):** Bilder aus ANTEROS übernehmen; im echten IS-1 nur zeigen, was importiert ist (Zubehör wie Sockel, Rollen als Auswahl); Bilder im Bearbeiten-Modus hochladen (auch ZIP/Ordner), in einer Galerie auswählen und Optionen, Zubehör und Produktbild zuordnen.
- **Umsetzung:** `docs/ANTEROS-IMPORT.md` (Bilder und Dokumente, Nur Importiertes), `docs/BEDIENUNG.md` Abschnitt 17 (Bilder). Migration 0018 `pim_product_assets` (Herkunft, Kopie im eigenen Speicher), `server/lib/pim-medien.js`, `public/assets/js/bearbeiten/galerie.js`, `anterosOption()` in `rack/src/13-produkte.js`.
- **Stand:** PRs #71–#73, am 12.11.2026 nach `main` gemergt (live). Offen: PDF-Pfad bei ANTEROS (404 unter `IM/bigweb`), Vollexport aller Schränke und Zubehörartikel als BMEcat, Bilder je Schrank-Ausführung.
<!-- claude:anteros-echt-bilder-20261112:end -->

<!-- claude:konfigurator-direkt-bearbeiten-20261112:start -->
## Konfigurator direkt in der Kundenansicht bearbeiten (IT-Racks) – 12.11.2026, Claude Code

- **Auftrag (Jakob):** Wie bei Shopify: Abschnitte und Auswahlmöglichkeiten direkt im Konfigurator anordnen und ändern statt in einer eigenen Pflegemaske; schönes Verschieben; eigener Bereich für 3D und Ähnliches.
- **Umsetzung:** siehe `schaefer-konfigurator-live/docs/BEDIENUNG.md` Abschnitt 17. Anordnung als Feld der Produktdefinition (`definition.anordnung`), Entwurf → Veröffentlichen wie bisher. Angeschlossen ist der Rack-Konfigurator; Betriebseinrichtung noch nicht.
- **Stand:** PR #69, am 12.11.2026 mit #67–#73 nach `main` gemergt (live).
<!-- claude:konfigurator-direkt-bearbeiten-20261112:end -->

<!-- claude:intern-rework-20261110:start -->
## Mitarbeiterbereich: neue Gestaltung, ANTEROS-Seite mit Reitern und Zuordnen per Ziehen – 10.11.2026, Claude Code

- **Auftrag (Jakob):** Mitarbeiterbereich übersichtlicher, Farben mit klarer Abstufung, Zubehör leicht zuordnen (Drag-and-drop, Boxen je Bereich), spürbare Rückmeldungen.
- **Umsetzung:** `public/assets/css/intern.css` (Grundwerte hell/dunkel, Abschnitt 6), Darstellung im Konto-Menü, `public/assets/js/intern/pim-import.js` neu.
- **Stand:** PR #68, am 12.11.2026 nach `main` gemergt (live).
<!-- claude:intern-rework-20261110:end -->

<!-- claude:pim-einspielen-20261110:start -->
## ANTEROS-Daten in einem Schritt einspielen – 10.11.2026 (Europe/Berlin), Claude Code

- **Auftrag (Jakob):** Exporte einspielen, Grundprodukte und Zubehör stehen fest; neue Exporte ziehen Preise und entfallene Ausführungen von selbst nach; Zubehör in Konfigurationsgruppen; KI darf verwalten.
- **Umsetzung:** siehe `schaefer-konfigurator-live/docs/ANTEROS-IMPORT.md`, Abschnitt „Kurz: Daten einspielen“. Migration 0017, `npm run anteros`.
- **Stand:** PR #67, am 12.11.2026 nach `main` gemergt (live); Migration 0017 läuft beim ersten Aufruf.
<!-- claude:pim-einspielen-20261110:end -->

<!-- claude:raumplaner-feinschliff-20261102:start -->
## Raumplaner-Bedienung, SCHÄFER-Design, PIM-Anbindung – 02.11.2026 (Europe/Berlin), Claude Code

- **Auftrag (Jakob):** Konfigurator nach den vielen Änderungen optimieren, SCHÄFER-Design-Ansicht verbessern, Raumplaner stark verbessern (wann wird gescrollt, wie funktioniert was), Produktplaner/-ersteller darauf abstimmen, PIM-Anbindung vorbereiten, keine Fehler.
- **Umsetzung:** Raumplaner ohne Seitenscrollen auf allen Breiten, feste Zurück/Weiter-Leiste, Schritt-Haken, Bedienhilfe „?“ je Ansicht, Kamera-Einpassung, „Wand füllen“ verzeiht ungenaue Klicks, Produktwahl mit Bildern (ohne 3D-Modell nicht wählbar). Rack SCHÄFER-Design: 3D-Fläche auf dem Handy volle Breite. Raum-Einstieg in Konfigurator/Rack vereinheitlicht und nur bei 3D-Modell; Produkt-Assistent meldet fehlende Raumplaner-Fähigkeit. Datenschutz-Hinweis verschwindet nach „Verstanden“. PIM: Leser BMEcat/CSV, Zuordnung mit Feldhoheit, `npm run pim`, Konzept aus PR #58 mit Stand (`docs/PIM-SAP-IMPORT.md` Abschnitt 11).
- **Branch:** `feat/raumplaner-feinschliff`.
<!-- claude:raumplaner-feinschliff-20261102:end -->
