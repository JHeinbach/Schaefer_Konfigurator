/* =====================================================================
   SCHÄFER Konfigurator Live – Zentrale Einstellungen (Umgebungsvariablen)
   ---------------------------------------------------------------------
   Inhalt
     1. Laufzeitumgebung erkennen (lokal, Test, Vercel-Vorschau, Vercel-Produktion)
     2. Einstellungen lesen und prüfen (eine Stelle für alle Variablen)
     3. Startprüfung: fehlende Pflichtwerte verständlich melden

   Grundsatz: Geheimnisse (Passwörter, Schlüssel, Datenbankzugang) stehen
   NIE im Code oder im Repository, sondern nur in Umgebungsvariablen
   (lokal: Datei .env.local, die per .gitignore ausgeschlossen ist;
   Vercel: verschlüsselte Environment Variables im Projekt).
   Alle Variablen sind in .env.example beschrieben.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

export const config = {
  stage: STAGE,
  port: Number(env.PORT || 5190),
  /** HTTPS erzwingen: Cookies nur mit Secure-Flag und __Host-Präfix (auf Vercel immer) */
  secure: ON_VERCEL || bool(env.SECURE_COOKIES, false),

  /* Datenbank: DATABASE_URL (Postgres, z. B. Neon über Vercel) – ohne Angabe lokale PGlite-Datenbank im Ordner data/ */
  databaseUrl: env.DATABASE_URL || env.POSTGRES_URL || '',
  localDbDir: env.PGLITE_DIR === 'memory' ? 'memory://' : path.resolve(ROOT, env.DATA_DIR || 'data', 'pglite'),

  /* Dateiablage: Vercel Blob (privat), sobald ein Token vorhanden ist – sonst lokaler Ordner */
  blobToken: env.BLOB_READ_WRITE_TOKEN || '',
  uploadDir: path.resolve(ROOT, env.DATA_DIR || 'data', 'uploads'),

  /* Entwickler-Zugangsschutz („Gate“) für die gesamte Seite, solange die Umgebung nicht öffentlich ist */
  gate: {
    // Auf Vercel standardmäßig AN; abschalten nur ausdrücklich mit ZUGANG_AKTIV=0 (Freigabe für Kunden)
    active: bool(env.ZUGANG_AKTIV, ON_VERCEL || !!env.ZUGANG_PASSWORT),
    password: env.ZUGANG_PASSWORT || '',
    secret: env.ZUGANG_SCHLUESSEL || '',
    days: Math.max(1, Math.min(30, Number(env.ZUGANG_TAGE || 7))),
  },

  /* Konten */
  staffDomains: list(env.MITARBEITER_DOMAINS),        // leer = jede Domain, aber immer Freischaltung durch die Verwaltung
  firstAdminEmail: String(env.ERSTER_ADMIN_EMAIL || '').trim().toLowerCase(),
  customerSignup: bool(env.KUNDEN_REGISTRIERUNG, true),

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
    if (config.gate.secret.length < 32) out.push('ZUGANG_SCHLUESSEL fehlt oder ist kürzer als 32 Zeichen (zufälliger Wert, z. B. mit „openssl rand -base64 48“ erzeugen).');
  }
  if (ON_VERCEL && !config.databaseUrl) out.push('DATABASE_URL fehlt: Bitte eine Postgres-Datenbank (z. B. Neon) mit dem Vercel-Projekt verbinden.');
  if (ON_VERCEL && !config.blobToken) out.push('BLOB_READ_WRITE_TOKEN fehlt: Bitte einen privaten Vercel-Blob-Speicher mit dem Projekt verbinden.');
  return out;
}
