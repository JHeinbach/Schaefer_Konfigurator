# SCHÄFER Konfigurator – Übergabestatus

Stand 15.10.2026, 23:19 (Europe/Berlin), Codex.

Gemeinsamer aktueller Status: `/Users/jakobheinbach/Documents/Documents/Obsidian Vault/01 Projekte/SCHÄFER Konfigurator.md`. Vor Weiterarbeit lesen, tatsächlichen Checkout prüfen und nach Projektänderungen fortschreiben.

## Aktueller Stand

## Abschluss der UI-/3D-Verfeinerung – 15.10.2026, 23:23 (Europe/Berlin), Codex

- **Fertig umgesetzt und gesichert:** Alle zehn angefragten Bereiche in `schaefer-konfigurator-live/` überarbeitet. Codecommit `9a8326a` auf `codex/refined-configurator` im privaten Repository `JHeinbach/Schaefer_Konfigurator` gepusht; Entwurfs-PR https://github.com/JHeinbach/Schaefer_Konfigurator/pull/9. Checkout `/Users/jakobheinbach/Documents/Documents/Schaefer_Konfigurator_main`. Dokumentation wird anschließend auf demselben Branch gesichert.
- **Abschlussprüfung:** 61/61 Gesamttests; drei Kamera-Regressionstests nach der Abschlussbereinigung erneut bestanden. Typprüfung, Formatprüfung, Build und Diff-Prüfung erfolgreich. Desktop und Mobil 390×844 geprüft: Vorlagen/Dialog, Kategorie-/Untergruppenanimationen, schnelle Wechsel 4→3→4 Abteile, Farbwechsel samt Anpassungsdialog, Scrollkamera nach manueller Drehung, echte Verschluss-Nahbilder sowie Umkleide/Büro und Abschlussfoto. Cursorzoom praktisch bestätigt: anvisierter Verschluss bleibt beim Zoomen unter dem Mauszeiger. Keine Browserfehler beobachtet. Ruhiger heller Laminatboden ersetzt das zunächst erprobte verwitterte Dielenmaterial; Quellen und MD5 aller sechs eingebundenen PBR-Karten dokumentiert.
- **Vorschau:** http://localhost:5195/ mit isolierter PGlite-Testdatenbank im Speicher; kein Online-Abgleich. Belegbild `/private/tmp/schaefer-refined-final.jpg`; Vorschau im Browser bleibt offen.
- **Veröffentlichungsstatus:** committed und auf Feature-Branch gepusht, PR ist Entwurf; kein Merge und kein Produktivdeployment veranlasst. Vor Veröffentlichung visuellen Stand durch Jakob abnehmen; bestehende fachliche Maßabweichungen bleiben offen. Keine vollständige Geräte-/GPU-Matrix geprüft.


## Verfeinerung von Oberfläche und 3D-Ansicht – 15.10.2026, 23:19 (Europe/Berlin), Codex

- **Auftrag:** Zehn konkrete UI-/3D-Verbesserungen in ruhiger, moderner Gestaltung; Empfehlungen als hochwertiger Kartenstapel, flüssige Animationen, gleichmäßige blaue Konturen, realistischere Räume, Detailbilder, zuverlässige Scrollkamera, bodenverankertes Abschlussfoto, klarere Zusammenfassung und Zoom zur Mausposition.
- **Checkout:** `/Users/jakobheinbach/Documents/Documents/Schaefer_Konfigurator_main`, Repository `JHeinbach/Schaefer_Konfigurator`, Branch `codex/refined-configurator`, Basis `16d4c6b` (bestehender `porsche-stand`, vor Arbeit fetch/pull erfolgreich). Kein neuer Checkout; alter Hauptordner `Schäfer IT Systeme` mit fremden Änderungen erhalten.
- **Umgesetzt:** Ruhiger animierter Vorlagenstapel und neuer Desktop-/Mobildialog; 1-px-Auswahlrahmen statt ungleichmäßigem 1,5-px-Innenschatten; Kategorien klappen über Rasterhöhe auf/zu und behalten Inhalte, Untergruppen über abbrechbare gemessene Animationen. Reduzierte Bewegung berücksichtigt.
- **3D:** Cursorzoom aktiviert; Schlosskamera zielt auf die tatsächliche Verschlussposition auch bei wechselnder Abteilzahl; Options-/Infobilder verwenden passende Detailausschnitte. Scrollkamera funktioniert im freien 3D-Modus, verfolgt Lesefokus statt flüchtiger Intersection-Einträge und hält den jüngsten Kamerawunsch während Modellaufbau/Bedienung vor. Alte asynchrone Modellaufbauten werden bereits beim Planen entwertet. Studio mit echter Bodenebene; Räume mit Fenstern, Heizkörpern, Bänken/Werkbank/Akustiklamellen und angepasstem Licht; lokal ausgelieferte Poly-Haven-CC0-Böden samt Rauheits-/Normalenkarten und Quellen/Prüfsummen. High: 4096-px-Schatten und 20 Standbilddurchläufe.
- **Zusammenfassung:** Echte Abschlussaufnahme einschließlich Boden und Umgebung ersetzt schwebenden transparenten Freisteller/CSS-Schatten; ruhige Merkmalsübersicht mit klaren Trennlinien und lesbarer Bildbeschriftung.
- **Prüfungen:** `npm test` 61/61; Typprüfung, Formatprüfung, Build und Diff-Prüfung erfolgreich. Browser: Vorlagen übernehmen, Kategorie/Untergruppen auf/zu, Konfiguration ändern, Scrollkamera Sitzbank/Verschluss, Schloss-Nahbilder, Umkleide/Büro und Abschlussfoto. Mobil 390×844: Kartenstapel und Dialog ohne horizontalen Überlauf. Keine Browser-Fehler beobachtet. Sechs PBR-Dateien gegen Quellen-MD5 geprüft.
- **Zwischenstand:** Lokal geändert und getestet, noch uncommittet; kein Push/Merge/Produktivdeployment. Vorschau `http://localhost:5195/` mit isolierter PGlite-Testdatenbank im Speicher, kein Online-Datenabgleich.
- **Offen/nächste Schritte:** Finale Zoom-/Szenen-/Diffprüfung und Feature-Branch sichern. Bestehende fachliche Abweichung zwischen Nenn- und Buildermaßen unverändert; keine neue Herstellerfreigabe.


