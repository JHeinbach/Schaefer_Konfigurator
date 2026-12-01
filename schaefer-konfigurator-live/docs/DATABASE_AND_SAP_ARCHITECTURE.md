# Datenbank- und SAP-Architektur – SCHÄFER Konfigurator Live

Stand: 14.10.2026 · Schema-Version `0002` · gilt für den Ordner `schaefer-konfigurator-live/`

Dieses Dokument beschreibt das Datenbankschema, die JSONB-Strukturen, die Regel-Engine, die SAP-Vorbereitung und die Einrichtung (Supabase, später eigener SCHÄFER-Server). Für Arbeitsregeln von Entwicklern und KI-Agenten siehe [`AGENTS.md`](../AGENTS.md).

---

## Inhalt

1. [Überblick und Grundentscheidungen](#1-überblick-und-grundentscheidungen)
2. [Datenfluss](#2-datenfluss)
3. [Tabellen, Beziehungen, Indizes](#3-tabellen-beziehungen-indizes)
4. [Codes (Aufzählungen)](#4-codes-aufzählungen)
5. [JSONB-Strukturen mit Beispielen](#5-jsonb-strukturen-mit-beispielen)
6. [Regel-Engine und Kompatibilitätsregeln](#6-regel-engine-und-kompatibilitätsregeln)
7. [Preise, Rabatt, Rundung](#7-preise-rabatt-rundung)
8. [Angebote speichern: `save_quote_atomic`](#8-angebote-speichern-save_quote_atomic)
9. [SAP-Vorbereitung](#9-sap-vorbereitung)
10. [Sicherheit und Row Level Security](#10-sicherheit-und-row-level-security)
11. [Einrichtung Schritt für Schritt (Supabase)](#11-einrichtung-schritt-für-schritt-supabase)
12. [Umzug auf einen eigenen SCHÄFER-Server](#12-umzug-auf-einen-eigenen-schäfer-server)
13. [Upgrade einer bestehenden Live-Datenbank](#13-upgrade-einer-bestehenden-live-datenbank)
14. [Pflege: Schema ändern, Typen, Startdaten, Tests](#14-pflege-schema-ändern-typen-startdaten-tests)
15. [Abweichungen von der ursprünglichen Vorgabe](#15-abweichungen-von-der-ursprünglichen-vorgabe)

---

## 1. Überblick und Grundentscheidungen

| Thema | Entscheidung | Begründung |
|---|---|---|
| Datenbank | **PostgreSQL** bei Supabase (Projekt `ptjyuuzmysfyryaprtop`, Region West EU/Irland; Frankfurt war geplant, beides EU). Lokal und in Tests PGlite (Postgres als WebAssembly). | Gleiche SQL-Sprache überall; kein Anbieter-Lock-in. |
| Zugriff | **Nur der Node-Server** spricht mit der Datenbank (`pg`, Verbindungsadresse `DATABASE_URL`). Kein `supabase-js`, keine Supabase-Daten-API. | Preise/Regeln werden serverseitig neu gerechnet („dem Browser wird nichts geglaubt“). Umzug = nur andere `DATABASE_URL`. |
| Anmeldung | **Eigene Anmeldung** (scrypt, Sitzungs-Cookies), kein Supabase Auth. | Kundenportal mit Einladungen und Freischaltung durch die Verwaltung; unabhängig von Supabase. |
| Datenmodell Katalog | **SAP-Variantenkonfiguration**: Merkmale/Werte, Regeln „wenn … dann …“, Artikeltabellen (Kombination → Material + Preis). | So sind die Produktdaten aufgebaut; ein reines Bauteil-Modell („A erfordert B“) würde Informationen verlieren. |
| Quelle der Produktdaten | Die **Produktdefinition** (JSON, gepflegt im Produkt-Assistenten) ist versioniert; freigegebene Versionen sind unveränderlich. Daraus erzeugt `catalog_sync_projection()` die abfragbaren Tabellen (`components`, `compatibility_rules`, …). | Eine Regel-Engine für Browser und Server; Angebote rechnen mit „ihrer“ Version; SQL/SAP sehen trotzdem relationale Daten. |
| Geld | `NUMERIC(12,2)` in der Datenbank, ganze Cent in der Engine. Die Datenbank rechnet die Angebotsbeträge. | Keine Gleitkomma-Rundungsfehler; eine verbindliche Rechenstelle. |
| Angebote | Speichern nur über **`save_quote_atomic`**: Kopf (`quotes`) + Positionen (`quote_items`) + Merkmalsbewertung in **einer** Transaktion. | `ui_config_state` (Wiederladen) und Stückliste (SAP) können nie auseinanderlaufen. |
| Typen | TypeScript „einfache Variante“: JSDoc + `tsc --checkJs` (strict) für den Service-Layer, Tabellentypen in `.d.ts`. | Typsicherheit ohne Neubau der Oberfläche. |

## 2. Datenfluss

```mermaid
flowchart LR
  B[Browser: Konfigurator, Kundenportal, Mitarbeiterbereich<br/>shared/engine.js für Live-Vorschau] -->|/api/* JSON, Cookie| A[server/api/*.js<br/>Routen, Rechteprüfung]
  A --> S[server/lib/data/*<br/>Service-Layer]
  S --> E[ruleEngineService → shared/engine.js<br/>Regeln, Stückliste, Preise in Cent]
  S --> D[(PostgreSQL / Supabase<br/>supabase/migrations/0001)]
  D --> F[save_quote_atomic<br/>catalog_sync_projection]
  D --> V[v_sap_quote_export<br/>v_sap_quote_characteristics]
  V --> X[SAP-CSV / IDoc ORDERS05 / später SAP-Schnittstelle]
```

Ablauf „Konfiguration speichern“:

1. Browser sendet Produkt, Auswahl (`values`), Menge – **keine Preise**.
2. `quoteService.save()` lädt die Produktversion, holt den Kundenrabatt und lässt `ruleEngineService` neu rechnen.
3. Endproduktnummer wird registriert (`product_numbers`).
4. `save_quote_atomic(kopf, positionen, merkmale, erwarteteVersion)` schreibt alles in einer Transaktion; die Datenbank rechnet Netto- und Summenbeträge.
5. Verlaufseintrag (`quote_events`).

## 3. Tabellen, Beziehungen, Indizes

Vollständige Definition mit Kommentaren: [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql), Absicherung nach der Supabase-Prüfung in [`0002_security_hardening.sql`](../supabase/migrations/0002_security_hardening.sql). Spalten-Typen für den Code: [`server/lib/data/database.types.d.ts`](../server/lib/data/database.types.d.ts) (ein Test prüft, dass beide übereinstimmen).

```mermaid
erDiagram
  profiles ||--o{ customers : "betreut (assigned_sales_user_id)"
  profiles ||--o{ quotes : "betreut (sales_user_id)"
  customers ||--o{ quotes : "customer_id"
  product_categories ||--o{ products : "category_id"
  products ||--o{ product_versions : "Versionen"
  product_versions ||--o{ quotes : "(product_id, product_version)"
  products ||--o{ product_characteristics : "Projektion"
  product_characteristics ||--o{ product_characteristic_values : ""
  products ||--o{ compatibility_rules : "Projektion"
  products ||--o{ bom_positions : "Projektion"
  bom_positions ||--o{ variant_table_rows : ""
  components ||--o{ variant_table_rows : "component_id"
  quotes ||--o{ quote_items : "Belegpositionen"
  components ||--o{ quote_items : "component_id"
  quotes ||--o{ quote_characteristic_values : "Merkmalsbewertung"
  quotes ||--o{ quote_events : "Verlauf"
  product_numbers ||--o{ quotes : "product_number"
```

### Personen

| Tabelle | Zweck | Wichtige Spalten |
|---|---|---|
| `profiles` | Mitarbeiterkonten | `role` (ADMIN, SALES, PRODUCT, TECHNICIAN), `account_status` (PENDING, ACTIVE, LOCKED), `is_active` (abgeleitet), `sap_sales_person_code` (unique), `password_hash` |
| `customers` | Kunden mit fester Betreuung | `sap_debitor_id` (unique, „Kundennummer“), `company_name`, `contact_first_name`/`contact_last_name`, `billing_address` (JSONB), `discount_percent` NUMERIC(5,2) 0–60, `assigned_sales_user_id` (NULL = gemeinsamer Eingang), `portal_status`, `portal_password_hash` |

### Anmeldung

`sessions` (nur SHA-256 des Cookies), `auth_tokens` (Einladung/Passwort-Link, optional mit `quote_id`), `auth_throttle` (Drossel). Je Zeile genau eine Person: `profile_id` **oder** `customer_id` (CHECK).

### Produkte und Katalog

| Tabelle | Zweck |
|---|---|
| `product_categories` | Katalogkategorien (z. B. „Spinde & Garderobe“), aus `definition.category` |
| `products` | Produkt mit Arbeitsstand `draft` (JSONB), `status` (DRAFT/LIVE/ARCHIVED), `published_version` |
| `product_versions` | Freigegebene Definitionen – **unveränderlich** (Trigger) |
| `components` | Materialstamm: `sku`, `sap_material_nr`, `shop_article_nr`, `base_price` (NULL = auf Anfrage), `specs`, `is_active` |
| `product_characteristics` / `product_characteristic_values` | Merkmale (SAP-Merkmal `sap_characteristic`) und Werte (`code` = SAP-Wert) |
| `compatibility_rules` | Regeln je Produkt (`rule_type`, `condition_payload`, `error_message`) |
| `bom_positions` / `variant_table_rows` | Stücklistenpositionen und Artikeltabellen (Kombination → `component_id`, `list_price`) |

Die Projektionstabellen (`components` bis `variant_table_rows`) sind durch Trigger **schreibgeschützt**; nur `catalog_sync_projection(produkt)` schreibt sie (setzt `konfigurator.catalog_sync = on` für die Transaktion).

### Angebote

| Tabelle | Zweck |
|---|---|
| `quotes` | Belegkopf: `quote_number` (K26-4837291, zufällig seit 0019; ältere K26-00001), `version`, `status`, `ui_config_state`, `calculation_snapshot`, `quantity`, Summen (`subtotal_net`, `discount_total`, `total_net`, `total_gross`), `prices_complete`, SAP-Felder |
| `quote_items` | Belegpositionen 10, 20, 30 … mit eingefrorenen Preisen (`unit_price_snapshot`), Material-Schnappschüssen und `component_id` |
| `quote_characteristic_values` | Merkmalsbewertung je Beleg (SAP E1CUVAL) |
| `quote_events` | Verlauf: Nachrichten, Notizen (`is_internal`), Statuswechsel |
| `product_numbers` | Endproduktnummern (gleiche Auswahl → gleiche Nummer) |

### Infrastruktur

`assets` (Bilder/GLB, Dateien im Blob-Speicher), `audit_log`, `settings`, `counters` (laufende Vorgangsnummer je Jahr), `schema_migrations`.

### Indizes

- B-Tree auf **alle Fremdschlüssel** und Suchspalten: `components(sap_material_nr)`, `components(shop_article_nr)`, `customers.sap_debitor_id` (unique), `quotes.quote_number` (unique), `quotes(status)`, `quotes(sap_sync_status)` (partiell), `quotes(updated_at DESC)`, `quote_items(sap_material_nr_snapshot)`, `quote_characteristic_values(sap_characteristic, value_code)`.
- GIN auf JSONB: `components.specs`, `product_versions.definition` (jsonb_path_ops), `product_characteristic_values.specs`, `compatibility_rules.condition_payload`, `variant_table_rows.characteristic_values`, `quotes.ui_config_state` (jsonb_path_ops).

### Funktionen

| Funktion | Zweck |
|---|---|
| `save_quote_atomic(kopf, positionen, merkmale, erwarteteVersion)` | Angebot atomar speichern (Abschnitt 8) |
| `quote_replace_items(quote, positionen, merkmale)` / `quote_recalculate_totals(quote)` | Bausteine von `save_quote_atomic` (auch vom Upgrade genutzt) |
| `catalog_sync_projection(produkt)` | Katalog-Projektion aus der veröffentlichten Version neu aufbauen |
| `next_quote_number()` | Vorgangsnummer `K<JJ>-<7 Ziffern>`, zufällig (seit 0019; vorher laufend `K<JJ>-<5 Stellen>`) – verrät keine Anzahl, lässt sich nicht weiterzählen |
| Trigger | `set_updated_at`, `guard_catalog_projection`, `guard_product_version_immutable`, `guard_quote_update`, `guard_quote_children` |

## 4. Codes (Aufzählungen)

Die Datenbank verwendet englische Großbuchstaben-Codes (stabil für SAP). Die JSON-Schnittstelle behält die bisherigen deutschen Codes, damit Browser, Links und Exporte unverändert funktionieren. Übersetzung **ausschließlich** in [`server/lib/data/codes.js`](../server/lib/data/codes.js).

| Bereich | Datenbank → Schnittstelle |
|---|---|
| Rolle | ADMIN→admin, SALES→vertrieb, PRODUCT→produkt, TECHNICIAN→technik |
| Kontostatus | PENDING→wartet, ACTIVE→aktiv, LOCKED→gesperrt |
| Portalstatus | NONE→ohne, INVITED→eingeladen, ACTIVE→aktiv, LOCKED→gesperrt |
| Vorgangsstatus | DRAFT→entwurf, SUBMITTED→uebermittelt, IN_REVIEW→in_bearbeitung, CLARIFICATION→rueckfrage, VALIDATED→geprueft, SENT→angebot, ACCEPTED→bestellt, REJECTED→abgelehnt, ARCHIVED→archiviert |
| Herkunft Vorgang | CUSTOMER→kunde, SALES→vertrieb, GUEST→gast |
| SAP-Status | NOT_SYNCED, READY_FOR_SAP, SYNCED, SYNC_ERROR (nur Datenbank) |

**Abgeschlossen (inhaltlich gesperrt):** SENT, ACCEPTED, REJECTED, ARCHIVED – identisch in `quote_is_locked()` (SQL) und `LOCKED_QUOTE_STATUSES` (JS).

## 5. JSONB-Strukturen mit Beispielen

Alle Beispiele stammen aus der Datenbank nach `seed.sql`. TypeScript-Beschreibung: [`server/lib/data/domain.types.d.ts`](../server/lib/data/domain.types.d.ts).

### `components.specs` (ComponentSpecs)

```json
{ "products": ["spind"], "weight_kg": 35 }
```

### `product_characteristics.metadata` (CharacteristicMetadata)

```json
{ "display": "toggle", "showIf": [{ "c": "orgaset", "in": ["ja"] }] }
```

### `product_characteristic_values.specs` (ValueSpecs) – technische Attribute des Werts

```json
{ "description": "Untergestellte Sitzbank mit Buchenholzleisten – Gesamthöhe 2.120 mm, Tiefe 820 mm." }
```

### `compatibility_rules.condition_payload` (RuleConditionPayload)

```json
{ "when": [{ "c": "front", "in": ["offen"] }],
  "then": [{ "c": "farbe", "only": ["020", "023"] }],
  "rule_index": 0 }
```
Sichtbarkeit (`CONDITIONAL_SPEC`):
```json
{ "showIf": [{ "c": "front", "notIn": ["offen"] }], "then": [{ "c": "schloss", "hide": true }] }
```

### `variant_table_rows.characteristic_values`

```json
{ "tiefe": "520", "breite": "545", "modell": "werkstatt" }
```
`"*"` oder fehlender Schlüssel = beliebig; Liste = einer der Werte.

### `quotes.ui_config_state` (UiConfigState) – öffnet den Vorgang 1:1 im Konfigurator

```json
{ "productId": "fs-serie", "productVersion": 1, "quantity": 2,
  "values": { "modell": "werkstatt", "breite": "545", "tiefe": "520", "hoehe": "1105",
              "front": "sichtfenster", "farbe": "111", "schloss": "zylinder",
              "schubladen": "eco1", "schubladenanzahl": 2, "zusatzboeden": 2, "orgaset": "ja", "abfall": "ja", "…": "…" } }
```

### `quotes.calculation_snapshot` (CalculationSnapshot)

Schlüssel: `productName`, `version`, `rows` (Anzeige), `technicalRows` (inkl. SAP-Merkmal), `bom` (Stückliste der Engine, je Einheit), `numbers`, `adjustments`, `problems`; `definition` **nur** bei Entwurfsprodukten (`product_version` NULL).

```json
{ "numbers": { "endNumber": "FS-22FCP1A5-A", "base": "845600290111",
               "typeKey": "FS 545 520 1105 SF 111 ZFB2 ECO1 N2 OS AS", "isCatalogItem": false,
               "canonical": "fs-serie|abfall=ja;breite=545;…" },
  "bom": { "lines": [{ "pos": "zusatzboden", "role": "option", "shop": "402399", "sap": "",
                       "text": "Fachboden FS 50 kg vz, für 545x520", "qty": 2,
                       "listUnitCents": 3499, "unitCents": 3062, "totalCents": 6124,
                       "variant": { "tiefe": "520", "breite": "545", "modell": "werkstatt" } }],
           "netCents": 75947, "complete": true, "vat": 0.19, "currency": "EUR", "discount": 0.125 } }
```
Verbindlich für Beträge sind **`quote_items` und die Kopfsummen**, nicht der Schnappschuss.

### `quote_items.configuration_details` (QuoteItemDetails)

```json
{ "source": "table", "position_key": "zusatzboden", "variant_values": { "tiefe": "520", "breite": "545", "modell": "werkstatt" } }
```
`source`: `table` (Artikeltabelle), `fixed` (feste Position), `missing` (kein Artikel für die Kombination). `legacy: true` = aus dem Upgrade mit eingefrorenen Nettopreisen (Abschnitt 13).

### `customers.billing_address`

```json
{ "street": "Hafenkai 3", "postal_code": "20457", "city": "Beispielhafen", "country": "DE" }
```

### `quotes.contact` (Gast-Anfrage)

```json
{ "name": "Max Beispiel", "unternehmen": "Beispiel Handwerk", "email": "max@beispiel-handwerk.example", "telefon": "", "plz": "10115", "ort": "Musterhausen" }
```

## 6. Regel-Engine und Kompatibilitätsregeln

### Begriffe (SAP-Variantenkonfiguration)

| Begriff | Bedeutung | Im JSON | In der Datenbank |
|---|---|---|---|
| Merkmal | Auswahl, z. B. „Breite“ | `characteristics[]` | `product_characteristics` |
| Wert | Möglichkeit, z. B. „545 mm“ | `characteristics[].values[]` | `product_characteristic_values` |
| Regel | „Wenn … dann …“ | `rules[]` | `compatibility_rules` |
| Sichtbarkeit | Merkmal nur unter Bedingung | `characteristics[].showIf` | `compatibility_rules` (CONDITIONAL_SPEC) |
| Position | Zeile der Stückliste | `positions[]` | `bom_positions` |
| Artikeltabelle | Kombination → Material + Preis | `positions[].rows[]` | `variant_table_rows` → `components` |

### Regelformat

```json
{ "message": "Offene Regale gibt es in Lichtgrau oder Weißaluminium.",
  "when": [{ "c": "front", "in": ["offen"] }],
  "then": { "c": "farbe", "only": ["020", "023"] } }
```

- **Bedingungen (`when`, alle müssen gelten):** `in`, `notIn`, `min`, `max`, `filled`.
- **Wirkung (`then`):** `only` (nur diese Werte), `not` (diese Werte nicht), `set` (Wert festlegen), `min`/`max` (Grenzen für Mengen), `hide` (ausblenden).
- **`message`** ist Pflicht: Kunden sehen genau diesen Satz, wenn eine Auswahl nicht geht.

### Auswertung (`shared/engine.js → evaluate`)

1. Eingaben bereinigen (unbekannte Werte → Standard, Mengen auf Grenzen/Schrittweite).
2. Wiederholt bis zu 16 Durchläufe: Regeln anwenden; ausgeblendete Merkmale auf ihren neutralen Wert; ausdrücklich gewählte Werte (`pinned`) haben Vorrang – dann wird die auslösende Bedingung gelöst.
3. Artikeltabelle der Hauptposition: Ist die Kombination nicht lieferbar, wird die **nächstgelegene lieferbare** Zeile gewählt (mit Begründung, welche Auswahl blockiert).
4. Stückliste, Preise (Cent), Endproduktnummer, Typenschlüssel. Jede Anpassung wird mit Begründung zurückgegeben (`adjustments`).

### Abbildung in `compatibility_rules`

`catalog_sync_projection` erzeugt je Regel und Wirkungsart eine Zeile:

| Wirkung im JSON | `rule_type` |
|---|---|
| `only`, `not` | `EXCLUDES` |
| `set` | `REQUIRES` |
| `min`, `max` | `MIN_MAX_QUANTITY` |
| `hide` / `showIf` | `CONDITIONAL_SPEC` (`severity` WARNING) |

`source_characteristic` = erstes Merkmal der Bedingung, `target_characteristic` = Zielmerkmal, vollständige Logik in `condition_payload`. Die Spalten `source_component_id`/`target_component_id` sind für spätere Regeln **zwischen Materialien** (mehrteilige Angebote) vorgesehen und derzeit leer.

### Neue Regel anlegen

1. Mitarbeiterbereich → Produkte → Produkt → Schritt „Regeln“ (Produkt-Assistent) → Regel mit Begründung eintragen.
2. Schritt „Prüfen & Veröffentlichen“: Die Produktprüfung (`shared/product-check.js`) meldet unvollständige Regeln und fehlende Begründungen; „Testen“ prüft 500 zufällige Auswahlen.
3. Veröffentlichen → neue Version; `catalog_sync_projection` aktualisiert `compatibility_rules` in derselben Transaktion.
4. **Nie** direkt in `compatibility_rules` schreiben – die Tabelle ist abgeleitet und schreibgeschützt.

Regeln abfragen: `GET /api/intern/katalog/regeln/:produkt` oder SQL:
```sql
SELECT rule_type, source_characteristic, target_characteristic, error_message
FROM compatibility_rules WHERE product_id = 'fs-serie' ORDER BY sort_order;
```

## 7. Preise, Rabatt, Rundung

- **Listenpreis** einer Position: `price` der Artikeltabellenzeile in der Produktversion (im Materialstamm `components.base_price`). Fehlt er → „auf Anfrage“ (`price_on_request = true`, Summen NULL, `prices_complete = false`).
- **Kundenrabatt**: `customers.discount_percent` (0–60 %, 2 Nachkommastellen), beim Speichern in `quotes.discount_percent` und jede Position übernommen.
- **Rechnung (Datenbank, verbindlich):**
  - `net_unit_price = round(unit_price_snapshot × (100 − discount_percent) / 100, 2)`
  - `line_total_net = net_unit_price × quantity` mit `quantity = quantity_per_unit × quotes.quantity`
  - `subtotal_net = Σ unit_price_snapshot × quantity`, `total_net = Σ line_total_net`, `discount_total = subtotal_net − total_net`, `total_gross = round(total_net × (1 + vat_rate), 2)`
- **Engine (Browser-Vorschau)** rechnet dieselbe Formel in ganzen Cent (`applyBasisPoints`). Der Test „Stichprobe je Produkt“ prüft centgenaue Übereinstimmung für alle veröffentlichten Produkte.
- CHECK-Constraints in `quote_items` erzwingen die Formeln; Positionen sind nach dem Speichern unveränderlich.

Beispiel (Demo-Vorgang DEMO26-00002, Rabatt 12,5 %, Menge 2): Fachboden Liste 34,99 € → netto 30,62 € × 4 Stück = 122,48 €.

## 8. Angebote speichern: `save_quote_atomic`

```sql
SELECT * FROM save_quote_atomic(
  '{ "title": "…", "product_id": "spind", "product_version": 1, "customer_id": "…", "sales_user_id": "…",
     "ui_config_state": {…}, "calculation_snapshot": {…}, "quantity": 4, "product_number": "137079",
     "currency": "EUR", "vat_rate": 0.19, "discount_percent": 7.5, "updated_by_name": "…" }'::jsonb,
  '[{ "position_nr": 10, "item_role": "MAIN", "item_group": "Spind", "sap_material_nr": null,
      "shop_article_nr": "137079", "description": "Kleiderspind …", "quantity_per_unit": 1,
      "unit_price": "679.00", "weight_kg": 35, "is_material_missing": false,
      "configuration_details": { "source": "table", "position_key": "spind" } }]'::jsonb,
  '[{ "char_key": "abteile", "sort_order": 10, "group_name": "Abteile & Maße", "characteristic_name": "Anzahl Abteile",
      "sap_characteristic": "ABTEILE", "value_key": "3", "value_code": "3", "value_name": "3 Abteile" }]'::jsonb,
  NULL);   -- erwartete Version (bei Änderungen: aktuelle quotes.version)
```

- Ohne `id` → neuer Beleg (Nummer aus `next_quote_number()`); mit `id` → Änderung, `version + 1`.
- Positionen und Merkmale werden **vollständig ersetzt**; Material wird über das Paar (SAP-Nummer, Shop-Nummer) im Materialstamm gefunden.
- Fehlercodes (vom Server in verständliche Meldungen übersetzt, `server/lib/db.js`):

| Code | Bedeutung | HTTP / `code` |
|---|---|---|
| SK400 | Eingabe ungültig (z. B. neuer Beleg direkt im Status SENT) | 400 `eingabe` |
| SK403 | Schreibschutz (Projektion, Produktversion, Positionsänderung) | 403 `schreibschutz` |
| SK404 | Beleg/Produkt fehlt | 404 `nicht_gefunden` |
| SK409 | Version veraltet (jemand anderes hat gespeichert) | 409 `veraltet` |
| SK423 | Beleg abgeschlossen | 409 `abgeschlossen` |

**Im Code** immer `quoteService.save()` verwenden – es rechnet vorher mit der Engine und erzeugt die Eingaben.

## 9. SAP-Vorbereitung

| SAP | Konfigurator |
|---|---|
| Debitor (Auftraggeber, Partnerrolle AG) | `customers.sap_debitor_id` |
| Vertriebsbeauftragter (Partnerrolle VE) | `profiles.sap_sales_person_code` |
| Belegkopf (Anfrage/Angebot/Auftrag) | `quotes` (`quote_number`, `version`, `status`, Summen) |
| Belegpositionen (10, 20, 30 …) | `quote_items` (`position_nr`, Material, Menge, Preise) |
| Material | `components.sap_material_nr` (Schnappschuss `quote_items.sap_material_nr_snapshot`) |
| Konfigurierbares Material / KMAT | Hauptposition (`item_role = 'MAIN'`), Basis `product_numbers.base_material` |
| Merkmalsbewertung (E1CUVAL) | `quote_characteristic_values` (`sap_characteristic`, `value_code`) |
| Belegnummer in SAP | `quotes.sap_document_nr` |

**Lebenszyklus `sap_sync_status`:** `NOT_SYNCED` → (Status „bestellt“/ACCEPTED, automatisch per Trigger) `READY_FOR_SAP` → nach erfolgreicher Übergabe `SYNCED` (+ `sap_document_nr`, `sap_synced_at`; CHECK: SYNCED braucht eine Belegnummer) bzw. `SYNC_ERROR` (+ `sap_sync_error`).

**Abfragen im SQL-Editor:**
```sql
-- Alle zur Übergabe bereiten Belegpositionen
SELECT quote_number, sap_debitor_id, sap_sales_person_code, position_nr, sap_material_nr, shop_article_nr,
       quantity, list_unit_price, discount_percent, net_unit_price, line_total_net, currency
FROM v_sap_quote_export WHERE sap_sync_status = 'READY_FOR_SAP' ORDER BY quote_number, position_nr;

-- Merkmalsbewertung dazu
SELECT quote_number, base_material, sap_characteristic, value_code, value_name
FROM v_sap_quote_characteristics WHERE sap_sync_status = 'READY_FOR_SAP' ORDER BY quote_number, sort_order;

-- Nach erfolgreicher Übergabe
UPDATE quotes SET sap_sync_status = 'SYNCED', sap_document_nr = '0012345678', sap_synced_at = now()
WHERE quote_number = 'K26-00001';
```

**Exporte in der Oberfläche:** Vorgangsliste → „SAP-Export“ (CSV aller READY_FOR_SAP), Vorgang → Export → SAP-CSV, SAP-IDoc ORDERS05 (XML-Vorlage zur Abstimmung mit der SAP-Basis), Excel, JSON. Alle Exporte lesen die **gespeicherten** Positionen.

**SAP als Konfiguratorgrundlage (Plan):** Variantenkonfiguration, Benennung IS-1 (KMAT, Klasse, Merkmale), Stufenplan und Produktblatt für die Fertigung: [`SAP-KONFIGURATOR-GRUNDLAGE.md`](SAP-KONFIGURATOR-GRUNDLAGE.md).

**Direkte Übertragung per REST (vorbereitet, Standard aus):** Kundenauftrag bzw. Angebot über die S/4HANA-Standard-APIs anlegen, Status `SYNCED`/`SYNC_ERROR` wird automatisch gesetzt. Erklärung, Einrichtung und offene Fragen an die SAP-Basis: [`SAP-REST-ANBINDUNG.md`](SAP-REST-ANBINDUNG.md).

**Datenqualität vor der SAP-Anbindung klären:** `SELECT * FROM v_catalog_data_issues;` bzw. `GET /api/intern/katalog/datenqualitaet`. Stand der übernommenen Daten: **26 SAP-Materialnummern** sind je zwei verschiedenen Shop-Artikeln zugeordnet (z. B. `842132101020` für MS-Großraumschrank 950×**500** und 950×**600**), **6 Shop-Nummern** je zwei SAP-Nummern. Deshalb ist `components.sap_material_nr` (noch) nicht eindeutig; Identität eines Materials ist das Paar (SAP, Shop). Nach fachlicher Klärung kann ein eindeutiger Index ergänzt werden (neue Migration).

## 10. Sicherheit und Row Level Security

- **RLS ist auf allen 24 Tabellen aktiv** – bewusst **ohne** Freigabe-Policy. Zusätzlich werden `anon` und `authenticated` alle Rechte an Tabellen, Sequenzen und Funktionen entzogen (auch für künftig angelegte Objekte). Die Supabase-Daten-API (PostgREST) liefert damit nichts.
- Der Server verbindet sich als **Tabellenbesitzer** (`postgres`); für Besitzer gilt RLS nicht. Fachliche Rechte (Vertrieb sieht eigene Kunden und den Eingang, Kunden nur eigene geteilte Vorgänge, Produktmanagement keine Kundendaten) prüft der Service-Layer (`staffScope`, `loadVisible`, `loadForUser`) – getestet in `tests/api.test.mjs`.
- **Feste `search_path`** für alle eigenen Funktionen (`public, pg_temp`, Migration 0002); ein Test prüft, dass keine Funktion ohne feste `search_path` hinzukommt. Die von Supabase angelegte Hilfsfunktion `rls_auto_enable()` (Ereignis-Trigger `ensure_rls`, aktiviert RLS für neue Tabellen) ist für `anon`/`authenticated` nicht mehr aufrufbar.
- Erwartete Hinweise der Supabase-Prüfung: „RLS Enabled No Policy“ (24×, INFO) ist gewollt; „Unused Index“ verschwindet mit echter Nutzung; `products_published_version_fk` bleibt ohne eigenen Index (Begründung in 0002).
- Verbindung nur per TLS mit Zertifikatsprüfung (Supabase-Stammzertifikat in `server/certs/`, überschreibbar mit `DATABASE_CA_CERT`).
- Unveränderlichkeit: Produktversionen, Angebotspositionen und abgeschlossene Belege sind per Trigger geschützt; die Katalog-Projektion ist schreibgeschützt.
- Ausschließlich parametrisierte Abfragen; Passwörter scrypt; Sitzungen und Links nur als Hash.

Weitere Punkte: [`docs/SICHERHEIT.md`](SICHERHEIT.md).

## 11. Einrichtung Schritt für Schritt (Supabase)

1. **Projekt anlegen**: supabase.com → New project → Region in der EU – bevorzugt **Frankfurt (eu-central-1)**; das bestehende Projekt `ptjyuuzmysfyryaprtop` liegt in West EU (Irland) → starkes Datenbankpasswort (Passwortmanager).
2. **Verbindungsadresse**: Project Settings → Database → Connection string → **Transaction pooler** (Port 6543, für Vercel/Serverless). Benutzer `postgres.<projekt-ref>`. Das ist `DATABASE_URL`.
3. **Zertifikat**: nichts zu tun. Das öffentliche Stammzertifikat „Supabase Root 2021 CA“ liegt in `server/certs/` und wird für `*.supabase.co`/`*.supabase.com` automatisch verwendet (TLS mit voller Prüfung). `DATABASE_CA_CERT` nur setzen, um es zu überschreiben (Supabase → Project Settings → Database → SSL Configuration → *Download certificate*). Fehlt das Zertifikat, beantwortet der Server alle API-Aufrufe mit einer Einrichtungsmeldung (HTTP 503, Code `einrichtung`), statt ungeprüft zu verbinden.
4. **Schema anlegen** – eine der Möglichkeiten:
   - **Automatisch** (empfohlen): Server/`npm run migrate` mit `DATABASE_URL` ausführen (z. B. in `.env.local`). Führt alle fehlenden Migrationen aus (`0001`, `0002` …), legt die Startprodukte an und baut die Projektion.
   - **SQL-Editor**: Inhalt jeder Datei aus `supabase/migrations/` in Reihenfolge einfügen → Run (je eine Transaktion). Danach startet der Server ohne erneute Migration (Eintrag in `schema_migrations`).
   - **Supabase CLI**: `supabase link` → `supabase db push`.
5. **Startdaten**:
   - Produktion: nichts tun – die App legt den Katalog beim ersten Start an (Spind sichtbar, übrige Produkte offline bis zur Freigabe im Mitarbeiterbereich).
   - Test-/Entwicklungsprojekt: zusätzlich `supabase/seed.sql` im SQL-Editor ausführen (Katalog + fiktive Testdaten; mehrfach ausführbar). **Nie in die Produktion.**
6. **Vercel**: Project → Settings → Environment Variables: `DATABASE_URL` (Production + Preview) – oder die offizielle Supabase-Integration im Vercel-Marketplace verbinden, die `POSTGRES_URL` setzt (wird ebenfalls erkannt). Neu veröffentlichen (`docs/VEROEFFENTLICHEN.md`).
7. **Erstes Verwaltungskonto**: `ERSTER_ADMIN_EMAIL` setzen und registrieren **oder** lokal `DATABASE_URL=… npm run admin -- --email … --name "…" --datei ~/admin.txt`.
8. **Prüfen**: `npm run migrate` zeigt Schema, Produkte, Materialien; im SQL-Editor `SELECT * FROM v_catalog_data_issues;`.
9. **Sicherung**: Supabase → Database → Backups (tägliche Sicherung, PITR je Tarif); vor Umbauten zusätzlich `pg_dump` (Abschnitt 12).

## 12. Umzug auf einen eigenen SCHÄFER-Server

Das Schema nutzt **keine Supabase-Besonderheiten** (keine Erweiterungen, kein `auth`-Schema, kein PostgREST). Voraussetzung: PostgreSQL ≥ 15.

1. Zielserver: PostgreSQL 15/16/17, TLS mit eigenem Zertifikat, Datenbank `konfigurator`, Rolle `konfigurator` (Besitzer der Tabellen).
2. Sicherung aus Supabase:
   ```bash
   pg_dump "$DATABASE_URL" --schema=public --no-owner --no-privileges --format=custom --file=konfigurator.dump
   ```
3. Einspielen:
   ```bash
   pg_restore --dbname="postgres://konfigurator@server:5432/konfigurator" --no-owner --role=konfigurator konfigurator.dump
   ```
4. App umstellen: `DATABASE_URL` auf den neuen Server, `DATABASE_CA_CERT` = Zertifikat der eigenen CA. Kein Code-Änderung nötig.
5. Prüfen: `npm run migrate` (meldet Schema 0001, keine Änderung), Stichprobe im Mitarbeiterbereich, `SELECT count(*) FROM quotes;` vor/nach vergleichen.
6. Hinweis: Die `REVOKE … anon, authenticated`-Abschnitte werden auf Servern ohne diese Rollen übersprungen.

Wird die App selbst ebenfalls auf einen eigenen Server verlegt: `npm start` (Node 24) hinter einem Reverse-Proxy mit HTTPS; Dateien (`assets`) liegen dann im lokalen Ordner `data/uploads` statt Vercel Blob (`server/lib/storage.js`).

## 13. Upgrade einer bestehenden Live-Datenbank

Die erste Live-Version (Tabellen `staff`, `configurations`, … in Neon) wird beim ersten Start der neuen Version **automatisch** und **in einer Transaktion** überführt (`server/lib/data/legacyUpgrade.js`, `supabase/legacy/live_v1_to_0001.sql`):

1. Alte Tabellen → Schema `legacy_v1` (bleiben als Sicherung, nicht über die Daten-API erreichbar).
2. `0001` anlegen, Stammdaten übernehmen (neue UUIDs, Codes umgesetzt, Namen in Vor-/Nachname geteilt, Rabatt als NUMERIC, Passwörter unverändert gültig).
3. Vorgänge: Engine rechnet mit der eingefrorenen Definition und dem damaligen Rabatt nach. Stimmt das Ergebnis exakt mit der gespeicherten Stückliste überein, werden Listenpreis + Rabatt übernommen; sonst gelten die gespeicherten **Nettopreise** unverändert (Rabatt 0, `configuration_details.legacy = true`). Beträge ändern sich nie.
4. Verlauf, Einladungslinks (mit Vorgang), Medien, Protokoll, Einstellungen, Zähler.
5. Zählprüfung je Tabelle – bei Abweichung Abbruch ohne Änderung.

Danach: alle melden sich einmal neu an (Sitzungen werden nicht übernommen). Nach Prüfung `DROP SCHEMA legacy_v1 CASCADE;`.

**Von Neon nach Supabase:** neue Version einmal gegen Neon starten (Upgrade), dann wie Abschnitt 12 mit `pg_dump --schema=public` nach Supabase übertragen. Getestet in `tests/legacy-upgrade.test.mjs`.

## 14. Pflege: Schema ändern, Typen, Startdaten, Tests

**Schema ändern**

1. Neue Datei `supabase/migrations/0002_<name>.sql` (nie bestehende Migrationen ändern). Letzte Anweisung: `INSERT INTO schema_migrations(version, name) VALUES ('0002', '<name>');`
2. Neue Tabellen: RLS aktivieren (`ALTER TABLE … ENABLE ROW LEVEL SECURITY`), Fremdschlüssel indizieren, Geld als `NUMERIC(12,2)`.
3. `server/lib/data/database.types.d.ts` nachziehen (Test schlägt sonst fehl), ggf. `domain.types.d.ts`.
4. Zugriff nur in einem Dienst unter `server/lib/data/`.
5. `npm test`, `npm run typecheck`, `npm run check`.

**Produktdaten aus der Plattform neu übernehmen:** `npm run catalog:import` (AST31 bleibt ausgenommen), dann `npm run db:seed-sql`.

**Befehle**

| Befehl | Zweck |
|---|---|
| `npm start` / `npm run dev` | lokaler Server (PGlite in `data/pglite`) |
| `npm test` | alle Tests (PGlite im Speicher) |
| `npm run typecheck` | TypeScript-Prüfung (JSDoc, strict) |
| `npm run check` | Formatprüfung |
| `npm run build` | Build (inkl. Formatprüfung) |
| `npm run migrate` | Migrationen + Startprodukte + Projektion gegen `DATABASE_URL` |
| `npm run db:seed-sql` | `supabase/seed.sql` neu erzeugen (`-- --pruefen` nur vergleichen) |
| `npm run catalog:import` | Produkte aus der Plattform übernehmen |
| `npm run admin -- --email … --name "…"` | Verwaltungskonto anlegen/zurücksetzen |

**Tests zur Datenbank:** `tests/database.test.mjs` (Schema, RLS, Projektion verlustfrei, Geld centgenau, Schutzregeln, SAP-Sichten), `tests/legacy-upgrade.test.mjs`, `tests/schema-files.test.mjs` (seed.sql aktuell und wiederholbar, Typen = Schema, Architekturregeln).

## 15. Abweichungen von der ursprünglichen Vorgabe

Die Vorgabe (Supabase-Prompt vom 14.10.2026) ging von React/TypeScript und einem Bauteil-Modell aus. Abweichungen, jeweils mit Grund:

| Vorgabe | Umsetzung | Grund |
|---|---|---|
| `profiles.id` → `auth.users`, Trigger `on_auth_user_created` | eigene Anmeldung, `password_hash` in `profiles` | Entscheidung Jakob 14.10.2026: eigene Anmeldung |
| Rollen ADMIN/SALES/TECHNICIAN | zusätzlich PRODUCT (Produktmanagement) | bestehende Rolle ohne Kundendaten |
| `profiles.is_active` | `account_status` (PENDING/ACTIVE/LOCKED) + `is_active` abgeleitet | Freischaltung neuer Konten |
| `components.sap_material_nr` UNIQUE | Index + Paar (SAP, Shop) eindeutig; Befunde in `v_catalog_data_issues` | Quelldaten enthalten 26 mehrfach vergebene SAP-Nummern |
| `components.base_price` NOT NULL | NULL = Preis auf Anfrage | 237 Materialien ohne Listenpreis |
| `compatibility_rules.source_component_id` NOT NULL | NULL; Regeln beziehen sich auf Merkmale | Regeln verbinden Merkmalswerte, nicht Bauteile |
| Quote-Status (6) | 9 Status (zusätzlich SUBMITTED, IN_REVIEW, CLARIFICATION) | bestehender Kunden/Vertrieb-Ablauf |
| `quote_number` z. B. ANG-2026-0001 | `K26-00001` (bestehendes Format), Testdaten `DEMO26-…` | vorhandene Nummern und Links bleiben gültig |
| `quotes.customer_id`/`sales_user_id` NOT NULL | NULL erlaubt | Gast-Anfragen und gemeinsamer Eingang |
| `quote_items.component_id`, `unit_price_snapshot`, `line_total_net` NOT NULL | NULL bei „auf Anfrage“/Text-Positionen, mit CHECK abgesichert | reale Produktdaten |
| `src/lib/supabase/*.ts`, `catalogService.ts` … | `server/lib/data/*.js` mit JSDoc + `tsc --checkJs`; `client.ts`/`server.ts` = `server/lib/db.js` | kein React/TS im Projekt; Entscheidung „TypeScript einfache Variante“ |
| RLS mit Policies | RLS ohne Freigabe-Policy (Deny-all für die Daten-API) | Zugriff nur über den Server |
