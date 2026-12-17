/* =====================================================================
   Geteilter Warenkorb: mit einem Schlüssel auf jedem Gerät öffnen, ohne Konto
   ---------------------------------------------------------------------
   Der Schlüssel (erzeugt, 60 Bit, oder selbst ausgedacht mit Mindeststärke) ist nur als Hash gespeichert. Wer ihn kennt,
   kann den Warenkorb lesen und ändern – er ist das einzige Geheimnis, deshalb gelten für selbst ausgedachte Schlüssel Mindeststufen.
   Inhalt: 1. Schlüssel  2. Positionen prüfen  3. anlegen(), oeffnen(), speichern()
   ===================================================================== */
// Aufgerufen von: server/api.js (/api/warenkorb/anlegen|oeffnen|speichern, gedrosselt dort).
import crypto from 'node:crypto';
import { q } from './db.js';
import { HttpError } from './http.js';

/* ---------- 1. Schlüssel ---------- */
// 32 Zeichen → 5 Bit je Zeichen; 12 Zeichen = 60 Bit. Bei 32 Zeichen ist b % 32 gleichverteilt (kein Modulo-Versatz).
const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // ohne 0/O, 1/I – gut abzulesen und abzuschreiben
// Form eines erzeugten Schlüssels: XXXX-XXXX-XXXX
const ERZEUGT = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
// Höchstens 12 Ausführungen je Warenkorb; gleich MAX_POSITIONEN in server/anfragen.js (ein Warenkorb wird als eine Anfrage gesendet).
const MAX_POSITIONEN = 12;
/** Anforderungen je Stufe (selbst ausgedachte Schlüssel) */
/* Ist ein selbst ausgedachter Schlüssel schon vergeben, wird die nächste Stufe verlangt (verrät nicht, dass es ihn gibt).
   Stufe 9 = erzeugter Schlüssel. Strenger: min erhöhen; der Text muss zur Prüfung in stufe() passen. */
const STUFEN = [
  null,
  { min: 10, text: 'mindestens 10 Zeichen mit Buchstaben und Zahl' },
  { min: 10, text: 'mindestens 10 Zeichen mit Groß- und Kleinbuchstaben, Zahl und Sonderzeichen' },
  { min: 14, text: 'mindestens 14 Zeichen mit Groß- und Kleinbuchstaben, Zahl und Sonderzeichen' },
  { min: 18, text: 'mindestens 18 Zeichen mit Groß- und Kleinbuchstaben, Zahl und Sonderzeichen' },
];
/** Schlüssel vereinheitlichen: Ränder weg; ein erzeugter Schlüssel darf klein, mit Leerzeichen oder ohne Striche eingegeben werden
    @param {unknown} roh */
function normal(roh) {
  const s = String(roh ?? '').trim().replace(/\s+/g, ' ');
  const kompakt = s.toUpperCase().replace(/[\s-]/g, '');
  if (/^[A-HJ-NP-Z2-9]{12}$/.test(kompakt)) return `${kompakt.slice(0, 4)}-${kompakt.slice(4, 8)}-${kompakt.slice(8)}`;
  return s;
}
/** Höchste erfüllte Stufe (0 = zu schwach) @param {string} s */
function stufe(s) {
  if (ERZEUGT.test(s)) return 9;
  const buchstabe = /\p{L}/u.test(s), zahl = /\d/.test(s), gross = /\p{Lu}/u.test(s), klein = /\p{Ll}/u.test(s), sonder = /[^\p{L}\d]/u.test(s);
  let n = 0;
  if (s.length >= /** @type {any} */ (STUFEN[1]).min && buchstabe && zahl) n = 1;
  if (n && gross && klein && sonder) for (const k of [2, 3, 4]) if (s.length >= /** @type {any} */ (STUFEN[k]).min) n = k;
  return n;
}
// Fester Vorsatz vor dem Hash: darf sich nie ändern, sonst lassen sich gespeicherte Warenkörbe nicht mehr öffnen
const hash = (/** @type {string} */ s) => crypto.createHash('sha256').update('skl-warenkorb|' + s).digest('hex');
// Neuer zufälliger Schlüssel XXXX-XXXX-XXXX aus ZEICHEN
function erzeugen() {
  const b = crypto.randomBytes(12); let s = '';
  for (let i = 0; i < 12; i++) s += ZEICHEN[b[i] % 32] + (i === 3 || i === 7 ? '-' : '');
  return s;
}
// Fehler 400 mit der Anforderung der verlangten Stufe (1–4)
const schwach = (/** @type {number} */ n) => new HttpError(400, 'Dieser Schlüssel ist zu leicht zu erraten.',
  { code: 'schluessel_schwach', hinweis: `Bitte einen anderen wählen: ${/** @type {any} */ (STUFEN[Math.min(n, 4)]).text}.`, details: { stufe: Math.min(n, 4) } });
// Fehler 404 „kein Warenkorb zu diesem Schlüssel“ (verrät nicht, ob es ihn gab)
const fehlt = () => new HttpError(404, 'Zu diesem Schlüssel gibt es keinen Warenkorb.', { code: 'warenkorb_fehlt', hinweis: 'Bitte den Schlüssel genau so eingeben, wie er angelegt wurde (Groß- und Kleinschreibung zählt).' });

