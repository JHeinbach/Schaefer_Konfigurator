/* =====================================================================
   Admin-Konten: Einladung, Anmeldung, Zwei-Faktor, Sitzungen
   ---------------------------------------------------------------------
   Konten entstehen nur über eine Einladung (Link, 7 Tage, einmal gültig). Gibt es noch kein Konto, schreibt der Server den ersten
   Einladungslink beim Start ins Protokoll (Konsole). Passwörter: scrypt; Sitzungen und Einladungen nur als Hash gespeichert.
   Inhalt: 1. Hilfen und Drossel  2. Einladung  3. Anmelden, Sitzung  4. Zwei-Faktor  5. Team
   ===================================================================== */
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { q, tx, protokoll } from './db.js';
import { fail, parseCookies } from './http.js';
import { einstellungen as E, geheimnis } from './einstellungen.js';
import { emailOk } from './bereiche.js';
import { newSecret, matchStep, encryptSecret, decryptSecret, otpauthUri, qrSvg } from './totp.js';

/* ---------- 1. Hilfen ---------- */
const scrypt = promisify(crypto.scrypt), sha = s => crypto.createHash('sha256').update(s).digest('hex'), token = () => crypto.randomBytes(32).toString('base64url');
const COOKIE = E.sicher ? '__Secure-admin' : 'admin', TAGE = 7;
async function hashen(pw) { const salz = crypto.randomBytes(16); return `${salz.toString('base64url')}.${(await scrypt(pw, salz, 64, { N: 32768, r: 8, maxmem: 1 << 27 })).toString('base64url')}`; }
// Länge wie gespeichert: aus einem Vorgängersystem übernommene Konten haben 32 statt 64 Byte, sonst dasselbe Verfahren.
// Ohne Konto wird gegen einen Zufallswert gerechnet, damit die Antwortzeit nicht verrät, ob es die E-Mail-Adresse gibt.
async function stimmt(pw, h) { const [s, v] = String(h || `${token()}.${token()}`).split('.'), soll = Buffer.from(v, 'base64url'), ist = await scrypt(String(pw), Buffer.from(s, 'base64url'), Math.max(32, Math.min(64, soll.length)), { N: 32768, r: 8, maxmem: 1 << 27 }); return soll.length === ist.length && crypto.timingSafeEqual(soll, ist); }
/** Höchstens max Versuche je 15 Minuten (in der Datenbank, gilt über Neustarts hinweg) */
export async function drossel(schluessel, max) {
  const r = await q.eine(`INSERT INTO drossel(schluessel, anzahl, bis) VALUES($1, 1, now() + interval '15 minutes') ON CONFLICT (schluessel) DO UPDATE SET anzahl = CASE WHEN drossel.bis < now() THEN 1 ELSE drossel.anzahl + 1 END, bis = CASE WHEN drossel.bis < now() THEN now() + interval '15 minutes' ELSE drossel.bis END RETURNING anzahl`, schluessel);
  if (r.anzahl > max) fail(429, 'Zu viele Versuche.', { code: 'gedrosselt', hinweis: 'Bitte in 15 Minuten erneut versuchen.' });
}

