-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0016: Datenherkunft und SAP-Konfigurationsmöglichkeiten
-- Inhalt
--   1. products.data_origin: 'echt' (aus echten Unterlagen, z. B. ANTEROS-Export) oder 'generiert' (Beispieldaten)
--      Bestehende Produkte gelten als generiert; der Kleiderspind BA26 ist echt.
--      Welche Seite der Konfigurator zeigt, regelt die Einstellung „kundensicht“ (datenquelle, Standard echt).
--   2. sap_option_values: Konfigurationsmöglichkeiten aus SAP (Merkmal → Werte), verlustfrei aus einer
--      hochgeladenen Liste; der Import deaktiviert nur, löscht nie
-- =====================================================================

ALTER TABLE products ADD COLUMN data_origin text NOT NULL DEFAULT 'generiert' CHECK (data_origin IN ('echt', 'generiert'));
COMMENT ON COLUMN products.data_origin IS 'Herkunft der Produktdaten: echt (echte Unterlagen, z. B. ANTEROS) oder generiert (Beispieldaten). Der Schalter datenquelle in settings.kundensicht wählt, was der Konfigurator zeigt.';
UPDATE products SET data_origin = 'echt' WHERE id = 'kleiderspind-ba26';

CREATE TABLE sap_option_values (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  characteristic text NOT NULL CHECK (length(characteristic) BETWEEN 1 AND 120),
  characteristic_name text NOT NULL DEFAULT '' CHECK (length(characteristic_name) <= 300),
  value text NOT NULL CHECK (length(value) BETWEEN 1 AND 200),
  value_name text NOT NULL DEFAULT '' CHECK (length(value_name) <= 300),
  class_name text NOT NULL DEFAULT '' CHECK (length(class_name) <= 120),
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  active boolean NOT NULL DEFAULT true,
  last_import_run_id bigint REFERENCES pim_import_runs(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_name, characteristic, value)
);
CREATE INDEX ix_sap_option_values_run ON sap_option_values(last_import_run_id);
ALTER TABLE sap_option_values ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE sap_option_values FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN EXECUTE 'REVOKE ALL ON TABLE sap_option_values FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN EXECUTE 'REVOKE ALL ON TABLE sap_option_values FROM authenticated'; END IF;
END $$;
CREATE TRIGGER trg_sap_option_values_no_truncate BEFORE TRUNCATE ON sap_option_values FOR EACH STATEMENT EXECUTE FUNCTION guard_no_truncate();
COMMENT ON TABLE sap_option_values IS 'Konfigurationsmöglichkeiten aus SAP (Klasse, Merkmal, Wert) – Grundlage für echte Auswahlmöglichkeiten im Konfigurator.';

INSERT INTO schema_migrations(version, name) VALUES ('0016', 'datenherkunft');
