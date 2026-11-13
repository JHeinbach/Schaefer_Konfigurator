/* =====================================================================
   SCHÄFER Konfigurator Live – Produktblatt für die Fertigung (IT-Racks), PDF ohne Zusatzbibliothek
   ---------------------------------------------------------------------
   Inhalt
     1. produktblattDaten(paket, werte, opts): alle Inhalte des Blatts als Daten (auch für eine Vorschau in der Oberfläche)
        – Kopf (Vorgang, Datum, Kunde, Bearbeiter), Produkt/Serie, Nenn- und Außenmaße, Merkmale mit SAP-Merkmalsnamen,
          Materialnummern (Grundschrank + Zubehör mit Menge), Serienausstattung, Hinweise
     2. Maßzeichnung: Vorder- und Seitenansicht mit Bemaßungslinien (vektoriell, gleicher Maßstab)
     3. produktblattPdf(paket, werte, opts): druckfertiges A4-PDF (Kopf, Maße, Zeichnung, Merkmale, Stückliste,
        Hinweisfeld, Freigabe-/Prüffelder, Fußzeile mit Stand und Seitenzahl)

   Datenquellen: Exportpaket aus den GESPEICHERTEN Belegdaten (exporters.exportPacket) und der gespeicherte Rack-Stand
   (quotes.ui_config_state.values). Kein SQL, keine Preise (Fertigungsunterlage). Gleiche Merkmalsschlüssel wie die
   SAP-Vorbereitung (shared/sap-stammdaten.js), damit Blatt, SAP-Nutzlast und spätere SAP-Papiere übereinstimmen.
   PDF-Bausteine aus server/lib/pdf-angebot.js. Route: GET /api/intern/konfigurationen/:id/produktblatt (server/api/staff.js).
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';
import { HttpError } from './http.js';
import { createDoc, wrap, widthOf, jpegOf, PAGE_W, PAGE_H } from './pdf-angebot.js';
import { rackMasse } from './rack-engine.js';
import { sapBewertung, SAP_KLASSEN } from '../../shared/sap-stammdaten.js';

/* ---------------------------------------------------------------------
   1. Daten
   --------------------------------------------------------------------- */
const C = { brand: '#009FE3', brandInk: '#0072A8', ink: '#15191E', ink2: '#434B54', ink3: '#69727C', hair: '#D5DADF', fill: '#F5F7F9', soft: '#EAF6FD', dim: '#0072A8', body: '#F1F3F5' };
const LOGO = 'public/assets/img/schaefer-it-systems-logo.png';
const zahl = (/** @type {number} */ v) => Number(v).toLocaleString('de-DE', { maximumFractionDigits: 1 });
const datum = (/** @type {unknown} */ d) => new Date(/** @type {any} */ (d) || Date.now()).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
/** Merkmale der gespeicherten Bewertung, die keine SAP-Klasse abdeckt, aber für die Fertigung zählen (nur wenn gewählt) */
const WEITERE = /** @type {Record<string, (w: string) => boolean>} */ ({
  anordnung: w => w !== '1x1', einhausung: w => w !== 'none', pdu: w => w !== 'none', monitoring: w => w !== 'none', brandschutz: w => w !== 'none', geraete: w => w !== '0', abteile: () => true, variante: () => true,
});

/**
 * @param {ReturnType<typeof import('./exporters.js').exportPacket>} paket Exportpaket des Vorgangs
 * @param {Record<string, any>} werte gespeicherter Rack-Stand (quotes.ui_config_state.values)
 * @param {{ erstelltVon?: string, heute?: Date }} [opts]
 */
