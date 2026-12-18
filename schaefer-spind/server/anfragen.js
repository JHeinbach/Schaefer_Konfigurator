/* =====================================================================
   Anfragen: prüfen, E-Mails mit Angebotsunterlagen, Kopie als Datei
   ---------------------------------------------------------------------
   Der Browser schickt nur die Auswahl. Merkmale, Codes und Stückliste rechnet der Server mit derselben Engine neu.
   Es gibt keine Datenbank und keine Verwaltung: Die Anfrage geht per E-Mail an den Vertrieb (VERTRIEB_MAIL) mit PDF im Anhang,
   der Kunde bekommt eine Bestätigung. Zur Sicherheit liegt jede Anfrage zusätzlich als JSON in DATEN/anfragen.
   Inhalt: 1. anlegen(body)  2. E-Mails und PDF
   ===================================================================== */
// Aufgerufen von: server/api.js (/api/anfrage).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fail } from './http.js';
import { mailSenden } from './mail.js';
import { zaehlen } from './drossel.js';
import { einstellungen as E } from './einstellungen.js';
import { daten, nummerFuer, KONTAKT, PLATTFORM } from './produkt.js';
import { requestReceived, requestToSales } from './vorlagen/mail-vorlagen.js';
import { angebotPdf } from './vorlagen/pdf-angebot.js';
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
 * Prüft die Anfrage, rechnet jede Position mit der Engine neu, legt eine Kopie ab und verschickt die Mails.
 * @param {object} b Inhalt aus dem Browser: kontakt, positionen [{ produkt, werte, menge, titel, hinweis, bild }], kommentar, bilder, anfrageId, einwilligung, website
 * @returns {Promise<{vorgang: string, nummer?: string, bestaetigung: boolean, vorgaenge: {vorgang: string}[]}>} bestaetigung = Kunde hat eine Mail bekommen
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
  // Harte Obergrenze für alle Absender zusammen (ANFRAGEN_PRO_TAG): schützt Postfächer auch vor verteilten Fluten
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
  // Zusatzbilder (Ansichten aus dem Konfigurator): höchstens 4, nur bei einer einzigen Position im PDF
  a.mail_kunde = await mails(a, (Array.isArray(b.bilder) ? b.bilder : []).slice(0, 4).map(x => ({ titel: kurz(x?.titel, 60), bild: bildOk(x?.bild, 300000) })).filter(x => x.bild));
  const antwort = { vorgang: a.nr, nummer: a.positionen[0].code, bestaetigung: a.mail_kunde !== false, vorgaenge: a.positionen.map((_, i) => ({ vorgang: a.positionen.length > 1 ? `${a.nr}-${i + 1}` : a.nr })) };
  if (kennung) { if (gesendet.size > 5000) gesendet.clear(); gesendet.set(kennung, antwort); }
  return antwort;
}
// Kopie der Anfrage als JSON in DATEN/anfragen (ohne Bilder). Fehler nur ins Log: die E-Mail ist das Wichtigste.
function ablegen(a) {
  try {
    const o = path.join(E.daten, 'anfragen'); fs.mkdirSync(o, { recursive: true });
    fs.writeFileSync(path.join(o, `${a.nr}.json`), JSON.stringify({ ...a, positionen: a.positionen.map(({ bild, ...p }) => p) }, null, 1));
  } catch (e) { console.error('Kopie der Anfrage nicht gespeichert', a.nr, e.message); }
}

