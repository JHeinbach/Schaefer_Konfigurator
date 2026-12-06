/* =====================================================================
   SCHÄFER Konfigurator Live – E-Mails zu einer Anfrage aus dem Konfigurator
   ---------------------------------------------------------------------
   Inhalt
     1. sendRequestMails(c, { req, kontakt }): nach dem Übermitteln (Gast, Kunde, nachträglich)
        • Eingangsbestätigung an den Kunden: was angekommen ist, was als Nächstes passiert, Angebotsunterlagen (PDF)
        • Anfrage an den Vertrieb (Postfach aus „Kundensicht“ + zuständige Person): Kontakt, Auswahl, PDF und Excel;
          „Antworten“ geht direkt an den Kunden
        • beide mit eingebettetem Bild der Konfiguration, Konfigurationscode (Kunde) und Typenschlüssel (intern)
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
/** Vorschaubild des Vorgangs (data:-URL) als eingebettetes Bild für E-Mails @param {unknown} url */
function thumbAttachment(url) {
  const m = typeof url === 'string' && /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(url);
  if (!m) return null;
  return { filename: `konfiguration.${m[1] === 'jpeg' ? 'jpg' : m[1]}`, content: Buffer.from(m[2], 'base64'), contentType: `image/${m[1]}`, cid: 'konfiguration' };
}
const eur = v => Number(v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

/**
 * @param {any} c gespeicherter Vorgang (QuoteRow)
 * @param {{ req: import('node:http').IncomingMessage, kontakt?: { name?: string, email?: string } | null, bilder?: Array<{ titel: string, bild: string }> }} o bilder: weitere Ansichten für die Angebotsunterlagen
 * @returns {Promise<{ kunde: boolean }>} kunde: Bestätigung an den Kunden wurde versendet
 */
export async function sendRequestMails(c, { req, kontakt = null, bilder = [] }) {
  let kundeOk = false;
  try {
    const p = exportPacket(await quotes.exportData(c));
    const row = await catalog.productRow(c.product_id);
    const bereich = row && catalog.normArea(row.area) === 'rack' ? 'rack' : 'betrieb';
    const sicht = await kundensicht.read(), sichtbar = kundensicht.preiseSichtbar(sicht, c.product_id);
    const kunde = /** @type {Record<string, any>} */ (p.kunde || {});
    const name = (kontakt && kontakt.name) || kunde.ansprechpartner || kunde.name || '';
    const email = (kontakt && kontakt.email) || kunde.email || '';
    const auswahl = p.merkmale.filter(m => m.wertBezeichnung !== '' && m.wertBezeichnung != null).map(m => /** @type {[string, string]} */ ([m.bezeichnung || m.merkmal, String(m.wertBezeichnung)]));
    const preis = (/** @type {boolean} */ mitPreis) => (mitPreis && p.preise.vollstaendig && p.preise.netto != null ? `${eur(p.preise.netto)} netto` : 'auf Anfrage – Angebot durch den Vertrieb');
    const file = `SCHAEFER_Angebotsunterlagen_${c.quote_number}.pdf`;
    const titel = p.vorgang.titel || p.produkt.name;
    // Konfigurationscode (bzw. Artikelnummer bei Katalogartikeln) und das Bild der Konfiguration eingebettet (cid)
    const nr = p.nummern && p.nummern.endproduktnummer;
    const code = nr ? /** @type {[string, string]} */ ([p.nummern.katalogartikel ? 'Artikelnummer' : 'Konfigurationscode', nr]) : null;
    // Typenschlüssel: interner Code, an dem Produkt und Ausführung direkt ablesbar sind
    const typ = (p.nummern && p.nummern.typenschluessel) || '';
    const bildDatei = thumbAttachment(c.thumbnail);
    const bild = bildDatei ? bildDatei.cid : '';

    /* Kunde */
    const beschreibung = produkttext(c.product_id);
    const pdfKunde = await angebotPdf(p, { image: c.thumbnail, bilder, beschreibung, preise: sichtbar, bereich });
    if (email) kundeOk = await notify({ to: email, ...mails.requestReceived({ name, nummer: c.quote_number, produkt: p.produkt.name, titel, menge: p.vorgang.menge, auswahl, preis: preis(sichtbar),
      kontakt: p.vertrieb ? p.vertrieb.name : 'Ihr persönlicher Ansprechpartner', telefon: PHONE, code, typ, bild }), attachments: [{ filename: file, content: pdfKunde, contentType: 'application/pdf' }, ...(bildDatei ? [bildDatei] : [])] });

    /* Vertrieb */
    const an = [...new Set([sicht.vertriebEmail, p.vertrieb && p.vertrieb.email].filter(Boolean))];
    if (!an.length) return { kunde: kundeOk };
    const pdfIntern = sichtbar ? pdfKunde : await angebotPdf(p, { image: c.thumbnail, bilder, beschreibung, preise: true, bereich });
    const adr = kunde.anschrift || {};
    const ort = [kunde.plz || adr.plz, kunde.ort || adr.ort].filter(Boolean).join(' ');
    let page = '';
    try { page = pageText(publicOrigin(req), 'staff'); } catch { page = 'Mitarbeiterbereich'; }
    await notify({ to: an.join(', '), replyTo: email, ...mails.requestToSales({ nummer: c.quote_number, produkt: p.produkt.name, titel, menge: p.vorgang.menge, auswahl, preis: preis(true), kommentar: p.vorgang.kommentar || '', page, code, typ, bild,
      kontakt: [['Firma', kunde.firma || kunde.unternehmen || ''], ['Name', name], ['E-Mail', email], ['Telefon', kunde.telefon || ''], ['Ort', ort], ['Kundennummer', kunde.kundennummer || '']] }),
      attachments: [{ filename: file, content: pdfIntern, contentType: 'application/pdf' },
        { filename: `${c.quote_number}_Stueckliste.xlsx`, content: toXlsx(p), contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
        ...(bildDatei ? [bildDatei] : [])] });
  } catch (e) {
    console.error('E-Mails zur Anfrage', c && c.quote_number, e);
  }
  return { kunde: kundeOk };
}
