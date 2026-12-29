/* =====================================================================
   Admin-Konten: Einladung, Anmeldung, Zwei-Faktor, Sitzungen
   ---------------------------------------------------------------------
   Konten entstehen nur über eine Einladung (Link, 7 Tage, einmal gültig). Gibt es noch kein Konto, schreibt der Server den ersten
   Einladungslink beim Start ins Protokoll (Konsole). Passwörter: scrypt; Sitzungen und Einladungen nur als Hash gespeichert.
   Jedes Konto hat eine Rolle (ROLLEN): was sie darf, prüft api.js bei jedem Aufruf. Nur „Alles“ verwaltet Team und Einstellungen.
   Inhalt: 1. Hilfen, Drossel, Rollen  2. Einladung  3. Anmelden, Sitzung  4. Zwei-Faktor  5. Team
   ===================================================================== */
// Aufgerufen von: server/api.js (alle Konto-Schnittstellen, drossel), server/start.js (ersterZugang, entwurfErlaubt), zugang.js, anfragen.js, mail.js (drossel/zaehlen).
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { q, tx, protokoll } from './db.js';
import { fail, parseCookies } from './http.js';
import { einstellungen as E, geheimnis } from './einstellungen.js';
import { emailOk } from './bereiche.js';
import { newSecret, matchStep, encryptSecret, decryptSecret, otpauthUri, qrSvg } from './totp.js';

/* ---------- 1. Hilfen ---------- */
// token(): 32 Zufallsbytes als base64url (43 Zeichen) für Sitzungen und Einladungen. sha(): SHA-256 als Hex, so landen Tokens in der Datenbank.
const scrypt = promisify(crypto.scrypt), sha = s => crypto.createHash('sha256').update(s).digest('hex'), token = () => crypto.randomBytes(32).toString('base64url');
// __Host-: nur diese Adresse (kein Domain=, Path=/, Secure) – das Cookie gilt nie für andere Adressen unter derselben Hauptdomain
/* Sitzungszeiten:
   TAGE 7: längste Dauer einer Anmeldung in Tagen, auch bei ständiger Aktivität; danach neu anmelden. Gilt auch als Cookie-Max-Age.
           Kürzer = sicherer, aber häufiger anmelden. Sinnvoll 1–30. (Die Einladung gilt fest 7 Tage, siehe einladen().)
   LEERLAUF_STUNDEN 12: so lange ohne Aufruf bleibt eine Sitzung gültig. Sinnvoll 1–24. Beides nicht über .env einstellbar. */
const COOKIE = E.sicher ? '__Host-admin' : 'admin', TAGE = 7, LEERLAUF_STUNDEN = 12;
/* Gemerktes Gerät: Nach einer Anmeldung mit Code merkt sich der Browser GERAET_TAGE Tage lang, dass er bestätigt ist. Solange fragt die
   Anmeldung nur E-Mail und Passwort; danach und auf jedem neuen Gerät wieder den Code. Das Passwort bleibt immer Pflicht.
   Cookie nur als Hash in der Tabelle geraete, je Konto; ein neuer Einladungslink oder das Löschen des Kontos macht alle gemerkten Geräte ungültig.
   GERAET_TAGE 7: länger = seltener ein Code, aber wer das Passwort kennt, kommt auf einem bestätigten Gerät länger hinein. Sinnvoll 1–30. */
const GERAET = E.sicher ? '__Host-geraet' : 'geraet', GERAET_TAGE = 7;
/* scrypt-Parameter: N 32768 (2^15, Rechenaufwand), r 8 (Blockgröße), 64 Byte Ergebnis, 16 Byte Salz, maxmem 128 MB.
   Höheres N macht Durchprobieren teurer, verlangsamt aber jede Anmeldung und braucht mehr Speicher (128·N·r Byte).
   Ändern: alte Hashes passen dann nicht mehr (stimmt() rechnet mit denselben Werten) – nur mit Übergangsregel. */
