# Technische Dokumentation – SCHÄFER Konfigurator-Plattform

Für IT, Betrieb und Entwicklung. Bedienung: `HANDBUCH-MITARBEITER.md`. Planung: `PLAN.md`.

---

## 1. Überblick

| Eigenschaft | Umsetzung |
|---|---|
| Laufzeit | Node.js ≥ 22.13 (getestet mit 24), ES-Module, **keine npm-Abhängigkeiten** |
| Datenbank | SQLite über das eingebaute `node:sqlite` (eine Datei, WAL-Modus) |
| Frontend | reines HTML/CSS/JavaScript ohne Build-Schritt; 3D mit Three.js r169 (lokal unter `public/vendor/`), Schrift Inter (lokal) |
| Regel-Engine | `shared/engine.js` – identisch im Browser und auf dem Server |
| Größe | ca. 6.200 Zeilen eigener Code |

### Verzeichnisse

```
SCHAEFER Konfigurator-Plattform/
├─ server/
│  ├─ index.js            Start, Routing, statische Dateien, /it-racks/-Einbindung
│  ├─ seed.js             Erstbefüllung (Produkte, Demo-Zugänge, Einstellungen)
│  ├─ api/public.js       Anmeldung, Katalog, Produkt, Kundenportal, Gast-/Rack-Anfrage, Export
│  ├─ api/intern.js       Mitarbeiterbereich: Übersicht, Kunden, Vorgänge, Produkte, Import, Medien, Benutzer, Protokoll, Einstellungen
│  └─ lib/
│     ├─ db.js            Schema/Migrationen, Abfragen, Transaktionen (verschachtelt über SAVEPOINT), Zähler, Protokoll
│     ├─ auth.js          Rollen, scrypt, Sitzungen, Fehlversuch-Sperre, Zugangscodes
│     ├─ http.js          Router, Body-Parser, Sicherheits-Header, statische Auslieferung (ETag/Last-Modified)
│     ├─ services.js      Vorgänge, Status, Produktversionen, Freigabe, Nummernregister
│     ├─ importer.js      SAP-Listen analysieren und in Produktdefinitionen umsetzen
│     ├─ exporters.js     JSON, SAP-CSV, XLSX, IDoc ORDERS05
│     └─ tables.js        CSV lesen/schreiben (Trennzeichen-/Zeichensatzerkennung), XLSX lesen/schreiben (eigener ZIP-Code)
├─ shared/
│  ├─ engine.js           Regel-Engine, Stückliste, Nummern, Prüfung, Machbarkeit
│  └─ builders-meta.js    3D-Baukästen: Einstellungen, RAL-Farben, Parameterauflösung
├─ public/
│  ├─ index.html          Produktwelt
│  ├─ konfigurator.html   Konfigurator – ERZEUGT aus konfigurator/ (nicht von Hand ändern)
│  ├─ portal.html         Kundenportal
│  ├─ intern/index.html   Mitarbeiterbereich (Single-Page-App)
│  ├─ vorlagen/           Beispieldateien für den SAP-Import
│  └─ assets/
│     ├─ css/ base.css · intern.css
│     ├─ js/ ui.js · stage.js (3D-Vorschau im Produkt-Editor) · kit.js
│     ├─ js/builders/ cabinet · locker · workbench · container · sheet · props · index
│     ├─ js/intern/ app · dashboard · vorgaenge · kunden · produkte · editor · import · misc · hilfe
│     └─ produkte/        Titelbilder (aus 3D gerendert)
├─ data/
│  ├─ seed/products/      Produktdefinitionen (aus tools/build-seed.mjs)
│  ├─ seed/quellen/       Shop-Auszug
│  ├─ seed/demo-zugaenge.json   NUR TEST – vor Produktivbetrieb leeren
│  ├─ plattform.sqlite    Datenbank (wird angelegt)
│  └─ uploads/            hochgeladene Dateien (wird angelegt)
├─ konfigurator/           Quelltexte des Konfigurators (Aufbau 1:1 wie der Rack-Konfigurator, src2/), siehe 5a
├─ tools/ build-konfigurator · build-seed · build-samples · smoke-test · backup
├─ tests/engine.test.mjs
└─ docs/
```

### Befehle

| Befehl | Zweck |
|---|---|
| `npm start` | Server starten (Port 5180) |
| `npm run dev` | mit automatischem Neustart bei Codeänderungen |
| `npm run build` | `public/konfigurator.html` aus `konfigurator/` erzeugen (macht der Server auch selbst, sobald eine Quelle neuer ist) |
| `npm test` | Tests der Regel-Engine und aller Seed-Produkte |
| `npm run smoke` | Gesamttest gegen den laufenden Server (`BASE=…` für andere Instanzen) |
| `npm run seed` | Produktdefinitionen aus den Quellen neu erzeugen |
| `npm run samples` | Beispieldateien für den Import neu erzeugen |
| `npm run reset` | Datenbank löschen (beim nächsten Start neu befüllt) |
| `npm run backup` | Datensicherung (siehe 10.3) |

