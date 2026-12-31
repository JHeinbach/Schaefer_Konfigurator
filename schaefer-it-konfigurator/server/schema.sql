-- Datenbank des SCHÄFER Konfigurators (PostgreSQL). Wird bei jedem Start angewendet und ist wiederholbar:
-- Änderungen nur ergänzend (CREATE … IF NOT EXISTS, ALTER TABLE … ADD COLUMN IF NOT EXISTS).
-- Eingespielt von server/db.js (schemaAnwenden), nur wenn sich dieser Text geändert hat (Prüfsumme in werte.schema).

-- Produkte: live_version ist, was Kunden sehen; die neueste Version kann ein noch nicht veröffentlichter Entwurf sein
CREATE TABLE IF NOT EXISTS produkte (
  id text PRIMARY KEY, adresse text NOT NULL UNIQUE, name text NOT NULL,
  sichtbar boolean NOT NULL DEFAULT false, live_version integer, reihenfolge integer NOT NULL DEFAULT 100,
  angelegt timestamptz NOT NULL DEFAULT now()
);
-- Dateiablage (ablage.js): jede Datei einmal, unter ihrer Prüfsumme; url nur bei Vercel Blob
CREATE TABLE IF NOT EXISTS dateien (sha text NOT NULL, endung text NOT NULL, groesse bigint NOT NULL, url text NOT NULL DEFAULT '', modell jsonb, angelegt timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (sha, endung));
-- Teile großer Dateien während des Hochladens; nach dem Zusammensetzen gelöscht
CREATE TABLE IF NOT EXISTS teile (sha text NOT NULL, nr integer NOT NULL, url text NOT NULL DEFAULT '', am timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (sha, nr));
-- Jede Version ist unveränderlich; dateien = [{ pfad, sha, groesse }]
CREATE TABLE IF NOT EXISTS versionen (
  produkt text NOT NULL REFERENCES produkte(id), version integer NOT NULL, stand text NOT NULL,
  produktdaten jsonb NOT NULL, dateien jsonb NOT NULL, notiz text NOT NULL DEFAULT '', von text NOT NULL DEFAULT '',
  angelegt timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (produkt, version)
);
-- Alternativen gehören zur jeweiligen Version. Nur die aktive Geometrie liegt im Kundenpaket.
ALTER TABLE versionen ADD COLUMN IF NOT EXISTS varianten jsonb NOT NULL DEFAULT '[]';
-- SCHÄFER-Codes: gleiche Auswahl, gleicher Code
CREATE TABLE IF NOT EXISTS nummern (
  nummer text PRIMARY KEY, produkt text NOT NULL REFERENCES produkte(id), kanonisch text NOT NULL, typ text NOT NULL DEFAULT '',
  werte jsonb NOT NULL, angelegt timestamptz NOT NULL DEFAULT now(), UNIQUE (produkt, kanonisch)
);
-- Anfragen: nr z. B. A26-00012 (fortlaufend aus anfrage_nr); kennung verhindert, dass doppelt Gesendetes zweimal ankommt
CREATE SEQUENCE IF NOT EXISTS anfrage_nr;
CREATE TABLE IF NOT EXISTS anfragen (
  nr text PRIMARY KEY, kennung text UNIQUE, status text NOT NULL DEFAULT 'neu' CHECK (status IN ('neu', 'in_arbeit', 'erledigt')),
  kontakt jsonb NOT NULL, positionen jsonb NOT NULL, kommentar text NOT NULL DEFAULT '', notiz text NOT NULL DEFAULT '',
  mail_kunde boolean, eingang timestamptz NOT NULL DEFAULT now()
);
-- Geteilte Warenkörbe: der Schlüssel des Kunden ist nur als Hash gespeichert
CREATE TABLE IF NOT EXISTS warenkoerbe (
  hash text PRIMARY KEY, nummer integer GENERATED ALWAYS AS IDENTITY (START WITH 1001), positionen jsonb NOT NULL, geaendert timestamptz NOT NULL DEFAULT now()
);
-- Admin-Konten: passwort scrypt, einladung nur als Hash, totp verschlüsselt (totp_schritt: zuletzt benutzter Code)
CREATE TABLE IF NOT EXISTS konten (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL UNIQUE, name text NOT NULL, passwort text,
  totp text, totp_schritt bigint NOT NULL DEFAULT 0, einladung text UNIQUE, einladung_bis timestamptz,
  angelegt timestamptz NOT NULL DEFAULT now(), zuletzt timestamptz
);
-- Anmeldungen (Cookie nur als Hash), Drosselung von Versuchen, Protokoll der Admin-Aktionen
CREATE TABLE IF NOT EXISTS sitzungen (hash text PRIMARY KEY, konto uuid NOT NULL REFERENCES konten(id) ON DELETE CASCADE, bis timestamptz NOT NULL);
-- drossel: Zähler je Schlüssel (z. B. anmelden:<ip>, anfragen-tag) bis zum Zeitpunkt bis; zaehlen() in server/konten.js
CREATE TABLE IF NOT EXISTS drossel (schluessel text PRIMARY KEY, anzahl integer NOT NULL, bis timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS protokoll (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, am timestamptz NOT NULL DEFAULT now(), wer text NOT NULL, was text NOT NULL, objekt text NOT NULL DEFAULT '');
-- Gelöschte Produkte samt Versionen (Dateien bleiben in der Ablage)
CREATE TABLE IF NOT EXISTS papierkorb (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, am timestamptz NOT NULL DEFAULT now(), wer text NOT NULL, inhalt jsonb NOT NULL);
-- Zwei-Faktor in Einrichtung: wird erst nach dem ersten richtigen Code zu totp
ALTER TABLE konten ADD COLUMN IF NOT EXISTS totp_neu text;
-- Einzelwerte: Schema-Stand, Geschäftsbereiche, E-Mail-Versand, Entwicklerpasswort (Prüfwert), erster Zugang, Erstbefüllung
CREATE TABLE IF NOT EXISTS werte (name text PRIMARY KEY, wert jsonb NOT NULL);
-- Sitzungen laufen nach Leerlauf ab (bis wird bei jedem Aufruf verlängert), spätestens eine feste Zeit nach der Anmeldung
ALTER TABLE sitzungen ADD COLUMN IF NOT EXISTS angelegt timestamptz NOT NULL DEFAULT now();
-- Rolle je Konto: admin (alles), produkte (Produkte und Anfragen), anfragen (nur Anfragen). Bestehende Konten behalten alles.
ALTER TABLE konten ADD COLUMN IF NOT EXISTS rolle text NOT NULL DEFAULT 'admin' CHECK (rolle IN ('admin', 'produkte', 'anfragen'));
-- Gemerkte Geräte: nach einer Anmeldung mit Zwei-Faktor-Code fragt die Anmeldung auf diesem Browser bis „bis“ nur das Passwort (Cookie nur als Hash)
CREATE TABLE IF NOT EXISTS geraete (hash text PRIMARY KEY, konto uuid NOT NULL REFERENCES konten(id) ON DELETE CASCADE, bis timestamptz NOT NULL);

-- ============ IT-Planer (planer/server/) ============
-- Rolle planung: nur der IT-Planer, kein Zugriff auf Produkte, Anfragen und Team (konten.js, ROLLEN)
ALTER TABLE konten DROP CONSTRAINT IF EXISTS konten_rolle_check;
ALTER TABLE konten ADD CONSTRAINT konten_rolle_check CHECK (rolle IN ('admin', 'produkte', 'anfragen', 'planung'));
-- Projekte: daten = geprüfte Projektdatei als JSON-Text (kern/modell.js laden()), kopf = Angaben für die Liste (Räume, Schränke, kW, Skizze).
-- version zählt jede Speicherung; gespeichert wird nur auf der Grundlage der letzten Version. zugriff: ich (nur Besitzer) oder team (alle mit Recht planung)
CREATE TABLE IF NOT EXISTS planer_projekte (
  id text PRIMARY KEY, besitzer uuid REFERENCES konten(id) ON DELETE SET NULL,
  zugriff text NOT NULL DEFAULT 'ich' CHECK (zugriff IN ('ich', 'team')), version integer NOT NULL DEFAULT 1,
  name text NOT NULL, kunde text NOT NULL DEFAULT '', ort text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'entwurf',
  daten text NOT NULL, kopf jsonb NOT NULL DEFAULT '{}', pruefsumme text NOT NULL, von uuid REFERENCES konten(id) ON DELETE SET NULL, von_name text NOT NULL DEFAULT '',
  angelegt timestamptz NOT NULL DEFAULT now(), geaendert timestamptz NOT NULL DEFAULT now(), geloescht timestamptz
);
CREATE INDEX IF NOT EXISTS planer_projekte_liste ON planer_projekte (geaendert DESC);
-- Ältere Stände: Speicherungen derselben Person kurz hintereinander werden zu einem Stand (beginn = Anfang dieses Abschnitts); benannte bleiben immer
CREATE TABLE IF NOT EXISTS planer_versionen (
  projekt text NOT NULL REFERENCES planer_projekte(id) ON DELETE CASCADE, nr integer NOT NULL, name text NOT NULL DEFAULT '',
  daten text NOT NULL, kopf jsonb NOT NULL DEFAULT '{}', von uuid REFERENCES konten(id) ON DELETE SET NULL, von_name text NOT NULL DEFAULT '',
  beginn timestamptz NOT NULL DEFAULT now(), am timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (projekt, nr)
);
-- Schrankvorlagen fürs Team: daten = kleine Projektdatei mit einem Schrank und seinen eigenen Geräten
CREATE TABLE IF NOT EXISTS planer_vorlagen (
  id text PRIMARY KEY, name text NOT NULL, notiz text NOT NULL DEFAULT '', daten text NOT NULL,
  besitzer uuid REFERENCES konten(id) ON DELETE SET NULL, besitzer_name text NOT NULL DEFAULT '', angelegt timestamptz NOT NULL DEFAULT now()
);
-- Kundenansicht (planer/server/freigabe.js): hash = SHA-256 des Schlüssels im Link, inhalt = bereinigte Kopie zum Zeitpunkt der Freigabe (leer nach dem Zurückziehen),
-- stand = Version des Projekts dieser Kopie, kennwort = scrypt oder NULL
CREATE TABLE IF NOT EXISTS planer_freigaben (
  id uuid PRIMARY KEY, projekt text NOT NULL REFERENCES planer_projekte(id) ON DELETE CASCADE, hash text NOT NULL UNIQUE,
  titel text NOT NULL, zeigt jsonb NOT NULL, raeume jsonb NOT NULL, kennwort text, bis timestamptz NOT NULL, zurueckgezogen timestamptz,
  inhalt text NOT NULL DEFAULT '', stand integer NOT NULL, aufrufe integer NOT NULL DEFAULT 0, zuletzt timestamptz,
  von uuid REFERENCES konten(id) ON DELETE SET NULL, von_name text NOT NULL DEFAULT '', angelegt timestamptz NOT NULL DEFAULT now(), geaendert timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS planer_freigaben_projekt ON planer_freigaben (projekt);
-- Kommentare aus der Kundenansicht: einfacher Text, geprüft und gekürzt; antwort = Antwort von SCHÄFER
CREATE TABLE IF NOT EXISTS planer_kommentare (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, freigabe uuid NOT NULL REFERENCES planer_freigaben(id) ON DELETE CASCADE,
  name text NOT NULL, text text NOT NULL, wo text NOT NULL DEFAULT '', am timestamptz NOT NULL DEFAULT now(),
  antwort text NOT NULL DEFAULT '', antwort_am timestamptz, gelesen boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS planer_kommentare_freigabe ON planer_kommentare (freigabe, id);
