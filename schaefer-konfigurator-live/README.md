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
7. [Rollen und typische Arbeitsabläufe](#rollen-und-typische-arbeitsabläufe)
8. [Einstellungen und Umgebungsvariablen](#einstellungen-und-umgebungsvariablen)
9. [Architektur und Datenhaltung](#architektur-und-datenhaltung)
10. [Qualitätssicherung und Veröffentlichung](#qualitätssicherung-und-veröffentlichung)
11. [Häufige Probleme](#häufige-probleme)
12. [Abgrenzung zur großen Plattform](#abgrenzung-zur-großen-plattform)

## Was die Umgebung kann

- **3D-Konfigurator** (aus der Plattform übernommen): startet direkt mit dem Spind. Jede nicht passende Auswahl wird **mit Begründung** erklärt – aus der Regel des Produkts oder automatisch aus dem Lieferprogramm.
- **Kundenkonten**: selbst registrieren oder per Einladung; Konfigurationen speichern, an SCHÄFER senden, Nachrichten.
- **Vertriebskonten**: jede Person beantragt ihr eigenes Konto (Freischaltung durch die Verwaltung), pflegt ihre Kunden, erstellt Konfigurationen und **sendet sie an Kunden** – beide arbeiten am selben Stand, mit Konfliktschutz.
- **Produkt-Assistent** in sechs Schritten mit Live-Prüfung: Jeder Befund nennt den Lösungsweg, „Zeilen für alle Kombinationen erzeugen“ statt leerer Artikeltabelle, Regeln nur mit Begründung.
- **GLB-Upload mit Optimierung**: Khronos-Prüfung, verlustfreie Kompression, zwei Varianten (Web und Ultra); Ultra lädt 4096-px-Texturen bei bis zu 3-facher Pixeldichte.
- **Sicherheit**: Entwickler-Zugangsschutz, Rollen, gedrosselte Anmeldung, CSRF-/XSS-Schutz, privater Dateispeicher – siehe [docs/SICHERHEIT.md](docs/SICHERHEIT.md).
- **Veröffentlichen per Knopf in GitHub** auf Vercel (`konfig.hnbdev.de`) – siehe [docs/VEROEFFENTLICHEN.md](docs/VEROEFFENTLICHEN.md).

## Schnellstart lokal

Voraussetzungen: **Node.js 24.x**, npm und ein Checkout dieses Repositorys. Für den lokalen Einstieg sind weder ein Supabase-Projekt noch Vercel-Zugangsdaten erforderlich: Ohne externe Verbindungsdaten verwendet die Anwendung PGlite und einen lokalen Uploadordner.

Alle folgenden npm-Befehle werden im Ordner `schaefer-konfigurator-live` ausgeführt. Aus der Repository-Wurzel zuerst:

```bash
cd schaefer-konfigurator-live
```

Abhängigkeiten anhand der eingecheckten Lockdatei installieren:

```bash
npm ci
```

```bash
npm run build
```

```bash
npm start
```

Dann http://localhost:5190 öffnen. Mit `npm run dev` statt `npm start` startet der Server bei Änderungen am Servercode automatisch neu.

Für einen ersten Funktionstest den Konfigurator öffnen, Optionen ändern und die 3D-Darstellung sowie die Preis-/Artikelanzeige prüfen. Anschließend ein lokales Verwaltungskonto anlegen und unter http://localhost:5190/intern anmelden (Befehl weiter unten).

Die lokale Datenbank (PGlite, gleiches Schema wie Supabase) entsteht in `data/pglite` und enthält beim ersten Start den Katalog.

### Lokale Daten und E-Mails

- **Datenbank:** `data/pglite`; Änderungen bleiben zwischen Serverstarts erhalten.
- **Dateien:** `data/uploads`, solange kein externer Blob-Speicher konfiguriert ist.
- **E-Mails:** Ohne `SMTP_HOST` werden sie lokal gesammelt und nicht versendet. Der Postausgang ist unter http://localhost:5190/api/dev/postausgang erreichbar; der Server weist beim Start darauf hin.
- **Browserentwürfe:** Zusätzlich gespeicherte lokale Auswahlen sind an den jeweiligen Browser gebunden. Sie ersetzen keine Datenbanksicherung.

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

Das Verwaltungskonto verwaltet unter anderem Teamfreischaltungen und Zugänge. Kundinnen und Kunden verwenden dagegen das Kundenportal. Der Entwickler-Zugangsschutz ist eine zusätzliche vorgeschaltete Zugangsebene und ersetzt keine Kontoanmeldung.

Zugangsschutz lokal ausprobieren: `.env.example` nach `.env.local` kopieren und `ZUGANG_PASSWORT` sowie `ZUGANG_SCHLUESSEL` setzen.

## Befehle

| Befehl | Wirkung |
|---|---|
| `npm start` | Lokalen Server auf Port 5190 mit vorhandener Datenbank starten; kein automatischer Online-Abgleich |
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
| `npm run ki -- prompt --name "Werkstattschrank FS" --datei prompt.md` | Aktuellen KI-Import-Prompt als Datei erzeugen |
| `npm run ki -- pruefen antwort.md` | KI-Antwort offline auf Struktur, Regeln, Artikel und 3D-Parameter prüfen |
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
| [docs/KI-IMPORT.md](docs/KI-IMPORT.md) | Produktdaten mit KI vorbereiten, prüfen und als Entwurf übernehmen |
| [.env.example](.env.example) | alle Einstellungen mit Erklärung |

## Wo finde ich was im Code?

Jede Datei beginnt mit einem Kopfkommentar samt **Inhaltsverzeichnis** (die Formatprüfung erzwingt das). Einstiegspunkte:

| Thema | Datei |
|---|---|
| Anfrage → Antwort (Zugangsschutz, CSRF, Fehlerformat) | `server/app.js` |
| Schema (Tabellen, Funktionen, Sichten, RLS) | `supabase/migrations/*.sql` (nummerierte, aufeinander aufbauende Migrationen) |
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

## Rollen und typische Arbeitsabläufe

Die sichtbaren Funktionen richten sich nach den vergebenen Rechten. Die ausführliche Schritt-für-Schritt-Anleitung steht in [docs/BEDIENUNG.md](docs/BEDIENUNG.md).

| Zielgruppe | Typische Aufgaben |
|---|---|
| Interessenten ohne Konto | Produkt konfigurieren und unverbindlich anfragen |
| Kunden mit Konto | Konfigurationen speichern, im Portal weiterbearbeiten, senden und Nachrichten austauschen |
| Vertrieb | Kunden betreuen, Konfigurationen erstellen, mit Kunden teilen und Vorgänge bearbeiten |
| Produktmanagement | Produkte, Merkmale, Regeln, Artikel, Preise und 3D-Darstellungen pflegen; Entwürfe prüfen und veröffentlichen |
| Verwaltung | Mitarbeiterkonten freischalten, Zugänge verwalten und gelöschte Einträge über den Papierkorb wiederherstellen |
| Technik/Entwicklung | Technische Pflege und Unterstützung im Rahmen der zugewiesenen Rechte |

### Eine Konfiguration erstellen und gemeinsam bearbeiten

1. Im Konfigurator ein freigegebenes Produkt wählen und ausstatten. Nicht verfügbare Kombinationen werden mit Begründung erklärt.
2. Menge und Bezeichnung prüfen. Ohne Konto kann eine unverbindliche Anfrage gestellt werden; mit Konto lässt sich der Stand speichern.
3. Gespeicherte Konfigurationen im Kundenportal oder im Mitarbeiterbereich wieder öffnen. Kunde und Vertrieb arbeiten am selben Vorgang.
4. Beim Speichern entsteht eine neue Revision. Hat jemand zwischenzeitlich gespeichert, den neuen Stand laden oder die eigenen Änderungen als Kopie sichern.
5. Abgeschlossene Vorgänge sind inhaltlich gesperrt. Die zulässigen Bearbeitungsschritte hängen von Rolle und Vorgangsstatus ab.

Mengen, Stücklisten und Angebotsausgaben beziehen sich auf dieselben Angebotsdaten. Beim Speichern ermittelt der Server Regeln und Preise erneut; Preisangaben aus dem Browser sind keine vertrauenswürdige Berechnungsgrundlage.

### Ein Produkt anlegen und freigeben

1. Im Mitarbeiterbereich **Produkte** öffnen und den Produkt-Assistenten starten.
2. Grunddaten, Merkmale und Auswahlmöglichkeiten pflegen.
3. Die 3D-Darstellung mit einem Baukasten oder einem hochgeladenen GLB einrichten; Bauteile, Materialien und Parameter zuordnen.
4. Abhängigkeiten und Ausschlüsse als Regeln mit verständlicher Begründung hinterlegen.
5. Artikelnummern, Preise und die Merkmale für die Artikelbestimmung zuordnen. Fehlende Zeilen im Lieferprogramm bedeuten, dass eine Kombination nicht lieferbar ist.
6. Die Prüfung im Assistenten ausführen, Befunde beheben und erst dann veröffentlichen.

Veröffentlichte Produktversionen bleiben unverändert. Korrekturen erfolgen an einem Entwurf und werden als neue Version freigegeben. Der Zeitpunkt einer Freigabe ist damit von der laufenden Bearbeitung getrennt.

### Produktdaten mit KI vorbereiten

Unter **Produkte → Mit KI importieren** einen aktuellen Prompt erzeugen, mit den Produktunterlagen in einem KI-Werkzeug bearbeiten und die Antwort wieder einfügen. Die Anwendung prüft die Antwort vor der Übernahme. Ein Import erzeugt einen Entwurf; er veröffentlicht das Produkt nicht.

Fehlende Preise oder Artikelnummern müssen als offene Fragen erkennbar bleiben. Die fachliche Freigabe anhand des Lieferprogramms bleibt notwendig. Format, Prüfbericht und Kommandozeilenbeispiele: [docs/KI-IMPORT.md](docs/KI-IMPORT.md).

### GLB-Modelle und Darstellungsqualität

Beim Upload werden GLB-Dateien geprüft und für Web und Ultra aufbereitet. Die Geometrie bleibt in allen Qualitätsstufen gleich; Unterschiede betreffen unter anderem Texturauflösung, Schatten, Glättung und Pixeldichte.

| Stufe | Verwendung |
|---|---|
| Standard | Geringerer Grafikaufwand; Web-Texturen bis 2048 px |
| Hoch | Höhere Pixeldichte und feinere Schatten bei derselben Web-Variante |
| Ultra | Ultra-Texturen bis 4096 px und höhere Standbildqualität |

Ein Verarbeitungsfehler bedeutet nicht automatisch, dass das Modell defekt ist. Der Fehlercode unterscheidet unter anderem ungültige Dateien, fehlende Serverwerkzeuge und Verbindungsprobleme. Die passenden nächsten Schritte stehen in [docs/BEDIENUNG.md](docs/BEDIENUNG.md).

## Einstellungen und Umgebungsvariablen

[.env.example](.env.example) enthält die vollständige Vorlage. Lokale Werte stehen in `.env.local`, auf Vercel in den Umgebungsvariablen des Projekts. Änderungen an der lokalen Konfiguration werden nach einem Serverneustart wirksam.

| Bereich | Variablen | Bedeutung |
|---|---|---|
| Lokaler Server | `PORT` | Standardport 5190 |
| Datenbank | `DATABASE_URL`, optional `DATABASE_CA_CERT` | Ohne Verbindungsadresse lokale PGlite-Datenbank; mit Adresse direkter Zugriff auf die angegebene PostgreSQL-Datenbank |
| Dateispeicher | `BLOB_READ_WRITE_TOKEN` | Privater Vercel-Blob-Speicher; ohne Token lokaler Uploadordner |
| Entwicklerzugang | `ZUGANG_PASSWORT`, `ZUGANG_SCHLUESSEL`, `ZUGANG_TAGE`, `ZUGANG_AKTIV` | Vorgeschalteter Schutz der Seiten; lokal bei gesetztem Passwort, auf Vercel standardmäßig aktiv |
| Konten | `ERSTER_ADMIN_EMAIL`, `MITARBEITER_DOMAINS`, `KUNDEN_REGISTRIERUNG` | Erstes Verwaltungskonto, zugelassene Mitarbeiterdomains und Kundenregistrierung |
| Zwei-Faktor | `TOTP_SCHLUESSEL`, `ZWEI_FAKTOR_PFLICHT` | Verschlüsselung der TOTP-Geheimnisse und verpflichtende Rollen |
| E-Mail | `SMTP_HOST`, `SMTP_PORT`, `SMTP_BENUTZER`, `SMTP_PASSWORT` | Versand über SMTP; Port 587 für STARTTLS oder 465 für TLS |
| E-Mail-Absender | `MAIL_ABSENDER`, optional `MAIL_ANTWORT_AN` | Freigegebener Absender und abweichende Antwortadresse |
| Öffentliche Links | `OEFFENTLICHE_URL` | Basisadresse für Links in E-Mails |

**Für eine lokale Testumgebung `DATABASE_URL` und `BLOB_READ_WRITE_TOKEN` leer lassen.** Eine gesetzte `DATABASE_URL` verbindet den lokalen Server direkt mit dieser Datenbank; Änderungen wirken dort unmittelbar. Die rote Hinweisleiste zeigt diesen Betriebsmodus an.

Der Online-Abgleich ist davon getrennt: `.env.quelle` enthält die `QUELLE_DATABASE_URL` des Nur-Lese-Zugangs und gegebenenfalls den Blob-Zugang für die Medienkopie. Nur das Abgleichwerkzeug liest diese Datei. `ADMIN_DATABASE_URL` wird für die Einrichtung des Lesezugangs benötigt. Zugänge sicher übertragen und weder Umgebungsdateien noch lokale Datenbankkopien einchecken.

Den `TOTP_SCHLUESSEL` dauerhaft aufbewahren: Ein späterer Wechsel macht bereits verschlüsselte TOTP-Geheimnisse unlesbar. Weitere Anforderungen und Einrichtungsschritte stehen in [docs/SICHERHEIT.md](docs/SICHERHEIT.md).

## Architektur und Datenhaltung

| Schicht | Aufgabe und Technik |
|---|---|
| Browser | Vanilla JavaScript als ES-Module und Three.js; spricht ausschließlich mit `/api/*` |
| Gemeinsame Fachlogik | Regel-Engine und Produktprüfung in `shared/`, verwendbar im Browser und auf dem Server |
| HTTP/API | Node.js 24 ohne Webframework; Routen prüfen Sitzung und Rechte und rufen Dienste auf |
| Dienste | `server/lib/data/` enthält Fachlogik und SQL; der Datenbanktreiber liegt in `server/lib/db.js` |
| Datenbank | PostgreSQL bei Supabase; lokal und in Tests PGlite mit dem Projektschema |
| Medien | Privat in Vercel Blob beziehungsweise lokal in `data/uploads` |
| Veröffentlichung | Statische Dateien plus Vercel-Funktion `api/index.js` und Middleware für den Entwicklerzugang |

### Produktdefinitionen, Regeln und Preise

Produktdefinitionen sind die Quelle für Merkmale, Regeln, Varianten und Stücklisten. Die Datenbank erzeugt daraus eine relationale Katalog-Projektion für Abfragen und Exporte. Diese Projektion wird nicht unabhängig von der Produktdefinition gepflegt.

Die Regel-Engine arbeitet mit ganzen Cent, die Datenbank mit `NUMERIC(12,2)`. Geldbeträge werden nicht als Gleitkommazahlen gespeichert oder berechnet.

### Vorgänge und SAP-Vorbereitung

Ein gespeicherter Vorgang enthält sowohl den wiederladbaren Auswahlzustand als auch Belegpositionen und Merkmalswerte. Das Speichern erfolgt atomar über `quoteService.save()` und `save_quote_atomic`, damit diese Sichten zusammenpassen. Preis-Snapshots an Positionen und die Sperre abgeschlossener Vorgänge sichern die Nachvollziehbarkeit.

SAP-Materialnummern, Kundennummern, Vertriebszuordnungen und Merkmalsnamen sind im Datenmodell vorgesehen. Exporte umfassen unter anderem SAP-CSV und IDoc; das ist keine Aussage über eine bereits aktive automatische SAP-Anbindung. Schema, Exportansichten und Integrationsdetails: [docs/DATABASE_AND_SAP_ARCHITECTURE.md](docs/DATABASE_AND_SAP_ARCHITECTURE.md).

### Sicherung und Wiederherstellung

- Der Online-Abgleich sichert den bisherigen lokalen Datenbankstand unter `data/pglite-sicherungen/`, bevor er eine neue Kopie übernimmt.
- Der Papierkorb bewahrt gelöschte fachliche Einträge zur Wiederherstellung auf. Er ersetzt keine vollständige Datenbanksicherung.
- Ein Code-Rollback auf Vercel stellt weder frühere Produktdaten noch einen früheren Datenbankstand wieder her.
- Online-Sicherungen und die Wiederherstellung sind in [docs/VEROEFFENTLICHEN.md](docs/VEROEFFENTLICHEN.md) beschrieben.

## Qualitätssicherung und Veröffentlichung

Vor der Übergabe einer Änderung im Live-Ordner ausführen:

```bash
npm test
npm run typecheck
npm run check
npm run build
```

Die Tests verwenden eine Datenbank im Arbeitsspeicher. Die Typprüfung prüft den Service-Layer mit JSDoc und TypeScript; die Formatprüfung kontrolliert unter anderem Syntax, Kodierung und Dateiköpfe. Der Build erzeugt die Konfigurator-Seite, Browser-Module und Versionsinformationen und prüft benötigte GLB-Decoder.

Änderungen über einen eigenen Branch und einen Pull Request nach `main` übernehmen. Für die Veröffentlichung ist in Vercel `schaefer-konfigurator-live` als **Root Directory** und Node.js **24.x** eingestellt. Bei aktiver Git-Verbindung veröffentlicht Vercel Änderungen auf `main` automatisch. Zusätzlich gibt es den GitHub-Workflow **Konfigurator Live** für Vorschau und Produktion.

Vor einer produktiven Freigabe die tatsächliche Vercel-Vorschau prüfen: Kontoanmeldung, Konfiguration speichern und wieder öffnen sowie Upload und Abruf eines unkomprimierten und eines Draco-komprimierten GLB. Ein lokaler Build bestätigt nicht allein das veröffentlichte Funktionspaket.

Einrichtung, benötigte Variablen, Workflow und Rollback: [docs/VEROEFFENTLICHEN.md](docs/VEROEFFENTLICHEN.md).

## Häufige Probleme

| Beobachtung | Prüfung und nächster Schritt |
|---|---|
| npm-Befehl findet das Projekt nicht | In den Ordner `schaefer-konfigurator-live` wechseln und Node.js 24.x verwenden |
| Upload-Baustein oder Versionsinfo fehlt | `npm ci` und anschließend `npm run build` ausführen |
| Lokaler Stand ist älter als online | Server beenden und bewusst `npm run daten:holen` ausführen; der bisherige Datenbankstand wird gesichert |
| Lokaler Server zeigt eine rote Warnleiste | `DATABASE_URL` ist gesetzt: Für lokale Tests entfernen und den Server neu starten |
| Lokal kommt keine echte E-Mail an | Ohne SMTP-Konfiguration den lokalen Postausgang unter `/api/dev/postausgang` öffnen |
| Online funktionieren Registrierung oder Passwort-Zurücksetzen nicht | SMTP-Konfiguration und Serverprotokoll prüfen |
| Seite verlangt einen Entwicklerzugang | Vorgeschalteten Zugangsschutz beachten; Mitarbeiter- oder Kundenpasswort allein entsperrt ihn nicht |
| Eigene Änderungen lassen sich nicht speichern | Vorgangsstatus und Revision prüfen; bei fremder Änderung neuen Stand laden oder als Kopie sichern |
| GLB-Verarbeitung schlägt fehl | Fehlercode und Referenz festhalten; Datei- und Decoderfehler anhand der Bedienungsanleitung unterscheiden |
| Produkt erscheint nicht für Kunden | Entwurfs-, Prüf- und Veröffentlichungsstand im Produkt-Assistenten prüfen |

## Abgrenzung zur großen Plattform

`SCHAEFER Konfigurator-Plattform` (SQLite, SAP-Listenimport, Zeitplanung) bleibt unverändert. Diese Umgebung übernimmt daraus Regel-Engine, 3D-Baukästen, Konfigurator und die Produktdefinitionen (außer AST31), ergänzt sie um PostgreSQL/Supabase mit SAP-bereitem Angebotsschema, Konten für Vertrieb und Kunden, Teilen und GLB-Optimierung und lässt Plattform-Funktionen bewusst weg (SAP-Listenimport, Veröffentlichungsplanung, Rack-Konfigurator). Die Engine wurde erweitert (genaue Begründungen); diese Änderung kann bei Bedarf in die Plattform übernommen werden.
