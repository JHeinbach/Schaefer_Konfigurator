# SCHÄFER Konfigurator Live

Veröffentlichungsfähige Umgebung des SCHÄFER-Konfigurators für Kunden und Vertrieb. Der Katalog umfasst die aus der Plattform übernommenen Produkte (Spind, FS-Serie, FS-Material, MS Betrieb/Büro, Umwelt, Registratur; Container und Lochblech als Entwurf; AST31 bewusst nicht). Für Kunden sichtbar ist zunächst der Kleiderspind, weitere Produkte schaltet das Produktmanagement frei.

Datenbank: **PostgreSQL bei Supabase** mit SAP-bereitem Angebotsschema (Belegkopf, Belegpositionen, Merkmalsbewertung). **Regeln für Agenten und Entwickler: [AGENTS.md](AGENTS.md).** Datenbank und SAP: [docs/DATABASE_AND_SAP_ARCHITECTURE.md](docs/DATABASE_AND_SAP_ARCHITECTURE.md).

## Inhalt

1. [Was die Umgebung kann](#was-die-umgebung-kann)
2. [Schnellstart lokal](#schnellstart-lokal)
3. [Befehle](#befehle)
4. [Adressen](#adressen)
5. [Dokumentation](#dokumentation)
6. [Wo finde ich was im Code?](#wo-finde-ich-was-im-code)
7. [Abgrenzung zur großen Plattform](#abgrenzung-zur-großen-plattform)
8. [Architektur und Datenfluss](#architektur-und-datenfluss)
9. [Typische Arbeitsabläufe](#typische-arbeitsabläufe)
10. [Entwicklung und Prüfung](#entwicklung-und-prüfung)
11. [Konfiguration im Überblick](#konfiguration-im-überblick)
12. [Häufige Probleme](#häufige-probleme)

## Was die Umgebung kann

- **3D-Konfigurator** (aus der Plattform übernommen): startet direkt mit dem Spind. Jede nicht passende Auswahl wird **mit Begründung** erklärt – aus der Regel des Produkts oder automatisch aus dem Lieferprogramm.
- **Kundenkonten**: selbst registrieren oder per Einladung; Konfigurationen speichern, an SCHÄFER senden, Nachrichten.
- **Vertriebskonten**: jede Person beantragt ihr eigenes Konto (Freischaltung durch die Verwaltung), pflegt ihre Kunden, erstellt Konfigurationen und **sendet sie an Kunden** – beide arbeiten am selben Stand, mit Konfliktschutz.
- **Produkt-Assistent** in sechs Schritten mit Live-Prüfung: Jeder Befund nennt den Lösungsweg, „Zeilen für alle Kombinationen erzeugen“ statt leerer Artikeltabelle, Regeln nur mit Begründung.
- **Eigenes GLB + KI-Regeldatei** für beliebige Hersteller: Modell hochladen/auswählen, Prompt mit echter Bauteilstruktur kopieren, reine JSON-Antwort importieren. Maße, Farben, Sichtbarkeit, Kopien und Bewegungen; Prüfsummen und eindeutige Bauteilreferenzen. Vollständige KI-Pakete bleiben verfügbar. [Anleitung](docs/KI-IMPORT.md).
- **GLB-Upload mit Optimierung**: Khronos-Prüfung, verlustfreie Kompression, zwei Varianten (Web und Ultra); Ultra lädt 4096-px-Texturen bei bis zu 3-facher Pixeldichte.
- **Sicherheit**: Entwickler-Zugangsschutz, Rollen, gedrosselte Anmeldung, CSRF-/XSS-Schutz, privater Dateispeicher – siehe [docs/SICHERHEIT.md](docs/SICHERHEIT.md).
- **Veröffentlichen per Knopf in GitHub** auf Vercel (`konfig.hnbdev.de`) – siehe [docs/VEROEFFENTLICHEN.md](docs/VEROEFFENTLICHEN.md).

## Schnellstart lokal

Voraussetzungen: Node.js **24.x** mit npm und ein ausgechecktes Repository. Alle folgenden Befehle laufen im Verzeichnis `schaefer-konfigurator-live`, nicht im Repository-Hauptverzeichnis:

```bash
cd Schaefer_Konfigurator/schaefer-konfigurator-live
npm ci
```

`npm ci` installiert die im `package-lock.json` festgelegten Versionen. Für den lokalen Betrieb mit PGlite ist kein eigener PostgreSQL-Server erforderlich.

```bash
npm run build
```

```bash
npm start
```

Dann http://localhost:5190 öffnen. Die lokale Datenbank (PGlite, gleiches Schema wie Supabase) entsteht in `data/pglite` und enthält beim ersten Start den Katalog.

### Online-Daten lokal: nur in eine Richtung

| | Online (konfig.hnbdev.de) | Lokal (localhost:5190) |
|---|---|---|
| Datenbank | Supabase – die einzige echte Datenbank | Kopie in `data/pglite` |
| Dateien | Vercel Blob (privat) | Kopie in `data/uploads` |
| Lokale Änderungen | kommen nie hier an | werden beim nächsten Abgleich überschrieben |

- `npm start` arbeitet mit der vorhandenen lokalen Datenbank weiter – sie wird beim Start **nicht** mehr ersetzt (kein Reset). Den aktuellen Online-Stand holt nur ein ausdrückliches `npm run daten:holen` (`tools/daten-holen.mjs`); die bisherige lokale Datenbank bleibt dabei als datierte Sicherung unter `data/pglite-sicherungen/` liegen und wird nie automatisch gelöscht. Früheres Verhalten (Abgleich bei jedem Start): `KOPIE_BEIM_START=1`.
- Gelesen wird mit der Rolle `lokal_kopie`, die in Supabase **nur lesen** darf (jede Transaktion schreibgeschützt). Ihr Zugang steht in `.env.quelle`; diese Datei liest nur der Abgleich, nie der Server. Einmalig einrichten bzw. Passwort erneuern: `npm run lese-zugang` (braucht `ADMIN_DATABASE_URL`).
- Der lokale Server bekommt **keine** `DATABASE_URL` und kein Blob-Token. Ist trotzdem eine `DATABASE_URL` gesetzt, zeigt jede Seite einen roten Warnhinweis; sonst steht oben „Lokale Kopie der Online-Daten (Stand …)“.
- Tests laufen immer in einer Datenbank im Arbeitsspeicher, auch wenn `.env.local` eine Adresse enthält.

Erstes Verwaltungskonto lokal anlegen (das Startpasswort wird nur im Terminal angezeigt):

```bash
npm run admin -- --email name@firma.de --name "Vor Nachname"
```

Zugangsschutz lokal ausprobieren: `.env.example` nach `.env.local` kopieren und `ZUGANG_PASSWORT` sowie `ZUGANG_SCHLUESSEL` setzen.

## Befehle

| Befehl | Wirkung |
|---|---|
| `npm start` | Online-Stand lokal kopieren, dann lokaler Server auf Port 5190 |
| `npm run daten:holen` | Online-Stand (Datenbank + Medien) in die lokale Kopie holen – der bisherige lokale Stand bleibt als Sicherung unter `data/pglite-sicherungen/`; `-- --dateien-neu` lädt alle Dateien neu |
| `npm run lese-zugang` | Nur-Lese-Rolle `lokal_kopie` in Supabase anlegen/erneuern und in `.env.quelle` speichern |
| `npm run dev` | wie `start`, startet bei Codeänderungen neu |
| `npm run build` | Formatprüfung + Konfigurator-Seite + Browser-Module + Versionsinfo |
| `npm test` | alle Tests (Schnittstellen, Sicherheit, Engine, GLB, Datenbank, Upgrade, Schema-Dateien) |
| `npm run typecheck` | TypeScript-Prüfung des Service-Layers (JSDoc, strict) |
| `npm run check` | nur Formatprüfung (Zeichensalat, Leerzeichen, JSON, Syntax, Inhaltsverzeichnisse) |
| `npm run admin -- --email … --name …` | Verwaltungskonto anlegen oder zurücksetzen |
| `npm run migrate` | Schema, Startprodukte und Katalog-Projektion (mit `DATABASE_URL` gegen Supabase) |
| `npm run db:seed-sql` | `supabase/seed.sql` (Katalog + fiktive Testdaten) neu erzeugen |
| `npm run catalog:import` | Produkte aus der Plattform übernehmen (ohne AST31) |
| `npm run glb -- modell.glb [ordner]` | GLB vorab optimieren und Bericht erzeugen |

## Adressen

| Adresse | Für |
|---|---|
| `/` | Konfigurator (bei genau einem Produkt direkt geöffnet) |
| `/portal` | Kundenportal |
| `/intern` | Mitarbeiterbereich (Vertrieb, Produktmanagement, Verwaltung) |
| `/zugang` | Zugangsseite der Entwicklungsphase |
| `/rack` | Rack-Konfigurator (Bereich IT-Racks) – versteckt, mit Mitarbeiter- oder Kundenkonto ([rack/README.md](rack/README.md)) |
| `/rack/intern` | Mitarbeiterbereich IT-Racks: nur Rack-Produkte und Rack-Konfigurationen, gleiche Konten |

## Dokumentation

| Dokument | Inhalt |
|---|---|
| [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) | Architektur-Regeln für KI-Agenten und Entwickler |
| [docs/DATABASE_AND_SAP_ARCHITECTURE.md](docs/DATABASE_AND_SAP_ARCHITECTURE.md) | Schema, JSONB, Regel-Engine, Preise, SAP, Supabase-Einrichtung, Umzug |
| [docs/INFRASTRUKTUR.md](docs/INFRASTRUKTUR.md) | Systeme, Datenflüsse, Software, Ordner, Umgebungen, Kosten |
| [docs/SICHERHEIT.md](docs/SICHERHEIT.md) | alle Sicherheitsmaßnahmen, Rechte, Restrisiken, Checkliste, Vorfall |
| [docs/VEROEFFENTLICHEN.md](docs/VEROEFFENTLICHEN.md) | Vercel einrichten, über GitHub veröffentlichen, zurückrollen, sichern |
| [docs/BEDIENUNG.md](docs/BEDIENUNG.md) | Anleitung für Kunden, Vertrieb, Produktmanagement, Verwaltung |
| [.env.example](.env.example) | alle Einstellungen mit Erklärung |

## Wo finde ich was im Code?

Jede Datei beginnt mit einem Kopfkommentar samt **Inhaltsverzeichnis** (die Formatprüfung erzwingt das). Einstiegspunkte:

| Thema | Datei |
|---|---|
| Anfrage → Antwort (Zugangsschutz, CSRF, Fehlerformat) | `server/app.js` |
| Schema (Tabellen, Funktionen, Sichten, RLS) | `supabase/migrations/0001_initial_schema.sql`, `0002_security_hardening.sql` |
| Datenbank-Treiber, Migrationen | `server/lib/db.js` |
| Service-Layer (einziger Ort für SQL) | `server/lib/data/*.js`, Typen `server/lib/data/*.d.ts` |
| Anmeldung, Rollen, Sitzungen, Drossel | `server/lib/auth.js`, `server/lib/permissions.js`, `server/api/auth.js` |
| Kunden, Vorgänge/Angebote, Teilen | `server/api/staff.js`, `server/lib/data/customerService.js`, `server/lib/data/quoteService.js` |
| Produkte, Prüfung, Veröffentlichung | `server/lib/data/catalogService.js`, `shared/product-check.js` |
| Regeln, Preise, Begründungen | `shared/engine.js` |
| GLB-Optimierung | `server/lib/glb-optimize.js` |
| Konfigurator-Oberfläche | `konfigurator/*.js` (Konto/Speichern: `75-account.js`) |
| Mitarbeiterbereich | `public/assets/js/intern/*.js` (Produkt-Assistent: `assistent.js`) |
| Vercel | `vercel.json`, `middleware.js`, `api/index.js` |
| GitHub-Veröffentlichung | `../.github/workflows/konfig-live.yml` |

## Abgrenzung zur großen Plattform

`SCHAEFER Konfigurator-Plattform` (SQLite, SAP-Listenimport, Zeitplanung) bleibt unverändert. Diese Umgebung übernimmt daraus Regel-Engine, 3D-Baukästen, Konfigurator und die Produktdefinitionen (außer AST31), ergänzt sie um PostgreSQL/Supabase mit SAP-bereitem Angebotsschema, Konten für Vertrieb und Kunden, Teilen und GLB-Optimierung und lässt Plattform-Funktionen bewusst weg (SAP-Listenimport, Veröffentlichungsplanung, Rack-Konfigurator). Die Engine wurde erweitert (genaue Begründungen); diese Änderung kann bei Bedarf in die Plattform übernommen werden.


## Architektur und Datenfluss

Die Oberfläche besteht aus JavaScript-Modulen ohne UI-Framework. Three.js stellt die Produkte in 3D dar. Kundenportal und Mitarbeiterbereich verwenden dieselben serverseitigen Dienste wie der Konfigurator.

1. Die Oberfläche übermittelt Auswahlwerte, Menge und Texte an `/api/*`.
2. Die API prüft Sitzung und Berechtigungen und ruft den passenden Dienst in `server/lib/data/` auf.
3. Die gemeinsame Regel-Engine bewertet die Konfiguration. Beim Speichern berechnet der Server die Preise erneut.
4. PostgreSQL speichert Vorgang, Positionen und Merkmalswerte gemeinsam. Preisstände bleiben als Momentaufnahme erhalten.
5. Medien liegen online im privaten Vercel-Blob-Speicher, lokal in `data/uploads`.

SQL und Datenbankzugriffe gehören ausschließlich in den Service-Layer und den Datenbanktreiber. Der Browser verbindet sich nicht direkt mit Supabase. Die Produktdefinition ist die Quelle für die relationalen Katalogtabellen; diese Projektion wird durch die Datenbank aufgebaut und nicht von Hand gepflegt.

Die Regel-Engine unter `shared/` läuft im Browser für unmittelbare Rückmeldungen und auf dem Server für die verbindliche Berechnung. Geldbeträge verarbeitet sie in ganzen Cent; die Datenbank verwendet `NUMERIC`. Details und verbindliche Regeln stehen in [AGENTS.md](AGENTS.md).

## Typische Arbeitsabläufe

### Ein Produkt konfigurieren und weitergeben

Kunden öffnen den Konfigurator, wählen ein Produkt und passen Merkmale und Menge an. Nicht lieferbare Kombinationen werden mit einer Begründung erklärt. Angemeldete Kunden können ihren Stand speichern und an SCHÄFER senden. Im Mitarbeiterbereich betreut der Vertrieb Kunden und Vorgänge und kann Konfigurationen an Kunden weitergeben.

Gespeicherte Vorgänge besitzen einen Versionsstand. Wenn mehrere Personen daran arbeiten, verhindert die Versionsprüfung, dass ein älterer Stand neuere Änderungen überschreibt. Bei einem Konflikt den aktuellen Vorgang neu laden und die gewünschten Änderungen darauf anwenden.

### Ein Produkt pflegen und veröffentlichen

Das Produktmanagement arbeitet unter `/intern` im Produkt-Assistenten:

1. **Grunddaten:** Name, Kurzbeschreibung, Beschreibung, Kennwerte und Bilder pflegen.
2. **Grundprodukt:** Baukasten oder CAD (GLB): Bauteile prüfen, Maße mit Merkmalen verknüpfen (das Modell wächst mit), Lochraster.
3. **Einbauten:** Fachböden, Schubladen, Kleiderstangen oder eigene CAD-Teile in die erkannten Fächer setzen.
4. **Auswahl & Regeln:** Merkmale, Werte und Voreinstellungen; Abhängigkeiten mit verständlicher Begründung.
5. **Varianten:** alle Konfigurationen als Bilder mit Prüfung (Boden, Einbauten, Überschneidungen).
6. **Artikel & Preise:** lieferbare Kombinationen, Artikelnummern und Preise zuordnen.
7. **Prüfen & Veröffentlichen:** Befunde bearbeiten, testen und die Produktversion freigeben.

Details zum CAD-Ablauf: [`docs/BEDIENUNG.md`](docs/BEDIENUNG.md) Abschnitt 15.

Änderungen werden erst mit **„Als Entwurf speichern“** gesichert. Beim Verlassen des Editors fragt **„Entwurf speichern?“** mit **Ja/Nein** nach; Schrittwechsel und Stichprobe speichern nichts. **„Entwurf löschen“** entfernt bei veröffentlichten Produkten nur den Entwurf. Noch nie veröffentlichte Produkte können samt Entwurf entfernt werden, sofern keine gespeicherten Vorgänge oder Endproduktnummern darauf verweisen; die Sicherung landet im Papierkorb.

Ein gespeicherter Entwurf ist noch keine freigegebene Produktversion. Vor der Veröffentlichung den gewünschten Stand ausdrücklich speichern. Bereits freigegebene Versionen bleiben unveränderlich; Anpassungen erfolgen über einen neuen Entwurf. Die Veröffentlichung eines Produkts und die Veröffentlichung des Anwendungscodes auf Vercel sind getrennte Vorgänge.

### Ein eigenes 3D-Modell verwenden

GLB-Dateien lassen sich im Produkt-Assistenten hochladen, prüfen und optimieren. Die Anwendung erstellt eine Web- und eine Ultra-Variante. Bauteile und Materialien können mit Produktmerkmalen verbunden werden. Vor der Produktfreigabe Maße, Darstellung und das Verhalten bei unterschiedlichen Auswahlen kontrollieren.

Für eine Vorabprüfung per Kommandozeile:

```bash
npm run glb -- modell.glb
```

## Entwicklung und Prüfung

Vor Änderungen [AGENTS.md](AGENTS.md) lesen. Die Ordner `archiv/SCHAEFER Konfigurator-Plattform` und `archiv/SCHAEFER Rack-Konfigurator` sind eigenständige Projekte.

Für die tägliche Entwicklung:

```bash
npm run dev
```

Der Entwicklungsserver startet bei Codeänderungen neu. Wer währenddessen lokale Testdaten behalten möchte, kann den automatischen Online-Abgleich für diesen Start abschalten:

```bash
KOPIE_BEIM_START=0 npm run dev
```

Die Schreibweise gilt für Shells wie Bash und Zsh. Beim nächsten Start mit aktiviertem Abgleich können lokale Änderungen wieder überschrieben werden. Eine lokale Datenkopie ersetzt keine Online-Sicherung.

Vor einer Übergabe sind die folgenden Prüfungen vorgesehen:

```bash
npm test
npm run typecheck
npm run check
npm run build
```

Die Tests verwenden PGlite im Arbeitsspeicher. `typecheck` prüft den typisierten Service-Layer. `check` kontrolliert unter anderem Syntax, Dateiformat und Kopfkommentare. Der Build führt zusätzlich Laufzeitprüfungen durch, setzt die Konfigurator-Seite zusammen, stellt gemeinsame Browser-Module bereit und erzeugt die Versionsinformation.

Änderungen am Konfigurator erfolgen in `konfigurator/*.js`. Die erzeugte Datei `public/konfigurator.html` sowie andere Build-Artefakte werden beim Bauen neu erstellt. Datenbankschema-Änderungen erhalten eine neue nummerierte Migration unter `supabase/migrations/`; bestehende Migrationen bleiben erhalten.

Für die Freigabe des Anwendungscodes einen Branch und einen Pull Request gegen `main` verwenden. Vercel kann Änderungen auf `main` automatisch veröffentlichen. Einrichtung, Vorschau, Rückrollen und Sicherungen beschreibt [VEROEFFENTLICHEN.md](docs/VEROEFFENTLICHEN.md).

## Konfiguration im Überblick

Die vollständige Vorlage ist [.env.example](.env.example). Lokale Einstellungen gehören in `.env.local`; Zugangsdaten gehören nicht ins Repository.

| Einstellung | Zweck und lokales Verhalten |
|---|---|
| `DATABASE_URL` | Direkte PostgreSQL-Verbindung. Leer lassen, wenn mit der lokalen PGlite-Kopie gearbeitet werden soll. |
| `DATABASE_CA_CERT` | Optionales Datenbank-CA-Zertifikat; für Supabase ist ein Stammzertifikat enthalten. |
| `BLOB_READ_WRITE_TOKEN` | Privater Vercel-Blob-Speicher. Ohne Token werden Dateien lokal abgelegt. |
| `ZUGANG_PASSWORT`, `ZUGANG_SCHLUESSEL` | Zugangsschutz vor der eigentlichen Kontoanmeldung. Lokal zum gezielten Testen aktivieren. |
| `ZUGANG_TAGE` | Wie lange ein Browser nach Eingabe des Entwicklerpassworts drin bleibt (1–7 Tage, Standard 3). |
| `ERSTER_ADMIN_EMAIL` | E-Mail für die erste Registrierung als Verwaltung, solange noch keine Verwaltung existiert. |
| `MITARBEITER_DOMAINS` | Erlaubte E-Mail-Domains für Mitarbeiteranträge; eine Freischaltung bleibt erforderlich. |
| `KUNDEN_REGISTRIERUNG` | Selbstregistrierung von Kunden aktivieren oder deaktivieren. |
| `OEFFENTLICHE_URL` | Basisadresse für Einladungslinks. |
| `PORT` | Lokaler HTTP-Port, standardmäßig `5190`. |
| `KOPIE_BEIM_START` | Mit `0` den automatischen Online-Abgleich beim lokalen Serverstart aussetzen. |

`.env.quelle` enthält den separaten Nur-Lese-Zugang für den Online-Abgleich. Diese Datei wird vom Kopierwerkzeug gelesen und gehört ebenfalls nicht ins Repository. Die Einrichtung über `npm run lese-zugang` benötigt `ADMIN_DATABASE_URL`; dieser Verwaltungszugang ist kein Zugang für den normalen lokalen Serverbetrieb.

## Häufige Probleme

| Problem | Prüfung und nächster Schritt |
|---|---|
| Node-Version oder Abhängigkeiten passen nicht | `node --version` prüfen, Node 24 verwenden und `npm ci` im Live-Verzeichnis ausführen. |
| Port 5190 ist bereits belegt | Den bestehenden Server beenden oder beispielsweise mit `PORT=5191 npm start` einen anderen Port verwenden. |
| Online-Abgleich schlägt fehl | Netzwerk und Einrichtung von `.env.quelle` prüfen. Der Server verwendet bei fehlgeschlagenem Abgleich die vorhandene lokale Kopie. |
| Lokale Änderungen sind nach einem Neustart verschwunden | Prüfen, ob der automatische Abgleich aktiv war. Für fortlaufende lokale Versuche `KOPIE_BEIM_START=0` verwenden. |
| Eine rote Datenbank-Warnung erscheint | `DATABASE_URL` ist gesetzt: Der Server arbeitet direkt in dieser Datenbank. Für die lokale Kopie die Variable entfernen. |
| Zugangsschutz und Anmeldung werden nacheinander angezeigt | Der Zugangsschutz schützt die Entwicklungsumgebung; das persönliche Kunden- oder Mitarbeiterkonto regelt anschließend die Benutzerrechte. |
| Ein Produktentwurf ist für Kunden nicht sichtbar | Im Produkt-Assistenten Prüfungen und Freigabestand kontrollieren. Speichern allein veröffentlicht das Produkt nicht. |
| Änderungen an der Konfigurator-Seite fehlen | Quelldateien unter `konfigurator/` prüfen und `npm run build` erneut ausführen. |
| Build oder Tests scheitern | Die erste konkrete Fehlermeldung prüfen. Tests benötigen unter anderem lokale Server; eingeschränkte Umgebungen können diese blockieren. Fehlgeschlagene Prüfungen bei der Übergabe nennen. |

Weitere Anleitungen: [Bedienung](docs/BEDIENUNG.md), [Datenbank und SAP](docs/DATABASE_AND_SAP_ARCHITECTURE.md), [KI-Import](docs/KI-IMPORT.md) und [Veröffentlichung](docs/VEROEFFENTLICHEN.md).
