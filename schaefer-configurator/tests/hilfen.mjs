/* Tests – Server mit leerer Datenbank im Speicher. Inhalt: server(), browser(basis), ordner(pfad), hochladen() */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
Object.assign(process.env, { OHNE_ENV: '1', DATEN_IM_SPEICHER: '1', DATEN: fs.mkdtempSync(path.join(os.tmpdir(), 'konfig-test-')), SMTP_HOST: '', ADRESSE: '', ZUGANG_PASSWORT: '', DATABASE_URL: '' });
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DATEN = process.env.DATEN;
export async function server() { const { starten } = await import('../server/start.js'), s = await starten({ port: 0 }); return { ...s, basis: `http://localhost:${s.port}`, async ende() { await s.ende(); fs.rmSync(DATEN, { recursive: true, force: true }); } }; }
/** Kleiner Browser: merkt sich Cookies */
export function browser(basis) {
  let cookie = '';
  const ruf = async (methode, pfad, daten, kopf = {}) => {
    const roh = Buffer.isBuffer(daten), r = await fetch(basis + pfad, { method: methode, redirect: 'manual', headers: { ...(cookie ? { cookie } : {}), ...(methode !== 'GET' ? { 'X-SKP': '1' } : {}), ...(daten && !roh ? { 'Content-Type': 'application/json' } : {}), ...kopf }, body: roh ? daten : daten ? JSON.stringify(daten) : undefined });
    const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0];
    const buf = Buffer.from(await r.arrayBuffer()); let j = null; try { j = JSON.parse(buf.toString('utf8')); } catch { /* kein JSON */ }
    return { status: r.status, j, buf, kopf: r.headers };
  };
  return { get: (p, k) => ruf('GET', p, undefined, k), post: (p, d, k) => ruf('POST', p, d || {}, k), put: (p, d, k) => ruf('PUT', p, d, k), del: p => ruf('DELETE', p) };
}
export function ordner(o, rel = '') { const m = new Map(); for (const e of fs.readdirSync(path.join(o, rel), { withFileTypes: true })) { const p = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) for (const [k, v] of ordner(o, p)) m.set(k, v); else m.set(p, fs.readFileSync(path.join(o, p))); } return m; }
/** Wie der Admin-Dialog: Dateien einzeln übertragen, prüfen */
export async function hochladen(b, dateien, ergaenzen = true) { const { eingang } = (await b.post('/api/admin/pakete')).j; for (const [p, x] of dateien) { const r = await b.put(`/api/admin/pakete/${eingang}/datei?pfad=${encodeURIComponent(p)}`, x); if (r.status !== 200) throw new Error(`${p}: ${r.j?.fehler}`); } return { eingang, pruefung: (await b.post(`/api/admin/pakete/${eingang}/pruefen`, { ergaenzen })).j }; }