### Umgebungsvariablen

| Variable | Standard | Bedeutung |
|---|---|---|
| `PORT` | 5180 | HTTP-Port |
| `DATA_DIR` | `./data` | Datenbank und Uploads (außerhalb des Programmordners empfohlen) |
| `SECURE_COOKIES` | – | `1` hinter HTTPS (Cookie-Attribut `Secure`) |
| `RACK_DIR` | `../SCHAEFER Rack-Konfigurator` | Ordner des Rack-Konfigurators für `/it-racks/` |
| `BACKUP_DIR`, `BACKUP_KEEP_DAYS` | `./backups`, 30 | für `npm run backup` |

---

## 2. Datenmodell

| Tabelle | Inhalt |
|---|---|
| `users` | Mitarbeiterkonten (Rolle, scrypt-Hash, `must_change`, Einstellungen `prefs`) |
| `customers` | Kunden (Kundennummer eindeutig, Rabatt %, Preisgruppe, Betreuer, Hash, `must_change`) |
| `sessions` | Sitzungen (Token, Art, Ablauf; Kunde 14 Tage, Mitarbeiter 12 Std.) |
| `products` | Produktkopf: Status (`entwurf`/`live`/`archiviert`), `published_version`, **`draft`** (JSON des Entwurfs), `live_from`, Sortierung |
| `product_versions` | unveränderliche freigegebene Definitionen (`product_id`, `version`, `definition`, wer/wann/Notiz) |
| `configurations` | Vorgänge: `id` (K26-00001), Produkt + **Version**, Werte (`vals`), Menge, `summary` (Stückliste/Nummern/Preise zum Zeitpunkt der Speicherung), Status, Kontakt (Gast), Bearbeiter, Quelle, Vorschaubild |
| `config_events` | Verlauf: Statuswechsel, Nachrichten (öffentlich) und Notizen (intern) |
| `product_numbers` | Register aller vergebenen Endproduktnummern mit kanonischer Auswahl |
| `assets` | Uploads (SHA-256 gegen Dubletten, Art, Datei) |
| `audit` | Protokoll (wer, was, Objekt, Details) |
| `settings` | Firma, Bereiche, SAP-Angaben, Texte, zentrale **Preisliste** (`priceList`) |
| `imports` | Importverlauf |
| `counters` | fortlaufende Nummern (Vorgänge je Jahr) |

Migrationen: `SCHEMA[]` in `db.js` – jede neue Version wird als weiterer Eintrag angehängt und beim Start automatisch ausgeführt (`meta.schema`).

**Version eines Vorgangs:** Beim Speichern rechnet der Server die Konfiguration mit der **aktuell freigegebenen Version** neu (Werte, Stückliste, Preise, Nummer) und speichert die Versionsnummer. Spätere Freigaben verändern bestehende Vorgänge nicht.

---

## 3. Produktdefinition (Schema)

Eine Produktdefinition ist ein JSON-Objekt. Der Editor bearbeitet genau dieses Objekt, für die Pflege ist also kein Code nötig. Minimalbeispiel:

```json
{
  "schema": 1,
  "id": "werkzeugschrank-wsk",
  "name": "Werkzeugschrank WSK",
  "family": "betrieb",
  "category": "Werkstatt- & Materialschränke",
  "tagline": "…", "description": "…", "brand": "SCHÄFER Betriebseinrichtungen",
  "dataStatus": "katalog",
  "facts": [{ "label": "Belastung je Fachboden", "value": "100 kg" }],
  "sources": [{ "title": "SAP-Materialliste", "date": "2026-10-06" }],
  "images": ["/media/abc123"],
  "groups": [{ "id": "masse", "name": "Maße" }, { "id": "farbe", "name": "Farbe" }, { "id": "ausstattung", "name": "Ausstattung" }],
  "characteristics": [
    { "id": "breite", "name": "Breite", "group": "masse", "type": "choice", "display": "buttons", "sapName": "WSK_BREITE",
      "values": [{ "id": "800", "name": "800 mm", "code": "08", "sap": "800" }, { "id": "1000", "name": "1.000 mm", "code": "10", "sap": "1000" }],
      "default": "800" },
    { "id": "farbe", "name": "Farbe", "group": "farbe", "display": "swatches",
      "values": [{ "id": "020", "name": "Lichtgrau", "korpus": "7035", "front": "7035", "sap": "020" },
                 { "id": "120", "name": "Lichtgrau / Anthrazit", "korpus": "7035", "front": "7016", "sap": "120" }] },
    { "id": "zusatzboeden", "name": "Zusätzliche Fachböden", "group": "ausstattung", "type": "quantity", "min": 0, "max": 6, "default": 0, "display": "stepper" },
    { "id": "inhalt", "name": "Beispiel-Inhalt", "scene": true, "values": [{ "id": "leer", "name": "leer", "model": "none" }, { "id": "werkzeug", "name": "Werkzeug", "model": "werkzeug" }] }
  ],
  "rules": [
    { "when": [{ "c": "breite", "in": ["800"] }], "then": { "c": "zusatzboeden", "max": 4 }, "message": "Bei 800 mm Breite höchstens 4 Zusatzböden." }
  ],
  "positions": [
    { "id": "grundartikel", "role": "main", "name": "Werkzeugschrank WSK", "group": "Grundartikel", "qty": 1, "keys": ["breite", "farbe"], "restrict": true,
      "rows": [{ "v": { "breite": "800", "farbe": "020" }, "sap": "BSP100100", "shop": "", "text": "WSK 800 Lichtgrau", "price": 289 }] },
    { "id": "fachboden", "name": "Zusätzlicher Fachboden", "group": "Zubehör", "qty": "{zusatzboeden}", "when": [{ "c": "zusatzboeden", "min": 1 }],
      "keys": ["breite"], "rows": [{ "v": { "breite": "800" }, "sap": "BSP200800", "text": "Fachboden 800", "price": 39 }] }
  ],
  "presets": [{ "id": "standard", "name": "Standard", "description": "…", "values": { "breite": "1000" } }],
  "pricing": { "currency": "EUR", "vat": 0.19, "source": "SAP-Preisliste 2027" },
  "numbering": { "prefix": "WSK", "typeKeyOrder": ["breite", "farbe"] },
  "model": { "type": "builder", "builder": "cabinet",
    "params": { "width": "{breite}", "height": 1950, "depth": 500, "bodyColor": "{farbe.korpus}", "frontColor": "{farbe.front}", "shelves": "4 + {zusatzboeden}", "contents": "{inhalt.model}" } }
}
```