async function hashen(pw) { const salz = crypto.randomBytes(16); return `${salz.toString('base64url')}.${(await scrypt(pw, salz, 64, { N: 32768, r: 8, maxmem: 1 << 27 })).toString('base64url')}`; }
// Länge wie gespeichert: aus einem Vorgängersystem übernommene Konten haben 32 statt 64 Byte, sonst dasselbe Verfahren.
// Ohne Konto wird gegen einen Zufallswert gerechnet, damit die Antwortzeit nicht verrät, ob es die E-Mail-Adresse gibt.
// true, wenn pw zum gespeicherten Hash „salz.wert“ passt. Vergleich in konstanter Zeit.
async function stimmt(pw, h) { const [s, v] = String(h || `${token()}.${token()}`).split('.'), soll = Buffer.from(v, 'base64url'), ist = await scrypt(String(pw), Buffer.from(s, 'base64url'), Math.max(32, Math.min(64, soll.length)), { N: 32768, r: 8, maxmem: 1 << 27 }); return soll.length === ist.length && crypto.timingSafeEqual(soll, ist); }
/* Drosseln (je Schlüssel, Anzahl erlaubter Versuche, Zeitfenster; überschritten → 429). Alle Stellen im Überblick:
     anmelden:<ip> 30 / 15 min · anmelden:<email> 10 / 15 min · code:<konto> 5 / 15 min · code-tag:<konto> 30 / 24 h
     code-neu:<konto> 10 / 15 min (alles hier) · zugang:<ip> 20 / 15 min (zugang.js)
     nummer, nummercode, korb-…, anfrage…, einladung, mail: server/api.js · Tagesgrenzen der Anfragen und Mails: einstellungen.js
   Das Fenster ist fest: es beginnt mit dem ersten Versuch und endet nach „minuten“, dann zählt es neu.
   Kleinere max = strenger, aber echte Nutzer hinter einer gemeinsamen IP (Firma, Mobilfunk) stoßen eher an die Grenze. */
/** Höchstens max Versuche je Zeitfenster (Standard 15 Minuten; in der Datenbank, gilt über Neustarts und Instanzen hinweg).
    Abgelaufene Einträge räumt gelegentlich ein Aufruf weg, damit die Tabelle bei vielen Absendern nicht wächst. */
export async function drossel(schluessel, max, minuten = 15) {
  // Hinweis über 60 Minuten: „morgen“, weil dann die Tagesgrenzen gemeint sind
  if (!(await zaehlen(schluessel, max, minuten))) fail(429, 'Zu viele Versuche.', { code: 'gedrosselt', hinweis: minuten > 60 ? 'Bitte morgen erneut versuchen.' : `Bitte in ${minuten} Minuten erneut versuchen.` });
}
/** Sperre prüfen, ohne zu zählen (z. B. nach zu vielen Fehlversuchen: dann auch richtige Versuche erst später) */
export async function gesperrt(schluessel, max) {
  const r = await q.eine('SELECT anzahl FROM drossel WHERE schluessel = $1 AND bis > now()', String(schluessel).slice(0, 300));
  // Der Hinweis nennt fest 15 Minuten; gesperrt() wird nur mit Schlüsseln aus 15-Minuten-Fenstern benutzt (korb-fehl in api.js)
  if (r && r.anzahl >= max) fail(429, 'Zu viele Versuche.', { code: 'gedrosselt', hinweis: 'Bitte in 15 Minuten erneut versuchen.' });
}
/** Wie drossel(), wirft aber nicht: true, solange die Grenze nicht überschritten ist */
export async function zaehlen(schluessel, max, minuten = 15) {
  // Bei etwa 1 % der Aufrufe abgelaufene Zeilen löschen. Höher = kleinere Tabelle, mehr Schreiblast.
  if (Math.random() < 0.01) await q.tun('DELETE FROM drossel WHERE bis < now()');
  // Ein Befehl zählt und setzt das Fenster zurück, wenn es abgelaufen ist; so gibt es keinen Wettlauf zwischen Instanzen. Schlüssel auf 300 Zeichen gekürzt.
  const r = await q.eine(`INSERT INTO drossel(schluessel, anzahl, bis) VALUES($1, 1, now() + make_interval(mins => $2)) ON CONFLICT (schluessel) DO UPDATE SET anzahl = CASE WHEN drossel.bis < now() THEN 1 ELSE drossel.anzahl + 1 END, bis = CASE WHEN drossel.bis < now() THEN now() + make_interval(mins => $2) ELSE drossel.bis END RETURNING anzahl`, String(schluessel).slice(0, 300), minuten);
  return r.anzahl <= max;
}
/** Rolle → Rechte. produkte: hochladen, bearbeiten, veröffentlichen · anfragen: ansehen, bearbeiten · team: Konten, Geschäftsbereiche, E-Mail ·
    planung: IT-Planer mit Team-Projekten und Preisen (planer/server/). Die Rolle „planung“ darf im Admin-Bereich nur das eigene Konto sehen. */
