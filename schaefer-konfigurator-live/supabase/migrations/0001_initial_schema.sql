-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0001 (Supabase / PostgreSQL ≥ 15)
-- ---------------------------------------------------------------------
-- Inhalt
--   0. Grundlagen: Migrationsprotokoll, Hilfsfunktionen (updated_at, Schreibschutz)
--   1. Personen: profiles (Mitarbeiter), customers (Kunden, feste Betreuung)
--   2. Anmeldung: sessions, auth_tokens, auth_throttle (eigene Anmeldung, kein Supabase Auth)
--   3. Produkte: product_categories, products, product_versions (unveränderlich)
--   4. Katalog-Projektion (aus der veröffentlichten Version abgeleitet):
--      components (Materialstamm), product_characteristics, product_characteristic_values,
--      compatibility_rules, bom_positions, variant_table_rows
--   5. Angebote: quotes (Belegkopf), quote_items (Belegpositionen), quote_characteristic_values
--      (Merkmalsbewertung), quote_events (Verlauf), product_numbers (Endproduktnummern)
--   6. Infrastruktur: assets, audit_log, settings, counters
--   7. Funktionen: next_quote_number, catalog_sync_projection, quote_replace_items,
--      quote_recalculate_totals, save_quote_atomic
--   8. Sichten: v_sap_quote_export, v_sap_quote_characteristics, v_catalog_data_issues
--   9. Row Level Security
--
-- Ausführung
--   • Automatisch: Der Server führt fehlende Migrationen beim Start aus (server/lib/db.js).
--   • Manuell: Datei vollständig im Supabase SQL-Editor ausführen. Der Editor sendet alle
--     Anweisungen in einem Aufruf → eine Transaktion; bei einem Fehler wird nichts angelegt.
--   • Supabase CLI: `supabase db push` (Dateiname folgt dem CLI-Schema <Nummer>_<Name>.sql).
--
-- Grundsätze (siehe docs/DATABASE_AND_SAP_ARCHITECTURE.md)
--   • Geldbeträge ausschließlich NUMERIC(12,2); Rechnung im Angebot macht die Datenbank.
--   • Aufzählungswerte als Großbuchstaben-Codes mit CHECK (stabil für SAP-Schnittstellen).
--   • Freigegebene Produktversionen und gespeicherte Angebotspositionen sind unveränderlich.
--   • Zugriff nur über den Server (Tabellenbesitzer). Supabase-Rollen anon/authenticated
--     haben keinen Zugriff (RLS ohne Freigabe-Policy + REVOKE).
--   • Nur Funktionen, die in PostgreSQL 15 vorhanden sind (Supabase), keine Erweiterungen nötig.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Grundlagen
-- ---------------------------------------------------------------------
CREATE TABLE schema_migrations (
  version     text PRIMARY KEY,
  name        text NOT NULL,
  applied_at  timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE schema_migrations IS 'Ausgeführte Migrationen. Jede Migrationsdatei trägt sich am Ende selbst ein.';

/* updated_at bei jeder Änderung automatisch setzen */
CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

/* Katalog-Projektion darf nur von catalog_sync_projection() geschrieben werden.
   Die Funktion setzt für die laufende Transaktion konfigurator.catalog_sync = 'on'. */
CREATE FUNCTION guard_catalog_projection() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF coalesce(current_setting('konfigurator.catalog_sync', true), '') <> 'on' THEN
    RAISE EXCEPTION 'Tabelle % ist eine abgeleitete Katalogsicht und wird nur über catalog_sync_projection() geschrieben.', TG_TABLE_NAME
      USING ERRCODE = 'SK403', HINT = 'Produkt im Produkt-Assistenten ändern und veröffentlichen oder SELECT catalog_sync_projection(<produkt>) ausführen.';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;

/* Text → URL-Kennung („Spinde & Garderobe“ → „spinde-garderobe“) */
CREATE FUNCTION slugify(p_text text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT nullif(trim(BOTH '-' FROM regexp_replace(
    replace(replace(replace(replace(lower(coalesce(p_text, '')), 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss'),
    '[^a-z0-9]+', '-', 'g')), '')
$$;

-- ---------------------------------------------------------------------
-- 1. Personen
-- ---------------------------------------------------------------------
/* Mitarbeiter (Verwaltung, Vertrieb, Produktmanagement, Technik).
   Eigene Anmeldung: password_hash = scrypt (server/lib/auth.js); keine Verknüpfung mit auth.users. */
CREATE TABLE profiles (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email                  text NOT NULL UNIQUE CHECK (email = lower(email) AND position('@' IN email) > 1),
  full_name              text NOT NULL CHECK (length(trim(full_name)) > 0),
  phone                  text NOT NULL DEFAULT '',
  role                   text NOT NULL DEFAULT 'SALES' CHECK (role IN ('ADMIN', 'SALES', 'PRODUCT', 'TECHNICIAN')),
  account_status         text NOT NULL DEFAULT 'PENDING' CHECK (account_status IN ('PENDING', 'ACTIVE', 'LOCKED')),
  is_active              boolean GENERATED ALWAYS AS (account_status = 'ACTIVE') STORED,
  sap_sales_person_code  text UNIQUE CHECK (sap_sales_person_code IS NULL OR sap_sales_person_code ~ '^[A-Za-z0-9_-]{1,20}$'),
  password_hash          text NOT NULL,
  approved_at            timestamptz,
  approved_by            uuid REFERENCES profiles(id) ON DELETE SET NULL,
  last_login_at          timestamptz,
  password_changed_at    timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE profiles IS 'Mitarbeiterkonten. Rollen: ADMIN (Verwaltung), SALES (Vertrieb), PRODUCT (Produktmanagement), TECHNICIAN (Technik/Innendienst).';
COMMENT ON COLUMN profiles.sap_sales_person_code IS 'SAP-Vertriebsbeauftragter (Partnerrolle VE), für die spätere Übergabe an SAP.';
COMMENT ON COLUMN profiles.is_active IS 'Abgeleitet: Konto freigeschaltet und nicht gesperrt.';
CREATE INDEX ix_profiles_role ON profiles(role) WHERE account_status = 'ACTIVE';
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

/* Kunden (Firma + Ansprechperson) mit fester Betreuung durch einen Mitarbeiter.
   Ein Portal-Login ist optional (Einladung durch den Vertrieb oder Selbstregistrierung). */
CREATE TABLE customers (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sap_debitor_id          text UNIQUE CHECK (sap_debitor_id IS NULL OR sap_debitor_id ~ '^[A-Za-z0-9-]{3,20}$'),
  company_name            text NOT NULL CHECK (length(trim(company_name)) > 0),
  contact_first_name      text NOT NULL DEFAULT '',
  contact_last_name       text NOT NULL DEFAULT '',
  email                   text UNIQUE CHECK (email IS NULL OR (email = lower(email) AND position('@' IN email) > 1)),
  phone                   text NOT NULL DEFAULT '',
  billing_address         jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(billing_address) = 'object'),
  discount_percent        numeric(5,2) NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 60),
  notes                   text NOT NULL DEFAULT '',
  assigned_sales_user_id  uuid REFERENCES profiles(id) ON DELETE SET NULL,
  portal_password_hash    text,
  portal_status           text NOT NULL DEFAULT 'NONE' CHECK (portal_status IN ('NONE', 'INVITED', 'ACTIVE', 'LOCKED')),
  source                  text NOT NULL DEFAULT 'SALES' CHECK (source IN ('SALES', 'SELF_SERVICE')),
  created_by              uuid REFERENCES profiles(id) ON DELETE SET NULL,
  last_login_at           timestamptz,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT customers_portal_needs_login CHECK (portal_status IN ('NONE', 'INVITED') OR email IS NOT NULL)
);
COMMENT ON TABLE customers IS 'Kunden. assigned_sales_user_id = feste Betreuung (Vertrieb); NULL = gemeinsamer Eingang.';
COMMENT ON COLUMN customers.sap_debitor_id IS 'SAP-Debitorennummer (Kundennummer). Im Mitarbeiterbereich als „Kundennummer“ gepflegt.';
COMMENT ON COLUMN customers.billing_address IS 'Rechnungsanschrift: {"street": text, "postal_code": text, "city": text, "country": ISO-3166-1 alpha-2}.';
COMMENT ON COLUMN customers.discount_percent IS 'Kundenrabatt in Prozent auf Listenpreise (0–60).';
CREATE INDEX ix_customers_sales_user ON customers(assigned_sales_user_id);
CREATE INDEX ix_customers_company ON customers(lower(company_name));
CREATE TRIGGER trg_customers_updated BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------
-- 2. Anmeldung (eigene Anmeldung des Servers)
-- ---------------------------------------------------------------------
/* Sitzungen: in der Datenbank steht nur SHA-256 des Cookie-Werts */
CREATE TABLE sessions (
  id_hash      text PRIMARY KEY CHECK (id_hash ~ '^[0-9a-f]{64}$'),
  profile_id   uuid REFERENCES profiles(id) ON DELETE CASCADE,
  customer_id  uuid REFERENCES customers(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  ip           text NOT NULL DEFAULT '',
  user_agent   text NOT NULL DEFAULT '',
  CONSTRAINT sessions_one_subject CHECK ((profile_id IS NULL) <> (customer_id IS NULL))
);
CREATE INDEX ix_sessions_profile ON sessions(profile_id) WHERE profile_id IS NOT NULL;
CREATE INDEX ix_sessions_customer ON sessions(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX ix_sessions_expires ON sessions(expires_at);

/* Einmal-Links (Einladung, Passwort neu setzen): nur Hash gespeichert, begrenzte Gültigkeit.
   quote_id: Einladung zu einer geteilten Konfiguration (FK wird in Abschnitt 5 ergänzt). */
CREATE TABLE auth_tokens (
  hash         text PRIMARY KEY CHECK (hash ~ '^[0-9a-f]{64}$'),
  purpose      text NOT NULL CHECK (purpose IN ('INVITE', 'PASSWORD_RESET')),
  profile_id   uuid REFERENCES profiles(id) ON DELETE CASCADE,
  customer_id  uuid REFERENCES customers(id) ON DELETE CASCADE,
  quote_id     uuid,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  used_at      timestamptz,
  created_by   uuid REFERENCES profiles(id) ON DELETE SET NULL,
  CONSTRAINT auth_tokens_one_subject CHECK ((profile_id IS NULL) <> (customer_id IS NULL))
);
CREATE INDEX ix_auth_tokens_profile ON auth_tokens(profile_id) WHERE profile_id IS NOT NULL;
CREATE INDEX ix_auth_tokens_customer ON auth_tokens(customer_id) WHERE customer_id IS NOT NULL;

/* Schutz vor Durchprobieren (Anmeldung, Zugangsschutz, Registrierung) – instanzübergreifend */
CREATE TABLE auth_throttle (
  key           text PRIMARY KEY,
  fails         integer NOT NULL DEFAULT 0 CHECK (fails >= 0),
  first_at      timestamptz NOT NULL DEFAULT now(),
  locked_until  timestamptz
);

-- ---------------------------------------------------------------------
-- 3. Produkte
-- ---------------------------------------------------------------------
/* Produktkategorien (Katalognavigation, z. B. „Spinde & Garderobe“). Werden beim Veröffentlichen
   aus der Produktdefinition (definition.category) angelegt. */
CREATE TABLE product_categories (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug              text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]*$'),
  name              text NOT NULL,
  description       text NOT NULL DEFAULT '',
  sort_order        integer NOT NULL DEFAULT 100,
  is_required_step  boolean NOT NULL DEFAULT false,
  metadata          jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN product_categories.is_required_step IS 'Reserviert für mehrteilige Angebote: Kategorie muss im Angebot vertreten sein. Derzeit ohne Wirkung.';
COMMENT ON COLUMN product_categories.metadata IS '{"family": "betrieb" | "buero" | "blech" | …}';
CREATE TRIGGER trg_product_categories_updated BEFORE UPDATE ON product_categories FOR EACH ROW EXECUTE FUNCTION set_updated_at();

/* Produkte mit Arbeitsstand (draft) und veröffentlichter Version.
   status: DRAFT = nicht sichtbar (nie veröffentlicht oder offline), LIVE = für Kunden sichtbar. */
CREATE TABLE products (
  id                 text PRIMARY KEY CHECK (id ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  name               text NOT NULL,
  category_id        uuid REFERENCES product_categories(id) ON DELETE RESTRICT,
  sort_order         integer NOT NULL DEFAULT 100,
  status             text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'LIVE', 'ARCHIVED')),
  draft              jsonb CHECK (draft IS NULL OR jsonb_typeof(draft) = 'object'),
  draft_revision     integer NOT NULL DEFAULT 0 CHECK (draft_revision >= 0),
  draft_updated_at   timestamptz,
  draft_updated_by   text,
  published_version  integer,
  created_by         text NOT NULL DEFAULT '',
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT products_live_needs_version CHECK (status <> 'LIVE' OR published_version IS NOT NULL)
);
COMMENT ON COLUMN products.draft IS 'Arbeitsstand der Produktdefinition (JSON-Schema siehe ProductDefinition in server/lib/data/domain.types.d.ts).';
CREATE INDEX ix_products_category ON products(category_id);
CREATE INDEX ix_products_status ON products(status);
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION set_updated_at();

/* Veröffentlichte Versionen: unveränderlich. Angebote rechnen mit „ihrer“ Version weiter. */
CREATE TABLE product_versions (
  product_id    text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  version       integer NOT NULL CHECK (version > 0),
  definition    jsonb NOT NULL CHECK (jsonb_typeof(definition) = 'object'),
  published_at  timestamptz NOT NULL DEFAULT now(),
  published_by  text NOT NULL DEFAULT '',
  note          text NOT NULL DEFAULT '',
  PRIMARY KEY (product_id, version)
);
CREATE INDEX ix_product_versions_definition ON product_versions USING gin (definition jsonb_path_ops);

ALTER TABLE products ADD CONSTRAINT products_published_version_fk
  FOREIGN KEY (id, published_version) REFERENCES product_versions(product_id, version) DEFERRABLE INITIALLY DEFERRED;

CREATE FUNCTION guard_product_version_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.definition IS DISTINCT FROM OLD.definition OR NEW.version <> OLD.version OR NEW.product_id <> OLD.product_id) THEN
    RAISE EXCEPTION 'Veröffentlichte Produktversionen sind unveränderlich (% Version %).', OLD.product_id, OLD.version
      USING ERRCODE = 'SK403', HINT = 'Änderungen als neuen Entwurf speichern und neu veröffentlichen.';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_product_versions_immutable BEFORE UPDATE ON product_versions FOR EACH ROW EXECUTE FUNCTION guard_product_version_immutable();

-- ---------------------------------------------------------------------
-- 4. Katalog-Projektion (abgeleitet, nur über catalog_sync_projection() schreibbar)
-- ---------------------------------------------------------------------
/* Materialstamm: jedes Material, das in einer Artikeltabelle einer veröffentlichten Version vorkommt.
   Identität = Paar (SAP-Materialnummer, Shop-Artikelnummer). Die Quelldaten enthalten SAP-Nummern,
   die mehreren Shop-Artikeln zugeordnet sind (und umgekehrt) – siehe v_catalog_data_issues. */
CREATE TABLE components (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku              text NOT NULL UNIQUE,
  sap_material_nr  text CHECK (sap_material_nr IS NULL OR length(sap_material_nr) BETWEEN 1 AND 40),
  shop_article_nr  text CHECK (shop_article_nr IS NULL OR length(shop_article_nr) BETWEEN 1 AND 40),
  category_id      uuid REFERENCES product_categories(id) ON DELETE RESTRICT,
  name             text NOT NULL,
  description      text NOT NULL DEFAULT '',
  base_price       numeric(12,2) CHECK (base_price IS NULL OR base_price >= 0),
  currency         char(3) NOT NULL DEFAULT 'EUR',
  specs            jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(specs) = 'object'),
  image_url        text,
  is_active        boolean NOT NULL DEFAULT true,
  sort_order       integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT components_has_number CHECK (sap_material_nr IS NOT NULL OR shop_article_nr IS NOT NULL),
  CONSTRAINT components_material_identity UNIQUE NULLS NOT DISTINCT (sap_material_nr, shop_article_nr)
);
COMMENT ON TABLE components IS 'Materialstamm (Bauteile/Artikel). Abgeleitet aus den Artikeltabellen veröffentlichter Produktversionen.';
COMMENT ON COLUMN components.sku IS 'Interner Artikelschlüssel, eindeutig je Materialpaar: „<Shop>“ (nur Shop-Nummer), „<Shop>/<SAP>“ (beide), „SAP-<SAP>“ (nur SAP-Nummer).';
COMMENT ON COLUMN components.base_price IS 'Aktueller Listenpreis netto laut veröffentlichter Produktversion. NULL = Preis auf Anfrage.';
COMMENT ON COLUMN components.specs IS 'Technische Angaben: {"weight_kg": number, "products": [Produkt-IDs], "variant_text": text}.';
COMMENT ON COLUMN components.is_active IS 'true, wenn das Material in mindestens einem für Kunden sichtbaren Produkt (LIVE) vorkommt.';
CREATE INDEX ix_components_sap ON components(sap_material_nr);
CREATE INDEX ix_components_shop ON components(shop_article_nr);
CREATE INDEX ix_components_category ON components(category_id);
CREATE INDEX ix_components_specs ON components USING gin (specs);
CREATE TRIGGER trg_components_updated BEFORE UPDATE ON components FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_components_guard BEFORE INSERT OR UPDATE OR DELETE ON components FOR EACH ROW EXECUTE FUNCTION guard_catalog_projection();

/* Merkmale je Produkt (SAP: Merkmal) aus der veröffentlichten Version */
CREATE TABLE product_characteristics (
  product_id         text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  char_key           text NOT NULL,
  product_version    integer NOT NULL,
  name               text NOT NULL,
  sap_characteristic text,
  value_type         text NOT NULL CHECK (value_type IN ('CHOICE', 'QUANTITY', 'TEXT')),
  unit               text,
  min_value          numeric,
  max_value          numeric,
  step_value         numeric,
  default_value      text,
  group_key          text,
  group_name         text,
  affects_number     boolean NOT NULL DEFAULT true,
  sort_order         integer NOT NULL,
  metadata           jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (product_id, char_key)
);
COMMENT ON COLUMN product_characteristics.metadata IS 'Darstellung und Sichtbarkeit: {"display", "help", "showIf", "neutral", "scene", "liveAnim", "code"}.';
CREATE INDEX ix_product_characteristics_sap ON product_characteristics(sap_characteristic);
CREATE TRIGGER trg_product_characteristics_guard BEFORE INSERT OR UPDATE OR DELETE ON product_characteristics FOR EACH ROW EXECUTE FUNCTION guard_catalog_projection();

/* Merkmalswerte (SAP: Merkmalswert) mit technischen Attributen (specs) */
CREATE TABLE product_characteristic_values (
  product_id  text NOT NULL,
  char_key    text NOT NULL,
  value_key   text NOT NULL,
  name        text NOT NULL,
  code        text,
  sort_order  integer NOT NULL,
  specs       jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (product_id, char_key, value_key),
  FOREIGN KEY (product_id, char_key) REFERENCES product_characteristics(product_id, char_key) ON DELETE CASCADE
);
COMMENT ON COLUMN product_characteristic_values.code IS 'Wertcode für Typenschlüssel und SAP-Merkmalsbewertung (E1CUVAL-VALUE).';
COMMENT ON COLUMN product_characteristic_values.specs IS 'Alle weiteren Attribute des Werts (z. B. {"ral": "7035", "lock": "zylinder", "w": 300}).';
CREATE INDEX ix_product_characteristic_values_specs ON product_characteristic_values USING gin (specs);
CREATE TRIGGER trg_product_characteristic_values_guard BEFORE INSERT OR UPDATE OR DELETE ON product_characteristic_values FOR EACH ROW EXECUTE FUNCTION guard_catalog_projection();

/* Konfigurationsregeln. Die Regel-Engine (shared/engine.js) wertet die Produktdefinition aus;
   diese Tabelle ist die abfragbare, typisierte Sicht darauf (eine Zeile je Regel und Wirkungsart). */
CREATE TABLE compatibility_rules (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id             text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  product_version        integer NOT NULL,
  rule_key               text NOT NULL,
  name                   text NOT NULL,
  rule_type              text NOT NULL CHECK (rule_type IN ('REQUIRES', 'EXCLUDES', 'MIN_MAX_QUANTITY', 'CONDITIONAL_SPEC')),
  source_component_id    uuid REFERENCES components(id) ON DELETE CASCADE,
  target_component_id    uuid REFERENCES components(id) ON DELETE CASCADE,
  target_category_id     uuid REFERENCES product_categories(id) ON DELETE CASCADE,
  source_characteristic  text,
  target_characteristic  text NOT NULL,
  condition_payload      jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(condition_payload) = 'object'),
  error_message          text NOT NULL,
  severity               text NOT NULL DEFAULT 'ERROR' CHECK (severity IN ('ERROR', 'WARNING')),
  is_active              boolean NOT NULL DEFAULT true,
  sort_order             integer NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, rule_key, rule_type, target_characteristic)
);
COMMENT ON TABLE compatibility_rules IS 'Regeln „Wenn … dann …“. REQUIRES = Wert wird gesetzt, EXCLUDES = Werte gesperrt/erlaubt, MIN_MAX_QUANTITY = Grenzen, CONDITIONAL_SPEC = Merkmal ein-/ausgeblendet.';
COMMENT ON COLUMN compatibility_rules.condition_payload IS '{"when": [{"c", "in"|"notIn"|"min"|"max"}], "then": [{"c", "only"|"not"|"set"|"min"|"max"|"hide"}], "rule_index": int}';
COMMENT ON COLUMN compatibility_rules.source_component_id IS 'Für Regeln auf Materialebene (mehrteilige Angebote). Regeln aus Produktdefinitionen beziehen sich auf Merkmale (source/target_characteristic).';
CREATE INDEX ix_compatibility_rules_product ON compatibility_rules(product_id);
CREATE INDEX ix_compatibility_rules_source_component ON compatibility_rules(source_component_id);
CREATE INDEX ix_compatibility_rules_target_component ON compatibility_rules(target_component_id);
CREATE INDEX ix_compatibility_rules_target_category ON compatibility_rules(target_category_id);
CREATE INDEX ix_compatibility_rules_payload ON compatibility_rules USING gin (condition_payload);
CREATE TRIGGER trg_compatibility_rules_guard BEFORE INSERT OR UPDATE OR DELETE ON compatibility_rules FOR EACH ROW EXECUTE FUNCTION guard_catalog_projection();

/* Stücklistenpositionen je Produkt (SAP: Stücklistenposition mit Auswahlbedingung) */
CREATE TABLE bom_positions (
  product_id         text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  position_key       text NOT NULL,
  product_version    integer NOT NULL,
  role               text NOT NULL CHECK (role IN ('MAIN', 'OPTION')),
  name               text NOT NULL,
  item_group         text NOT NULL DEFAULT '',
  quantity_expr      text NOT NULL DEFAULT '1',
  key_characteristics text[] NOT NULL DEFAULT '{}',
  condition_payload  jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order         integer NOT NULL,
  PRIMARY KEY (product_id, position_key)
);
COMMENT ON COLUMN bom_positions.quantity_expr IS 'Menge: Zahl, Merkmal „{merkmal}“ oder Rechnung „{a} * 2“.';
COMMENT ON COLUMN bom_positions.condition_payload IS '{"when": [...]} – Position gilt nur, wenn alle Bedingungen erfüllt sind.';
CREATE TRIGGER trg_bom_positions_guard BEFORE INSERT OR UPDATE OR DELETE ON bom_positions FOR EACH ROW EXECUTE FUNCTION guard_catalog_projection();

/* Artikeltabellen (SAP: Variantentabelle): Merkmalskombination → Material + Listenpreis */
CREATE TABLE variant_table_rows (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id             text NOT NULL,
  position_key           text NOT NULL,
  row_index              integer NOT NULL,
  characteristic_values  jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(characteristic_values) = 'object'),
  component_id           uuid REFERENCES components(id) ON DELETE RESTRICT,
  material_text          text NOT NULL DEFAULT '',
  list_price             numeric(12,2) CHECK (list_price IS NULL OR list_price >= 0),
  weight_kg              numeric(10,3),
  note                   text NOT NULL DEFAULT '',
  UNIQUE (product_id, position_key, row_index),
  FOREIGN KEY (product_id, position_key) REFERENCES bom_positions(product_id, position_key) ON DELETE CASCADE
);
COMMENT ON COLUMN variant_table_rows.characteristic_values IS '{"merkmal": "wert" | ["wert1","wert2"] | "*"} – "*" oder fehlend = beliebig.';
COMMENT ON COLUMN variant_table_rows.component_id IS 'NULL, wenn die Zeile kein Material mit Nummer hat (nur Text) oder die Nummer eine Vorlage {…} ist.';
CREATE INDEX ix_variant_rows_component ON variant_table_rows(component_id);
CREATE INDEX ix_variant_rows_values ON variant_table_rows USING gin (characteristic_values);
CREATE TRIGGER trg_variant_table_rows_guard BEFORE INSERT OR UPDATE OR DELETE ON variant_table_rows FOR EACH ROW EXECUTE FUNCTION guard_catalog_projection();

-- ---------------------------------------------------------------------
-- 5. Angebote
-- ---------------------------------------------------------------------
/* Endproduktnummern: gleiche Auswahl → immer dieselbe Nummer (über den kanonischen Schlüssel) */
CREATE TABLE product_numbers (
  product_number  text PRIMARY KEY CHECK (product_number ~ '^[A-Z0-9][A-Z0-9-]{2,60}$'),
  product_id      text NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  canonical_key   text NOT NULL,
  base_material   text NOT NULL DEFAULT '',
  type_key        text NOT NULL DEFAULT '',
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_product_numbers_identity ON product_numbers(product_id, canonical_key);

/* Belegkopf. Eine Konfiguration = ein Produkt × Menge (quantity).
   quote_number ist die nach außen sichtbare Vorgangsnummer (K<JJ>-<laufend>). */
CREATE TABLE quotes (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_number             text NOT NULL UNIQUE CHECK (quote_number ~ '^[A-Z]{1,4}[0-9]{2}-[0-9]{5,}$'),
  version                  integer NOT NULL DEFAULT 1 CHECK (version > 0),
  title                    text NOT NULL,
  product_id               text NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  product_version          integer,
  customer_id              uuid REFERENCES customers(id) ON DELETE RESTRICT,
  sales_user_id            uuid REFERENCES profiles(id) ON DELETE RESTRICT,
  status                   text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SUBMITTED', 'IN_REVIEW', 'CLARIFICATION', 'VALIDATED', 'SENT', 'ACCEPTED', 'REJECTED', 'ARCHIVED')),
  ui_config_state          jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(ui_config_state) = 'object'),
  calculation_snapshot     jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(calculation_snapshot) = 'object'),
  quantity                 integer NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 9999),
  product_number           text REFERENCES product_numbers(product_number) ON DELETE RESTRICT,
  currency                 char(3) NOT NULL DEFAULT 'EUR',
  vat_rate                 numeric(5,4) NOT NULL DEFAULT 0.19 CHECK (vat_rate >= 0 AND vat_rate < 1),
  discount_percent         numeric(5,2) NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
  prices_complete          boolean NOT NULL DEFAULT false,
  subtotal_net             numeric(12,2),
  discount_total           numeric(12,2),
  total_net                numeric(12,2),
  total_gross              numeric(12,2),
  valid_until              date,
  notes                    text NOT NULL DEFAULT '',
  contact                  jsonb CHECK (contact IS NULL OR jsonb_typeof(contact) = 'object'),
  thumbnail                text CHECK (thumbnail IS NULL OR length(thumbnail) <= 400000),
  is_shared_with_customer  boolean NOT NULL DEFAULT false,
  source                   text NOT NULL DEFAULT 'CUSTOMER' CHECK (source IN ('CUSTOMER', 'SALES', 'GUEST')),
  submitted_at             timestamptz,
  copied_from_quote_id     uuid REFERENCES quotes(id) ON DELETE SET NULL,
  sap_document_nr          text,
  sap_sync_status          text NOT NULL DEFAULT 'NOT_SYNCED' CHECK (sap_sync_status IN ('NOT_SYNCED', 'READY_FOR_SAP', 'SYNCED', 'SYNC_ERROR')),
  sap_synced_at            timestamptz,
  sap_sync_error           text,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  updated_by_name          text NOT NULL DEFAULT '',
  FOREIGN KEY (product_id, product_version) REFERENCES product_versions(product_id, version) ON DELETE RESTRICT,
  CONSTRAINT quotes_totals_consistent CHECK (
    (prices_complete AND subtotal_net IS NOT NULL AND discount_total IS NOT NULL AND total_net IS NOT NULL AND total_gross IS NOT NULL
      AND total_net = subtotal_net - discount_total)
    OR (NOT prices_complete AND subtotal_net IS NULL AND discount_total IS NULL AND total_net IS NULL AND total_gross IS NULL)),
  CONSTRAINT quotes_synced_has_document CHECK (sap_sync_status <> 'SYNCED' OR sap_document_nr IS NOT NULL)
);
COMMENT ON TABLE quotes IS 'Belegkopf (SAP: Anfrage/Angebot/Auftrag). Speichern ausschließlich über save_quote_atomic().';
COMMENT ON COLUMN quotes.version IS 'Inhaltliche Version, steigt bei jeder Änderung (Schutz vor gleichzeitigem Überschreiben).';
COMMENT ON COLUMN quotes.product_version IS 'Produktversion, mit der gerechnet wurde. NULL = Mitarbeiter-Test mit unveröffentlichtem Entwurf (Definition dann in calculation_snapshot.definition).';
COMMENT ON COLUMN quotes.ui_config_state IS 'Zustand zum 1:1-Wiederladen im Konfigurator: {"productId", "productVersion", "values": {merkmal: wert}, "quantity"}.';
COMMENT ON COLUMN quotes.calculation_snapshot IS 'Ergebnis der Regel-Engine beim Speichern: {"productName", "rows", "bom", "numbers", "adjustments", "problems", "definition"?}.';
COMMENT ON COLUMN quotes.prices_complete IS 'false = mindestens eine Position „Preis auf Anfrage“ → Summen sind NULL.';
COMMENT ON COLUMN quotes.contact IS 'Kontaktangaben einer Gast-Anfrage ohne Kundenkonto: {"name", "unternehmen", "email", "telefon", "plz", "ort"}.';
COMMENT ON COLUMN quotes.customer_id IS 'NULL bei Gast-Anfragen (Kontakt in contact).';
COMMENT ON COLUMN quotes.sales_user_id IS 'Betreuender Mitarbeiter. NULL = gemeinsamer Eingang.';
CREATE INDEX ix_quotes_customer ON quotes(customer_id);
CREATE INDEX ix_quotes_sales_user ON quotes(sales_user_id);
CREATE INDEX ix_quotes_product ON quotes(product_id, product_version);
CREATE INDEX ix_quotes_status ON quotes(status);
CREATE INDEX ix_quotes_sap_sync ON quotes(sap_sync_status) WHERE sap_sync_status <> 'NOT_SYNCED';
CREATE INDEX ix_quotes_updated ON quotes(updated_at DESC);
CREATE INDEX ix_quotes_product_number ON quotes(product_number);
CREATE INDEX ix_quotes_copied_from ON quotes(copied_from_quote_id);
CREATE INDEX ix_quotes_ui_state ON quotes USING gin (ui_config_state jsonb_path_ops);
CREATE TRIGGER trg_quotes_updated BEFORE UPDATE ON quotes FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE auth_tokens ADD CONSTRAINT auth_tokens_quote_fk FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE SET NULL;
CREATE INDEX ix_auth_tokens_quote ON auth_tokens(quote_id);

