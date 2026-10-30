-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0013: Raumprojekte (Raumplaner /raum)
-- ---------------------------------------------------------------------
-- Inhalt
--   1. room_projects: ein Raum mit seinen Varianten (Aufstellungen von Spinden) – gehört einem Kundenkonto
--      und/oder wird von einer Person aus dem Vertrieb betreut. Der Planungsstand liegt als JSON in „data“
--      (Raum, Varianten, Spindarten, Spinde); „version“ schützt vor gegenseitigem Überschreiben.
--   2. Anfrage: Beim Senden legt der Server je Spindart einen regulären Vorgang an (quoteService.save →
--      save_quote_atomic, Preise und SAP-Positionen wie immer). quote_numbers verknüpft Raum und Vorgänge.
--   3. Schutz wie alle Fachtabellen: Papierkorb-Kopie vor dem Löschen, kein Leeren, RLS, keine Rechte für anon.
--
-- Ergänzt nur (Regel ab 0006): neue Tabelle, nichts wird verändert oder entfernt.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Raumprojekte
-- ---------------------------------------------------------------------
SET CONSTRAINTS ALL IMMEDIATE;
CREATE TABLE room_projects (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name             text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  customer_id      uuid REFERENCES customers(id) ON DELETE CASCADE,
  sales_user_id    uuid REFERENCES profiles(id) ON DELETE SET NULL,
  data             jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object' AND octet_length(data::text) <= 2000000),
  version          integer NOT NULL DEFAULT 1 CHECK (version > 0),
  status           text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SUBMITTED')),
  submitted_at     timestamptz,
  submitted_variant text NOT NULL DEFAULT '',
  quote_numbers    text[] NOT NULL DEFAULT '{}',
  contact          jsonb CHECK (contact IS NULL OR jsonb_typeof(contact) = 'object'),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  updated_by_name  text NOT NULL DEFAULT '',
  CHECK (customer_id IS NOT NULL OR sales_user_id IS NOT NULL OR status = 'SUBMITTED')
);
COMMENT ON TABLE room_projects IS 'Raumplaner: ein Raum mit Varianten (Spinde). data = { raum, varianten, aktiv }. Anfragen erzeugen je Spindart einen Vorgang (quote_numbers).';
COMMENT ON COLUMN room_projects.customer_id IS 'Kundenkonto, dem das Raumprojekt gehört (NULL = vom Vertrieb angelegt oder Gast-Anfrage).';
COMMENT ON COLUMN room_projects.sales_user_id IS 'Betreuende Person im Vertrieb (angelegt bzw. zuletzt bearbeitet).';
COMMENT ON COLUMN room_projects.quote_numbers IS 'Vorgänge (K26-…), die beim Senden der Anfrage aus diesem Raum entstanden sind.';
CREATE INDEX ix_room_projects_customer ON room_projects(customer_id, updated_at DESC);
CREATE INDEX ix_room_projects_sales ON room_projects(sales_user_id, updated_at DESC);
CREATE INDEX ix_room_projects_quotes ON room_projects USING gin (quote_numbers);

-- ---------------------------------------------------------------------
-- 3. Schutz
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_room_projects_keep BEFORE DELETE ON room_projects FOR EACH ROW EXECUTE FUNCTION keep_deleted_record();
CREATE TRIGGER trg_room_projects_no_truncate BEFORE TRUNCATE ON room_projects FOR EACH STATEMENT EXECUTE FUNCTION guard_no_truncate();
ALTER TABLE room_projects ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE room_projects FROM anon, authenticated';
  END IF;
END $$;

INSERT INTO schema_migrations(version, name) VALUES ('0013', 'raumprojekte');