export function produktblattDaten(paket, werte, { erstelltVon = '', heute = new Date() } = {}) {
  const masse = rackMasse(werte);
  if (!masse) throw new HttpError(422, 'Für diesen Vorgang lässt sich kein Produktblatt erzeugen: Das Rack-Grundmodell ist unbekannt.', { hinweis: 'Den Vorgang im Rack-Konfigurator öffnen, neu speichern und das Produktblatt erneut erzeugen.', code: 'produktblatt_modell' });
  const sap = sapBewertung(werte);
  const k = SAP_KLASSEN[masse.modell];
  const main = paket.stueckliste.find(l => l.rolle === 'main') || paket.stueckliste[0];
  const kunde = paket.kunde || {};
  return {
    kopf: {
      vorgang: paket.vorgang.nummer, version: paket.vorgang.version, status: paket.vorgang.status, titel: paket.vorgang.titel || '',
      datum: datum(paket.vorgang.uebermitteltAm || paket.vorgang.erstelltAm || paket.erstellt), stand: `${datum(heute)} ${heute.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`,
      stueckzahl: Number(paket.vorgang.menge) || 1,
      kunde: String(kunde.firma || kunde.unternehmen || kunde.name || ''), kundennummer: String(kunde.kundennummer || ''), ansprechpartner: String(kunde.ansprechpartner || ''),
      bearbeiter: paket.vertrieb ? paket.vertrieb.name : '', erstelltVon, sapBeleg: paket.vorgang.sap && paket.vorgang.sap.beleg ? String(paket.vorgang.sap.beleg) : '',
    },
    produkt: {
      name: paket.produkt.name, version: paket.produkt.version, serie: masse.serie, serieKurz: masse.serieKurz, modell: masse.modellName,
      materialnummer: (main && main.material) || masse.bestellnummer, endproduktnummer: paket.nummern.endproduktnummer || '',
      kmat: k ? k.kmat.material : '', klasse: k ? k.klasse.name : '', klassenart: k ? k.klasse.klassenart : '', produkthierarchie: k ? k.produkthierarchie : '',
    },
    masse: {
      breite: masse.breite, hoehe: masse.hoeheMm, tiefe: masse.tiefe, he: masse.he, aussen: masse.aussen,
      aufstellung: masse.aufstellung, gesamthoehe: masse.hoeheMm + masse.aufstellung.hoehe,
      farbe: masse.farbe, tuerVorne: masse.tuerVorne, tuerHinten: masse.tuerHinten, teilung: masse.teilung, seitenwaende: masse.seitenwaende, dach: masse.dach,
      kuehlung: masse.kuehlung, schloss: masse.schloss, schutzart: masse.schutzart, traglastKg: masse.traglastKg, rahmenabstandVorne: masse.rahmenabstandVorne,
      zweifluegelig: masse.zweifluegelig, ohneSeitenwaende: masse.ohneSeitenwaende, rollen: masse.rollen, sockel: masse.sockel, belueftet: masse.belueftet,
    },
    sap: { unterstuetzt: sap.unterstuetzt, klasse: sap.klasse, kmat: sap.kmat, materialvariante: sap.materialvariante, probleme: sap.probleme, hinweise: sap.hinweise },
    // Mit SAP-Klasse: Merkmale nach SAP-Namensvorschlag; sonst die gespeicherte Merkmalsbewertung des Vorgangs
    merkmale: sap.unterstuetzt
      ? sap.werte.map(w => ({ bezeichnung: w.bezeichnung, sapMerkmal: w.merkmal, wert: w.wert, text: w.text, quelle: w.quelle }))
      : paket.merkmale.map(m => ({ bezeichnung: m.bezeichnung || m.merkmal, sapMerkmal: m.sapMerkmal, wert: String(m.code !== '' && m.code !== null && m.code !== undefined ? m.code : m.wert), text: String(m.wertBezeichnung ?? ''), quelle: 'auswahl' })),
    weitere: sap.unterstuetzt ? paket.merkmale.filter(m => WEITERE[m.merkmal] && WEITERE[m.merkmal](String(m.wert ?? ''))).map(m => ({ bezeichnung: m.bezeichnung, sapMerkmal: m.sapMerkmal, text: String(m.wertBezeichnung ?? '') })) : [],
    artikel: paket.stueckliste.map(l => ({ position: l.position, material: l.material || '', bezeichnung: l.bezeichnung, jeSchrank: l.mengeJeEinheit, menge: l.menge, gruppe: l.gruppe, rolle: l.rolle })),
    ausstattung: masse.ausstattung,
    kommentar: paket.vorgang.kommentar || '',
  };
}
/** @typedef {ReturnType<typeof produktblattDaten>} ProduktblattDaten */

