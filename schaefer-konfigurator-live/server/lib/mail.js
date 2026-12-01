/* =====================================================================
   SCHÄFER Konfigurator Live – E-Mail-Versand
   ---------------------------------------------------------------------
   Inhalt
     1. Betriebsart: SMTP (Einstellungen in server/lib/config.js), Postausgang (lokal/Test ohne SMTP), aus;
        Anmeldung mit Passwort oder bei Microsoft 365 per OAuth (Token je Stunde neu, Berechtigung SMTP.SendAsApp)
     2. Öffentliche Adresse der Seite (nie aus der Host-Kopfzeile, außer lokal); in E-Mails nur als Text (pageText)
     3. sendMail(): senden und auf das Ergebnis warten – Fehler verständlich als HttpError; SCHÄFER-Logo als eingebettetes Bild;
        Anhänge (Angebotsunterlagen) optional
     4. notify(): Benachrichtigung, deren Fehler die eigentliche Aktion nicht scheitern lässt
     5. Postausgang (lokal/Test): letzte E-Mails im Arbeitsspeicher, Links in der Konsole

   Sicherheitsentscheidungen (siehe docs/SICHERHEIT.md):
   • Verschlüsselt oder gar nicht: Port 465 mit TLS, sonst STARTTLS erzwungen (requireTLS).
   • E-Mails enthalten keine Links, sondern einen 6-stelligen Code und die Seite als Text. Diese Adresse kommt immer
     aus OEFFENTLICHE_URL bzw. der Vercel-Adresse – nie aus der Host-Kopfzeile der Anfrage (Schutz vor gefälschten
     Adressen in E-Mails, „Password-Reset-Poisoning“).
   • Auf Vercel wird vor der Antwort gesendet (await): eine eingefrorene Funktion verliert sonst E-Mails.
   ===================================================================== */
import { HttpError } from './http.js';
import { config, STAGE, mailProblems } from './config.js';
import { audit } from './data/system.js';
import { MAIL_LOGO_CID, mailLogoAttachment } from './mail-logo.js';

/* ---------------------------------------------------------------------
   1. Betriebsart
   --------------------------------------------------------------------- */
/** 'smtp' (echter Versand) | 'postausgang' (lokal/Test ohne SMTP) | 'aus' (online ohne SMTP) */
export function mailMode() {
  if (config.mail.host) return 'smtp';
  return STAGE === 'lokal' || STAGE === 'test' ? 'postausgang' : 'aus';
}
/** Kann gerade gesendet werden? (für Hinweise in der Oberfläche) */
export const mailReady = () => mailMode() !== 'aus' && !mailProblems().length;

