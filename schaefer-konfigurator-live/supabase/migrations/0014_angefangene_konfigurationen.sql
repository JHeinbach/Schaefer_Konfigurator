-- =====================================================================
-- SCHÄFER – automatisch gesicherte Kundenkonfigurationen
-- Inhalt: getrennte Ablage, Eigentümer, optimistische Versionen, RLS, Papierkorb.
-- Kein Vorgang/Angebot wird durch eine automatische Sicherung angelegt oder geändert.
-- =====================================================================
CREATE TABLE configuration_drafts (
  id uuid PRIMARY KEY,
  customer_id uuid REFERENCES customers(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products(id),
  area text NOT NULL CHECK (area IN ('betrieb', 'rack')),
  name text NOT NULL DEFAULT '' CHECK (length(name) <= 160),
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object' AND octet_length(data::text) <= 200000),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  finished boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(customer_id, profile_id) = 1)
);
CREATE INDEX ix_configuration_drafts_customer ON configuration_drafts(customer_id, updated_at DESC) WHERE NOT finished;
CREATE INDEX ix_configuration_drafts_profile ON configuration_drafts(profile_id, updated_at DESC) WHERE NOT finished;
CREATE INDEX ix_configuration_drafts_product ON configuration_drafts(product_id);
ALTER TABLE configuration_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE configuration_drafts FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN EXECUTE 'REVOKE ALL ON TABLE configuration_drafts FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN EXECUTE 'REVOKE ALL ON TABLE configuration_drafts FROM authenticated'; END IF;
END $$;
CREATE TRIGGER trg_configuration_drafts_keep BEFORE DELETE ON configuration_drafts FOR EACH ROW EXECUTE FUNCTION keep_deleted_record();
CREATE TRIGGER trg_configuration_drafts_no_truncate BEFORE TRUNCATE ON configuration_drafts FOR EACH STATEMENT EXECUTE FUNCTION guard_no_truncate();
COMMENT ON TABLE configuration_drafts IS 'Private automatische Arbeitsstände; Zugriff ausschließlich über den Server mit Eigentümerprüfung. Explizites Speichern bleibt quoteService.save.';
INSERT INTO schema_migrations(version, name) VALUES ('0014', 'angefangene_konfigurationen');
