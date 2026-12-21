/* =====================================================================
   Anfragen: prüfen, neu rechnen, ablegen, weitergeben
   ---------------------------------------------------------------------
   Der Browser schickt nur die Auswahl. Merkmale, Codes und Stückliste rechnet der Server mit derselben Engine neu.
   Es gibt keine Datenbank und keinen E-Mail-Versand: Jede Anfrage liegt als JSON in DATEN/anfragen und geht an weitergeben()
   (Abschnitt 2). Dort schließt die Agentur ihren eigenen Versand an (E-Mails, Vorlagen, CRM …).
   Inhalt: 1. anlegen(body)  2. weitergeben(anfrage)
   ===================================================================== */
// Aufgerufen von: server/api.js (/api/anfrage).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fail } from './http.js';
import { zaehlen } from './drossel.js';
import { einstellungen as E } from './einstellungen.js';
import { daten, nummerFuer, KONTAKT } from './produkt.js';
import { evaluate, summarize, bomTotals } from '../gemeinsam/engine.js';

// MAX_POSITIONEN 12: höchstens so viele Ausführungen je Anfrage (Warenkorb, MAX in app/konfigurator/warenkorb.js)
const kurz = (v, n) => String(v ?? '').trim().slice(0, n), MAX_POSITIONEN = 12;
/** Einzeilige Angaben (Name, Firma …): ohne Zeilenumbrüche und Steuerzeichen – sie landen in Betreff, Anrede und Tabellen */
const zeile = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, n);
// Bild als data:-Adresse (JPEG/PNG/WebP) bis max Zeichen, sonst ''. Positionsbild 400 000, Zusatzbilder 300 000 Zeichen
const bildOk = (b, max) => (typeof b === 'string' && b.length <= max && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b) ? b : '');
// Vereinfachte Prüfung einer E-Mail-Adresse (lokaler Teil höchstens 64, ganze Adresse höchstens 160 Zeichen)
const emailOk = e => /^[A-Za-z0-9.!#$%&*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/.test(e) && e.length <= 160;
// Doppelt gesendete Anfragen (gleiche anfrageId + E-Mail) der letzten Stunden: Kennung → Antwort
const gesendet = new Map();

/* ---------- 1. Anlegen ---------- */
/**
 * Prüft die Anfrage, rechnet jede Position mit der Engine neu, legt sie ab und gibt sie weiter.
 * @param {object} b Inhalt aus dem Browser: kontakt, positionen [{ produkt, werte, menge, titel, hinweis, bild }], kommentar, bilder, anfrageId, einwilligung, website
 * @returns {Promise<{vorgang: string, nummer?: string, bestaetigung: boolean, vorgaenge: {vorgang: string}[]}>} bestaetigung = Kunde bekommt eine Bestätigung (aus weitergeben())
 */
export async function anlegen(b) {
  // „website“ ist ein unsichtbares Feld im Formular. Füllt es jemand aus, ist es ein Roboter: scheinbar Erfolg, nichts gesendet.
  if (kurz(b.website, 10)) return { vorgang: 'A00-00000', vorgaenge: [], bestaetigung: true };
  const k = b.kontakt || {}, kontakt = { name: zeile(k.name, 120), email: zeile(k.email, 160).toLowerCase(), unternehmen: zeile(k.unternehmen, 160), telefon: zeile(k.telefon, 60), plz: zeile(k.plz, 12), ort: zeile(k.ort, 120) };
  if (!kontakt.name) fail(400, 'Bitte Ihren Namen angeben.', { code: 'name_fehlt' });
  if (!emailOk(kontakt.email)) fail(400, 'Bitte eine gültige E-Mail-Adresse angeben.', { code: 'email_ungueltig' });
  if (b.einwilligung !== true) fail(400, 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.', { code: 'einwilligung_fehlt' });
  const roh = Array.isArray(b.positionen) ? b.positionen : [];
  if (!roh.length || roh.length > MAX_POSITIONEN) fail(400, `Eine Anfrage enthält 1 bis ${MAX_POSITIONEN} Ausführungen.`, { code: 'positionen' });
  const kennung = /^[\w-]{8,64}$/.test(String(b.anfrageId || '')) ? `${b.anfrageId}|${kontakt.email}` : null;
  if (kennung && gesendet.has(kennung)) return gesendet.get(kennung);   // doppelt gesendet
  // Harte Obergrenze für alle Absender zusammen (ANFRAGEN_PRO_TAG): schützt vor verteilten Fluten
  if (!zaehlen('anfragen-tag', E.grenzen.anfragen, 24 * 60)) fail(429, 'Gerade kommen ungewöhnlich viele Anfragen an.', { code: 'anfragen_grenze', hinweis: 'Bitte später erneut senden oder uns direkt anrufen.' });
  const def = daten(), positionen = [];
  for (const p of roh) {
    if (p?.produkt !== def.id) fail(404, 'Ein Produkt Ihrer Anfrage ist nicht mehr verfügbar.', { code: 'produkt_fehlt', hinweis: 'Bitte die Position aus dem Warenkorb entfernen.' });
    const werte = Object.fromEntries(def.characteristics.filter(c => ['string', 'number'].includes(typeof p.werte?.[c.id])).map(c => [c.id, String(p.werte[c.id]).slice(0, 200)]));
    // Menge 1–999 Stück; Merkmalswerte höchstens 200 Zeichen
    const ev = evaluate(def, werte), menge = Math.max(1, Math.min(999, Math.round(Number(p.menge)) || 1)), summe = bomTotals(ev.bom, menge);
    positionen.push({ produkt: def.id, name: def.name, beschreibung: kurz(def.description, 2000), titel: zeile(p.titel, 200) || def.name, menge, werte: ev.values, hinweis: kurz(p.hinweis, 3000), bild: bildOk(p.bild, 400000), code: nummerFuer(def, ev), typ: ev.numbers.typeKey || '', katalog: ev.numbers.isCatalogItem,
      merkmale: summarize(def, ev), stueckliste: ev.bom.lines.map(l => ({ rolle: l.role, gruppe: l.group, sap: l.sap || '', shop: l.shop || '', text: l.text || def.name, menge: (l.qty || 1) * menge })), nettoCent: summe.netCents });
  }
  // Nummer A<Jahr zweistellig>-<Monat Tag>-<4 Zeichen>, z. B. A26-1218-K7QM: ohne Zähler eindeutig genug und leicht am Telefon zu nennen
  const jetzt = new Date(), nr = `A${String(jetzt.getFullYear()).slice(2)}-${String(jetzt.getMonth() + 1).padStart(2, '0')}${String(jetzt.getDate()).padStart(2, '0')}-${[...crypto.randomBytes(4)].map(x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('')}`;
  const a = { nr, eingang: jetzt.toISOString(), status: 'neu', kontakt, positionen, kommentar: kurz(b.kommentar, 4000) };
  ablegen(a);
  // Zusatzbilder (Ansichten aus dem Konfigurator): höchstens 4
  const bilder = (Array.isArray(b.bilder) ? b.bilder : []).slice(0, 4).map(x => ({ titel: kurz(x?.titel, 60), bild: bildOk(x?.bild, 300000) })).filter(x => x.bild);
  let bestaetigung = false;
  try { bestaetigung = (await weitergeben(a, bilder)) === true; } catch (e) { console.error('Anfrage nicht weitergegeben', a.nr, e); }
  const antwort = { vorgang: a.nr, nummer: a.positionen[0].code, bestaetigung, vorgaenge: a.positionen.map((_, i) => ({ vorgang: a.positionen.length > 1 ? `${a.nr}-${i + 1}` : a.nr })) };
  if (kennung) { if (gesendet.size > 5000) gesendet.clear(); gesendet.set(kennung, antwort); }
  return antwort;
}
// Anfrage als JSON in DATEN/anfragen (ohne Bilder). Fehler nur ins Log, die Anfrage geht trotzdem an weitergeben().
function ablegen(a) {
  try {
    const o = path.join(E.daten, 'anfragen'); fs.mkdirSync(o, { recursive: true });
    fs.writeFileSync(path.join(o, `${a.nr}.json`), JSON.stringify({ ...a, positionen: a.positionen.map(({ bild, ...p }) => p) }, null, 1));
  } catch (e) { console.error('Kopie der Anfrage nicht gespeichert', a.nr, e.message); }
}

/* ---------- 2. Weitergeben ---------- */
/**
 * Hier schließt die Agentur ihren Versand an (E-Mail an Vertrieb und Kunde, eigene Vorlagen, CRM …). Bis dahin passiert nichts
 * außer der Ablage in DATEN/anfragen und einem Eintrag im Log.
 * @param {{ nr: string, eingang: string, kontakt: { name: string, email: string, unternehmen: string, telefon: string, plz: string, ort: string },
 *   positionen: Array<{ produkt: string, name: string, titel: string, menge: number, werte: object, hinweis: string, bild: string, code: string, typ: string,
 *   merkmale: Array<{ name: string, valueName: string }>, stueckliste: Array<{ sap: string, shop: string, text: string, menge: number }> }>, kommentar: string }} a
 *   bild: Ansicht der Ausführung als data:-Adresse (JPEG/PNG/WebP) oder ''; code: SCHÄFER-Code; typ: Typenschlüssel
 * @param {Array<{ titel: string, bild: string }>} bilder weitere Ansichten aus dem Konfigurator (data:-Adressen)
 * @returns {Promise<boolean>} true, wenn der Kunde eine Bestätigung bekommt – der Konfigurator zeigt dann „Bestätigung an …“.
 *   Fehler hier werden geloggt; der Kunde sieht trotzdem seine Vorgangsnummer. Ansprechpartner und Telefon: KONTAKT (server/produkt.js).
 */
async function weitergeben(a, bilder) {
  console.log(`Anfrage ${a.nr}: ${a.positionen.length} Ausführung(en) von ${a.kontakt.email} – abgelegt in ${path.join(E.daten, 'anfragen')} (${bilder.length} Ansichten, Kontakt ${KONTAKT.name})`);
  return false;
}