/* ---------------------------------------------------------------------
   2. Maßzeichnung
   --------------------------------------------------------------------- */
/** Pfeilspitze an (x, t) in Richtung (dx, dt) */
function pfeil(/** @type {any} */ doc, /** @type {number} */ x, /** @type {number} */ t, /** @type {number} */ dx, /** @type {number} */ dt) {
  const l = 4.2, b = 1.6, n = Math.hypot(dx, dt) || 1, ux = dx / n, ut = dt / n;
  doc.path([[x, t], [x - ux * l - ut * b, t - ut * l + ux * b], [x - ux * l + ut * b, t - ut * l - ux * b]], { stroke: '', fill: C.dim, close: true });
}
/** Waagerechte Bemaßung: Hilfslinien von der Kante (tKante) bis unter die Maßlinie (tLinie) */
function massWaagerecht(/** @type {any} */ doc, /** @type {number} */ x1, /** @type {number} */ x2, /** @type {number} */ tKante, /** @type {number} */ tLinie, /** @type {string} */ text) {
  doc.line(x1, tKante + 2, x1, tLinie + 3, C.dim, 0.4); doc.line(x2, tKante + 2, x2, tLinie + 3, C.dim, 0.4);
  doc.line(x1, tLinie, x2, tLinie, C.dim, 0.5); pfeil(doc, x1, tLinie, -1, 0); pfeil(doc, x2, tLinie, 1, 0);
  const w = widthOf(text, 8, true);
  doc.rect((x1 + x2) / 2 - w / 2 - 2, tLinie - 10.5, w + 4, 9.5, '#FFFFFF');
  doc.text((x1 + x2) / 2 - w / 2, tLinie - 10, text, { size: 8, bold: true, color: C.dim });
}
/** Senkrechte Bemaßung links (xKante > xLinie) oder rechts (xKante < xLinie) der Kante */
function massSenkrecht(/** @type {any} */ doc, /** @type {number} */ t1, /** @type {number} */ t2, /** @type {number} */ xKante, /** @type {number} */ xLinie, /** @type {string} */ text) {
  const s = Math.sign(xLinie - xKante) || -1;
  doc.line(xKante + 2 * s, t1, xLinie + 3 * s, t1, C.dim, 0.4); doc.line(xKante + 2 * s, t2, xLinie + 3 * s, t2, C.dim, 0.4);
  doc.line(xLinie, t1, xLinie, t2, C.dim, 0.5); pfeil(doc, xLinie, t1, 0, -1); pfeil(doc, xLinie, t2, 0, 1);
  const w = widthOf(text, 8, true), mitte = (t1 + t2) / 2;
  doc.rect(xLinie - 10.5, mitte - w / 2 - 2, 9.5, w + 4, '#FFFFFF');
  doc.textUp(xLinie - 2.5, mitte + w / 2, text, { size: 8, bold: true, color: C.dim });
}

/**
 * Vorder- und Seitenansicht in zwei Feldern nebeneinander, gleicher Maßstab
 * @param {any} doc @param {ProduktblattDaten['masse']} m @param {number} x @param {number} top @param {number} breite @param {number} hoehe
 */
