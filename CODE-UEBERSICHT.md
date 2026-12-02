# Code-Übersicht: wo was liegt und wie es funktioniert

Stand 02.12.2026. Diese Seite ist eine **Führung durch den Code** für Menschen, die verstehen wollen, was hier passiert, ohne jede Datei zu lesen. Sie ergänzt die anderen Dokumente:

- [`ORDNER.md`](ORDNER.md): welche Ordner live sind und was nur lokal liegt
- [`schaefer-konfigurator-live/AGENTS.md`](schaefer-konfigurator-live/AGENTS.md): verbindliche Regeln für Änderungen
- [`schaefer-konfigurator-live/README.md`](schaefer-konfigurator-live/README.md): Start, Befehle, Einstellungen
- [`schaefer-konfigurator-live/docs/`](schaefer-konfigurator-live/docs/): Datenbank und SAP, Sicherheit, Veröffentlichen, Bedienung

**So ist der Code kommentiert:** Jede Quelldatei beginnt mit einem Kopfkommentar. Er sagt, wofür die Datei da ist, und hat ein **Inhaltsverzeichnis („Inhalt“)** mit den Abschnitten der Datei. Die Formatprüfung (`npm run check`) erzwingt das, seit 02.12.2026 auch für die Bausteine des Rack-Konfigurators in `rack/src/`. Wer eine Datei öffnet, liest also zuerst den Kopf und springt dann zum passenden Abschnitt.

## Inhalt

