/* =====================================================================
   SCHÄFER Konfigurator Live – Exporte einer Konfiguration
   ---------------------------------------------------------------------
   Inhalt
     1. exportPacket: gemeinsames Datenpaket (gespeicherte Preise sind maßgeblich)
     2. JSON (vollständig), CSV für den SAP-Upload, XLSX (Excel)
     3. SAP IDoc ORDERS05 (Vorlage, derzeit nicht freigeschaltet)
     4. listToXlsx: Liste vieler Konfigurationen für Excel
   ===================================================================== */
import { toCsv, writeXlsx } from './tables.js';

const xmlEsc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sapNum = v => (v === null || v === undefined) ? '' : Number(v).toFixed(2);

/** Gemeinsames Datenpaket für alle Formate */
export function exportPacket({ conf, def, ev, rows, customer, settings }) {
  const qty = conf.quantity || 1;
  return {
    format: 'schaefer-konfiguration', version: 1,
    erstellt: new Date().toISOString(),
    vorgang: { nummer: conf.id, status: conf.status, titel: conf.title, menge: qty, erstelltAm: conf.created_at, uebermitteltAm: conf.submitted_at, quelle: conf.source, kommentar: conf.kommentar || '' },
    kunde: customer ? { kundennummer: customer.kundennummer, firma: customer.firma, ansprechpartner: customer.ansprechpartner, email: customer.email, telefon: customer.telefon, rabatt: customer.rabatt } : (conf.kontakt ? (typeof conf.kontakt === 'string' ? JSON.parse(conf.kontakt) : conf.kontakt) : null),
    produkt: { id: def.id, name: def.name, version: conf.product_version, marke: def.brand || '' },
    nummern: { endproduktnummer: ev.numbers.endNumber, katalogartikel: ev.numbers.isCatalogItem, basisartikel: ev.numbers.base, typenschluessel: ev.numbers.typeKey, konfigurationsschluessel: ev.numbers.canonical },
    merkmale: rows.map(r => ({ gruppe: r.group, merkmal: r.c, sapMerkmal: r.sapName || r.c.toUpperCase(), bezeichnung: r.name, wert: r.value, wertBezeichnung: r.valueName, code: r.code })),
    stueckliste: ev.bom.lines.map((l, i) => ({ position: (i + 1) * 10, rolle: l.role, gruppe: l.group, material: l.sap || l.shop, materialQuelle: l.sap ? 'SAS' : (l.shop ? 'Shop' : ''), sapMaterial: l.sap, shopArtikel: l.shop, bezeichnung: l.text, menge: l.qty * qty, einzelpreis: l.unit, gesamtpreis: l.total === null ? null : Math.round(l.total * qty * 100) / 100 })),
    preise: { waehrung: ev.bom.currency, netto: ev.bom.complete ? Math.round(ev.bom.net * qty * 100) / 100 : null, brutto: ev.bom.complete ? Math.round(ev.bom.gross * qty * 100) / 100 : null, mwst: ev.bom.vat, vollstaendig: ev.bom.complete, kundenrabatt: ev.bom.discount || 0, hinweis: ev.bom.complete ? 'Unverbindliche Preise netto zzgl. USt.' : 'Mindestens eine Position ohne Preis – Gesamtpreis auf Anfrage.' },
    absender: settings && settings.company ? settings.company : undefined,
  };
}

export function toJson(p) { return Buffer.from(JSON.stringify(p, null, 2), 'utf8'); }

/** CSV für den SAP-Upload (z. B. LSMW/Massenpflege oder Excel-Upload VA01): eine Zeile je Position, danach die Merkmalsbewertung */
export function toSapCsv(p) {
  const rows = [['Satzart', 'Vorgang', 'Kundennummer', 'Position', 'Material', 'Materialquelle', 'Menge', 'Einheit', 'Bezeichnung', 'Einzelpreis netto', 'Waehrung', 'Endproduktnummer', 'Typenschluessel']];
  for (const l of p.stueckliste) rows.push(['POS', p.vorgang.nummer, p.kunde && p.kunde.kundennummer || '', l.position, l.material, l.materialQuelle, l.menge, 'ST', l.bezeichnung, l.einzelpreis === null ? '' : l.einzelpreis, p.preise.waehrung, p.nummern.endproduktnummer, p.nummern.typenschluessel]);
  for (const m of p.merkmale) rows.push(['MERKMAL', p.vorgang.nummer, p.kunde && p.kunde.kundennummer || '', 10, p.nummern.basisartikel, '', '', '', m.sapMerkmal, m.code !== '' ? m.code : m.wert, '', p.nummern.endproduktnummer, m.wertBezeichnung]);
  return Buffer.from(toCsv(rows), 'utf8');
}

