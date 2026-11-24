/* =====================================================================
   SCHÄFER Konfigurator Live – Raumanfrage aus dem Raumplaner
   ---------------------------------------------------------------------
   Inhalt
     1. raumAnfrage(): Raum sichern, je Produktausführung einen regulären Vorgang anlegen (quoteService.save →
        save_quote_atomic: Preise, Positionen, SAP-Merkmale wie bei jeder Anfrage), Vorgänge am Raum vermerken
        • Kunde/Gast: Vorgänge mit Status „übermittelt“, danach E-Mails
        • Vertrieb: Vorgänge als Entwurf für den Kunden des Raums (zum Weiterbearbeiten, keine E-Mails)
     2. E-Mails: EINE Eingangsbestätigung und EINE Nachricht an den Vertrieb für den ganzen Raum,
        Angebotsunterlagen je Produktausführung (PDF) im Anhang. Versandfehler brechen die Anfrage nie ab.
   Kein SQL: Datenzugriff nur über die Dienste in server/lib/data/.
   ===================================================================== */
import { canArea } from './permissions.js';
import * as quotes from './data/quoteService.js';
import * as catalog from './data/catalogService.js';
import * as rooms from './data/roomService.js';
import * as kundensicht from './data/kundensicht.js';
import { exportPacket } from './exporters.js';
import { angebotPdf } from './pdf-angebot.js';
import { notify, publicOrigin } from './mail.js';
import * as mails from './mail-vorlagen.js';
import { HttpError } from './http.js';
import { zusammenfassung, raumGeometrie, pruefen, artVon } from '../../shared/raumplan.js';

const PHONE = '+49 2741 283-770';
const m = mm =>(mm / 1000).toFixed(2).replace('.', ',') + ' m';

/**
 * @param {{ user: any, req: import('node:http').IncomingMessage, projektId?: string, name: string, daten: unknown, varianteId?: string,
 *   kommentar?: string, kontakt?: import('./data/domain.types.js').GuestContact | null, bild?: string | null }} o
 */
export async function raumAnfrage({ user, req, projektId, name, daten, varianteId, kommentar = '', kontakt = null, bild = null }) {
  const d = rooms.bereinigen(daten);
  const v = d.varianten.find(x => x.id === varianteId) || d.varianten.find(x => x.id === d.aktiv);
  const z = zusammenfassung(v.elemente, v.typen), je = z.je.filter(x => x.anzahl > 0);
  if (!je.length) throw new HttpError(400, 'In dieser Variante stehen noch keine Produkte.', { hinweis: 'Bitte zuerst Produkte aufstellen und dann anfragen.', code: 'raum_leer' });
  // Alle Produkte prüfen, bevor das erste angelegt wird. Bereiche werden serverseitig abgeleitet.
  for (const x of je) {
    const p = await catalog.productRow(x.produktId);
    if (!p || !catalog.isLive(p)) throw new HttpError(409, 'Ein Produkt ist gerade nicht anfragbar.', { hinweis: 'Bitte die Ausführungen im Produktkonfigurator erneut öffnen.', code: 'nicht_veroeffentlicht' });
    if (user?.kind === 'staff' && !canArea(user, p.area)) throw new HttpError(403, 'Ihr Mitarbeiterkonto ist für ein Produkt dieses Raums nicht freigeschaltet.', { hinweis: 'Bitte den zuständigen Bereich hinzuziehen.', code: 'bereich' });
    const t = artVon(v.typen, x.id);
    if (t.produktVersion && t.produktVersion !== p.published_version) throw new HttpError(409, 'Ein Produkt wurde seit Ihrer Planung aktualisiert.', { hinweis: 'Bitte die betreffende Ausführung im Produktkonfigurator prüfen und erneut in den Raum übernehmen.', code: 'raum_produkt_veraltet' });
    x.bereich = p.area;
  }

  const {projekt, titel, geo, befunde, vorgaenge, staff, kunde} = await rooms.anfrageAtomar(async () => {
  /* Raum sichern: angemeldet im Konto (bestehend oder neu), Gast als Anfrage ohne Konto */
  const staff = user?.kind === 'staff', kunde = user?.kind === 'kunde' ? user : null;
  let projekt;
  if (user && projektId) projekt = await rooms.laden(user, projektId);
  else if (user) projekt = await rooms.anlegen(user, { name, daten: d });
  else projekt = await rooms.gastAnlegen({ name, daten: d, kontakt: /** @type {any} */ (kontakt) });
  const titel = projekt.name;

  const geo = raumGeometrie(d.raum), befunde = pruefen(d.raum, v.elemente, v.typen, { gang: v.gang }).befunde;
  const notiz = [`Raumplanung „${titel}“ – ${v.name}: ${z.spinde} Produkte mit ${z.abteile} Abteilen, Raum ${(geo.flaeche / 1e6).toFixed(1).replace('.', ',')} m².`,
    `Produktausführungen: ${je.map(x => `${x.kenn} ${x.anzahl}×`).join(', ')}.`, kommentar ? `Nachricht: ${kommentar}` : ''].filter(Boolean).join(' ');
  const thumb = typeof bild === 'string' && bild.length < 380000 && /^data:image\/(png|jpeg|webp);base64,/.test(bild) ? bild : undefined;

  /* Je Produktausführung ein Vorgang */
  const vorgaenge = [];
  for (const x of je) {
    const werte = artVon(v.typen, x.id).werte;
    const basis = { productId: x.produktId, values: werte, title: `${titel} · Produkt ${x.kenn}`, quantity: Math.min(9999, x.anzahl), kommentar: notiz, thumb };
    const c = staff
      ? await quotes.save({ ...basis, customerId: projekt.kundeId || null, ownerId: user.id, shared: false, source: 'vertrieb', actor: user })
      : await quotes.save({ ...basis, customerId: kunde ? kunde.id : null, ownerId: kunde ? kunde.ownerId : null, shared: !!kunde, status: 'uebermittelt',
        source: kunde ? 'kunde' : 'gast', kontakt: kunde ? undefined : kontakt, actor: kunde || { kind: 'gast', id: null, name: kontakt?.name || '' } });
    vorgaenge.push(c);
  }
  await rooms.anfrageVermerken(projekt.id, { variante: v.name, vorgaenge: vorgaenge.map(c => c.quote_number) });
  return {projekt,titel,geo,befunde,vorgaenge,staff,kunde};
  });
  if (!staff) await mailsSenden({ req, titel, v, je, z, geo, befunde, vorgaenge, kontakt, kunde, kommentar });
  return { projekt: projekt.id, vorgaenge: vorgaenge.map(c => c.quote_number), entwurf: staff };
}

