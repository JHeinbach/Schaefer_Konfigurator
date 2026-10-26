-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0007: Registrierung mit E-Mail-Bestätigung
-- ---------------------------------------------------------------------
-- Inhalt
--   1. pending_signups: Registrierungen, deren E-Mail-Adresse noch nicht bestätigt ist.
--      Das eigentliche Konto (customers bzw. profiles) entsteht erst, wenn die Person den Link
--      aus der Bestätigungs-E-Mail öffnet (server/lib/data/signupService.js). So kann niemand
--      ein Konto mit einer fremden Adresse anlegen, und unbestätigte Anfragen landen nie im
--      Kunden-Eingang oder in der Freischaltungsliste.
--      Gespeichert werden nur SHA-256 des Links und der scrypt-Hash des gewählten Passworts.
--   2. Schutz wie alle Anmeldegeheimnisse: RLS an, kein Zugriff für anon/authenticated und für
--      die Leserolle der lokalen Kopie (lokal_kopie).
--
-- Ergänzt nur (Regel ab 0006): keine bestehende Tabelle oder Spalte wird verändert.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Offene Registrierungen
-- ---------------------------------------------------------------------
CREATE TABLE pending_signups (
  hash           text PRIMARY KEY CHECK (hash ~ '^[0-9a-f]{64}$'),
  kind           text NOT NULL CHECK (kind IN ('STAFF', 'CUSTOMER')),
  email          text NOT NULL CHECK (email = lower(email) AND position('@' IN email) > 1),
  data           jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(data) = 'object'),
  password_hash  text NOT NULL,
  return_path    text NOT NULL DEFAULT '' CHECK (return_path IN ('', '/') OR return_path ~ '^/[^/\\]'),
  access_code_id integer,
  ip             text NOT NULL DEFAULT '',
  created_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL,
  used_at        timestamptz
);
COMMENT ON TABLE pending_signups IS 'Registrierungen vor der E-Mail-Bestätigung. data: {"name", "firma"?, "telefon"?}. Das Konto entsteht erst beim Bestätigen (used_at). Ein neuer Versuch mit derselben Adresse macht ältere Links ungültig.';
COMMENT ON COLUMN pending_signups.return_path IS 'Seite, auf die Kunden nach dem Bestätigen zurückkehren (nur relative Pfade, z. B. /konfigurator?p=…).';
CREATE INDEX ix_pending_signups_email ON pending_signups(kind, email) WHERE used_at IS NULL;
CREATE INDEX ix_pending_signups_expires ON pending_signups(expires_at);

-- ---------------------------------------------------------------------
-- 2. Schutz
-- ---------------------------------------------------------------------
ALTER TABLE pending_signups ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE pending_signups FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lokal_kopie') THEN
    BEGIN
      EXECUTE 'REVOKE ALL ON TABLE pending_signups FROM lokal_kopie';
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'lokal_kopie: Rechte konnten nicht entzogen werden (%).', SQLERRM;
    END;
  END IF;
END $$;

INSERT INTO schema_migrations(version, name) VALUES ('0007', 'konto_email');
