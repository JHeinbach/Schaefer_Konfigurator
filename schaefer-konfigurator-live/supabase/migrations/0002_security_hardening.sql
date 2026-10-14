-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0002: Absicherung nach Supabase-Prüfung
-- ---------------------------------------------------------------------
-- Inhalt
--   1. Feste search_path für alle Funktionen (Supabase-Prüfung „Function Search Path Mutable“):
--      Funktionen und Trigger finden ihre Tabellen immer in public, unabhängig von der Sitzung.
--   2. Indizes für Fremdschlüssel ohne Index (Supabase-Prüfung „Unindexed foreign keys“), außer products
--   3. public.rls_auto_enable(): Diese Funktion legt Supabase selbst an (Ereignis-Trigger
--      ensure_rls, aktiviert RLS für neue Tabellen). Sie ist SECURITY DEFINER und war über die
--      Daten-API für anon/authenticated aufrufbar → Ausführungsrecht entziehen. Der Ereignis-Trigger
--      arbeitet weiter (Besitzer postgres behält das Recht). Ohne Supabase (PGlite) übersprungen.
--
-- Ausführung wie 0001: automatisch beim Serverstart bzw. `npm run migrate` (server/lib/db.js).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. search_path
-- ---------------------------------------------------------------------
ALTER FUNCTION set_updated_at() SET search_path = public, pg_temp;
ALTER FUNCTION guard_catalog_projection() SET search_path = public, pg_temp;
ALTER FUNCTION slugify(text) SET search_path = public, pg_temp;
ALTER FUNCTION guard_product_version_immutable() SET search_path = public, pg_temp;
ALTER FUNCTION quote_is_locked(text) SET search_path = public, pg_temp;
ALTER FUNCTION guard_quote_update() SET search_path = public, pg_temp;
ALTER FUNCTION guard_quote_children() SET search_path = public, pg_temp;
ALTER FUNCTION next_quote_number() SET search_path = public, pg_temp;
ALTER FUNCTION catalog_sync_projection(text) SET search_path = public, pg_temp;
ALTER FUNCTION quote_replace_items(uuid, jsonb, jsonb) SET search_path = public, pg_temp;
ALTER FUNCTION quote_recalculate_totals(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION save_quote_atomic(jsonb, jsonb, jsonb, integer) SET search_path = public, pg_temp;

-- ---------------------------------------------------------------------
-- 2. Fremdschlüssel-Indizes
-- ---------------------------------------------------------------------
CREATE INDEX ix_profiles_approved_by ON profiles(approved_by);
CREATE INDEX ix_customers_created_by ON customers(created_by);
CREATE INDEX ix_auth_tokens_created_by ON auth_tokens(created_by);
-- products_published_version_fk bleibt bewusst ohne eigenen Index: Der Primärschlüssel products(id)
-- deckt die Suche ab (wenige Zeilen), und beim Upgrade der ersten Live-Version läuft diese Migration
-- in derselben Transaktion wie die Datenübernahme – CREATE INDEX auf products scheitert dort an der
-- aufgeschobenen Prüfung dieses Fremdschlüssels („pending trigger events“).

-- ---------------------------------------------------------------------
-- 3. Supabase-Hilfsfunktion rls_auto_enable() nicht über die Daten-API aufrufbar
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC';
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE 'REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon, authenticated';
    END IF;
  END IF;
END $$;

INSERT INTO schema_migrations(version, name) VALUES ('0002', 'security_hardening');