### 3.1 Auswahlmöglichkeiten (`characteristics[]`)

| Feld | Bedeutung |
|---|---|
| `id` | interne Kennung (fest) |
| `name`, `help` | Text für Kunden |
| `group` | Kategorie (`groups[].id`) |
| `type` | `choice` (Standard), `quantity` (Zahl mit `min`/`max`/`step`/`unit`/`code`), `text` (Freitext, `maxLength`) |
| `display` | `buttons`, `cards`, `swatches`, `select`, `toggle`, `stepper`, `slider` |
| `values[]` | `{ id, name, code, sap, description, image, ral, …Zusatzwerte }` – Zusatzwerte sind beliebige Schlüssel (z. B. `korpus`, `front`, `fb`, `qty`, `model`) |
| `default` | Voreinstellung (sonst erster Wert) |
| `showIf` | Bedingungen, unter denen die Frage sichtbar ist |
| `sapName` | SAP-Merkmalsname (für CSV/IDoc) |
| `affectsNumber: false` | geht nicht in die Endproduktnummer ein (z. B. Arbeitshöhe) |
| `scene: true` | nur Darstellung (keine Stückliste, keine Nummer) |
| `liveAnim` | Änderung wird als Animation statt Neuaufbau dargestellt (z. B. `hoehe` am Tisch) |

Ausgeblendete Fragen fallen auf ihren **neutralen Wert** zurück (`ohne`/`nein`/`0`/erster Wert), damit keine unsichtbare Auswahl in der Stückliste landet.

### 3.2 Bedingungen

`{ "c": "merkmal", "in": [...] }` · `{ "c", "notIn": [...] }` · `{ "c", "min": n }` · `{ "c", "max": n }` · `{ "c", "filled": true }`. Eine Liste von Bedingungen gilt, wenn **alle** erfüllt sind. „Oder“ innerhalb eines Merkmals: mehrere Werte in `in`.

### 3.3 Regeln

`{ "when": [Bedingungen], "then": Wirkung | [Wirkungen], "message": "Begründung", "enabled": true }`

| Wirkung | Bedeutung |
|---|---|
| `{ "c", "only": [...] }` | nur diese Werte erlaubt |
| `{ "c", "not": [...] }` | diese Werte gesperrt |
| `{ "c", "set": v }` | Wert festgelegt (übrige gesperrt) |
| `{ "c", "hide": true }` | Frage ausblenden (neutraler Wert) |
| `{ "c", "max": n }`, `{ "c", "min": n }` | Grenzen für Anzahlen |

### 3.4 Positionen (Stückliste)

| Feld | Bedeutung |
|---|---|
| `role: "main"` | Grundartikel (genau eine Position) |
| `keys` | Merkmale, die die Zeile bestimmen |
| `rows[]` | `{ v: {merkmal: wert | [werte] | "*"}, sap, shop, text, price, weight }` – erste passende Zeile gilt |
| `restrict` | (nur main) nur Kombinationen aus der Tabelle erlauben (Standard `true`) |
| `qty` | Zahl oder Vorlage: `"{zusatzboeden}"`, `"{seitenblende.qty}"`, `"{schubladen.n} * {schubladenanzahl}"` |
| `when` | Bedingungen, unter denen die Position in die Stückliste kommt |
| `missing: "ignore"` | fehlende Zeile nicht als Lücke melden |