function zeichnung(doc, m, x, top, breite, hoehe) {
  const feldB = (breite - 16) / 2, W = m.breite, H = m.hoehe, D = m.tiefe, B = m.aufstellung.hoehe;
  const s = Math.min((feldB - 78) / Math.max(W, D), (hoehe - 74) / (H + B));
  const boden = top + hoehe - 40;
  for (const [i, titel] of /** @type {[number, string][]} */ ([[0, 'Vorderansicht'], [1, 'Seitenansicht von links']])) {
    const fx = x + i * (feldB + 16);
    doc.frame(fx, top, feldB, hoehe, C.hair, 0.6);
    doc.text(fx + 8, top + 7, titel.toUpperCase(), { size: 7, bold: true, color: C.ink3 });
    const L = i === 0 ? W : D, x0 = fx + 46 + (feldB - 78 - L * s) / 2;
    const X = (/** @type {number} */ mm) => x0 + mm * s, T = (/** @type {number} */ mm) => boden - mm * s;
    doc.line(x0 - 14, boden, X(L) + 14, boden, C.ink3, 0.5);
    for (let hx = x0 - 14; hx < X(L) + 14; hx += 5) doc.line(hx, boden + 0.3, hx - 3, boden + 3.5, '#B7BEC5', 0.3);
    // Aufstellung
    if (m.sockel) {
      doc.path([[X(0), T(0)], [X(L), T(0)], [X(L), T(B)], [X(0), T(B)]], { stroke: C.ink, fill: '#DDE2E6', width: 0.6, close: true });
      if (/Vent/.test(m.aufstellung.code)) for (let mm = 60; mm < L - 40; mm += 45) doc.line(X(mm), T(B * 0.25), X(mm), T(B * 0.75), C.ink3, 0.5);
    } else if (m.rollen) {
      const r = Math.min(B / 2, 45);
      for (const mm of [90, L - 90]) { doc.rect(X(mm - 30), T(B), 60 * s, (B - 2 * r) * s + 0.01, '#B7BEC5'); doc.circle(X(mm), T(r), r * s, { stroke: C.ink, fill: '#8A939C', width: 0.6 }); }
    } else if (B > 0) {
      for (const mm of [35, L - 85]) doc.path([[X(mm), T(0)], [X(mm + 50), T(0)], [X(mm + 50), T(B)], [X(mm), T(B)]], { stroke: C.ink, fill: '#8A939C', width: 0.5, close: true });
    }
    // Schrank
    doc.path([[X(0), T(B)], [X(L), T(B)], [X(L), T(B + H)], [X(0), T(B + H)]], { stroke: C.ink, fill: i === 1 && m.ohneSeitenwaende ? '' : C.body, width: 0.9, close: true });
    doc.line(X(0), T(B + H - 35), X(L), T(B + H - 35), C.ink2, 0.5);   // Dach
    if (i === 0) {
      // Tür(en), Lochung angedeutet, Griff, 19"-Ebene gestrichelt
      const tx = 25, tb = B + 25, tt = B + H - 50;
      doc.path([[X(tx), T(tb)], [X(W - tx), T(tb)], [X(W - tx), T(tt)], [X(tx), T(tt)]], { stroke: C.ink, fill: m.belueftet ? '#E4E8EB' : '#F8F9FA', width: 0.6, close: true });
      if (m.belueftet) for (let mm = tb + 60; mm < tt - 20; mm += 60) doc.line(X(tx + 20), T(mm), X(W - tx - 20), T(mm), '#C3CAD0', 0.3);
      const rail = 482.6 / 2;
      for (const mm of [W / 2 - rail, W / 2 + rail]) doc.path([[X(mm), T(tb + 10)], [X(mm), T(tt - 10)]], { stroke: '#7D93A8', width: 0.5, dash: [3, 2] });
      if (m.zweifluegelig) { doc.line(X(W / 2), T(tb), X(W / 2), T(tt), C.ink, 0.6); for (const g of [W / 2 - 40, W / 2 + 22]) doc.rect(X(g), T(B + H / 2 + 80), 18 * s, 160 * s, C.ink2); }
      else doc.rect(X(tx + 20), T(B + H / 2 + 80), 18 * s, 160 * s, C.ink2);
    } else {
      // Seitenwand bzw. offener Rahmen, Türen vorne (rechts) und hinten (links)
      if (m.ohneSeitenwaende) {
        for (const [a, b] of [[0, 40], [D - 40, D]]) doc.path([[X(a), T(B)], [X(b), T(B)], [X(b), T(B + H)], [X(a), T(B + H)]], { stroke: C.ink, fill: '#DDE2E6', width: 0.5, close: true });
        for (const mm of [B, B + H - 40]) doc.path([[X(40), T(mm)], [X(D - 40), T(mm)], [X(D - 40), T(mm + 40)], [X(40), T(mm + 40)]], { stroke: C.ink, fill: '#DDE2E6', width: 0.5, close: true });
      } else doc.line(X(D / 2), T(B + 20), X(D / 2), T(B + H - 55), '#C3CAD0', 0.4);
      doc.line(X(D - 6), T(B), X(D - 6), T(B + H), C.ink2, 0.4); doc.line(X(6), T(B), X(6), T(B + H), C.ink2, 0.4);
      doc.text(X(D) - widthOf('vorne', 6.5), boden + 5, 'vorne', { size: 6.5, color: C.ink3 });
      doc.text(X(0), boden + 5, 'hinten', { size: 6.5, color: C.ink3 });
    }
    // Bemaßung
    massWaagerecht(doc, X(0), X(L), boden, boden + 26, zahl(L));
    if (i === 0) {
      massSenkrecht(doc, T(B + H), T(B), X(0), X(0) - 18, `${zahl(H)} (${m.he} HE)`);
      if (B > 0) massSenkrecht(doc, T(B + H), T(0), X(W), X(W) + 18, `${zahl(H + B)} gesamt`);
    } else {
      massSenkrecht(doc, T(B + H), T(0), X(0), X(0) - 18, zahl(H + B));
      if (B >= 50) massSenkrecht(doc, T(B), T(0), X(D), X(D) + 18, zahl(B));
    }
  }
  doc.text(x, top + hoehe + 5, `Nennmaße in mm, Maßstab ca. 1 : ${Math.round(1 / (s / 2.8346))}. 19″-Ebene gestrichelt (482,6 mm). Außenmaße mit Anbauteilen siehe oben; verbindlich ist die Fertigungszeichnung.`, { size: 6.8, color: C.ink3 });
}

