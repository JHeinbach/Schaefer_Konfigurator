// @ts-check
/* =====================================================================
   Geteilte Warenkörbe (Kleiderspind-Konfigurator, ohne Konto)
   ---------------------------------------------------------------------
   Ein Warenkorb liegt unter einem Schlüssel, den man erzeugen lässt (z. B. „K7QM-4TZP-9WXC“, 60 Bit) oder selbst ausdenkt.
   Gespeichert wird nur der SHA-256 des Schlüssels. Wer ihn kennt, kann den Warenkorb öffnen und ändern – auf jedem Gerät,
   auch der Vertrieb im Gespräch. Anfragen entstehen daraus nicht (dafür braucht es Kontaktdaten, POST /api/anfrage).
   Selbst ausgedachte Schlüssel: Mindestanforderung Stufe 1. Ist ein Schlüssel schon vergeben, sagt der Server das nicht,
   sondern verlangt einen stärkeren (nächste Stufe) – mit derselben Meldung wie bei einem zu schwachen Schlüssel.
   Inhalt
     1. Schlüssel (Form, Stufen, Hash, Erzeugen)  2. Positionen prüfen  3. Anlegen, Öffnen, Speichern
   ===================================================================== */
import crypto from 'node:crypto';
import { q } from '../db.js';
import { HttpError } from '../http.js';

/* ---------- 1. Schlüssel ---------- */
const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // ohne 0/O, 1/I – gut abzulesen und abzuschreiben
const ERZEUGT = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
export const MAX_POSITIONEN = 12;
/** Anforderungen je Stufe (selbst ausgedachte Schlüssel) */
export const STUFEN = [
  null,
  { min: 8, text: 'mindestens 8 Zeichen mit Buchstaben und Zahl' },
  { min: 10, text: 'mindestens 10 Zeichen mit Groß- und Kleinbuchstaben, Zahl und Sonderzeichen' },
  { min: 14, text: 'mindestens 14 Zeichen mit Groß- und Kleinbuchstaben, Zahl und Sonderzeichen' },
  { min: 18, text: 'mindestens 18 Zeichen mit Groß- und Kleinbuchstaben, Zahl und Sonderzeichen' },
];
/** Schlüssel vereinheitlichen: Ränder weg; ein erzeugter Schlüssel darf klein, mit Leerzeichen oder ohne Striche eingegeben werden
    @param {unknown} roh */
export function normal(roh) {
  const s = String(roh ?? '').trim().replace(/\s+/g, ' ');
  const kompakt = s.toUpperCase().replace(/[\s-]/g, '');
  if (/^[A-HJ-NP-Z2-9]{12}$/.test(kompakt)) return `${kompakt.slice(0, 4)}-${kompakt.slice(4, 8)}-${kompakt.slice(8)}`;
  return s;
}
/** Höchste erfüllte Stufe (0 = zu schwach) @param {string} s */
export function stufe(s) {
  if (ERZEUGT.test(s)) return 9;
  const buchstabe = /\p{L}/u.test(s), zahl = /\d/.test(s), gross = /\p{Lu}/u.test(s), klein = /\p{Ll}/u.test(s), sonder = /[^\p{L}\d]/u.test(s);
  let n = 0;
  if (s.length >= 8 && buchstabe && zahl) n = 1;
  if (n && gross && klein && sonder) for (const k of [2, 3, 4]) if (s.length >= /** @type {any} */ (STUFEN[k]).min) n = k;
  return n;
}
const hash = (/** @type {string} */ s) => crypto.createHash('sha256').update('skl-warenkorb|' + s).digest('hex');
export function erzeugen() {
  const b = crypto.randomBytes(12); let s = '';
  for (let i = 0; i < 12; i++) s += ZEICHEN[b[i] % 32] + (i === 3 || i === 7 ? '-' : '');
  return s;
}
const schwach = (/** @type {number} */ n) => new HttpError(400, 'Dieser Schlüssel ist zu leicht zu erraten.',
  { code: 'schluessel_schwach', hinweis: `Bitte einen anderen wählen: ${/** @type {any} */ (STUFEN[Math.min(n, 4)]).text}.`, details: { stufe: Math.min(n, 4) } });
const fehlt = () => new HttpError(404, 'Zu diesem Schlüssel gibt es keinen Warenkorb.', { code: 'warenkorb_fehlt', hinweis: 'Bitte den Schlüssel genau so eingeben, wie er angelegt wurde (Groß- und Kleinschreibung zählt).' });

