-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0019: Codes für Sonderkonfigurationen
-- Inhalt
--   1. special_configurations: eine Sonderausführung (z. B. Kleiderspind mit frei eingeteiltem Innenleben,
--      eigener Abteilzahl, Trennwand, Sonderfarben) unter einem eigenen Code, damit sie sich speichern,
--      zwischen Konfigurationen mitnehmen und weitergeben lässt (Kunde ↔ Vertrieb).
--        code          z. B. KLEID-S7K3M9Q2-4 (über GET /api/nummer/:nr zu öffnen, wie Konfigurationscodes)
--        product_id    Produkt
--        base_number   Konfigurationscode der Merkmale (product_numbers), falls schon vergeben
--        option_values Merkmalswerte (wie quotes.ui_config_state.values)
--        layout        Sonderausführung in Kurzform (betriebseinrichtung/gemeinsam/spind-innen.js)
--        content_hash  SHA-256 über Produkt, Werte und Kurzform: gleiche Ausführung → immer derselbe Code
--   2. Nur über den Service-Layer (catalogService.registerSonderCode / lookupSonderCode); RLS an, kein Zugriff für anon
-- =====================================================================

CREATE TABLE special_configurations (
  code text PRIMARY KEY CHECK (code ~ '^[A-Z0-9][A-Z0-9-]{2,60}$'),
  product_id text NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  base_number text NOT NULL DEFAULT '' CHECK (length(base_number) <= 80),
  option_values jsonb NOT NULL CHECK (jsonb_typeof(option_values) = 'object'),
  layout text NOT NULL CHECK (length(layout) BETWEEN 1 AND 4000),
  content_hash text NOT NULL CHECK (content_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, content_hash)
);
ALTER TABLE special_configurations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE special_configurations FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN EXECUTE 'REVOKE ALL ON TABLE special_configurations FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN EXECUTE 'REVOKE ALL ON TABLE special_configurations FROM authenticated'; END IF;
END $$;
CREATE TRIGGER trg_special_configurations_no_truncate BEFORE TRUNCATE ON special_configurations FOR EACH STATEMENT EXECUTE FUNCTION guard_no_truncate();
COMMENT ON TABLE special_configurations IS 'Sonderkonfigurationen unter eigenem Code (z. B. Kleiderspind mit frei eingeteiltem Innenleben): speichern, mitnehmen, zwischen Kunde und Vertrieb weitergeben. Gleiche Ausführung → derselbe Code (content_hash).';

INSERT INTO schema_migrations(version, name) VALUES ('0019', 'sonderkonfigurationen');
