-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0012: Konfigurations-Studio
-- ---------------------------------------------------------------------
-- Inhalt
--   1. studio_projects: Arbeitsstände des Konfigurations-Studios (eigener Bereich im Mitarbeiterbereich).
--      Ein Projekt enthält eine vollständige Produktdefinition (Merkmale, Regeln, Artikel und das
--      3D-Modell „studio“). Es kann neu, aus einer Vorlage oder als Klon eines Produkts entstehen.
--      Für Kunden ist nichts davon sichtbar – erst „In Produkt übernehmen“ schreibt einen ENTWURF
--      in ein Produkt (catalogService.saveDraft); veröffentlicht wird wie immer im Produkt-Assistenten.
--   2. studio_versions: Entwurfsverlauf. Jeder gesicherte Stand wird vollständig und unveränderlich
--      abgelegt (auch automatische Sicherungen, KI- und Code-Übernahmen, Wiederherstellungen).
--      Ältere Stände lassen sich jederzeit – auch Wochen später – wiederherstellen; das erzeugt einen
--      neuen Stand, nichts wird überschrieben oder gelöscht.
--   3. Schutz: Verlauf unveränderlich (wie Papierkorb und Protokoll), kein Leeren der Tabellen,
--      gelöschte Projekte landen im Papierkorb, RLS wie alle Tabellen.
--
-- Ergänzt nur (Regel ab 0006): neue Tabellen, Trigger und Indizes.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Projekte
-- ---------------------------------------------------------------------
SET CONSTRAINTS ALL IMMEDIATE;
CREATE TABLE studio_projects (
  id                 text PRIMARY KEY CHECK (id ~ '^[a-z0-9][a-z0-9-]{0,59}$'),
  name               text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  area               text NOT NULL DEFAULT 'betrieb' CHECK (area IN ('betrieb', 'rack')),
  definition         jsonb NOT NULL CHECK (jsonb_typeof(definition) = 'object'),
  revision           integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  source_product_id  text,
  target_product_id  text,
  status             text NOT NULL DEFAULT 'AKTIV' CHECK (status IN ('AKTIV', 'ARCHIVIERT')),
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         text NOT NULL DEFAULT '',
  updated_at         timestamptz NOT NULL DEFAULT now(),
  updated_by         text NOT NULL DEFAULT ''
);
COMMENT ON TABLE studio_projects IS 'Konfigurations-Studio: Arbeitsstand je Projekt (vollständige Produktdefinition mit Studio-3D-Modell). Für Kunden unsichtbar; Übernahme in ein Produkt nur als Entwurf.';
COMMENT ON COLUMN studio_projects.revision IS 'Konfliktschutz: steigt mit jedem Speichern. Speichern mit veralteter Revision wird abgelehnt.';
COMMENT ON COLUMN studio_projects.source_product_id IS 'Produkt, aus dem das Projekt geklont wurde (Kopie zum Testen). Kein Fremdschlüssel: das Produkt darf später archiviert werden.';
COMMENT ON COLUMN studio_projects.target_product_id IS 'Produkt, in das zuletzt als Entwurf übernommen wurde.';
CREATE INDEX ix_studio_projects_area ON studio_projects(area, status, updated_at DESC);

-- ---------------------------------------------------------------------
-- 2. Entwurfsverlauf
-- ---------------------------------------------------------------------
CREATE TABLE studio_versions (
  project_id   text NOT NULL REFERENCES studio_projects(id) ON DELETE RESTRICT,
  version      integer NOT NULL CHECK (version > 0),
  kind         text NOT NULL DEFAULT 'manuell' CHECK (kind IN ('angelegt', 'geklont', 'manuell', 'automatisch', 'ki', 'code', 'wiederhergestellt', 'uebernommen')),
  note         text NOT NULL DEFAULT '' CHECK (length(note) <= 500),
  definition   jsonb NOT NULL CHECK (jsonb_typeof(definition) = 'object'),
  summary      jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(summary) = 'object'),
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   text NOT NULL DEFAULT '',
  PRIMARY KEY (project_id, version)
);
COMMENT ON TABLE studio_versions IS 'Entwurfsverlauf des Konfigurations-Studios: jeder gesicherte Stand vollständig und unveränderlich. Wiederherstellen legt einen neuen Stand an.';
COMMENT ON COLUMN studio_versions.kind IS 'Herkunft: angelegt, geklont, manuell (Speichern), automatisch (Zwischensicherung), ki, code, wiederhergestellt, uebernommen (in ein Produkt).';
COMMENT ON COLUMN studio_versions.summary IS 'Kurzfassung für die Verlaufsliste: Anzahl Bauteile und Größen, Außenmaße, geänderte Bauteile.';
CREATE INDEX ix_studio_versions_time ON studio_versions(project_id, created_at DESC);

-- ---------------------------------------------------------------------
-- 3. Schutz
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_studio_versions_permanent BEFORE UPDATE OR DELETE ON studio_versions FOR EACH ROW EXECUTE FUNCTION guard_permanent_record();
CREATE TRIGGER trg_studio_projects_keep BEFORE DELETE ON studio_projects FOR EACH ROW EXECUTE FUNCTION keep_deleted_record();
CREATE TRIGGER trg_studio_projects_no_truncate BEFORE TRUNCATE ON studio_projects FOR EACH STATEMENT EXECUTE FUNCTION guard_no_truncate();
CREATE TRIGGER trg_studio_versions_no_truncate BEFORE TRUNCATE ON studio_versions FOR EACH STATEMENT EXECUTE FUNCTION guard_no_truncate();
ALTER TABLE studio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio_versions ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE studio_projects, studio_versions FROM anon, authenticated';
  END IF;
END $$;

INSERT INTO schema_migrations(version, name) VALUES ('0012', 'studio');
