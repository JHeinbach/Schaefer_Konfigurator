-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0005: Zwei-Faktor-Anmeldung für Mitarbeiter (TOTP)
-- ---------------------------------------------------------------------
-- Inhalt
--   1. staff_mfa: TOTP-Geheimnis je Mitarbeiterkonto (RFC 6238, Authenticator-App).
--      Das Geheimnis liegt nur verschlüsselt vor (AES-256-GCM, Schlüssel aus der Umgebungsvariablen
--      TOTP_SCHLUESSEL – nie in der Datenbank). confirmed_at = Zeitpunkt der Einrichtung (NULL: begonnen,
--      noch nicht mit einem ersten Code bestätigt). last_step = zuletzt angenommener Zeitschritt:
--      Ein Code wird nur angenommen, wenn sein Zeitschritt GRÖSSER ist (Schutz gegen erneute Verwendung).
--   2. staff_recovery_codes: Wiederherstellungscodes, nur als HMAC-SHA-256-Hash; jeder genau einmal.
--   3. staff_mfa_challenges: offener zweiter Anmeldeschritt (nach korrektem Passwort, 10 Minuten gültig),
--      im Cookie nur ein Zufallswert, hier nur dessen SHA-256.
--   4. Schutz wie alle Anmeldetabellen: RLS an, keine Rechte für die Supabase-Daten-API und die
--      Nur-Lese-Rolle lokal_kopie (siehe 0004).
--
-- Ausführung wie 0001: automatisch beim Serverstart bzw. `npm run migrate` (server/lib/db.js).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TOTP-Geheimnis
-- ---------------------------------------------------------------------
CREATE TABLE staff_mfa (
  profile_id    uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  secret_enc    text NOT NULL CHECK (secret_enc ~ '^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  confirmed_at  timestamptz,
  last_step     bigint NOT NULL DEFAULT 0 CHECK (last_step >= 0),
  created_at    timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE staff_mfa IS 'Zwei-Faktor-Anmeldung (TOTP) je Mitarbeiterkonto. Geheimnis AES-256-GCM-verschlüsselt (Schlüssel TOTP_SCHLUESSEL), confirmed_at = Einrichtung abgeschlossen.';
COMMENT ON COLUMN staff_mfa.last_step IS 'Zuletzt angenommener TOTP-Zeitschritt (Unix-Zeit / 30 s). Nur größere Schritte werden angenommen – jeder Code gilt genau einmal.';

-- ---------------------------------------------------------------------
-- 2. Wiederherstellungscodes
-- ---------------------------------------------------------------------
CREATE TABLE staff_recovery_codes (
  profile_id  uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  code_hash   text NOT NULL CHECK (code_hash ~ '^[0-9a-f]{64}$'),
  created_at  timestamptz NOT NULL DEFAULT now(),
  used_at     timestamptz,
  PRIMARY KEY (profile_id, code_hash)
);
COMMENT ON TABLE staff_recovery_codes IS 'Wiederherstellungscodes der Zwei-Faktor-Anmeldung, nur als HMAC-SHA-256 (Schlüssel aus TOTP_SCHLUESSEL). Jeder Code genau einmal (used_at).';

-- ---------------------------------------------------------------------
-- 3. Offener zweiter Anmeldeschritt
-- ---------------------------------------------------------------------
CREATE TABLE staff_mfa_challenges (
  id_hash     text PRIMARY KEY CHECK (id_hash ~ '^[0-9a-f]{64}$'),
  profile_id  uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  purpose     text NOT NULL CHECK (purpose IN ('LOGIN', 'SETUP')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  ip          text NOT NULL DEFAULT ''
);
COMMENT ON TABLE staff_mfa_challenges IS 'Passwort ist geprüft, zweiter Schritt offen: LOGIN = Code eingeben, SETUP = Zwei-Faktor zuerst einrichten (Pflicht für die Rolle).';
CREATE INDEX ix_staff_mfa_challenges_profile ON staff_mfa_challenges(profile_id);
CREATE INDEX ix_staff_mfa_challenges_expires ON staff_mfa_challenges(expires_at);

-- ---------------------------------------------------------------------
-- 4. Schutz
-- ---------------------------------------------------------------------
ALTER TABLE staff_mfa ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_recovery_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_mfa_challenges ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE staff_mfa, staff_recovery_codes, staff_mfa_challenges FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lokal_kopie') THEN
    BEGIN
      EXECUTE 'REVOKE ALL ON TABLE staff_mfa, staff_recovery_codes, staff_mfa_challenges FROM lokal_kopie';
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'lokal_kopie: Rechte konnten nicht entzogen werden (%).', SQLERRM;
    END;
  END IF;
END $$;

INSERT INTO schema_migrations(version, name) VALUES ('0005', 'staff_totp');
