/* =====================================================================
   SCHÄFER Konfigurator Live – Test-Hilfen
   ---------------------------------------------------------------------
   Inhalt
     1. Testumgebung: Datenbank im Arbeitsspeicher, eigener Upload-Ordner, Zugangsschutz an
     2. startServer(): App auf zufälligem Port starten
     3. client(): kleiner HTTP-Client mit Cookie-Speicher (wie ein Browser)
     4. E-Mails aus dem Postausgang lesen (Code: codeIn); registrieren samt Bestätigungscode (registerStaff, registerCustomer)

   Testdaten (Passwörter, E-Mails) werden hier erzeugt und gelten nur im Test.
   ===================================================================== */
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/* 1. Testumgebung – muss VOR dem Laden der App gesetzt sein */
export const TEST_GATE_PASSWORD = 'test-' + crypto.randomBytes(9).toString('base64url');
export const TEST_ADMIN = 'admin@test.schaefer.example';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skl-test-'));
Object.assign(process.env, {
  // Tests laufen nie gegen eine echte Datenbank – auch nicht, wenn .env.local eine Adresse enthält
  DATABASE_URL: '', POSTGRES_URL: '', BLOB_READ_WRITE_TOKEN: '',
  NODE_ENV: 'test', VORFILTER_AUS: '1', PGLITE_DIR: 'memory', DATA_DIR: tmp, ZUGANG_AKTIV: '1', ZUGANG_PASSWORT: TEST_GATE_PASSWORD,
  ZUGANG_SCHLUESSEL: crypto.randomBytes(40).toString('base64'), ERSTER_ADMIN_EMAIL: TEST_ADMIN, KUNDEN_REGISTRIERUNG: '1',
  TOTP_SCHLUESSEL: crypto.randomBytes(40).toString('base64'), ZWEI_FAKTOR_PFLICHT: '',
});

/* 2. Server */
export async function startServer() {
  const { handleApi } = await import('../server/app.js');
  const server = http.createServer((req, res) => handleApi(req, res));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, close: async () => { server.close(); const { closeDb } = await import('../server/lib/db.js'); await closeDb(); fs.rmSync(tmp, { recursive: true, force: true }); } };
}

/* 3. Client mit Cookies */
export function client(base) {
  const jar = new Map();
  const call = async (method, p, body, { headers = {}, raw = false } = {}) => {
    const h = { 'X-SKP': '1', ...headers };
    if (jar.size) h.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    let payload;
    if (body !== undefined) { if (Buffer.isBuffer(body)) payload = body; else { payload = JSON.stringify(body); h['Content-Type'] = 'application/json'; } }
    const r = await fetch(base + p, { method, headers: h, body: payload });
    for (const c of r.headers.getSetCookie ? r.headers.getSetCookie() : []) { const [kv] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1); if (v) jar.set(k, v); else jar.delete(k); }
    if (raw) return r;
    const text = await r.text();
    let j = null; try { j = JSON.parse(text); } catch { /* keine JSON-Antwort */ }
    return { status: r.status, j, text };
  };
  return { jar, get: (p, o) => call('GET', p, undefined, o), post: (p, b, o) => call('POST', p, b ?? {}, o), put: (p, b, o) => call('PUT', p, b ?? {}, o), del: (p, o) => call('DELETE', p, undefined, o) };
}
export async function unlocked(base) { const c = client(base); const r = await c.post('/api/zugang', { passwort: TEST_GATE_PASSWORD }); if (r.status !== 200) throw new Error('Zugang fehlgeschlagen: ' + r.text); return c; }
export const strongPw = () => 'Test-' + crypto.randomBytes(12).toString('base64url');

/* 4. E-Mails: Ohne SMTP landen sie im Postausgang (server/lib/mail.js) – der Testserver läuft im selben Prozess */
/** Letzte E-Mail an eine Adresse, optional nur einer Art (z. B. 'registrierung-kunde') */
export async function lastMail(to, art) {
  const { outbox } = await import('../server/lib/mail.js');
  return outbox.filter(m => m.to === to && (!art || m.art === art)).at(-1) || null;
}
/** Wert eines Link-Parameters (bestaetigen, link) aus dem Text einer E-Mail – nur noch für früher versendete Links */
export const tokenIn = (mail, param) => { const m = mail && new RegExp(`[?&]${param}=([A-Za-z0-9_-]{32})`).exec(mail.text); return m ? m[1] : null; };
/** 6-stelliger Code aus dem Text einer E-Mail (steht eingerückt in einer eigenen Zeile) */
export const codeIn = mail => { const m = mail && /^ {4}(\d{6})$/m.exec(mail.text); return m ? m[1] : null; };
/** Registrieren und mit dem Code aus der E-Mail bestätigen; liefert die Antwort der Bestätigung (bzw. der Registrierung bei Fehler) */
async function registerAndConfirm(c, url, body, art, bereich) {
  const r = await c.post(url, { ...body, passwortWiederholung: body.passwortWiederholung ?? body.passwort });
  if (r.status !== 200) return r;
  const email = String(body.email).toLowerCase();
  const code = codeIn(await lastMail(email, art));
  if (!code) return { status: 0, j: { fehler: 'Keine Bestätigungs-E-Mail' }, text: '' };
  return c.post('/api/auth/code', { bereich, email, code });
}
/** Mitarbeiterkonto beantragen und mit dem Code aus der E-Mail bestätigen @param {{ name: string, email: string, passwort: string, telefon?: string }} body */
export const registerStaff = (c, body) => registerAndConfirm(c, '/api/auth/mitarbeiter/registrieren', body, 'registrierung-mitarbeiter', 'mitarbeiter');
/** Kundenkonto anlegen und mit dem Code aus der E-Mail bestätigen (danach angemeldet) */
export const registerCustomer = (c, body) => registerAndConfirm(c, '/api/auth/kunde/registrieren', body, 'registrierung-kunde', 'kunde');
