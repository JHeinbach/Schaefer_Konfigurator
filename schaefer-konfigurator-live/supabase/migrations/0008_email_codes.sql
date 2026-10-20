-- =====================================================================
-- SCHÄFER Konfigurator Live – Datenbankschema 0008: 6-stellige Codes statt Links in E-Mails
-- ---------------------------------------------------------------------
-- Inhalt
--   1. pending_signups: Code zur Bestätigung der Registrierung
--   2. auth_tokens: Code für Einladung und Passwort-Neusetzen
--
-- Warum: Firmen-Mailsysteme (z. B. Microsoft 365 mit „Sichere Links“) schreiben Links in E-Mails um,
-- prüfen sie vorab oder stufen E-Mails mit Links schlechter ein. Deshalb enthalten E-Mails jetzt nur noch
-- einen 6-stelligen Code, den die Person auf der Seite zusammen mit ihrer E-Mail-Adresse eingibt.
--
-- Gespeichert wird nie der Code selbst, sondern SHA-256 aus dem (zufälligen) Schlüssel der Zeile und dem Code.
-- Weil ein 6-stelliger Code erratbar wäre, zählt code_attempts jeden Versuch: nach 5 falschen Eingaben ist
-- der Code verbraucht (server/lib/auth.js, CODE_MAX_ATTEMPTS). Ein Code gilt nur zusammen mit der E-Mail-Adresse.
-- Zeilen ohne code_hash stammen von früher per Link versendeten E-Mails; diese Links funktionieren weiter.
--
-- Ergänzt nur (Regel ab 0006): neue Spalten, keine bestehende Spalte wird verändert oder entfernt.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Registrierung bestätigen
-- ---------------------------------------------------------------------
ALTER TABLE pending_signups ADD COLUMN code_hash text CHECK (code_hash IS NULL OR code_hash ~ '^[0-9a-f]{64}$');
ALTER TABLE pending_signups ADD COLUMN code_attempts integer NOT NULL DEFAULT 0 CHECK (code_attempts >= 0);
COMMENT ON COLUMN pending_signups.code_hash IS 'SHA-256(hash || '':'' || Code) des 6-stelligen Bestätigungscodes aus der E-Mail; NULL = alte Registrierung per Link.';
COMMENT ON COLUMN pending_signups.code_attempts IS 'Gezählte Eingaben dieses Codes; nach 5 falschen ist er verbraucht.';

-- ---------------------------------------------------------------------
-- 2. Einladung und Passwort neu setzen
-- ---------------------------------------------------------------------
ALTER TABLE auth_tokens ADD COLUMN code_hash text CHECK (code_hash IS NULL OR code_hash ~ '^[0-9a-f]{64}$');
ALTER TABLE auth_tokens ADD COLUMN code_attempts integer NOT NULL DEFAULT 0 CHECK (code_attempts >= 0);
COMMENT ON COLUMN auth_tokens.code_hash IS 'SHA-256(hash || '':'' || Code) des 6-stelligen Codes aus der E-Mail; NULL = alter Einmal-Link.';
COMMENT ON COLUMN auth_tokens.code_attempts IS 'Gezählte Eingaben dieses Codes; nach 5 falschen ist er verbraucht.';

INSERT INTO schema_migrations(version, name) VALUES ('0008', 'email_codes');
