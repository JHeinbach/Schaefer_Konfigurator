-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0015: PIM-Anbindung (INCONY ANTEROS, Datei-Import)
-- Inhalt
--   1. pim_import_runs            Importläufe (Datei, Typ, Modus, Ergebnis, Fehlerprotokoll)
--   2. pim_product_series         Produktreihen (z. B. is-1_serverracks)
--   3. pim_products               Artikel nach Artikelnummer (code), vollständig oder nur als Referenz
--   4. pim_product_relations      Beziehungen Hauptartikel → Zielartikel (Typ ACC, später weitere), n:m
--   5. pim_product_assets         3D-Modelle und Bilder je Artikel (manuell gepflegt, vom Import nie angefasst)
--   6. pim_configuration_rules    Mengen-, Kompatibilitäts- und Einbauregeln (manuell gepflegt, vom Import nie angefasst)
-- Der Import schreibt nur in 1–4. Nichts wird gelöscht: Was in einem vollständigen Export fehlt, wird
-- als nicht mehr aktiv markiert (active = false) und bleibt samt Verlauf erhalten.
-- Preise aus dem PIM (list_price_net) sind Listenpreise, keine Shop-Verkaufspreise; die Konfigurator-Schnittstelle liefert sie nicht aus.
-- =====================================================================

CREATE TABLE pim_import_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  file_name text NOT NULL CHECK (length(file_name) <= 300),
  file_sha256 text NOT NULL,
  import_type text NOT NULL CHECK (import_type IN ('produkte', 'relationen', 'reihe', 'sap-merkmale')),
  mode text NOT NULL CHECK (mode IN ('voll', 'delta')),
  source text NOT NULL DEFAULT 'upload' CHECK (source IN ('upload', 'verzeichnis', 'sftp')),
  scope text NOT NULL DEFAULT '' CHECK (length(scope) <= 200),
  status text NOT NULL CHECK (status IN ('abgeschlossen', 'mit_fehlern', 'fehlgeschlagen')),
  counts jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(counts) = 'object'),
  messages jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(messages) = 'array'),
  started_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_pim_import_runs_created ON pim_import_runs(created_at DESC);

CREATE TABLE pim_product_series (
  code text PRIMARY KEY CHECK (code ~ '^[^[:cntrl:]]{1,80}$'),
  name text NOT NULL DEFAULT '' CHECK (length(name) <= 300),
  title text NOT NULL DEFAULT '' CHECK (length(title) <= 300),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 20000),
  category text NOT NULL DEFAULT '' CHECK (length(category) <= 300),
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  content_hash text NOT NULL DEFAULT '',
  last_import_run_id bigint REFERENCES pim_import_runs(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_pim_series_run ON pim_product_series(last_import_run_id);

CREATE TABLE pim_products (
  code text PRIMARY KEY CHECK (code ~ '^[^[:cntrl:]]{1,80}$'),
  name text NOT NULL DEFAULT '' CHECK (length(name) <= 400),
  name_external text NOT NULL DEFAULT '' CHECK (length(name_external) <= 400),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 20000),
  series_code text REFERENCES pim_product_series(code),
  category text NOT NULL DEFAULT '' CHECK (length(category) <= 300),
  kind text NOT NULL DEFAULT 'artikel' CHECK (kind IN ('schrank', 'zubehoer', 'artikel')),
  data_status text NOT NULL DEFAULT 'referenz' CHECK (data_status IN ('vollstaendig', 'referenz')),
  lifecycle text NOT NULL DEFAULT '' CHECK (length(lifecycle) <= 60),
  active boolean NOT NULL DEFAULT true,
  params jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(params) = 'object'),
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  list_price_net numeric(12,2) CHECK (list_price_net IS NULL OR list_price_net >= 0),
  anteros_import_id text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'ANTEROS' CHECK (length(source) <= 40),
  content_hash text NOT NULL DEFAULT '',
  last_import_run_id bigint REFERENCES pim_import_runs(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_pim_products_series ON pim_products(series_code) WHERE series_code IS NOT NULL;
CREATE INDEX ix_pim_products_kind ON pim_products(kind, active);
CREATE INDEX ix_pim_products_run ON pim_products(last_import_run_id);

CREATE TABLE pim_product_relations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  from_code text NOT NULL REFERENCES pim_products(code),
  to_code text NOT NULL REFERENCES pim_products(code),
  relation_type text NOT NULL CHECK (relation_type ~ '^[A-Z][A-Z0-9_]{0,19}$'),
  active boolean NOT NULL DEFAULT true,
  source text NOT NULL DEFAULT 'ANTEROS' CHECK (length(source) <= 40),
  last_import_run_id bigint REFERENCES pim_import_runs(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (from_code, to_code, relation_type),
  CHECK (from_code <> to_code)
);
CREATE INDEX ix_pim_relations_to ON pim_product_relations(to_code);
CREATE INDEX ix_pim_relations_run ON pim_product_relations(last_import_run_id);

CREATE TABLE pim_product_assets (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_code text NOT NULL REFERENCES pim_products(code),
  kind text NOT NULL CHECK (kind IN ('modell', 'bild', 'datenblatt')),
  ref text NOT NULL CHECK (length(ref) BETWEEN 1 AND 500),
  mount jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(mount) = 'object'),
  sort integer NOT NULL DEFAULT 0,
  updated_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_code, kind, ref)
);

