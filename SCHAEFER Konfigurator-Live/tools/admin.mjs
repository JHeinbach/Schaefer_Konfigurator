/* =====================================================================
   SCHÄFER Konfigurator Live – Verwaltungskonto anlegen oder Passwort zurücksetzen
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf:  npm run admin -- --email name@firma.de --name "Vor Nachname" [--datei pfad]
                 (gegen die Cloud-Datenbank: DATABASE_URL=… npm run admin -- …)
     2. Ablauf: Konto wird angelegt bzw. auf Verwaltung + aktiv gesetzt; ein zufälliges
        Startpasswort wird erzeugt und NUR lokal ausgegeben (Terminal oder Datei mit
        Rechten 600). Danach bitte im Mitarbeiterbereich sofort ändern.
     3. Alle Sitzungen des Kontos werden beendet (Schutz bei Verdacht auf Missbrauch).

   Das Passwort wird nie in die Datenbank im Klartext oder ins Protokoll geschrieben.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { openDb, closeDb, q, audit } from '../server/lib/db.js';
import { hashPassword, normEmail, validEmail, endSessionsOf } from '../server/lib/auth.js';

/* 1. Argumente */
const args = Object.fromEntries(process.argv.slice(2).join(' ').split(/\s*--/).filter(Boolean).map(a => { const i = a.indexOf(' '); return i < 0 ? [a, true] : [a.slice(0, i), a.slice(i + 1).trim().replace(/^"|"$/g, '')]; }));
const email = normEmail(args.email);
if (!validEmail(email)) { console.error('Bitte eine gültige E-Mail angeben: npm run admin -- --email name@firma.de --name "Vor Nachname"'); process.exit(1); }

/* 2. Anlegen bzw. zurücksetzen */
await openDb();
const pw = crypto.randomBytes(15).toString('base64url');
const hash = await hashPassword(pw);
const ex = await q.one('SELECT id FROM staff WHERE email = $1', email);
let id;
if (ex) { await q.run("UPDATE staff SET role = 'admin', status = 'aktiv', pw = $1, pw_changed_at = now() WHERE id = $2", hash, ex.id); id = ex.id; }
else id = (await q.one("INSERT INTO staff(email, name, role, status, pw, approved_at) VALUES($1, $2, 'admin', 'aktiv', $3, now()) RETURNING id", email, String(args.name || email.split('@')[0]).slice(0, 120), hash)).id;
await endSessionsOf('staff', id);
await audit('kommandozeile', ex ? 'admin-zurueckgesetzt' : 'admin-angelegt', email);
await closeDb();

if (args.datei && args.datei !== true) {
  const file = path.resolve(String(args.datei));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `E-Mail: ${email}\nStartpasswort: ${pw}\n`, { mode: 0o600 });
  console.log(`Verwaltungskonto ${ex ? 'zurückgesetzt' : 'angelegt'}: ${email}. Startpasswort in ${file} (nur für Sie lesbar). Bitte nach der Anmeldung ändern und die Datei löschen.`);
} else {
  console.log(`Verwaltungskonto ${ex ? 'zurückgesetzt' : 'angelegt'}: ${email}\nStartpasswort (nur jetzt sichtbar): ${pw}\nBitte nach der Anmeldung unter „Passwort“ ändern.`);
}