/* ---------- 2. Positionen ---------- */
const text = (/** @type {unknown} */ v, /** @type {number} */ n) => String(v ?? '').slice(0, n);
/** Positionen des Warenkorbs (warenkorb.js) prüfen und kürzen – fremde Felder fallen weg @param {unknown} roh */
export function positionen(roh) {
  if (!Array.isArray(roh)) throw new HttpError(400, 'Ungültiger Warenkorb.', { code: 'warenkorb_ungueltig', hinweis: 'Bitte die Seite neu laden.' });
  if (roh.length > MAX_POSITIONEN) throw new HttpError(400, `Höchstens ${MAX_POSITIONEN} Ausführungen je Warenkorb.`, { code: 'warenkorb_voll', hinweis: 'Bitte zuerst einen Teil anfragen.' });
  return roh.map(p => {
    if (!p || typeof p !== 'object' || !p.zustand || typeof p.zustand !== 'object' || Array.isArray(p.zustand)) throw new HttpError(400, 'Ungültige Position im Warenkorb.', { code: 'warenkorb_ungueltig', hinweis: 'Bitte die Seite neu laden.' });
    /** @type {Record<string, string>} */ const zustand = {};
    for (const [k, v] of Object.entries(p.zustand).slice(0, 80)) if (/^[_a-z0-9-]{1,40}$/i.test(k)) zustand[k] = text(v, 4000);
    const bild = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(p.bild || '')) && String(p.bild).length <= 160000 ? String(p.bild) : '';
    return { id: text(p.id, 64), zustand, titel: text(p.titel, 200), kurz: text(p.kurz, 600), code: text(p.code, 80), typ: text(p.typ, 160),
      hinweis: text(p.hinweis, 3000), bild, menge: Math.max(1, Math.min(999, Math.round(Number(p.menge)) || 1)), zeit: Number(p.zeit) || Date.now() };
  });
}

/* ---------- 3. Anlegen, Öffnen, Speichern ---------- */
/** @param {any} r */
const dto = r => ({ nummer: r.number, version: r.version, positionen: r.items || [] });
/** Neuer Warenkorb. schluessel leer: einer wird erzeugt (und zurückgegeben). @param {{ schluessel?: unknown, positionen: unknown }} b */
export async function anlegen(b) {
  const liste = positionen(b.positionen ?? []);
  const eigen = String(b.schluessel ?? '').trim() !== '';
  for (let versuch = 0; versuch < 5; versuch++) {
    const s = eigen ? normal(b.schluessel) : erzeugen();
    if (s.length > 64) throw new HttpError(400, 'Der Schlüssel ist zu lang.', { code: 'schluessel_lang', hinweis: 'Höchstens 64 Zeichen.' });
    const n = stufe(s);
    if (eigen && n < 1) throw schwach(1);
    const r = await q.one(`INSERT INTO shared_carts(id, key_hash, items) VALUES ($1, $2, $3::jsonb) ON CONFLICT (key_hash) DO NOTHING RETURNING *`,
      crypto.randomUUID(), hash(s), JSON.stringify(liste));
    if (r) return { ...dto(r), schluessel: s };
    // vergeben: nicht verraten – einen stärkeren Schlüssel verlangen (erzeugte Schlüssel: einfach neu würfeln)
    if (eigen) throw schwach(n >= 4 ? 4 : n + 1);
  }
  throw new HttpError(503, 'Der Warenkorb konnte gerade nicht angelegt werden.', { code: 'warenkorb_fehler', hinweis: 'Bitte gleich noch einmal versuchen.' });
}
/** @param {unknown} schluessel */
export async function oeffnen(schluessel) {
  const s = normal(schluessel);
  if (!s || s.length > 64) throw fehlt();
  const r = await q.one('UPDATE shared_carts SET opened_at = now() WHERE key_hash = $1 RETURNING *', hash(s));
  if (!r) throw fehlt();
  return { ...dto(r), schluessel: s };
}
/** Positionen ersetzen (der zuletzt gespeicherte Stand gilt) @param {unknown} schluessel @param {unknown} roh */
export async function speichern(schluessel, roh) {
  const s = normal(schluessel), liste = positionen(roh);
  if (!s || s.length > 64) throw fehlt();
  const r = await q.one('UPDATE shared_carts SET items = $2::jsonb, version = version + 1, updated_at = now(), opened_at = now() WHERE key_hash = $1 RETURNING *', hash(s), JSON.stringify(liste));
  if (!r) throw fehlt();
  return dto(r);
}
