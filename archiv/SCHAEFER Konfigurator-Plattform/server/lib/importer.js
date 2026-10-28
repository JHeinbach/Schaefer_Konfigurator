/* SAP-Import: aus einer Materialliste (CSV/XLSX) wird ein Produkt mit Merkmalen, Werten und Artikeltabelle.
   Unterstützte Listen (siehe docs/HANDBUCH-MITARBEITER.md, Kapitel „Produkt aus SAP-Liste“):
   • Materialliste  – je Zeile ein Material mit Merkmalsspalten (Breite, Höhe, Farbe …), Preis, Kurztext
   • Merkmalsliste  – Merkmal; Wert; Bezeichnung (wie SAP CT04/CL24N-Auszug)
   • Preisliste     – Material; Preis (aktualisiert Preise in allen Produkten) */

export const ROLES = {
  material: 'Artikelnummer (SAP-Material)',
  shop: 'Shop-Artikelnummer',
  text: 'Bezeichnung / Kurztext',
  price: 'Preis (netto)',
  merkmal: 'Auswahlmöglichkeit (Merkmal)',
  weight: 'Gewicht (kg)',
  ignore: 'nicht verwenden',
};

export function slug(s) {
  return String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'merkmal';
}
export function parseDecimal(v) {
  if (v === null || v === undefined) return null;
  let s = String(v).trim().replace(/[€\s]|EUR/gi, '');
  if (!s) return null;
  if (/^-?\d{1,3}(\.\d{3})*(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d+(,\d+)$/.test(s)) s = s.replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})*(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const naturalSort = (a, b) => {
  const na = parseDecimal(a), nb = parseDecimal(b);
  if (na !== null && nb !== null) return na - nb;
  return String(a).localeCompare(String(b), 'de', { numeric: true });
};

/** Kopfzeile finden: erste Zeile mit überwiegend Text und ohne leere Zellen in der Mitte */
function findHeader(rows) {
  for (let i = 0; i < Math.min(rows.length, 12); i++) {
    const r = rows[i]; const filled = r.filter(c => c !== '').length;
    if (filled >= 2 && r.filter(c => c !== '' && parseDecimal(c) === null).length >= Math.ceil(filled * 0.6)) return i;
  }
  return 0;
}

/** Spalten untersuchen und Rollen vorschlagen */
export function analyzeTable(rows) {
  const h = findHeader(rows);
  const header = rows[h] || [];
  const data = rows.slice(h + 1).filter(r => r.some(c => c !== ''));
  const cols = header.map((name, i) => {
    const vals = data.map(r => r[i] ?? '').filter(v => v !== '');
    const distinct = [...new Set(vals)];
    const numeric = vals.length && vals.every(v => parseDecimal(v) !== null);
    const n = String(name).toLowerCase();
    let role = 'ignore';
    if (/(kurztext|materialtext|bezeichnung|beschreibung)/.test(n)) role = 'text';
    else if (/^(material|matnr|materialnummer|artikelnummer|artikel-nr|art\.?-?nr|bestellnummer|best\.?-?nr\.?( sas)?|sap)/.test(n) || (/material/.test(n) && !/text|gruppe|art$/.test(n))) role = 'material';
    else if (/shop/.test(n)) role = 'shop';
    else if (/(kurztext|bezeichnung|beschreibung|materialtext|text|name)/.test(n)) role = 'text';
    else if (/(preis|price|netto|vk|kbetr|betrag)/.test(n)) role = 'price';
    else if (/(gewicht|brgew|ntgew|weight)/.test(n)) role = 'weight';
    else if (/(ean|gtin|währung|waehrung|waers|curr|einheit|meins|warengruppe|matkl|werk|sparte|status|erstellt|datum)/.test(n)) role = 'ignore';
    else if (distinct.length >= 1 && distinct.length <= Math.max(40, Math.ceil(data.length * 0.5)) && !(numeric && distinct.length === vals.length && vals.length > 12)) role = 'merkmal';
    return { index: i, header: String(name || `Spalte ${i + 1}`), role, distinct: distinct.length, numeric, samples: distinct.slice(0, 8) };
  });
  // nur eine Material-/Textspalte vorschlagen
  for (const role of ['material', 'text', 'price', 'shop']) { let seen = false; for (const c of cols) if (c.role === role) { if (seen) c.role = 'ignore'; seen = true; } }
  return { headerRow: h, columns: cols, rowCount: data.length, preview: data.slice(0, 12) };
}

/** „Breite [mm]“ → „Breite“ */
function cleanHeader(h) { return String(h || '').replace(/\s*[\[(][^\])]*[\])]\s*/g, ' ').replace(/\s+/g, ' ').trim() || String(h || ''); }

