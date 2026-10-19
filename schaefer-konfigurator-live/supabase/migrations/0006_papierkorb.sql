-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0006: Papierkorb und Schutz vor Datenverlust
-- ---------------------------------------------------------------------
-- Inhalt
--   1. deleted_records (Papierkorb): Bevor die Datenbank einen Kunden, ein Teammitglied, eine
--      Konfiguration, einen Zugangscode, ein Produkt, eine Produktversion oder eine Datei löscht,
--      legt sie eine vollständige Kopie der Zeile ab – bei Konfigurationen samt Positionen,
--      Merkmalen und Verlauf, bei Kunden/Teammitgliedern samt Verknüpfungen. Die Verwaltung
--      kann im Mitarbeiterbereich wiederherstellen (server/lib/data/trashService.js).
--      Löschen bleibt in der Oberfläche normal möglich – verloren geht dabei nichts.
--   2. Der Papierkorb selbst und das Protokoll (audit_log) sind unveränderlich: kein Löschen,
--      kein Ändern (im Papierkorb nur das Vermerken einer Wiederherstellung).
--   3. Kein Reset: TRUNCATE (Leeren ganzer Tabellen) ist auf allen Fachtabellen gesperrt.
--      Nur eine ausdrückliche Wartung (Sitzungsvariable skl.wartung = 'an', z. B. beim Befüllen
--      einer NEUEN lokalen Kopie) darf das – Schutz gegen Versehen und Programmfehler, nicht gegen
--      jemanden mit vollem Datenbankzugang.
--   4. Wer gelöscht hat: die Anwendung setzt skl.actor in der Transaktion (sonst „Datenbank“).
--
-- Grundsatz ab dieser Migration (geprüft von tests/datenschutz.test.mjs): Migrationen ergänzen nur –
-- kein DROP TABLE, kein DROP COLUMN, kein TRUNCATE, kein DELETE FROM auf Fachdaten.
-- Ausführung wie 0001: automatisch beim Serverstart bzw. `npm run migrate` (server/lib/db.js).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Papierkorb
-- ---------------------------------------------------------------------
CREATE TABLE deleted_records (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  table_name   text NOT NULL,
  record_id    text NOT NULL,
  label        text NOT NULL DEFAULT '',
  data         jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  related      jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(related) = 'object'),
  deleted_at   timestamptz NOT NULL DEFAULT now(),
  deleted_by   text NOT NULL DEFAULT '',
  restored_at  timestamptz,
  restored_by  text
);
COMMENT ON TABLE deleted_records IS 'Papierkorb: vollständige Kopie jeder gelöschten Fachzeile (vor dem Löschen per Trigger). Wird nie geleert; Wiederherstellung über den Mitarbeiterbereich (Verwaltung).';
CREATE INDEX ix_deleted_records_at ON deleted_records(deleted_at DESC);
CREATE INDEX ix_deleted_records_record ON deleted_records(table_name, record_id);

CREATE FUNCTION keep_deleted_record() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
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
    v_rel := jsonb_build_object('customers', coalesce((SELECT jsonb_agg(c.id) FROM customers c WHERE c.assigned_sales_user_id = OLD.id), '[]'::jsonb));
  ELSIF TG_TABLE_NAME = 'quotes' THEN
    v_label := concat_ws(' · ', v_row ->> 'quote_number', v_row ->> 'title');
    v_rel := jsonb_build_object(
      'items', coalesce((SELECT jsonb_agg(to_jsonb(i) ORDER BY i.position_nr) FROM quote_items i WHERE i.quote_id = OLD.id), '[]'::jsonb),
      'characteristics', coalesce((SELECT jsonb_agg(to_jsonb(v) ORDER BY v.sort_order) FROM quote_characteristic_values v WHERE v.quote_id = OLD.id), '[]'::jsonb),
      'events', coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.id) FROM quote_events e WHERE e.quote_id = OLD.id), '[]'::jsonb));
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

CREATE TRIGGER trg_customers_keep BEFORE DELETE ON customers FOR EACH ROW EXECUTE FUNCTION keep_deleted_record();
CREATE TRIGGER trg_profiles_keep BEFORE DELETE ON profiles FOR EACH ROW EXECUTE FUNCTION keep_deleted_record();
CREATE TRIGGER trg_quotes_keep BEFORE DELETE ON quotes FOR EACH ROW EXECUTE FUNCTION keep_deleted_record();
CREATE TRIGGER trg_access_codes_keep BEFORE DELETE ON access_codes FOR EACH ROW EXECUTE FUNCTION keep_deleted_record();
CREATE TRIGGER trg_products_keep BEFORE DELETE ON products FOR EACH ROW EXECUTE FUNCTION keep_deleted_record();
CREATE TRIGGER trg_product_versions_keep BEFORE DELETE ON product_versions FOR EACH ROW EXECUTE FUNCTION keep_deleted_record();
CREATE TRIGGER trg_assets_keep BEFORE DELETE ON assets FOR EACH ROW EXECUTE FUNCTION keep_deleted_record();

-- ---------------------------------------------------------------------
-- 2. Papierkorb und Protokoll unveränderlich
-- ---------------------------------------------------------------------
CREATE FUNCTION guard_permanent_record() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_setting('skl.wartung', true) = 'an' THEN RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END; END IF;
  IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'deleted_records'
     AND (to_jsonb(NEW) - 'restored_at' - 'restored_by') = (to_jsonb(OLD) - 'restored_at' - 'restored_by') THEN
    RETURN NEW;   -- nur Wiederherstellung vermerken
  END IF;
  RAISE EXCEPTION '% ist dauerhaft: Einträge werden weder gelöscht noch geändert.', TG_TABLE_NAME USING ERRCODE = 'SK403';
END $$;
CREATE TRIGGER trg_deleted_records_permanent BEFORE UPDATE OR DELETE ON deleted_records FOR EACH ROW EXECUTE FUNCTION guard_permanent_record();
CREATE TRIGGER trg_audit_log_permanent BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION guard_permanent_record();

-- ---------------------------------------------------------------------
-- 3. Kein Leeren ganzer Tabellen
-- ---------------------------------------------------------------------
CREATE FUNCTION guard_no_truncate() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_setting('skl.wartung', true) = 'an' THEN RETURN NULL; END IF;
  RAISE EXCEPTION 'Tabelle % darf nicht geleert werden (Schutz vor Datenverlust).', TG_TABLE_NAME USING ERRCODE = 'SK403';
END $$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles', 'customers', 'products', 'product_versions', 'product_categories', 'product_numbers', 'quotes',
      'quote_items', 'quote_characteristic_values', 'quote_events', 'assets', 'audit_log', 'settings', 'counters', 'access_codes', 'deleted_records'] LOOP
    EXECUTE format('CREATE TRIGGER trg_%s_no_truncate BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION guard_no_truncate()', t, t);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 4. Schutz wie alle Tabellen
-- ---------------------------------------------------------------------
ALTER TABLE deleted_records ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE deleted_records FROM anon, authenticated';
    EXECUTE 'REVOKE EXECUTE ON FUNCTION keep_deleted_record(), guard_permanent_record(), guard_no_truncate() FROM anon, authenticated';
  END IF;
END $$;

INSERT INTO schema_migrations(version, name) VALUES ('0006', 'papierkorb');
