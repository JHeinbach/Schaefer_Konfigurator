-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0017: Produktgruppen und Zubehörgruppen für ANTEROS-Daten
-- Inhalt
--   1. pim_product_series: Verknüpfung Produktreihe → Produkt im Konfigurator (Produktgruppe)
--        product_id    Produkt im Katalog, das aus den Artikeln der Reihe entsteht (leer = noch keine Produktgruppe)
--        base_model    Grundmodell des Rack-Konfigurators (3D und Regeln), leer = automatisch aus den Artikelnummern
--        product_name  Name des Produkts im Konfigurator
--        auto_sync     nach jedem Import automatisch neu veröffentlichen
--        use_prices    Listenpreise aus ANTEROS als Preise des Produkts übernehmen
--   2. pim_accessory_groups: Zubehörartikel → Konfigurationsgruppe (Kategorie/Untergruppe) oder ausgeblendet
--        Der Import schreibt hier nie. Ohne Eintrag ordnet der Server nach dem Artikelnamen zu (Regeln im Code).
-- =====================================================================

ALTER TABLE pim_product_series
  ADD COLUMN product_id text CHECK (product_id IS NULL OR product_id ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  ADD COLUMN base_model text NOT NULL DEFAULT '' CHECK (length(base_model) <= 40),
  ADD COLUMN product_name text NOT NULL DEFAULT '' CHECK (length(product_name) <= 200),
  ADD COLUMN auto_sync boolean NOT NULL DEFAULT true,
  ADD COLUMN use_prices boolean NOT NULL DEFAULT true;
CREATE UNIQUE INDEX ux_pim_series_product ON pim_product_series(product_id) WHERE product_id IS NOT NULL;

-- Bestehende Reihe IS-1 Serverracks gehört zum Produkt „IS-1 Serverrack“ (seit Migration 0016)
UPDATE pim_product_series SET product_id = 'rack-is1-anteros', base_model = 'is1server', product_name = 'IS-1 Serverrack' WHERE code = 'is-1_serverracks';

CREATE TABLE pim_accessory_groups (
  accessory_code text PRIMARY KEY REFERENCES pim_products(code),
  cat text NOT NULL DEFAULT '' CHECK (cat ~ '^[a-z]{0,20}$'),
  sub text NOT NULL DEFAULT '' CHECK (length(sub) <= 80),
  hidden boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'manuell' CHECK (source IN ('manuell', 'ki')),
  updated_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE pim_accessory_groups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE pim_accessory_groups FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE pim_accessory_groups FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE pim_accessory_groups FROM authenticated; END IF;
END $$;
CREATE TRIGGER trg_pim_accessory_groups_no_truncate BEFORE TRUNCATE ON pim_accessory_groups FOR EACH STATEMENT EXECUTE FUNCTION guard_no_truncate();

COMMENT ON TABLE pim_accessory_groups IS 'Zuordnung Zubehörartikel → Konfigurationsgruppe im Rack-Konfigurator (cat/sub) oder ausgeblendet. Manuell oder per KI gepflegt; der PIM-Import ändert diese Tabelle nie.';
COMMENT ON COLUMN pim_product_series.product_id IS 'Produkt im Konfigurator, das aus den Artikeln dieser Reihe entsteht und nach jedem Import abgeglichen wird.';
INSERT INTO schema_migrations(version, name) VALUES ('0017', 'pim_produktgruppen');