/* Abgeschlossene Belege (Angebot erstellt, bestellt, abgelehnt, archiviert) sind inhaltlich gesperrt */
CREATE FUNCTION quote_is_locked(p_status text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT p_status IN ('SENT', 'ACCEPTED', 'REJECTED', 'ARCHIVED')
$$;

CREATE FUNCTION guard_quote_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF quote_is_locked(OLD.status) AND (
       NEW.ui_config_state IS DISTINCT FROM OLD.ui_config_state OR NEW.calculation_snapshot IS DISTINCT FROM OLD.calculation_snapshot
    OR NEW.quantity IS DISTINCT FROM OLD.quantity OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
    OR NEW.product_version IS DISTINCT FROM OLD.product_version OR NEW.total_net IS DISTINCT FROM OLD.total_net
    OR NEW.discount_percent IS DISTINCT FROM OLD.discount_percent) THEN
    RAISE EXCEPTION 'Vorgang % ist abgeschlossen (Status %) und kann inhaltlich nicht mehr geändert werden.', OLD.quote_number, OLD.status
      USING ERRCODE = 'SK423', HINT = 'Für Änderungen eine Kopie anlegen oder den Status zuerst zurücksetzen.';
  END IF;
  -- Bestellt → automatisch zur Übergabe an SAP vormerken
  IF NEW.status = 'ACCEPTED' AND OLD.status <> 'ACCEPTED' AND NEW.sap_sync_status = 'NOT_SYNCED' THEN
    NEW.sap_sync_status := 'READY_FOR_SAP';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_quotes_guard BEFORE UPDATE ON quotes FOR EACH ROW EXECUTE FUNCTION guard_quote_update();

/* Belegpositionen = Stückliste des Angebots. Eine Zeile je Material; Preise eingefroren.
   Positionen werden nie geändert, sondern von save_quote_atomic() als Ganzes ersetzt. */
CREATE TABLE quote_items (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id                  uuid NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  position_nr               integer NOT NULL CHECK (position_nr > 0 AND position_nr % 10 = 0),
  component_id              uuid REFERENCES components(id) ON DELETE RESTRICT,
  item_role                 text NOT NULL CHECK (item_role IN ('MAIN', 'OPTION')),
  item_group                text NOT NULL DEFAULT '',
  sku_snapshot              text,
  sap_material_nr_snapshot  text,
  shop_article_nr_snapshot  text,
  description               text NOT NULL,
  quantity_per_unit         integer NOT NULL CHECK (quantity_per_unit > 0),
  quantity                  integer NOT NULL CHECK (quantity > 0),
  unit_price_snapshot       numeric(12,2) CHECK (unit_price_snapshot IS NULL OR unit_price_snapshot >= 0),
  price_on_request          boolean NOT NULL DEFAULT false,
  discount_percent          numeric(5,2) NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
  net_unit_price            numeric(12,2),
  line_total_net            numeric(12,2),
  is_material_missing       boolean NOT NULL DEFAULT false,
  weight_kg                 numeric(10,3),
  configuration_details     jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(configuration_details) = 'object'),
  created_at                timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quote_id, position_nr),
  CONSTRAINT quote_items_price_or_request CHECK ((unit_price_snapshot IS NULL) = price_on_request),
  CONSTRAINT quote_items_net_unit CHECK (price_on_request OR net_unit_price = round(unit_price_snapshot * (100 - discount_percent) / 100, 2)),
  CONSTRAINT quote_items_line_total CHECK ((price_on_request AND net_unit_price IS NULL AND line_total_net IS NULL) OR line_total_net = net_unit_price * quantity),
  CONSTRAINT quote_items_missing_has_no_material CHECK (NOT is_material_missing OR component_id IS NULL)
);
COMMENT ON TABLE quote_items IS 'Belegpositionen (SAP: Positionen 10, 20, 30 …). unit_price_snapshot = Listenpreis zum Zeitpunkt der Speicherung.';
COMMENT ON COLUMN quote_items.quantity IS 'Gesamtmenge = quantity_per_unit × quotes.quantity.';
COMMENT ON COLUMN quote_items.price_on_request IS 'true = kein Listenpreis hinterlegt („auf Anfrage“).';
COMMENT ON COLUMN quote_items.is_material_missing IS 'true = für die gewählte Kombination ist in der Artikeltabelle kein Material hinterlegt.';
COMMENT ON COLUMN quote_items.configuration_details IS '{"position_key": text, "variant_values": {merkmal: wert}, "source": "table"|"fixed"}';
CREATE INDEX ix_quote_items_quote ON quote_items(quote_id);
CREATE INDEX ix_quote_items_component ON quote_items(component_id);
CREATE INDEX ix_quote_items_sap ON quote_items(sap_material_nr_snapshot);

