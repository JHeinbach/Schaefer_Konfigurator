-- =====================================================================
-- SCHÄFER Konfigurator Live – Upgrade der ersten Live-Datenbank („v1“) auf Schema 0001
-- ---------------------------------------------------------------------
-- Inhalt
--   @@prepare  Alte Tabellen (staff, configurations …) unverändert in das Schema legacy_v1 verschieben
--   (danach führt der Server supabase/migrations/0001_initial_schema.sql aus)
--   @@copy     Stammdaten übernehmen: Mitarbeiter, Kunden, Produkte, Versionen, Nummern, Medien,
--              Protokoll, Einstellungen, Zähler, offene Einmal-Links (neue UUIDs, Codes umgesetzt)
--   (danach übernimmt server/lib/data/legacyUpgrade.js die Vorgänge samt Positionen – dafür
--    wird die Regel-Engine gebraucht)
--   @@finish   Verlauf und Einladungs-Links zu Vorgängen übernehmen, Zugriff auf legacy_v1 sperren
--
-- Ablauf und Sicherheit
--   • Nur der Server führt dieses Skript aus (server/lib/db.js erkennt eine alte Datenbank am
--     Vorhandensein von public.meta + public.staff ohne public.schema_migrations).
--   • Alles läuft in EINER Transaktion: schlägt ein Schritt fehl, bleibt die alte Datenbank unverändert.
--   • Die alten Tabellen bleiben als Sicherung in legacy_v1 erhalten (nicht über die Daten-API
--     erreichbar). Nach erfolgreicher Prüfung entfernen: DROP SCHEMA legacy_v1 CASCADE;
--   • Sitzungen werden nicht übernommen (alle melden sich einmal neu an).
-- =====================================================================

-- @@prepare
CREATE SCHEMA legacy_v1;
COMMENT ON SCHEMA legacy_v1 IS 'Sicherung der ersten Live-Datenbank vor dem Upgrade auf Schema 0001. Nach Prüfung löschbar.';
ALTER TABLE public.meta SET SCHEMA legacy_v1;
ALTER TABLE public.staff SET SCHEMA legacy_v1;
ALTER TABLE public.customers SET SCHEMA legacy_v1;
ALTER TABLE public.sessions SET SCHEMA legacy_v1;
ALTER TABLE public.tokens SET SCHEMA legacy_v1;
ALTER TABLE public.throttle SET SCHEMA legacy_v1;
ALTER TABLE public.products SET SCHEMA legacy_v1;
ALTER TABLE public.product_versions SET SCHEMA legacy_v1;
ALTER TABLE public.configurations SET SCHEMA legacy_v1;
ALTER TABLE public.config_events SET SCHEMA legacy_v1;
ALTER TABLE public.product_numbers SET SCHEMA legacy_v1;
ALTER TABLE public.assets SET SCHEMA legacy_v1;
ALTER TABLE public.audit SET SCHEMA legacy_v1;
ALTER TABLE public.settings SET SCHEMA legacy_v1;
ALTER TABLE public.counters SET SCHEMA legacy_v1;

-- @@copy
-- Neue Schlüssel (UUID) je Datensatz, über die alten Ganzzahl-IDs zugeordnet
ALTER TABLE legacy_v1.staff ADD COLUMN new_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE legacy_v1.customers ADD COLUMN new_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE legacy_v1.configurations ADD COLUMN new_id uuid NOT NULL DEFAULT gen_random_uuid();

INSERT INTO profiles(id, email, full_name, phone, role, account_status, password_hash, approved_at, last_login_at, password_changed_at, created_at)
SELECT s.new_id, s.email, coalesce(nullif(trim(s.name), ''), s.email), s.phone,
       CASE s.role WHEN 'admin' THEN 'ADMIN' WHEN 'produkt' THEN 'PRODUCT' ELSE 'SALES' END,
       CASE s.status WHEN 'aktiv' THEN 'ACTIVE' WHEN 'gesperrt' THEN 'LOCKED' ELSE 'PENDING' END,
       s.pw, s.approved_at, s.last_login, s.pw_changed_at, s.created_at
  FROM legacy_v1.staff s;
UPDATE profiles p SET approved_by = a.new_id
  FROM legacy_v1.staff s JOIN legacy_v1.staff a ON a.id = s.approved_by
 WHERE p.id = s.new_id;

-- Ansprechpartner: letztes Wort = Nachname. Gesperrt/aktiv ohne E-Mail ist kein Login → NONE.
INSERT INTO customers(id, sap_debitor_id, company_name, contact_first_name, contact_last_name, email, phone, billing_address,
    discount_percent, notes, assigned_sales_user_id, portal_password_hash, portal_status, source, created_by, last_login_at, created_at)
