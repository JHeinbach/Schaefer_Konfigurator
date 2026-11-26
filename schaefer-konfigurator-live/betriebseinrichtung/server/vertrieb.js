/* =====================================================================
   Konfigurator Betriebseinrichtung – Vertriebsansicht freischalten (Entwicklerpasswort)
   ---------------------------------------------------------------------
   Die Vertriebsansicht (Sonderausführung von Grund auf, KI, Raumplaner) nutzt nur der Vertrieb. Damit Kunden nicht
   umschalten können, fragt die Seite beim Umschalten das Entwicklerpasswort ab (ZUGANG_PASSWORT, auf Wunsch ein eigenes:
   VERTRIEB_PASSWORT). Der Server prüft es und setzt ein eigenes, signiertes Cookie (12 Stunden, HttpOnly, SameSite=Strict).
   Eigener Zweck in der Signatur: Ein Zugangs-Cookie (auch aus einem Einmal-Code für Kunden) gilt hier NICHT.
   Zurück zur Kundenansicht löscht die Freischaltung – das nächste Umschalten fragt wieder.
   Inhalt
     1. Einstellungen und Signatur  2. vertriebAktiv(req)  3. Schnittstellen GET/POST/DELETE /api/vertrieb
   ===================================================================== */
import crypto from 'node:crypto';
import { config } from '../../server/lib/config.js';
import { sendJson, readJson, fail, parseCookies } from '../../server/lib/http.js';
import { clientIp } from '../../server/lib/auth.js';
import { takeAttempt } from '../../server/lib/data/securityService.js';

/* 1. Einstellungen und Signatur */
const STUNDEN = 12;
const NAME = () => (config.secure ? '__Host-skl_vertrieb' : 'skl_vertrieb');
const passwort = () => process.env.VERTRIEB_PASSWORT || config.gate.password || '';
const schluessel = () => config.gate.secret || '';
export const vertriebEingerichtet = () => passwort().length >= 8 && schluessel().length >= 32;
const signatur = (/** @type {string} */ bis) => crypto.createHmac('sha256', schluessel()).update('vertrieb|' + bis).digest('base64url');
const sha = (/** @type {string} */ s) => crypto.createHash('sha256').update(s).digest();

/* 2. Ist der Vertrieb in diesem Browser freigeschaltet? */
/** @param {import('node:http').IncomingMessage} req */
export function vertriebAktiv(req) {
  if (!vertriebEingerichtet()) return false;
  const wert = String(parseCookies(req)[NAME()] || '');
  const [bis, sig] = wert.split('.');
  if (!bis || !sig || !/^\d{10,14}$/.test(bis) || Number(bis) < Date.now()) return false;
  const soll = Buffer.from(signatur(bis)), ist = Buffer.from(sig);
  return soll.length === ist.length && crypto.timingSafeEqual(soll, ist);
}
const cookie = (/** @type {string} */ wert, /** @type {number} */ sekunden) => `${NAME()}=${wert}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${sekunden}${config.secure ? '; Secure' : ''}`;

/* 3. Schnittstellen */
export function registerVertrieb(r) {
  r.get('/api/vertrieb', async (req, res) => sendJson(res, 200, { aktiv: vertriebAktiv(req), eingerichtet: vertriebEingerichtet() }));

  r.post('/api/vertrieb', async (req, res) => {
    if (!vertriebEingerichtet()) fail(503, 'Die Vertriebsansicht ist auf diesem Server nicht eingerichtet.', { hinweis: 'ZUGANG_PASSWORT (oder VERTRIEB_PASSWORT) und ZUGANG_SCHLUESSEL setzen.', code: 'vertrieb_nicht_eingerichtet' });
    // Raten verhindern: 6 Versuche je Adresse, 60 insgesamt je 15 Minuten (atomar in der Datenbank gezählt)
    const bis = await takeAttempt([{ key: 'vertrieb:' + clientIp(req), max: 6 }, { key: 'vertrieb:alle', max: 60 }]);
    if (bis) fail(429, 'Zu viele Versuche.', { hinweis: `Bitte ab ${bis.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })} Uhr erneut versuchen.`, code: 'gedrosselt' });
    const b = await readJson(req, 4096);
    // Vergleich über SHA-256 in konstanter Zeit (verrät weder Inhalt noch Länge)
    if (!crypto.timingSafeEqual(sha(String(b.passwort || '')), sha(passwort()))) fail(401, 'Das Passwort stimmt nicht.', { hinweis: 'Bitte das Entwicklerpasswort eingeben.', code: 'passwort_falsch' });
    const ablauf = String(Date.now() + STUNDEN * 3600_000);
    res.setHeader('Set-Cookie', cookie(`${ablauf}.${signatur(ablauf)}`, STUNDEN * 3600));
    sendJson(res, 200, { aktiv: true });
  });

  r.del('/api/vertrieb', async (req, res) => {
    res.setHeader('Set-Cookie', cookie('', 0));
    sendJson(res, 200, { aktiv: false });
  });
}