/* Merkmalsbewertung je Beleg (SAP: E1CUVAL) */
CREATE TABLE quote_characteristic_values (
  quote_id            uuid NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  char_key            text NOT NULL,
  sort_order          integer NOT NULL,
  group_name          text NOT NULL DEFAULT '',
  characteristic_name text NOT NULL,
  sap_characteristic  text NOT NULL,
  value_key           text NOT NULL,
  value_code          text NOT NULL DEFAULT '',
  value_name          text NOT NULL DEFAULT '',
  PRIMARY KEY (quote_id, char_key)
);
CREATE INDEX ix_quote_characteristic_values_sap ON quote_characteristic_values(sap_characteristic, value_code);

CREATE FUNCTION guard_quote_children() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_status text;
  v_quote uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.quote_id ELSE NEW.quote_id END;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Gespeicherte Belegpositionen werden nicht geändert (%), sondern mit save_quote_atomic() als neue Version ersetzt.', TG_TABLE_NAME
      USING ERRCODE = 'SK403';
  END IF;
  SELECT status INTO v_status FROM quotes WHERE id = v_quote;
  IF FOUND AND quote_is_locked(v_status) THEN
    RAISE EXCEPTION 'Der Vorgang ist abgeschlossen (Status %); Positionen sind gesperrt.', v_status USING ERRCODE = 'SK423';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER trg_quote_items_guard BEFORE INSERT OR UPDATE OR DELETE ON quote_items FOR EACH ROW EXECUTE FUNCTION guard_quote_children();