/** Anzeigenamen für Werte: Zahlen bei Maß-Merkmalen mit „mm“, sonst wie geliefert */
function valueName(header, v) {
  const n = parseDecimal(v);
  if (n !== null && /(breite|höhe|hoehe|tiefe|länge|laenge|\[mm\]|\(mm\)| mm$)/i.test(header)) return `${n.toLocaleString('de-DE')} mm`;
  if (n !== null && /(\[kg\]|\(kg\)|last|kg$)/i.test(header)) return `${n.toLocaleString('de-DE')} kg`;
  return String(v);
}
function groupFor(header) {
  if (/(breite|höhe|hoehe|tiefe|länge|laenge|maß|mass|abmess|he$|abteil)/i.test(header)) return 'masse';
  if (/(farbe|ral|color|dekor|oberfläche|oberflaeche)/i.test(header)) return 'farbe';
  return 'ausfuehrung';
}

/** Aus Tabelle + Zuordnung eine neue Produktdefinition (Entwurf) bauen */
export function buildProductFromTable(rows, mapping, meta = {}) {
  const { headerRow, columns } = mapping;
  const data = rows.slice(headerRow + 1).filter(r => r.some(c => c !== ''));
  const col = role => columns.filter(c => c.role === role);
  const matCol = col('material')[0], txtCol = col('text')[0], priceCol = col('price')[0], shopCol = col('shop')[0], wCol = col('weight')[0];
  const merk = col('merkmal');
  if (!matCol) throw new Error('Bitte eine Spalte als „Artikelnummer (SAP-Material)“ festlegen.');
  if (!merk.length) throw new Error('Bitte mindestens eine Spalte als „Auswahlmöglichkeit (Merkmal)“ festlegen.');
  const usedIds = new Set();
  const characteristics = merk.map(c => {
    const label = c.label || cleanHeader(c.header);
    let id = slug(label); while (usedIds.has(id)) id += '-2'; usedIds.add(id);
    let distinct = [...new Set(data.map(r => String(r[c.index] ?? '').trim()).filter(v => v !== ''))];
    // Zahlen aufsteigend sortieren, Texte in der Reihenfolge der Liste lassen (so wie SAP sie liefert)
    if (distinct.every(v => parseDecimal(v) !== null)) distinct.sort(naturalSort);
    const vals = distinct.map(v => { const ral = /RAL\s?(\d{4})/i.exec(v); return { id: ral ? ral[1] : parseDecimal(v) !== null ? String(parseDecimal(v)) : (slug(v) === 'merkmal' ? v : slug(v)), name: valueName(c.header, v), code: ral ? ral[1] : v, sap: v }; });
    // doppelte IDs vermeiden
    const seen = new Set(); vals.forEach(v => { let id = v.id; let k = 2; while (seen.has(id)) id = v.id + '-' + k++; v.id = id; seen.add(id); });
    return { id, name: label, group: groupFor(c.header), type: 'choice', display: vals.length <= 6 ? 'buttons' : 'select', values: vals, default: vals[0] ? vals[0].id : '', sapName: c.header, _col: c.index, _map: Object.fromEntries(distinct.map((d, i) => [d, vals[i].id])) };
  });
  const rowsOut = [];
  let skipped = 0;
  for (const r of data) {
    const sap = String(r[matCol.index] ?? '').trim();
    if (!sap) { skipped++; continue; }
    const v = {};
    let ok = true;
    for (const ch of characteristics) { const raw = String(r[ch._col] ?? '').trim(); if (!raw) { ok = false; break; } v[ch.id] = ch._map[raw]; }
    if (!ok) { skipped++; continue; }
    rowsOut.push({ v, sap, shop: shopCol ? String(r[shopCol.index] ?? '').trim() : '', text: txtCol ? String(r[txtCol.index] ?? '').trim() : '', price: priceCol ? parseDecimal(r[priceCol.index]) : null, weight: wCol ? parseDecimal(r[wCol.index]) : null });
  }
  characteristics.forEach(c => { delete c._col; delete c._map; });
  const groupsUsed = [...new Set(characteristics.map(c => c.group))];
  const groupNames = { masse: 'Maße', farbe: 'Farbe', ausfuehrung: 'Ausführung' };
  const id = slug(meta.id || meta.name || 'neues-produkt');
  const def = {
    schema: 1, id, name: meta.name || 'Neues Produkt (SAP-Import)', family: meta.family || 'betrieb', category: meta.category || '',
    tagline: '', description: '', brand: meta.brand || 'SCHÄFER Betriebseinrichtungen', dataStatus: 'import',
    sources: [{ title: `SAP-Import ${meta.filename || ''}`.trim(), date: new Date().toISOString().slice(0, 10) }],
    images: [], model: meta.model || { type: 'none' },
    groups: ['masse', 'farbe', 'ausfuehrung'].filter(g => groupsUsed.includes(g)).map(g => ({ id: g, name: groupNames[g] })),
    characteristics, rules: [],
    positions: [{ id: 'grundartikel', role: 'main', name: meta.name || 'Grundartikel', group: 'Grundartikel', qty: 1, keys: characteristics.map(c => c.id), rows: rowsOut, restrict: true }],
    pricing: { currency: 'EUR', vat: 0.19, source: `SAP-Import ${new Date().toLocaleDateString('de-DE')}` },
    numbering: { prefix: id.replace(/-/g, '').slice(0, 5).toUpperCase() },
    presets: [],
  };
  return { def, stats: { rows: rowsOut.length, skipped, characteristics: characteristics.length, values: characteristics.reduce((s, c) => s + c.values.length, 0), withPrice: rowsOut.filter(r => r.price !== null).length } };
}

