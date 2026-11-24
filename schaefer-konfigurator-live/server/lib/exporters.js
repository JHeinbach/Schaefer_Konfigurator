/* =====================================================================
   SCHÄFER Konfigurator Live – Exporte einer Konfiguration
   ---------------------------------------------------------------------
   Inhalt
     1. exportPacket: gemeinsames Datenpaket aus den gespeicherten Belegdaten (Preise eingefroren)
     2. JSON (vollständig), CSV für den SAP-Upload, XLSX (Excel)
     3. SAP IDoc ORDERS05 (XML-Vorlage zur Abstimmung mit der SAP-Basis; im Mitarbeiterbereich als format=idoc)
     4. listToXlsx: Liste vieler Konfigurationen für Excel
   ===================================================================== */
import { toCsv, writeXlsx } from './tables.js';

const xmlEsc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sapNum = v => (v === null || v === undefined) ? '' : Number(v).toFixed(2);

const money = v => (v === null || v === undefined ? null : Number(v));   // NUMERIC-Text → Zahl mit höchstens 2 Nachkommastellen

/**
 * Gemeinsames Datenpaket für alle Formate – ausschließlich aus den gespeicherten Belegdaten
 * (quotes, quote_items, quote_characteristic_values), siehe quoteService.exportData().
 */
export function exportPacket({ quote: c, statusCode, sourceCode, items, characteristics, customer, numbers, owner }) {
  const s = c.calculation_snapshot || {};
  const addr = customer ? customer.billing_address || {} : {};
  return {
    format: 'schaefer-konfiguration', version: 2,
    erstellt: new Date().toISOString(),
    vorgang: { nummer: c.quote_number, version: c.version, status: statusCode, titel: c.title, menge: c.quantity, erstelltAm: c.created_at, uebermitteltAm: c.submitted_at, quelle: sourceCode, kommentar: c.notes || '',
      sap: { status: c.sap_sync_status, beleg: c.sap_document_nr || null } },
    kunde: customer
      ? { kundennummer: customer.sap_debitor_id || '', firma: customer.company_name, ansprechpartner: `${customer.contact_first_name} ${customer.contact_last_name}`.trim(), vorname: customer.contact_first_name, nachname: customer.contact_last_name,
          email: customer.email || '', telefon: customer.phone, rabatt: Number(customer.discount_percent), anschrift: { strasse: addr.street || '', plz: addr.postal_code || '', ort: addr.city || '', land: addr.country || '' } }
      : (c.contact || null),
    vertrieb: owner ? { name: owner.full_name, email: owner.email, sapVertriebsbeauftragter: owner.sap_sales_person_code || '' } : null,
    produkt: { id: c.product_id, name: s.productName || c.product_id, version: c.product_version },
    nummern: { endproduktnummer: c.product_number || '', katalogartikel: !!(s.numbers && s.numbers.isCatalogItem), basisartikel: numbers ? numbers.base_material : (s.numbers ? s.numbers.base : ''),
      typenschluessel: numbers ? numbers.type_key : (s.numbers ? s.numbers.typeKey : ''), konfigurationsschluessel: numbers ? numbers.canonical_key : (s.numbers ? s.numbers.canonical : '') },
    merkmale: characteristics.map(m => ({ gruppe: m.group_name, merkmal: m.char_key, sapMerkmal: m.sap_characteristic, bezeichnung: m.characteristic_name, wert: m.value_key, wertBezeichnung: m.value_name, code: m.value_code })),
    stueckliste: items.map(l => ({ position: l.position_nr, rolle: l.item_role === 'MAIN' ? 'main' : 'option', gruppe: l.item_group, material: l.sap_material_nr_snapshot || l.shop_article_nr_snapshot || '',
      materialQuelle: l.sap_material_nr_snapshot ? 'SAS' : (l.shop_article_nr_snapshot ? 'Shop' : ''), sapMaterial: l.sap_material_nr_snapshot || '', shopArtikel: l.shop_article_nr_snapshot || '', artikelschluessel: l.sku_snapshot || '',
      // Grundartikel ohne eigenen Text (Platzhalter aus der Datenbank): Titel des Vorgangs bzw. Produktname
      bezeichnung: l.description === '(ohne Bezeichnung)' && l.item_role === 'MAIN' ? (c.title || s.productName || c.product_id) : l.description, menge: l.quantity, mengeJeEinheit: l.quantity_per_unit, listenpreis: money(l.unit_price_snapshot), rabattProzent: Number(l.discount_percent),
      einzelpreis: money(l.net_unit_price), gesamtpreis: money(l.line_total_net), aufAnfrage: l.price_on_request, ohneArtikel: l.is_material_missing })),
    preise: { waehrung: c.currency, listenpreis: money(c.subtotal_net), rabatt: money(c.discount_total), netto: money(c.total_net), brutto: money(c.total_gross), mwst: Number(c.vat_rate), vollstaendig: c.prices_complete,
      kundenrabatt: Number(c.discount_percent) / 100, hinweis: c.prices_complete ? 'Unverbindliche Preise netto zzgl. USt.' : 'Mindestens eine Position ohne Preis – Gesamtpreis auf Anfrage.' },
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