/* ---------- 2. Positionen ---------- */
// Text auf n Zeichen kürzen
const text = (/** @type {unknown} */ v, /** @type {number} */ n) => String(v ?? '').slice(0, n);
/** Positionen aus dem Browser prüfen und kürzen – fremde Felder fallen weg @param {unknown} roh */
function positionen(roh) {
  if (!Array.isArray(roh)) throw new HttpError(400, 'Ungültiger Warenkorb.', { code: 'warenkorb_ungueltig', hinweis: 'Bitte die Seite neu laden.' });
  if (roh.length > MAX_POSITIONEN) throw new HttpError(400, `Höchstens ${MAX_POSITIONEN} Ausführungen je Warenkorb.`, { code: 'warenkorb_voll', hinweis: 'Bitte zuerst einen Teil anfragen.' });
  return roh.map(p => {
    if (!p || typeof p !== 'object' || !p.zustand || typeof p.zustand !== 'object' || Array.isArray(p.zustand)) throw new HttpError(400, 'Ungültige Position im Warenkorb.', { code: 'warenkorb_ungueltig', hinweis: 'Bitte die Seite neu laden.' });
    /** @type {Record<string, string>} */ const zustand = {};
    // Zustand: höchstens 80 Merkmale, Kennung 1–40 Zeichen, Wert 4000 Zeichen. Bild bis 160 000 Zeichen (≈ 120 KB), Menge 1–999.
    for (const [k, v] of Object.entries(p.zustand).slice(0, 80)) if (/^[_a-z0-9-]{1,40}$/i.test(k)) zustand[k] = text(v, 4000);
    const bild = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(p.bild || '')) && String(p.bild).length <= 160000 ? String(p.bild) : '';
    return { id: text(p.id, 64), zustand, adresse: text(p.adresse, 60), titel: text(p.titel, 200), kurz: text(p.kurz, 600), code: text(p.code, 80), typ: text(p.typ, 160),
      hinweis: text(p.hinweis, 3000), bild, menge: Math.max(1, Math.min(999, Math.round(Number(p.menge)) || 1)), zeit: Number(p.zeit) || Date.now() };
  });
}

/* ---------- 3. Anlegen, Öffnen, Speichern ---------- */
/** @param {any} r */
// Antwort ohne Hash
const dto = r => ({ nummer: r.nummer, positionen: r.positionen || [] });
/** Neuer Warenkorb. schluessel leer: einer wird erzeugt (und zurückgegeben). @param {{ schluessel?: unknown, positionen: unknown }} b */
export async function anlegen(b) {
  const liste = positionen(b.positionen ?? []);
  const eigen = String(b.schluessel ?? '').trim() !== '';
  // Erzeugte Schlüssel: bis zu 5 Versuche, falls einer schon vergeben ist (bei 60 Bit praktisch nie)
  for (let versuch = 0; versuch < 5; versuch++) {
    const s = eigen ? normal(b.schluessel) : erzeugen();
    if (s.length > 64) throw new HttpError(400, 'Der Schlüssel ist zu lang.', { code: 'schluessel_lang', hinweis: 'Höchstens 64 Zeichen.' });
    const n = stufe(s);
    if (eigen && n < 1) throw schwach(1);
    const r = await q.eine('INSERT INTO warenkoerbe(hash, positionen) VALUES ($1, $2::jsonb) ON CONFLICT (hash) DO NOTHING RETURNING *', hash(s), JSON.stringify(liste));
    if (r) return { ...dto(r), schluessel: s };
    // vergeben: nicht verraten – einen stärkeren Schlüssel verlangen (erzeugte Schlüssel: einfach neu würfeln)
    if (eigen) throw schwach(n >= 4 ? 4 : n + 1);
  }
  throw new HttpError(503, 'Der Warenkorb konnte gerade nicht angelegt werden.', { code: 'warenkorb_fehler', hinweis: 'Bitte gleich noch einmal versuchen.' });
}
/** @param {unknown} schluessel */
// Warenkorb zum Schlüssel oder 404 (zählt in api.js als Fehlversuch)
export async function oeffnen(schluessel) {
  const s = normal(schluessel);
  if (!s || s.length > 64) throw fehlt();
  const r = await q.eine('SELECT * FROM warenkoerbe WHERE hash = $1', hash(s));
  if (!r) throw fehlt();
  return { ...dto(r), schluessel: s };
}
/** Positionen ersetzen (der zuletzt gespeicherte Stand gilt) @param {unknown} schluessel @param {unknown} roh */
export async function speichern(schluessel, roh) {
  const s = normal(schluessel), liste = positionen(roh);
  if (!s || s.length > 64) throw fehlt();
  const r = await q.eine('UPDATE warenkoerbe SET positionen = $2::jsonb, geaendert = now() WHERE hash = $1 RETURNING *', hash(s), JSON.stringify(liste));
  if (!r) throw fehlt();
  return dto(r);
}