**Vorlagen (`{…}`):** `{merkmal}` = gewählter Wert, `{merkmal.attr}` = Zusatzwert des gewählten Werts, `{merkmal.name}` = Anzeigename. Rechnungen (`+ - * /`, Klammern) werden mit einem eigenen sicheren Parser ausgewertet (`calc()`, ohne `eval`, CSP-konform).

**Preis einer Zeile:** zentrale Preisliste (`settings.priceList[sap]`) vor Zeilenpreis; danach Kundenrabatt; leer = „auf Anfrage“.

### 3.5 Darstellung (`model`)

| `type` | Felder |
|---|---|
| `builder` | `builder`: `cabinet` · `locker` · `workbench` · `container` · `sheet`; `params`: je Einstellung fester Wert oder Vorlage (Liste in `shared/builders-meta.js`) |
| `glb` | `url`, `scale`, `rotateY`, `nodes: [{ name, showIf }]`, `materials: [{ name, colorFrom }]`; Animationen aus der GLB-Datei werden als Schalter angeboten |
| `images` | `images: [{ url, when }]` – erstes passendes Bild; sonst Bild am gewählten Wert (`values[].image`); sonst `images[0]` des Produkts |
| `none` / `external` | ohne Darstellung / externer Konfigurator (`externalUrl`) |

### 3.6 Nummern (`numbering`)

`prefix` (Endproduktnummer), `typeKeyPrefix`, `typeKeyOrder` (Reihenfolge der Codes im Typenschlüssel) oder `typeKey` (freie Vorlage).

---

## 4. Regel-Engine (`shared/engine.js`)

`evaluate(def, eingabe, { pinned, priceList, discount })` → `{ values, state, adjustments, valid, problems, bom, numbers }`

1. **Normalisieren:** unbekannte Werte → Voreinstellung; Anzahlen auf `min`/`max`/`step`; Text kürzen.
2. **Fixpunkt-Iteration** (max. 16 Durchläufe):
   - `computeState`: aktive Regeln und Sichtbarkeitsbedingungen anwenden → je Merkmal erlaubte Werte mit Begründung, Grenzen, ausgeblendet. Zusätzlich die **Artikeltabelle**: Ein Wert ist nur erlaubt, wenn es mit den übrigen Werten eine passende Zeile gibt.
   - Verletzte Regeln auflösen: ausgeblendet → neutraler Wert; gesperrt → Voreinstellung bzw. **nächstgelegener erlaubter Wert** in Listenreihenfolge (z. B. nächste Breite).
   - **Festgehaltene Auswahl (`pinned`)**: Hat die Person gerade einen Wert gewählt, der eine Regel verletzt, bleibt dieser Wert stehen und die **auslösende Bedingung** wird gelöst (anderes Merkmal wird angepasst).
   - Danach Artikeltabelle: Passt keine Zeile, wird die nächstgelegene gültige Zeile gewählt. Merkmale, die in Regelbedingungen vorkommen („treibende“ Merkmale), bleiben möglichst stehen.
3. **Stückliste** (`computeBom`), **Nummern** (`computeNumbers`).

`feasibility(def, werte, merkmal, neuerWert)` liefert für den Konfigurator, was sich bei einer gesperrten Wahl ändern würde (Änderungen, hinzukommende/entfallende Positionen, Preisdifferenz).

`validateDefinition(def)` prüft: Pflichtangaben, doppelte Kennungen, Verweise (Regeln, Artikelzeilen, Vorlagen) auf unbekannte Merkmale/Werte, Voreinstellung ohne Grundartikel, Zeilen ohne SAP-Nummer/Preis, Regeln ohne Wirkung, Vorlagen, die durch Regeln verändert werden, **300 Zufallskonfigurationen**. Ergebnis mit Stufen `fehler` (sperrt Freigabe), `warnung`, `hinweis` und dem Editor-Bereich.

---

## 5. Endproduktnummer

```
kanonisch = produktId | merkmal=wert; …   (sortiert nach Definition; ohne ausgeblendete, scene- und affectsNumber:false-Merkmale)
hash      = SHA-256(kanonisch) → erste 40 Bit
rumpf     = 8 Zeichen Crockford-Base32 (0-9, A-Z ohne I L O U)
prüf      = Damm-Prüfzeichen über GF(32): x ← 2·x ⊕ wert (für jedes Zeichen), prüf = B32[2·x]   (Multiplikation modulo x⁵+x²+1)
nummer    = PRÄFIX-RUMPF-PRÜF            z. B. FS-0R53YMAW-9
```