/** Bestehendes Produkt aktualisieren: neue Werte ergänzen, Artikeltabelle ersetzen oder ergänzen, Preise übernehmen */
export function mergeTableIntoProduct(def, rows, mapping, mode = 'ergaenzen') {
  const fresh = buildProductFromTable(rows, mapping, { id: def.id, name: def.name }).def;
  const out = JSON.parse(JSON.stringify(def));
  const log = [];
  // Merkmale über den Namen zuordnen
  const idMap = {};
  for (const fc of fresh.characteristics) {
    let tgt = out.characteristics.find(c => c.id === fc.id || c.name.toLowerCase() === fc.name.toLowerCase() || (c.sapName && c.sapName.toLowerCase() === (fc.sapName || '').toLowerCase()));
    if (!tgt) { out.characteristics.push(fc); tgt = fc; log.push(`Neues Merkmal „${fc.name}“ angelegt.`); }
    idMap[fc.id] = { id: tgt.id, values: {} };
    for (const fv of fc.values) {
      let tv = tgt.values.find(v => String(v.id) === String(fv.id) || String(v.code) === String(fv.code) || String(v.sap) === String(fv.sap) || String(v.name) === String(fv.name));
      if (!tv) { tgt.values.push(fv); tv = fv; log.push(`„${tgt.name}“: neuer Wert „${fv.name}“.`); }
      idMap[fc.id].values[fv.id] = tv.id;
    }
  }
  const main = out.positions.find(p => p.role === 'main');
  const mapped = fresh.positions[0].rows.map(r => ({ ...r, v: Object.fromEntries(Object.entries(r.v).map(([k, v]) => [idMap[k].id, idMap[k].values[v]])) }));
  if (mode === 'preise') {
    let n = 0; const bySap = new Map(mapped.map(r => [r.sap, r.price]));
    for (const p of out.positions) for (const r of p.rows || []) if (bySap.has(r.sap) && bySap.get(r.sap) !== null) { r.price = bySap.get(r.sap); n++; }
    log.push(`${n} Preise aktualisiert.`);
  } else if (mode === 'ersetzen') {
    main.rows = mapped; main.keys = [...new Set([...(main.keys || []), ...mapped.flatMap(r => Object.keys(r.v))])];
    log.push(`Artikeltabelle ersetzt: ${mapped.length} Zeilen.`);
  } else {
    const key = r => JSON.stringify(Object.entries(r.v).sort());
    const existing = new Map(main.rows.map(r => [key(r), r])); let added = 0, updated = 0;
    for (const r of mapped) { const e = existing.get(key(r)); if (e) { Object.assign(e, { sap: r.sap || e.sap, text: r.text || e.text, price: r.price ?? e.price, shop: r.shop || e.shop }); updated++; } else { main.rows.push(r); added++; } }
    main.keys = [...new Set([...(main.keys || []), ...mapped.flatMap(r => Object.keys(r.v))])];
    log.push(`${added} neue und ${updated} aktualisierte Zeilen in der Artikeltabelle.`);
  }
  return { def: out, log };
}

/** Merkmalsliste (Merkmal; Wert; Bezeichnung) → Merkmale ergänzen */
export function mergeCharacteristicList(def, rows, cols) {
  const out = JSON.parse(JSON.stringify(def)); const log = [];
  const data = rows.slice(cols.headerRow + 1);
  for (const r of data) {
    const cName = String(r[cols.merkmal] ?? '').trim(); const vId = String(r[cols.wert] ?? '').trim(); const vName = String(r[cols.bezeichnung] ?? vId).trim() || vId;
    if (!cName || !vId) continue;
    let ch = out.characteristics.find(c => c.id === slug(cName) || c.sapName === cName || c.name === cName);
    if (!ch) { ch = { id: slug(cName), name: cols.merkmalText !== undefined ? String(r[cols.merkmalText] || cName) : cName, sapName: cName, type: 'choice', group: (out.groups[0] || {}).id, values: [] }; out.characteristics.push(ch); log.push(`Neues Merkmal „${ch.name}“.`); }
    if (!ch.values.some(v => String(v.id) === vId || String(v.sap) === vId)) { ch.values.push({ id: slug(vId) === 'merkmal' ? vId : slug(vId), name: vName, code: vId, sap: vId }); log.push(`„${ch.name}“: Wert „${vName}“ ergänzt.`); }
  }
  return { def: out, log };
}

/** Preisliste (Material; Preis) einlesen */
export function readPriceList(rows, cols) {
  const list = {}; let n = 0;
  for (const r of rows.slice(cols.headerRow + 1)) {
    const sap = String(r[cols.material] ?? '').trim(); const p = parseDecimal(r[cols.price]);
    if (sap && p !== null) { list[sap] = p; n++; }
  }
  return { list, count: n };
}
