/* Tests – Server mit leerer Datenbank im Speicher. Inhalt: server(), browser(basis), ordner(pfad), hochladen() */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
// Vor dem ersten Import des Servers: keine .env, Datenbank im Speicher, eigener leerer DATEN-Ordner, kein Versand, kein Vercel
Object.assign(process.env, { OHNE_ENV: '1', DATEN_IM_SPEICHER: '1', DATEN: fs.mkdtempSync(path.join(os.tmpdir(), 'konfig-test-')), SMTP_HOST: '', ADRESSE: '', ZUGANG_PASSWORT: '', DATABASE_URL: '', BLOB_READ_WRITE_TOKEN: '', VERCEL: '', GEHEIMNIS: '' });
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
const sha = b => crypto.createHash('sha256').update(b).digest('hex'), TEIL = 4 * 1024 * 1024;
/** Wie der Admin-Dialog: Prüfsummen, nur Fehlendes übertragen (Großes in Teilen), Liste prüfen */
export async function hochladen(b, dateien, ergaenzen = true) {
  const liste = [...dateien].map(([pfad, x]) => ({ pfad, sha: sha(x), endung: path.extname(pfad), x })), { fehlen } = (await b.post('/api/admin/dateien/fehlen', { dateien: liste.map(({ sha: s, endung }) => ({ sha: s, endung })) })).j;
  const ok = r => { if (r.status !== 200) throw new Error(r.j?.fehler || String(r.status)); };
  for (const f of liste.filter(f => fehlen.includes(f.sha))) {
    const ziel = `/api/admin/dateien/${f.sha}?endung=${f.endung}`; if (f.x.length <= TEIL) { ok(await b.put(ziel, f.x)); continue; }
    const n = Math.ceil(f.x.length / TEIL); for (let i = 0; i < n; i++) ok(await b.put(`${ziel}&teil=${i}`, f.x.subarray(i * TEIL, (i + 1) * TEIL))); ok(await b.post(`/api/admin/dateien/${f.sha}/zusammensetzen`, { endung: f.endung, teile: n }));
  }
  const paket = { dateien: liste.map(({ pfad, sha: s }) => ({ pfad, sha: s })), ergaenzen };
  return { paket, uebertragen: fehlen.length, pruefung: (await b.post('/api/admin/pakete/pruefen', paket)).j, uebernehmen: o => b.post('/api/admin/pakete/uebernehmen', { ...paket, ...o }) };
}
