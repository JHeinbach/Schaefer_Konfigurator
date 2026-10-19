/* =====================================================================
   SCHÄFER Konfigurator Live – Test-Hilfen
   ---------------------------------------------------------------------
   Inhalt
     1. Testumgebung: Datenbank im Arbeitsspeicher, eigener Upload-Ordner, Zugangsschutz an
     2. startServer(): App auf zufälligem Port starten
     3. client(): kleiner HTTP-Client mit Cookie-Speicher (wie ein Browser)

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
  NODE_ENV: 'test', PGLITE_DIR: 'memory', DATA_DIR: tmp, ZUGANG_AKTIV: '1', ZUGANG_PASSWORT: TEST_GATE_PASSWORD,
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