/* ---------------------------------------------------------------------
   3. PDF
   --------------------------------------------------------------------- */
/**
 * @param {ReturnType<typeof import('./exporters.js').exportPacket>} paket
 * @param {Record<string, any>} werte gespeicherter Rack-Stand (quotes.ui_config_state.values)
 * @param {{ erstelltVon?: string, heute?: Date }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function produktblattPdf(paket, werte, opts = {}) {
  const d = produktblattDaten(paket, werte, opts);
  const doc = createDoc();
  const M = 42, R = PAGE_W - M, CW = R - M, BOTTOM = PAGE_H - 62;
  const logo = await jpegOf(fs.existsSync(path.join(ROOT, LOGO)) ? fs.readFileSync(path.join(ROOT, LOGO)) : null, 600);
  const logoImg = logo ? doc.addImage(logo) : null;
  let y = 0;

  const kopf = (/** @type {boolean} */ erste) => {
    doc.page();
    doc.rect(0, 0, PAGE_W, 5, C.brand);
    if (logoImg) { const h = erste ? 28 : 20; doc.image(logoImg, M, 22, h * logoImg.width / logoImg.height, h); }
    else doc.text(M, 26, 'SCHÄFER IT-Systems', { size: 13, bold: true, color: C.brand });
    const t = 'PRODUKTBLATT FERTIGUNG';
    doc.text(R - widthOf(t, 10, true), 22, t, { size: 10, bold: true, color: C.brandInk });
    const u = `Vorgang ${d.kopf.vorgang} · Version ${d.kopf.version}`;
    doc.text(R - widthOf(u, 8.5), 36, u, { size: 8.5, color: C.ink2 });
    y = erste ? 66 : 56;
  };
  const neueSeite = () => kopf(false);
  const platz = (/** @type {number} */ h) => { if (y + h > BOTTOM) neueSeite(); };
  const abschnitt = (/** @type {string} */ titel, need = 50) => { platz(need); y += 8; doc.text(M, y, titel.toUpperCase(), { size: 8, bold: true, color: C.brandInk }); y += 13; doc.line(M, y, R, y, C.hair, 0.8); y += 6; };

  /* Kopf und Titel */
  kopf(true);
  doc.text(M, y, d.produkt.name, { size: 19, bold: true }); y += 25;
  const unter = [d.produkt.modell, d.produkt.serie, d.produkt.materialnummer ? `Material ${d.produkt.materialnummer}` : ''].filter(Boolean).join(' · ');
  doc.text(M, y, unter, { size: 10, color: C.ink2 }); y += 18;

  /* Kopfdaten als Raster (4 Spalten) */
  const zellen = [['Vorgang', d.kopf.vorgang], ['Datum', d.kopf.datum], ['Stückzahl', String(d.kopf.stueckzahl)], ['Status', d.kopf.status || ''],
    ['Kunde', d.kopf.kunde || '–'], ['Kundennummer (SAP)', d.kopf.kundennummer || '–'], ['Bearbeiter (Vertrieb)', d.kopf.bearbeiter || '–'], ['Erstellt von', d.kopf.erstelltVon || '–']];
  const zb = CW / 4, zh = 30;
  zellen.forEach(([k, v], i) => {
    const cx = M + (i % 4) * zb, cy = y + Math.floor(i / 4) * zh;
    doc.frame(cx, cy, zb, zh, C.hair, 0.5);
    doc.text(cx + 6, cy + 5, k, { size: 7, color: C.ink3 });
    const gr = [9.5, 8.5, 7.5].find(g => widthOf(v, g, true) <= zb - 12) || 7.5;
    doc.text(cx + 6, cy + 15, wrap(v, zb - 12, gr, true)[0] || '', { size: gr, bold: true });
  });
  y += 2 * zh + 6;

  /* Maße und Ausführung (zwei Spalten) */
  abschnitt('Maße und Ausführung', 150);
  const m = d.masse;
  const paare = [
    ['Nennmaß B × H × T', `${zahl(m.breite)} × ${zahl(m.hoehe)} × ${zahl(m.tiefe)} mm`], ['Höheneinheiten', `${m.he} HE (19″)`],
    ['Außenmaß mit Anbauteilen', `${zahl(m.aussen.breite)} × ${zahl(m.aussen.hoehe)} × ${zahl(m.aussen.tiefe)} mm`], ['Aufstellung', m.aufstellung.name],
    ['Gesamthöhe mit Aufstellung', `${zahl(m.gesamthoehe)} mm${m.aufstellung.hoehe ? ` (+ ${zahl(m.aufstellung.hoehe)}${m.aufstellung.code === 'feet' ? ', verstellbar' : ''})` : ''}`], ['Farbe', `${m.farbe.ral} ${m.farbe.name}`],
    ['Fronttür', `${m.tuerVorne}, ${m.teilung}`], ['Rückseite', m.tuerHinten],
    ['Seitenwände', m.seitenwaende], ['Dach', m.dach],
    ['Kühlung', m.kuehlung], ['Schließsystem', m.schloss],
    ['Schutzart / Traglast', [m.schutzart, m.traglastKg ? `${zahl(m.traglastKg)} kg statisch` : ''].filter(Boolean).join(' · ')], ['Rahmenabstand vorne', m.rahmenabstandVorne ? `${m.rahmenabstandVorne} mm` : '–'],
  ];
  const sb = (CW - 20) / 2;
  for (let i = 0; i < paare.length; i += 2) {
    platz(15);
    paare.slice(i, i + 2).forEach(([k, v], j) => {
      const cx = M + j * (sb + 20);
      doc.text(cx, y, k, { size: 8, color: C.ink3 });
      if (k === 'Farbe') { doc.rect(cx + 108, y - 0.5, 9, 9, m.farbe.hex); doc.frame(cx + 108, y - 0.5, 9, 9, C.ink3, 0.4); doc.text(cx + 121, y, v, { size: 8.8, bold: true }); }
      else doc.text(cx + 108, y, wrap(v, sb - 110, 8.8, true)[0] || '', { size: 8.8, bold: true });
    });
    y += 14;
    doc.line(M, y - 3.5, R, y - 3.5, '#EEF0F2', 0.4);
  }

  /* Maßzeichnung */
  abschnitt('Maßzeichnung', 320);
  const zh2 = Math.min(330, BOTTOM - y - 16);
  zeichnung(doc, m, M, y, CW, zh2);
  y += zh2 + 16;

  /* Merkmale mit SAP-Namen */
  // Tabelle möglichst nicht trennen: lieber ganz auf die nächste Seite
  abschnitt('Merkmale (SAP-Variantenkonfiguration)', Math.min(560, 80 + (d.merkmale.length + d.weitere.length) * 14));
  const info = d.sap.unterstuetzt
    ? `Klasse ${d.produkt.klasse} (Klassenart ${d.produkt.klassenart}) · Konfigurierbares Material ${d.produkt.kmat} · Materialvariante ${d.sap.materialvariante || '–'} · Produkthierarchie ${d.produkt.produkthierarchie}`
    : 'Für dieses Grundmodell sind noch keine SAP-Namen festgelegt – gezeigt wird die gespeicherte Merkmalsbewertung des Vorgangs.';
  for (const l of wrap(info, CW, 8)) { doc.text(M, y, l, { size: 8, color: C.ink2 }); y += 11; }
  if (d.sap.unterstuetzt) { doc.text(M, y, 'SAP-Namen sind ein Vorschlag, bis sie in SAP angelegt sind (docs/SAP-KONFIGURATOR-GRUNDLAGE.md).', { size: 7, color: C.ink3 }); y += 11; }
  y += 3;
  const sp = { a: M, b: M + 128, c: M + 262, d: M + 330 };
  const th = (/** @type {string} */ s, /** @type {number} */ x) => doc.text(x, y, s, { size: 7.5, bold: true, color: C.ink3 });
  th('Merkmal', sp.a); th('SAP-Merkmal', sp.b); th('Wert', sp.c); th('Bedeutung', sp.d);
  y += 12; doc.line(M, y - 3, R, y - 3, C.hair, 0.6);
  for (const z of [...d.merkmale, ...d.weitere.map(w => ({ ...w, wert: '', quelle: 'weitere' }))]) {
    const t = wrap(z.text + (z.quelle === 'standard' ? ' (Serie, nicht gespeichert)' : ''), R - sp.d, 8.5);
    const h = Math.max(1, t.length) * 11 + 3;
    platz(h);
    doc.text(sp.a, y, wrap(z.bezeichnung, sp.b - sp.a - 8, 8.5)[0] || '', { size: 8.5 });
    doc.text(sp.b, y, z.sapMerkmal || '–', { size: 8, color: C.brandInk });
    doc.text(sp.c, y, wrap(z.wert, sp.d - sp.c - 6, 8.5, true)[0] || '', { size: 8.5, bold: true });
    t.forEach((l, j) => doc.text(sp.d, y + j * 11, l, { size: 8.5, color: C.ink2 }));
    y += h; doc.line(M, y - 3, R, y - 3, '#EEF0F2', 0.4);
  }
  for (const p of d.sap.probleme) { platz(12); doc.text(M, y, `Achtung: ${p}`, { size: 8, bold: true, color: '#B42318' }); y += 12; }

  /* Materialnummern */
  abschnitt('Materialnummern und Stückliste', 70);
  const sl = { pos: M, mat: M + 32, txt: M + 132, je: R - 66, ges: R };
  doc.text(sl.pos, y, 'Pos.', { size: 7.5, bold: true, color: C.ink3 }); doc.text(sl.mat, y, 'Material', { size: 7.5, bold: true, color: C.ink3 });
  doc.text(sl.txt, y, 'Bezeichnung', { size: 7.5, bold: true, color: C.ink3 });
  doc.text(sl.je - widthOf('je Schrank', 7.5, true), y, 'je Schrank', { size: 7.5, bold: true, color: C.ink3 }); doc.text(sl.ges - widthOf('Menge', 7.5, true), y, 'Menge', { size: 7.5, bold: true, color: C.ink3 });
  y += 12; doc.line(M, y - 3, R, y - 3, C.hair, 0.6);
  for (const a of d.artikel) {
    const t = wrap(a.bezeichnung, sl.je - sl.txt - 50, 8.5, a.rolle === 'main');
    const h = Math.max(1, t.length) * 11 + 4;
    platz(h);
    doc.text(sl.pos, y, String(a.position), { size: 8.5, color: C.ink3 });
    doc.text(sl.mat, y, a.material || '–', { size: 8.5, bold: a.rolle === 'main' });
    t.forEach((l, j) => doc.text(sl.txt, y + j * 11, l, { size: 8.5, bold: a.rolle === 'main' }));
    const je = String(a.jeSchrank ?? ''), mg = String(a.menge);
    doc.text(sl.je - widthOf(je, 8.5), y, je, { size: 8.5 }); doc.text(sl.ges - widthOf(mg, 8.5, true), y, mg, { size: 8.5, bold: true });
    y += h; doc.line(M, y - 3, R, y - 3, '#EEF0F2', 0.4);
  }

  /* Serienausstattung */
  if (d.ausstattung.length) {
    abschnitt('Serienausstattung laut Katalog', 60);
    for (const a of d.ausstattung) {
      const t = wrap(a, CW - 12, 8);
      platz(t.length * 10 + 1);
      doc.text(M, y, '•', { size: 8, color: C.ink3 });
      t.forEach((l, j) => doc.text(M + 10, y + j * 10, l, { size: 8, color: C.ink2 }));
      y += t.length * 10 + 1;
    }
  }

  /* Hinweise */
  abschnitt('Hinweise für die Fertigung', 110);
  if (d.kommentar) for (const l of wrap(`Aus dem Vorgang: ${d.kommentar}`, CW, 8.8)) { platz(12); doc.text(M, y, l, { size: 8.8, color: C.ink2 }); y += 12; }
  for (const p of d.sap.hinweise) for (const l of wrap(p, CW, 8)) { platz(11); doc.text(M, y, l, { size: 8, color: C.ink3 }); y += 11; }
  platz(3 * 17);
  for (let i = 0; i < 3; i++) { y += 17; doc.line(M, y, R, y, C.hair, 0.5); }
  y += 4;

  /* Freigabe */
  const fb = (CW - 2 * 12) / 3, fh = 62;
  abschnitt('Prüfung und Freigabe', fh + 24);
  [['Erstellt (Vertrieb)', d.kopf.bearbeiter || d.kopf.erstelltVon], ['Technisch geprüft', ''], ['Freigabe Fertigung', '']].forEach(([t, name], i) => {
    const fx = M + i * (fb + 12);
    doc.frame(fx, y, fb, fh, C.hair, 0.6);
    doc.text(fx + 7, y + 6, t, { size: 8, bold: true, color: C.ink2 });
    for (const [j, k] of /** @type {[number, string][]} */ ([[0, 'Name'], [1, 'Datum'], [2, 'Unterschrift']])) {
      const ly = y + 30 + j * 13;
      doc.text(fx + 7, ly - 8, k, { size: 6.5, color: C.ink3 });
      doc.line(fx + 52, ly, fx + fb - 8, ly, C.hair, 0.5);
      if (j === 0 && name) doc.text(fx + 54, ly - 9, wrap(name, fb - 64, 8.5)[0] || '', { size: 8.5 });
    }
  });
  y += fh + 8;

  /* Fußzeilen mit Seitenzahl */
  const n = doc.pageCount;
  for (let i = 0; i < n; i++) {
    doc.setPage(i);
    doc.line(M, PAGE_H - 46, R, PAGE_H - 46, C.hair, 0.6);
    doc.text(M, PAGE_H - 39, `SCHÄFER IT-Systems · Produktblatt ${d.kopf.vorgang} · Version ${d.kopf.version} · ${d.produkt.materialnummer}`, { size: 7, color: C.ink3 });
    const r = `Stand ${d.kopf.stand} · Seite ${i + 1} von ${n}`;
    doc.text(R - widthOf(r, 7), PAGE_H - 39, r, { size: 7, color: C.ink3 });
    doc.text(M, PAGE_H - 29, 'Erzeugt aus den gespeicherten Vorgangsdaten des Konfigurators. Maße nach Katalog IT-Rack 05/2024. Nur gültig mit Freigabe.', { size: 6.5, color: C.ink3 });
  }
  return doc.build();
}