## Live: Designsystem „SCHÄFER Präzision · Glas“ und belebte 3D-Räume – 15.10.2026 (Europe/Berlin), Claude (Windows)

- Branch `feat/design-glas` (gepusht, noch kein PR/Merge). Nur Live-Oberfläche und Bühne geändert; Produktdaten, Datenbank, Preise unverändert.
- Designsystem als letzte Stilebene in `konfigurator/00-head.html`: Papier (Inhalt), Glas (Bedienebene über einer „Aura“), Graphit (Auswahl/Zustand), SCHÄFER-Blau nur für Handlung/Fokus. Lichtkante und Glanz folgen dem Zeiger.
- Empfehlungen als Kartenfächer (aufklappend, 3D-Kippen, Klick übernimmt Vorlage), Ausstattungskarten aus Glas mit weichem Auf-/Zuklappen (Raster 0fr → 1fr, gestaffelt), Maß-Chips mit gleitender Graphit-Linse, Klickpunkte als kräftige Glaslinse ohne weißen Ring (Beschriftung wächst als Kapsel heraus), Zusammenfassung mit Spiegelung, Glas-Badges, Datenkacheln mit Symbolen.
- Neue Räume „Werkhalle“ und „Sozialraum“ mit Requisiten (`public/assets/js/kulissen.js`), Szenenwahl als beschriftete Bildkarten. Requisiten werden nur bei geänderter Produktgröße neu gebaut.
- Prüfung im Windows-Checkout: 56/58 Tests (2 bekannte Seed-Tests nur wegen CRLF), Typprüfung ohne Befund, Formatprüfung ohne Befund außer CRLF-Meldungen; Browser: Desktop 1440 px und Handy 375 px geprüft.

## Live: Kleiderspind 3D in Genius-Detailtreue – 15.10.2026 (Europe/Berlin), Claude (Windows)

- Branch `feat/spind-3d-detail` (gepusht, noch kein PR/Merge). Nur Live geändert: `public/assets/js/builders/locker.js` (neu), `builders/garderobe.js` (neu: Jacke, Helm, Schuhe), `kit.js` (Holz physikalisch, `woodBlock`), Bühne `konfigurator/40-stage.js` (Klickpunkte je Tür, Räume Umkleide/Sichtbeton, Produkt an der Wand), Szene-Panel/Hinweise, Zusammenfassung.
- Produktdaten/Datenbank unverändert; Inhalte (Kleidung) sind reine Darstellung. Standbild-Cache `pv4`.
- Prüfung an LF-Kopie des Commits: Formatprüfung ohne Befunde, 58/58 Tests, Typprüfung, Build erfolgreich. Im Windows-Checkout melden Formatprüfung und 2 Seed-Tests nur Zeilenende-Abweichungen (`core.autocrlf=true`).
- Leistung (4 Abteile, Sitzbank): geschlossen ~100 Zeichenaufrufe / 95 k Dreiecke; alle Türen offen ~230 Aufrufe / ~300 k Dreiecke.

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
