/* =====================================================================
   Anfragen: prüfen, speichern, E-Mails mit Angebotsunterlagen, Verwaltung
   ---------------------------------------------------------------------
   Der Browser schickt nur die Auswahl. Merkmale, Codes, Stückliste und Preise rechnet der Server mit derselben Engine neu und
   speichert sie mit der Anfrage – spätere Änderungen am Produkt verändern alte Anfragen nicht.
   Inhalt: 1. anlegen(body)  2. E-Mails und PDF  3. Admin: liste(), eine(), ansicht(), aendern(), tabelle() (CSV)
   ===================================================================== */
// Aufgerufen von: server/api.js (/api/anfrage und Admin-Routen zu Anfragen).
import { q, tx, protokoll } from './db.js';
import { fail } from './http.js';
import { mailSenden } from './mail.js';
import { zaehlen } from './konten.js';
import { bereiche, bereichVon, emailOk, PLATTFORM } from './bereiche.js';
import { einstellungen as E } from './einstellungen.js';
import { datenFuerAnfrage, nummerFuer } from './produkte.js';
import { requestReceived, requestToSales } from './vorlagen/mail-vorlagen.js';
import { angebotPdf } from './vorlagen/pdf-angebot.js';
import { toCsv } from './tabellen.js';
import { evaluate, summarize, bomTotals } from '../gemeinsam/engine.js';

// MAX_POSITIONEN 12: höchstens so viele Ausführungen je Anfrage (Warenkorb). Mehr = größere Mails mit je einem PDF pro Position.
const kurz = (v, n) => String(v ?? '').trim().slice(0, n), MAX_POSITIONEN = 12;
/** Einzeilige Angaben (Name, Firma …): ohne Zeilenumbrüche und Steuerzeichen – sie landen in Betreff, Anrede und Tabellen */
const zeile = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, n);
// Bild als data:-Adresse (JPEG/PNG/WebP) bis max Zeichen, sonst ''. Grenzen beim Aufruf: Positionsbild 400 000, Zusatzbilder 300 000 Zeichen (≈ 300 bzw. 225 KB)
const bildOk = (b, max) => (typeof b === 'string' && b.length <= max && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b) ? b : '');

/* ---------- 1. Anlegen ---------- */
/**
 * Legt eine Anfrage an: Kontakt prüfen, jede Position mit der Engine neu rechnen, speichern, Mails senden.
 * @param {object} b Inhalt aus dem Browser: kontakt, positionen [{ produkt, werte, menge, titel, hinweis, bild }], kommentar, bilder, anfrageId, einwilligung, website
 * @returns {Promise<{vorgang: string, nummer?: string, bestaetigung: boolean, vorgaenge: {vorgang: string}[]}>} bestaetigung = Kunde hat eine Mail bekommen
 * Nebenwirkung: Datenbank (anfragen, nummern), Zähler der Tagesgrenze, E-Mails. Wartet auf den Mailversand.
 */
