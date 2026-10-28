-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0010: Titelbild für die Produktübersicht
-- ---------------------------------------------------------------------
-- Inhalt
--   1. products.cover_image: Bild der Produktkachel in der Übersicht (/media/<id>/bild)
--   2. products.cover_meta: Herkunft des Bilds (automatisch gerendert oder bewusst gewählt, von wem, wann)
--
-- Das Titelbild ist Darstellung, keine Produktkonfiguration: Es hängt am Produkt, nicht an einer
-- Produktversion. Ein neues Bild ist sofort sichtbar und braucht keine neue Veröffentlichung;
-- freigegebene Versionen bleiben unverändert. Ohne Titelbild gilt weiter das erste Produktbild.
--
-- Ergänzt nur (Regel ab 0006): neue Spalten, keine Spalte wird verändert oder entfernt.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. und 2. Titelbild und Herkunft
-- ---------------------------------------------------------------------
SET CONSTRAINTS ALL IMMEDIATE;
ALTER TABLE products ADD COLUMN cover_image text CHECK (cover_image IS NULL OR cover_image ~ '^/media/[A-Za-z0-9_-]{1,64}/bild$');
ALTER TABLE products ADD COLUMN cover_meta jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(cover_meta) = 'object');
COMMENT ON COLUMN products.cover_image IS 'Titelbild der Produktübersicht (Medien-Adresse). NULL = erstes Produktbild bzw. Platzhalter.';
COMMENT ON COLUMN products.cover_meta IS 'Herkunft des Titelbilds: { auto: boolean, by: Name, at: Zeitpunkt }. auto = vom Mitarbeiterbereich selbst gerendert.';

INSERT INTO schema_migrations(version, name) VALUES ('0010', 'titelbild');
