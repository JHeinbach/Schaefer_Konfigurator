/* Tests – Server mit leerer Datenbank im Speicher. Inhalt: server(), browser(basis), totp(), adminAnlegen(), ordner(pfad), hochladen() */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
// Vor dem ersten Import des Servers: keine .env, Datenbank im Speicher, eigener leerer DATEN-Ordner, kein Versand, kein Vercel
Object.assign(process.env, { OHNE_ENV: '1', DATEN_IM_SPEICHER: '1', DATEN: fs.mkdtempSync(path.join(os.tmpdir(), 'konfig-test-')), SMTP_HOST: '', ADRESSE: '', ZUGANG_PASSWORT: '', DATABASE_URL: '', BLOB_READ_WRITE_TOKEN: '', VERCEL: '', GEHEIMNIS: '' });
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DATEN = process.env.DATEN;
// Mitgeliefert ist in den Tests nur der Kleiderspind aus beispiele/ (schnell und mit GLB-Teilen); die IT-Produkte prüft tests/it-produkte.test.mjs
process.env.PRODUKTE_ORDNER = path.join(DATEN, 'mitgeliefert'); fs.cpSync(path.join(ROOT, 'beispiele', 'kl26'), path.join(process.env.PRODUKTE_ORDNER, 'kl26'), { recursive: true });
// Server auf freiem Port (0) starten; ende() schließt ihn und löscht den DATEN-Ordner
export async function server() { const { starten } = await import('../server/start.js'), s = await starten({ port: 0 }); return { ...s, basis: `http://localhost:${s.port}`, async ende() { await s.ende(); fs.rmSync(DATEN, { recursive: true, force: true }); } }; }
/** Kleiner Browser: merkt sich Cookies und – wie der Admin-Tab – den Admin-Schlüssel aus der Anmeldung (Kopfzeile X-Admin) */
export function browser(basis) {
  const cookies = new Map(); let schluessel = '';
  const ruf = async (methode, pfad, daten, kopf = {}) => {
    const roh = Buffer.isBuffer(daten), r = await fetch(basis + pfad, { method: methode, redirect: 'manual', headers: { ...(cookies.size ? { cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') } : {}), ...(schluessel ? { 'X-Admin': schluessel } : {}), ...(methode !== 'GET' ? { 'X-SKP': '1' } : {}), ...(daten && !roh ? { 'Content-Type': 'application/json' } : {}), ...kopf }, body: roh ? daten : daten ? JSON.stringify(daten) : undefined });
    // Alle Cookies merken (Sitzung und gemerktes Gerät); leerer Wert oder Max-Age=0 löscht
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'), i = kv.indexOf('='), name = kv.slice(0, i), wert = kv.slice(i + 1); if (!wert || /Max-Age=0\b/i.test(c)) cookies.delete(name); else cookies.set(name, wert); }
    const buf = Buffer.from(await r.arrayBuffer()); let j = null; try { j = JSON.parse(buf.toString('utf8')); } catch { /* kein JSON */ }
    if (j?.schluessel) schluessel = j.schluessel;
    return { status: r.status, j, buf, kopf: r.headers };
  };
  return { get: (p, k) => ruf('GET', p, undefined, k), post: (p, d, k) => ruf('POST', p, d || {}, k), put: (p, d, k) => ruf('PUT', p, d, k), del: p => ruf('DELETE', p),
    /** Admin-Schlüssel vergessen (wie ein neuer Tab) */ ohneSchluessel() { schluessel = ''; } };
}
// Aktueller Zwei-Faktor-Code zum Geheimnis; versatz in Zeitschritten (30 s)
/** App-Code nach RFC 6238 (unabhängig vom Server nachgerechnet); versatz in 30-Sekunden-Schritten */
export function totp(geheimnis, versatz = 0) {
  let bits = '', zahl = Math.floor(Date.now() / 30000) + versatz;
  for (const z of geheimnis) bits += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(z).toString(2).padStart(5, '0');
  const schluessel = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2))), msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(zahl));
  const h = crypto.createHmac('sha1', schluessel).update(msg).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
/** Erstes Konto über den Einladungslink einrichten und Zwei-Faktor einschalten (Pflicht); liefert das App-Geheimnis */
export async function adminAnlegen(b, token, daten = {}, kopf = {}) {
  const r = await b.post('/api/admin/einladung', { token, name: 'Test', email: 'admin@example.org', passwort: 'nur-fuer-tests-123', ...daten }, kopf);
  if (r.status !== 200) throw new Error(r.j?.fehler || String(r.status));
  const { geheimnis } = (await b.post('/api/admin/zweifaktor', {}, kopf)).j;
  const z = await b.put('/api/admin/zweifaktor', { code: totp(geheimnis) }, kopf); if (z.status !== 200) throw new Error(z.j?.fehler || String(z.status));
  return geheimnis;
}
// Ordner als Map Pfad → Buffer (wie das Hochladen im Browser)
export function ordner(o, rel = '') { const m = new Map(); for (const e of fs.readdirSync(path.join(o, rel), { withFileTypes: true })) { const p = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) for (const [k, v] of ordner(o, p)) m.set(k, v); else m.set(p, fs.readFileSync(path.join(o, p))); } return m; }
// Prüfsumme und Teilgröße wie im Admin-Bereich (TEIL = 4 MB)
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