1. [In drei Sätzen](#1-in-drei-sätzen)
2. [Das große Bild](#2-das-große-bild)
3. [Die Seiten und woher sie kommen](#3-die-seiten-und-woher-sie-kommen)
4. [Der Weg einer Anfrage durch den Server](#4-der-weg-einer-anfrage-durch-den-server)
5. [Die Schichten des Servers](#5-die-schichten-des-servers)
6. [Die Datenbank](#6-die-datenbank)
7. [Das Herz: Produktdefinition und Regel-Engine](#7-das-herz-produktdefinition-und-regel-engine)
8. [Die wichtigsten Abläufe Schritt für Schritt](#8-die-wichtigsten-abläufe-schritt-für-schritt)
9. [3D-Darstellung](#9-3d-darstellung)
10. [Sicherheit in Kürze](#10-sicherheit-in-kürze)
11. [Bauen, prüfen, veröffentlichen](#11-bauen-prüfen-veröffentlichen)
12. [Lokal arbeiten](#12-lokal-arbeiten)
13. [Wo fange ich an zu lesen?](#13-wo-fange-ich-an-zu-lesen)
14. [Begriffe](#14-begriffe)
15. [Verzeichnis aller Dateien](#15-verzeichnis-aller-dateien)

---

## 1. In drei Sätzen

Das Repository enthält **eine Web-Anwendung** (`schaefer-konfigurator-live/`), mit der Kunden SCHÄFER-Produkte (Kleiderspinde, Schränke, IT-Racks) in 3D zusammenstellen und als Anfrage schicken. Der Vertrieb und das Produktmanagement arbeiten im **Mitarbeiterbereich** derselben Anwendung: Kunden betreuen, Vorgänge bearbeiten, Produkte pflegen und veröffentlichen. Alles läuft auf **Vercel** (Server und Seiten) mit einer **PostgreSQL-Datenbank bei Supabase**; der Code ist reines JavaScript ohne Framework, die 3D-Darstellung macht **Three.js**.

Alles andere im Repository ist Beiwerk: `archiv/` (alte Projekte, nicht mehr live), `tools/geraete-sync/` (Git-Abgleich zwischen MacBook und Windows-Laptop), `.github/workflows/` (automatische Prüfung).

## 2. Das große Bild

```mermaid
flowchart LR
  B[Browser<br/>Kunde oder Mitarbeiter] -->|jede Anfrage| MW[middleware.js<br/>Entwickler-Zugangsschutz]
  MW -->|Seiten, Bilder, JS| CDN[Vercel CDN<br/>Ordner public/]
  MW -->|/api/*, /media/*, /rack| FN[api/index.js<br/>eine Vercel-Funktion]
  FN --> APP[server/app.js<br/>Prüfungen, Router]
  APP --> R[server/api/*.js<br/>Routen]
  R --> S[server/lib/data/*.js<br/>Dienste, einziges SQL]
  S --> DB[(PostgreSQL<br/>Supabase)]
  R --> L[server/lib/*.js<br/>Mail, PDF, Export, KI, SAP]
  L --> EXT[SMTP, Gemini, SAP,<br/>Vercel Blob]
  SH[shared/*.js<br/>Regel-Engine u. a.] -.läuft in beiden.- B
  SH -.läuft in beiden.- S
```

Zum Lesen des Bildes:

- **Seiten** (HTML, CSS, JavaScript, Bilder, 3D-Modelle) liegen fertig in `public/` und kommen direkt vom Vercel-CDN. Der Server rechnet dafür nichts.
- **Daten** holt die Seite immer über `/api/...`. Diese Anfragen landen alle in **einer** Funktion (`api/index.js`), die an `server/app.js` weitergibt.
- **`shared/`** ist Code, der **im Browser und auf dem Server gleich** läuft. Wichtigstes Beispiel: die Regel-Engine. Der Browser rechnet sofort für die Anzeige, der Server rechnet beim Speichern noch einmal verbindlich nach („dem Browser wird nichts geglaubt“).
- **SQL** gibt es nur in `server/lib/data/` (und im Treiber `server/lib/db.js`). Ein Test (`tests/schema-files.test.mjs`) prüft das.

## 3. Die Seiten und woher sie kommen

| Adresse | Was der Nutzer sieht | Quellcode | Wie die Seite entsteht |
|---|---|---|---|
| `/`, `/kleiderspind`, `/betriebseinrichtung` | Kleiderspind BA26 konfigurieren und anfragen (die eigentliche Startseite) | `betriebseinrichtung/` | `npm run build` kopiert `seite/` nach `public/kleiderspind.html` und `public/betriebseinrichtung/` |
| `/konfigurator` | Allgemeiner Konfigurator für alle anderen Betriebseinrichtungs-Produkte | `konfigurator/00-head.html` + `konfigurator/NN-*.js` | Build klebt die Bausteine in Zahlenreihenfolge zu **einer** Datei `public/konfigurator.html` zusammen |
| `/rack` | Rack-Konfigurator IT-Systems | `rack/src/00-head.html` + `rack/src/NN-*.js` | Der **Server** klebt die Bausteine beim Aufruf zusammen (`server/lib/rack.js`), auf Vercel einmal je Instanz |
| `/raum` | Raumplaner: Grundriss zeichnen, Spinde aufstellen | `public/raum.html` + `public/assets/js/raum/` | statisch |
| `/portal` | Kundenportal: eigene Konfigurationen, Nachrichten | `public/portal.html` | statisch |
| `/intern` | Mitarbeiterbereich Betriebseinrichtungen | `public/intern/index.html` + `public/assets/js/intern/` | statisch |
| `/rack/intern` | Mitarbeiterbereich IT-Racks (dieselbe Seite, anderer Bereich) | wie `/intern` | `server/lib/rack.js` liefert sie aus |
| `/zugang` | Passwortseite der Entwicklungsphase | `public/zugang.html` + `public/zugang.js` | statisch |

Warum „Bausteine mit Nummern“? Konfigurator und Rack-Konfigurator sind je **ein großes Skript**. Damit man es lesen kann, ist es in Dateien zerlegt, deren Nummer die Reihenfolge festlegt: `05` Bibliotheken, `10–14` Katalog und Produkte, `20` Rechnen, `30–46` 3D, `50–60` Export und Projekte, `70–78` Oberfläche, `79` Start. Alle Bausteine teilen sich einen gemeinsamen Gültigkeitsbereich: Eine Funktion aus `10-product.js` ist in `74-ui-options.js` einfach da, ohne `import`.

Die Weiterleitungen und Sicherheits-Kopfzeilen für Vercel stehen in `vercel.json`, lokal bildet `server/local.js` dasselbe nach.

## 4. Der Weg einer Anfrage durch den Server

Beispiel: Ein Kunde klickt im Kleiderspind auf „Anfrage senden“. Der Browser schickt `POST /api/anfrage` mit seiner Auswahl.

1. **`middleware.js`** (läuft bei Vercel vor allem anderen): Hat der Browser das Zugangs-Cookie der Entwicklungsphase? Wenn nicht, gibt es die Zugangsseite bzw. Fehler 401.
2. **`vercel.json`** leitet `/api/...` auf die Funktion **`api/index.js`** um. Sie stellt nur die ursprüngliche Adresse wieder her und ruft `handleApi()` auf.
3. **`server/app.js` → `handleApi()`** macht der Reihe nach:
   - Einstellungen vollständig? (`server/lib/config.js`), sonst 503 mit Erklärung
   - **Vorfilter** gegen Anfragefluten je Netzadresse, noch ohne Datenbank (`server/lib/vorfilter.js`)
   - Zugangs-Cookie erneut prüfen (zweite Verteidigungslinie)
   - Datenbank öffnen, beim ersten Mal Startprodukte einspielen (`ensureSeed`)
   - **CSRF-Schutz**: ändernde Anfragen nur mit Kopfzeile `X-SKP: 1` und von derselben Adresse
   - **Anmeldung lesen** (`currentUser` in `server/lib/auth.js`): Gast, Kunde oder Mitarbeiter
   - passende **Route** im Router suchen und ausführen
   - jeden Fehler einheitlich beantworten: `{ fehler, hinweis, code }`
4. **Route** `server/api/public.js` → `POST /api/anfrage`: prüft Name, E-Mail und Einwilligung, drosselt (höchstens 6 Anfragen je Adresse in 15 Minuten), ruft dann den Dienst.
5. **Dienst** `server/lib/data/quoteService.js` → `save()`: lädt die veröffentlichte Produktdefinition, **rechnet mit der Regel-Engine neu** (`ruleEngineService.evaluateConfiguration`), vergibt die Endproduktnummer und speichert Kopf, Positionen und Merkmale **in einer Transaktion** über die Datenbankfunktion `save_quote_atomic`.
6. **E-Mails** (`server/lib/anfrage-mails.js`): Eingangsbestätigung an den Kunden und Nachricht an den Vertrieb, jeweils mit PDF-Angebotsunterlage (`server/lib/pdf-angebot.js`).
7. Antwort an den Browser: die Vorgangsnummer (z. B. `K26-00042`).

Lokal (`npm start`) ersetzt `server/local.js` die Schritte 1 und 2 und ruft dieselbe `handleApi()` auf. Dadurch verhält sich die Anwendung lokal wie online.

## 5. Die Schichten des Servers

| Schicht | Ordner | Darf | Darf nicht |
|---|---|---|---|
| Routen | `server/api/*.js`, `betriebseinrichtung/server/api.js` | Anmeldung und Rechte prüfen, Eingaben lesen und begrenzen, Dienste aufrufen | SQL schreiben |
| Dienste (Service-Layer) | `server/lib/data/*.js` | Fachlogik **und alles SQL** | Oberfläche kennen |
| Treiber | `server/lib/db.js` | Verbindung (Supabase oder lokal PGlite), Migrationen, Datenbankfehler `SKxxx` in verständliche Meldungen übersetzen | – |
| Bibliothek | `server/lib/*.js` | Hilfen ohne SQL: Mail, PDF, Exporte, Dateiablage, KI, SAP, 3D-Optimierung | SQL schreiben |
| Gemeinsam | `shared/*.js` | reine Rechnungen, im Browser und auf dem Server | Datenbank, Netz, Dateien |

**Routen-Dateien und was sie abdecken:**

| Datei | Adressen | Für wen |
|---|---|---|
| `server/api/auth.js` | `/api/zugang…`, `/api/auth/…` | alle: Zugang, Anmelden, Registrieren, Passwort, Zwei-Faktor |
| `server/api/public.js` | `/api/katalog`, `/api/produkt/:id`, `/api/nummer`, `/api/anfrage`, `/api/meine/konfigurationen…`, Export | Gäste und Kunden |
| `server/api/entwuerfe.js` | `/api/meine/entwuerfe…` | angemeldete Nutzer: automatisch gesicherte Arbeitsstände |
| `server/api/staff.js` | `/api/intern/…` (Kunden, Konfigurationen, Produkte, Team, Medien, SAP) | Mitarbeiter, je nach Rolle |
| `server/api/helfer.js` | `/api/intern/aufgaben`, `/api/intern/suche`, Papierkorb | Mitarbeiter |
| `server/api/pim.js` | `/api/intern/pim/…`, `/api/konfigurator/schraenke…` | ANTEROS-Daten (IT-Racks) |
| `server/api/raum.js` | `/api/raum/…` | Raumplaner |
| `betriebseinrichtung/server/api.js` | `/api/spind/ki` | Vertrieb: Spind per KI |

**Rollen** (`server/lib/permissions.js`): Verwaltung (alles), Produktmanagement (Produkte, Freigabe, Medien), Vertrieb (eigene Kunden und Vorgänge), Technik/Innendienst (alle Kunden und Vorgänge). Dazu der **Bereich**: Betriebseinrichtungen, IT Systems oder beide. Die Rolle sagt, *was* jemand darf, der Bereich, *wo*.

## 6. Die Datenbank

PostgreSQL bei Supabase, lokal und in Tests **PGlite** (dieselbe Datenbank als JavaScript-Bibliothek, ohne Server). Das Schema entsteht ausschließlich aus den Dateien in `supabase/migrations/`, die beim Start bzw. mit `npm run migrate` der Reihe nach eingespielt werden. Alte Migrationen werden nie geändert, neue kommen dazu.

Die Tabellen in Gruppen:

| Gruppe | Tabellen | Wozu |
|---|---|---|
| Katalog (gepflegt) | `products`, `product_versions`, `product_categories` | Produkt mit seiner Definition (JSON); jede Veröffentlichung = neue, **unveränderliche** Version |
| Katalog (abgeleitet) | `components`, `product_characteristics`, `product_characteristic_values`, `compatibility_rules`, `bom_positions`, `variant_table_rows` | Dieselben Daten als Tabellen, damit SAP und Auswertungen sie abfragen können. Baut nur die Funktion `catalog_sync_projection()`, nie von Hand |
| Vorgänge | `quotes`, `quote_items`, `quote_characteristic_values`, `quote_events`, `product_numbers`, `counters` | Konfiguration bzw. Angebot: Kopf, Positionen mit eingefrorenem Preis, Merkmalswerte für SAP, Verlauf, Endproduktnummern, Nummernkreis K26-… |
| Personen | `customers`, `profiles`, `pending_signups` | Kunden (mit SAP-Kundennummer), Mitarbeiter, offene Registrierungen |
| Sicherheit | `sessions`, `auth_tokens`, `auth_throttle`, `access_codes`, `staff_mfa`, `staff_mfa_challenges`, `staff_recovery_codes` | Sitzungen, Einmal-Codes und -Links, Drossel, Zwei-Faktor |
| Betrieb | `settings`, `audit_log`, `deleted_records`, `assets`, `schema_migrations` | Einstellungen, Protokoll, **Papierkorb** (jede Löschung wird vorher kopiert), Medienverzeichnis, Migrationsstand |
| Arbeitsstände | `configuration_drafts`, `room_projects` | automatisch gesicherte Konfigurationen, Raumplaner-Projekte |
| PIM (ANTEROS) | `pim_products`, `pim_product_relations`, `pim_product_series`, `pim_accessory_groups`, `pim_configuration_rules`, `pim_product_assets`, `pim_import_runs`, `sap_option_values` | eingespielte Artikeldaten für IT-Racks |

Die Datenbank schützt sich selbst: Trigger verhindern das Ändern veröffentlichter Versionen und eingefrorener Positionen, `TRUNCATE` ist gesperrt, gesperrte Vorgänge (gesendet, angenommen, abgelehnt, archiviert) sind inhaltlich unveränderlich, RLS ist für jede Tabelle an. Für SAP gibt es fertige Sichten: `v_sap_quote_export`, `v_sap_quote_characteristics`.

**Geld** ist nie eine Kommazahl: In der Datenbank `NUMERIC(12,2)`, in der Engine ganze Cent.

Die Typen der Tabellen stehen für die Typprüfung in `server/lib/data/database.types.d.ts`, fachliche Typen (z. B. die Form einer Produktdefinition) in `domain.types.d.ts`.

## 7. Das Herz: Produktdefinition und Regel-Engine

Jedes Produkt ist **ein JSON-Objekt**, die *Produktdefinition*. Startdaten liegen in `data/seed/products/*.json`, gepflegt wird später im Produkt-Assistenten. Verkürztes Beispiel aus `11-kleiderspind-ba26.json`:

```json
{
  "id": "kleiderspind-ba26",
  "characteristics": [
    { "id": "abteilbreite", "name": "Abteilbreite", "type": "choice",
      "values": [ { "id": "300", "name": "300 mm" }, { "id": "400", "name": "400 mm" } ] }
  ],
  "rules": [
    { "when": [ { "c": "abteilbreite", "in": ["400"] } ],
      "then": { "c": "anzahl-abteile", "only": ["2", "3"] }, "message": "…" }
  ],
  "positions": [
    { "id": "grundartikel", "role": "main", "rows": [ { "v": {}, "sap": "B84000022235", "price": null } ] }
  ],
  "model": { "…": "welcher 3D-Baukasten oder welches GLB" }
}
```

- **Merkmale** (`characteristics`): was man wählen kann, mit den möglichen Werten
- **Regeln** (`rules`): „wenn …, dann nur …“, jede mit Begründung
- **Positionen** (`positions`): Stückliste mit Artikeltabellen; jede Zeile gilt für eine Wertekombination und trägt SAP-Materialnummer und Preis
- **Modell** (`model`): wie das Produkt in 3D aussieht

Die **Regel-Engine** `shared/engine.js` bekommt Definition und Auswahl (`{ abteilbreite: "400", … }`) und liefert mit `evaluate()`:

- welche Werte noch gehen und **warum** die anderen nicht (`tableReason`, `describeRule`)
- automatische Anpassungen, falls eine Auswahl nicht mehr passt
- Stückliste mit Preisen in Cent, Typenschlüssel und Endproduktnummer (`computeNumbers`, `typeKeyParts`)
- `feasibility()`: was müsste sich ändern, damit ein gesperrter Wert geht?
- `validateDefinition()`: ist die Definition selbst in Ordnung? (der Produkt-Assistent zeigt die Befunde)

**IT-Racks** rechnen anders, weil das Regelwerk sehr umfangreich ist (Höheneinheiten, Kühlung, Strom). Ihre Definition hat `engine: "rack"`. Dann nimmt der Server `server/lib/rack-engine.js`: Diese Datei lädt **dieselben** Bausteine `rack/src/10–13, 20` wie der Rack-Konfigurator im Browser in eine abgeschottete Umgebung (`node:vm`). So sind Preise und Stückliste im Browser und auf dem Server garantiert gleich. Der Umschalter sitzt in `server/lib/data/ruleEngineService.js`.

## 8. Die wichtigsten Abläufe Schritt für Schritt

### Kunde konfiguriert einen Kleiderspind

1. `betriebseinrichtung/seite/index.html` lädt; `seite/js/vorab.js` legt vor dem ersten Bild fest: Ansicht (Schritte oder Liste), Kunden- oder Vertriebsansicht, ob 3D (WebGL) möglich ist.
2. `seite/js/app.js` holt die Produktdefinition (`GET /api/produkt/kleiderspind-ba26`) und baut die Schritte.
3. Jede Auswahl läuft durch die Regel-Engine; gesperrte Optionen bekommen ein „i“ mit Begründung.
4. `seite/js/bausatz.js` setzt den Spind aus echten CAD-Teilen (`public/assets/modelle/ba26-bausatz.glb`) zusammen; `product-stage.js` zeigt ihn an.
5. Anfrage: `POST /api/anfrage` (siehe [Abschnitt 4](#4-der-weg-einer-anfrage-durch-den-server)).
6. Im Fuß lässt sich die **Vertriebsansicht** einschalten: zusätzlich Sonderausführung (`innen-ui.js`, Datenform `gemeinsam/spind-innen.js`) und Spind per KI (`ki.js` → `/api/spind/ki` → `betriebseinrichtung/server/ki.js` → Gemini).

### Vertrieb bearbeitet einen Vorgang

1. Mitarbeiter meldet sich unter `/intern` an (`public/assets/js/intern/app.js`; Passwort, dann Zwei-Faktor-Code, `server/lib/two-factor.js`).
2. Übersicht „Was ist zu tun“ (`intern/uebersicht.js`, Zahlen aus `taskService`).
3. Liste der Konfigurationen (`intern/konfigurationen.js`, `GET /api/intern/konfigurationen`); was ein Mitarbeiter sieht, regelt `quoteService.staffScope()` nach Rolle und Bereich.
4. Vorgang öffnen, im Konfigurator ändern, speichern: wieder `quoteService.save()` mit neuer Version. Eine **Versionsprüfung** verhindert, dass zwei Personen sich gegenseitig überschreiben.
5. Teilen mit dem Kunden (`…/teilen`), Status ändern, Nachricht schreiben (`quote_events`).
6. Export als JSON, Excel, SAP-CSV, SAP-IDoc (`server/lib/exporters.js`) oder direkt an SAP per REST (`server/lib/sap-rest.js`, standardmäßig aus). Für IT-Racks zusätzlich das Produktblatt für die Fertigung (`server/lib/produktblatt.js`).

### Produktmanagement pflegt und veröffentlicht ein Produkt

1. `intern/produkte.js` → „Neues Produkt“ oder vorhandenes öffnen.
2. **Produkt-Assistent** (`intern/assistent.js`) in sechs Schritten: Grunddaten, 3D-Darstellung, Auswahlmöglichkeiten, Regeln, Artikel und Preise, Prüfen und Veröffentlichen. Live-Prüfung aus `shared/product-check.js`.
3. „Als Entwurf speichern“ → `catalogService.saveDraft()` (mit Konfliktschutz über eine Revisionsnummer).
4. „Veröffentlichen“ → `catalogService.publishProduct()`: neue unveränderliche Version, Katalog-Projektion wird in derselben Transaktion neu gebaut. Bestehende Angebote behalten ihre alte Version.
5. Reihenfolge, Namen und Sichtbarkeit lassen sich auch direkt im Konfigurator ändern (**Bearbeiten-Modus**, `public/assets/js/bearbeiten/`, gespeichert als `definition.anordnung` über `shared/anordnung.js`).
6. Alternativ: Produktdaten von einer KI erzeugen lassen (`intern/ki-import.js`, `shared/ai-import.js`, Anleitung `docs/KI-IMPORT.md`).

### IT-Rack

1. `/rack` → `server/lib/rack.js` setzt `rack/src/*` zu einer Seite zusammen.
2. `rack/src/75-konto.js` lädt die Rack-Produkte aus der Datenbank, `13-produkte.js` macht daraus die Auswahl.
3. Der Zustand `s` (Modell, Maße, Türen, Geräte …) wird bei jeder Änderung durch `normalize()` (`10-catalog.js`) und die Regeln (`12-rules.js`) geschickt; `20-engine.js` erzeugt Prüfbericht, Stückliste und Zeichnung; `32-rack.js` baut das 3D-Modell.
4. Zubehör aus ANTEROS lädt `14-pim.js` über `/api/konfigurator/schraenke/:code/zubehoer`.
5. Speichern und „An SCHÄFER senden“ gehen wie oben über `quoteService.save()`; der Server rechnet mit `rack-engine.js` nach.

### Raumplaner

`public/raum.html` → `raum/app.js`. Der Raum ist ein JSON-Objekt (`shared/raumplan.js`: Außenkontur, Zwischenwände, Türen/Fenster, Einbauten, Spinde). Gezeichnet wird in 2D als SVG (`raum/plan2d.js`, `werkzeuge2d.js`), gezeigt in 3D (`raum/szene3d.js`, `bau3d.js`). Änderungen am Raum laufen nur über reine Funktionen in `shared/raum-bearbeiten.js`. Ein hochgeladener Grundriss kann per Gemini gelesen werden (`server/lib/raum-ki.js` → `shared/grundriss-ki.js` macht daraus einen maßhaltigen Raum). Projekte speichert `roomService`.

### Konten und Anmeldung

- **Kunden** registrieren sich selbst (Bestätigung per 6-stelligem E-Mail-Code, `signupService`) oder werden vom Vertrieb eingeladen.
- **Mitarbeiter** beantragen ein Konto; die Verwaltung schaltet frei (`intern/team.js`). Zwei-Faktor mit Authenticator-App (TOTP, `server/lib/totp.js`); für welche Rollen sie Pflicht ist, legt `ZWEI_FAKTOR_PFLICHT` fest.
- Sitzungen liegen in der Datenbank (`sessions`), das Cookie ist `HttpOnly`. Fehlversuche drosselt `securityService.takeAttempt()`.

### ANTEROS / PIM (IT-Racks)

Artikeldaten aus dem PIM-System INCONY ANTEROS kommen als Datei (XLSX, CSV, BMEcat-XML). Gelesen wird ohne SQL in `server/lib/import/` (`anteros-lesen.js`, `pim-lesen.js`, `zubehoer-gruppen.js`), gespeichert über `pimService`. Im Mitarbeiterbereich: `intern/pim-import.js`. Von der Kommandozeile: `npm run anteros -- …` (`tools/anteros.mjs`). Ausführlich: `docs/ANTEROS-IMPORT.md`.

## 9. 3D-Darstellung

Grundlage ist Three.js (`public/vendor/three/`, nicht selbst geschrieben).

| Baustein | Aufgabe |
|---|---|
| `public/assets/js/product-stage.js` | **gemeinsamer Produktviewer** für alle Konfiguratoren und den Editor: Kamera, Licht, Schatten, Auswahl per Klick, Türen öffnen |
| `public/assets/js/stage.js`, `room-scenes.js`, `camera-framing.js` | Studio-Licht und Schatten, Umgebungen (Studio, Werkstatt, Büro, Umkleide), Bildausschnitt |
| `public/assets/js/kit.js` | Materialien, prozedurale Texturen, Geometrie-Helfer für die Baukästen |
| `public/assets/js/builders/` | **Baukästen**: Code, der aus Maßen ein Produkt baut (`locker.js` Spind, `cabinet.js` Schrank, `drawers.js` Schubladen …) oder ein hochgeladenes GLB-Modell anpasst (`model-*.js`, `glb-options.js`) |
| `shared/builders-meta.js` | welche Einstellgrößen jeder Baukasten kennt (Browser und Server, auch für den KI-Prompt) |
| `shared/model-*.js` | Regeln für hochgeladene GLB-Modelle: Bauteile eindeutig benennen, Baugruppen, Bewegungen, Sichtbarkeit |
| `server/lib/glb-inspect.js`, `glb-optimize.js` | hochgeladene 3D-Dateien prüfen und verkleinern (Web- und Ultra-Fassung) |
| `rack/src/30-gfx.js` … `46-photo.js` | eigene 3D-Teile des Rack-Konfigurators: Materialien, Geräte, Schrank, Zusammenfassen für Tempo, Vorschaubilder, fotorealistische Standbilder |
| `betriebseinrichtung/seite/js/bausatz.js` | Kleiderspind aus echten CAD-Teilen (erzeugt mit `tools/ba26-bausatz.mjs`) |

## 10. Sicherheit in Kürze

Ausführlich in `docs/SICHERHEIT.md` und `docs/SICHERHEIT-BETRIEBSEINRICHTUNG.md`.

- **Entwickler-Zugangsschutz** vor allem (Passwort oder Einmal-Code): `middleware.js` + `server/app.js` + `shared/gate-token.js`
- **Vorfilter und Drossel** gegen Anfragefluten und Passwort-Raten: `server/lib/vorfilter.js`, `securityService.takeAttempt()`
- **CSRF**: ändernde Aufrufe nur mit eigener Kopfzeile und gleicher Herkunft (`server/app.js`)
- **Strenge Content-Security-Policy** und weitere Kopfzeilen: `vercel.json`, `server/lib/http.js`, `betriebseinrichtung/server/csp.js`
- **Rechte** an jeder Route (`requireStaff`, `requireArea`); Kunden sehen nur eigene bzw. ausdrücklich geteilte Vorgänge
- **Preise nie aus dem Browser**: Der Server rechnet immer selbst
- **Dateien** liegen privat in Vercel Blob und gehen nur über `/media/…` mit Rechteprüfung raus (`server/lib/assets.js`, `storage.js`)
- **Keine Geheimnisse im Code**: alles über Umgebungsvariablen (`server/lib/config.js`, Vorlage `.env.example`)

## 11. Bauen, prüfen, veröffentlichen

`npm run build` (`tools/build.mjs`) macht:

1. Formatprüfung (`tools/check-format.mjs`): Kodierung, Leerzeichen, gültiges JSON, Syntax, Kopfkommentar mit „Inhalt“
2. Laufzeitprüfung der Server-Dateien (`tools/check-runtime.mjs`)
3. `public/konfigurator.html` aus `konfigurator/` zusammensetzen (`tools/build-konfigurator.mjs`)
4. `shared/` nach `public/shared/` kopieren, damit der Browser es laden kann; Kleiderspind-Seite nach `public/`
5. Upload-Baustein von Vercel Blob bündeln, Versionsinfo `public/version.json` schreiben

Alles Erzeugte steht in `.gitignore`.

**Prüfung bei jedem Push**: `.github/workflows/konfig-live.yml` führt Formatprüfung, Typprüfung, alle Tests und eine Sicherheitsprüfung der Abhängigkeiten aus.

**Veröffentlichen**: Vercel ist mit dem Repository verbunden und nimmt `schaefer-konfigurator-live/` als Wurzel. **Ein Merge nach `main` geht automatisch live** (`konfig.hnbdev.de`). Zusätzlich lässt sich der Workflow von Hand starten (Ziel Vorschau oder Produktion). Details: `docs/VEROEFFENTLICHEN.md`.

**Tests** (`tests/*.test.mjs`, `npm test`) laufen mit einer Datenbank im Arbeitsspeicher. Sie decken Schnittstellen, Datenbankregeln, Engine, Sicherheit, Import und 3D-Logik ab. `tests/helpers.mjs` startet dafür einen echten Server.

## 12. Lokal arbeiten

Alles im Ordner `schaefer-konfigurator-live/`:

| Befehl | Wirkung |
|---|---|
| `npm ci` | Abhängigkeiten installieren (Node 24) |
| `npm start` | lokaler Server auf http://localhost:5190 mit Datenbank-Kopie in `data/pglite` |
| `npm run daten:holen` | aktuellen Online-Stand lesend kopieren (alter lokaler Stand bleibt als Sicherung) |
| `npm test`, `npm run typecheck`, `npm run check`, `npm run build` | die vier Prüfungen vor jeder Übergabe |

Lokale Änderungen an Daten kommen **nie** online an. Geheimnisse liegen in `.env.local` und `.env.quelle` und werden nicht gepusht (siehe `CLAUDE.md` im Hauptordner).

## 13. Wo fange ich an zu lesen?

Empfohlene Reihenfolge, um den Code wirklich zu verstehen. Jeweils zuerst den Kopfkommentar lesen.

1. `server/app.js`: wie jede Anfrage abläuft (160 Zeilen)
2. `server/api/public.js`: die öffentlichen Schnittstellen, besonders `POST /api/anfrage`
3. `server/lib/data/quoteService.js` → `save()`: wie ein Vorgang gespeichert wird
4. `shared/engine.js` → `evaluate()`: wie Regeln und Preise gerechnet werden
5. `data/seed/products/11-kleiderspind-ba26.json`: ein echtes Produkt als Daten
6. `supabase/migrations/0001_initial_schema.sql`: die Tabellen (Kommentare und `COMMENT ON` im SQL erklären Tabellen und wichtige Spalten)
7. `betriebseinrichtung/seite/js/app.js`: die Startseite aus Sicht des Browsers
8. Danach je nach Thema: `rack/src/` (IT-Racks), `public/assets/js/intern/` (Mitarbeiterbereich), `public/assets/js/raum/` (Raumplaner)

## 14. Begriffe

| Begriff | Bedeutung |
|---|---|
| Produktdefinition | das JSON, das ein Produkt vollständig beschreibt (Merkmale, Regeln, Positionen, 3D) |
| Merkmal / Wert | eine Auswahl (z. B. Breite) und ihre Möglichkeiten (z. B. 300 mm), wie in der SAP-Variantenkonfiguration |
| Vorgang / Konfiguration / Angebot | ein gespeicherter Stand mit Nummer `K26-00001` (Tabelle `quotes`) |
| Endproduktnummer | eindeutige Nummer genau dieser Zusammenstellung (Konfigurationscode für den Kunden) |
| Typenschlüssel | lesbare Kurzbezeichnung von Produkt und Ausführung für den Vertrieb und SAP |
| Katalog-Projektion | die aus der Produktdefinition abgeleiteten Tabellen für SAP und Auswertungen |
| Bereich | `betrieb` (Betriebseinrichtungen) oder `rack` (IT Systems) |
| Baukasten | Code, der ein Produkt aus Maßen in 3D baut |
| GLB | 3D-Datei im Format glTF (binär) |
| HE | Höheneinheit im 19"-Rack (44,45 mm) |
| PIM / ANTEROS | Produktdatensystem von SCHÄFER (Hersteller INCONY); liefert Artikeldaten als Datei |
| BMEcat | Austauschformat für Produktkataloge (XML) |
| KMAT | konfigurierbares Material in SAP |
| PGlite | PostgreSQL als JavaScript-Bibliothek, für lokal und Tests |
| RLS | Row Level Security: Zugriffsschutz je Zeile in PostgreSQL |
| CSRF | Angriff, bei dem eine fremde Seite im Namen des Nutzers Aktionen auslöst |
| TOTP | 6-stelliger Code aus einer Authenticator-App (Zwei-Faktor) |
| Gemini | KI-Dienst von Google, genutzt für Grundriss lesen und Spind per KI |
| Gate / Zugangsschutz | Passwortschutz der Entwicklungsphase vor der eigentlichen Anmeldung |

## 15. Verzeichnis aller Dateien

Eine Zeile je Quelldatei in `schaefer-konfigurator-live/`, entnommen aus dem jeweiligen Kopfkommentar. Ohne Tests (`tests/*.test.mjs`, Name = Thema), fremde Bibliotheken (`public/vendor/`), Bilder, 3D-Modelle und CSS. Alle Pfade relativ zu `schaefer-konfigurator-live/`.

**Außerhalb des Live-Ordners:**

| Datei | Wofür |
|---|---|
| `.github/workflows/konfig-live.yml` | Prüfung bei jedem Push, Veröffentlichen per Knopf |
| `tools/geraete-sync/einrichten.mjs` | richtet auf einem Gerät den automatischen GitHub-Abgleich für Claude Code ein |
| `tools/geraete-sync/git-sync.mjs` | Hook beim Start einer Claude-Sitzung: holt den neuesten Stand per Fast-Forward |
| `archiv/` | alte Plattform und alter Rack-Konfigurator, nicht live (siehe `ORDNER.md`) |

### Einstieg und Vercel

| Datei | Wofür |
|---|---|
| `api/index.js` | Vercel-Funktion (alle /api/* und /media/*) |
| `middleware.js` | Vercel Routing Middleware: Entwickler-Zugangsschutz |

### Server: Anfrage und Routen (`server/`, `server/api/`)

| Datei | Wofür |
|---|---|
| `server/api/auth.js` | Schnittstellen: Zugang und Anmeldung |
| `server/api/entwuerfe.js` | Automatische Arbeitsstände im eigenen Konto |
| `server/api/helfer.js` | Schnittstellen: smarte Helfer und Papierkorb (Mitarbeiterbereich) |
| `server/api/pim.js` | Schnittstellen PIM (ANTEROS-Dateiimport) und Konfigurator-Daten |
| `server/api/public.js` | Schnittstellen: Katalog und Kundenportal |
| `server/api/raum.js` | Schnittstellen Raumplaner (/raum) |
| `server/api/staff.js` | Schnittstellen: Mitarbeiterbereich |
| `server/app.js` | Anfrageverarbeitung (gemeinsam für lokal und Vercel) |
| `server/local.js` | Lokaler Server („npm start“) |

### Server: Service-Layer, der einzige Ort für SQL (`server/lib/data/`)

| Datei | Wofür |
|---|---|
| `server/lib/data/accessCodeService.js` | Einmal-Zugangscodes (access_codes) |
| `server/lib/data/assetService.js` | Medien-Verzeichnis (assets) |
| `server/lib/data/catalogService.js` | Katalog: Produkte, Versionen, Projektion, Endproduktnummern |
| `server/lib/data/codes.js` | Codes: Datenbank ⇄ Schnittstelle |
| `server/lib/data/configurationDraftService.js` | Angefangene Konfigurationen |
| `server/lib/data/customerService.js` | Kunden und feste Betreuung (customers) |
| `server/lib/data/database.types.d.ts` | Datenbanktypen (Spiegel von supabase/migrations/*.sql) |
| `server/lib/data/domain.types.d.ts` | Fachliche Typen und JSONB-Strukturen |
| `server/lib/data/kopieService.js` | Lokale Kopie der Online-Daten („npm run daten:holen“) |
| `server/lib/data/kundensicht.js` | Einstellungen der Kundensicht |
| `server/lib/data/legacyUpgrade.js` | Upgrade der ersten Live-Datenbank („v1“) auf Schema 0001 |
| `server/lib/data/mfaService.js` | Zwei-Faktor-Daten der Mitarbeiter (TOTP) |
| `server/lib/data/pimService.js` | PIM-Daten (ANTEROS) in der Datenbank (Migration 0015) |
| `server/lib/data/profileService.js` | Mitarbeiterkonten (profiles) |
| `server/lib/data/quoteService.js` | Vorgänge / Angebote (quotes, quote_items, quote_events) |
| `server/lib/data/roomService.js` | Raumprojekte des Raumplaners (Tabelle room_projects, Migration 0013) |
| `server/lib/data/ruleEngineService.js` | Regel-Engine-Dienst (ohne Datenbank) |
| `server/lib/data/securityService.js` | Sicherheitsdaten: Sitzungen, Einmal-Links, Drossel |
| `server/lib/data/signupService.js` | Registrierungen vor der E-Mail-Bestätigung (pending_signups) |
| `server/lib/data/surfaceService.js` | Farben und Texturen – zentrale, versionierte Bibliothek |
| `server/lib/data/system.js` | Systemdienste (Protokoll, Einstellungen, Status) |
| `server/lib/data/taskService.js` | Zahlen für die smarten Helfer im Mitarbeiterbereich |
| `server/lib/data/trashService.js` | Papierkorb (deleted_records, Migration 0006) |

### Server: Bibliothek (`server/lib/`)

| Datei | Wofür |
|---|---|
| `server/lib/access-codes.js` | Einmal-Zugangscodes (Entwicklungsphase) |
| `server/lib/ai-model-context.js` | Modellbezogener KI-Prompt aus bereits hochgeladenen GLBs |
| `server/lib/anfrage-mails.js` | E-Mails zu einer Anfrage aus dem Konfigurator |
| `server/lib/assets.js` | Medien (Produktbilder, 3D-Modelle) |
| `server/lib/auth.js` | Anmeldung, Rollen, Sitzungen |
| `server/lib/config.js` | Zentrale Einstellungen (Umgebungsvariablen) |
| `server/lib/db.js` | Datenbank-Treiber (PostgreSQL: Supabase, Neon, eigener Server) |
| `server/lib/exporters.js` | Exporte einer Konfiguration |
| `server/lib/gemini.js` | Gemini API (gemeinsam für Raumplaner und Kleiderspind) |
| `server/lib/glb-inspect.js` | GLB-Prüfung (3D-Modelle) |
| `server/lib/glb-optimize.js` | GLB-Optimierung (hochgeladene 3D-Modelle) |
| `server/lib/helfer.js` | Smarte Helfer: „Was ist zu tun“ |
| `server/lib/http.js` | HTTP-Baukasten (ohne Fremdbibliotheken) |
| `server/lib/kurzspeicher.js` | Kurzspeicher für öffentliche Antworten (im Speicher der Instanz) |
| `server/lib/mail-logo.js` | Logo in E-Mails |
| `server/lib/mail-vorlagen.js` | E-Mail-Vorlagen |
| `server/lib/mail.js` | E-Mail-Versand |
| `server/lib/pdf-angebot.js` | Angebotsunterlagen als PDF (ohne Zusatzbibliothek) |
| `server/lib/pdf-schrift.js` | Hausschrift Open Sans für PDF-Unterlagen |
| `server/lib/permissions.js` | Rollen und Rechte |
| `server/lib/pim-medien.js` | Bilder aus ANTEROS in den eigenen Speicher kopieren (ohne SQL) |
| `server/lib/product-package-files.js` | Produktpaket offline prüfen |
| `server/lib/produktblatt.js` | Produktblatt für die Fertigung (IT-Racks), PDF ohne Zusatzbibliothek |
| `server/lib/produkttexte.js` | Beschreibungen für Angebotsunterlagen |
| `server/lib/rack-engine.js` | Rack-Engine auf dem Server (ohne Datenbank) |
| `server/lib/rack.js` | SCHÄFER Rack-Konfigurator |
| `server/lib/raum-anfrage.js` | Raumanfrage aus dem Raumplaner |
| `server/lib/raum-ki.js` | Raumplaner: Grundriss per KI lesen (Gemini API) |
| `server/lib/sap-rest.js` | SAP-Anbindung über REST (OData) |
| `server/lib/storage.js` | Dateiablage (Bilder, 3D-Modelle) |
| `server/lib/tables.js` | Tabellen-Dateien (ohne Fremdbibliotheken) |
| `server/lib/totp.js` | TOTP-Bausteine (Zwei-Faktor-Anmeldung) |
| `server/lib/two-factor.js` | Zwei-Faktor-Anmeldung für Mitarbeiter (Ablauf) |
| `server/lib/vorfilter.js` | Vorfilter gegen Anfragefluten (ohne Datenbank) |

### Server: PIM-/ANTEROS-Import (`server/lib/import/`)

| Datei | Wofür |
|---|---|
| `server/lib/import/anteros-lesen.js` | ANTEROS-Exporte (XLSX/CSV/XML) lesen, ohne SQL |
| `server/lib/import/anteros-rack.js` | Rack-Produkt aus echten ANTEROS-Daten (ohne SQL) |
| `server/lib/import/pim-lesen.js` | PIM-Exporte lesen (ANTEROS, ohne KI) |
| `server/lib/import/pim-zuordnung.js` | PIM-Daten einem Produktentwurf zuordnen (ohne KI) |
| `server/lib/import/sap-merkmale.js` | SAP-Konfigurationsmöglichkeiten (Merkmale und Werte) lesen, ohne SQL |
| `server/lib/import/zubehoer-gruppen.js` | Zubehör aus ANTEROS in Konfigurationsgruppen einordnen (ohne SQL) |

### Gemeinsam für Browser und Server (`shared/`)

| Datei | Wofür |
|---|---|
| `shared/ai-import.js` | KI-Import: Produktdaten aus einem KI-Werkzeug übernehmen |
| `shared/animation-menu.js` | Kompaktes Animationsmenü |
| `shared/anordnung.js` | Anordnung – wie ein Produkt im Konfigurator gegliedert und beschriftet ist |
| `shared/ast31-model.js` | AST31 – Vertrag für das Detailmodell (Geometrie in Metern, Oberfläche in Millimetern) |
| `shared/builders-meta.js` | Baukasten-Metadaten (Browser und Server) |
| `shared/engine.js` | Konfigurations-Engine |
| `shared/gate-token.js` | Zugangsschutz-Token („Gate“) |
| `shared/grundriss-import.js` | Grundriss-Austausch für externe KI und Dateiimport |
| `shared/grundriss-ki.js` | Raumplaner – aus der KI-Erkennung eines Grundrisses wird ein maßhaltiger Raum |
| `shared/model-assembly.js` | GLB-Baugruppen – Auswahl und verbindliche Prüfung |
| `shared/model-contract.js` | Modellvertrag für hochgeladene GLB-Modelle |
| `shared/model-dimensions.js` | Gemeinsame Außenmaße von parametrischen Modellen |
| `shared/model-editor.js` | Produkt-Assistent – Darstellungsarten und Aktionsrechte |
| `shared/model-expressions.js` | Zahlen für parametrische Modelle |
| `shared/model-groups.js` | Bewegliche Baugruppen und verankerte Bedienknöpfe |
| `shared/model-node-refs.js` | Eindeutige GLB-Knoten unabhängig von CAD-Namen und glTF-Arrayreihenfolge |
| `shared/model-rule-sections.js` | Gezielter KI-Austausch von Modellabschnitten |
| `shared/model-selection.js` | Bauteilauswahl für gemeinsame Sichtbarkeitsregeln |
| `shared/product-check.js` | Produktprüfung für den Produkt-Assistenten |
| `shared/product-package.js` | Portables KI-Produktpaket (herstellerunabhängig) |
| `shared/produktfotos.js` | Echte Produktfotos – gemeinsam für Server, Mitarbeiterbereich und beide Konfiguratoren |
| `shared/rack-product-check.js` | Gemeinsame Rack-Produktprüfung für Browser und Server |
| `shared/raum-bearbeiten.js` | Raumplaner – Grundriss bearbeiten (reine Funktionen auf dem Raum, ohne Oberfläche) |
| `shared/raum-einbauten.js` | Raumplaner – feste Einbauten im Grundriss (Treppe, Heizkörper, Waschtisch …) |
| `shared/raum-produkte.js` | Produktkonfigurationen im Raum |
| `shared/raum-raeume.js` | Raumplaner – Räume aus Außenkontur und Zwischenwänden erkennen |
| `shared/raumplan.js` | Raumplaner – Raummodell, Stellflächen der Spinde, Fangen, Reihen, Prüfungen |
| `shared/sap-stammdaten.js` | SAP-Stammdaten: Benennung und Merkmalsbewertung (Browser und Server) |
| `shared/surface-library.js` | Zentrale Farben und Texturen (Browser und Server) |

### Kleiderspind BA26 / Startseite (`betriebseinrichtung/`)

| Datei | Wofür |
|---|---|
| `betriebseinrichtung/gemeinsam/spind-innen.js` | Kleiderspind BA26 – Sonderausführung (Vertriebsansicht): Innenleben und Extras |
| `betriebseinrichtung/seite/js/app.js` | Kleiderspind BA26 – schlanker Einzelprodukt-Konfigurator (Startseite) |
| `betriebseinrichtung/seite/js/bausatz.js` | Kleiderspind BA26 – 3D-Aufbau aus dem CAD-Bausatz |
| `betriebseinrichtung/seite/js/extras.js` | Kleiderspind BA26 – Rückgängig, Merkliste, Vorlagen und Weg in den Raumplaner |
| `betriebseinrichtung/seite/js/fenster.js` | Kleiderspind BA26 – schwebendes 3D-Fenster (Telefon und schmale Fenster) |
| `betriebseinrichtung/seite/js/innen-ui.js` | Kleiderspind BA26 – Schritt „Sonderausführung“ (Vertriebsansicht): Standard oder frei einteilen |
| `betriebseinrichtung/seite/js/ki.js` | Kleiderspind BA26 – Spind per KI aus Zeichnung, Foto, PDF oder Text (POST /api/spind/ki) |
| `betriebseinrichtung/seite/js/rahmen.js` | Kleiderspind BA26 – Bildausschnitt: Spind exakt mittig in der freien Fläche |
| `betriebseinrichtung/seite/js/sockellueftung.js` | Kleiderspind BA26 – Lüftungslochung in der Bodenblende, mittig unter jeder Tür |
| `betriebseinrichtung/seite/js/texte.js` | Kleiderspind BA26 – Texte der Oberfläche (Verkauf, Entscheidungshilfen, Anfrage) |
| `betriebseinrichtung/seite/js/vorab.js` | Konfigurator Betriebseinrichtung – vor dem ersten Bild (klassisches Skript im <head>, kein Modul) |
| `betriebseinrichtung/seite/js/vorschau.js` | Kleiderspind BA26 – Vorschaublase: So sieht die Auswahl an der aktuellen Konfiguration aus |
| `betriebseinrichtung/server/api.js` | Konfigurator Betriebseinrichtung – Schnittstellen Kleiderspind (Startseite) |
| `betriebseinrichtung/server/csp.js` | Konfigurator Betriebseinrichtung – strenge Content-Security-Policy der Seite |
| `betriebseinrichtung/server/ki.js` | Kleiderspind BA26 per KI aus Zeichnung, Foto oder Text (Vertriebsansicht) |

### Allgemeiner Konfigurator (`konfigurator/`, wird zu `public/konfigurator.html` gebaut)

| Datei | Wofür |
|---|---|
| `konfigurator/05-imports.js` | IMPORTE – Bibliotheken für das App-Skript des Konfigurators |
| `konfigurator/10-product.js` | PRODUKT – Brücke zwischen der Oberfläche (Aufbau wie Rack-Konfigurator) |
| `konfigurator/30-gfx.js` | GFX – Qualitätsstufe, Hilfsmaterialien (Bemaßung), prozedurale Texturen |
| `konfigurator/40-stage.js` | Betriebseinrichtungen – gemeinsamer Produktviewer |
| `konfigurator/45-previews.js` | VORSCHAUBILDER – echte 3D-Freisteller je Option, Vorlage und Produkt |
| `konfigurator/70-ui-core.js` | UI – Kern: Zustand, Verlauf, 3D-Abgleich, Panel |
| `konfigurator/72-ui-pages.js` | UI – Überlagerungen, Prüfbericht, Produktübersicht, Meine Konfigurationen |
| `konfigurator/73-ui-shell.js` | UI – Hülle (wie Rack-Konfigurator): Ansichten (Standbilder mit Überblendung) |
| `konfigurator/74-ui-options.js` | UI – Ausstattung im Stil des Porsche-Konfigurators (wie Rack-Konfigurator) |
| `konfigurator/75-account.js` | KONTO – Anmelden, Registrieren, Speichern, Teilen, Anfragen |
| `konfigurator/76-bearbeiten.js` | BEARBEITEN – den Konfigurator Betriebseinrichtung direkt in der Kundenansicht einrichten |
| `konfigurator/78-motion.js` | BEWEGUNG – gestaffelter Auftakt und unterbrechbare Preisanzeige |
| `konfigurator/79-boot.js` | START – Ereignisse, Tastatur, Ansichten, Initialisierung |

### Rack-Konfigurator (`rack/src/`, setzt `server/lib/rack.js` zur Seite `/rack` zusammen)

| Datei | Wofür |
|---|---|
| `rack/src/05-imports.js` | Rack-Konfigurator: Bibliotheken |
| `rack/src/10-catalog.js` | KATALOG & REGELWERK – SCHÄFER IT-Systems Rack-Konfigurator |
| `rack/src/11-products.js` | PRODUKTDATENBANK SCHÄFER IT-Systems |
| `rack/src/12-rules.js` | REGELWERK – was mit was geht (Quellen: SCHÄFER-Kataloge, Datenblätter) |
| `rack/src/13-produkte.js` | PRODUKTE – Rack-Produkte aus der Datenbank (Produktdefinitionen mit engine: 'rack') |
| `rack/src/14-pim.js` | PIM-ZUBEHÖR (ANTEROS) – lädt das Zubehör des gewählten Schranks aus der eigenen Schnittstelle |
| `rack/src/20-engine.js` | ENGINE – Prüfbericht, Optimierer, technische Zeichnungen |
| `rack/src/30-gfx.js` | GFX – Materialien, Texturen, Geometrie-Bibliothek |
| `rack/src/31-devices.js` | DEVICES – 19"-Einbaugeräte und Rack-Zubehör als echte Geometrie |
| `rack/src/32-rack.js` | RACK – Baugruppen nach SCHÄFER-Katalog (IS-1, IS-1 IP54, PX, NT Box) |
| `rack/src/40-stage.js` | Rack-Modelladapter für den gemeinsamen Produktviewer |
| `rack/src/42-batch.js` | STATISCHES BATCHING – weniger Draw Calls, gleiche Optik |
| `rack/src/45-previews.js` | PRODUKTBILDER – echte 3D-Vorschauen je Artikel |
| `rack/src/46-photo.js` | FOTOSTUDIO – fotorealistische Standbilder per GPU-Pathtracing |
| `rack/src/50-export.js` | EXPORT – Schnittstellen |
| `rack/src/60-projects.js` | PROJEKTE – automatische Speicherung (IndexedDB) + verknüpfter Ordner |
| `rack/src/70-ui-core.js` | UI – Kern: Zustand, Verlauf, 3D-Abgleich, Panel, Schritte 1–7 |
| `rack/src/71-ui-steps.js` | UI – Schritte 8–10: Bestückung (HE-Planer), Zubehör, Übersicht |
| `rack/src/72-ui-pages.js` | UI – Überlagerungen, Prüfbericht, Produktübersicht, Projekte, Export, Anfrage |
| `rack/src/73-ui-shell.js` | UI – Hülle: Ansichten (vorberechnete Standbilder mit Überblendung), Hotspots |
| `rack/src/74-ui-options.js` | UI – Ausstattung im Stil des Porsche-Konfigurators |
| `rack/src/75-konto.js` | KONTO – Anmeldung, Produkte aus der Datenbank, Speichern, An SCHÄFER senden |
| `rack/src/76-bearbeiten.js` | BEARBEITEN – den Rack-Konfigurator direkt in der Kundenansicht einrichten |
| `rack/src/77-design.js` | ANSICHT – „Schritt für Schritt“ (Standard) oder „Alles untereinander“ |
| `rack/src/78-motion.js` | BEWEGUNG – Auftakt, Scroll-Einblendungen, weiche Textwechsel (Apple-Prinzip) |
| `rack/src/79-boot.js` | START – Ereignisse, Tastatur, 3D-Interaktion, Ansichten, Initialisierung |

### Browser: gemeinsame Bausteine (`public/assets/js/`)

| Datei | Wofür |
|---|---|
| `public/assets/js/angefangen.js` | Angefangene Konfigurationen |
| `public/assets/js/anordnung.js` | Anordnung anwenden – Abschnitte, Gruppen und Optionen so zeigen, wie das Produkt es festlegt |
| `public/assets/js/auswahl.js` | Einheitliches Auswahlmenü – ersetzt die eingebauten Menüs von macOS und Windows |
| `public/assets/js/autosave.js` | Automatisches Speichern ohne überholende Anfragen |
| `public/assets/js/bild-datei.js` | Bild aus Datei – Foto, Scan, Skizze oder PDF (erste Seite) als JPEG-Daten-URL |
| `public/assets/js/camera-framing.js` | KAMERAFÜHRUNG – stabiler Blickpunkt und zentrierter Produktzoom |
| `public/assets/js/characteristic-renderer.js` | Gemeinsame Merkmalsdarstellung für beide Produktbereiche |
| `public/assets/js/draft-recovery.js` | Lokale Entwürfe gegen einen geladenen Vorgang abgleichen |
| `public/assets/js/draft-session.js` | Bewusstes Entwurf-Speichern |
| `public/assets/js/editor-preview.js` | Vorschau des ungespeicherten Produktentwurfs im echten Konfigurator |
| `public/assets/js/interaction-index.js` | Gemeinsame Trefferprüfung im Produktviewer |
| `public/assets/js/kit.js` | 3D-Baukasten: Materialien, prozedurale Texturen und Geometrie-Helfer |
| `public/assets/js/model-bounds.js` | Reale Ausdehnung der sichtbaren Produktteile (ohne unsichtbare Bedien- und Trefferkörper) |
| `public/assets/js/model-buttons.js` | Verankerte Animationsbuttons für Kundenseite und Produktbearbeitung |
| `public/assets/js/preview-selection.js` | Direkte Auswahl in der Produktvorschau |
| `public/assets/js/price-counter.js` | Preiszähler – kurze, unterbrechbare Bewegung der reinen Anzeige |
| `public/assets/js/product-controls.js` | PRODUKTSTEUERUNG – ein Eingabeverlauf je Bildschirmbild |
| `public/assets/js/product-drawer.js` | Produktwelt – Seiteneinblendung „Unsere Produkte“ für beide Konfiguratoren |
| `public/assets/js/product-stage.js` | Gemeinsamer Produktviewer für Betriebseinrichtungen, IT-Racks und Editor |
| `public/assets/js/rack-doors.js` | Rack-Türkinematik für Kundenbühne und gemeinsamen Produkteditor |
| `public/assets/js/rack-presentation.js` | Rack-Darstellung für gemeinsame Editorbühne und Kundenkonfigurator |
| `public/assets/js/raum-uebergabe.js` | Übergabe zwischen Produktkonfigurator und Raumplaner |
| `public/assets/js/request.js` | Robuste Serveranfragen |
| `public/assets/js/room-scenes.js` | RÄUME – bewusst gestaltete Umgebungen im menschlichen Maßstab |
| `public/assets/js/section-progress.js` | FORTSCHRITTSLINIE – „Abschnitt 03 / 09 · Türen & Dach“ über einer Linie aus Segmenten |
| `public/assets/js/share-state.js` | Geteilte Konfigurationen |
| `public/assets/js/snap-slider.js` | Einrastender Schieberegler für Maßwerte (beide Konfiguratoren) |
| `public/assets/js/stage-float.js` | SCHWEBENDE 3D-ANSICHT – Telefon und schmale Fenster |
| `public/assets/js/stage.js` | 3D-Bühne: Studio-Licht, weiche Kontaktschatten, Umgebungsverdeckung |
| `public/assets/js/surface-library.js` | Oberflächen im Browser laden |
| `public/assets/js/type-key.js` | SAP-Typenbezeichnung im Dialog „Konfigurationscode“ (Betriebseinrichtung und IT-Racks) |
| `public/assets/js/ui.js` | Gemeinsame Oberflächen-Bausteine (Kundenportal, Mitarbeiterbereich) |
| `public/assets/js/view-guidance.js` | ANSICHTSFÜHRUNG – passende Details und sichtbare Abschnitte |
| `public/assets/js/zugang-hinweis.js` | Restzeit eines Einmal-Zugangs |
| `public/zugang.js` | Zugangsseite (Entwicklerpasswort / Einmal-Code) |

### Browser: 3D-Baukästen (`public/assets/js/builders/`)

| Datei | Wofür |
|---|---|
| `public/assets/js/builders/bench.js` | Baukasten „Kastenwerkbank“ – Kasten- und mobile Werkbänke PW/PWi |
| `public/assets/js/builders/cabinet.js` | Baukasten „Schrank“ – Stahlschränke der FS- und MS-Serie, Umwelt- und |
| `public/assets/js/builders/container.js` | Baukasten „Büro-Container / Registratur“ |
| `public/assets/js/builders/drawers.js` | Baukasten „Schubladenschrank“ – Werkstatt-Schubladenschränke |
| `public/assets/js/builders/garderobe.js` | Garderobe – hochaufgelöste Beispiel-Inhalte für Spinde |
| `public/assets/js/builders/glb-options.js` | GLB-Einstellgrößen – Farben, Raster und Außenmaße |
| `public/assets/js/builders/index.js` | 3D-Baukästen – Verzeichnis und Lader für hochgeladene GLB-Modelle |
| `public/assets/js/builders/locker.js` | Baukasten „Kleiderspind“ – nach SCHÄFER Shop Genius (Produktseiten und -fotos) |
| `public/assets/js/builders/model-assembly.js` | GLB-Baugruppen – Montage mehrerer Dateien |
| `public/assets/js/builders/model-bindings.js` | GLB-Bewegungen – Tür-/Schubladengelenke für hochgeladene Modelle |
| `public/assets/js/builders/model-groups.js` | Bewegliche GLB-Baugruppen zur Laufzeit |
| `public/assets/js/builders/model-orientation.js` | Ausrichtung importierter 3D-Modelle |
| `public/assets/js/builders/model-surfaces.js` | Texturen auf importierten Modellen |
| `public/assets/js/builders/model-transforms.js` | Parametrische GLB-Bauteile |
| `public/assets/js/builders/props.js` | Requisiten für die Darstellung (nicht im Lieferumfang) |
| `public/assets/js/builders/sheet.js` | Baukasten „Lochblech“ |
| `public/assets/js/builders/workbench-detail.js` | AST31 elektrisch – fotobasiertes Detailmodell (GLB) für den Arbeitstisch-Baukasten |
| `public/assets/js/builders/workbench.js` | Baukasten „Arbeitstisch“ (AST31 / AST31-EL) |

### Browser: Bearbeiten-Modus (`public/assets/js/bearbeiten/`)

| Datei | Wofür |
|---|---|
| `public/assets/js/bearbeiten/editor.js` | Bearbeiten-Modus – den Konfigurator direkt in der Kundenansicht einrichten |
| `public/assets/js/bearbeiten/galerie.js` | Bearbeiten-Modus – Bildergalerie: Bilder sammeln, hochladen und zuordnen |
| `public/assets/js/bearbeiten/ziehen.js` | Bearbeiten-Modus – Verschieben mit Maus, Stift und Finger |

### Browser: Mitarbeiterbereich (`public/assets/js/intern/`)

| Datei | Wofür |
|---|---|
| `public/assets/js/intern/app.js` | Mitarbeiterbereich – Rahmen, Navigation, Anmeldung |
| `public/assets/js/intern/assistent.js` | Mitarbeiterbereich – Produkt-Assistent (neue Produkte anlegen und pflegen) |
| `public/assets/js/intern/ki-import.js` | Mitarbeiterbereich – KI-Import (Produktdaten mit ChatGPT, Claude, Gemini … erstellen) |
| `public/assets/js/intern/konfigurationen.js` | Mitarbeiterbereich – Konfigurationen |
| `public/assets/js/intern/kunden.js` | Mitarbeiterbereich – Kunden |
| `public/assets/js/intern/kundensicht.js` | Mitarbeiterbereich – Kundensicht: Preise anzeigen und Postfach für Anfragen |
| `public/assets/js/intern/model-workflow.js` | Produkteditor – Baugruppen, Buttons und gezielte KI-Abschnitte |
| `public/assets/js/intern/oberflaechen.js` | Verwaltung – Farben und Texturen |
| `public/assets/js/intern/palette.js` | Mitarbeiterbereich – Suche (Feld oben in der Seitenleiste) |
| `public/assets/js/intern/papierkorb.js` | Mitarbeiterbereich – Papierkorb (nur Verwaltung) |
| `public/assets/js/intern/pim-import.js` | Mitarbeiterbereich IT Systems – ANTEROS-Daten (Einspielen, Produktgruppen, Zubehör zuordnen) |
| `public/assets/js/intern/produkte.js` | Mitarbeiterbereich – Produkte (Liste und „Neues Produkt“) |
| `public/assets/js/intern/protokoll.js` | Mitarbeiterbereich – Protokoll (nur Verwaltung) |
| `public/assets/js/intern/rack-produkt.js` | Rack-Fachfelder im gemeinsamen Produkt-Assistenten |
| `public/assets/js/intern/team.js` | Mitarbeiterbereich – Team & Freischaltung (nur Verwaltung) |
| `public/assets/js/intern/titelbild.js` | Titelbild der Produktübersicht – automatisch gerendert oder bewusst gewählt |
| `public/assets/js/intern/uebersicht.js` | Mitarbeiterbereich – Übersicht (Startseite) |
| `public/assets/js/intern/upload.js` | Mitarbeiterbereich – Datei hochladen |
| `public/assets/js/intern/zugang.js` | Mitarbeiterbereich – Einmal-Zugangscodes (nur Verwaltung) |
| `public/assets/js/intern/zwei-faktor.js` | Mitarbeiterbereich – Zwei-Faktor-Anmeldung (TOTP, Authenticator-App) |

### Browser: Raumplaner (`public/assets/js/raum/`)

| Datei | Wofür |
|---|---|
| `public/assets/js/raum/anfrage.js` | Raumplaner – Anmelden und Raumanfrage senden |
| `public/assets/js/raum/app.js` | SCHÄFER Raumplaner (Kundensicht) – Start und Steuerung |
| `public/assets/js/raum/bau3d.js` | Raumplaner – Baukörper in 3D: Böden, Wände, Türen, Tore, Fenster, Zwischenwände, Einbauten |
| `public/assets/js/raum/grundriss-import.js` | Grundriss mit externer KI übernehmen |
| `public/assets/js/raum/ki.js` | Raumplaner – Grundriss hochladen: per KI lesen oder selbst nachzeichnen |
| `public/assets/js/raum/modelle.js` | Raumplaner – Spindmodelle für viele Spinde auf einmal |
| `public/assets/js/raum/panel-raum.js` | Raumplaner – Schritt „Raum“: Werkzeugleiste, Eigenschaften, Startauswahl |
| `public/assets/js/raum/plan2d.js` | Raumplaner – interaktiver Grundriss (SVG, Maßstab in Millimetern) |
| `public/assets/js/raum/speicher.js` | Raumplaner – Projekte und Varianten auf diesem Gerät |
| `public/assets/js/raum/szene3d.js` | Raumplaner – 3D-Bühne (3D, Seitenansicht, Draufsicht) |
| `public/assets/js/raum/werkzeuge2d.js` | Raumplaner – Zeichenwerkzeuge im Grundriss |

### Datenbank-Migrationen (`supabase/`)

| Datei | Wofür |
|---|---|
| `supabase/legacy/live_v1_to_0001.sql` | Upgrade der ersten Live-Datenbank („v1“) auf Schema 0001 |
| `supabase/migrations/0001_initial_schema.sql` | Grundschema: alle Tabellen, Funktionen (save_quote_atomic, catalog_sync_projection), Sichten für SAP, RLS |
| `supabase/migrations/0002_security_hardening.sql` | Absicherung nach Supabase-Prüfung |
| `supabase/migrations/0003_access_codes.sql` | Einmal-Zugangscodes (Entwicklungsphase) |
| `supabase/migrations/0004_least_privilege.sql` | geringste Rechte für Nebenzugänge |
| `supabase/migrations/0005_staff_totp.sql` | Zwei-Faktor-Anmeldung für Mitarbeiter (TOTP) |
| `supabase/migrations/0006_papierkorb.sql` | Papierkorb und Schutz vor Datenverlust |
| `supabase/migrations/0007_konto_email.sql` | Registrierung mit E-Mail-Bestätigung |
| `supabase/migrations/0008_email_codes.sql` | 6-stellige Codes statt Links in E-Mails |
| `supabase/migrations/0009_bereiche.sql` | Bereiche (Betriebseinrichtung und IT-Racks) |
| `supabase/migrations/0010_titelbild.sql` | Titelbild für die Produktübersicht |
| `supabase/migrations/0011_mitarbeiter_bereiche.sql` | Bereiche der Mitarbeiter |
| `supabase/migrations/0013_raumprojekte.sql` | Raumprojekte (Raumplaner /raum) |
| `supabase/migrations/0014_angefangene_konfigurationen.sql` | automatisch gesicherte Kundenkonfigurationen |
| `supabase/migrations/0015_pim_anteros.sql` | PIM-Anbindung (INCONY ANTEROS, Datei-Import) |
| `supabase/migrations/0016_datenherkunft.sql` | Datenherkunft und SAP-Konfigurationsmöglichkeiten |
| `supabase/migrations/0017_pim_produktgruppen.sql` | Produktgruppen und Zubehörgruppen für ANTEROS-Daten |
| `supabase/migrations/0018_pim_medien.sql` | Bilder und Dokumente aus ANTEROS (BMEcat) |
| `supabase/seed.sql` | ERZEUGT (npm run db:seed-sql): Katalog und fiktive Testdaten |

### Werkzeuge (`tools/`)

| Datei | Wofür |
|---|---|
| `tools/admin.mjs` | Verwaltungskonto anlegen oder Passwort zurücksetzen |
| `tools/anteros.mjs` | ANTEROS-Daten von der Kommandozeile verwalten (auch für KI-Agenten) |
| `tools/ba26-bausatz.mjs` | 3D-Bausatz für den Kleiderspind BA26 erzeugen |
| `tools/ba26-inhalt.mjs` | Beispielbestückung für den Kleiderspind BA26 |
| `tools/ba26-schuhe-tauschen.mjs` | Arbeitsschuhe der Beispielbestückung austauschen |
| `tools/build-konfigurator.mjs` | Konfigurator-Seite zusammensetzen |
| `tools/build.mjs` | Build („npm run build“, auch auf Vercel) |
| `tools/catalog/anteros-rack.mjs` | Startprodukt „IS-1 Serverrack“ aus ANTEROS-Exporten erzeugen (ohne Datenbank) |
| `tools/catalog/beispiel-produktpaket.mjs` | Herstellerneutrales Demopaket erzeugen |
| `tools/catalog/import-plattform.mjs` | Produkte aus der Konfigurator-Plattform übernehmen |
| `tools/catalog/ki-import.mjs` | KI-Import auf der Kommandozeile (für Menschen und KI-Agenten) |
| `tools/catalog/pim-import.mjs` | PIM-Export (ANTEROS) offline prüfen |
| `tools/check-format.mjs` | Formatprüfung („npm run check“, vor jedem Build) |
| `tools/check-runtime.mjs` | Prüfung der Server-Artefakte vor jedem Build |
| `tools/daten-holen.mjs` | Online-Daten lokal kopieren („npm run daten:holen“) |
| `tools/db/build-seed-sql.mjs` | supabase/seed.sql erzeugen |
| `tools/db/lese-zugang.mjs` | Nur-Lese-Zugang zur Online-Datenbank für die lokale Kopie |
| `tools/migrate.mjs` | Datenbank-Schema aktualisieren |
| `tools/optimize-glb.mjs` | GLB-Optimierung auf der Kommandozeile |
| `tools/rack/startprodukte.mjs` | Rack-Startprodukte erzeugen („node tools/rack/startprodukte.mjs“) |
| `tools/rack/vorlagenbilder.mjs` | Rack-Vorlagenbilder neu erzeugen („node tools/rack/vorlagenbilder.mjs“) |
