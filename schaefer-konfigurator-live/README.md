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

## Was die Umgebung kann

- **3D-Konfigurator** (aus der Plattform übernommen): startet direkt mit dem Spind. Jede nicht passende Auswahl wird **mit Begründung** erklärt – aus der Regel des Produkts oder automatisch aus dem Lieferprogramm.
- **Kundenkonten**: selbst registrieren oder per Einladung; Konfigurationen speichern, an SCHÄFER senden, Nachrichten.
- **Vertriebskonten**: jede Person beantragt ihr eigenes Konto (Freischaltung durch die Verwaltung), pflegt ihre Kunden, erstellt Konfigurationen und **sendet sie an Kunden** – beide arbeiten am selben Stand, mit Konfliktschutz.
- **Produkt-Assistent** in sechs Schritten mit Live-Prüfung: Jeder Befund nennt den Lösungsweg, „Zeilen für alle Kombinationen erzeugen“ statt leerer Artikeltabelle, Regeln nur mit Begründung.
- **GLB-Upload mit Optimierung**: Khronos-Prüfung, verlustfreie Kompression, zwei Varianten (Web und Ultra); Ultra lädt 4096-px-Texturen bei bis zu 3-facher Pixeldichte.
- **Sicherheit**: Entwickler-Zugangsschutz, Rollen, gedrosselte Anmeldung, CSRF-/XSS-Schutz, privater Dateispeicher – siehe [docs/SICHERHEIT.md](docs/SICHERHEIT.md).
- **Veröffentlichen per Knopf in GitHub** auf Vercel (`konfig.hnbdev.de`) – siehe [docs/VEROEFFENTLICHEN.md](docs/VEROEFFENTLICHEN.md).

## Schnellstart lokal

Voraussetzung: Node.js 24.

```bash
npm install
```

```bash
npm run build
```

```bash
npm start
```

Dann http://localhost:5190 öffnen. Die lokale Datenbank (PGlite, gleiches Schema wie Supabase) entsteht in `data/pglite` und enthält beim ersten Start den Katalog.

Erstes Verwaltungskonto lokal anlegen (das Startpasswort wird nur im Terminal angezeigt):

```bash
npm run admin -- --email name@firma.de --name "Vor Nachname"
```

Zugangsschutz lokal ausprobieren: `.env.example` nach `.env.local` kopieren und `ZUGANG_PASSWORT` sowie `ZUGANG_SCHLUESSEL` setzen.

## Befehle

| Befehl | Wirkung |
|---|---|
| `npm start` | lokaler Server auf Port 5190 |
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