export function toXlsx(p) {
  const head = [
    ['Feld', 'Wert'],
    ['Vorgang', p.vorgang.nummer], ['Status', p.vorgang.status], ['Titel', p.vorgang.titel], ['Menge', p.vorgang.menge],
    ['Produkt', p.produkt.name], ['Endproduktnummer', p.nummern.endproduktnummer], ['Basisartikel (SAP)', p.nummern.basisartikel], ['Typenschlüssel', p.nummern.typenschluessel],
    ['Kundennummer', p.kunde && p.kunde.kundennummer || ''], ['Firma', p.kunde && (p.kunde.firma || p.kunde.unternehmen) || ''], ['Ansprechpartner', p.kunde && (p.kunde.ansprechpartner || p.kunde.name) || ''],
    ['Netto gesamt', p.preise.netto === null ? 'auf Anfrage' : p.preise.netto], ['Hinweis', p.preise.hinweis], ['Kommentar', p.vorgang.kommentar], ['Erstellt', p.erstellt],
  ];
  const bom = [['Pos.', 'Material (SAP)', 'Shop-Nr.', 'Bezeichnung', 'Menge', 'Einzelpreis netto', 'Gesamt netto', 'Gruppe']].concat(p.stueckliste.map(l => [l.position, l.material, l.shopArtikel, l.bezeichnung, l.menge, l.einzelpreis === null ? 'auf Anfrage' : l.einzelpreis, l.gesamtpreis === null ? 'auf Anfrage' : l.gesamtpreis, l.gruppe]));
  const mk = [['Gruppe', 'Merkmal', 'SAP-Merkmal', 'Wert', 'Code']].concat(p.merkmale.map(m => [m.gruppe, m.bezeichnung, m.sapMerkmal, m.wertBezeichnung, m.code]));
  return writeXlsx([{ name: 'Übersicht', rows: head }, { name: 'Stückliste', rows: bom }, { name: 'Merkmale', rows: mk }]);
}

