-- =====================================================================
-- SCHÄFER – Geteilte Warenkörbe des Kleiderspind-Konfigurators (ohne Konto)
-- Inhalt: Warenkorb unter einem Schlüssel (nur als Hash gespeichert), sichtbare Nummer, Positionen als JSON, RLS, Papierkorb.
-- Wer den Schlüssel kennt, kann den Warenkorb öffnen und ändern (z. B. Kunde am Handy und am Rechner, Vertrieb im Gespräch).
-- Anfragen entstehen daraus nicht: dafür braucht es weiterhin Kontaktdaten und E-Mail (POST /api/anfrage).
-- =====================================================================
CREATE SEQUENCE shared_cart_number_seq START 1001;
CREATE TABLE shared_carts (
  id uuid PRIMARY KEY,
  key_hash text NOT NULL UNIQUE CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  number integer NOT NULL UNIQUE DEFAULT nextval('shared_cart_number_seq'),
  items jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(items) = 'array' AND octet_length(items::text) <= 1500000),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  opened_at timestamptz NOT NULL DEFAULT now()
);
ALTER SEQUENCE shared_cart_number_seq OWNED BY shared_carts.number;
CREATE INDEX ix_shared_carts_updated ON shared_carts(updated_at DESC);
ALTER TABLE shared_carts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE shared_carts FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN EXECUTE 'REVOKE ALL ON TABLE shared_carts FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN EXECUTE 'REVOKE ALL ON TABLE shared_carts FROM authenticated'; END IF;
END $$;
CREATE TRIGGER trg_shared_carts_keep BEFORE DELETE ON shared_carts FOR EACH ROW EXECUTE FUNCTION keep_deleted_record();
CREATE TRIGGER trg_shared_carts_no_truncate BEFORE TRUNCATE ON shared_carts FOR EACH STATEMENT EXECUTE FUNCTION guard_no_truncate();
COMMENT ON TABLE shared_carts IS 'Warenkörbe zum Weiterarbeiten auf anderen Geräten. Schlüssel nur als SHA-256 (key_hash); Zugriff ausschließlich über den Server (server/lib/data/warenkorbService.js).';
COMMENT ON COLUMN shared_carts.number IS 'Sichtbare Nummer im Warenkorb (ab 1001), kein Geheimnis und kein Zugang.';
INSERT INTO schema_migrations(version, name) VALUES ('0020', 'geteilte_warenkoerbe');
