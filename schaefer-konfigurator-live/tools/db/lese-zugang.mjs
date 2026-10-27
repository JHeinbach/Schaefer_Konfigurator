/* =====================================================================
   SCHÄFER Konfigurator Live – Nur-Lese-Zugang zur Online-Datenbank für die lokale Kopie
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf:  ADMIN_DATABASE_URL=… node tools/db/lese-zugang.mjs
                 (ohne ADMIN_DATABASE_URL wird DATABASE_URL aus .env.local verwendet)
     2. Ablauf: Rolle „lokal_kopie“ anlegen bzw. neues Passwort setzen – nur SELECT, jede
        Transaktion schreibgeschützt; danach Anmeldung als lokal_kopie prüfen (Lesen klappt,
        Schreiben wird abgelehnt)
     3. Ergebnis: QUELLE_DATABASE_URL in .env.quelle (per .gitignore ausgeschlossen).
        Diese Datei liest nur „npm run daten:holen“, nie der lokale Server. Ein Blob-Token aus
        der einmaligen Übergabedatei .env.produktion wird mit übernommen, die Datei danach gelöscht.

   Warum eine eigene Rolle: Die lokale Kopie darf die Online-Daten nie verändern können –
   auch nicht durch einen Programmfehler. Die Datenbank selbst lehnt jeden Schreibzugriff ab.
   Das Passwort wird nie ausgegeben.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';
import { config, ROOT, supabaseCa } from '../../server/lib/config.js';
import { SECRET_TABLES } from '../../server/lib/data/kopieService.js';

const ROLE = 'lokal_kopie';
const QUELLE = path.join(ROOT, '.env.quelle');

/* ---------------------------------------------------------------------
   1. Verwaltungszugang
   --------------------------------------------------------------------- */
const adminUrl = process.env.ADMIN_DATABASE_URL || config.databaseUrl;
if (!/\.supabase\.(co|com)\b/.test(adminUrl)) {
  console.error('Bitte ADMIN_DATABASE_URL (Supabase, Transaction Pooler) angeben – siehe Kopf dieser Datei.');
  process.exit(1);
}
// Zertifikat passend zur Verwaltungsadresse (DATABASE_URL ist lokal bewusst leer)
const ssl = { rejectUnauthorized: true, ca: supabaseCa(adminUrl) || config.databaseCaCert || undefined };
const parsed = new URL(adminUrl);
const projectRef = decodeURIComponent(parsed.username).split('.')[1];
if (!projectRef) { console.error('Benutzername der Adresse hat nicht die Form postgres.<projekt>.'); process.exit(1); }

/* ---------------------------------------------------------------------
   2. Rolle anlegen bzw. Passwort erneuern
   --------------------------------------------------------------------- */
