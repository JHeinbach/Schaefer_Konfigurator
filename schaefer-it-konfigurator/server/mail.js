/* =====================================================================
   E-Mail-Versand über SMTP (z. B. Brevo)
   ---------------------------------------------------------------------
   Zugangsdaten trägt man im Admin-Bereich ein (Team & Einstellungen); sie gelten sofort. Das Passwort liegt verschlüsselt in der
   Datenbank (Schlüssel: geheimnis()) und verlässt den Server nie. Ohne Eintrag gelten SMTP_… und MAIL_VON aus der Umgebung; ohne beides
   landet jede E-Mail als Datei in DATEN/postausgang (auf Vercel: kein Versand).
   Inhalt: 1. Einstellungen lesen und speichern  2. mailSenden(), testmail()
   ===================================================================== */
// Aufgerufen von: server/anfragen.js (mailSenden), server/api.js (mailStand, mailSpeichern, testmail).
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { einstellungen as E, geheimnis } from './einstellungen.js';
import { q, protokoll } from './db.js';
import { fail } from './http.js';
import { merken, leeren } from './kurzspeicher.js';
import { encryptSecret, decryptSecret } from './totp.js';
import { mailLogoAttachment } from './mail-logo.js';
import { zaehlen } from './konten.js';

/* ---------- 1. Einstellungen ---------- */
/* ADRESSE: einfache Prüfung der Absenderadresse. PORTS: erlaubte SMTP-Ports im Admin-Formular –
   465 TLS von Anfang an, 587 STARTTLS (üblich), 2525 Ausweichport mancher Dienste. Neue Ports hier ergänzen. */
const kurz = (v, n) => String(v ?? '').trim().slice(0, n), ADRESSE = /^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/i, PORTS = [465, 587, 2525];
// Einstellungen aus .env; MAIL_VON darf „Name <adresse>“ oder nur die Adresse sein
const ausUmgebung = () => { const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(E.mail.von); return { host: E.mail.host, port: E.mail.port, benutzer: E.mail.user, passwort: E.mail.passwort, name: m ? m[1] : 'SCHÄFER Konfigurator', adresse: m ? m[2] : E.mail.von }; };
// Gültige Einstellungen: aus der Datenbank (Admin) oder aus .env; 20 s gemerkt (kurzspeicher.js), nach dem Speichern sofort neu
const lesen = () => merken('mail', async () => {
  const w = (await q.eine("SELECT wert FROM werte WHERE name = 'mail'"))?.wert; if (!w) return ausUmgebung();
  return { ...w, passwort: w.passwort ? decryptSecret(geheimnis(), w.passwort, 'smtp') || '' : '' };
});
/** Für das Formular: alles außer dem Passwort */
// bereit: Server, Login, Schlüssel und gültige Absenderadresse vorhanden
export async function mailStand() { const { passwort, ...m } = await lesen(); return { ...m, passwortDa: !!passwort, bereit: !!(m.host && m.benutzer && passwort && ADRESSE.test(m.adresse)) }; }
/** Prüft die Eingaben, testet die Verbindung (verify) und speichert erst danach. Passwort höchstens 400 Zeichen, verschlüsselt.
    Nebenwirkung: Netz (SMTP), Datenbank, Protokoll, Kurzspeicher geleert. */
