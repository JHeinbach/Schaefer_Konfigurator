/* =====================================================================
   SCHÄFER Konfigurator Live – E-Mails zu einer Anfrage aus dem Konfigurator
   ---------------------------------------------------------------------
   Inhalt
     1. sendRequestMails(c | c[], { req, kontakt, kommentar }): nach dem Übermitteln (Gast, Kunde, nachträglich);
        ein Vorgang (eine Ausführung) oder mehrere aus dem Warenkorb – immer EINE E-Mail je Empfänger
        • Eingangsbestätigung an den Kunden: was angekommen ist, was als Nächstes passiert, Angebotsunterlagen (PDF je Ausführung)
        • Anfrage an den Vertrieb (Postfach aus „Kundensicht“ + zuständige Person): Kontakt, Ausführungen, PDF und Excel
          je Ausführung; „Antworten“ geht direkt an den Kunden
        • je Ausführung ein eingebettetes Bild, Konfigurationscode (Kunde) und Typenschlüssel (intern)
   Grundlage ist das Exportpaket aus den gespeicherten Belegdaten (exporters.exportPacket). Sind Preise für Kunden
   ausgeblendet, enthält die Kundenfassung keine Beträge; der Vertrieb erhält immer die Fassung mit Preisen.
   Ein Versandfehler bricht die Anfrage nie ab (notify) – gespeichert ist sie zu diesem Zeitpunkt bereits.
   ===================================================================== */
import * as quotes from './data/quoteService.js';
import * as catalog from './data/catalogService.js';
import * as kundensicht from './data/kundensicht.js';
import { exportPacket, toXlsx } from './exporters.js';
import { angebotPdf } from './pdf-angebot.js';
import { produkttext } from './produkttexte.js';
import { notify, publicOrigin, pageText } from './mail.js';
import * as mails from './mail-vorlagen.js';