- Ist die Stückliste genau **ein Grundartikel mit Menge 1**, ist die Endproduktnummer die **SAP-Nummer** (sonst Shop-Nummer) dieses Artikels.
- Das Prüfzeichen erkennt **jeden** einzelnen Zeichenfehler und **jeden** Zahlendreher benachbarter Zeichen (die Quasigruppe ist total antisymmetrisch; per Test vollständig nachgeprüft). `checkEndNumber()` akzeptiert Klein-/Großschreibung und liest O/I/L als 0/1.
- 40 Bit ≈ 1,1 Billionen Nummern je Präfix. Wegen des Geburtstagsproblems sind Kollisionen bei vielen Varianten möglich. Das Register prüft die vollständige kanonische Konfiguration; bei einer Kollision erzeugt es eine längere Referenz (80, 120, … Bit) mit neu berechnetem Prüfzeichen und prüft erneut. Bereits registrierte Referenzen bleiben stabil. Diese Referenzen sind keine automatisch angelegten SAP-Materialstämme.
- **Typenschlüssel:** Präfix + Codes der Werte in `typeKeyOrder`, z. B. `FS 1055 520 1950 VB 120`.

---


## 5a. Konfigurator (Oberfläche)

Der Konfigurator ist **1:1 der Rack-Konfigurator** (Design, Seitenaufbau, Bedienung, 3D-Bühne) – nur die Inhalte kommen aus den Produktdefinitionen der Plattform und Anmeldung, Speichern und Anfragen laufen über die Plattform. Die Quelltexte liegen wie beim Rack in nummerierten Bausteinen; `tools/build-konfigurator.mjs` fügt sie zu **`public/konfigurator.html`** zusammen (ein Modul; der Server baut automatisch neu, sobald eine Quelle neuer ist).

| Baustein | Inhalt | Rack-Gegenstück |
|---|---|---|
| `00-head.html` | Seitengerüst, Designsystem (CSS), Startprüfung (WebGL 2) | `00-head.html` |
| `05-imports.js` | Three.js, Regel-Engine, 3D-Baukästen | Import-Block in `build2.sh` |
| `10-product.js` | Brücke zur Produktdefinition: Laden, Auswertung (`evaluate`), Stückliste, Nummern, Prüfbericht, Kategorien, Link-Code | `10-catalog`, `11-products`, `12-rules`, `20-engine` |
| `30-gfx.js` | Qualitätsstufen, Hilfsmaterialien; Produktmaterialien aus `assets/js/kit.js` | `30-gfx` |
| `40-stage.js` | Bühne: Live-Bild + geglättetes Standbild, feste Positionen (Perspektive, Front, Innenraum, Detailansichten der Baukästen, Seite, oben, Rückseite), Kameraflüge, Türen/Schubladen als gedämpfte Federn, Bemaßung, Exporte, Kontextverlust | `40-stage` |
| `45-previews.js` | 3D-Freisteller je Option/Vorlage (eigener kleiner Grafikkontext) | `45-previews` |
| `70-ui-core.js` | Zustand, Verlauf, 3D-Abgleich, Kopf, Kategorienkarten, Preis, Zusammenfassung am Seitenende | `70-ui-core` |
| `72-ui-pages.js` | Meldungen, Prüfbericht, Produktwelt, Meine Konfigurationen, Export, PDF, Zeichnung | `72-ui-pages` |
| `73-ui-shell.js` | Galerie/feste Positionen, freie 3D-Ansicht, Suche, Empfehlungen, Produktwechsel, Vergleich, Code, Szene, Zusammenfassung | `73-ui-shell` |
| `74-ui-options.js` | Machbarkeit („Ihre Konfiguration wird angepasst“), Kacheln, Zeilen, Chips, Farbfelder, Info-Blatt | `74-ui-options` |
| `75-account.js` | Anmeldung (Kundennummer), Speichern, Übermitteln, Gast-Anfrage, Vorgang anlegen (Mitarbeitende) | `60-projects` (dort lokal) |
| `78-motion.js`, `79-boot.js` | Bewegung; Ereignisse, Tastatur, Start | `78-motion`, `79-boot` |

**Darstellung je Merkmal** (`74-ui-options.js`): `display: 'swatches'` → Farbfelder, `'cards'` → Kacheln mit 3D-Freisteller, `'select'` bzw. mehr als 8 Werte → Zeilen, `'toggle'` bzw. ja/nein → Schalterzeile, sonst Chips; `type: 'quantity'` → Zähler, `'text'` → Eingabefeld. Merkmale mit `headline: true` stehen unter dem Titel (sonst die Farben). Kategorien = `groups` der Definition; `group.view` legt die feste Position fest, die beim Scrollen zur Kategorie gezeigt wird (sonst nach Namen geraten).

