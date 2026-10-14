/* =====================================================================
   SCHÄFER Konfigurator Live – Zugangsschutz-Token („Gate“)
   ---------------------------------------------------------------------
   Inhalt
     1. Cookie-Namen
     2. Token erzeugen   createGateToken(secret, days)
     3. Token prüfen     verifyGateToken(secret, token)

   Läuft unverändert in der Vercel Routing Middleware (Web Crypto) und im
   Node-Server. Das Token ist eine HMAC-SHA-256-Signatur über das Ablaufdatum:
   ohne den geheimen Schlüssel (ZUGANG_SCHLUESSEL) nicht fälschbar; das
   Entwicklerpasswort selbst steht nie im Cookie. Schlüsselwechsel macht alle
   ausgegebenen Zugänge sofort ungültig.
   ===================================================================== */

/* 1. Cookie-Namen: __Host- erzwingt HTTPS, Pfad / und keine Domain-Angabe */
export const GATE_COOKIE_SECURE = '__Host-skl_zugang';
export const GATE_COOKIE_LOCAL = 'skl_zugang';

const enc = new TextEncoder();
const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const keyFor = secret => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const message = exp => enc.encode(`skl-zugang|v1|${exp}`);

/* 2. Token erzeugen: „v1.<Ablauf in Sekunden>.<Signatur>“ */
export async function createGateToken(secret, days = 7) {
  const exp = Math.floor(Date.now() / 1000) + Math.round(days * 86400);
  const sig = await crypto.subtle.sign('HMAC', await keyFor(secret), message(exp));
  return `v1.${exp}.${b64u(sig)}`;
}

/* 3. Token prüfen: Format, Ablauf, Signatur (crypto.subtle.verify vergleicht in konstanter Zeit) */
export async function verifyGateToken(secret, token) {
  if (!secret || typeof token !== 'string' || token.length > 200) return false;
  const m = /^v1\.(\d{9,11})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!m) return false;
  const exp = Number(m[1]);
  if (exp < Date.now() / 1000) return false;
  const sig = unb64u(m[2]);
  if (b64u(sig) !== m[2]) return false;   // nur die eindeutige Schreibweise (keine abweichenden Füllbits im letzten Zeichen)
  try { return await crypto.subtle.verify('HMAC', await keyFor(secret), sig, message(exp)); }
  catch { return false; }
}

/** Token aus der Cookie-Kopfzeile lesen (beide Namen werden akzeptiert) */
export function gateTokenFromCookieHeader(header) {
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (k === GATE_COOKIE_SECURE || k === GATE_COOKIE_LOCAL) return part.slice(i + 1).trim();
  }
  return '';
}