const PHONE = '+49 2741 283-770';
/** Vorschaubild des Vorgangs (data:-URL) als eingebettetes Bild für E-Mails @param {unknown} url @param {string} cid */
function thumbAttachment(url, cid) {
  const m = typeof url === 'string' && /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(url);
  if (!m) return null;
  return { filename: `${cid}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`, content: Buffer.from(m[2], 'base64'), contentType: `image/${m[1]}`, cid };
}
const eur = v => Number(v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** Kommentar eines Vorgangs ohne Warenkorb-Vermerk und ohne die gemeinsame Nachricht (die steht einmal in der E-Mail)
    @param {string} text @param {string} gemeinsam */
const eigenerHinweis = (text, gemeinsam) => {
  let t = String(text || '').replace(/^Warenkorb-Anfrage: Position \d+ von \d+\n?/, '');
  if (gemeinsam && t.endsWith(gemeinsam)) t = t.slice(0, -gemeinsam.length);
  return t.trim();
};

/**
 * @param {any | any[]} vorgaenge gespeicherte Vorgänge (QuoteRow), einer oder mehrere aus einem Warenkorb
 * @param {{ req: import('node:http').IncomingMessage, kontakt?: { name?: string, email?: string, unternehmen?: string, telefon?: string, plz?: string, ort?: string } | null,
 *   bilder?: Array<{ titel: string, bild: string }>, kommentar?: string }} o bilder: weitere Ansichten für die Angebotsunterlagen (nur bei einer Ausführung);
 *   kommentar: gemeinsame Nachricht des Kunden zum Warenkorb (bei einer Ausführung steht sie im Vorgang)
 * @returns {Promise<{ kunde: boolean }>} kunde: Bestätigung an den Kunden wurde versendet
 */
export async function sendRequestMails(vorgaenge, { req, kontakt = null, bilder = [], kommentar = '' }) {
  const liste = Array.isArray(vorgaenge) ? vorgaenge : [vorgaenge];
  const mehrere = liste.length > 1;
  let kundeOk = false;
  try {
    const sicht = await kundensicht.read();
    const pos = await Promise.all(liste.map(async (c, i) => {
      const p = exportPacket(await quotes.exportData(c));
      const row = await catalog.productRow(c.product_id);
      const bereich = row && catalog.normArea(row.area) === 'rack' ? 'rack' : 'betrieb';
      const sichtbar = kundensicht.preiseSichtbar(sicht, c.product_id);
      const preis = (/** @type {boolean} */ mitPreis) => (mitPreis && p.preise.vollstaendig && p.preise.netto != null ? `${eur(p.preise.netto)} netto` : 'auf Anfrage');
      // Konfigurationscode (bzw. Artikelnummer bei Katalogartikeln) und Typenschlüssel (intern: Produkt und Ausführung)
      const nr = p.nummern && p.nummern.endproduktnummer;
      const code = nr ? /** @type {[string, string]} */ ([p.nummern.katalogartikel ? 'Artikelnummer' : 'Konfigurationscode', nr]) : null;
      const bildDatei = thumbAttachment(c.thumbnail, mehrere ? `konfiguration-${i + 1}` : 'konfiguration');
      const beschreibung = produkttext(c.product_id);
      const pdf = (/** @type {boolean} */ mitPreis) => angebotPdf(p, { image: c.thumbnail, bilder: mehrere ? [] : bilder, beschreibung, preise: mitPreis, bereich });
      const pdfKunde = await pdf(sichtbar), pdfIntern = sichtbar ? pdfKunde : await pdf(true);
      /** @type {import('./mail-vorlagen.js').AnfragePosition} */
      const daten = { nummer: c.quote_number, produkt: p.produkt.name, titel: p.vorgang.titel || p.produkt.name, menge: Number(p.vorgang.menge) || 1,
        auswahl: p.merkmale.filter(m => m.wertBezeichnung !== '' && m.wertBezeichnung != null).map(m => /** @type {[string, string]} */ ([m.bezeichnung || m.merkmal, String(m.wertBezeichnung)])),
        code, typ: (p.nummern && p.nummern.typenschluessel) || '', bild: bildDatei ? bildDatei.cid : '', preis: '', hinweis: '' };
      const datei = `SCHAEFER_Angebotsunterlagen_${c.quote_number}.pdf`;
      return { c, p, bildDatei, daten, preisKunde: preis(sichtbar), preisIntern: preis(true), hinweis: mehrere ? eigenerHinweis(p.vorgang.kommentar, kommentar) : String(p.vorgang.kommentar || ''),
        pdfKunde: { filename: datei, content: pdfKunde, contentType: 'application/pdf' }, pdfIntern: { filename: datei, content: pdfIntern, contentType: 'application/pdf' },
        xlsx: { filename: `${c.quote_number}_Stueckliste.xlsx`, content: toXlsx(p), contentType: XLSX } };
    }));
    const erstes = pos[0].p;
    const kunde = /** @type {Record<string, any>} */ (erstes.kunde || {});
    const name = (kontakt && kontakt.name) || kunde.ansprechpartner || kunde.name || '';
    const email = (kontakt && kontakt.email) || kunde.email || '';
    const bilderAnhang = pos.flatMap(x => (x.bildDatei ? [x.bildDatei] : []));
    const eingang = new Date();

    /* Kunde */
    if (email) kundeOk = await notify({ to: email, ...mails.requestReceived({ name, eingang, telefon: PHONE,
      kontakt: erstes.vertrieb ? erstes.vertrieb.name : 'Ihr persönlicher Ansprechpartner',
      positionen: pos.map(x => ({ ...x.daten, preis: x.preisKunde, hinweis: x.hinweis })) }),
      attachments: [...pos.map(x => x.pdfKunde), ...bilderAnhang] });

    /* Vertrieb */
    const an = [...new Set([sicht.vertriebEmail, erstes.vertrieb && erstes.vertrieb.email].filter(Boolean))];
    if (!an.length) return { kunde: kundeOk };
    const adr = kunde.anschrift || {};
    const ort = [(kontakt && kontakt.plz) || kunde.plz || adr.plz, (kontakt && kontakt.ort) || kunde.ort || adr.ort].filter(Boolean).join(' ');
    let page = '';
    try { page = pageText(publicOrigin(req), 'staff'); } catch { page = 'Mitarbeiterbereich'; }
    await notify({ to: an.join(', '), replyTo: email, ...mails.requestToSales({ page, eingang, kommentar: mehrere ? kommentar : '',
      kontakt: [['Firma', (kontakt && kontakt.unternehmen) || kunde.firma || kunde.unternehmen || ''], ['Name', name], ['E-Mail', email], ['Telefon', (kontakt && kontakt.telefon) || kunde.telefon || ''], ['Ort', ort], ['Kundennummer', kunde.kundennummer || '']],
      positionen: pos.map(x => ({ ...x.daten, preis: x.preisIntern, hinweis: x.hinweis })) }),
      attachments: [...pos.flatMap(x => [x.pdfIntern, x.xlsx]), ...bilderAnhang] });
  } catch (e) {
    console.error('E-Mails zur Anfrage', liste.map(c => c && c.quote_number).join(', '), e);
  }
  return { kunde: kundeOk };
}
