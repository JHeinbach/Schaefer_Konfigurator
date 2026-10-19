-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0004: geringste Rechte für Nebenzugänge
-- ---------------------------------------------------------------------
-- Inhalt
--   1. Nur-Lese-Rolle lokal_kopie (tools/db/lese-zugang.mjs) sieht keine Anmeldegeheimnisse mehr:
--      sessions, auth_tokens, auth_throttle und access_codes werden für die lokale Kopie nicht
--      gebraucht. Gelangt deren Zugangsadresse (.env.quelle) in falsche Hände, sind damit weder
--      Sitzungen, Einladungs-/Passwortlinks noch offene Zugangscodes angreifbar.
--   2. Höchstens 3 gleichzeitige Verbindungen für lokal_kopie (kann die Online-Datenbank nicht
--      mit Verbindungen fluten).
--   3. Daten-API (anon/authenticated) erneut ausdrücklich ohne Rechte – auch für Tabellen aus 0003/0004.
--
-- Robust: Fehlt die Rolle (PGlite, frische Datenbank) oder fehlt ein Recht, wird der Schritt
-- übersprungen statt den Start der Anwendung zu blockieren (Verfügbarkeit geht vor).
-- Ausführung wie 0001: automatisch beim Serverstart bzw. `npm run migrate` (server/lib/db.js).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1./2. lokal_kopie
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lokal_kopie') THEN
    BEGIN
      EXECUTE 'REVOKE ALL ON TABLE sessions, auth_tokens, auth_throttle, access_codes FROM lokal_kopie';
      EXECUTE 'REVOKE ALL ON SEQUENCE access_codes_id_seq FROM lokal_kopie';
    EXCEPTION WHEN insufficient_privilege OR undefined_table THEN
      RAISE NOTICE 'lokal_kopie: Rechte konnten nicht entzogen werden (%).', SQLERRM;
    END;
    BEGIN
      EXECUTE 'ALTER ROLE lokal_kopie CONNECTION LIMIT 3';
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'lokal_kopie: Verbindungslimit nicht gesetzt (%).', SQLERRM;
    END;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 3. Daten-API ohne Rechte
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated';
    EXECUTE 'REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated';
  END IF;
END $$;

INSERT INTO schema_migrations(version, name) VALUES ('0004', 'least_privilege');