CREATE TRIGGER trg_quote_characteristic_values_guard BEFORE INSERT OR UPDATE OR DELETE ON quote_characteristic_values FOR EACH ROW EXECUTE FUNCTION guard_quote_children();

/* Verlauf je Vorgang (Nachrichten, Statuswechsel, Änderungen); is_internal = nur für Mitarbeiter */
CREATE TABLE quote_events (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quote_id     uuid NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  at           timestamptz NOT NULL DEFAULT now(),
  actor_kind   text NOT NULL CHECK (actor_kind IN ('STAFF', 'CUSTOMER', 'GUEST', 'SYSTEM')),
  profile_id   uuid REFERENCES profiles(id) ON DELETE SET NULL,
  customer_id  uuid REFERENCES customers(id) ON DELETE SET NULL,
  actor_name   text NOT NULL DEFAULT '',
  event_type   text NOT NULL CHECK (event_type IN ('CREATED', 'CHANGED', 'STATUS', 'MESSAGE', 'NOTE', 'SHARED')),
  body         text NOT NULL DEFAULT '',
  is_internal  boolean NOT NULL DEFAULT false
);
CREATE INDEX ix_quote_events_quote ON quote_events(quote_id, id);
CREATE INDEX ix_quote_events_profile ON quote_events(profile_id);
CREATE INDEX ix_quote_events_customer ON quote_events(customer_id);

