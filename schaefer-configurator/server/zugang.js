/* =====================================================================
   Vorschauschutz: ein gemeinsames Entwicklerpasswort für die ganze Seite (ZUGANG_PASSWORT; leer = öffentlich)
   ---------------------------------------------------------------------
   Wer es kennt, bekommt ein signiertes Cookie (ZUGANG_TAGE, Standard 3). Die Signatur hängt am Passwort: Wird es geändert, sind alle
   Zugänge beendet. Unabhängig davon brauchen Admins weiter ihr eigenes Konto.
   Inhalt: zugangOffen(req) · zugangPruefen(passwort, ip, res)
   ===================================================================== */
import crypto from 'node:crypto';
import { einstellungen as E, geheimnis } from './einstellungen.js';
import { fail, parseCookies } from './http.js';
import { drossel } from './konten.js';

const COOKIE = E.sicher ? '__Host-zugang' : 'zugang';
const gleich = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());
const signatur = bis => crypto.createHmac('sha256', geheimnis()).update(`zugang|${bis}|${E.zugang}`).digest('base64url');
export function zugangOffen(req) {
  if (!E.zugang) return true;
  const [bis, s] = String(parseCookies(req)[COOKIE] || '').split('.');
  return Number(bis) > Date.now() && gleich(s, signatur(bis));
}
export async function zugangPruefen(passwort, ip, res) {
  await drossel('zugang:' + ip, 20);
  if (!E.zugang || !gleich(passwort, E.zugang)) fail(401, 'Das Passwort stimmt nicht.', { code: 'zugang_falsch', hinweis: 'Bitte noch einmal versuchen.' });
  const bis = Date.now() + E.zugangTage * 86400e3;
  res.setHeader('Set-Cookie', `${COOKIE}=${bis}.${signatur(bis)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${E.zugangTage * 86400}${E.sicher ? '; Secure' : ''}`);
}
