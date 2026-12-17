/* =====================================================================
   SCHÄFER Konfigurator – TOTP-Bausteine (Zwei-Faktor-Anmeldung)
   ---------------------------------------------------------------------
   Inhalt
     1. Base32 (RFC 4648) für das Geheimnis, wie es Authenticator-Apps erwarten
     2. Einmalcodes nach RFC 6238: HMAC-SHA-1, 30 Sekunden, 6 Ziffern, ±1 Zeitschritt Toleranz
     3. Geheimnis verschlüsseln/entschlüsseln: AES-256-GCM, Schlüssel per HKDF aus geheimnis() (einstellungen.js),
        an einen Zweck gebunden (Konto-ID bzw. „smtp“ als zusätzliche Authentisierung)
     4. otpauth-Adresse und QR-Code als SVG – vollständig auf dem Server erzeugt, kein externer Dienst

   Reine Rechenfunktionen ohne Datenbank. Ablauf und Speichern (Anmeldung, Einrichtung) stehen in konten.js;
   mail.js nutzt die Verschlüsselung auch für das SMTP-Passwort.
   ===================================================================== */
// Aufgerufen von: server/konten.js (Codes, Einrichtung) und server/mail.js (encryptSecret/decryptSecret für das SMTP-Passwort).
import crypto from 'node:crypto';
import qrcode from 'qrcode-generator';

/* ---------------------------------------------------------------------
   1. Base32
   --------------------------------------------------------------------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** @param {Buffer} buf */
// Bytes → Base32 ohne Auffüllzeichen (=)
function base32Encode(buf) {
  let bits = 0, value = 0, out = '';
  for (const b of buf) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
/** @param {string} s */
// Base32 → Bytes; Leerzeichen, Striche und = werden ignoriert
function base32Decode(s) {
  const clean = String(s).toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0, value = 0; const out = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error('Ungültiges Base32-Zeichen');
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
/** Neues Geheimnis: 20 Zufallsbytes (160 Bit, Empfehlung RFC 4226) als Base32 */
export const newSecret = () => base32Encode(crypto.randomBytes(20));

/* ---------------------------------------------------------------------
   2. Einmalcodes
   --------------------------------------------------------------------- */
/* PERIOD 30 s und DIGITS 6: Standard aller Authenticator-Apps. Nicht ändern – die App des Nutzers rechnet mit den Werten,
   die beim Einrichten im QR-Code standen; vorhandene Konten würden ungültig. Toleranz ±1 Schritt = ±30 s Uhrabweichung (matchStep). */
const PERIOD = 30, DIGITS = 6;
/** Zeitschritt zu einem Zeitpunkt (Millisekunden) */
const stepAt = (ms = Date.now()) => Math.floor(ms / 1000 / PERIOD);
/** Code zu einem Zeitschritt @param {string} secretB32 @param {number} step @param {number} [digits] */
function codeAt(secretB32, step, digits = DIGITS) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', base32Decode(secretB32)).update(msg).digest();
  // Dynamische Kürzung nach RFC 4226: 4 Byte ab Versatz o, oberstes Bit gelöscht
  const o = h[h.length - 1] & 15;
  const bin = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(bin % 10 ** digits).padStart(digits, '0');
}
/** Eingabe auf Ziffern reduzieren („123 456“ → „123456“); null, wenn es kein App-Code ist @param {unknown} input */
function normTotp(input) {
  const d = String(input ?? '').replace(/[\s-]/g, '');
  return /^\d{6}$/.test(d) ? d : null;
}
/**
 * Code prüfen (aktueller Schritt ±1, gegen Uhrabweichung). Liefert den passenden Zeitschritt oder null.
 * Ob dieser Schritt schon verwendet wurde, prüft konten.js über die Spalte totp_schritt (jeder Code gilt nur einmal).
 * @param {string} secretB32 @param {unknown} input @param {number} [ms]
 */
export function matchStep(secretB32, input, ms = Date.now()) {
  const code = normTotp(input);
  if (!code) return null;
  const now = stepAt(ms);
  let hit = null;
  for (const s of [now - 1, now, now + 1]) {   // alle drei immer vergleichen – gleiche Rechenzeit
    if (crypto.timingSafeEqual(Buffer.from(codeAt(secretB32, s)), Buffer.from(code)) && hit === null) hit = s;
  }
  return hit;
}

/* ---------------------------------------------------------------------
   3. Verschlüsselung des Geheimnisses
   --------------------------------------------------------------------- */
/** @param {string} master @param {string} purpose */
// Schlüssel für AES-256 (32 Byte) aus dem Hauptgeheimnis; Salz und Zweck fest. Ändern macht alle gespeicherten Geheimnisse unlesbar.
const derive = (master, purpose) => Buffer.from(crypto.hkdfSync('sha256', Buffer.from(master, 'utf8'), Buffer.from('schaefer-konfigurator-totp'), Buffer.from(purpose), 32));
/** @param {string} master geheimnis() @param {string} secretB32 @param {string} profileId Konto-ID oder Zweck */
// Rückgabe: 'v1.<iv>.<tag>.<daten>' (base64url). IV 12 Byte zufällig je Aufruf. profileId bindet den Text an Konto bzw. Zweck.
export function encryptSecret(master, secretB32, profileId) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', derive(master, 'secret-v1'), iv);
  c.setAAD(Buffer.from(profileId));
  const ct = Buffer.concat([c.update(secretB32, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), ct.toString('base64url')].join('.');
}
/** Liefert das Geheimnis oder null (falscher Schlüssel, anderes Konto, beschädigt) @param {string} master @param {string} enc @param {string} profileId */
export function decryptSecret(master, enc, profileId) {
  try {
    const [v, iv, tag, ct] = String(enc).split('.');
    if (v !== 'v1') return null;
    const d = crypto.createDecipheriv('aes-256-gcm', derive(master, 'secret-v1'), Buffer.from(iv, 'base64url'));
    d.setAAD(Buffer.from(profileId)); d.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([d.update(Buffer.from(ct, 'base64url')), d.final()]).toString('utf8');
  } catch { return null; }
}

/* ---------------------------------------------------------------------
   4. otpauth-Adresse und QR-Code
   --------------------------------------------------------------------- */
// Name, unter dem der Eintrag in der Authenticator-App erscheint
const ISSUER = 'SCHÄFER Konfigurator';
/** @param {string} secretB32 @param {string} account E-Mail-Adresse */
export function otpauthUri(secretB32, account) {
  const label = `${encodeURIComponent(ISSUER)}:${encodeURIComponent(account)}`;
  return `otpauth://totp/${label}?secret=${secretB32}&issuer=${encodeURIComponent(ISSUER)}&algorithm=SHA1&digits=${DIGITS}&period=${PERIOD}`;
}
/** QR-Code als SVG (eine Pfad-Form, Ruhezone 4 Module); Text nur ASCII (otpauth-Adresse ist prozentkodiert) @param {string} text */
export function qrSvg(text) {
  // Version 0 = Größe automatisch, Fehlerkorrektur M (≈ 15 %). Ausgabe 220 × 220 px, m = Ruhezone in Modulen.
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount(), m = 4, size = n + 2 * m;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="220" height="220" shape-rendering="crispEdges" role="img" aria-label="QR-Code für die Authenticator-App"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
