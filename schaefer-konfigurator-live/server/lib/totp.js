/* =====================================================================
   SCHÄFER Konfigurator Live – TOTP-Bausteine (Zwei-Faktor-Anmeldung)
   ---------------------------------------------------------------------
   Inhalt
     1. Base32 (RFC 4648) für das Geheimnis, wie es Authenticator-Apps erwarten
     2. Einmalcodes nach RFC 6238: HMAC-SHA-1, 30 Sekunden, 6 Ziffern, ±1 Zeitschritt Toleranz
     3. Geheimnis verschlüsseln/entschlüsseln: AES-256-GCM, Schlüssel aus TOTP_SCHLUESSEL (HKDF),
        an das Konto gebunden (Konto-ID als zusätzliche Authentisierung)
     4. Wiederherstellungscodes: 10 Stück „abcde-fghjk“ (50 Bit), gespeichert nur als HMAC
     5. otpauth-Adresse und QR-Code als SVG – vollständig auf dem Server erzeugt, kein externer Dienst

   Reine Rechenfunktionen ohne Datenbank; gespeichert wird über server/lib/data/mfaService.js,
   der Ablauf (Anmeldung, Einrichtung) steht in server/lib/two-factor.js.
   ===================================================================== */
import crypto from 'node:crypto';
import qrcode from 'qrcode-generator';

/* ---------------------------------------------------------------------
   1. Base32
   --------------------------------------------------------------------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** @param {Buffer} buf */
export function base32Encode(buf) {
  let bits = 0, value = 0, out = '';
  for (const b of buf) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
/** @param {string} s */
export function base32Decode(s) {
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
export const PERIOD = 30, DIGITS = 6;
/** Zeitschritt zu einem Zeitpunkt (Millisekunden) */
export const stepAt = (ms = Date.now()) => Math.floor(ms / 1000 / PERIOD);
/** Code zu einem Zeitschritt @param {string} secretB32 @param {number} step @param {number} [digits] */
export function codeAt(secretB32, step, digits = DIGITS) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', base32Decode(secretB32)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const bin = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(bin % 10 ** digits).padStart(digits, '0');
}
/** Eingabe auf Ziffern reduzieren („123 456“ → „123456“); null, wenn es kein App-Code ist @param {unknown} input */
export function normTotp(input) {
  const d = String(input ?? '').replace(/[\s-]/g, '');
  return /^\d{6}$/.test(d) ? d : null;
}
/**
 * Code prüfen (aktueller Schritt ±1, gegen Uhrabweichung). Liefert den passenden Zeitschritt oder null.
 * Ob dieser Schritt schon verwendet wurde, entscheidet die Datenbank (mfaService.useStep).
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
/** Mindestlänge des Schlüssels in Zeichen (wie ZUGANG_SCHLUESSEL) */
export const MIN_KEY = 32;
/** @param {string} master @param {string} purpose */
const derive = (master, purpose) => Buffer.from(crypto.hkdfSync('sha256', Buffer.from(master, 'utf8'), Buffer.from('schaefer-konfigurator-totp'), Buffer.from(purpose), 32));
/** @param {string} master @param {string} secretB32 @param {string} profileId */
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
   4. Wiederherstellungscodes
   --------------------------------------------------------------------- */
// Crockford-Base32 klein: ohne i, l, o, u – nichts Verwechselbares
const RC = '0123456789abcdefghjkmnpqrstvwxyz';
export const RECOVERY_COUNT = 10;
/** @returns {string[]} z. B. „k3m9q-7hx2a“ */
export function newRecoveryCodes(n = RECOVERY_COUNT) {
  return Array.from({ length: n }, () => {
    const b = crypto.randomBytes(10);
    const s = [...b].map(x => RC[x & 31]).join('');
    return `${s.slice(0, 5)}-${s.slice(5)}`;
  });
}
/** Eingabe vereinheitlichen; null, wenn es kein Wiederherstellungscode sein kann @param {unknown} input */
export function normRecovery(input) {
  const s = String(input ?? '').toLowerCase().replace(/[\s-]/g, '').replace(/[il]/g, '1').replace(/o/g, '0');
  return /^[0-9a-hjkmnp-tv-z]{10}$/.test(s) ? s : null;
}
/** HMAC statt reinem Hash: Ohne TOTP_SCHLUESSEL lässt sich ein Datenbank-Leck nicht durchprobieren
    @param {string} master @param {string} profileId @param {string} normCode */
export const hashRecovery = (master, profileId, normCode) => crypto.createHmac('sha256', derive(master, 'recovery-v1')).update(`${profileId}:${normCode}`).digest('hex');

/* ---------------------------------------------------------------------
   5. otpauth-Adresse und QR-Code
   --------------------------------------------------------------------- */
export const ISSUER = 'SCHÄFER Konfigurator';
/** @param {string} secretB32 @param {string} account E-Mail-Adresse */
export function otpauthUri(secretB32, account) {
  const label = `${encodeURIComponent(ISSUER)}:${encodeURIComponent(account)}`;
  return `otpauth://totp/${label}?secret=${secretB32}&issuer=${encodeURIComponent(ISSUER)}&algorithm=SHA1&digits=${DIGITS}&period=${PERIOD}`;
}
/** QR-Code als SVG (eine Pfad-Form, Ruhezone 4 Module); Text nur ASCII (otpauth-Adresse ist prozentkodiert) @param {string} text */
export function qrSvg(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount(), m = 4, size = n + 2 * m;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="220" height="220" shape-rendering="crispEdges" role="img" aria-label="QR-Code für die Authenticator-App"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
