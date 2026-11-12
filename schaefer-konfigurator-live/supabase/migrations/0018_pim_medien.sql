-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0018: Bilder und Dokumente aus ANTEROS (BMEcat)
-- Inhalt
--   1. pim_product_assets um die Herkunft erweitert:
--        source        manuell (von Hand gepflegt, wie bisher) oder anteros (aus dem BMEcat-Export)
--        purpose       Zweck laut Export, z. B. „MD01 normal“ oder „MD22 Produktdatenblatt“
--        title         Bezeichnung laut Export
--        origin_url    Adresse der Datei bei ANTEROS (MIME_ROOT + Dateiname)
--        asset_id      Kopie im eigenen Speicher (Tabelle assets, ausgeliefert über /media/<id>/bild)
--        copy_status   offen (noch zu kopieren), kopiert, fehler, verweis (Dokument – nur die Adresse wird gespeichert)
--        copy_error    Grund, wenn das Kopieren nicht geklappt hat
--        active        false, wenn die Datei im letzten Export des Artikels nicht mehr vorkam (nie gelöscht)
--   2. Der Import schreibt nur Zeilen mit source = 'anteros'. Von Hand gepflegte Zeilen ändert er nie.
-- =====================================================================

ALTER TABLE pim_product_assets
  ADD COLUMN source text NOT NULL DEFAULT 'manuell' CHECK (source IN ('manuell', 'anteros')),
  ADD COLUMN purpose text NOT NULL DEFAULT '' CHECK (length(purpose) <= 100),
  ADD COLUMN title text NOT NULL DEFAULT '' CHECK (length(title) <= 300),
  ADD COLUMN origin_url text NOT NULL DEFAULT '' CHECK (length(origin_url) <= 1000),
  ADD COLUMN asset_id text REFERENCES assets(id),
  ADD COLUMN copy_status text NOT NULL DEFAULT '' CHECK (copy_status IN ('', 'offen', 'kopiert', 'fehler', 'verweis')),
  ADD COLUMN copy_error text NOT NULL DEFAULT '' CHECK (length(copy_error) <= 500),
  ADD COLUMN active boolean NOT NULL DEFAULT true,
  ADD COLUMN last_import_run_id bigint REFERENCES pim_import_runs(id);
CREATE INDEX ix_pim_assets_asset ON pim_product_assets(asset_id) WHERE asset_id IS NOT NULL;
CREATE INDEX ix_pim_assets_offen ON pim_product_assets(id) WHERE copy_status = 'offen';
CREATE INDEX ix_pim_assets_run ON pim_product_assets(last_import_run_id) WHERE last_import_run_id IS NOT NULL;

COMMENT ON TABLE pim_product_assets IS '3D-Modelle, Bilder und Dokumente je Artikelnummer. source = manuell: von Hand gepflegt, der Import ändert sie nie. source = anteros: aus dem BMEcat-Export, Bilder werden in den eigenen Speicher kopiert (asset_id).';
COMMENT ON COLUMN pim_product_assets.asset_id IS 'Kopie im eigenen Speicher (assets.id); ausgeliefert über /media/<id>/bild. Leer, solange nicht kopiert oder bei Dokumenten.';
INSERT INTO schema_migrations(version, name) VALUES ('0018', 'pim_medien');