**Aufruf:** `/konfigurator?p=<produkt>` · `&vorlage=<id>` · `&vorgang=<K26-…>` (gespeicherte Konfiguration bzw. Vorgang) · `&nr=<Endproduktnummer>` · `&entwurf=1` (Entwurfsvorschau, nur Mitarbeitende) · `#cfg=<Code>` (geteilter Link) · `?embed=1` (ohne Kopf-/Fußzeile). Ohne `p` öffnet die Produktwelt des Konfigurators. Ohne Anmeldung wird die Auswahl je Produkt im Browser zwischengespeichert (`localStorage`, `skp:entwurf:<produkt>`); Standbilder liegen in IndexedDB `skp-standbilder` (nach Änderungen an Kamera, Licht oder Baukästen `SHOT_VERSION` in `73-ui-shell.js` erhöhen).

## 6. Schnittstellen (HTTP/JSON)

Alle verändernden Aufrufe (`POST/PUT/DELETE`) brauchen den Kopf **`X-SKP: 1`**. Bei gesetztem `Origin` muss er zum Host passen (CSRF-Schutz). Antworten bei Fehlern: `{ "fehler": "Klartext", "details": … }` mit HTTP-Status.

### Öffentlich / Kunde

| Methode | Pfad | Zweck |
|---|---|---|
| POST | `/api/auth/kunde` | `{ kundennummer, passwort }` |
| POST | `/api/auth/mitarbeiter` | `{ benutzer, passwort }` |
| POST | `/api/auth/abmelden` | |
| GET | `/api/auth/ich` | aktuelle Person |
| POST | `/api/auth/passwort` | `{ alt, neu }` |
| GET | `/api/katalog` | Live-Produkte (für Mitarbeitende auch Entwürfe) mit Kennwerten, Vorlagen, Quellen und „ab“-Preis (günstigster Grundartikel) |
| GET | `/api/produkt/:id` | freigegebene Definition, Preisliste, Rabatt, Texte; `?entwurf=1` (nur Mitarbeitende) |
| POST | `/api/nummer` | Konfigurationscode: Endproduktnummer zu `{ productId, values }` registrieren |
| GET | `/api/nummer/:nr` | registrierte Endproduktnummer → `{ productId, values }` (Konfiguration wieder öffnen) |
| GET/POST | `/api/meine/konfigurationen` | Liste / speichern (`{ productId, values, title, quantity, kommentar, thumb, submit }`) |
| GET/DELETE | `/api/meine/konfigurationen/:id` | ansehen / löschen (nur Entwurf) |
| POST | `/api/meine/konfigurationen/:id/uebermitteln` · `/nachricht` · `/kopieren` | |
| POST | `/api/anfrage` | Gast-Anfrage `{ productId, values, kontakt:{name,email,…}, einwilligung, website(Honigtopf) }` |
| POST | `/api/rack-anfrage` | Anfrage aus dem Rack-Konfigurator |
| GET | `/api/konfigurationen/:id/export?format=json\|csv\|xlsx\|idoc` | Export (Eigentümer oder Mitarbeitende) |
| GET | `/api/status` | Lebenszeichen für die Überwachung |

### Mitarbeiterbereich (`/api/intern/…`, Rolle nötig)

| Pfad | Zweck |
|---|---|
| `uebersicht` | Zähler, neue/meine Vorgänge |
| `kunden`, `kunden/:id`, `kunden/:id/zugangscode` | Kunden (Liste mit `?suche`, anlegen → `zugangscode`, ändern, neuer Code) |
| `konfigurationen`, `konfigurationen/:id`, `…/nachricht` | Vorgänge (Filter `status`, `produkt`, `kunde`, `meine`, `suche`, `format=xlsx`); ändern (`values`, `status`, `statusText`, `bearbeiterId`, `customerId`, `internNotiz`); Nachricht/Notiz/Rückfrage; anlegen für Kunden |
| `produkte`, `produkte/:id` | Liste; Entwurf + Versionen + Prüfbericht; anlegen (`vorlage` `schrank`/`bilder`/`leer` oder `kopieVon`); Entwurf speichern (`PUT { definition }`) |
| `produkte/:id/pruefen` · `/testen` · `/freigeben` · `/verwerfen` · `/zurueckholen` · `/status` · `/version/:v` | Prüfung, Stichprobe, Freigabe (`notiz`, `liveAb`), Entwurf verwerfen, Version als Entwurf, Sichtbarkeit/Sortierung, Versionsinhalt |
| `import/analyse` (Rohdaten, `?name=`) · `import/anwenden` · `import/verlauf` · `DELETE preisliste` | SAP-Import |
| `medien` (Rohdaten, `?name=&produkt=`), `medien/:id` | Uploads |
| `benutzer`, `benutzer/:id`, `ich/einstellungen` | Benutzer, eigene Anzeige |
| `protokoll`, `einstellungen` | |

### Rack-Konfigurator

`/it-racks/*` liefert die bestehende App aus `RACK_DIR`. In deren HTML wird `window.RK_CONFIG = { requestEndpoint: '/api/rack-anfrage' }` eingefügt. Anfragen werden als Vorgang des Produkts `it-rack` gespeichert, bei angemeldeten Kunden mit Kundenzuordnung.

---

## 7. Import