CREATE TABLE pim_configuration_rules (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_code text REFERENCES pim_products(code),
  series_code text REFERENCES pim_product_series(code),
  accessory_code text NOT NULL REFERENCES pim_products(code),
  min_qty integer NOT NULL DEFAULT 0 CHECK (min_qty >= 0),
  max_qty integer CHECK (max_qty IS NULL OR max_qty >= 0),
  conditions jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(conditions) = 'object'),
  mount_positions jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(mount_positions) = 'array'),
  depends_on jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(depends_on) = 'array'),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  updated_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(product_code, series_code) = 1),
  CHECK (max_qty IS NULL OR max_qty >= min_qty)
);
CREATE UNIQUE INDEX ux_pim_rules_product ON pim_configuration_rules(product_code, accessory_code) WHERE product_code IS NOT NULL;
CREATE UNIQUE INDEX ux_pim_rules_series ON pim_configuration_rules(series_code, accessory_code) WHERE series_code IS NOT NULL;
CREATE INDEX ix_pim_rules_accessory ON pim_configuration_rules(accessory_code);

-- Schutz wie bei allen Fachdaten: nur über den Server, kein Leeren ganzer Tabellen
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['pim_import_runs', 'pim_product_series', 'pim_products', 'pim_product_relations', 'pim_product_assets', 'pim_configuration_rules'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE %I FROM PUBLIC', t);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN EXECUTE format('REVOKE ALL ON TABLE %I FROM anon', t); END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN EXECUTE format('REVOKE ALL ON TABLE %I FROM authenticated', t); END IF;
    EXECUTE format('CREATE TRIGGER trg_%s_no_truncate BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION guard_no_truncate()', t, t);
  END LOOP;
END $$;

COMMENT ON TABLE pim_products IS 'Artikel aus dem PIM (ANTEROS), Schlüssel ist die Artikelnummer code. data_status = referenz: nur als Zubehör-Ziel bekannt, Stammdaten fehlen noch.';
COMMENT ON TABLE pim_product_relations IS 'Beziehungen Hauptartikel → Zielartikel; ACC = Zubehör. Bedeutet NICHT, dass das Zubehör fest eingebaut oder in beliebiger Menge montierbar ist – das regelt pim_configuration_rules.';
COMMENT ON TABLE pim_product_assets IS 'Manuell gepflegte 3D-Modell-/Bildzuordnung je Artikelnummer; der PIM-Import ändert diese Tabelle nie.';
COMMENT ON TABLE pim_configuration_rules IS 'Manuell gepflegte Mengen- und Einbauregeln; der PIM-Import ändert diese Tabelle nie.';
COMMENT ON COLUMN pim_products.list_price_net IS 'Listenpreis netto aus dem PIM – kein verbindlicher Shop-Verkaufspreis, wird nicht an Kunden ausgeliefert.';
INSERT INTO schema_migrations(version, name) VALUES ('0015', 'pim_anteros');