export async function anlegen(b) {
  // „website“ ist ein unsichtbares Feld im Formular. Füllt es jemand aus, ist es ein Roboter: scheinbar Erfolg, nichts gespeichert.
  if (kurz(b.website, 10)) return { vorgang: 'A00-00000', vorgaenge: [], bestaetigung: true };   // Falle für Formular-Roboter
  const k = b.kontakt || {}, kontakt = { name: zeile(k.name, 120), email: zeile(k.email, 160).toLowerCase(), unternehmen: zeile(k.unternehmen, 160), telefon: zeile(k.telefon, 60), plz: zeile(k.plz, 12), ort: zeile(k.ort, 120) };
  if (!kontakt.name) fail(400, 'Bitte Ihren Namen angeben.', { code: 'name_fehlt' });
  if (!emailOk(kontakt.email)) fail(400, 'Bitte eine gültige E-Mail-Adresse angeben.', { code: 'email_ungueltig' });
  if (b.einwilligung !== true) fail(400, 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.', { code: 'einwilligung_fehlt' });
  const roh = Array.isArray(b.positionen) ? b.positionen : [];
  if (!roh.length || roh.length > MAX_POSITIONEN) fail(400, `Eine Anfrage enthält 1 bis ${MAX_POSITIONEN} Ausführungen.`, { code: 'positionen' });
  // anfrageId (8–64 Zeichen, vom Browser neu erzeugt, sobald sich der Inhalt ändert) + E-Mail: dieselbe Anfrage zweimal gesendet ergibt nur einen Eintrag
  const kennung = /^[\w-]{8,64}$/.test(String(b.anfrageId || '')) ? `${b.anfrageId}|${kontakt.email}` : null;
  const antwort = a => ({ vorgang: a.nr, nummer: a.positionen[0].code, bestaetigung: a.mail_kunde !== false, vorgaenge: a.positionen.map((_, i) => ({ vorgang: a.positionen.length > 1 ? `${a.nr}-${i + 1}` : a.nr })) });
  if (kennung) { const da = await q.eine('SELECT * FROM anfragen WHERE kennung = $1', kennung); if (da) return antwort(da); }   // doppelt gesendet
  // Harte Obergrenze für alle Absender zusammen (ANFRAGEN_PRO_TAG): schützt Datenbank und Postfächer auch vor verteilten Fluten
  if (!(await zaehlen('anfragen-tag', E.grenzen.anfragen, 24 * 60))) fail(429, 'Gerade kommen ungewöhnlich viele Anfragen an.', { code: 'anfragen_grenze', hinweis: 'Bitte später erneut senden oder uns direkt anrufen.' });
  const positionen = [];
  for (const p of roh) {
    const def = await datenFuerAnfrage(p?.produkt); if (!def) fail(404, 'Ein Produkt Ihrer Anfrage ist nicht mehr verfügbar.', { code: 'produkt_fehlt', hinweis: 'Bitte die Position aus dem Warenkorb entfernen.' });
    const werte = Object.fromEntries(def.characteristics.filter(c => ['string', 'number'].includes(typeof p.werte?.[c.id])).map(c => [c.id, String(p.werte[c.id]).slice(0, c.type === 'text' ? Math.min(4000, c.maxLength || 200) : 200)]));
    // Menge 1–999 Stück; Merkmalswerte höchstens 200 Zeichen, Textmerkmale bis zu ihrer maxLength (Obergrenze 4000)
    const ev = evaluate(def, werte), menge = Math.max(1, Math.min(999, Math.round(Number(p.menge)) || 1)), summe = bomTotals(ev.bom, menge);
    // Gespeichert wird alles, was das PDF später braucht, damit alte Anfragen auch nach Produktänderungen gleich aussehen. Texte gekürzt (Beschreibung 2000, Hinweis 3000).
    positionen.push({ produkt: def.id, name: def.name, bereich: (await bereichVon(def.bereich)).id, beschreibung: kurz(def.description, 2000), titel: zeile(p.titel, 200) || def.name, menge, werte: ev.values, hinweis: kurz(p.hinweis, 3000), bild: bildOk(p.bild, 400000), code: await nummerFuer(def, ev), typ: ev.numbers.typeKey || '', katalog: ev.numbers.isCatalogItem,
      merkmale: summarize(def, ev), stueckliste: ev.bom.lines.map(l => ({ rolle: l.role, gruppe: l.group, sap: l.sap || '', shop: l.shop || '', text: l.text || def.name, menge: (l.qty || 1) * menge })), nettoCent: summe.netCents });
  }
  // Kommentar höchstens 4000 Zeichen
  const kommentar = kurz(b.kommentar, 4000);
  const a = await tx(async () => {
    // Nummer A<Jahr zweistellig>-<fünfstellig>, z. B. A26-00012. Der Zähler läuft über Jahreswechsel weiter; das Jahr kommt aus der Uhr des Servers.
    const n = (await q.eine("SELECT nextval('anfrage_nr')::int AS n")).n, nr = `A${String(new Date().getFullYear()).slice(2)}-${String(n).padStart(5, '0')}`;
    return q.eine('INSERT INTO anfragen(nr, kennung, kontakt, positionen, kommentar) VALUES($1,$2,$3::jsonb,$4::jsonb,$5) ON CONFLICT (kennung) DO NOTHING RETURNING *', nr, kennung, JSON.stringify(kontakt), JSON.stringify(positionen), kommentar);
  });
  if (!a) return antwort(await q.eine('SELECT * FROM anfragen WHERE kennung = $1', kennung));
  // Zusatzbilder (Ansichten aus dem Konfigurator): höchstens 4, nur bei einer einzigen Position im PDF
  a.mail_kunde = await mails(a, (Array.isArray(b.bilder) ? b.bilder : []).slice(0, 4).map(x => ({ titel: kurz(x?.titel, 60), bild: bildOk(x?.bild, 300000) })).filter(x => x.bild));
  await q.tun('UPDATE anfragen SET mail_kunde = $2 WHERE nr = $1', a.nr, a.mail_kunde);
  return antwort(a);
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
// PDF-Angebotsunterlagen zu Position i als Buffer (Mail-Anhang und Admin-Download). Preise sind ausgeschaltet („auf Anfrage“).
export const pdfFuer = async (a, i, bilder = []) => angebotPdf(paket(a, i), { marke: PLATTFORM, bereich: await bereichVon(a.positionen[i].bereich), image: a.positionen[i].bild || null, bilder, beschreibung: a.positionen[i].beschreibung || '', preise: false });
/** Verschickt die Bestätigung an den Kunden und je beteiligtem Geschäftsbereich eine Mail mit dessen Positionen.
    @returns {Promise<boolean>} ob die Kundenbestätigung angenommen wurde. Fehler werden geloggt, nie geworfen (die Anfrage ist schon gespeichert). */
async function mails(a, bilder) {
  try {
    const eingang = new Date(a.eingang), anhaenge = [], pos = [];
    for (const [i, p] of a.positionen.entries()) {
      const nummer = paket(a, i).vorgang.nummer, m = /^data:image\/(\w+);base64,(.+)$/.exec(p.bild), cid = m ? `konfiguration-${i + 1}` : '';
      anhaenge[i] = []; anhaenge[i].push({ filename: `SCHAEFER_Angebotsunterlagen_${nummer}.pdf`, content: await pdfFuer(a, i, a.positionen.length > 1 ? [] : bilder), contentType: 'application/pdf' });
      if (m) anhaenge[i].push({ filename: `${cid}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`, content: Buffer.from(m[2], 'base64'), contentType: `image/${m[1]}`, cid });
      pos.push({ nummer, produkt: p.name, titel: p.titel, menge: p.menge, auswahl: p.merkmale.filter(x => x.valueName).map(x => [x.name, String(x.valueName)]), code: [p.katalog ? 'Artikelnummer' : 'SCHÄFER-Code', p.code], typ: p.typ, bild: cid, preis: 'auf Anfrage', hinweis: [p.hinweis, a.positionen.length > 1 ? '' : a.kommentar].filter(Boolean).join('\n\n') });
    }
    // Jeder Geschäftsbereich bekommt seine Positionen, der Kunde eine gemeinsame Bestätigung; seine Antwort geht an alle beteiligten Bereiche
    const k = a.kontakt, gruppen = new Map();
    for (const [i, p] of a.positionen.entries()) { const b = await bereichVon(p.bereich); if (!gruppen.has(b.id)) gruppen.set(b.id, { b, nr: [] }); gruppen.get(b.id).nr.push(i); }
    const beteiligt = [...gruppen.values()].map(g => g.b), einzig = beteiligt.length === 1 ? beteiligt[0] : null, antwortAn = [...new Set(beteiligt.map(b => b.email).filter(Boolean))].join(', ');
    // Höchstens wenige Bestätigungen je Empfänger und Tag: Das Formular soll niemandem fremde E-Mails schicken können
    const kunde = (await zaehlen('mail-an:' + k.email, E.grenzen.mailsJeEmpfaenger, 24 * 60)) && await mailSenden({ an: k.email, antwortAn, ...requestReceived({ name: k.name, eingang, telefon: [...new Set(beteiligt.map(b => b.telefon))].join(' oder '), kontakt: einzig ? `Ihr Ansprechpartner von ${einzig.name}` : 'Ihr persönlicher Ansprechpartner', bereich: beteiligt.map(b => b.name).join(' und '), antwortbar: !!antwortAn, positionen: pos }), anhaenge: anhaenge.flat() });
    for (const { b, nr } of gruppen.values()) if (b.email) {
      const teil = nr.map(i => pos[i]), allein = teil.length === 1 && a.positionen.length > 1;
      await mailSenden({ an: b.email, antwortAn: k.email, ...requestToSales({ bereich: b.name, page: `${(E.adresse || 'Konfigurator').replace(/^https?:\/\//, '')}/admin`, eingang, kommentar: teil.length > 1 ? a.kommentar : '', kontakt: [['Firma', k.unternehmen], ['Name', k.name], ['E-Mail', k.email], ['Telefon', k.telefon], ['Ort', [k.plz, k.ort].filter(Boolean).join(' ')]].filter(x => x[1]),
        positionen: allein ? [{ ...teil[0], hinweis: [teil[0].hinweis, a.kommentar].filter(Boolean).join('\n\n') }] : teil }), anhaenge: nr.flatMap(i => anhaenge[i]) });
    }
    return kunde;
  } catch (e) { console.error('E-Mails zur Anfrage', a.nr, e); return false; }
}

/* ---------- 3. Admin ---------- */
const STATUS = { neu: 'Neu', in_arbeit: 'In Arbeit', erledigt: 'Erledigt' };
// Admin-Liste: die neuesten 1000 Anfragen, Positionen mit Titel, Menge, Code und Name des Geschäftsbereichs
export async function liste() {
  const name = new Map((await bereiche()).map(b => [b.id, b.name]));
  return (await q.alle('SELECT nr, status, kontakt, eingang, positionen FROM anfragen ORDER BY eingang DESC LIMIT 1000')).map(a => ({ nr: a.nr, status: a.status, eingang: a.eingang, kontakt: a.kontakt,
    positionen: a.positionen.map(p => ({ titel: p.titel, menge: p.menge, code: p.code, bereich: name.get(p.bereich) || '' })) }));
}
// Ganze Anfrage oder 404
export const eine = async nr => (await q.eine('SELECT * FROM anfragen WHERE nr = $1', nr)) || fail(404, 'Diese Anfrage gibt es nicht.', { code: 'anfrage_fehlt' });
/** Einzelansicht im Admin: dazu je Position der Geschäftsbereich und die Adresse, unter der sie sich im Konfigurator öffnen lässt
 *  (Auswahl als Werte in der Adresse; ist das Produkt nicht online, als Entwurf), außerdem der Verlauf aus dem Protokoll */
export async function ansicht(nr) {
  const { kennung, ...a } = await eine(nr), produkte = new Map((await q.alle('SELECT id, adresse, sichtbar, live_version FROM produkte')).map(p => [p.id, p]));
  for (const p of a.positionen) {
    const pr = produkte.get(p.produkt), werte = Object.entries(p.werte || {}).map(([k, v]) => [k, String(v)]);
    p.konfigurator = pr ? `/${pr.adresse}?${new URLSearchParams([...(pr.sichtbar && pr.live_version ? [] : [['entwurf', '1']]), ...werte])}` : '';
    p.bereichName = (await bereichVon(p.bereich)).name;
  }
  a.verlauf = await q.alle("SELECT p.am, COALESCE(k.name, p.wer) AS wer, p.was FROM protokoll p LEFT JOIN konten k ON k.email = p.wer WHERE p.objekt = $1 OR p.objekt LIKE $2 ORDER BY p.id DESC LIMIT 30", a.nr, a.nr + ' ·%');
  return a;
}
// Status (neu, in_arbeit, erledigt) und interne Notiz (höchstens 4000 Zeichen) ändern. Nebenwirkung: Datenbank, Protokoll (je Änderung ein Eintrag).
export async function aendern(nr, b, wer) {
  const a = await eine(nr), status = Object.hasOwn(STATUS, b.status) ? b.status : a.status, notiz = b.notiz === undefined ? a.notiz : kurz(b.notiz, 4000);
  await q.tun('UPDATE anfragen SET status = $2, notiz = $3 WHERE nr = $1', nr, status, notiz);
  if (status !== a.status) await protokoll(wer, `Status: ${STATUS[status]}`, nr);
  if (notiz !== a.notiz) await protokoll(wer, 'Notiz geändert', nr);
}
// CSV aller Anfragen, eine Zeile je Position, Zeiten in deutscher Zeit
export async function tabelle() {
  const zeilen = [['Anfrage', 'Eingang', 'Status', 'Firma', 'Name', 'E-Mail', 'Telefon', 'PLZ', 'Ort', 'Produkt', 'Ausführung', 'Menge', 'SCHÄFER-Code', 'Typ', 'Materialnummern', 'Hinweis']];
  for (const a of await q.alle('SELECT * FROM anfragen ORDER BY eingang DESC')) a.positionen.forEach(p => zeilen.push([a.nr, new Date(a.eingang).toLocaleString('de-DE', { timeZone: 'Europe/Berlin' }), a.status, a.kontakt.unternehmen, a.kontakt.name, a.kontakt.email, a.kontakt.telefon, a.kontakt.plz, a.kontakt.ort, p.name, p.titel, p.menge, p.code, p.typ, p.stueckliste.map(l => l.sap || l.shop).filter(Boolean).join(' '), [p.hinweis, a.kommentar].filter(Boolean).join(' · ')]));
  return toCsv(zeilen);
}
