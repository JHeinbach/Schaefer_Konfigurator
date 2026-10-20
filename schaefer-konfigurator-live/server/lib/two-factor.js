/* =====================================================================
   SCHÄFER Konfigurator Live – Zwei-Faktor-Anmeldung für Mitarbeiter (Ablauf)
   ---------------------------------------------------------------------
   Inhalt
     1. Einstellungen: Schlüssel vorhanden? Pflicht für die Rolle? (TOTP_SCHLUESSEL, ZWEI_FAKTOR_PFLICHT)
     2. Zweiter Anmeldeschritt: nach korrektem Passwort ein kurzlebiges Cookie (10 Minuten) statt einer Sitzung
     3. Einrichten: Geheimnis + QR-Code erzeugen, mit erstem Code bestätigen → Wiederherstellungscodes
     4. Code prüfen: App-Code (jeder genau einmal) oder Wiederherstellungscode (genau einmal)
     5. Zustand, neue Wiederherstellungscodes, Abschalten/Zurücksetzen

   Ablauf der Anmeldung (server/api/auth.js):
     Passwort richtig → Zwei-Faktor eingerichtet?  ja → Schritt „code“ (Code eingeben)
                                                   nein, aber Pflicht für die Rolle → Schritt „einrichten“
                                                   nein → Sitzung wie bisher
   Erst nach dem zweiten Schritt entsteht eine Sitzung. Alle Codeprüfungen laufen über die atomare Drossel
   (takeAttempt in server/lib/auth.js) – das zählen die Routen. Gespeichert wird über server/lib/data/mfaService.js.
   Ohne gültigen Schlüssel wird nichts geprüft und nichts eingerichtet (lieber gesperrt als ungeschützt).
   ===================================================================== */
import crypto from 'node:crypto';
import { HttpError, parseCookies } from './http.js';
import { config } from './config.js';
import { ROLE } from './data/codes.js';
import * as mfa from './data/mfaService.js';
import { newSecret, encryptSecret, decryptSecret, matchStep, normTotp, normRecovery, hashRecovery, newRecoveryCodes, otpauthUri, qrSvg, MIN_KEY, ISSUER } from './totp.js';

const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('hex');

/* ---------------------------------------------------------------------
   1. Einstellungen
   --------------------------------------------------------------------- */
export const keyReady = () => config.totp.key.length >= MIN_KEY;
function needKey() {
  if (!keyReady()) throw new HttpError(503, 'Die Zwei-Faktor-Anmeldung ist auf dem Server noch nicht eingerichtet.', { hinweis: 'Die Verwaltung muss in Vercel die Variable TOTP_SCHLUESSEL setzen (mindestens 32 Zeichen, z. B. „openssl rand -base64 48“) und neu veröffentlichen.', code: 'zwei_faktor_schluessel' });
}
const keyWrong = () => new HttpError(503, 'Das Zwei-Faktor-Geheimnis lässt sich nicht lesen.', { hinweis: 'Wahrscheinlich wurde TOTP_SCHLUESSEL geändert. Die Verwaltung kann Ihre Zwei-Faktor-Anmeldung zurücksetzen; danach bitte neu einrichten.', code: 'zwei_faktor_schluessel_falsch' });
/** Ist Zwei-Faktor für diese Rolle Pflicht? @param {string} role API-Code (admin, vertrieb …) */
export const requiredFor = role => config.totp.required.includes('alle') || config.totp.required.includes(role);

/* ---------------------------------------------------------------------
   2. Zweiter Anmeldeschritt
   --------------------------------------------------------------------- */
