# SCHÄFER Konfigurator – Übergabestatus

Stand 09.10.2026, 15:08 (Europe/Berlin), Codex.

Gemeinsamer aktueller Status: `/Users/jakobheinbach/Documents/Obsidian Vault/01 Projekte/SCHÄFER Konfigurator.md`. Vor Weiterarbeit lesen, tatsächlichen Checkout prüfen und nach Projektänderungen fortschreiben.

## Aktueller Stand

## Live: Supabase-Datenbank eingerichtet – 14.10.2026, 12:02 (Europe/Berlin), Claude Code

- **Auftrag** (#78355, 14.10.): „weiter mit Supabase … arbeite jetzt alles für die Datenbank ab“.
- **Projekt:** Supabase `ptjyuuzmysfyryaprtop` (Konto JHeinbach, Free, **West EU / Irland** statt geplant Frankfurt – EU, unkritisch), Postgres 17.11. MCP-Server `supabase` in `.mcp.json` (Hauptordner) verbunden.
- **Ersteinrichtung:** Jakob hat `npm run migrate` mit der Transaction-Pooler-Adresse (Port 6543) selbst ausgeführt (Agent-Aufrufe `apply_migration` wurden von der Rechteprüfung abgelehnt). Ergebnis: Schema 0001, 9 Produkte (Spind LIVE, 6 offline mit Version 1, Container/Lochblech Entwurf), 832 Materialien (151 aktiv), 864 Artikeltabellenzeilen, 59 Merkmale, 27 Regeln; keine Konten/Kunden/Vorgänge.
- **Geprüft in Supabase:** Struktur-Prüfsummen (Spalten, Prüfregeln, Indizes, Trigger, Funktionsrümpfe, Sichten, Kommentare, RLS) identisch mit lokaler PGlite-Referenz; RLS auf allen 24 Tabellen, 0 Rechte für anon/authenticated, Besitzer postgres. Datenqualität unverändert: 26 SAP-Nummern / 6 Shop-Nummern mehrfach (`v_catalog_data_issues`).
- **Supabase-Prüfung → Migration `0002_security_hardening.sql`** (lokal, uncommittet): feste `search_path` für 12 Funktionen (WARN), Indizes für 3 Fremdschlüssel (INFO), Ausführungsrecht der Supabase-Hilfsfunktion `rls_auto_enable()` (SECURITY DEFINER, Ereignis-Trigger `ensure_rls`) für anon/authenticated entzogen (WARN). `products_published_version_fk` bewusst ohne Index (Index würde beim Neon-Upgrade in derselben Transaktion an „pending trigger events“ scheitern – per Test gefunden). „RLS Enabled No Policy“ ist gewollt.
- **Tests angepasst:** Migrationsliste statt fest `0001`, neue Prüfung „keine Funktion ohne feste search_path“, Schema-Test wendet alle Migrationen an. **50/50 Tests, Typprüfung, Formatprüfung, Build, `git diff --check` ok.** Doku: DATABASE_AND_SAP_ARCHITECTURE (Abschn. 3, 10, 11), README, AGENTS, INFRASTRUKTUR.
- **Doku 14.10., 12:45:** Erklär-Handbuch für Kollegen in Obsidian (`03 Ressourcen/SCHÄFER Konfigurator Live – Technik-Handbuch.md`); Repo-Doku nachgezogen (INFRASTRUKTUR: Supabase-/Vercel-Stand, SICHERHEIT: Dateiverweise auf Service-Layer, 50 Tests; DATABASE/VEROEFFENTLICHEN: Region West EU). Vercel: Projekt `schaefer-konfig` (chilloball) produktiv von `konfig-live`/`2fb8754`, `konfig.hnbdev.de` nicht verifiziert; Zielprojekt (`konfigurator-betriebseinrichtungen`?) festlegen.
- **Offen:** 0002 in Supabase anwenden (erneut `npm run migrate`) und Prüfung wiederholen; `DATABASE_URL` in Vercel (Production + Preview); erstes Verwaltungskonto; Commit/PR auf Freigabe; SAP-/Shop-Nummern fachlich klären.

## Live: Angebotsdaten, Bedienbarkeit, KI-Import – 14.10.2026, 09:40 (Europe/Berlin), Claude Code

- **Auftrag** (#77048, 14.10.): Angebotsunterlagen exakt aus der aktuellen Konfiguration; Bedienbarkeit/Scrollen bis ins Detail; KI-Import-Schnittstelle mit fertigem Prompt; Supabase-Datenbank auf Jakobs Konto.
- **Ort:** Worktree `Schaefer_Konfigurator_supabase`, Branch `feat/live-supabase` – **nicht committet, nicht gepusht, nicht veröffentlicht.**
- **Angebotsunterlagen:** eine Quelle `offerData()` (Konfigurator) für Zusammenfassung, PDF, CSV, JSON; Stückzahl, Positionen 10/20, Listen-/Rabatt-/Netto-/MwSt-Summen (Cent-genau, `bomTotals`, per Test gegen DB-Summen geprüft); Maße aus dem gebauten 3D-Modell; Server-Exporte nur für gespeicherten Stand; Mitarbeiterbereich/Portal zeigen gespeicherte Positionen und Summen.
- **Bedienbarkeit:** Mausrad/Touch über dem 3D-Bereich scrollt die Seite (Zoom mit Strg/⌘ bzw. zwei Fingern, Hinweis), `overscroll-behavior` in Dialogen, stabile Scrollleiste, keine Querscroll-Fallen mobil, breite Tabellen scrollen in sich, Inhalte nicht mehr unsichtbar durch Einblend-Animation.
- **KI-Import:** Mitarbeiterbereich → Produkte → „Mit KI importieren“; Prompt automatisch aus Baukästen/Parametern/RAL-Farben + gültigem Beispiel; Prüfung (JSON-Fehlerstelle, Normalisierung, Bezüge, Artikeltabellen, 3D-Stichprobe), Korrektur-Prompt, Übernahme nur als Entwurf; API `/api/intern/ki-import/*`; CLI `npm run ki -- prompt|pruefen`. Doku `docs/KI-IMPORT.md`.
- **Supabase:** Stammzertifikat eingebaut (`server/certs/`, `DATABASE_CA_CERT` nur optional). Projekt **noch nicht angelegt** – Agent darf sich nicht anmelden; Jakob muss den Supabase-Connector verbinden oder sich selbst anmelden.
- **Prüfungen:** 50/50 Tests, Typprüfung, Formatprüfung, Build; Browser KI-Import Desktop + 375 px.
- **Nächste Schritte:** Supabase-Projekt (Frankfurt, unter JHeinbach) anlegen + `0001` anwenden; `DATABASE_URL` in Vercel; Commit/PR auf Freigabe.

## Live: Supabase-/SAP-Datenbankarchitektur – 14.10.2026, 03:55 (Europe/Berlin), Claude Code

Auftrag (Prompt #65676, Entscheidungen Jakob 14.10.: nur Konfigurator Live, eigene Anmeldung, TypeScript einfache Variante, AST31 bleibt draußen). Worktree `/Users/jakobheinbach/Documents/Documents/Schaefer_Konfigurator_supabase`, Branch `feat/live-supabase` (Basis `origin/main` f3663c3). **Lokal, nicht committet, nicht gepusht, nicht veröffentlicht.**

- Schema `schaefer-konfigurator-live/supabase/migrations/0001_initial_schema.sql`: profiles, customers (SAP-Debitor, feste Betreuung), Katalog (product_categories, products, product_versions unveränderlich, components, Merkmale/Werte, compatibility_rules, bom_positions, variant_table_rows – abgeleitet über `catalog_sync_projection`), quotes/quote_items/quote_characteristic_values (SAP-Belegkopf/-positionen/Merkmalsbewertung), `save_quote_atomic`, Sichten `v_sap_quote_export`, `v_sap_quote_characteristics`, `v_catalog_data_issues`, RLS auf allen 24 Tabellen.
- Service-Layer `server/lib/data/` (einziger Ort für SQL), TS-Typen `*.d.ts` + `npm run typecheck`; API-Verträge unverändert. Engine rechnet in Cent, Datenbank in NUMERIC.
- Katalog: Plattform-Produkte ohne AST31/IT-Rack übernommen (Spind live, 6 offline, Container/Lochblech Entwurf). `supabase/seed.sql` (Katalog + fiktive Testdaten). Verlustfreies Upgrade einer bestehenden Live-/Neon-Datenbank (`legacy_v1`).
- Doku: `AGENTS.md`, `CLAUDE.md`, `docs/DATABASE_AND_SAP_ARCHITECTURE.md`; README/INFRASTRUKTUR/VEROEFFENTLICHEN/SICHERHEIT auf Supabase umgestellt; CI um Typprüfung ergänzt.
- Geprüft lokal: 41/41 Tests, Typprüfung 0 Fehler, Formatprüfung, Build, `npm audit --omit=dev` 0, `git diff --check`; Browser (Port 5191): Konfigurator, Kunden-/Vorgangsdetail, Team, SAP-Export, IDoc.
- Offen: echtes Supabase-Projekt + Vercel-Variablen (`DATABASE_URL`, `DATABASE_CA_CERT`), Commit/PR, 26 mehrfach vergebene SAP- und 6 Shop-Nummern fachlich klären, Freischaltung weiterer Produkte.

## Live: Vercel-Pfadkorrektur – 13.10.2026, 19:04 (Europe/Berlin), Codex

- Vercel-Build von `main`/`c198b32` erfolgreich; Veröffentlichung scheiterte am Funktionsnamen `SCHAEFER Konfigurator-Live/middleware.js` wegen Leerzeichen.
- Live-Ordner in `schaefer-konfigurator-live` umbenannt; Workflow-Pfade, lokale Startkonfiguration und Live-Dokumentation angepasst. Vercel-CLI-Schritte des manuellen Workflows laufen vom Repository-Root und beachten das Vercel Root Directory.
- Nur Live und zugehörige Konfiguration geändert. Plattform/Rack bleiben auf ihrem Repository-Stand; Browser-Entwurf mit mehrfachen Umbenennungen wird nicht übernommen.
- Repository `JHeinbach/Schaefer_Konfigurator`, isolierter Checkout `/Users/jakobheinbach/.codex/worktrees/live-vercel/Schäfer IT Systeme`, Basis `c198b32`. Hauptcheckout mit vorhandenen uncommitteten Plattform-Änderungen erhalten.
- Prüfung: `npm ci` erfolgreich/0 gemeldete Schwachstellen, Formatprüfung ohne Befunde, 24/24 Tests bestanden, Build erfolgreich.
- Commit/Push und Vercel-Veröffentlichung folgen nach dieser Prüfung. Vercel-Projekt `jheinbach-7102/konfigurator-betriebseinrichtungen`: Root Directory auf `schaefer-konfigurator-live` setzen; Umgebungsvariablen, Datenbank/Blob und Domain noch prüfen/einrichten.
- Gemeinsame Projektnotiz: `/Users/jakobheinbach/Documents/Documents/Obsidian Vault/01 Projekte/SCHÄFER Konfigurator.md`.


- Privates Repository JHeinbach/Schaefer_Konfigurator; Checkout `/Users/jakobheinbach/Documents/Codex/2026-10-09/k/work/Schaefer_Konfigurator`.
- Branch `codex/cms-production-workflow`; Ausgangscommit `c9f6f920e87b3ff01124635cff5110c91c50c15b`. Code und Dokumentation lokal/uncommittet; kein Commit, Push oder Deployment.
- Modularer CMS-Ausbau: Produktbibliothek, GLB-Assistent/Upload/Zuordnungen, Bewegungsfunktionen, serielle Speicherung mit Konfliktschutz, Arbeitsstandhistorie, Versionsfreigabe und Zeitplanung. Neue und bestehende Produkte werden im selben Editor gepflegt.
- Produktwelt im Konfiguratorstil; Plattform-Beispielobjekte standardmäßig aus. AST31-Schubladen und Höhenregler verbessert; GLB-Gelenke berücksichtigen lokale Achsen, Drehpunkte und mm-Maßstab.
- Konfigurationsstände und Exporte behalten Version, Stückliste und gespeicherte Preise. Nummernkollisionen werden gegen vollständige Konfiguration geprüft; alte registrierte Nummern erhalten.
- **31/31 Tests, 33/33 Serverprüfungen auf isoliertem Port 5181; Build und Diff-Prüfung erfolgreich.** Browser: Modell-Upload/Türzuordnung, Tischhub/Auszug, Laptop-CMS und Mobilnavigation geprüft. Kein vollständiger Last-/Sicherheits-/Geometrieaudit.
- Hauptvorschau [Produktwelt](http://localhost:5180/) und [Mitarbeiterbereich](http://localhost:5180/intern) aktualisiert, Migration 3. Backup vor Umbau `work/safety-backups/2026-10-09_1408`; Inhalts-Hashes von sechs Konfigurationen, zwei Kunden und vier Benutzern unverändert. Rack-Weg und Nutzer-Tab funktional unverändert.

## Dokumente

- [Umsetzungsplan](SCHAEFER%20Konfigurator-Plattform/docs/UMSETZUNGSPLAN-2026-10-09.md): Gesamtprojekt, SAP/Shop, Modellinfrastruktur und Trio-Workflow.
- [Implementierung und verbleibende Arbeit](SCHAEFER%20Konfigurator-Plattform/docs/IMPLEMENTIERUNG-2026-10-09.md).
- [Bedienung und Modellvertrag](SCHAEFER%20Konfigurator-Plattform/docs/CMS-MODELLPFLEGE.md).
- [Datenbeschaffung](SCHAEFER%20Konfigurator-Plattform/docs/DATENBESCHAFFUNG-2026-10-09.md).

## Nächster Schritt

CAD, Zeichnungen, Kataloge, Konfigurationsregeln und SAP-Testinformationen erwartet Dienstag 13.10.2026. Pilotfamilie wählen, Quellen revisionsbezogen aufnehmen, Geometrie fachlich freigeben und SAP-KMAT-/LO-VC-/AVC-Auftragsablauf prüfen.

Noch offen: Fertigungsgenauigkeit aller Modelle, Kollisions-/Kabelphysik, echte SAP-/Shop-Übernahme, konfigurationsgenaue Angebote/CAD-Datenblätter, serverseitige Bewertung im separaten Rack-Weg, Enterprise-Betrieb/SSO/Last/Sicherheit/Wiederherstellung. Das Schulungs-GLB ist ausdrücklich keine SCHÄFER-Fertigungsgeometrie. Lokale Tests sind keine Produktionsfreigabe.

## Prüfungen wiederholen

Im Plattformordner `npm test` und `npm run build`. Mutierende Smoke-Prüfungen nur gegen eigenes Testsystem: `BASE=http://localhost:5181 npm run smoke`, zuvor Server mit getrenntem `DATA_DIR` starten. Hauptvorschau verwendet `/Users/jakobheinbach/Documents/Codex/2026-10-09/k/work/schaefer-preview-data`; Testvorschau `/Users/jakobheinbach/Documents/Codex/2026-10-09/k/work/cms-test-data`. Keine Demo-Zugänge in Statusnotizen kopieren.