/* ---------- 2. E-Mails und PDF ---------- */
/** Eine Position in der Form der PDF-Vorlage */
function paket(a, i) {
  const p = a.positionen[i], nr = a.positionen.length > 1 ? `${a.nr}-${i + 1}` : a.nr;
  return { erstellt: new Date(a.eingang).toISOString(), vorgang: { nummer: nr, version: 1, status: a.status, titel: p.titel, menge: p.menge, erstelltAm: a.eingang, uebermitteltAm: a.eingang, kommentar: [p.hinweis, a.kommentar].filter(Boolean).join('\n\n') },
    kunde: { firma: a.kontakt.unternehmen, ansprechpartner: a.kontakt.name, email: a.kontakt.email, telefon: a.kontakt.telefon, anschrift: { plz: a.kontakt.plz, ort: a.kontakt.ort } }, vertrieb: null, produkt: { id: p.produkt, name: p.name },
    nummern: { endproduktnummer: p.code, katalogartikel: p.katalog, typenschluessel: p.typ }, merkmale: p.merkmale.map(m => ({ gruppe: m.group, merkmal: m.c, bezeichnung: m.name, wert: m.value, wertBezeichnung: m.valueName, code: m.code })),
    stueckliste: p.stueckliste.map((l, n) => ({ position: n + 1, rolle: l.rolle, gruppe: l.gruppe, material: l.sap || l.shop, sapMaterial: l.sap, shopArtikel: l.shop, bezeichnung: l.text, menge: l.menge, mengeJeEinheit: l.menge / p.menge, listenpreis: null, einzelpreis: null, gesamtpreis: null, aufAnfrage: true })),
    preise: { waehrung: 'EUR', netto: null, vollstaendig: false, hinweis: 'Preis auf Anfrage.' } };
}
// PDF-Angebotsunterlagen zu Position i als Buffer (Mail-Anhang). Preise sind ausgeschaltet („auf Anfrage“).
const pdfFuer = (a, i, bilder = []) => angebotPdf(paket(a, i), { marke: PLATTFORM, bereich: KONTAKT, image: a.positionen[i].bild || null, bilder, beschreibung: a.positionen[i].beschreibung || '', preise: false });
/** Verschickt die Bestätigung an den Kunden und eine Mail an den Vertrieb (VERTRIEB_MAIL).
    @returns {Promise<boolean>} ob die Kundenbestätigung angenommen wurde. Fehler werden geloggt, nie geworfen (die Kopie ist schon abgelegt). */
async function mails(a, bilder) {
  try {
    const eingang = new Date(a.eingang), anhaenge = [], pos = [];
    for (const [i, p] of a.positionen.entries()) {
      const nummer = paket(a, i).vorgang.nummer, m = /^data:image\/(\w+);base64,(.+)$/.exec(p.bild), cid = m ? `konfiguration-${i + 1}` : '';
      anhaenge[i] = []; anhaenge[i].push({ filename: `SCHAEFER_Angebotsunterlagen_${nummer}.pdf`, content: await pdfFuer(a, i, a.positionen.length > 1 ? [] : bilder), contentType: 'application/pdf' });
      if (m) anhaenge[i].push({ filename: `${cid}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`, content: Buffer.from(m[2], 'base64'), contentType: `image/${m[1]}`, cid });
      pos.push({ nummer, produkt: p.name, titel: p.titel, menge: p.menge, auswahl: p.merkmale.filter(x => x.valueName).map(x => [x.name, String(x.valueName)]), code: [p.katalog ? 'Artikelnummer' : 'SCHÄFER-Code', p.code], typ: p.typ, bild: cid, preis: 'auf Anfrage', hinweis: [p.hinweis, a.positionen.length > 1 ? '' : a.kommentar].filter(Boolean).join('\n\n') });
    }
    // Der Kunde bekommt eine Bestätigung (seine Antwort geht an den Vertrieb), der Vertrieb alle Positionen mit den PDFs
    const k = a.kontakt, v = KONTAKT;
    // Höchstens wenige Bestätigungen je Empfänger und Tag: Das Formular soll niemandem fremde E-Mails schicken können
    const kunde = zaehlen('mail-an:' + k.email, E.grenzen.mailsJeEmpfaenger, 24 * 60) && await mailSenden({ an: k.email, antwortAn: E.vertrieb, ...requestReceived({ name: k.name, eingang, telefon: v.telefon, kontakt: `Ihr Ansprechpartner von ${v.name}`, bereich: v.name, antwortbar: !!E.vertrieb, positionen: pos }), anhaenge: anhaenge.flat() });
    if (E.vertrieb) await mailSenden({ an: E.vertrieb, antwortAn: k.email, ...requestToSales({ bereich: v.name, eingang, kommentar: pos.length > 1 ? a.kommentar : '', kontakt: [['Firma', k.unternehmen], ['Name', k.name], ['E-Mail', k.email], ['Telefon', k.telefon], ['Ort', [k.plz, k.ort].filter(Boolean).join(' ')]].filter(x => x[1]), positionen: pos }), anhaenge: anhaenge.flat() });
    else console.warn(`Anfrage ${a.nr}: VERTRIEB_MAIL ist nicht gesetzt – nur die Kopie in DATEN/anfragen und die Bestätigung an den Kunden.`);
    return kunde;
  } catch (e) { console.error('E-Mails zur Anfrage', a.nr, e); return false; }
}

