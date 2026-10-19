-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0007: Zusammenarbeit (Team-Freigaben, Anwesenheit)
-- ---------------------------------------------------------------------
-- Inhalt
--   1. quote_members: Eine Konfiguration mit weiteren Teammitgliedern teilen. Wer Mitglied ist,
--      sieht und bearbeitet sie wie die betreuende Person (zusätzlich zu Betreuung/Kunde/Eingang).
--   2. quote_presence: Wer hat eine Konfiguration gerade geöffnet (Konfigurator, Mitarbeiterbereich,
--      Kundenportal)? Ein Eintrag je Browser-Tab („Sitzung“), aktuell = letzte Meldung < 30 Sekunden.
--      Reine Anzeige-Hilfe ohne Fachdaten; alte Einträge räumt die Anwendung selbst auf.
--   3. Papierkorb: Beim Löschen einer Konfiguration bzw. eines Teammitglieds werden die Team-
--      Freigaben mitgesichert und beim Wiederherstellen zurückgelegt (keep_deleted_record ergänzt).
--   4. Schutz wie alle Tabellen: RLS an, keine Rechte für die Supabase-Daten-API, kein Leeren.
--
-- Grundsatz (seit 0006): Migrationen ergänzen nur.
-- Ausführung wie 0001: automatisch beim Serverstart bzw. `npm run migrate` (server/lib/db.js).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Team-Freigaben
-- ---------------------------------------------------------------------
CREATE TABLE quote_members (
  quote_id    uuid NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  profile_id  uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  added_by    uuid REFERENCES profiles(id) ON DELETE SET NULL,
  added_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (quote_id, profile_id)
);
COMMENT ON TABLE quote_members IS 'Konfiguration mit weiteren Teammitgliedern geteilt: Mitglieder sehen und bearbeiten sie wie die betreuende Person.';
CREATE INDEX ix_quote_members_profile ON quote_members(profile_id);
CREATE INDEX ix_quote_members_added_by ON quote_members(added_by);

-- ---------------------------------------------------------------------
-- 2. Anwesenheit
-- ---------------------------------------------------------------------
CREATE TABLE quote_presence (
  quote_id     uuid NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  session_key  text NOT NULL CHECK (session_key ~ '^[a-z0-9]{8,40}$'),
  viewer_kind  text NOT NULL CHECK (viewer_kind IN ('STAFF', 'CUSTOMER')),
  viewer_id    uuid NOT NULL,
  viewer_name  text NOT NULL DEFAULT '',
  place        text NOT NULL DEFAULT 'KONFIGURATOR' CHECK (place IN ('KONFIGURATOR', 'INTERN', 'PORTAL')),
  seen_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (quote_id, session_key)
);
COMMENT ON TABLE quote_presence IS 'Wer hat die Konfiguration gerade geöffnet (je Browser-Tab). Aktuell = seen_at jünger als 30 Sekunden; reine Anzeige, keine Fachdaten.';
CREATE INDEX ix_quote_presence_seen ON quote_presence(seen_at);

-- ---------------------------------------------------------------------
-- 3. Papierkorb: Team-Freigaben mitsichern
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION keep_deleted_record() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_row   jsonb := to_jsonb(OLD);
  v_id    text;
  v_label text := '';
  v_rel   jsonb := '{}'::jsonb;
BEGIN
  v_id := coalesce(v_row ->> 'id', v_row ->> 'product_id' || '@' || (v_row ->> 'version'), '');
  IF TG_TABLE_NAME = 'customers' THEN
    v_label := concat_ws(' · ', v_row ->> 'company_name', v_row ->> 'email');
    v_rel := jsonb_build_object('quotes', coalesce((SELECT jsonb_agg(q.id) FROM quotes q WHERE q.customer_id = OLD.id), '[]'::jsonb));
  ELSIF TG_TABLE_NAME = 'profiles' THEN
    v_label := concat_ws(' · ', v_row ->> 'full_name', v_row ->> 'email');
    v_rel := jsonb_build_object(
      'customers', coalesce((SELECT jsonb_agg(c.id) FROM customers c WHERE c.assigned_sales_user_id = OLD.id), '[]'::jsonb),
      'members', coalesce((SELECT jsonb_agg(to_jsonb(m)) FROM quote_members m WHERE m.profile_id = OLD.id), '[]'::jsonb));
  ELSIF TG_TABLE_NAME = 'quotes' THEN
    v_label := concat_ws(' · ', v_row ->> 'quote_number', v_row ->> 'title');
    v_rel := jsonb_build_object(
      'items', coalesce((SELECT jsonb_agg(to_jsonb(i) ORDER BY i.position_nr) FROM quote_items i WHERE i.quote_id = OLD.id), '[]'::jsonb),
      'characteristics', coalesce((SELECT jsonb_agg(to_jsonb(v) ORDER BY v.sort_order) FROM quote_characteristic_values v WHERE v.quote_id = OLD.id), '[]'::jsonb),
      'events', coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.id) FROM quote_events e WHERE e.quote_id = OLD.id), '[]'::jsonb),
      'members', coalesce((SELECT jsonb_agg(to_jsonb(m)) FROM quote_members m WHERE m.quote_id = OLD.id), '[]'::jsonb));
  ELSIF TG_TABLE_NAME = 'access_codes' THEN
    v_label := concat_ws(' · ', '#' || (v_row ->> 'id'), nullif(v_row ->> 'label', ''));
  ELSIF TG_TABLE_NAME IN ('products', 'assets') THEN
    v_label := concat_ws(' · ', v_row ->> 'name', v_row ->> 'id');
  ELSIF TG_TABLE_NAME = 'product_versions' THEN
    v_label := (v_row ->> 'product_id') || ' Version ' || (v_row ->> 'version');
  END IF;
  INSERT INTO deleted_records(table_name, record_id, label, data, related, deleted_by)
  VALUES (TG_TABLE_NAME, v_id, coalesce(v_label, ''), v_row, v_rel, coalesce(nullif(current_setting('skl.actor', true), ''), 'Datenbank'));
  RETURN OLD;
END $$;

-- ---------------------------------------------------------------------
-- 4. Schutz
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_quote_members_no_truncate BEFORE TRUNCATE ON quote_members FOR EACH STATEMENT EXECUTE FUNCTION guard_no_truncate();
ALTER TABLE quote_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_presence ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE quote_members, quote_presence FROM anon, authenticated';
    EXECUTE 'REVOKE EXECUTE ON FUNCTION keep_deleted_record() FROM anon, authenticated';
  END IF;
END $$;

INSERT INTO schema_migrations(version, name) VALUES ('0007', 'zusammenarbeit');