const CHALLENGE_MIN = 10;
export const challengeCookieName = () => (config.secure ? '__Host-skl_2fa' : 'skl_2fa');
const cookieAttrs = maxAge => `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${config.secure ? '; Secure' : ''}`;
/** Cookie anhängen, ohne andere (z. B. das Sitzungs-Cookie derselben Antwort) zu überschreiben */
function addCookie(res, c) {
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', [...(prev === undefined ? [] : [].concat(prev)), c]);
}
const expired = () => new HttpError(401, 'Die Anmeldung ist abgelaufen.', { hinweis: `Bitte noch einmal mit E-Mail-Adresse und Passwort anmelden. Der zweite Schritt muss innerhalb von ${CHALLENGE_MIN} Minuten erfolgen.`, code: 'zwei_faktor_abgelaufen' });

/**
 * Nach korrektem Passwort: Welcher zweite Schritt ist nötig?
 * @param {{ id: string, role: string }} profile Datenbankzeile (role als DB-Code)
 * @returns {Promise<'code' | 'einrichten' | null>}
 */
export async function secondStep(profile) {
  if (await mfa.isConfirmed(profile.id)) { needKey(); return 'code'; }
  if (requiredFor(ROLE.api(profile.role))) { needKey(); return 'einrichten'; }
  return null;
}
/** @param {'code' | 'einrichten'} step */
export async function openChallenge(req, res, profileId, step, ip) {
  const token = crypto.randomBytes(32).toString('base64url');
  await mfa.createChallenge({ idHash: sha256(token), profileId, purpose: step === 'code' ? 'LOGIN' : 'SETUP', expiresAt: new Date(Date.now() + CHALLENGE_MIN * 60e3), ip });
  addCookie(res, `${challengeCookieName()}=${token}; ${cookieAttrs(CHALLENGE_MIN * 60)}`);
}
/** Offenen Schritt aus dem Cookie lesen (sonst 401 „abgelaufen“) @param {'code' | 'einrichten'} step */
export async function readChallenge(req, step) {
  const t = parseCookies(req)[challengeCookieName()];
  if (!t || t.length > 100) throw expired();
  const idHash = sha256(t);
  const c = await mfa.readChallenge(idHash);
  if (!c || c.purpose !== (step === 'code' ? 'LOGIN' : 'SETUP')) throw expired();
  return { profileId: c.profileId, idHash };
}
export const clearChallengeCookie = res => addCookie(res, `${challengeCookieName()}=; ${cookieAttrs(0)}`);
/** Schritt beenden (nach Erfolg): Eintrag löschen, Cookie entfernen @param {{ idHash: string }} ch */
export async function closeChallenge(res, ch) {
  await mfa.deleteChallenge(ch.idHash);
  clearChallengeCookie(res);
}

/* ---------------------------------------------------------------------
   3. Einrichten
   --------------------------------------------------------------------- */
const wrongCode = (recovery = true) => new HttpError(401, 'Der Code stimmt nicht.', { hinweis: `Bitte den aktuellen 6-stelligen Code aus der Authenticator-App eingeben (er wechselt alle 30 Sekunden)${recovery ? ' oder einen Wiederherstellungscode' : ''}. Stimmt die Uhrzeit am Handy?`, code: 'code_falsch' });
const reused = () => new HttpError(401, 'Dieser Code wurde bereits verwendet.', { hinweis: 'Jeder Code gilt nur einmal. Bitte warten, bis die App einen neuen Code anzeigt (spätestens nach 30 Sekunden).', code: 'code_verwendet' });
const notActive = () => new HttpError(409, 'Die Zwei-Faktor-Anmeldung ist für dieses Konto nicht eingerichtet.', { hinweis: 'Bitte die Seite neu laden.', code: 'zwei_faktor_aus' });

/**
 * Neues Geheimnis anlegen (ersetzt eine nicht abgeschlossene Einrichtung) und als QR-Code ausgeben.
 * @param {{ id: string, email: string }} profile
 */
