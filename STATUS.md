# SCHÄFER Konfigurator – Übergabestatus

Stand 14.10.2026, 14:17 (Europe/Berlin), Claude Code. Neu: Einmal-Zugangscodes und Kontenverwaltung im Konfigurator Live; bisherige Entwicklungsstände darunter erhalten.

Gemeinsamer aktueller Status: `/Users/jakobheinbach/Documents/Documents/Obsidian Vault/01 Projekte/SCHÄFER Konfigurator.md`. Vor Weiterarbeit lesen, tatsächlichen Checkout prüfen und nach Projektänderungen fortschreiben.

## Aktueller Stand

## Einmal-Zugangscodes und Kontenverwaltung (Konfigurator Live) – 14.10.2026, 14:17 (Europe/Berlin), Claude Code

- **Auftrag (Prompt #81756):** Einmal-Codes, die nur 1 Stunde gelten, damit sich jemand die Vorschau einmal ansehen kann; Anlegen/Generieren in der Entwickleroberfläche; Konten dieser Personen verwalten können.
- **Umgesetzt in `SCHAEFER Konfigurator-Live/`:** Mitarbeiterbereich → Verwaltung → **Zugangscodes** (nur Rolle Verwaltung, neues Recht `zugang`). Code erstellen (für wen, Dauer 15 Min.–8 Std., Standard 1 Std., einlösbar 1–30 Tage, 1–20 Codes), Code + Link (`/zugang?code=…`) einmalig anzeigen/kopieren/E-Mail. Liste mit Status (offen, Zugang läuft bis, genutzt, widerrufen, verfallen), Einlösezeit/Adresse/Gerät, „Zugang beenden/Widerrufen“, „Neuer Code“, Löschen (nicht bei Codes mit Konten).
- **Konten aus Code-Zugängen:** Kundenregistrierung bzw. Antrag auf Mitarbeiterkonto während eines Code-Zugangs speichern die Code-Herkunft (`access_code_id`). Gesammelte Liste mit Öffnen, Sperren/Entsperren, Passwort-Link, endgültig Löschen; Badge „über Zugangscode“ in Kunden-/Teamansicht. Neu allgemein: Kunde löschen (Verwaltung) und Teammitglied löschen (nicht sich selbst).
- **Technik:** Migration 2 (`access_codes`, nur SHA-256 des Codes gespeichert), `server/lib/access-codes.js`, signiertes Gate-Cookie `v2` mit Code-Nummer (`shared/gate-token.js`), Einlösen atomar genau einmal, Widerruf wird bei jeder Schnittstelle geprüft; ungültige/widerrufene Cookies löscht die API (verhindert auf Vercel eine Neulade-Schleife, da die Middleware ohne DB nur Signatur/Ablauf prüft). `/zugang` mit Code-Modus und Hinweis bei Ablauf/Widerruf; Restzeit-Anzeige unten links (`public/assets/js/zugang-hinweis.js`) in Konfigurator, Portal und Mitarbeiterbereich. Doku: `docs/SICHERHEIT.md` §3/§15, `docs/BEDIENUNG.md` §4.
- **Prüfungen:** `npm test` **29/29 bestanden** (24 bestehende + 5 neue in `tests/zugangscodes.test.mjs`), `npm run check` ohne Befunde, `npm run build` ok. Browser lokal (eigener Testserver Port 5192 mit Zugangsschutz, temporäre Testdaten im Scratchpad, danach gelöscht): Code erstellt, über Link eingelöst → Konfigurator mit Restzeitanzeige, Widerruf → Zugangsseite mit Hinweis, Kundenregistrierung im Code-Zugang erscheint unter „Konten aus Zugangscodes“ und mit Badge im Kundendetail. Nicht geprüft: echter Vercel-Betrieb/Middleware, Mobilansicht der neuen Seite.
- **Status:** lokal geändert und getestet; **nicht** committet, gepusht oder veröffentlicht. Bei der nächsten Veröffentlichung läuft Migration 2 automatisch.
- **Nächste Schritte:** auf Wunsch Commit/Deployment auf konfig.hnbdev.de; danach einen Code live einlösen und Widerruf im Vercel-Betrieb prüfen.

## Gemini-Quellenpaket für Kollegen-Erklärung – 14.10.2026, 12:34 (Europe/Berlin), Codex

- **Ziel/Ergebnis:** Auf Jakobs Auftrag höchstens zehn Dateien für Gemini und einen ausführlichen PDF-Prompt zusammengestellt; das Erklär-PDF erstellt anschließend Gemini. Fertiges Paket: `/Users/jakobheinbach/Documents/Documents/Schäfer IT Systeme/Gemini-Projektuebersicht-2026-10-14/SCHAEFER_Gemini_Paket.zip`. Zehn Upload-TXT im Unterordner `UPLOAD_DIESE_10_DATEIEN`, `GEMINI_PROMPT.txt` als Nachricht kopieren (kein elfter Anhang), `SO_BENUTZEN.txt` und lokales Quellenmanifest.
- **Inhalt:** 85 Quellnachweise (77 vollständige nummerierte Originalblöcke plus 8 Originaldatei-Nachweise für vier A/B-Vergleiche), ca. 1,48 MB Uploadtext; 3D-Klickkette, Spinddefinition/Engine, Geometriebaukästen, aktive Kamera/Rendering, GLB und Gelenke/Optimierung, Server/Speichern/Rechte, neuer DB-/SAP-Entwicklungsstand und vorhandenes Infrastruktur-Handbuch. Prompt verlangt anschauliche Vektordiagramme, genaue Beispiele, Quellenbelege, ca. 26–36 Seiten, mindestens 25 kritische Fragen und Antworten sowie Prüfung des PDF-Layouts.
- **Quellstände getrennt:** A `/Users/jakobheinbach/Documents/Documents/Schäfer IT Systeme/SCHAEFER Konfigurator-Live`, Branch `konfig-live`, HEAD `2fb875498c4c6c8f2e6f74abbfcc9098cbeff74d`; B `/Users/jakobheinbach/Documents/Documents/Schaefer_Konfigurator_supabase/schaefer-konfigurator-live`, Branch `feat/live-supabase`, HEAD `f3663c3ad627a1861e8d393e5eeb8bda32a04566` plus umfangreiche bestehende lokale Änderungen. Beide ausschließlich gelesen, vorhandene fremde Änderungen erhalten. Repository privat `JHeinbach/Schaefer_Konfigurator`.
- **Konkrete Erkenntnisse für Gemini:** Spind baut Teile parametrisch neu (`W=n*cw+30`), generisches GLB hat keine automatische variable Breite; AST31-Assets fehlen in Live. A hat abweichende Nenn-/Buildermaße (Standard 900×1700×500 gegenüber Builder 930×1800×500 mm); B gleicht Anzeigewege auf Buildermaße ab, Herstellermaßhaltigkeit dadurch nicht bewiesen. Regelreaktion hängt von gepinntem Klick ab (4×400 kann 4×300 oder 3×400 ergeben). Textureinschränkung von geometrischer Genauigkeit getrennt. Cloud-/Domainbefunde ausdrücklich nur aus früherer Dokumentation, nicht erneut extern verifiziert.
- **Prüfungen:** Vorhandene A-Tests erneut ausgeführt, **24/24 bestanden**; erster Sandboxversuch ohne erlaubten lokalen Listener scheiterte an EPERM, anschließender erlaubter lokaler Testlauf erfolgreich. Spind-Engine/Parameterauflösung mit sechs echten Auswertungen geprüft, Ergebnisse im Paket. Alle 85 Originalprüfsummen und 77 eingebetteten Originalblöcke gegen Dateien geprüft; genau zehn Uploaddateien; Suche nach verbreiteten Zugangsdatenmustern ohne Treffer; ZIP-Inhalt/Integrität geprüft (13 Dateien, 455.534 Bytes). Keine erneute Browser-/GPU-/Last-/Cloud-/Hersteller-CAD-Prüfung; B-Tests nicht erneut ausgeführt.
- **Änderungs-/Veröffentlichungsstatus:** Nur neues lokales Dokumentations-/Uploadpaket, STATUS und diese Notiz/Journal; Anwendungscode unverändert. Paket/Status uncommittet; kein Commit, kein manueller Push, kein Deployment. Automatische Sicherung durch AgentHub ist getrennt davon möglich; hier kein neuer Sicherungserfolg behauptet.
- **Nächster Schritt:** ZIP entpacken, genau zehn TXT an Gemini anhängen, Inhalt von GEMINI_PROMPT.txt als Nachricht einfügen. Gemini-PDF anschließend fachlich/visuell prüfen. Vorhandene Entwicklungs-/Betriebsaufgaben bleiben bestehen.

**Live-Umgebung 13.10.2026, 18:00 (Europe/Berlin), Claude Code:** Neuer Ordner `SCHAEFER Konfigurator-Live/` (Prompt #60868) – schlankes Grundgerüst mit einem Produkt (Kleiderspind) für Kunden und Vertrieb, vorbereitet für Vercel unter `konfig.hnbdev.de`.

- Postgres (Neon über `DATABASE_URL`, lokal/Test PGlite), privater Vercel Blob, Vercel Function + Middleware (Entwickler-Zugangsschutz, fail closed). Konfigurator, Engine und Baukästen aus der Plattform übernommen; Engine um genaue Begründungen erweitert.
- Eigene Konten: Vertrieb beantragt selbst, Verwaltung schaltet frei; Kunden per Selbstregistrierung oder Einladungslink. Konfigurationen an Kunden senden, gemeinsam bearbeiten mit Revisions-Konfliktschutz.
- Produkt-Assistent (6 Schritte, Live-Prüfung mit Lösungshinweisen, „Zeilen für alle Kombinationen erzeugen“), GLB-Upload mit verlustfreier Optimierung (web/ultra), Ultra-Darstellung bis 3-fache Pixeldichte.
- GitHub Actions `.github/workflows/konfig-live.yml`: Prüfung bei jedem Push, Veröffentlichen per „Run workflow“ (vorschau/produktion).
- Doku: `SCHAEFER Konfigurator-Live/README.md`, `docs/SICHERHEIT.md`, `docs/INFRASTRUKTUR.md`, `docs/VEROEFFENTLICHEN.md`, `docs/BEDIENUNG.md`.
- Geprüft (lokal): `npm test` 24/24, `npm run check` ohne Befunde, `npm run build` ok, `npm audit --omit=dev` 0 Schwachstellen, Browserprüfung der Hauptabläufe. **Nicht** committet, gepusht oder veröffentlicht; Vercel-Projekt, Neon, Blob, Secrets und Domain sind noch einzurichten (Anleitung in `docs/VEROEFFENTLICHEN.md`).
- `.claude/launch.json` um den Eintrag `live` (Port 5190) ergänzt.


**Betriebsstand 10.10.2026, 08:05 (Europe/Berlin):** Auf Jakobs Wunsch lokale Vorschau aus dem aktuellen Hauptcheckout `/Users/jakobheinbach/Documents/Schäfer IT Systeme/SCHAEFER Konfigurator-Plattform` erneut gestartet (`PORT=5180 npm start`, vorhandenes `data/` verwendet). Mitarbeiterbereich `http://localhost:5180/intern`: HTTP 200; `/api/status`: ok. Branch `main`, HEAD `ee4bd7785e9d7a56848ac8b9c43f850f0dd3f671`; bestehende uncommittete AST31-Änderungen erhalten. Keine fachlichen Codeänderungen, kein neuer Commit/Push/Deployment. Server nur für lokale Ansicht gestartet; bisherige fachliche offene Punkte bleiben bestehen.

**Stand 10.10.2026, 00:36 (Europe/Berlin), Codex – AST31-Detailmodell in die lokale Konfiguratorvorschau integriert und geprüft.**

- Ziel erreicht: Bei Auswahl des elektrischen AST31-Gestells lädt der Konfigurator das fotobasierte Detailmodell. Direkter Einstieg `http://localhost:5180/konfigurator?p=ast31&vorlage=ast31-detail`; Vorschau läuft im bestehenden Server auf Port 5180.
- Tatsächlich bearbeiteter Hauptcheckout: `/Users/jakobheinbach/Documents/Schäfer IT Systeme`, privates Repository JHeinbach/Schaefer_Konfigurator, Branch `main`, HEAD `ee4bd7785e9d7a56848ac8b9c43f850f0dd3f671`. Diese Integration lokal/uncommittet; kein neuer Commit, Push oder Deployment. Der frühere Codex-Checkout unter `Documents/Codex/2026-10-09/k/work/Schaefer_Konfigurator` wurde nur gelesen. Vorhandener Ordner `data/backup_schema1/` erhalten.
- Drei Webmodelle: 750/1500/2000 × 800 mm, GLB ca. 7,1/7,9/8,4 MB plus vier gemeinsame PNG-PBR-Texturen. 1500-mm-Grundmodell aus dem separaten AST31-Artefaktprojekt; 750/2000-mm-Geometrien parametrisch neu erzeugt, Querschnitte/Schrauben und Lochteilung unverzerrt. Weitere Breiten sind abgeleitete Visualisierungen mit geschätzten Detailmaßen, keine zusätzliche Hersteller-CAD.
- `workbench-detail.js` lädt und klont gecachte Modelle; `index.js` wählt sie für das elektrische Gestell. `workbench.js` ergänzt weiterhin gewählte Aufbauten/Unterbau/Zubehör und koppelt sie an `hoehe`. Füße und innere Profile ortsfest; Tischplatte, Außenprofile, Bedienpanel und Zubehör fahren mit. Höhe ändert keinen Artikel und lädt das Modell nicht neu.
- Multiplex 30 mm: 730–1155 mm; Melamin 25 mm: 725–1150 mm. Nur die Platte wird für Melamin in Dicke/Oberfläche angepasst, Unterkante und Befestigung bleiben auf gleicher Höhe. Startvorlage `ast31-detail`, materialabhängige Höhenregeln, Produktangaben/Quellen und Seed-Generator aktualisiert. Bedienfeldanzeige als Fotodetail statisch 82.
- Vollständige Khronos-Prüfung der drei **Webdateien**: jeweils 0 Fehler / 0 Warnungen, vier ausgelagerte Texturen vorhanden. Unbenutzte, teilweise ungültige Blender-Tangenten und überflüssige UV-/Pufferdaten entfernt; Tangenten der Holz-Normalkarte erhalten. Die frühere separate Exportprüfung war auf 100 Meldungen begrenzt und übersah spätere Tangentenmeldungen; ihre damalige 0-Fehler-Angabe war unvollständig. Native Quellexporte im separaten Artefaktpaket wurden in diesem Integrationsschritt nicht geändert; für eine neue externe Auslieferung ebenfalls vollständig prüfen/bereinigen.
- **35/35 automatisierte Tests bestanden**, Build und `git diff --check` erfolgreich. Neue Tests prüfen echte Außenmaße, Hub-Endpunkte, Trennung von festen/bewegten Gruppen, Höhenregeln, Texturdateien und Artikelidentität. Browser: 730/1155 mm, Plattenwechsel mit automatischer Begrenzung auf 1150 mm, Melamin 725 mm, Breitenwechsel 750/2000, niedriger Aufbau am 2000-mm-Tisch und gemeinsamer Hub geprüft. Neue Testansicht ohne Browserfehler; kein umfassender Kollisions-/GPU-/Lasttest.
- Vorheriger Datenbank-/Quellstand gesichert in `/Users/jakobheinbach/Documents/Codex/2026-10-09/referenced-chatgpt-conversation-this-is-an/work/integration/backup`. Lokaler Katalogabgleich fügte ausschließlich AST31-Versionen hinzu (nun 4, ältere erhalten). Inhalts-Hashes bestätigen unveränderte sechs Konfigurationen, zwei Kunden und vier Benutzer. Keine vorhandenen Kundendaten zurückgesetzt.
- Dokumentation im Checkout: `SCHAEFER Konfigurator-Plattform/docs/AST31-DETAILMODELL.md` und Modellordner-README. Übertragbares Web-/Integrationspaket und Screenshot im Artefaktprojekt `outputs/AST31_Konfigurator_Paket.zip`, `outputs/AST31_im_Konfigurator.png`.
- Offen: fachlicher Abgleich mit Hersteller-CAD/Zeichnungen bei Eingang; Detailmaß-/Kollisionsfreigabe, eventuell weitere originalgetreue Zubehörmodelle. Die Integration bleibt lokal, bis Jakob Veröffentlichung beauftragt.

## Verlauf: CMS-Ausbau vom 09.10.2026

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