/* 2. E-Mails */
async function mailsSenden({ req, titel, v, je, z, geo, befunde, vorgaenge, kontakt, kunde, kommentar }) {
  try {
    const sicht = await kundensicht.read();
    const pakete = await Promise.all(vorgaenge.map(async c => ({ c, p: exportPacket(await quotes.exportData(c)) })));
    const zeilen = je.map((x, i) => /** @type {[string, string]} */ ([`Produkt ${x.kenn} (${vorgaenge[i].quote_number})`, `${x.anzahl} × ${x.name}`]));
    const summe = /** @type {Array<[string, string]>} */ ([['Produkte gesamt', String(z.spinde)], ['Abteile gesamt', String(z.abteile)], ['Reihenlänge gesamt', m(z.laenge)], ['Raumfläche', `${(geo.flaeche / 1e6).toFixed(1).replace('.', ',')} m²`]]);
    const nummern = vorgaenge.map(c => c.quote_number);
    const erstes = pakete[0].p, k = /** @type {Record<string, any>} */ (erstes.kunde || {});
    const name = kontakt?.name || k.ansprechpartner || k.name || kunde?.name || '', email = kontakt?.email || k.email || kunde?.email || '';
    let origin = '';
    try { origin = publicOrigin(req).replace(/^https?:\/\//, '').replace(/\/+$/, ''); } catch { origin = ''; }
    const pdfs = async mitPreis => Promise.all(pakete.map(async ({ c, p }) => ({ filename: `SCHAEFER_Angebotsunterlagen_${c.quote_number}.pdf`, content: await angebotPdf(p, { image: c.thumbnail, preise: mitPreis || kundensicht.preiseSichtbar(sicht, c.product_id), bereich: c.area || je.find(x => x.produktId === c.product_id)?.bereich || 'betrieb' }), contentType: 'application/pdf' })));
    const anhangKunde = await pdfs(false);
    if (email) await notify({ to: email, ...mails.roomRequestReceived({ name, projekt: titel, variante: v.name, vorgaenge: nummern, zeilen, summe,
      kontakt: erstes.vertrieb ? erstes.vertrieb.name : 'Ihr persönlicher Ansprechpartner', telefon: PHONE, page: kunde && origin ? `${origin}/raum` : '' }), attachments: anhangKunde });
    const an = [...new Set([sicht.vertriebEmail, erstes.vertrieb && erstes.vertrieb.email].filter(Boolean))];
    if (!an.length) return;
    const adr = k.anschrift || {};
    await notify({ to: an.join(', '), replyTo: email, ...mails.roomRequestToSales({ projekt: titel, variante: v.name, vorgaenge: nummern, zeilen, summe, kommentar, page: origin ? `${origin}/raum` : '/raum',
      hinweise: befunde.map(b => b.text),
      kontakt: [['Firma', kontakt?.unternehmen || k.firma || kunde?.firma || ''], ['Name', name], ['E-Mail', email], ['Telefon', kontakt?.telefon || k.telefon || ''], ['Ort', [kontakt?.plz || k.plz || adr.plz, kontakt?.ort || k.ort || adr.ort].filter(Boolean).join(' ')], ['Kundennummer', k.kundennummer || kunde?.kundennummer || '']] }),
      attachments: await pdfs(true) });
  } catch (e) {
    console.error('E-Mails zur Raumanfrage', titel, e);
  }
}