export async function beginSetup(profile) {
  needKey();
  const secret = newSecret();
  if (!(await mfa.begin(profile.id, encryptSecret(config.totp.key, secret, profile.id)))) {
    throw new HttpError(409, 'Die Zwei-Faktor-Anmeldung ist für dieses Konto bereits eingerichtet.', { hinweis: 'Zum Wechsel des Handys zuerst abschalten (oder von der Verwaltung zurücksetzen lassen) und dann neu einrichten.', code: 'zwei_faktor_aktiv' });
  }
  const uri = otpauthUri(secret, profile.email);
  return { qr: qrSvg(uri), geheimnis: secret.match(/.{1,4}/g).join(' '), adresse: uri, aussteller: ISSUER, konto: profile.email };
}
/**
 * Einrichtung mit dem ersten Code bestätigen. Liefert die Wiederherstellungscodes (nur jetzt im Klartext).
 * @param {string} profileId @param {unknown} code @returns {Promise<string[]>}
 */
export async function confirmSetup(profileId, code) {
  needKey();
  const st = await mfa.read(profileId);
  if (!st || st.confirmedAt) throw new HttpError(409, 'Es läuft keine Einrichtung.', { hinweis: 'Bitte die Einrichtung neu beginnen, damit ein QR-Code erzeugt wird.', code: 'zwei_faktor_nicht_begonnen' });
  const secret = decryptSecret(config.totp.key, st.secretEnc, profileId);
  if (!secret) throw keyWrong();
  const step = matchStep(secret, code);
  if (step === null) throw wrongCode(false);
  const codes = newRecoveryCodes();
  if (!(await mfa.confirm(profileId, step, codes.map(c => hashRecovery(config.totp.key, profileId, /** @type {string} */ (normRecovery(c))))))) throw reused();
  return codes;
}

/* ---------------------------------------------------------------------
   4. Code prüfen
   --------------------------------------------------------------------- */
/**
 * App-Code (6 Ziffern) oder Wiederherstellungscode prüfen und verbrauchen.
 * @param {string} profileId @param {unknown} input @param {{ recovery?: boolean }} [opt]
 * @returns {Promise<{ art: 'app' } | { art: 'wiederherstellung', rest: number }>}
 */
export async function verifyCode(profileId, input, { recovery = true } = {}) {
  needKey();
  const st = await mfa.read(profileId);
  if (!st || !st.confirmedAt) throw notActive();
  if (normTotp(input)) {
    const secret = decryptSecret(config.totp.key, st.secretEnc, profileId);
    if (!secret) throw keyWrong();
    const step = matchStep(secret, input);
    if (step === null) throw wrongCode(recovery);
    if (!(await mfa.useStep(profileId, step))) throw reused();
    return { art: 'app' };
  }
  const rc = recovery ? normRecovery(input) : null;
  if (rc && await mfa.useRecoveryCode(profileId, hashRecovery(config.totp.key, profileId, rc))) return { art: 'wiederherstellung', rest: Math.max(0, st.recoveryLeft - 1) };
  throw wrongCode(recovery);
}

/* ---------------------------------------------------------------------
   5. Zustand und Verwaltung
   --------------------------------------------------------------------- */
/** @param {{ id: string, role: string }} user angemeldete Person (role als API-Code) */
export async function status(user) {
  const st = await mfa.read(user.id);
  const aktiv = !!(st && st.confirmedAt);
  return { aktiv, seit: aktiv && st ? st.confirmedAt : null, restCodes: aktiv && st ? st.recoveryLeft : 0, pflicht: requiredFor(user.role), verfuegbar: keyReady() };
}
/** Neue Wiederherstellungscodes (alte werden ungültig) @param {string} profileId @returns {Promise<string[]>} */
export async function renewRecoveryCodes(profileId) {
  needKey();
  const codes = newRecoveryCodes();
  await mfa.replaceRecoveryCodes(profileId, codes.map(c => hashRecovery(config.totp.key, profileId, /** @type {string} */ (normRecovery(c)))));
  return codes;
}
/** Zwei-Faktor entfernen (selbst abschalten oder durch die Verwaltung zurücksetzen) @param {string} profileId */
export const removeTwoFactor = profileId => mfa.remove(profileId);