/** SAP IDoc ORDERS05 (Kundenauftrag/Anfrage) mit Variantenkonfiguration E1CUCFG/E1CUVAL – Vorlage zur Abstimmung mit der SAP-Basis */
export function toIdocXml(p, { sender, receiver, docType, mesType, vkorg, vtweg, spart, auart } = {}) {
  sender = sender || 'SKPLATTFORM'; receiver = receiver || 'SAPERP'; docType = docType || 'ORDERS05'; mesType = mesType || 'ORDERS';
  const d = new Date(); const dat = d.toISOString().slice(0, 10).replace(/-/g, ''); const tim = d.toTimeString().slice(0, 8).replace(/:/g, '');
  const main = p.stueckliste.find(l => l.rolle === 'main') || p.stueckliste[0] || {};
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(`<${docType}>`, '  <IDOC BEGIN="1">');
  lines.push(`    <EDI_DC40 SEGMENT="1"><TABNAM>EDI_DC40</TABNAM><DIRECT>2</DIRECT><IDOCTYP>${docType}</IDOCTYP><MESTYP>${mesType}</MESTYP><SNDPRT>LS</SNDPRT><SNDPRN>${xmlEsc(sender)}</SNDPRN><RCVPRT>LS</RCVPRT><RCVPRN>${xmlEsc(receiver)}</RCVPRN><CREDAT>${dat}</CREDAT><CRETIM>${tim}</CRETIM></EDI_DC40>`);
  lines.push(`    <E1EDK01 SEGMENT="1"><CURCY>${xmlEsc(p.preise.waehrung)}</CURCY><BELNR>${xmlEsc(p.vorgang.nummer)}</BELNR></E1EDK01>`);
  // Organisationsdaten: 012 Auftragsart, 008 Verkaufsorganisation, 007 Vertriebsweg, 006 Sparte
  lines.push(`    <E1EDK14 SEGMENT="1"><QUALF>012</QUALF><ORGID>${xmlEsc(auart || (p.vorgang.status === 'bestellt' ? 'TA' : 'AF'))}</ORGID></E1EDK14>`);
  for (const [qualf, v] of [['008', vkorg], ['007', vtweg], ['006', spart]]) if (v) lines.push(`    <E1EDK14 SEGMENT="1"><QUALF>${qualf}</QUALF><ORGID>${xmlEsc(v)}</ORGID></E1EDK14>`);
  if (p.kunde && p.kunde.kundennummer) lines.push(`    <E1EDKA1 SEGMENT="1"><PARVW>AG</PARVW><PARTN>${xmlEsc(p.kunde.kundennummer)}</PARTN><NAME1>${xmlEsc(p.kunde.firma || '')}</NAME1></E1EDKA1>`);
  lines.push(`    <E1EDK02 SEGMENT="1"><QUALF>001</QUALF><BELNR>${xmlEsc(p.vorgang.nummer)}</BELNR><DATUM>${dat}</DATUM></E1EDK02>`);
  p.stueckliste.forEach((l, i) => {
    lines.push(`    <E1EDP01 SEGMENT="1"><POSEX>${String(l.position).padStart(6, '0')}</POSEX><MENGE>${l.menge}</MENGE><MENEE>ST</MENEE>${l.einzelpreis !== null ? `<VPREI>${sapNum(l.einzelpreis)}</VPREI><PEINH>1</PEINH>` : ''}`);
    lines.push(`      <E1EDP19 SEGMENT="1"><QUALF>002</QUALF><IDTNR>${xmlEsc(l.material)}</IDTNR><KTEXT>${xmlEsc(String(l.bezeichnung).slice(0, 40))}</KTEXT></E1EDP19>`);
    if (l === main) lines.push(`      <E1EDPT1 SEGMENT="1"><TDID>0001</TDID><E1EDPT2 SEGMENT="1"><TDLINE>${xmlEsc('Endproduktnummer ' + p.nummern.endproduktnummer + ' / ' + p.nummern.typenschluessel)}</TDLINE></E1EDPT2></E1EDPT1>`);
    lines.push('    </E1EDP01>');
  });
  // Variantenkonfiguration der Hauptposition (Merkmalsbewertung)
  lines.push(`    <E1CUCFG SEGMENT="1"><POSEX>${String(main.position || 10).padStart(6, '0')}</POSEX><CONFIG_ID>000001</CONFIG_ID><ROOT_ID>00000001</ROOT_ID><COMPLETE>T</COMPLETE><CONSISTENT>T</CONSISTENT>`);
  lines.push(`      <E1CUINS SEGMENT="1"><INST_ID>00000001</INST_ID><OBJ_TYPE>MARA</OBJ_TYPE><CLASS_TYPE>300</CLASS_TYPE><OBJ_KEY>${xmlEsc(p.nummern.basisartikel)}</OBJ_KEY><QUANTITY>${p.vorgang.menge}</QUANTITY></E1CUINS>`);
  for (const m of p.merkmale) lines.push(`      <E1CUVAL SEGMENT="1"><INST_ID>00000001</INST_ID><CHARC>${xmlEsc(m.sapMerkmal)}</CHARC><VALUE>${xmlEsc(m.code !== '' && m.code !== undefined ? m.code : m.wert)}</VALUE><VALUE_TXT>${xmlEsc(m.wertBezeichnung)}</VALUE_TXT></E1CUVAL>`);
  lines.push('    </E1CUCFG>');
  lines.push('  </IDOC>', `</${docType}>`);
  return Buffer.from(lines.join('\n'), 'utf8');
}

/** Übersicht vieler Vorgänge für Excel (Mitarbeiterbereich) */
export function listToXlsx(items) {
  const rows = [['Vorgang', 'Status', 'Eingang', 'Kundennummer', 'Firma', 'Produkt', 'Titel', 'Endproduktnummer', 'Basisartikel', 'Menge', 'Netto', 'Bearbeiter', 'Quelle']];
  for (const c of items) rows.push([c.id, c.statusName, c.submitted_at ? new Date(c.submitted_at).toISOString().slice(0, 10) : '', c.kundennummer || '', c.firma || '', c.productName || c.product_id, c.title || '', c.nummer || '', c.base || '', c.quantity, c.net === null || c.net === undefined ? 'auf Anfrage' : c.net, c.bearbeiter || '', c.source]);
  return writeXlsx([{ name: 'Vorgänge', rows }]);
}
