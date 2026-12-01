-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0019: Vorgangsnummern zufällig statt laufend
-- Inhalt
--   1. next_quote_number(): K<JJ>-<7 Ziffern, zufällig>, z. B. K26-4837291, statt K26-00017. Eine laufende Nummer verrät,
--      wie viele Anfragen es schon gab, und lässt sich leicht weiterzählen. 9 Mio. Möglichkeiten je Jahr aus
--      gen_random_uuid() (kryptografischer Zufall), erste Ziffer nie 0; bei einer Doppelung wird neu gewürfelt.
--      Nur Ziffern: passt zur bestehenden Prüfregel von quotes.quote_number und lässt sich am Telefon gut durchgeben.
--   2. Bestehende Nummern (5 Stellen) bleiben unverändert. Der Zähler in counters wird nicht mehr hochgezählt (bleibt als Verlauf).
--   Rechte und search_path wie bisher (0001, 0002); die Funktion behält ihre Kennung, der Entzug der Rechte für PUBLIC gilt weiter.
-- =====================================================================

CREATE OR REPLACE FUNCTION next_quote_number() RETURNS text LANGUAGE plpgsql
SET search_path = public, pg_temp AS $$
DECLARE
  v_year text := to_char(now() AT TIME ZONE 'Europe/Berlin', 'YY');
  v_zufall bigint;
  v_nr text;
BEGIN
  LOOP
    v_zufall := ('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))::bit(48)::bigint;
    v_nr := 'K' || v_year || '-' || (1000000 + v_zufall % 9000000)::text;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM quotes WHERE quote_number = v_nr);
  END LOOP;
  RETURN v_nr;
END $$;

COMMENT ON FUNCTION next_quote_number() IS 'Vorgangsnummer K<JJ>-<7 Ziffern> aus Zufall (0019) – verrät keine Anzahl und lässt sich nicht weiterzählen.';
INSERT INTO schema_migrations(version, name) VALUES ('0019', 'zufaellige_vorgangsnummern');