-- ---------------------------------------------------------------------
-- 6. Infrastruktur
-- ---------------------------------------------------------------------
/* Hochgeladene Dateien (Bilder, 3D-Modelle) mit optimierten Varianten */
CREATE TABLE assets (
  id           text PRIMARY KEY CHECK (id ~ '^[a-z0-9]{6,30}$'),
  name         text NOT NULL,
  mime         text NOT NULL,
  size_bytes   bigint NOT NULL CHECK (size_bytes >= 0),
  sha256       text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  kind         text NOT NULL CHECK (kind IN ('IMAGE', 'MODEL')),
  storage_key  text NOT NULL,
  variants     jsonb NOT NULL DEFAULT '{}'::jsonb,
  report       jsonb,
  product_id   text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   text NOT NULL DEFAULT ''
);
CREATE INDEX ix_assets_sha ON assets(sha256);
CREATE INDEX ix_assets_kind ON assets(kind, created_at DESC);

/* Protokoll sicherheits- und geschäftsrelevanter Aktionen */
CREATE TABLE audit_log (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at       timestamptz NOT NULL DEFAULT now(),
  actor    text NOT NULL DEFAULT '',
  action   text NOT NULL,
  object   text NOT NULL DEFAULT '',
  details  jsonb,
  ip       text NOT NULL DEFAULT ''
);
CREATE INDEX ix_audit_log_at ON audit_log(at DESC);

CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL);
CREATE TABLE counters (name text PRIMARY KEY, value integer NOT NULL CHECK (value >= 0));

-- ---------------------------------------------------------------------
-- 7. Funktionen
-- ---------------------------------------------------------------------
/* 7a Vorgangsnummer K<JJ>-<5-stellig laufend>, Zähler je Jahr, sicher bei parallelen Aufrufen */
CREATE FUNCTION next_quote_number() RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  v_year text := to_char(now() AT TIME ZONE 'Europe/Berlin', 'YY');
  v_n integer;
BEGIN
  INSERT INTO counters(name, value) VALUES ('konf' || v_year, 1)
    ON CONFLICT (name) DO UPDATE SET value = counters.value + 1
    RETURNING value INTO v_n;
  RETURN 'K' || v_year || '-' || lpad(v_n::text, 5, '0');
END $$;

/* 7b Katalog-Projektion aus der veröffentlichten Version eines Produkts neu aufbauen.
   Aufruf nach jeder Veröffentlichung, Statusänderung und bei der Erstbefüllung.
   Rückgabe: Anzahl Merkmale, Werte, Regeln, Positionen, Tabellenzeilen, Materialien. */
