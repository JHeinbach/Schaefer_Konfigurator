-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0011: Bereiche der Mitarbeiter
-- ---------------------------------------------------------------------
-- Inhalt
--   1. profiles.staff_area: für welchen Konfigurator eine Person arbeitet
--      ('betrieb' = Betriebseinrichtungen, 'rack' = IT Systems, 'beide' = beide Konfiguratoren)
--
-- Die Verwaltung (Rolle ADMIN) sieht immer beide Bereiche – unabhängig von diesem Wert. Alle anderen sehen im
-- Mitarbeiterbereich nur Produkte und Konfigurationen ihres Bereichs (/intern bzw. /rack/intern); Konten,
-- Kunden und Team bleiben gemeinsam. Bestehende Konten behalten mit 'beide' ihren bisherigen Zugriff, bis
-- die Verwaltung sie zuordnet.
--
-- Ergänzt nur (Regel ab 0006): neue Spalte mit Standardwert, keine Spalte wird verändert oder entfernt.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Bereich der Person
-- ---------------------------------------------------------------------
SET CONSTRAINTS ALL IMMEDIATE;
ALTER TABLE profiles ADD COLUMN staff_area text NOT NULL DEFAULT 'beide' CHECK (staff_area IN ('betrieb', 'rack', 'beide'));
COMMENT ON COLUMN profiles.staff_area IS 'Bereich: betrieb = Betriebseinrichtungen (/intern), rack = IT Systems (/rack/intern), beide = beide Konfiguratoren. Verwaltung (ADMIN) sieht immer beide.';

INSERT INTO schema_migrations(version, name) VALUES ('0011', 'mitarbeiter_bereiche');