**Analyse** (`importer.analyzeTable`): Kopfzeile erkennen (erste Zeile mit überwiegend Text), je Spalte Rolle vorschlagen – `material` (Material/MATNR/Artikelnummer/Bestellnummer), `text` (Kurztext/Bezeichnung), `price` (Preis/Netto/KBETR/Betrag), `shop`, `weight` (Gewicht/BRGEW), `ignore` (EAN, Währung, Einheit, Warengruppe, Werk, Datum …), sonst `merkmal`, wenn die Spalte wenige verschiedene Werte hat.

**Umsetzung** (`buildProductFromTable`): Merkmalsname ohne Einheit („Breite [mm]“ → „Breite“). Werte: Zahlen aufsteigend (mit „mm“/„kg“ im Namen), Texte in Listenreihenfolge. **„RAL 7035“ → Wert-ID 7035** (passt direkt zum 3D-Farbsystem). Gruppen „Maße“/„Farbe“/„Ausführung“ nach Spaltennamen. Grundartikel = eine Zeile je Material. Bei gewähltem Baukasten werden Breite/Höhe/Tiefe/Farbe/Böden automatisch verbunden.

**Modi:** `neu` · `ergaenzen` (neue Werte/Zeilen, vorhandene Zeilen aktualisieren) · `ersetzen` · `preise` (je Produkt, über Materialnummer) · `merkmale` (Merkmal; Wert; Bezeichnung) · `preisliste` (zentral, sofort wirksam; ergänzen oder ersetzen).

**Formate:** XLSX (erstes Blatt, Inline- und Shared-Strings), CSV mit `;`, `,` oder Tab, UTF-8 (mit/ohne BOM) oder Windows-1252. Zahlen deutsch oder englisch formatiert.

---

## 8. Export

| Format | Inhalt |
|---|---|
| JSON | `vorgang`, `kunde`, `produkt` (inkl. Version), `nummern` (Endproduktnummer, Basisartikel, Typenschlüssel, Konfigurationsschlüssel, Katalogartikel ja/nein), `merkmale` (Gruppe, Bezeichnung, SAP-Merkmal, Wert, Code), `stueckliste` (Position, Material, Materialquelle SAS/Shop, Shop-Nr., Text, Menge, Preise, Gruppe, Rolle), `preise` |
| SAP-CSV | Semikolon, UTF-8 mit BOM: Kopf (Vorgang, Kunde, Endproduktnummer), Positionen, Merkmalsbewertung |
| XLSX | Blätter „Übersicht“, „Stückliste“, „Merkmale“ |
| IDoc ORDERS05 (XML) | EDI_DC40 (Absender/Empfänger aus Einstellungen), E1EDK01, E1EDK14 (Auftragsart 012, VKORG 008, VTWEG 007, SPART 006), E1EDKA1 (AG), E1EDK02, E1EDP01/E1EDP19/E1EDPT1 je Position, E1CUCFG/E1CUINS/E1CUVAL (Merkmalsbewertung des Grundartikels) |

---

## 9. Sicherheit

- **Passwörter:** scrypt (N=16384, r=8, p=1, 16 Byte Salt). Mindestens 10 Zeichen. Erstanmeldung erzwingt eigenes Passwort.
- **Fehlversuche:** 6 Fehlversuche in 10 Min. je Konto+IP → 10 Min. Sperre (HTTP 429).
- **Sitzungen:** zufälliges Token, serverseitig gespeichert, Cookie `skp_session` (HttpOnly, SameSite=Lax, Secure hinter HTTPS).
- **CSRF:** Pflicht-Kopf `X-SKP` + Origin-Prüfung für alle verändernden Aufrufe.
- **CSP:** `default-src 'self'`, kein `unsafe-eval` (Formeln über eigenen Parser), Bilder `self data: blob:`, `frame-ancestors 'self'`. Weitere Header: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
- **Rechte:** jede `/api/intern`-Route prüft die Rolle (`requireStaff(user, recht)`). Kunden sehen nur eigene Vorgänge. Interne Notizen werden nie an Kunden ausgeliefert.
- **Uploads:** Endung auf Liste, GLB-Signatur, SVG ohne Skripte, Größenlimit (Bilder 20 MB, GLB 80 MB), Auslieferung mit festem MIME-Typ.
- **Preise/Nummern:** werden beim Speichern serverseitig neu berechnet (Clientwerte werden nicht übernommen).

---

## 10. Betrieb

### 10.1 Installation (Linux)

```bash
sudo useradd --system --home /opt/skp skp
sudo mkdir -p /opt/skp /var/lib/skp && sudo chown skp /var/lib/skp
# Programmordner nach /opt/skp/app kopieren (und Rack-Konfigurator nach /opt/skp/rack)
node --version   # ≥ 22.13
```

