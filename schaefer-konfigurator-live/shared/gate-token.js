/* =====================================================================
   SCHÄFER Konfigurator Live – Zugangsschutz-Token („Gate“)
   ---------------------------------------------------------------------
   Inhalt
     1. Cookie-Namen
     2. Token erzeugen   createGateToken(secret, days)            – Entwicklerpasswort (v1)
                         createCodeGateToken(secret, codeId, min) – Einmal-Zugangscode (v2)
     3. Token prüfen     readGateToken / verifyGateToken(secret, token, maxTage)
     4. Gültigkeitsdauer gateDays(ZUGANG_TAGE) – Standard 3 Tage, höchstens 7 (Middleware und Server gleich)

   Läuft unverändert in der Vercel Routing Middleware (Web Crypto) und im
   Node-Server. Das Token ist eine HMAC-SHA-256-Signatur über das Ablaufdatum:
   ohne den geheimen Schlüssel (ZUGANG_SCHLUESSEL) nicht fälschbar; das
   Entwicklerpasswort selbst steht nie im Cookie. Schlüsselwechsel macht alle
   ausgegebenen Zugänge sofort ungültig.
   Zugänge über Einmal-Codes (v2) tragen zusätzlich die Nummer des Codes; der
   Server prüft damit bei jeder Schnittstelle, ob der Code inzwischen widerrufen
   wurde. Die Middleware prüft nur Signatur und Ablauf (ohne Datenbank).
   ===================================================================== */

/* 1. Cookie-Namen: __Host- erzwingt HTTPS, Pfad / und keine Domain-Angabe */
export const GATE_COOKIE_SECURE = '__Host-skl_zugang';
export const GATE_COOKIE_LOCAL = 'skl_zugang';

/** Mindestlänge von ZUGANG_SCHLUESSEL in Zeichen (Middleware und Server gleich) */
export const GATE_MIN_KEY = 8;

const enc = new TextEncoder();
const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const keyFor = secret => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const message = (exp, codeId, nonce) => enc.encode(nonce ? `skl-zugang|v3|${exp}|${nonce}` : codeId ? `skl-zugang|v2|${exp}|${codeId}` : `skl-zugang|v1|${exp}`);

/* 2. Token erzeugen: „v1.<Ablauf in Sekunden>.<Signatur>“ bzw. „v2.<Ablauf>.<Code-Nr.>.<Signatur>“ */
export async function createGateToken(secret, days = 7) {
  const exp = Math.floor(Date.now() / 1000) + Math.round(days * 86400);
  const nonce = b64u(crypto.getRandomValues(new Uint8Array(12)));
  const sig = await crypto.subtle.sign('HMAC', await keyFor(secret), message(exp, null, nonce));
  return `v3.${exp}.${nonce}.${b64u(sig)}`;
}
export async function createCodeGateToken(secret, codeId, minutes = 60) {
  const exp = Math.floor(Date.now() / 1000) + Math.round(minutes * 60);
  const id = Math.trunc(Number(codeId));
  const sig = await crypto.subtle.sign('HMAC', await keyFor(secret), message(exp, id));
  return `v2.${exp}.${id}.${b64u(sig)}`;
}

/* 3. Token prüfen: Format, Signatur (crypto.subtle.verify vergleicht in konstanter Zeit), Ablauf.
   readGateToken liefert { exp, codeId, abgelaufen } bei gültiger Signatur, sonst null.
   maxDays: Passwort-Zugänge mit späterem Ablauf als jetzt + maxDays (+ 5 Minuten Uhrenspiel) gelten als abgelaufen. */
export async function readGateToken(secret, token, maxDays = 0) {
  if (!secret || typeof token !== 'string' || token.length > 200) return null;
  const v3 = /^v3\.(\d{9,11})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{43})$/.exec(token);
  const m = v3 || /^v1\.(\d{9,11})\.([A-Za-z0-9_-]{43})$/.exec(token) || /^v2\.(\d{9,11})\.([1-9]\d{0,9})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!m) return null;
  const exp = Number(m[1]);
  const codeId = !v3 && m.length === 4 ? Number(m[2]) : null;
  const sigText = m[m.length - 1];
  const sig = unb64u(sigText);
  if (b64u(sig) !== sigText) return null;   // nur die eindeutige Schreibweise (keine abweichenden Füllbits im letzten Zeichen)
  let ok = false;
  try { ok = await crypto.subtle.verify('HMAC', await keyFor(secret), sig, message(exp, codeId, v3?.[2])); } catch { ok = false; }
  const now = Date.now() / 1000;
  const zuLang = !codeId && maxDays > 0 && exp > now + maxDays * 86400 + 300;
  return ok ? { exp, codeId, abgelaufen: exp < now || zuLang } : null;
}
export async function verifyGateToken(secret, token, maxDays = 0) {
  const t = await readGateToken(secret, token, maxDays);
  return !!(t && !t.abgelaufen);
}

/* 4. Gültigkeitsdauer eines Passwort-Zugangs in Tagen aus ZUGANG_TAGE: Standard 3, erlaubt 1–7 */
export const gateDays = value => Math.max(1, Math.min(7, Math.round(Number(value) || 3)));

/** Token aus der Cookie-Kopfzeile lesen (beide Namen werden akzeptiert) */
export function gateTokenFromCookieHeader(header) {
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (k === GATE_COOKIE_SECURE || k === GATE_COOKIE_LOCAL) return part.slice(i + 1).trim();
  }
  return '';
}