let transport = null, tokenBis = 0;
/** Microsoft 365 per OAuth eingerichtet? */
const m365 = () => !!(config.mail.m365.tenant && config.mail.m365.clientId && config.mail.m365.secret);
/** Zugriffstoken für SMTP bei Microsoft (Client-Credentials, Berechtigung SMTP.SendAsApp) @returns {Promise<{ token: string, bis: number }>} */
async function m365Token() {
  const o = config.mail.m365;
  const r = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(o.tenant)}/oauth2/v2.0/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ client_id: o.clientId, client_secret: o.secret, scope: 'https://outlook.office365.com/.default', grant_type: 'client_credentials' }) });
  const j = /** @type {any} */ (await r.json().catch(() => ({})));
  if (!r.ok || !j.access_token) throw new Error(`Microsoft-Anmeldung abgelehnt (${r.status}): ${String(j.error_description || j.error || '').split('\n')[0].slice(0, 200)}`);
  return { token: j.access_token, bis: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
}
async function smtp() {
  // Token läuft nach etwa einer Stunde ab: fünf Minuten vorher neu anmelden
  if (transport && (!m365() || Date.now() < tokenBis - 300_000)) return transport;
  const { default: nodemailer } = await import('nodemailer');
  const m = config.mail;
  let auth;
  if (m365()) { const t = await m365Token(); tokenBis = t.bis; auth = { type: 'OAuth2', user: m.user, accessToken: t.token }; }
  else auth = m.user ? { user: m.user, pass: m.password } : undefined;
  transport?.close?.();
  transport = nodemailer.createTransport({
    host: m.host, port: m.port, secure: m.ssl, requireTLS: !m.ssl,
    auth: /** @type {any} */ (auth),
    tls: { minVersion: 'TLSv1.2' },
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
  return transport;
}

/* ---------------------------------------------------------------------
   2. Öffentliche Adresse
   --------------------------------------------------------------------- */
/** Basisadresse für Links in E-Mails, z. B. https://konfig.hnbdev.de @param {import('node:http').IncomingMessage} req */
export function publicOrigin(req) {
  if (config.publicUrl) return config.publicUrl;
  const vercel = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  if (vercel) return 'https://' + String(vercel).replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (STAGE === 'lokal' || STAGE === 'test') return `${config.secure ? 'https' : 'http'}://${req.headers.host}`;
  throw new HttpError(503, 'Die öffentliche Adresse der Seite ist nicht eingerichtet.', { hinweis: 'OEFFENTLICHE_URL setzen (z. B. https://konfig.hnbdev.de), damit Links in E-Mails richtig sind.', code: 'adresse_fehlt' });
}

const AREA_PAGE = { kunde: 'portal', staff: 'intern' };
/** Seite des Bereichs als Text für E-Mails (ohne https://), z. B. „konfig.hnbdev.de/portal“
    @param {string} origin @param {'kunde' | 'staff'} kind */
export const pageText = (origin, kind) => `${origin.replace(/^https?:\/\//, '').replace(/\/+$/, '')}/${AREA_PAGE[kind]}`;

/* ---------------------------------------------------------------------
   3. Senden
   --------------------------------------------------------------------- */
/**
 * @param {{ to: string, subject: string, html: string, text: string, art: string, replyTo?: string, attachments?: Array<{ filename: string, content: Buffer, contentType: string, cid?: string }> }} mail
 *   art = Zweck fürs Protokoll; replyTo = Antwortadresse dieser E-Mail (z. B. der anfragende Kunde), sonst MAIL_ANTWORT_AN
 * @returns {Promise<void>}
 */
export async function sendMail({ to, subject, html, text, art, replyTo = '', attachments: files = [] }) {
  subject = String(subject).replace(/[\r\n\t]+/g, ' ').slice(0, 200);   // Namen landen im Betreff: nie Kopfzeilen einschleusen
  const mode = mailMode();
  if (mode === 'aus') throw new HttpError(503, 'Der E-Mail-Versand ist auf dieser Seite noch nicht eingerichtet.', { hinweis: 'Bitte später erneut versuchen oder Ihre Ansprechperson bei SCHÄFER kontaktieren.', code: 'mail_aus' });
  if (mode === 'postausgang') { keep({ to, subject, html, text, art, files, replyTo }); return; }
  const problems = mailProblems();
  if (problems.length) {
    console.error('E-Mail-Versand falsch eingerichtet:', problems.join(' '));
    throw new HttpError(503, 'Der E-Mail-Versand ist auf dieser Seite nicht richtig eingerichtet.', { hinweis: 'Bitte später erneut versuchen. Das Entwicklungsteam ist informiert, sobald es das Protokoll prüft.', code: 'mail_einrichtung' });
  }
  try {
    const t = await smtp();
    // Offizielles Logo als eingebettetes Bild (cid:) – erscheint ohne Nachladen aus dem Internet
    const attachments = [...(html.includes(`cid:${MAIL_LOGO_CID}`) ? [mailLogoAttachment()] : []), ...files];
    const antwort = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(replyTo) ? replyTo : config.mail.replyTo;
    await t.sendMail({ from: config.mail.from, to, subject, html, text, attachments, replyTo: antwort || undefined,
      headers: { 'Auto-Submitted': 'auto-generated', 'X-Auto-Response-Suppress': 'All' } });
  } catch (e) {
    console.error(`E-Mail „${art}“ an ${to} nicht gesendet:`, e && e.message);
    await audit('', 'mail-fehler', art, { an: to, fehler: String(e && e.message || e).slice(0, 300) }).catch(() => {});
    throw new HttpError(502, 'Die E-Mail konnte gerade nicht gesendet werden.', { hinweis: 'Bitte in ein paar Minuten erneut versuchen. Bleibt es dabei, hilft Ihre Ansprechperson bei SCHÄFER.', code: 'mail_fehler' });
  }
}

/* ---------------------------------------------------------------------
   4. Benachrichtigung ohne Abbruch
   --------------------------------------------------------------------- */
/** Wie sendMail, aber ein Fehler wird nur protokolliert. Liefert true, wenn gesendet wurde.
    @param {Parameters<typeof sendMail>[0]} mail @returns {Promise<boolean>} */
export async function notify(mail) {
  try { await sendMail(mail); return true; } catch (e) {
    if (!(e instanceof HttpError)) console.error('Benachrichtigung nicht gesendet:', e);
    return false;
  }
}

/* ---------------------------------------------------------------------
   5. Postausgang (nur lokal/Test, nie online)
   --------------------------------------------------------------------- */
/** @type {Array<{ id: number, at: string, to: string, subject: string, html: string, text: string, art: string, files?: Array<{ filename: string, content: Buffer, contentType: string }> }>} */
export const outbox = [];
let nextId = 1;
/** @param {{ to: string, subject: string, html: string, text: string, art: string, files?: Array<{ filename: string, content: Buffer, contentType: string }> }} m */
function keep(m) {
  outbox.push({ id: nextId++, at: new Date().toISOString(), ...m });
  if (outbox.length > 100) outbox.shift();
  if (STAGE === 'lokal') {
    const links = [...m.text.matchAll(/https?:\/\/\S+/g)].map(x => x[0]);
    console.log(`\n✉  E-Mail (Postausgang, nicht wirklich gesendet) an ${m.to}: ${m.subject}${links.length ? '\n   ' + links.join('\n   ') : ''}\n   Ansehen: /api/dev/postausgang\n`);
  }
}
