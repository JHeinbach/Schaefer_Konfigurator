/* =====================================================================
   E-Mail-Versand: SMTP (SMTP_HOST) – ohne Angabe landet jede E-Mail als Datei in DATEN/postausgang (Test)
   Inhalt: mailSenden({ an, subject, html, text, antwortAn, anhaenge }) → true, wenn versendet
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { einstellungen as E } from './einstellungen.js';
import { mailLogoAttachment } from './mail-logo.js';

const M = E.mail;
const post = nodemailer.createTransport(M.host ? { host: M.host, port: M.port, secure: M.port === 465, requireTLS: M.port !== 465, auth: M.user ? { user: M.user, pass: M.passwort } : undefined } : { streamTransport: true, buffer: true });
/** @param {{ an: string, subject: string, html: string, text: string, antwortAn?: string, anhaenge?: any[] }} m */
export async function mailSenden({ an, subject, html, text, antwortAn = '', anhaenge = [] }) {
  if (!M.host && E.vercel) return false;   // kein Versand eingerichtet, kein Ordner für den Postausgang
  try {
    const r = await post.sendMail({ from: M.von, to: an, replyTo: antwortAn || undefined, subject, html, text, attachments: [mailLogoAttachment(), ...anhaenge], disableFileAccess: true, disableUrlAccess: true });
    if (!M.host) { const o = path.join(E.daten, 'postausgang'); fs.mkdirSync(o, { recursive: true }); fs.writeFileSync(path.join(o, `${new Date().toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 6)}.eml`), /** @type {any} */ (r).message); }
    return true;
  } catch (e) { console.error('E-Mail nicht versendet:', subject, e.message); return false; }
}