export const ROLLEN = { admin: ['produkte', 'anfragen', 'team', 'planung'], produkte: ['produkte', 'anfragen', 'planung'], anfragen: ['anfragen', 'planung'], planung: ['planung'] };
export const darf = (k, recht) => !!k && (ROLLEN[k.rolle] || []).includes(recht);

/* ---------- 2. Einladung ---------- */
/** Einladung für eine E-Mail-Adresse (neues oder bestehendes Konto). Link gilt 7 Tage und einmal.
    @returns {Promise<{link: string}>} Link auf /admin#einladung=… (im Fragment, damit er nicht in Server-Logs landet).
    Nebenwirkung: Datenbank, Protokoll. Verschickt keine Mail; der Admin gibt den Link selbst weiter. */
export async function einladen(b, wer) {
  const email = String(b.email || '').trim().toLowerCase(), name = String(b.name || '').trim().slice(0, 120), rolle = Object.hasOwn(ROLLEN, b.rolle) ? b.rolle : 'anfragen';
  if (!emailOk(email)) fail(400, 'Bitte eine gültige E-Mail-Adresse angeben.', { code: 'email_ungueltig' });
  const t = token();
  // auch für bestehende Konten: neuer Link setzt Passwort und Zwei-Faktor zurück, sobald er eingelöst wird; die Rolle bleibt dann, wie sie ist
  await q.tun(`INSERT INTO konten(email, name, einladung, einladung_bis, rolle) VALUES($1, $2, $3, now() + interval '7 days', $4) ON CONFLICT (email) DO UPDATE SET einladung = EXCLUDED.einladung, einladung_bis = EXCLUDED.einladung_bis`, email, name || email, sha(t), rolle);
  await protokoll(wer, 'Einladung erstellt', email);
  return { link: `${E.adresse || `http://localhost:${E.port}`}/admin#einladung=${t}` };
}
/** Erstes Konto: Link für die Person, die den Server startet. Die E-Mail-Adresse trägt sie beim Einlösen selbst ein. */
export async function ersterZugang() {
  if (await q.eine('SELECT 1 FROM konten WHERE passwort IS NOT NULL')) return null;
  const t = token(); await q.tun("INSERT INTO werte(name, wert) VALUES('erster_zugang', $1::jsonb) ON CONFLICT (name) DO UPDATE SET wert = EXCLUDED.wert", JSON.stringify(sha(t)));
  return `${E.adresse || `http://localhost:${E.port}`}/admin#einladung=${t}`;
}
// true, wenn noch kein Konto ein Passwort hat und h der Hash des Links aus ersterZugang() ist
const erster = async h => !(await q.eine('SELECT 1 FROM konten WHERE passwort IS NOT NULL')) && (await q.eine("SELECT wert FROM werte WHERE name = 'erster_zugang'"))?.wert === h;
/** Daten zum Einladungslink für das Formular (E-Mail und Name), beim ersten Konto { erster: true }; sonst 404 */
export async function einladungLesen(t) {
  const h = sha(String(t || '')); if (await erster(h)) return { erster: true, email: '', name: '' };
  const k = await q.eine('SELECT email, name FROM konten WHERE einladung = $1 AND einladung_bis > now()', h);
  return k || fail(404, 'Dieser Link ist abgelaufen oder wurde schon benutzt.', { code: 'einladung_ungueltig', hinweis: 'Bitte einen neuen Link anfordern.' });
}
/** Löst die Einladung ein: Passwort (12–200 Zeichen) setzen, Zwei-Faktor und alte Sitzungen zurücksetzen, anmelden.
    @returns {Promise<{konto: object, schluessel: string}>} wie sitzung(). Nebenwirkung: Datenbank, Cookie, Protokoll. */
export async function einladungEinloesen(b, res) {
  const pw = String(b.passwort || ''), h = sha(String(b.token || ''));
  if (pw.length < 12 || pw.length > 200) fail(400, 'Das Passwort braucht mindestens 12 Zeichen.', { code: 'passwort_kurz' });
  const passwort = await hashen(pw);
  const k = await tx(async () => {
    if (await erster(h)) {
      const email = String(b.email || '').trim().toLowerCase(); if (!emailOk(email)) fail(400, 'Bitte eine gültige E-Mail-Adresse angeben.', { code: 'email_ungueltig' });
      await q.tun("DELETE FROM werte WHERE name = 'erster_zugang'");
      return q.eine("INSERT INTO konten(email, name, passwort, rolle) VALUES($1, $2, $3, 'admin') ON CONFLICT (email) DO UPDATE SET passwort = EXCLUDED.passwort, name = EXCLUDED.name, rolle = 'admin' RETURNING *", email, String(b.name || '').trim().slice(0, 120) || email, passwort);
    }
    const r = await q.eine('UPDATE konten SET passwort = $2, totp = NULL, totp_schritt = 0, einladung = NULL, einladung_bis = NULL WHERE einladung = $1 AND einladung_bis > now() RETURNING *', h, passwort);
    if (r) { await q.tun('DELETE FROM sitzungen WHERE konto = $1', r.id); await q.tun('DELETE FROM geraete WHERE konto = $1', r.id); }
    return r;
  });
  if (!k) fail(404, 'Dieser Link ist abgelaufen oder wurde schon benutzt.', { code: 'einladung_ungueltig' });
  await protokoll(k.email, 'Konto eingerichtet'); return sitzung(k, res);
}

/* ---------- 3. Anmelden ---------- */
// Kontodaten, die an die Oberfläche gehen dürfen (ohne Hashes und Geheimnisse); rechte: was die Rolle darf
const oeffentlich = k => ({ id: k.id, email: k.email, name: k.name, zweiFaktor: !!k.totp, rolle: k.rolle, rechte: ROLLEN[k.rolle] || [] });
// SameSite=Strict: das Admin-Cookie wird bei Aufrufen von fremden Seiten nie mitgeschickt
const cookie = (wert, sek) => `${COOKIE}=${wert}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${sek}${E.sicher ? '; Secure' : ''}`;
/* Admin-Schlüssel je Tab: Neben dem Cookie verlangt jeder Admin-Aufruf die Kopfzeile X-Admin. Den Wert bekommt nur die Seite, auf der
   man sich gerade angemeldet hat (Antwort der Anmeldung, im sessionStorage dieses Tabs). Code aus Produktpaketen (aufbau.js) läuft unter
   derselben Adresse und könnte das Cookie mitschicken lassen, kennt diesen Wert aber nicht. Er hängt am Cookie und am Geheimnis. */
const tabSchluessel = t => crypto.createHmac('sha256', geheimnis()).update('admin-tab|' + t).digest('base64url');
// Vergleich in konstanter Zeit (nur gleich lange Werte)
const gleich = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
/** Neue Sitzung: läuft nach LEERLAUF_STUNDEN ohne Aktivität ab, spätestens nach TAGE Tagen */
async function sitzung(k, res) {
  const t = token(); await q.tun('DELETE FROM sitzungen WHERE bis < now()');
  await q.tun(`INSERT INTO sitzungen(hash, konto, bis, angelegt) VALUES($1, $2, now() + interval '${LEERLAUF_STUNDEN} hours', now())`, sha(t), k.id); await q.tun('UPDATE konten SET zuletzt = now() WHERE id = $1', k.id);
  res.setHeader('Set-Cookie', cookie(t, TAGE * 86400)); return { konto: oeffentlich(k), schluessel: tabSchluessel(t) };
}
// Gerät für GERAET_TAGE Tage merken: zweites Cookie neben dem der Sitzung (sitzung() setzt Set-Cookie neu, deshalb danach aufrufen)
async function geraetMerken(k, res) {
  const t = token(); await q.tun('DELETE FROM geraete WHERE bis < now()');
  await q.tun(`INSERT INTO geraete(hash, konto, bis) VALUES($1, $2, now() + interval '${GERAET_TAGE} days')`, sha(t), k.id);
  res.setHeader('Set-Cookie', [].concat(res.getHeader('Set-Cookie') || [], `${GERAET}=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${GERAET_TAGE * 86400}${E.sicher ? '; Secure' : ''}`));
}
// true, wenn dieser Browser für das Konto k schon mit Code bestätigt wurde und die Frist noch läuft
async function geraetBekannt(req, k) { const t = parseCookies(req)[GERAET]; return !!t && !!(await q.eine('SELECT 1 FROM geraete WHERE hash = $1 AND konto = $2 AND bis > now()', sha(t), k.id)); }
/** Anmeldung mit E-Mail und Passwort, bei aktiver Zwei-Faktor-Anmeldung zusätzlich b.code (6 Ziffern), außer auf einem gemerkten Gerät.
    @returns {Promise<{zweiterSchritt: true} | {konto: object, schluessel: string}>} zweiterSchritt: Passwort stimmt, Code fehlt noch.
    Nebenwirkung: Drosseln, Datenbank, Cookie, Protokoll. Ein Erfolg setzt die Drosseln für diese E-Mail und den Code zurück. */
export async function anmelden(b, ip, res, req) {
  const email = String(b.email || '').trim().toLowerCase();
  await drossel('anmelden:' + ip, 30); await drossel('anmelden:' + email, 10);
  const k = await q.eine('SELECT * FROM konten WHERE email = $1', email), ok = await stimmt(b.passwort, k?.passwort);   // rechnet auch ohne Konto gleich lang
  if (!k || !k.passwort || !ok) fail(401, 'E-Mail-Adresse oder Passwort stimmt nicht.', { code: 'anmeldung_falsch', hinweis: 'Bitte die Eingaben prüfen.' });
  const bestaetigen = !!k.totp && !(await geraetBekannt(req, k));
  if (bestaetigen) {
    if (!b.code) return { zweiterSchritt: true };
    // Codes eigens drosseln: wer das Passwort kennt, soll die 6 Ziffern nicht durchprobieren können (je Konto, auch über viele Adressen)
    await drossel('code:' + k.id, 5); await drossel('code-tag:' + k.id, 30, 24 * 60);
    const schritt = matchStep(decryptSecret(geheimnis(), k.totp, k.id) || newSecret(), String(b.code));
    // jeder Code gilt nur einmal
    if (!schritt || !(await q.tun('UPDATE konten SET totp_schritt = $2 WHERE id = $1 AND totp_schritt < $2', k.id, schritt))) fail(401, 'Der Code stimmt nicht oder wurde schon benutzt.', { code: 'code_falsch', hinweis: 'Bitte den aktuellen Code aus der App eingeben.' });
  }
  await q.tun('DELETE FROM drossel WHERE schluessel = ANY($1::text[])', ['anmelden:' + email, 'code:' + k.id]);
  await protokoll(k.email, bestaetigen ? 'Angemeldet' : 'Angemeldet (gemerktes Gerät)');
  const s = await sitzung(k, res); if (bestaetigen) await geraetMerken(k, res);
  return s;
}
// Wert des Admin-Cookies oder ''
const ausCookie = req => parseCookies(req)[COOKIE] || '';
/** Angemeldetes Konto oder null. tab: zusätzlich die Kopfzeile X-Admin prüfen (alle Admin-Schnittstellen). Jeder Aufruf verlängert die
    Sitzung um LEERLAUF_STUNDEN, höchstens bis TAGE Tage nach der Anmeldung. */
export async function wer(req, { tab = false } = {}) {
  const t = ausCookie(req); if (!t || (tab && !gleich(req.headers['x-admin'] || '', tabSchluessel(t)))) return null;
  return q.eine(`WITH s AS (UPDATE sitzungen SET bis = LEAST(angelegt + interval '${TAGE} days', now() + interval '${LEERLAUF_STUNDEN} hours') WHERE hash = $1 AND bis > now() AND angelegt > now() - interval '${TAGE} days' RETURNING konto)
    SELECT k.* FROM s JOIN konten k ON k.id = s.konto`, sha(t));
}
/** Für Entwürfe (Produktdaten, Paketdateien): angemeldet und mit Zwei-Faktor; ohne X-Admin, weil der Konfigurator sie per Cookie lädt.
    Konten, die nur planen, sehen nur Veröffentlichtes */
export const entwurfErlaubt = async req => { const k = await wer(req); return !!k?.totp && (darf(k, 'produkte') || darf(k, 'anfragen')); };
// Löscht die Sitzung in der Datenbank und das Cookie (Max-Age=0)
export async function abmelden(req, res) { const t = ausCookie(req); if (t) await q.tun('DELETE FROM sitzungen WHERE hash = $1', sha(t)); res.setHeader('Set-Cookie', cookie('', 0)); }
export { oeffentlich };

/* ---------- 4. Zwei-Faktor ---------- */
/** Einrichten nur, solange noch keine Zwei-Faktor-Anmeldung aktiv ist. Zurücksetzen geht nur über einen neuen Einladungslink –
    so kann niemand mit einer übernommenen Sitzung die App des Kontos austauschen. */
/* Erzeugt ein neues Geheimnis (verschlüsselt in totp_neu, noch nicht aktiv). Rückgabe: Geheimnis als Text und QR-Code als SVG. */
export async function zweiFaktorNeu(k) {
  if (k.totp) fail(409, 'Die Zwei-Faktor-Anmeldung ist schon eingerichtet.', { code: 'zweifaktor_da', hinweis: 'Für ein neues Gerät bitte einen neuen Einladungslink erstellen lassen.' });
  const s = newSecret(); await q.tun('UPDATE konten SET totp_neu = $2 WHERE id = $1', k.id, encryptSecret(geheimnis(), s, k.id)); return { geheimnis: s, qr: qrSvg(otpauthUri(s, k.email)) }; }
/** Erster richtiger Code aus der App macht totp_neu zu totp. Drossel 10 Versuche je 15 min. Nebenwirkung: Datenbank, Protokoll. */
export async function zweiFaktorBestaetigen(k, code) {
  if (k.totp) fail(409, 'Die Zwei-Faktor-Anmeldung ist schon eingerichtet.', { code: 'zweifaktor_da' });
  await drossel('code-neu:' + k.id, 10);
  const s = k.totp_neu && decryptSecret(geheimnis(), k.totp_neu, k.id), schritt = s && matchStep(s, String(code || '')); if (!schritt) fail(400, 'Der Code stimmt nicht.', { code: 'code_falsch', hinweis: 'Bitte den aktuellen Code aus der App eingeben.' });
  await q.tun('UPDATE konten SET totp = totp_neu, totp_neu = NULL, totp_schritt = $2 WHERE id = $1', k.id, schritt); await protokoll(k.email, 'Zwei-Faktor eingeschaltet');
}

/* ---------- 5. Team ---------- */
// Alle Konten für „Team & Einstellungen“ (ohne Hashes): aktiv = Einladung eingelöst
export const team = async () => (await q.alle('SELECT id, email, name, rolle, zuletzt, totp IS NOT NULL AS "zweiFaktor", passwort IS NOT NULL AS aktiv FROM konten ORDER BY name'));
/** Rolle ändern. Die eigene nicht: so bleibt immer mindestens ein Konto, das alles darf. */
export async function rolleSetzen(id, rolle, ich) {
  if (!Object.hasOwn(ROLLEN, rolle)) fail(400, 'Diese Rolle gibt es nicht.', { code: 'rolle' });
  if (String(id) === ich.id) fail(400, 'Die eigene Rolle lässt sich nicht ändern.', { code: 'eigenes_konto', hinweis: 'Das kann ein anderes Konto mit vollem Zugriff.' });
  const k = await q.eine('UPDATE konten SET rolle = $2 WHERE id::text = $1 RETURNING email', String(id), rolle); if (!k) fail(404, 'Dieses Konto gibt es nicht.', { code: 'konto_fehlt' });
  await protokoll(ich.email, 'Rolle geändert', `${k.email} · ${rolle}`);
}
// Konto löschen (nicht das eigene). Sitzungen fallen mit (ON DELETE CASCADE). Nebenwirkung: Datenbank, Protokoll.
export async function entfernen(id, ich) { if (id === ich.id) fail(400, 'Das eigene Konto lässt sich nicht entfernen.', { code: 'eigenes_konto' }); const k = await q.eine('DELETE FROM konten WHERE id::text = $1 RETURNING email', String(id)); if (!k) fail(404, 'Dieses Konto gibt es nicht.', { code: 'konto_fehlt' }); await protokoll(ich.email, 'Konto entfernt', k.email); }