const pw = crypto.randomBytes(24).toString('base64url');
const admin = new pg.Client({ connectionString: adminUrl, ssl });
await admin.connect();
try {
  await admin.query('BEGIN');
  await admin.query(`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${ROLE}') THEN CREATE ROLE ${ROLE}; END IF; END $$`);
  // Passwort besteht nur aus [A-Za-z0-9_-] (base64url) – als Literal unbedenklich
  // Neue Rollen sind ohnehin NOSUPERUSER/NOCREATEDB/NOCREATEROLE/NOREPLICATION; diese Attribute darf in Supabase
  // nur ein Superuser ausdrücklich setzen. BYPASSRLS: Lesen trotz RLS (alle Tabellen haben RLS ohne Policy).
  await admin.query(`ALTER ROLE ${ROLE} WITH LOGIN NOINHERIT BYPASSRLS PASSWORD '${pw}'`);
  await admin.query(`ALTER ROLE ${ROLE} SET default_transaction_read_only = on`);
  await admin.query(`ALTER ROLE ${ROLE} SET statement_timeout = '120s'`);
  await admin.query(`GRANT USAGE ON SCHEMA public TO ${ROLE}`);
  await admin.query(`GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${ROLE}`);
  await admin.query(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO ${ROLE}`);
  // Anmeldegeheimnisse (Sitzungen, Links, Drossel, Codes, Zwei-Faktor) bleiben gesperrt – wie Migration 0004/0005
  const secret = (await admin.query("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public'")).rows.map(r => r.t).filter(t => SECRET_TABLES.has(t));
  if (secret.length) await admin.query(`REVOKE ALL ON TABLE ${secret.map(t => `"${t}"`).join(', ')} FROM ${ROLE}`);
  await admin.query('COMMIT');
} catch (e) { await admin.query('ROLLBACK').catch(() => {}); throw e; }
finally { await admin.end(); }

/* ---------------------------------------------------------------------
   3. Prüfen und speichern
   --------------------------------------------------------------------- */
const url = new URL(adminUrl);
url.username = `${ROLE}.${projectRef}`;
url.password = pw;
const quelleUrl = url.toString();

let lastErr;
for (let i = 0; i < 6; i++) {   // der Pooler kennt eine neue Rolle erst nach wenigen Sekunden
  const c = new pg.Client({ connectionString: quelleUrl, ssl });
  try {
    await c.connect();
    const n = (await c.query('SELECT count(*)::int AS n FROM profiles')).rows[0].n;
    const write = await c.query('UPDATE settings SET key = key WHERE false').then(() => 'erlaubt', e => e.code);
    await c.end();
    // 25006 = schreibgeschützte Transaktion, 42501 = fehlendes Recht – beides heißt: Schreiben abgelehnt
    if (write !== '25006' && write !== '42501') throw new Error(`Schreibschutz greift nicht (Ergebnis: ${write}).`);
    lastErr = null;
    console.log(`Nur-Lese-Zugang „${ROLE}“ geprüft: Lesen ok (${n} Konto/Konten sichtbar), Schreiben abgelehnt.`);
    break;
  } catch (e) {
    lastErr = e; await c.end().catch(() => {});
    if (String(e.message).startsWith('Schreibschutz')) break;
    await new Promise(r => setTimeout(r, 5000));
  }
}
if (lastErr) { console.error('Prüfung fehlgeschlagen:', lastErr.message); process.exit(1); }

const lines = fs.existsSync(QUELLE) ? fs.readFileSync(QUELLE, 'utf8').split(/\r?\n/).filter(l => !/^QUELLE_DATABASE_URL=/.test(l)) : [
  '# Lokale Kopie der Online-Daten – nur von „npm run daten:holen“ gelesen, nie vom lokalen Server.',
  '# Per .gitignore ausgeschlossen, nie committen.',
  '',
];
while (lines.length && lines.at(-1) === '') lines.pop();
lines.push('', '# Nur-Lese-Zugang zur Online-Datenbank (Rolle lokal_kopie, erzeugt mit tools/db/lese-zugang.mjs)', `QUELLE_DATABASE_URL=${quelleUrl}`);

// Blob-Token der Website (zum Herunterladen der Medien) aus der einmaligen Übergabedatei .env.produktion übernehmen
const PROD = path.join(ROOT, '.env.produktion');
const prodToken = fs.existsSync(PROD) ? (/^\s*BLOB_READ_WRITE_TOKEN\s*=\s*(\S+)\s*$/m.exec(fs.readFileSync(PROD, 'utf8')) || [])[1] : '';
if (prodToken && !lines.some(l => /^BLOB_READ_WRITE_TOKEN=\S/.test(l))) {
  lines.push('', '# Dateispeicher der Website (Vercel Blob) – nur zum Herunterladen der Medien in die lokale Kopie', `BLOB_READ_WRITE_TOKEN=${prodToken}`);
}
fs.writeFileSync(QUELLE, lines.join('\n') + '\n', { mode: 0o600 });
if (fs.existsSync(PROD)) { fs.rmSync(PROD); console.log('.env.produktion übernommen und gelöscht.'); }
console.log(`Zugang gespeichert in ${path.relative(process.cwd(), QUELLE) || QUELLE} (QUELLE_DATABASE_URL${prodToken ? ', BLOB_READ_WRITE_TOKEN' : ''}).`);
