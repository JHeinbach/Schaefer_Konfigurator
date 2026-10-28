-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0009: Bereiche (Betriebseinrichtung und IT-Racks)
-- ---------------------------------------------------------------------
-- Inhalt
--   1. products.area: Bereich eines Produkts ('betrieb' = Betriebseinrichtung/Spinde, 'rack' = IT-Racks)
--   2. Bestehende Rack-Produkte nachtragen (Produktdefinition mit engine = 'rack')
--
-- Eine Infrastruktur, zwei Bereiche: Konten (Mitarbeiter und Kunden), Kunden, Vorgänge und Verlauf bleiben
-- gemeinsam. Der Bereich eines Vorgangs ergibt sich aus seinem Produkt; die Mitarbeiterbereiche /intern und
-- /rack/intern zeigen jeweils nur Produkte und Konfigurationen ihres Bereichs. Rack-Produkte rechnet der
-- Server mit der Rack-Engine (server/lib/rack-engine.js); gespeichert wird wie bisher über save_quote_atomic().
--
-- Ergänzt nur (Regel ab 0006): neue Spalte mit Standardwert, keine Spalte wird verändert oder entfernt.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Bereich
-- ---------------------------------------------------------------------
-- Aufgeschobene Prüfungen (products_published_version_fk) jetzt ausführen: Läuft die Migration in derselben
-- Transaktion wie eine Erstbefüllung oder das Upgrade der ersten Datenbank, ist ALTER TABLE sonst gesperrt.
SET CONSTRAINTS ALL IMMEDIATE;
ALTER TABLE products ADD COLUMN area text NOT NULL DEFAULT 'betrieb' CHECK (area IN ('betrieb', 'rack'));
COMMENT ON COLUMN products.area IS 'Bereich: betrieb = Betriebseinrichtung (Konfigurator /, Mitarbeiterbereich /intern), rack = IT-Racks (Konfigurator /rack, Mitarbeiterbereich /rack/intern).';
CREATE INDEX ix_products_area ON products(area);

-- ---------------------------------------------------------------------
-- 2. Vorhandene Rack-Produkte (falls schon angelegt) dem Bereich zuordnen
-- ---------------------------------------------------------------------
UPDATE products p SET area = 'rack'
  WHERE coalesce(p.draft ->> 'engine', '') = 'rack'
     OR EXISTS (SELECT 1 FROM product_versions v WHERE v.product_id = p.id AND v.definition ->> 'engine' = 'rack');

INSERT INTO schema_migrations(version, name) VALUES ('0009', 'bereiche');