CREATE FUNCTION catalog_sync_projection(p_product_id text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  v_product   products%ROWTYPE;
  v_def       jsonb;
  v_version   integer;
  v_category  uuid;
  v_slug      text;
  r           record;
  e           record;
  v_rule      jsonb;
  v_effects   jsonb;
  v_type      text;
  v_sap       text;
  v_shop      text;
  v_component uuid;
  v_result    jsonb;
BEGIN
  PERFORM set_config('konfigurator.catalog_sync', 'on', true);
  SELECT * INTO v_product FROM products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produkt % gibt es nicht.', p_product_id USING ERRCODE = 'SK404';
  END IF;

  DELETE FROM compatibility_rules WHERE product_id = p_product_id;
  DELETE FROM bom_positions WHERE product_id = p_product_id;            -- Tabellenzeilen per CASCADE
  DELETE FROM product_characteristics WHERE product_id = p_product_id;  -- Werte per CASCADE

  v_version := v_product.published_version;
  IF v_version IS NOT NULL THEN
    SELECT definition INTO v_def FROM product_versions WHERE product_id = p_product_id AND version = v_version;
  END IF;

  -- Kategorie (aus der veröffentlichten Version, sonst aus dem Entwurf)
  v_slug := slugify(coalesce(v_def, v_product.draft) ->> 'category');
  IF v_slug IS NOT NULL THEN
    INSERT INTO product_categories(slug, name, sort_order, metadata)
      VALUES (v_slug, coalesce(v_def, v_product.draft) ->> 'category', v_product.sort_order,
              jsonb_build_object('family', coalesce(v_def, v_product.draft) ->> 'family'))
      ON CONFLICT (slug) DO UPDATE SET sort_order = least(product_categories.sort_order, EXCLUDED.sort_order)
      RETURNING id INTO v_category;
  END IF;
  UPDATE products SET category_id = v_category WHERE id = p_product_id AND category_id IS DISTINCT FROM v_category;

  IF v_def IS NOT NULL THEN
    -- Merkmale und Werte
    FOR r IN SELECT c.value AS ch, c.ordinality AS n FROM jsonb_array_elements(coalesce(v_def -> 'characteristics', '[]')) WITH ORDINALITY AS c LOOP
      INSERT INTO product_characteristics(product_id, char_key, product_version, name, sap_characteristic, value_type, unit,
          min_value, max_value, step_value, default_value, group_key, group_name, affects_number, sort_order, metadata)
        VALUES (p_product_id, r.ch ->> 'id', v_version, coalesce(r.ch ->> 'name', r.ch ->> 'id'), nullif(r.ch ->> 'sapName', ''),
          CASE coalesce(r.ch ->> 'type', 'choice') WHEN 'quantity' THEN 'QUANTITY' WHEN 'text' THEN 'TEXT' ELSE 'CHOICE' END,
          nullif(r.ch ->> 'unit', ''),
          CASE WHEN jsonb_typeof(r.ch -> 'min') = 'number' THEN (r.ch ->> 'min')::numeric END,
          CASE WHEN jsonb_typeof(r.ch -> 'max') = 'number' THEN (r.ch ->> 'max')::numeric END,
          CASE WHEN jsonb_typeof(r.ch -> 'step') = 'number' THEN (r.ch ->> 'step')::numeric END,
          r.ch ->> 'default', r.ch ->> 'group',
          (SELECT g ->> 'name' FROM jsonb_array_elements(coalesce(v_def -> 'groups', '[]')) g WHERE g ->> 'id' = r.ch ->> 'group' LIMIT 1),
          coalesce((r.ch ->> 'affectsNumber')::boolean, true) AND NOT coalesce((r.ch ->> 'scene')::boolean, false),
          r.n * 10,
          r.ch - ARRAY['id', 'name', 'sapName', 'type', 'unit', 'min', 'max', 'step', 'default', 'group', 'values', 'affectsNumber']);
      INSERT INTO product_characteristic_values(product_id, char_key, value_key, name, code, sort_order, specs)
        SELECT p_product_id, r.ch ->> 'id', v.value ->> 'id', coalesce(v.value ->> 'name', v.value ->> 'id'), v.value ->> 'code',
               v.ordinality * 10, v.value - ARRAY['id', 'name', 'code']
          FROM jsonb_array_elements(coalesce(r.ch -> 'values', '[]')) WITH ORDINALITY AS v;
    END LOOP;

    -- Regeln: eine Zeile je Regel × Wirkungsart × Zielmerkmal
    FOR r IN SELECT x.value AS rule, x.ordinality AS n FROM jsonb_array_elements(coalesce(v_def -> 'rules', '[]')) WITH ORDINALITY AS x LOOP
      v_rule := r.rule;
      v_effects := CASE jsonb_typeof(v_rule -> 'then') WHEN 'array' THEN v_rule -> 'then' WHEN 'object' THEN jsonb_build_array(v_rule -> 'then') ELSE '[]'::jsonb END;
      FOR e IN
        SELECT eff.value ->> 'c' AS target,
               CASE WHEN eff.value ? 'hide' THEN 'CONDITIONAL_SPEC'
                    WHEN eff.value ? 'set' THEN 'REQUIRES'
                    WHEN eff.value ? 'min' OR eff.value ? 'max' THEN 'MIN_MAX_QUANTITY'
                    ELSE 'EXCLUDES' END AS kind,
               jsonb_agg(eff.value ORDER BY eff.ordinality) AS effs
          FROM jsonb_array_elements(v_effects) WITH ORDINALITY AS eff
         WHERE coalesce(eff.value ->> 'c', '') <> ''
         GROUP BY 1, 2
      LOOP
        INSERT INTO compatibility_rules(product_id, product_version, rule_key, name, rule_type, target_category_id,
            source_characteristic, target_characteristic, condition_payload, error_message, severity, is_active, sort_order)
          VALUES (p_product_id, v_version, coalesce(v_rule ->> 'id', 'regel-' || r.n), left(coalesce(nullif(v_rule ->> 'message', ''), 'Regel ' || r.n), 200),
            e.kind, v_category, v_rule -> 'when' -> 0 ->> 'c', e.target,
            jsonb_build_object('when', coalesce(v_rule -> 'when', '[]'), 'then', e.effs, 'rule_index', r.n - 1),
            coalesce(nullif(v_rule ->> 'message', ''), 'Diese Kombination ist nicht möglich.'),
            'ERROR', coalesce((v_rule ->> 'enabled')::boolean, true), r.n * 10);
      END LOOP;
    END LOOP;
    -- Sichtbarkeitsbedingungen am Merkmal (showIf) als CONDITIONAL_SPEC
    INSERT INTO compatibility_rules(product_id, product_version, rule_key, name, rule_type, target_category_id,
        source_characteristic, target_characteristic, condition_payload, error_message, severity, is_active, sort_order)
      SELECT p_product_id, v_version, '_show_' || (c.value ->> 'id'), 'Sichtbarkeit ' || coalesce(c.value ->> 'name', c.value ->> 'id'),
             'CONDITIONAL_SPEC', v_category, c.value -> 'showIf' -> 0 ->> 'c', c.value ->> 'id',
             jsonb_build_object('showIf', c.value -> 'showIf', 'then', jsonb_build_array(jsonb_build_object('c', c.value ->> 'id', 'hide', true))),
             coalesce(nullif(c.value ->> 'showIfMessage', ''), '„' || coalesce(c.value ->> 'name', c.value ->> 'id') || '“ ist nur bei passender Auswahl verfügbar.'),
             'WARNING', true, 100000 + c.ordinality::integer
        FROM jsonb_array_elements(coalesce(v_def -> 'characteristics', '[]')) WITH ORDINALITY AS c
       WHERE jsonb_typeof(c.value -> 'showIf') = 'array' AND jsonb_array_length(c.value -> 'showIf') > 0;

    -- Stücklistenpositionen und Artikeltabellen (inkl. Materialstamm)
    FOR r IN SELECT p.value AS pos, p.ordinality AS n FROM jsonb_array_elements(coalesce(v_def -> 'positions', '[]')) WITH ORDINALITY AS p LOOP
      INSERT INTO bom_positions(product_id, position_key, product_version, role, name, item_group, quantity_expr, key_characteristics, condition_payload, sort_order)
        VALUES (p_product_id, r.pos ->> 'id', v_version, CASE WHEN r.pos ->> 'role' = 'main' THEN 'MAIN' ELSE 'OPTION' END,
          coalesce(r.pos ->> 'name', r.pos ->> 'id'), coalesce(r.pos ->> 'group', ''), coalesce(r.pos ->> 'qty', '1'),
          coalesce(ARRAY(SELECT jsonb_array_elements_text(coalesce(r.pos -> 'keys', '[]'))), '{}'),
          jsonb_build_object('when', coalesce(r.pos -> 'when', '[]')), r.n * 10);
      FOR e IN
        SELECT row_value AS rw, row_n FROM (
          SELECT x.value AS row_value, x.ordinality AS row_n FROM jsonb_array_elements(coalesce(r.pos -> 'rows', '[]')) WITH ORDINALITY AS x
          UNION ALL
          -- Position ohne Tabelle mit fester Nummer (pos.sap/pos.shop/pos.text)
          SELECT r.pos - ARRAY['rows', 'id', 'role', 'name', 'group', 'qty', 'keys', 'when', 'restrict'], 1
           WHERE jsonb_array_length(coalesce(r.pos -> 'rows', '[]')) = 0 AND (r.pos ? 'sap' OR r.pos ? 'shop' OR r.pos ? 'text')
        ) t
      LOOP
        v_sap := nullif(trim(coalesce(e.rw ->> 'sap', r.pos ->> 'sap', '')), '');
        v_shop := nullif(trim(coalesce(e.rw ->> 'shop', r.pos ->> 'shop', '')), '');
        IF position('{' IN coalesce(v_sap, '')) > 0 THEN v_sap := NULL; END IF;   -- Vorlage, keine Materialnummer
        IF position('{' IN coalesce(v_shop, '')) > 0 THEN v_shop := NULL; END IF;
        v_component := NULL;
        IF v_sap IS NOT NULL OR v_shop IS NOT NULL THEN
          INSERT INTO components AS cm (sku, sap_material_nr, shop_article_nr, category_id, name, description, base_price, specs, image_url, sort_order)
            VALUES (CASE WHEN v_sap IS NULL THEN v_shop WHEN v_shop IS NULL THEN 'SAP-' || v_sap ELSE v_shop || '/' || v_sap END,
                    v_sap, v_shop, v_category,
                    left(coalesce(nullif(e.rw ->> 'text', ''), nullif(r.pos ->> 'text', ''), r.pos ->> 'name', v_shop, v_sap), 300),
                    coalesce(r.pos ->> 'name', ''),
                    CASE WHEN jsonb_typeof(e.rw -> 'price') = 'number' THEN round((e.rw ->> 'price')::numeric, 2) END,
                    jsonb_strip_nulls(jsonb_build_object('weight_kg', e.rw -> 'weight', 'products', jsonb_build_array(p_product_id))),
                    v_def -> 'images' ->> 0, r.n * 10)
            ON CONFLICT ON CONSTRAINT components_material_identity DO UPDATE SET
              name = EXCLUDED.name,
              base_price = EXCLUDED.base_price,
              category_id = coalesce(cm.category_id, EXCLUDED.category_id),
              specs = cm.specs || jsonb_strip_nulls(jsonb_build_object('weight_kg', EXCLUDED.specs -> 'weight_kg'))
                      || jsonb_build_object('products', (SELECT jsonb_agg(DISTINCT x) FROM jsonb_array_elements_text(coalesce(cm.specs -> 'products', '[]') || jsonb_build_array(p_product_id)) x)),
              image_url = coalesce(cm.image_url, EXCLUDED.image_url)
            RETURNING id INTO v_component;
        END IF;
        INSERT INTO variant_table_rows(product_id, position_key, row_index, characteristic_values, component_id, material_text, list_price, weight_kg, note)
          VALUES (p_product_id, r.pos ->> 'id', e.row_n, coalesce(e.rw -> 'v', '{}'), v_component,
                  coalesce(e.rw ->> 'text', r.pos ->> 'text', ''),
                  CASE WHEN jsonb_typeof(e.rw -> 'price') = 'number' THEN round((e.rw ->> 'price')::numeric, 2) END,
                  CASE WHEN jsonb_typeof(e.rw -> 'weight') = 'number' THEN (e.rw ->> 'weight')::numeric END,
                  coalesce(e.rw ->> 'note', ''));
      END LOOP;
    END LOOP;
  END IF;

  -- Aktiv = Material kommt in einem für Kunden sichtbaren Produkt vor
  UPDATE components c SET is_active = EXISTS (
      SELECT 1 FROM variant_table_rows vr JOIN products p ON p.id = vr.product_id
       WHERE vr.component_id = c.id AND p.status = 'LIVE')
   WHERE c.is_active IS DISTINCT FROM EXISTS (
      SELECT 1 FROM variant_table_rows vr JOIN products p ON p.id = vr.product_id
       WHERE vr.component_id = c.id AND p.status = 'LIVE');

  SELECT jsonb_build_object(
      'product', p_product_id, 'version', v_version,
      'characteristics', (SELECT count(*) FROM product_characteristics WHERE product_id = p_product_id),
      'values', (SELECT count(*) FROM product_characteristic_values WHERE product_id = p_product_id),
      'rules', (SELECT count(*) FROM compatibility_rules WHERE product_id = p_product_id),
      'positions', (SELECT count(*) FROM bom_positions WHERE product_id = p_product_id),
      'rows', (SELECT count(*) FROM variant_table_rows WHERE product_id = p_product_id),
      'components', (SELECT count(DISTINCT component_id) FROM variant_table_rows WHERE product_id = p_product_id))
    INTO v_result;
  RETURN v_result;
END $$;
COMMENT ON FUNCTION catalog_sync_projection(text) IS 'Baut die Katalog-Projektion (Merkmale, Werte, Regeln, Positionen, Artikeltabellen, Materialstamm) aus der veröffentlichten Version neu auf.';

/* 7c Positionen und Merkmalsbewertung eines Belegs ersetzen (Rechnung in der Datenbank).
   Menge = quantity_per_unit × quotes.quantity; Nettoeinzelpreis = round(Liste × (100 − Rabatt %) / 100, 2)
   mit dem Rabatt des Belegkopfs; Zeilensumme = Nettoeinzelpreis × Menge. Material über das Paar
   (SAP-Nummer, Shop-Nummer) im Materialstamm. Aufruf nur aus save_quote_atomic() und dem Legacy-Upgrade. */
CREATE FUNCTION quote_replace_items(p_quote_id uuid, p_items jsonb, p_characteristics jsonb) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  v_head  quotes%ROWTYPE;
  v_items integer;
BEGIN
  SELECT * INTO v_head FROM quotes WHERE id = p_quote_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vorgang nicht gefunden.' USING ERRCODE = 'SK404';
  END IF;
  DELETE FROM quote_items WHERE quote_id = p_quote_id;
  DELETE FROM quote_characteristic_values WHERE quote_id = p_quote_id;
  INSERT INTO quote_items(quote_id, position_nr, component_id, item_role, item_group, sku_snapshot, sap_material_nr_snapshot,
      shop_article_nr_snapshot, description, quantity_per_unit, quantity, unit_price_snapshot, price_on_request, discount_percent,
      net_unit_price, line_total_net, is_material_missing, weight_kg, configuration_details)
    SELECT p_quote_id, i.position_nr, c.id, i.item_role, coalesce(i.item_group, ''), c.sku, nullif(i.sap_material_nr, ''), nullif(i.shop_article_nr, ''),
           coalesce(nullif(i.description, ''), '(ohne Bezeichnung)'), i.quantity_per_unit, i.quantity_per_unit * v_head.quantity,
           round(i.unit_price, 2), i.unit_price IS NULL, v_head.discount_percent,
           CASE WHEN i.unit_price IS NOT NULL THEN round(round(i.unit_price, 2) * (100 - v_head.discount_percent) / 100, 2) END,
           CASE WHEN i.unit_price IS NOT NULL THEN round(round(i.unit_price, 2) * (100 - v_head.discount_percent) / 100, 2) * i.quantity_per_unit * v_head.quantity END,
           coalesce(i.is_material_missing, false), i.weight_kg, coalesce(i.configuration_details, '{}')
      FROM jsonb_to_recordset(p_items) AS i(position_nr integer, item_role text, item_group text, sap_material_nr text, shop_article_nr text,
             description text, quantity_per_unit integer, unit_price numeric, weight_kg numeric, is_material_missing boolean, configuration_details jsonb)
      LEFT JOIN components c ON NOT coalesce(i.is_material_missing, false)
        AND c.sap_material_nr IS NOT DISTINCT FROM nullif(i.sap_material_nr, '')
        AND c.shop_article_nr IS NOT DISTINCT FROM nullif(i.shop_article_nr, '')
        AND (nullif(i.sap_material_nr, '') IS NOT NULL OR nullif(i.shop_article_nr, '') IS NOT NULL);
  GET DIAGNOSTICS v_items = ROW_COUNT;
  INSERT INTO quote_characteristic_values(quote_id, char_key, sort_order, group_name, characteristic_name, sap_characteristic, value_key, value_code, value_name)
    SELECT p_quote_id, x.char_key, x.sort_order, coalesce(x.group_name, ''), x.characteristic_name, x.sap_characteristic,
           coalesce(x.value_key, ''), coalesce(x.value_code, ''), coalesce(x.value_name, '')
      FROM jsonb_to_recordset(p_characteristics) AS x(char_key text, sort_order integer, group_name text, characteristic_name text,
             sap_characteristic text, value_key text, value_code text, value_name text);
  RETURN v_items;
END $$;

/* 7d Kopfsummen aus den Positionen (nur wenn jede Position einen Preis und ein Material hat, sonst NULL) */
CREATE FUNCTION quote_recalculate_totals(p_quote_id uuid) RETURNS quotes LANGUAGE plpgsql AS $$
DECLARE
  v_row quotes%ROWTYPE;
BEGIN
  UPDATE quotes q SET
      prices_complete = s.complete,
      subtotal_net   = CASE WHEN s.complete THEN s.subtotal END,
      discount_total = CASE WHEN s.complete THEN s.subtotal - s.net END,
      total_net      = CASE WHEN s.complete THEN s.net END,
      total_gross    = CASE WHEN s.complete THEN round(s.net * (1 + q.vat_rate), 2) END
    FROM (SELECT count(*) > 0 AND coalesce(bool_and(NOT price_on_request AND NOT is_material_missing), false) AS complete,
                 sum(unit_price_snapshot * quantity) AS subtotal, sum(line_total_net) AS net
            FROM quote_items WHERE quote_id = p_quote_id) s
   WHERE q.id = p_quote_id
   RETURNING q.* INTO v_row;
  RETURN v_row;
END $$;

/* 7e Angebot atomar speichern: Belegkopf anlegen/aktualisieren und Positionen + Merkmalsbewertung ersetzen.
   p_quote            Kopf (siehe QuoteSaveInput in server/lib/data/domain.types.d.ts)
   p_items            [{position_nr, item_role, item_group, sap_material_nr, shop_article_nr, description,
                        quantity_per_unit, unit_price (Listenpreis, NULL = auf Anfrage), weight_kg,
                        is_material_missing, configuration_details}]
   p_characteristics  [{char_key, sort_order, group_name, characteristic_name, sap_characteristic, value_key, value_code, value_name}]
   p_expected_version Erwartete Version bei Änderungen (NULL = keine Prüfung)
   Die Datenbank rechnet (quote_replace_items, quote_recalculate_totals): Nettoeinzelpreis =
   Listenpreis × (100 − Rabatt %) / 100 (kaufmännisch gerundet), Zeilensumme = Nettoeinzelpreis × Menge,
   Kopfsummen aus den Positionen. */
CREATE FUNCTION save_quote_atomic(p_quote jsonb, p_items jsonb, p_characteristics jsonb, p_expected_version integer DEFAULT NULL)
RETURNS quotes LANGUAGE plpgsql AS $$
DECLARE
  v_old       quotes%ROWTYPE;
  v_row       quotes%ROWTYPE;
  v_id        uuid := nullif(p_quote ->> 'id', '')::uuid;
  v_discount  numeric(5,2) := coalesce((p_quote ->> 'discount_percent')::numeric, 0);
BEGIN
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_typeof(p_characteristics) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Positionen und Merkmale müssen als Liste übergeben werden.' USING ERRCODE = 'SK400';
  END IF;

  IF v_id IS NULL THEN
    IF quote_is_locked(coalesce(p_quote ->> 'status', 'DRAFT')) THEN
      RAISE EXCEPTION 'Ein neuer Vorgang kann nicht direkt mit dem Status % angelegt werden.', p_quote ->> 'status'
        USING ERRCODE = 'SK400', HINT = 'Zuerst speichern, danach den Status ändern.';
    END IF;
    INSERT INTO quotes(quote_number, title, product_id, product_version, customer_id, sales_user_id, status, ui_config_state,
        calculation_snapshot, quantity, product_number, currency, vat_rate, discount_percent, notes, contact, thumbnail,
        is_shared_with_customer, source, submitted_at, copied_from_quote_id, updated_by_name)
      VALUES (coalesce(nullif(p_quote ->> 'quote_number', ''), next_quote_number()), p_quote ->> 'title', p_quote ->> 'product_id',
        (p_quote ->> 'product_version')::integer, (p_quote ->> 'customer_id')::uuid, (p_quote ->> 'sales_user_id')::uuid,
        coalesce(p_quote ->> 'status', 'DRAFT'), coalesce(p_quote -> 'ui_config_state', '{}'), coalesce(p_quote -> 'calculation_snapshot', '{}'),
        coalesce((p_quote ->> 'quantity')::integer, 1), p_quote ->> 'product_number', coalesce(p_quote ->> 'currency', 'EUR'),
        coalesce((p_quote ->> 'vat_rate')::numeric, 0.19), v_discount, coalesce(p_quote ->> 'notes', ''),
        CASE WHEN jsonb_typeof(p_quote -> 'contact') = 'object' THEN p_quote -> 'contact' END, p_quote ->> 'thumbnail',
        coalesce((p_quote ->> 'is_shared_with_customer')::boolean, false), coalesce(p_quote ->> 'source', 'CUSTOMER'),
        (p_quote ->> 'submitted_at')::timestamptz, (p_quote ->> 'copied_from_quote_id')::uuid, coalesce(p_quote ->> 'updated_by_name', ''))
      RETURNING * INTO v_row;
  ELSE
    SELECT * INTO v_old FROM quotes WHERE id = v_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Vorgang nicht gefunden.' USING ERRCODE = 'SK404';
    END IF;
    IF p_expected_version IS NOT NULL AND p_expected_version <> v_old.version THEN
      RAISE EXCEPTION 'Der Vorgang % wurde inzwischen geändert (Version % statt %).', v_old.quote_number, v_old.version, p_expected_version
        USING ERRCODE = 'SK409', DETAIL = coalesce(v_old.updated_by_name, '');
    END IF;
    IF quote_is_locked(v_old.status) THEN
      RAISE EXCEPTION 'Der Vorgang % ist abgeschlossen (Status %).', v_old.quote_number, v_old.status USING ERRCODE = 'SK423';
    END IF;
    UPDATE quotes SET
        title = coalesce(nullif(p_quote ->> 'title', ''), title),
        product_version = CASE WHEN p_quote ? 'product_version' THEN (p_quote ->> 'product_version')::integer ELSE product_version END,
        customer_id = CASE WHEN p_quote ? 'customer_id' THEN (p_quote ->> 'customer_id')::uuid ELSE customer_id END,
        ui_config_state = coalesce(p_quote -> 'ui_config_state', ui_config_state),
        calculation_snapshot = coalesce(p_quote -> 'calculation_snapshot', calculation_snapshot),
        quantity = coalesce((p_quote ->> 'quantity')::integer, quantity),
        product_number = coalesce(p_quote ->> 'product_number', product_number),
        currency = coalesce(p_quote ->> 'currency', currency),
        vat_rate = coalesce((p_quote ->> 'vat_rate')::numeric, vat_rate),
        discount_percent = v_discount,
        notes = CASE WHEN p_quote ? 'notes' THEN coalesce(p_quote ->> 'notes', '') ELSE notes END,
        thumbnail = coalesce(p_quote ->> 'thumbnail', thumbnail),
        updated_by_name = coalesce(p_quote ->> 'updated_by_name', updated_by_name),
        version = version + 1
      WHERE id = v_id
      RETURNING * INTO v_row;
  END IF;

  PERFORM quote_replace_items(v_row.id, p_items, p_characteristics);
  SELECT * INTO v_row FROM quote_recalculate_totals(v_row.id);
  RETURN v_row;
END $$;
COMMENT ON FUNCTION save_quote_atomic(jsonb, jsonb, jsonb, integer) IS 'Speichert Belegkopf, Positionen und Merkmalsbewertung in einer Transaktion. Fehlercodes: SK400 Eingabe, SK404 fehlt, SK409 Version veraltet, SK423 abgeschlossen.';

-- ---------------------------------------------------------------------
-- 8. Sichten
-- ---------------------------------------------------------------------
/* SAP-Export: eine Zeile je Belegposition mit Kopf-, Kunden- und Vertriebsdaten */
CREATE VIEW v_sap_quote_export WITH (security_invoker = true) AS
SELECT
  q.id                                         AS quote_id,
  q.quote_number,
  q.version                                    AS quote_version,
  q.status                                     AS quote_status,
  q.sap_sync_status,
  q.sap_document_nr,
  q.created_at                                 AS quote_created_at,
  q.submitted_at                               AS quote_submitted_at,
  q.valid_until,
  q.currency,
  q.vat_rate,
  q.quantity                                   AS configuration_quantity,
  q.product_id,
  q.product_version,
  q.product_number                             AS end_product_number,
  pn.base_material,
  pn.type_key,
  c.id                                         AS customer_id,
  c.sap_debitor_id,
  coalesce(c.company_name, q.contact ->> 'unternehmen', q.contact ->> 'name') AS customer_company,
  c.billing_address,
  p.id                                         AS sales_user_id,
  p.full_name                                  AS sales_user_name,
  p.email                                      AS sales_user_email,
  p.sap_sales_person_code,
  i.position_nr,
  i.item_role,
  i.item_group,
  coalesce(cm.sap_material_nr, i.sap_material_nr_snapshot) AS sap_material_nr,
  coalesce(cm.shop_article_nr, i.shop_article_nr_snapshot) AS shop_article_nr,
  coalesce(cm.sku, i.sku_snapshot)             AS sku,
  i.description,
  i.quantity,
  'ST'::text                                   AS unit_of_measure,
  i.unit_price_snapshot                        AS list_unit_price,
  i.discount_percent,
  i.net_unit_price,
  i.line_total_net,
  i.price_on_request,
  i.is_material_missing,
  q.total_net                                  AS quote_total_net,
  q.total_gross                                AS quote_total_gross
FROM quotes q
JOIN quote_items i            ON i.quote_id = q.id
LEFT JOIN customers c         ON c.id = q.customer_id
LEFT JOIN profiles p          ON p.id = q.sales_user_id
LEFT JOIN components cm       ON cm.id = i.component_id
LEFT JOIN product_numbers pn  ON pn.product_number = q.product_number;
COMMENT ON VIEW v_sap_quote_export IS 'SAP-Belegpositionen inkl. sap_debitor_id und sap_material_nr. Filter z. B. WHERE sap_sync_status = ''READY_FOR_SAP''.';

/* Merkmalsbewertung je Beleg (SAP-Variantenkonfiguration E1CUVAL) */
CREATE VIEW v_sap_quote_characteristics WITH (security_invoker = true) AS
SELECT q.id AS quote_id, q.quote_number, q.version AS quote_version, q.sap_sync_status,
       pn.base_material, v.sort_order, v.char_key, v.group_name, v.characteristic_name, v.sap_characteristic,
       v.value_key, v.value_code, v.value_name
FROM quotes q
JOIN quote_characteristic_values v ON v.quote_id = q.id
LEFT JOIN product_numbers pn ON pn.product_number = q.product_number;

/* Datenqualität des Materialstamms: Nummern, die mehreren Materialien zugeordnet sind */
CREATE VIEW v_catalog_data_issues WITH (security_invoker = true) AS
SELECT 'SAP_NR_MEHRFACH'::text AS issue, sap_material_nr AS number, count(*) AS components,
       string_agg(sku || ' – ' || name, ' | ' ORDER BY sku) AS details
  FROM components WHERE sap_material_nr IS NOT NULL GROUP BY sap_material_nr HAVING count(*) > 1
UNION ALL
SELECT 'SHOP_NR_MEHRFACH', shop_article_nr, count(*), string_agg(sku || ' – ' || name, ' | ' ORDER BY sku)
  FROM components WHERE shop_article_nr IS NOT NULL GROUP BY shop_article_nr HAVING count(*) > 1
UNION ALL
SELECT 'PREIS_UNEINHEITLICH', cm.sku, count(DISTINCT vr.list_price), string_agg(DISTINCT vr.product_id || ': ' || coalesce(vr.list_price::text, 'auf Anfrage'), ' | ')
  FROM components cm JOIN variant_table_rows vr ON vr.component_id = cm.id
 GROUP BY cm.sku HAVING count(DISTINCT coalesce(vr.list_price, -1)) > 1;
COMMENT ON VIEW v_catalog_data_issues IS 'Befunde in den Quelldaten, die vor einer SAP-Anbindung fachlich geklärt werden müssen.';

-- ---------------------------------------------------------------------
-- 9. Row Level Security
-- ---------------------------------------------------------------------
/* Zugriffsmodell: Ausschließlich der Server greift zu – als Tabellenbesitzer (Rolle postgres in
   Supabase), für den RLS nicht gilt. Die Supabase-Daten-API (PostgREST, Rollen anon und
   authenticated) erhält KEINEN Zugriff: RLS ist überall aktiv und es gibt bewusst keine
   Freigabe-Policy; zusätzlich werden alle Rechte entzogen. Fachliche Rechte (Vertrieb sieht nur
   eigene Kunden usw.) prüft der Service-Layer (server/lib/data/), siehe Dokumentation. */
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['schema_migrations', 'profiles', 'customers', 'sessions', 'auth_tokens', 'auth_throttle',
      'product_categories', 'products', 'product_versions', 'components', 'product_characteristics',
      'product_characteristic_values', 'compatibility_rules', 'bom_positions', 'variant_table_rows', 'product_numbers',
      'quotes', 'quote_items', 'quote_characteristic_values', 'quote_events', 'assets', 'audit_log', 'settings', 'counters'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated';
    EXECUTE 'REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated';
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION set_updated_at(), guard_catalog_projection(), slugify(text), guard_product_version_immutable(),
  quote_is_locked(text), guard_quote_update(), guard_quote_children(), next_quote_number(), catalog_sync_projection(text),
  quote_replace_items(uuid, jsonb, jsonb), quote_recalculate_totals(uuid), save_quote_atomic(jsonb, jsonb, jsonb, integer) FROM PUBLIC;

INSERT INTO schema_migrations(version, name) VALUES ('0001', 'initial_schema');
