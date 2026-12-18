/* =====================================================================
   E-Mail-Versand über SMTP (z. B. Brevo)
   ---------------------------------------------------------------------
   Zugangsdaten kommen nur aus der Umgebung (SMTP_…, MAIL_VON in .env). Ohne SMTP_HOST landet jede E-Mail als Datei
   in DATEN/postausgang – praktisch zum Ausprobieren.
   Inhalt: mailSenden()
   ===================================================================== */
// Aufgerufen von: server/anfragen.js
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { einstellungen as E } from './einstellungen.js';
import { mailLogoAttachment } from './mail-logo.js';
import { zaehlen } from './drossel.js';

// MAIL_VON darf „Name <adresse>“ oder nur die Adresse sein
const m = (() => { const x = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(E.mail.von); return { ...E.mail, name: x ? x[1] : 'SCHÄFER Konfigurator', adresse: x ? x[2] : E.mail.von }; })();
// Mailserver auf demselben Rechner (Tests, Mailpit): ohne TLS-Pflicht
const lokal = h => /^(localhost|127\.0\.0\.1)(\.|$)/.test(h);
/* SMTP-Verbindung. Zeitgrenzen in ms: Verbindungsaufbau 10 000, Begrüßung 10 000, Stille während der Übertragung 30 000.
   requireTLS: ohne Verschlüsselung nichts senden (außer an localhost). */
const versand = () => nodemailer.createTransport({ host: m.host, port: m.port, secure: m.port === 465, requireTLS: m.port !== 465 && !lokal(m.host), auth: m.user ? { user: m.user, pass: m.passwort } : undefined, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 30000 });

/** Verschickt eine Mail (immer mit eingebettetem Logo). Ohne Mailserver: als .eml-Datei in DATEN/postausgang.
    Tagesgrenze MAILS_PRO_TAG für alle Mails zusammen. @param {{ an: string, subject: string, html: string, text: string, antwortAn?: string, anhaenge?: any[] }} n
    @returns {Promise<boolean>} true, wenn die Nachricht angenommen bzw. abgelegt wurde. Wirft nie. */
export async function mailSenden({ an, subject, html, text, antwortAn = '', anhaenge = [] }) {
  if (!zaehlen('mails-tag', E.grenzen.mails, 24 * 60)) { console.error('E-Mail nicht versendet: Tagesgrenze erreicht', subject); return false; }
  // Kopfzeilen ohne Zeilenumbrüche und Steuerzeichen
  const kopf = v => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, 300);
  try {
    // disableFileAccess/disableUrlAccess: Anhänge dürfen keine Dateien vom Server oder Adressen aus dem Netz nachladen
    const r = await (m.host ? versand() : nodemailer.createTransport({ streamTransport: true, buffer: true })).sendMail({ from: { name: kopf(m.name), address: m.adresse }, to: kopf(an), replyTo: kopf(antwortAn) || undefined, subject: kopf(subject), html, text, attachments: [mailLogoAttachment(), ...anhaenge], disableFileAccess: true, disableUrlAccess: true });
    if (!m.host) { const o = path.join(E.daten, 'postausgang'); fs.mkdirSync(o, { recursive: true }); fs.writeFileSync(path.join(o, `${new Date().toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 6)}.eml`), /** @type {any} */ (r).message); }
    return true;
  } catch (e) { console.error('E-Mail nicht versendet:', subject, e.code || '', e.message); return false; }
}