export async function mailSpeichern(b, wer) {
  const alt = await lesen(), neu = { host: kurz(b.host, 120).toLowerCase(), port: Number(b.port), benutzer: kurz(b.benutzer, 200), passwort: kurz(b.passwort, 400), name: kurz(b.name, 80).replace(/["<>\r\n]/g, ''), adresse: kurz(b.adresse, 160) };
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(neu.host)) fail(400, 'Der Server ist ungültig.', { code: 'mail_host', hinweis: 'Bei Brevo: smtp-relay.brevo.com' });
  if (!PORTS.includes(neu.port)) fail(400, `Der Port muss ${PORTS.join(', ')} sein.`, { code: 'mail_port', hinweis: 'Üblich ist 587.' });
  if (!neu.benutzer) fail(400, 'Der Login fehlt.', { code: 'mail_login', hinweis: 'Bei Brevo steht er unter SMTP & API und endet auf smtp-brevo.com.' });
  if (!ADRESSE.test(neu.adresse)) fail(400, 'Die Absenderadresse ist ungültig.', { code: 'mail_adresse' });
  // Leeres Feld = gespeicherten Schlüssel behalten, aber nie an einen anderen Server oder Login weitergeben
  if (!neu.passwort && neu.host === alt.host && neu.benutzer === alt.benutzer) neu.passwort = alt.passwort;
  if (!neu.passwort) fail(400, 'Der Schlüssel fehlt.', { code: 'mail_passwort', hinweis: 'Bei Brevo ist das der SMTP-Schlüssel, nicht der API-Schlüssel.' });
  try { await versand(neu).verify(); } catch (e) { fail(400, erklaeren(e), { code: 'mail_verbindung', hinweis: 'Es wurde nichts gespeichert.' }); }
  await q.tun("INSERT INTO werte(name, wert) VALUES('mail', $1::jsonb) ON CONFLICT (name) DO UPDATE SET wert = EXCLUDED.wert", JSON.stringify({ ...neu, passwort: encryptSecret(geheimnis(), neu.passwort, 'smtp') }));
  await protokoll(wer, 'E-Mail-Versand geändert', `${neu.host} · ${neu.adresse}`); leeren();
}

/* ---------- 2. Versand ---------- */
/* SMTP-Verbindung. Zeitgrenzen in ms: connectionTimeout 10 000 (Verbindungsaufbau), greetingTimeout 10 000 (Begrüßung des Servers),
   socketTimeout 30 000 (Stille während der Übertragung). Länger hilft bei trägen Servern, verzögert aber die Antwort an den Kunden,
   weil anfragen.js auf den Versand wartet. requireTLS: ohne Verschlüsselung nichts senden (außer an localhost). */
const versand = m => nodemailer.createTransport({ host: m.host, port: m.port, secure: m.port === 465, requireTLS: m.port !== 465 && !lokal(m.host), auth: m.benutzer ? { user: m.benutzer, pass: m.passwort } : undefined, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 30000 });
// Mailserver auf demselben Rechner (Tests, Mailpit): ohne TLS-Pflicht
const lokal = h => /^(localhost|127\.0\.0\.1)(\.|$)/.test(h);
// SMTP-Fehler → verständlicher Satz für das Admin-Formular
const erklaeren = e => (e.code === 'EAUTH' ? 'Login oder Schlüssel stimmt nicht.' : ['EDNS', 'ENOTFOUND'].includes(e.code) ? 'Diesen Server gibt es nicht.' : ['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNREFUSED'].includes(e.code) ? 'Der Mailserver ist nicht erreichbar. Bitte Server und Port prüfen.' : `Der Mailserver meldet: ${kurz(e.response || e.message, 200)}`);
/** @param {{ an: string, subject: string, html: string, text: string, antwortAn?: string, anhaenge?: any[] }} n */
// Verschickt eine Mail (immer mit eingebettetem Logo). Ohne Mailserver: als .eml-Datei in DATEN/postausgang. Wirft bei Fehlern.
async function senden(m, { an, subject, html, text, antwortAn = '', anhaenge = [] }) {
  // Kopfzeilen ohne Zeilenumbrüche und Steuerzeichen (nodemailer entschärft sie auch; doppelt hält besser)
  const kopf = v => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, 300);
  // disableFileAccess/disableUrlAccess: Anhänge dürfen keine Dateien vom Server oder Adressen aus dem Netz nachladen
  const r = await (m.host ? versand(m) : nodemailer.createTransport({ streamTransport: true, buffer: true })).sendMail({ from: { name: kopf(m.name), address: m.adresse }, to: kopf(an), replyTo: kopf(antwortAn) || undefined, subject: kopf(subject), html, text, attachments: [mailLogoAttachment(), ...anhaenge], disableFileAccess: true, disableUrlAccess: true });
  if (!m.host) { const o = path.join(E.daten, 'postausgang'); fs.mkdirSync(o, { recursive: true }); fs.writeFileSync(path.join(o, `${new Date().toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 6)}.eml`), /** @type {any} */ (r).message); }
}
/** Obergrenze aller automatischen E-Mails je 24 Stunden (MAILS_PRO_TAG): Eine Flut über das Anfrageformular kann so weder das Kontingent
    beim Maildienst aufbrauchen noch den Ruf der Absenderadresse ruinieren. Darüber hinaus wird nichts versendet; die Anfragen stehen
    trotzdem im Admin-Bereich. @returns {Promise<boolean>} true, wenn der Mailserver die Nachricht angenommen hat */
export async function mailSenden(n) {
  const m = await lesen(); if (!m.host && E.vercel) return false;
  if (!(await zaehlen('mails-tag', E.grenzen.mails, 24 * 60))) { console.error('E-Mail nicht versendet: Tagesgrenze erreicht', n.subject); return false; }
  try { await senden(m, n); return true; } catch (e) { console.error('E-Mail nicht versendet:', n.subject, e.code || '', e.message); return false; }
}
// Testmail an die eigene Adresse des Admins; Fehler als 502 mit Erklärung
export async function testmail(an) {
  const m = await lesen(); if (!m.host) fail(409, 'Der E-Mail-Versand ist noch nicht eingerichtet.', { code: 'mail_fehlt' });
  const text = 'Der E-Mail-Versand des SCHÄFER Konfigurators funktioniert. Anfragen und Bestätigungen kommen von dieser Adresse.';
  try { await senden(m, { an, subject: 'Testmail vom SCHÄFER Konfigurator', text, html: `<p style="font:15px/1.6 'Open Sans',Arial,sans-serif">${text}</p>` }); } catch (e) { fail(502, erklaeren(e), { code: 'mail_fehler', hinweis: 'Ist die Absenderadresse beim Maildienst freigegeben?' }); }
}