/* ---------- 2. Einladung ---------- */
export async function einladen(b, wer) {
  const email = String(b.email || '').trim().toLowerCase(), name = String(b.name || '').trim().slice(0, 120);
  if (!emailOk(email)) fail(400, 'Bitte eine gültige E-Mail-Adresse angeben.', { code: 'email_ungueltig' });
  const t = token();
  // auch für bestehende Konten: neuer Link setzt Passwort und Zwei-Faktor zurück, sobald er eingelöst wird
  await q.tun(`INSERT INTO konten(email, name, einladung, einladung_bis) VALUES($1, $2, $3, now() + interval '7 days') ON CONFLICT (email) DO UPDATE SET einladung = EXCLUDED.einladung, einladung_bis = EXCLUDED.einladung_bis`, email, name || email, sha(t));
  await protokoll(wer, 'Einladung erstellt', email);
  return { link: `${E.adresse || `http://localhost:${E.port}`}/admin#einladung=${t}` };
}
/** Erstes Konto: Link für die Person, die den Server startet. Die E-Mail-Adresse trägt sie beim Einlösen selbst ein. */
export async function ersterZugang() {
  if (await q.eine('SELECT 1 FROM konten WHERE passwort IS NOT NULL')) return null;
  const t = token(); await q.tun("INSERT INTO werte(name, wert) VALUES('erster_zugang', $1::jsonb) ON CONFLICT (name) DO UPDATE SET wert = EXCLUDED.wert", JSON.stringify(sha(t)));
  return `${E.adresse || `http://localhost:${E.port}`}/admin#einladung=${t}`;
}
const erster = async h => !(await q.eine('SELECT 1 FROM konten WHERE passwort IS NOT NULL')) && (await q.eine("SELECT wert FROM werte WHERE name = 'erster_zugang'"))?.wert === h;
export async function einladungLesen(t) {
  const h = sha(String(t || '')); if (await erster(h)) return { erster: true, email: '', name: '' };
  const k = await q.eine('SELECT email, name FROM konten WHERE einladung = $1 AND einladung_bis > now()', h);
  return k || fail(404, 'Dieser Link ist abgelaufen oder wurde schon benutzt.', { code: 'einladung_ungueltig', hinweis: 'Bitte einen neuen Link anfordern.' });
}
export async function einladungEinloesen(b, res) {
  const pw = String(b.passwort || ''), h = sha(String(b.token || ''));
  if (pw.length < 12 || pw.length > 200) fail(400, 'Das Passwort braucht mindestens 12 Zeichen.', { code: 'passwort_kurz' });
  const passwort = await hashen(pw);
  const k = await tx(async () => {
    if (await erster(h)) {
      const email = String(b.email || '').trim().toLowerCase(); if (!emailOk(email)) fail(400, 'Bitte eine gültige E-Mail-Adresse angeben.', { code: 'email_ungueltig' });
      await q.tun("DELETE FROM werte WHERE name = 'erster_zugang'");
      return q.eine('INSERT INTO konten(email, name, passwort) VALUES($1, $2, $3) ON CONFLICT (email) DO UPDATE SET passwort = EXCLUDED.passwort, name = EXCLUDED.name RETURNING *', email, String(b.name || '').trim().slice(0, 120) || email, passwort);
    }
    const r = await q.eine('UPDATE konten SET passwort = $2, totp = NULL, totp_schritt = 0, einladung = NULL, einladung_bis = NULL WHERE einladung = $1 AND einladung_bis > now() RETURNING *', h, passwort);
    if (r) await q.tun('DELETE FROM sitzungen WHERE konto = $1', r.id);
    return r;
  });
  if (!k) fail(404, 'Dieser Link ist abgelaufen oder wurde schon benutzt.', { code: 'einladung_ungueltig' });
  await protokoll(k.email, 'Konto eingerichtet'); return sitzung(k, res);
}

/* ---------- 3. Anmelden ---------- */
const oeffentlich = k => ({ id: k.id, email: k.email, name: k.name, zweiFaktor: !!k.totp });
const cookie = (wert, sek) => `${COOKIE}=${wert}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${sek}${E.sicher ? '; Secure' : ''}`;
async function sitzung(k, res) {
  const t = token(); await q.tun('DELETE FROM sitzungen WHERE bis < now()');
  await q.tun(`INSERT INTO sitzungen(hash, konto, bis) VALUES($1, $2, now() + interval '${TAGE} days')`, sha(t), k.id); await q.tun('UPDATE konten SET zuletzt = now() WHERE id = $1', k.id);
  res.setHeader('Set-Cookie', cookie(t, TAGE * 86400)); return oeffentlich(k);
}
export async function anmelden(b, ip, res) {
  const email = String(b.email || '').trim().toLowerCase();
  await drossel('anmelden:' + ip, 30); await drossel('anmelden:' + email, 10);
  const k = await q.eine('SELECT * FROM konten WHERE email = $1', email), ok = await stimmt(b.passwort, k?.passwort);   // rechnet auch ohne Konto gleich lang
  if (!k || !k.passwort || !ok) fail(401, 'E-Mail-Adresse oder Passwort stimmt nicht.', { code: 'anmeldung_falsch', hinweis: 'Bitte die Eingaben prüfen.' });
  if (k.totp) {
    if (!b.code) return { zweiterSchritt: true };
    const schritt = matchStep(decryptSecret(geheimnis(), k.totp, k.id) || newSecret(), String(b.code));
    // jeder Code gilt nur einmal
    if (!schritt || !(await q.tun('UPDATE konten SET totp_schritt = $2 WHERE id = $1 AND totp_schritt < $2', k.id, schritt))) fail(401, 'Der Code stimmt nicht oder wurde schon benutzt.', { code: 'code_falsch', hinweis: 'Bitte den aktuellen Code aus der App eingeben.' });
  }
  await q.tun('DELETE FROM drossel WHERE schluessel = $1', 'anmelden:' + email); await protokoll(k.email, 'Angemeldet'); return { konto: await sitzung(k, res) };
}
const ausCookie = req => parseCookies(req)[COOKIE] || '';
export async function wer(req) { const t = ausCookie(req); return t ? q.eine('SELECT k.* FROM sitzungen s JOIN konten k ON k.id = s.konto WHERE s.hash = $1 AND s.bis > now()', sha(t)) : null; }
export async function abmelden(req, res) { const t = ausCookie(req); if (t) await q.tun('DELETE FROM sitzungen WHERE hash = $1', sha(t)); res.setHeader('Set-Cookie', cookie('', 0)); }
export { oeffentlich };

/* ---------- 4. Zwei-Faktor ---------- */
export async function zweiFaktorNeu(k) { const s = newSecret(); await q.tun('UPDATE konten SET totp_neu = $2 WHERE id = $1', k.id, encryptSecret(geheimnis(), s, k.id)); return { geheimnis: s, qr: qrSvg(otpauthUri(s, k.email)) }; }
export async function zweiFaktorBestaetigen(k, code) {
  const s = k.totp_neu && decryptSecret(geheimnis(), k.totp_neu, k.id), schritt = s && matchStep(s, String(code || '')); if (!schritt) fail(400, 'Der Code stimmt nicht.', { code: 'code_falsch', hinweis: 'Bitte den aktuellen Code aus der App eingeben.' });
  await q.tun('UPDATE konten SET totp = totp_neu, totp_neu = NULL, totp_schritt = $2 WHERE id = $1', k.id, schritt); await protokoll(k.email, 'Zwei-Faktor eingeschaltet');
}

/* ---------- 5. Team ---------- */
export const team = async () => (await q.alle('SELECT id, email, name, zuletzt, totp IS NOT NULL AS "zweiFaktor", passwort IS NOT NULL AS aktiv FROM konten ORDER BY name'));
export async function entfernen(id, ich) { if (id === ich.id) fail(400, 'Das eigene Konto lässt sich nicht entfernen.', { code: 'eigenes_konto' }); const k = await q.eine('DELETE FROM konten WHERE id::text = $1 RETURNING email', String(id)); if (!k) fail(404, 'Dieses Konto gibt es nicht.', { code: 'konto_fehlt' }); await protokoll(ich.email, 'Konto entfernt', k.email); }