`/etc/systemd/system/skp.service`
```ini
[Unit]
Description=SCHAEFER Konfigurator-Plattform
After=network.target

[Service]
User=skp
WorkingDirectory=/opt/skp/app
Environment=PORT=5180 DATA_DIR=/var/lib/skp SECURE_COOKIES=1 RACK_DIR=/opt/skp/rack
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning server/index.js
Restart=always
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/var/lib/skp

[Install]
WantedBy=multi-user.target
```

nginx (Ausschnitt)
```nginx
server {
  listen 443 ssl http2;
  server_name konfigurator.example.de;
  client_max_body_size 90m;              # GLB-Uploads
  location / {
    proxy_pass http://127.0.0.1:5180;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
  }
}
```

### 10.2 Erster Start für den Produktivbetrieb

1. `data/seed/demo-zugaenge.json` leeren bzw. durch ein Admin-Konto ersetzen (`mitarbeiter: [{ benutzer, name, rolle: "admin", passwort }]`, `kunden: []`, `beispielvorgaenge: []`).
2. Leeres `DATA_DIR` → Start → Datenbank wird angelegt und mit den Produkten befüllt.
3. Als Admin anmelden, eigenes Passwort setzen, Kollegen anlegen, Einstellungen (Firma, SAP) pflegen.
4. Die Seed-Datei mit dem Startpasswort danach wieder leeren.

### 10.3 Sicherung und Wiederherstellung

- `npm run backup` (bzw. per cron täglich: `0 2 * * * cd /opt/skp/app && DATA_DIR=/var/lib/skp BACKUP_DIR=/var/backups/skp npm run backup`).
  Erzeugt eine konsistente Datenbankkopie (`VACUUM INTO`, auch im laufenden Betrieb), kopiert `uploads/` und schreibt `INHALT.json` mit Zählerständen. Alte Sicherungen werden nach `BACKUP_KEEP_DAYS` gelöscht.
- **Wiederherstellen:** Dienst stoppen → `plattform.sqlite` und `uploads/` aus dem Sicherungsordner nach `DATA_DIR` kopieren (vorhandene `-wal`/`-shm`-Dateien löschen) → Dienst starten → `npm run smoke` (gegen eine Testinstanz) bzw. Stichprobe im Browser.

### 10.4 Update

1. Neue Version in einen neuen Ordner legen.
2. `npm test` ausführen.
3. Testinstanz mit Kopie der Daten starten, dort `BASE=http://localhost:5181 npm run smoke`.
4. Dienst auf den neuen Ordner umstellen und neu starten. Schema-Migrationen laufen automatisch.

### 10.5 Überwachung

`GET /api/status` → `{ ok, zeit, version }`. Fehler werden auf stderr protokolliert (systemd-Journal).

---

## 11. Erweitern

### Neuer 3D-Baukasten (Entwicklung)

1. `shared/builders-meta.js`: Eintrag in `BUILDERS` mit `id`, `name`, `description`, `params` (Typen `mm`, `number`, `enum`, `bool`, `ral`).
2. `public/assets/js/builders/<name>.js`: `export function build<Name>(params)` → `THREE.Group`. Bausteine aus `kit.js` verwenden (`powder(ral)`, `M.zinc`, `rbox`, `perforated` …). Optional `group.userData`: `dims` (Maßlinien), `views` (eigene Ansichten), `anims` (`{ id: { label, set(v), openWithView } }`), `defaultView`.
3. In `builders/index.js` in `BUILD` eintragen.
4. Ab dann ist der Baukasten im Editor wählbar. Die Pflege aller Produkte damit erfolgt ohne Code.

### Neue Rolle oder Rechte

`server/lib/auth.js` → `ROLES`. Rechte: `kunden`, `konfigurationen`, `produkte`, `freigabe`, `import`, `medien`, `benutzer`, `einstellungen`, `protokoll`.

### Neue Exportformate / SAP online

`server/lib/exporters.js` (Datei) bzw. ein neues Modul `server/lib/sap.js` für OData/BAPI. Eingehängt wird es in `changeStatus` (z. B. beim Übermitteln) oder als eigener Knopf im Vorgang.

---

## 12. Tests

- `tests/engine.test.mjs` (12 Tests): Hashfunktion, AST-Regeln (EL-Farbe, Boden/Platten), Stückliste mit Mengen, Endproduktnummer stabil/eindeutig, **Prüfzeichen gegen alle Einzelfehler und Zahlendreher**, Katalogartikel = SAP-Nummer, FS-Tabellenbeschränkung, Machbarkeit, alle Seed-Produkte valide (Live ohne Fehler), Modellparameter mit Formeln, Spind-Regel.
- `tools/smoke-test.mjs` (30 Prüfungen): Katalog, Sichtbarkeit von Entwürfen, Zugriffsschutz, CSRF, Kundenanmeldung, Rabatt, Speichern/Übermitteln, Mitarbeiter-Workflow (Zuweisen, Rückfrage, interne Notiz unsichtbar, Status), alle Exporte, fremder Export gesperrt, Freigabesperre bei Fehlern, Import-Analyse.
