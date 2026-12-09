/* =====================================================================
   SCHÄFER Konfigurator Live – Zentrale Einstellungen (Umgebungsvariablen)
   ---------------------------------------------------------------------
   Inhalt
     1. Laufzeitumgebung erkennen (lokal, Test, Vercel-Vorschau, Vercel-Produktion)
     2. Einstellungen lesen und prüfen (eine Stelle für alle Variablen)
     3. Startprüfung: fehlende Pflichtwerte verständlich melden; E-Mail-Versand getrennt (mailProblems)

   Grundsatz: Geheimnisse (Passwörter, Schlüssel, Datenbankzugang) stehen
   NIE im Code oder im Repository, sondern nur in Umgebungsvariablen
   (lokal: Datei .env.local, die per .gitignore ausgeschlossen ist;
   Vercel: verschlüsselte Environment Variables im Projekt).
   Alle Variablen sind in .env.example beschrieben.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gateDays, GATE_MIN_KEY } from '../../shared/gate-token.js';
import { sapSettings } from './sap-rest.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/* ---------------------------------------------------------------------
   1. Laufzeitumgebung
   --------------------------------------------------------------------- */
// .env.local nur lokal einlesen (auf Vercel kommen die Werte aus dem Projekt)
if (!process.env.VERCEL && fs.existsSync(path.join(ROOT, '.env.local'))) {
  for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

const env = process.env;
/** 'lokal' | 'test' | 'vorschau' | 'produktion' */
export const STAGE = env.NODE_ENV === 'test' ? 'test' : env.VERCEL_ENV === 'production' ? 'produktion' : env.VERCEL_ENV ? 'vorschau' : 'lokal';
export const ON_VERCEL = !!env.VERCEL;

/* ---------------------------------------------------------------------
   2. Einstellungen
   --------------------------------------------------------------------- */
const list = v => String(v || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const bool = (v, fallback) => v === undefined || v === '' ? fallback : /^(1|ja|true|an)$/i.test(String(v));
/** Supabase-Datenbanken (*.supabase.co / *.pooler.supabase.com) sind mit „Supabase Root 2021 CA“ signiert.
    Das öffentliche Stammzertifikat liegt im Projekt (server/certs/, SHA-256 80:70:25:AD:…:CA:FA, gültig bis 26.04.2031)
    und wird automatisch verwendet – DATABASE_CA_CERT ist bei Supabase nur noch zum Überschreiben nötig. */
export function supabaseCa(url) {
  if (!/\.supabase\.(co|com)\b/.test(url)) return '';
  try { return fs.readFileSync(path.join(ROOT, 'server', 'certs', 'supabase-root-2021-ca.pem'), 'utf8'); } catch { return ''; }
}
/** PEM-Zertifikat aus einer Umgebungsvariablen: wörtlich, mit „\n“ statt Zeilenumbrüchen oder Base64-kodiert */
function pem(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (s.includes('-----BEGIN')) return s.replace(/\\n/g, '\n');
  const decoded = Buffer.from(s, 'base64').toString('utf8');
  return decoded.includes('-----BEGIN') ? decoded : '';
}

export const config = {
  stage: STAGE,
  port: Number(env.PORT || 5190),
  /** HTTPS erzwingen: Cookies nur mit Secure-Flag und __Host-Präfix (auf Vercel immer) */
  secure: ON_VERCEL || bool(env.SECURE_COOKIES, false),

  /* Datenbank: DATABASE_URL (Postgres: Supabase, Neon, eigener Server) – ohne Angabe lokale PGlite-Datenbank im Ordner data/ */
  databaseUrl: env.DATABASE_URL || env.POSTGRES_URL || '',
  /* Zertifikat der Zertifizierungsstelle der Datenbank (Supabase: „SSL Certificate“ im Dashboard), PEM oder Base64 */
  databaseCaCert: pem(env.DATABASE_CA_CERT) || supabaseCa(env.DATABASE_URL || env.POSTGRES_URL || ''),
  localDbDir: env.PGLITE_DIR === 'memory' ? 'memory://' : path.resolve(ROOT, env.DATA_DIR || 'data', 'pglite'),

  /* Dateiablage: Vercel Blob (privat), sobald ein Token vorhanden ist – sonst lokaler Ordner */
  blobToken: env.BLOB_READ_WRITE_TOKEN || '',
  uploadDir: path.resolve(ROOT, env.DATA_DIR || 'data', 'uploads'),
  /* Bilder aus ANTEROS-Exporten (BMEcat, MIME_ROOT) werden nur von diesen Servern geladen (https, kommagetrennt) */
  pimMedienHosts: list(env.PIM_MEDIEN_HOSTS || 'schaefer-werke.incony.de'),

  /* Entwickler-Zugangsschutz („Gate“) für die gesamte Seite, solange die Umgebung nicht öffentlich ist */
  gate: {
    // Auf Vercel standardmäßig AN; abschalten nur ausdrücklich mit ZUGANG_AKTIV=0 (Freigabe für Kunden)
    // Nur ein ausdrückliches „0/nein/false/aus“ schaltet ab (gleiche Regel wie middleware.js) – Tippfehler lassen den Schutz an
    active: /^(0|nein|false|aus)$/i.test(String(env.ZUGANG_AKTIV || '').trim()) ? false : (env.ZUGANG_AKTIV ? true : ON_VERCEL || !!env.ZUGANG_PASSWORT),
    password: env.ZUGANG_PASSWORT || '',
    secret: env.ZUGANG_SCHLUESSEL || '',
    // Wie lange ein Browser nach Eingabe des Entwicklerpassworts drin bleibt (Standard 3 Tage, höchstens 7) – danach erneut eingeben
    days: gateDays(env.ZUGANG_TAGE),
  },

  /* Konten */
  staffDomains: list(env.MITARBEITER_DOMAINS),        // leer = jede Domain, aber immer Freischaltung durch die Verwaltung
  firstAdminEmail: String(env.ERSTER_ADMIN_EMAIL || '').trim().toLowerCase(),
  customerSignup: bool(env.KUNDEN_REGISTRIERUNG, true),
  /* Rack-Konfigurator /rack: ohne Anmeldung nur, wenn ausdrücklich freigegeben (RACK_OEFFENTLICH=1); sonst Mitarbeiter- oder Kundenkonto nötig */
  rackPublic: bool(env.RACK_OEFFENTLICH, false),

  /* Zwei-Faktor-Anmeldung (TOTP) für Mitarbeiter: Schlüssel für das verschlüsselte Geheimnis (mind. 32 Zeichen)
     und Rollen, für die sie Pflicht ist (API-Codes admin, produkt, vertrieb, technik oder „alle“; leer = freiwillig) */
  totp: {
    key: env.TOTP_SCHLUESSEL || '',
    required: list(env.ZWEI_FAKTOR_PFLICHT),
  },

  /* E-Mail-Versand (Bestätigung der Registrierung, Passwort vergessen, Einladungen) über SMTP – jeder Anbieter mit
     SMTP-Zugang (Firmenpostfach, Microsoft 365, Resend, Brevo …). Ohne SMTP_HOST: lokal/Test landen E-Mails im
     Postausgang (server/lib/mail.js), online ist der Versand aus und die betroffenen Funktionen melden das verständlich. */
  mail: {
    host: String(env.SMTP_HOST || '').trim(),
    port: Number(env.SMTP_PORT || 587),
    // Port 465 = TLS von Anfang an; 587 = STARTTLS (wird erzwungen, unverschlüsselt wird nie gesendet)
    ssl: env.SMTP_SSL ? bool(env.SMTP_SSL, false) : Number(env.SMTP_PORT || 587) === 465,
    user: env.SMTP_BENUTZER || '',
    // Gmail zeigt App-Passwörter in Vierergruppen mit Leerzeichen an („abcd efgh ijkl mnop“); eingefügt mit Leerzeichen lehnt
    // Google die Anmeldung ab (535 5.7.8). Bei Gmail die Leerzeichen deshalb entfernen, bei anderen Anbietern unverändert.
    password: /(^|\.)(gmail|googlemail)\.com$/i.test(String(env.SMTP_HOST || '').trim()) ? String(env.SMTP_PASSWORT || '').replace(/\s+/g, '') : (env.SMTP_PASSWORT || ''),
    from: String(env.MAIL_ABSENDER || '').trim(),
    replyTo: String(env.MAIL_ANTWORT_AN || '').trim(),
    /* Microsoft 365 (z. B. schaefer-werke.de): Anmeldung am SMTP-Server per OAuth statt Passwort – Microsoft lässt
       SMTP mit Passwort nicht mehr zu. App-Registrierung in Entra ID mit „SMTP.SendAsApp“, Postfach = SMTP_BENUTZER.
       Einrichtung: docs/VEROEFFENTLICHEN.md, Abschnitt „E-Mail über Microsoft 365“. */
    m365: {
      tenant: String(env.SMTP_M365_TENANT || '').trim(),
      clientId: String(env.SMTP_M365_APP_ID || '').trim(),
      secret: String(env.SMTP_M365_GEHEIMNIS || '').trim(),
    },
  },

  /* Raumplaner: Grundriss per KI lesen (Gemini). Ohne Schlüssel bietet der Raumplaner nur das Nachzeichnen von Hand an. */
  raumKi: {
    key: String(env.GEMINI_API_KEY || '').trim(),
    // Wunschmodell zuerst, danach Ersatz, falls ein Modell nicht verfügbar oder ausgelastet ist.
    // Budget rund 10 € im Monat bei etwa 10 Plänen am Tag. Gemessen am Testplan (Nov. 2026): gemini-4-hydrogen erkennt alles
    // für rund 4 Cent je Plan; die Ersatzmodelle sind günstiger, übersehen aber eher Tore und Durchgänge.
    modelle: [...new Set([String(env.RAUM_KI_MODELL || '').trim().replace(/^models\//, ''), 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'].filter(x => /^gemini-[\w.-]+$/.test(x)))],
    // andere Adresse nur lokal (Prüfung mit Nachbau)
    url: /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(env.RAUM_KI_URL || '') && !env.VERCEL ? String(env.RAUM_KI_URL) : 'https://generativelanguage.googleapis.com/v1beta',
  },

  /* SAP-Anbindung über REST/OData (server/lib/sap-rest.js, docs/SAP-REST-ANBINDUNG.md). Standard: aus. */
  sap: sapSettings(env),

  /* Öffentliche Adresse (für Einladungslinks); auf Vercel automatisch */
  publicUrl: (env.OEFFENTLICHE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL && STAGE === 'produktion' ? 'https://' + env.VERCEL_PROJECT_PRODUCTION_URL : '') || '').replace(/\/+$/, ''),
};

/* ---------------------------------------------------------------------
   3. Startprüfung
   --------------------------------------------------------------------- */
/** Liefert eine Liste verständlicher Konfigurationsfehler (leer = alles in Ordnung) */
export function configProblems() {
  const out = [];
  if (config.gate.active) {
    if (!config.gate.password) out.push('ZUGANG_PASSWORT fehlt: Ohne Entwicklerpasswort bleibt die Seite gesperrt. In Vercel unter Settings → Environment Variables setzen.');
    else if (config.gate.password.length < 12) out.push('ZUGANG_PASSWORT ist zu kurz (mindestens 12 Zeichen).');
    if (config.gate.secret.length < GATE_MIN_KEY) out.push(`ZUGANG_SCHLUESSEL fehlt oder ist kürzer als ${GATE_MIN_KEY} Zeichen.`);
  }
  if (ON_VERCEL && !config.databaseUrl) out.push('DATABASE_URL fehlt: Bitte die Verbindungsadresse der Postgres-Datenbank (Supabase) im Vercel-Projekt hinterlegen.');
  if (/\.supabase\.(co|com)\b/.test(config.databaseUrl) && !config.databaseCaCert) out.push('Supabase-Zertifikat fehlt: server/certs/supabase-root-2021-ca.pem ist nicht im Deployment (vercel.json → includeFiles) oder DATABASE_CA_CERT ist leer.');
  if (process.env.DATABASE_CA_CERT && !config.databaseCaCert) out.push('DATABASE_CA_CERT ist gesetzt, enthält aber kein PEM-Zertifikat („-----BEGIN CERTIFICATE-----“ oder Base64 davon).');
  if (ON_VERCEL && !config.blobToken) out.push('BLOB_READ_WRITE_TOKEN fehlt: Bitte einen privaten Vercel-Blob-Speicher mit dem Projekt verbinden.');
  return out;
}
/** Hinweise zum E-Mail-Versand. Bewusst getrennt von configProblems(): Fehlt der Versand, funktionieren nur
    Registrierung, „Passwort vergessen“ und Einladungs-E-Mails nicht – Anmelden und alles andere schon. */
export function mailProblems() {
  const m = config.mail, out = [];
  if (!m.host) {
    if (STAGE === 'vorschau' || STAGE === 'produktion') out.push('SMTP_HOST fehlt: Ohne E-Mail-Versand sind Registrierung und „Passwort vergessen“ abgeschaltet. SMTP_HOST, SMTP_BENUTZER, SMTP_PASSWORT und MAIL_ABSENDER in Vercel setzen.');
    return out;
  }
  if (!m.from) out.push('MAIL_ABSENDER fehlt: z. B. „SCHÄFER Konfigurator <konfigurator@ihre-domain.de>“ (Adresse muss beim SMTP-Anbieter freigegeben sein).');
  if (!Number.isInteger(m.port) || m.port < 1 || m.port > 65535) out.push('SMTP_PORT ist ungültig (üblich: 587 oder 465).');
  const o = m.m365, oauth = [o.tenant, o.clientId, o.secret].filter(Boolean).length;
  if (oauth && oauth < 3) out.push('Microsoft 365 unvollständig: SMTP_M365_TENANT, SMTP_M365_APP_ID und SMTP_M365_GEHEIMNIS gehören zusammen.');
  if (oauth && !/^[\w.-]+$/.test(o.tenant)) out.push('SMTP_M365_TENANT ist ungültig (Verzeichnis-ID aus Entra ID oder die Domain, z. B. schaefer-werke.de).');
  if (oauth && !m.user) out.push('SMTP_BENUTZER fehlt: das Postfach, das sendet (z. B. jheinbach@schaefer-werke.de).');
  if (!oauth && m.user && !m.password) out.push('SMTP_PASSWORT fehlt zum SMTP_BENUTZER.');
  return out;
}
