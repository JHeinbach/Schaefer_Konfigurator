/* =====================================================================
   Vorschauschutz: ein gemeinsames Entwicklerpasswort für die ganze Seite
   ---------------------------------------------------------------------
   ZUGANG_PASSWORT schaltet den Schutz ein (leer = öffentlich) und ist das Startpasswort. Ändern im Admin-Bereich: Das neue Passwort liegt
   nur als Prüfwert in der Datenbank und geht dem aus der Umgebung vor. Wer es kennt, bekommt ein signiertes Cookie (ZUGANG_TAGE,
   Standard 3). Die Signatur hängt am Passwort: Wird es geändert, sind alle Zugänge beendet. Admins brauchen zusätzlich ihr Konto.
   Inhalt: zugangOffen(req) · zugangPruefen(passwort, ip, res) · zugangAendern(passwort, wer, res)
   ===================================================================== */
import crypto from 'node:crypto';
import { einstellungen as E, geheimnis } from './einstellungen.js';
import { q, protokoll } from './db.js';
import { fail, parseCookies } from './http.js';
import { merken, leeren } from './kurzspeicher.js';
import { drossel } from './konten.js';

const COOKIE = E.sicher ? '__Host-zugang' : 'zugang';
const gleich = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());
const hmac = t => crypto.createHmac('sha256', geheimnis()).update(t).digest('base64url');
export const pruefwert = passwort => hmac('zugang-passwort|' + passwort);
const aktuell = () => merken('zugang', async () => (await q.eine("SELECT wert FROM werte WHERE name = 'zugang'"))?.wert || pruefwert(E.zugang));
const signatur = async bis => hmac(`zugang|${bis}|${await aktuell()}`);
async function oeffnen(res) { const bis = Date.now() + E.zugangTage * 86400e3; res.setHeader('Set-Cookie', `${COOKIE}=${bis}.${await signatur(bis)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${E.zugangTage * 86400}${E.sicher ? '; Secure' : ''}`); }
export async function zugangOffen(req) {
  if (!E.zugang) return true;
  const [bis, s] = String(parseCookies(req)[COOKIE] || '').split('.');
  return Number(bis) > Date.now() && gleich(s, await signatur(bis));
}
export async function zugangPruefen(passwort, ip, res) {
  await drossel('zugang:' + ip, 20);
  if (!E.zugang || !gleich(pruefwert(passwort), await aktuell())) fail(401, 'Das Passwort stimmt nicht.', { code: 'zugang_falsch', hinweis: 'Bitte noch einmal versuchen.' });
  await oeffnen(res);
}
export async function zugangAendern(passwort, wer, res) {
  const p = String(passwort || ''); if (!E.zugang) fail(409, 'Die Seite ist öffentlich, es gibt kein Entwicklerpasswort.', { code: 'zugang_aus' });
  if (p.length < 8 || p.length > 200) fail(400, 'Das Entwicklerpasswort braucht mindestens 8 Zeichen.', { code: 'zugang_kurz' });
  await q.tun("INSERT INTO werte(name, wert) VALUES('zugang', $1::jsonb) ON CONFLICT (name) DO UPDATE SET wert = EXCLUDED.wert", JSON.stringify(pruefwert(p)));
  leeren(); await protokoll(wer, 'Entwicklerpasswort geändert'); await oeffnen(res);   // der eigene Zugang bleibt offen
}