SELECT k.new_id, nullif(trim(k.kundennummer), ''), k.firma,
       trim(regexp_replace(regexp_replace(trim(k.ansprechpartner), '\s+', ' ', 'g'), '\s*\S+$', '')),
       coalesce(substring(regexp_replace(trim(k.ansprechpartner), '\s+', ' ', 'g') FROM '(\S+)$'), ''),
       k.email, k.telefon,
       jsonb_build_object('street', k.strasse, 'postal_code', k.plz, 'city', k.ort, 'country', upper(coalesce(nullif(k.land, ''), 'DE'))),
       round(k.rabatt::numeric, 2), k.notiz, o.new_id, k.pw,
       CASE WHEN k.email IS NULL THEN 'NONE'
            ELSE CASE k.login_status WHEN 'eingeladen' THEN 'INVITED' WHEN 'aktiv' THEN 'ACTIVE' WHEN 'gesperrt' THEN 'LOCKED' ELSE 'NONE' END END,
       CASE k.source WHEN 'selbst' THEN 'SELF_SERVICE' ELSE 'SALES' END,
       cb.new_id, k.last_login, k.created_at
  FROM legacy_v1.customers k
  LEFT JOIN legacy_v1.staff o ON o.id = k.owner_id
  LEFT JOIN legacy_v1.staff cb ON cb.id = k.created_by;

INSERT INTO auth_throttle(key, fails, first_at, locked_until)
SELECT key, fails, first_at, locked_until FROM legacy_v1.throttle;

INSERT INTO products(id, name, sort_order, status, draft, draft_revision, draft_updated_at, draft_updated_by, published_version, created_by, created_at)
SELECT id, name, sort, CASE status WHEN 'live' THEN 'LIVE' WHEN 'archiviert' THEN 'ARCHIVED' ELSE 'DRAFT' END,
       draft, draft_revision, draft_updated_at, draft_updated_by, published_version, created_by, created_at
  FROM legacy_v1.products;
INSERT INTO product_versions(product_id, version, definition, published_at, published_by, note)
SELECT product_id, version, definition, published_at, published_by, note FROM legacy_v1.product_versions;

INSERT INTO product_numbers(product_number, product_id, canonical_key, base_material, type_key, created_at)
SELECT nummer, product_id, canonical, base, type_key, created_at FROM legacy_v1.product_numbers
 WHERE product_id IN (SELECT id FROM products);

INSERT INTO assets(id, name, mime, size_bytes, sha256, kind, storage_key, variants, report, product_id, created_at, created_by)
SELECT id, name, mime, size, sha256, CASE kind WHEN 'modell' THEN 'MODEL' ELSE 'IMAGE' END, storage_key, variants, report, product_id, created_at, created_by
  FROM legacy_v1.assets;

INSERT INTO audit_log(at, actor, action, object, details, ip)
SELECT at, actor, action, object, details, ip FROM legacy_v1.audit ORDER BY id;

INSERT INTO settings(key, value) SELECT key, value FROM legacy_v1.settings;
INSERT INTO counters(name, value) SELECT name, value FROM legacy_v1.counters;

-- Offene Einmal-Links (Einladungen, Passwort) – Bezug zu Vorgängen folgt in @@finish
INSERT INTO auth_tokens(hash, purpose, profile_id, customer_id, created_at, expires_at, used_at, created_by)
SELECT t.hash, CASE t.purpose WHEN 'einladung' THEN 'INVITE' ELSE 'PASSWORD_RESET' END,
       CASE WHEN t.kind = 'staff' THEN s.new_id END, CASE WHEN t.kind = 'kunde' THEN k.new_id END,
       t.created_at, t.expires_at, t.used_at, cb.new_id
  FROM legacy_v1.tokens t
  LEFT JOIN legacy_v1.staff s ON t.kind = 'staff' AND s.id = t.subject_id
  LEFT JOIN legacy_v1.customers k ON t.kind = 'kunde' AND k.id = t.subject_id
  LEFT JOIN legacy_v1.staff cb ON cb.id = t.created_by
 WHERE (t.kind = 'staff' AND s.id IS NOT NULL) OR (t.kind = 'kunde' AND k.id IS NOT NULL);

-- @@finish
INSERT INTO quote_events(quote_id, at, actor_kind, profile_id, customer_id, actor_name, event_type, body, is_internal)
SELECT c.new_id, e.at,
       CASE e.actor_kind WHEN 'staff' THEN 'STAFF' WHEN 'kunde' THEN 'CUSTOMER' WHEN 'gast' THEN 'GUEST' ELSE 'SYSTEM' END,
       CASE WHEN e.actor_kind = 'staff' THEN s.new_id END, CASE WHEN e.actor_kind = 'kunde' THEN k.new_id END,
       e.actor_name,
       CASE e.type WHEN 'erstellt' THEN 'CREATED' WHEN 'geaendert' THEN 'CHANGED' WHEN 'status' THEN 'STATUS'
                   WHEN 'nachricht' THEN 'MESSAGE' WHEN 'geteilt' THEN 'SHARED' ELSE 'NOTE' END,
       e.text, e.intern
  FROM legacy_v1.config_events e
  JOIN legacy_v1.configurations c ON c.id = e.config_id
  LEFT JOIN legacy_v1.staff s ON e.actor_kind = 'staff' AND s.id = e.actor_id
  LEFT JOIN legacy_v1.customers k ON e.actor_kind = 'kunde' AND k.id = e.actor_id
 ORDER BY e.id;

UPDATE auth_tokens a SET quote_id = c.new_id
  FROM legacy_v1.tokens t JOIN legacy_v1.configurations c ON c.id = t.config_id
 WHERE a.hash = t.hash;

REVOKE ALL ON SCHEMA legacy_v1 FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA legacy_v1 FROM anon, authenticated';
    EXECUTE 'REVOKE ALL ON SCHEMA legacy_v1 FROM anon, authenticated';
  END IF;
END $$;
