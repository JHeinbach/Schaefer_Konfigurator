/* =====================================================================
   Produktdefinitionen aus dem Shop-Abruf (data/seed/quellen/shop):
   Schubladenschränke, Werkbänke, TETRIS SOLID, Kleiderspinde.
   Jede Variante des Shops wird eine Zeile der Artikeltabelle (SAP-Material,
   Shop-Nummer, Preis netto, Lieferzeit). Die Merkmale entstehen aus den
   technischen Daten; die Regel-Engine lässt nur Kombinationen zu, die es gibt.
   ===================================================================== */
import { sasPages, articlesOf, num } from './shopdaten.mjs';

const TODAY = '07.10.2026';
export const SRC_SHOP2 = { title: 'SCHÄFER Shop – Varianten, SAP-Materialnummern und Preise (Abruf über tools/shop-abruf.mjs)', url: 'https://www.schaefer-shop.de', date: '2026-10-07' };
const SRC_SITE = { title: 'SCHÄFER Betriebseinrichtungen – Betrieb/Büro (Produktbilder und Texte)', url: 'https://www.schaefer-betriebseinrichtungen.com/de/', date: '2026-10-07' };
const fmt = n => Number(n).toLocaleString('de-DE');
const RAL_WORDS = [[/wei(ß|ss)alu/i, '9006'], [/hellsilber|silber/i, '9006'], [/lichtgrau/i, '7035'], [/enzianblau/i, '5010'], [/lichtblau/i, '5012'], [/wasserblau/i, '5021'], [/rubinrot/i, '3003'], [/anthrazit/i, '7016'], [/rapsgelb/i, '1021'], [/signalgelb/i, '1003'], [/goldgelb/i, '1004'], [/t(ü|ue)rkisgr(ü|ue)n/i, '6016'], [/schwarz/i, '9005'], [/wei(ß|ss)/i, '9016']];
export const ralOf = s => { for (const [re, c] of RAL_WORDS) if (re.test(String(s || ''))) return c; return null; };
const RAL_NAME = { '7035': 'Lichtgrau', '9006': 'Weißaluminium', '5010': 'Enzianblau', '5012': 'Lichtblau', '5021': 'Wasserblau', '3003': 'Rubinrot', '7016': 'Anthrazitgrau', '1021': 'Rapsgelb', '1003': 'Signalgelb', '1004': 'Goldgelb', '6016': 'Türkisgrün', '9005': 'Tiefschwarz', '9016': 'Verkehrsweiß' };
const ralName = c => `${RAL_NAME[c] || 'RAL'} RAL ${c}`;
const clean = s => String(s || '').replace(/^Schäfer Shop (Genius|Select|Pure) /, '').replace(/\s+/g, ' ').trim();
const mmv = (id, extra = {}) => ({ id: String(id), name: `${fmt(id)} mm`, code: String(id), ...extra });
const byNum = (a, b) => Number(a) - Number(b);

/** Artikeltabelle aus Shopartikeln: doppelte Kombinationen → der Artikel mit Preis und SAP-Nummer gewinnt */
function rowsFrom(list) {
  const map = new Map();
  for (const r of list) {
    const k = JSON.stringify(r.v), old = map.get(k);
    const score = x => (x.price != null ? 2 : 0) + (x.sap ? 1 : 0);
    if (!old || score(r) > score(old)) map.set(k, r);
  }
  return [...map.values()];
}
const row = (v, a) => ({ v, sap: /^B?\d{6,}/.test(a.sap || '') ? a.sap : '', shop: String(a.id), text: clean(a.name), price: typeof a.price === 'number' ? a.price : null });
const leadTimes = rows => Object.fromEntries(rows.filter(r => r._lz).map(r => [r.shop, r._lz]));
function valuesOf(rows, key, mk) { return [...new Set(rows.map(r => r.v[key]))].map(mk); }

/* =====================================================================
   Schubladenschränke (Werkstatt)
   ===================================================================== */
export function schubladenschrank() {
  const SERIE = [
    { id: '27-27', re: /27-27/, name: 'Schubladenschrank 27-27', code: '27-27', d: 'B 564 × T 572 mm – kompakt, als Untertischelement oder Standschrank.' },
    { id: '27-36', re: /27-36/, name: 'Schubladenschrank 27-36', code: '27-36', d: 'B 564 × T 725 mm – tiefe Schubladen für große Teile.' },
    { id: '36-36', re: /36-36/, name: 'Schubladenschrank 36-36', code: '36-36', d: 'B 717 × T 725 mm, Höhen 800 bis 1.450 mm, 4 bis 9 Schubladen.' },
    { id: '54-36', re: /54-36/, name: 'Schubladenschrank WSK 54-36', code: 'WSK54-36', d: 'B 1.023 × T 725 mm, 6 bis 10 Schubladen.' },
    { id: '64-36', re: /64-36/, name: 'Schubladenschrank 64-36', code: '64-36', d: 'B 1.193 × T 725 mm, 7 oder 10 breite Schubladen.' },
    { id: '78-36', re: /78-36/, name: 'Schubladenschrank WSK 78-36 E', code: 'WSK78-36', d: 'B 1.431 × T 725 mm – extrabreite Schubladen.' },
    { id: '18-27', re: /18-27/, name: 'Schubladenschrank WSK 18-27 mit Rollen', code: 'WSK18-27', base: 'rollen', top: 'gummimatte', d: 'Fahrbar: 4 Lenkrollen (2 mit Feststeller), Abdeckung mit Gummimatte und Schiebegriffen.' },
    { id: 'sf70', re: /\bSF 70\b/, name: 'Schubladenschrank SF 70', code: 'SF70', handle: 'etikett', d: '7 Schubladen à 108 mm mit Etikettenschildern.' },
    { id: 'sfr70', re: /\bSFR 70\b/, name: 'Schubladenschrank SFR 70 mit Rollen', code: 'SFR70', handle: 'etikett', base: 'rollen', d: '7 Schubladen à 108 mm, fahrbar.' },
    { id: 'sf90', re: /\bSF 90\b/, name: 'Schubladenschrank SF 90', code: 'SF90', handle: 'etikett', d: '9 Schubladen à 108 mm mit Etikettenschildern.' },
    { id: 'sf120', re: /\bSF 120\b/, name: 'Schubladenschrank SF 120', code: 'SF120', handle: 'etikett', cols: '2', d: '12 Schubladen in zwei Reihen, Etikettenschilder, abschließbar.' },
    { id: 'sf180', re: /\bSF 180\b/, name: 'Schubladenschrank SF 180', code: 'SF180', handle: 'etikett', cols: '2', d: '18 Schubladen in zwei Reihen, Etikettenschilder.' },
    { id: 'sb', re: /\bSB\b/, name: 'Werkbank-Schubladenschrank SB', code: 'SB', d: 'Für die Modul-Werkbank: 4, 5 oder 7 Schubladen, 80 kg.' },
  ];
  const raw = [];
  for (const p of sasPages().filter(p => p.fam === 'schubladenschrank')) {
    const s = SERIE.find(x => x.re.test(p.title)); if (!s) continue;
    for (const a of articlesOf(p)) {
      const t = a.tech, n = num(t['Anzahl Schubladen']); if (!n) continue;
      const hs = String(t['Schubladenhöhe außen [mm]'] || t['Blendenhöhe [mm]'] || t['Schubladenhöhe [mm]'] || '').replace(/\s*mm\b/g, '').replace(/;/g, ',').replace(/(\d)\s*x\s*(\d)/g, '$1 x $2').replace(/\s+/g, ' ').trim();
      const k = ralOf(t['Farbe Korpus'] || String(t['Farbe'] || '').split('/')[0]), f = ralOf(t['Farbe Front'] || String(t['Farbe'] || '').split('/')[1] || t['Farbe']);
      if (!k || !f) continue;
      const kg = String(num(t['Traglast Schublade [kg]']) || '');
      const r = row({ serie: s.id, hoehe: String(num(t['Höhe [mm]'])), aufteilung: `${n}:${hs || n + ' Schübe'}`, traglast: kg, farbe: `${k}-${f}` }, a);
      r._w = num(t['Breite [mm]']); r._d = num(t['Tiefe [mm]']); r._n = n; r._hs = hs; r._lz = a.lieferzeit;
      raw.push(r);
    }
  }
  const rows = rowsFrom(raw);
  const serieVals = SERIE.filter(s => rows.some(r => r.v.serie === s.id)).map(s => {
    const r = rows.find(x => x.v.serie === s.id);
    return { id: s.id, name: s.name, code: s.code, w: r._w, d: r._d, cols: s.cols || '1', handle: s.handle || 'leiste', base: s.base || 'sockel', top: s.top || 'blech', description: `${s.d} B ${fmt(r._w)} × T ${fmt(r._d)} mm.` };
  });
  const aufVals = valuesOf(rows, 'aufteilung', id => { const r = rows.find(x => x.v.aufteilung === id); return { id, name: `${r._n} Schübe${r._hs ? ` (${r._hs.replace(/ x /g, ' × ')} mm)` : ''}`, code: `${r._n}S`, n: r._n, hs: r._hs }; });
  const hVals = valuesOf(rows, 'hoehe', h => mmv(h)).sort((a, b) => byNum(a.id, b.id));
  const kgVals = valuesOf(rows, 'traglast', kg => ({ id: kg, name: `${kg} kg je Schublade`, code: `${kg}KG` })).sort((a, b) => byNum(a.id, b.id));
  const farbVals = valuesOf(rows, 'farbe', id => { const [k, f] = id.split('-'); return { id, name: `${RAL_NAME[k]} / ${RAL_NAME[f]}`, korpus: k, front: f, code: id }; });
  const pick = (vals, pref) => (vals.find(v => v.id === pref) || vals[0]).id;
  return {
    schema: 1, id: 'schubladenschrank', name: 'Schubladenschrank', family: 'betrieb', category: 'Schubladenschränke', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Werkstatt-Schubladenschränke 27-27 bis 78-36, WSK und SF – Vollauszug, Zentralverriegelung, 75 oder 200 kg je Schublade',
    description: 'Schubladenschränke aus Stahl für Werkstatt und Lager: Schubladen mit Vollauszug und durchgehender Aluminium-Griffleiste (SF: Griffe mit Etikettenschildern), Zentralverriegelung und Einzelauszugssperre, Traglast 75 oder 200 kg je Schublade. Viele Höhen und Schubladenaufteilungen, Korpus und Fronten in mehreren Farben, wahlweise fahrbar mit Gummimatte.',
    facts: [{ label: 'Breiten', value: '411 – 1.431 mm' }, { label: 'Tiefen', value: '500 / 572 / 725 mm' }, { label: 'Höhen', value: '400 – 1.450 mm' }, { label: 'Traglast', value: '75 / 200 kg je Schublade' }, { label: 'Auszug', value: 'Vollauszug, Zentralverriegelung' }],
    dataStatus: 'shop', sources: [SRC_SHOP2, SRC_SITE], images: [],
    groups: [{ id: 'modell', name: 'Baureihe', view: 'hero' }, { id: 'aufteilung', name: 'Höhe & Schubladen', view: 'open' }, { id: 'farbe', name: 'Farbe', view: 'front' }],
    characteristics: [
      { id: 'serie', name: 'Baureihe', group: 'modell', type: 'choice', display: 'cards', default: pick(serieVals, '36-36'), values: serieVals },
      { id: 'hoehe', name: 'Höhe', group: 'aufteilung', type: 'choice', display: 'buttons', default: pick(hVals, '800'), values: hVals },
      { id: 'aufteilung', name: 'Schubladen', group: 'aufteilung', type: 'choice', display: 'select', default: aufVals[0].id, values: aufVals, help: 'Schubladenhöhen von oben nach unten (Blendenhöhen).' },
      { id: 'traglast', name: 'Traglast', group: 'aufteilung', type: 'choice', display: 'buttons', default: pick(kgVals, '75'), values: kgVals },
      { id: 'farbe', name: 'Farbe Korpus / Fronten', group: 'farbe', type: 'choice', display: 'swatches', default: pick(farbVals, '7035-5010'), values: farbVals },
    ],
    rules: [],
    positions: [{ id: 'schrank', role: 'main', name: 'Schubladenschrank', group: 'Schrank', qty: 1, keys: ['serie', 'hoehe', 'aufteilung', 'traglast', 'farbe'], rows: rows.map(({ v, sap, shop, text, price }) => ({ v, sap, shop, text, price })), restrict: true }],
    lieferzeiten: leadTimes(rows),
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY}` },
    numbering: { prefix: 'SS', typeKeyOrder: ['serie', 'hoehe', 'aufteilung', 'traglast', 'farbe'] },
    model: { type: 'builder', builder: 'drawers', params: { width: '{serie.w}', depth: '{serie.d}', height: '{hoehe}', columns: '{serie.cols}', drawers: '{aufteilung.n}', drawerHeights: '{aufteilung.hs}', bodyColor: '{farbe.korpus}', frontColor: '{farbe.front}', handle: '{serie.handle}', base: '{serie.base}', top: '{serie.top}', lock: true, nameplate: true } },
    presets: [
      { id: 'werkstatt', name: 'Werkstatt 36-36, 7 Schübe', description: 'B 717 × T 725 × H 1.000 mm – Allrounder für Kleinteile und Werkzeug.', values: { serie: '36-36' } },
      { id: 'fahrbar', name: 'Fahrbarer Schubladenschrank', description: 'WSK 18-27 mit Lenkrollen und Gummimatte.', values: { serie: '18-27' } },
      { id: 'kleinteile', name: 'Kleinteilemagazin SF 120', description: '12 Schubladen mit Etikettenschildern.', values: { serie: 'sf120' } },
    ],
    _sort: 25,
  };
}

/* =====================================================================
   Kasten- und mobile Werkbänke PW / PWi
   ===================================================================== */
export function werkbank() {
  const MOD = [
    { id: 'pwi150-0', re: /^(?!Mobile).*PWi 150-0/, name: 'Kastenwerkbank PWi 150-0', w: 1500, uw: 1230, layout: 'ST,ST', mobile: false, d: '2 Abteile mit je 1 Schublade (180 mm) über einem Türschrank.' },
    { id: 'pw200-3', re: /PW 200-3/, name: 'Kastenwerkbank PW 200-3', w: 2000, uw: 1840, layout: 'T,T,T', mobile: false, d: '3 Türschränke mit je 1 Fachboden.' },
    { id: 'pw200-4', re: /PW 200-4/, name: 'Kastenwerkbank PW 200-4', w: 2000, uw: 1840, layout: 'T,S3,T', mobile: false, d: '2 Türschränke, mittig 3 Schubladen (Zentralverriegelung).' },
    { id: 'pw300-0', re: /PW 300-0/, name: 'Kastenwerkbank PW 300-0', w: 3000, uw: 2820, layout: 'ST,ST,O,ST,ST', mobile: false, d: '4 Abteile mit Schublade und Türschrank, mittig offenes Fach.' },
    { id: 'pw300-1', re: /PW 300-1/, name: 'Kastenwerkbank PW 300-1', w: 3000, uw: 2820, layout: 'T,O,O,O,T', mobile: false, d: '2 Türschränke, 3 offene Fächer mit Fachboden.' },
    { id: 'pw300-2', re: /PW 300-2/, name: 'Kastenwerkbank PW 300-2', w: 3000, uw: 2820, layout: 'T,S9,O,S9,T', mobile: false, d: '2 Türschränke, 2 Schubladenblöcke (90/180/270 mm), offenes Mittelfach.' },
    { id: 'pwi150-0m', re: /Mobile.*PWi 150-0/, name: 'Mobile Werkbank PWi 150-0', w: 1500, uw: 1230, layout: 'ST,ST', mobile: true, d: 'Fahrbar: 2 Abteile mit Schublade und Türschrank.' },
    { id: 'pwi150-1m', re: /Mobile.*PWi 150-1/, name: 'Mobile Werkbank PWi 150-1', w: 1500, uw: 1230, layout: 'O,T', mobile: true, d: 'Fahrbar: offenes Fach mit Fachboden und Türschrank.' },
    { id: 'pwi150-3m', re: /Mobile.*PWi 150-3/, name: 'Mobile Werkbank PWi 150-3', w: 1500, uw: 1230, layout: 'T,ST', mobile: true, d: 'Fahrbar: Türschrank sowie Schublade über Türschrank.' },
  ];
  const PLATTE = { 'Multiplex-Arbeitsplatte': 'multiplex', 'Multiplex-Arbeitsplatte mit Stahlkante': 'stahlkante', 'Multiplex-Arbeitsplatte mit Stahlabdeckung': 'stahlabdeckung', 'MDF-Platte': 'mdf' };
  const COL = { '020': ['7035', '7035'], '111': ['7035', '5010'], '120': ['7035', '7016'], '210': ['9006', '7016'], '211': ['9006', '5010'], '023': ['9006', '9006'] };
  const raw = [];
  for (const p of sasPages().filter(p => p.fam === 'werkbank')) {
    const m = MOD.find(x => x.re.test(p.title)); if (!m) continue;
    for (const a of articlesOf(p)) {
      const pl = PLATTE[a.tech['Plattenart']]; if (!pl) continue;
      let col = /(\d{3})$/.exec(a.sap || '');
      col = col && COL[col[1]] ? col[1] : null;
      if (!col) { const k = ralOf(a.tech['Farbe Korpus'] || a.tech['Farbe Gestell']), f = ralOf(a.tech['Farbe Front']); col = Object.keys(COL).find(c => COL[c][0] === k && COL[c][1] === f) || null; }
      if (!col) continue;
      const r = row({ modell: m.id, farbe: col, platte: pl }, a); r._lz = a.lieferzeit; raw.push(r);
    }
  }
  const rows = rowsFrom(raw);
  const modVals = MOD.filter(m => rows.some(r => r.v.modell === m.id)).map(m => ({ id: m.id, name: m.name, code: m.name.split(' ').slice(-1)[0] + (m.mobile ? 'M' : ''), w: m.w, uw: m.uw, layout: m.layout, mobile: m.mobile ? 'ja' : 'nein', description: `${m.d} B ${fmt(m.w)} × T 700 × H 840 mm, ${m.mobile ? 'Tragkraft 400 kg, 4 Lenkrollen (2 mit Feststeller)' : 'Tragkraft 750 kg, Stellfüße'}.` }));
  const colNames = { '020': 'Lichtgrau / Lichtgrau', '111': 'Lichtgrau / Enzianblau', '120': 'Lichtgrau / Anthrazitgrau', '210': 'Weißaluminium / Anthrazitgrau', '211': 'Weißaluminium / Enzianblau', '023': 'Weißaluminium / Weißaluminium' };
  const colVals = Object.keys(COL).filter(c => rows.some(r => r.v.farbe === c)).map(c => ({ id: c, name: colNames[c], korpus: COL[c][0], front: COL[c][1], code: c }));
  const plVals = [
    { id: 'multiplex', name: 'Buche-Multiplex 40 mm', code: 'MP', description: 'Massiv wirkende Buchen-Multiplexplatte, mit Leinölfirnis behandelt – griffig, robust, nachbearbeitbar.' },
    { id: 'stahlkante', name: 'Multiplex mit Stahlkante', code: 'MPK', description: 'Vorderkante mit verzinktem Stahlprofil gegen Stöße beim Bearbeiten schwerer Teile.' },
    { id: 'stahlabdeckung', name: 'Multiplex mit Stahlabdeckung', code: 'MPS', description: 'Verzinkte Stahlabdeckung – für Öl, Schweißspritzer und harte Beanspruchung.' },
    { id: 'mdf', name: 'MDF-Platte', code: 'MDF', description: 'Mitteldichte Faserplatte, melaminharzbeschichtet.' },
  ].filter(v => rows.some(r => r.v.platte === v.id));
  return {
    schema: 1, id: 'werkbank', name: 'Kastenwerkbank', family: 'betrieb', category: 'Arbeitsplätze', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Kasten- und mobile Werkbänke 1.500 bis 3.000 mm – Unterbau mit Türschränken, Schubladen und offenen Fächern',
    description: 'Werkbänke mit 40 mm starker Arbeitsplatte (Buche-Multiplex, mit Stahlkante oder Stahlabdeckung, alternativ MDF) und Aufkantung, Gestell aus Stahl-Vierkantrohr. Der Unterbau aus Türschränken, Schubladen und offenen Fächern ist abschließbar; die mobilen Werkbänke fahren auf vier Lenkrollen. Gestell und Fronten in sechs Farbkombinationen.',
    facts: [{ label: 'Breiten', value: '1.500 / 2.000 / 3.000 mm' }, { label: 'Tiefe', value: '700 mm' }, { label: 'Arbeitshöhe', value: '840 mm' }, { label: 'Tragkraft', value: 'bis 750 kg (mobil 400 kg)' }, { label: 'Platte', value: '40 mm' }],
    dataStatus: 'shop', sources: [SRC_SHOP2, SRC_SITE], images: [],
    groups: [{ id: 'modell', name: 'Werkbank', view: 'hero' }, { id: 'platte', name: 'Arbeitsplatte', view: 'v-detail' }, { id: 'farbe', name: 'Farbe', view: 'front' }],
    characteristics: [
      { id: 'modell', name: 'Modell', group: 'modell', type: 'choice', display: 'cards', default: modVals.find(v => v.id === 'pw200-3') ? 'pw200-3' : modVals[0].id, values: modVals },
      { id: 'platte', name: 'Arbeitsplatte', group: 'platte', type: 'choice', display: 'cards', default: 'multiplex', values: plVals },
      { id: 'farbe', name: 'Farbe Gestell / Fronten', group: 'farbe', type: 'choice', display: 'swatches', default: '020', values: colVals },
    ],
    rules: [],
    positions: [{ id: 'werkbank', role: 'main', name: 'Werkbank', group: 'Werkbank', qty: 1, keys: ['modell', 'farbe', 'platte'], rows: rows.map(({ v, sap, shop, text, price }) => ({ v, sap, shop, text, price })), restrict: true }],
    lieferzeiten: leadTimes(rows),
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY}` },
    numbering: { prefix: 'PW', typeKeyOrder: ['modell', 'platte', 'farbe'] },
    model: { type: 'builder', builder: 'bench', params: { width: '{modell.w}', depth: 700, height: 840, unitWidth: '{modell.uw}', layout: '{modell.layout}', top: '{platte}', frameColor: '{farbe.korpus}', frontColor: '{farbe.front}', mobile: '{modell.mobile}' } },
    presets: [
      { id: 'instandhaltung', name: 'Instandhaltung', description: 'PW 200-4: Türschränke und Schubladen, Multiplex mit Stahlkante.', values: { modell: 'pw200-4', platte: 'stahlkante', farbe: '111' } },
      { id: 'mobil', name: 'Mobile Werkbank', description: 'PWi 150-1, fahrbar, offenes Fach und Türschrank.', values: { modell: 'pwi150-1m', platte: 'multiplex', farbe: '120' } },
      { id: 'lang', name: 'Werkbankzeile 3 m', description: 'PW 300-2 mit zwei Schubladenblöcken.', values: { modell: 'pw300-2', platte: 'multiplex', farbe: '211' } },
    ],
    _sort: 15,
  };
}

/* =====================================================================
   TETRIS SOLID – Büroschranksystem
   ===================================================================== */
export function tetris() {
  const TYP = [
    { id: 'fluegel2', re: /Flügeltürenschrank TETRIS SOLID, 2 OH/, name: 'Flügeltürenschrank 2 OH', code: 'FT2', h: 818, front: 'doors', fb: 1, topT: 19 },
    { id: 'fluegel3', re: /Flügeltürenschrank TETRIS SOLID, 3 OH/, name: 'Flügeltürenschrank 3 OH', code: 'FT3', h: 1170, front: 'doors', fb: 2, topT: 19 },
    { id: 'schiebe2', re: /Schiebetürenschrank TETRIS SOLID, 2 OH/, name: 'Schiebetürenschrank 2 OH', code: 'ST2', h: 818, front: 'sliding', fb: 1, topT: 19 },
    { id: 'schiebe3', re: /Schiebetürenschrank TETRIS SOLID, 3 OH/, name: 'Schiebetürenschrank 3 OH', code: 'ST3', h: 1170, front: 'sliding', fb: 2, topT: 19 },
    { id: 'rollladen2', re: /Querrollladenschrank TETRIS SOLID, 2 OH/, name: 'Querrollladenschrank 2 OH', code: 'RL2', h: 818, front: 'roller', fb: 1, topT: 19 },
    { id: 'rollladen3', re: /Querrollladenschrank TETRIS SOLID, 3 OH/, name: 'Querrollladenschrank 3 OH', code: 'RL3', h: 1170, front: 'roller', fb: 2, topT: 19 },
    { id: 'beistell', re: /Beistellschrank TETRIS/, name: 'Beistellschrank in Schreibtischhöhe', code: 'BS', h: 720, front: 'sliding', fb: 1, topT: 25 },
    { id: 'aufsatz', re: /Aufsatzschrank TETRIS/, name: 'Aufsatzschrank 1 OH', code: 'AS', h: 383, front: 'doors', fb: 0, topT: 0 },
    { id: 'registratur2', re: /registraturschrank TETRIS.*2 OH|Hängeregistraturschrank TETRIS SOLID, 2 OH/, name: 'Hängeregistraturschrank 2 OH', code: 'HR2', h: 818, front: 'hr', hr: 2, fb: 0, topT: 19 },
    { id: 'registratur3', re: /registraturschrank TETRIS.*3 OH|3 Schübe, 3 OH/, name: 'Hängeregistraturschrank 3 OH', code: 'HR3', h: 1170, front: 'hr', hr: 3, fb: 0, topT: 19 },
    { id: 'kombi-glas5', re: /Kombischrank TETRIS SOLID, 5 OH, Glas/, name: 'Kombischrank 5 OH: oben Glas-, unten Flügeltüren', code: 'KG5', h: 2143, front: 'glass', lower: 'doors', lf: 0.4, fb: 4, topT: 0 },
    { id: 'kombi-glas6', re: /Kombischrank TETRIS SOLID, 6 OH, Glas/, name: 'Kombischrank 6 OH: oben Glas-, unten Flügeltüren', code: 'KG6', h: 2239, front: 'glass', lower: 'doors', lf: 0.34, fb: 5, topT: 0 },
    { id: 'kombi-hr5', re: /Kombischrank TETRIS SOLID, 5 OH, B 800 mm, oben Flügel/, name: 'Kombischrank 5 OH: oben Flügeltüren, unten Hängeregistratur', code: 'KH5', h: 2143, front: 'doors', lower: 'hr', lf: 0.4, hr: 2, fb: 2, topT: 0 },
    { id: 'kombi-hr6', re: /Kombischrank TETRIS SOLID, 6 OH, B 800 mm, oben Flügel/, name: 'Kombischrank 6 OH: oben Flügeltüren, unten Hängeregistratur', code: 'KH6', h: 2239, front: 'doors', lower: 'hr', lf: 0.34, hr: 2, fb: 3, topT: 0 },
    { id: 'glas5', re: /Glastürenschrank TETRIS/, name: 'Glastürenschrank 5 OH', code: 'GT5', h: 2239, front: 'glass', fb: 4, topT: 0 },
  ];
  const DEK = [['buche', /buche/i, 'Buche-Dekor'], ['ahorn', /ahorn/i, 'Ahorn-Dekor'], ['kirsche', /kirsche/i, 'Kirsche Romana'], ['silber', /silber/i, 'Silber'], ['lichtgrau', /lichtgrau/i, 'Lichtgrau'], ['weiss', /wei(ß|ss)(?!alu)/i, 'Weiß']];
  const dekorOf = (a, tail) => { const src = [a.tech['Farbe Front'], a.tech['Farbe Abdeckplatte'], a.tech['Farbe Platte'], a.tech['Farbe'], tail].filter(Boolean).join(' '); for (const [id, re] of DEK) if (re.test(src)) return id; return null; };
  const raw = [];
  for (const p of sasPages().filter(p => p.fam === 'tetris')) for (const a of articlesOf(p)) {
    const name = clean(a.name), typ = TYP.find(t => t.re.test(name) || t.re.test(p.title)); if (!typ || typ.id.startsWith('registratur') && !/registratur/i.test(name)) continue;
    const ty = typ.id.startsWith('registratur') ? (/3 OH/.test(name) ? TYP.find(t => t.id === 'registratur3') : TYP.find(t => t.id === 'registratur2')) : typ;
    if (a.price == null || !a.sap) continue;   // Auslaufvarianten ohne Preis nicht anbieten
    const tail = name.split(',').slice(-1)[0];
    const dekor = dekorOf(a, tail); if (!dekor) continue;
    const b = num(a.tech['Breite [mm]']) || num((/B (\d{3,4})/.exec(name) || [])[1]); if (!b) continue;
    const r = row({ typ: ty.id, breite: String(b), dekor }, a); r._lz = a.lieferzeit; raw.push(r);
  }
  const rows = rowsFrom(raw);
  const typVals = TYP.filter(t => rows.some(r => r.v.typ === t.id)).map(t => ({ id: t.id, name: t.name, code: t.code, h: t.h, front: t.front, lower: t.lower || 'none', lf: t.lf || 0.4, hr: t.hr || 2, fb: t.fb, topT: t.topT, description: `Höhe ${fmt(t.h)} mm${t.topT ? ` inkl. ${t.topT}-mm-Abdeckplatte` : ''}, Tiefe 413 mm.` }));
  const dekVals = DEK.filter(([id]) => rows.some(r => r.v.dekor === id)).map(([id, , nm]) => ({ id, name: nm, code: id.toUpperCase().slice(0, 3), ral: id === 'lichtgrau' ? '7035' : id === 'weiss' ? '9016' : id === 'silber' ? '9006' : undefined, description: id === 'buche' || id === 'ahorn' || id === 'kirsche' ? 'Melaminharzbeschichtete Fronten und Abdeckplatte in Holzoptik.' : 'Fronten und Abdeckplatte melaminharzbeschichtet.' }));
  const bVals = valuesOf(rows, 'breite', b => mmv(b)).sort((a, c) => byNum(a.id, c.id));
  return {
    schema: 1, id: 'tetris', name: 'Büroschranksystem TETRIS SOLID', family: 'buero', category: 'Büroschränke & Regale', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Flügel-, Schiebe-, Rollladen-, Glas- und Registraturschränke mit Stahlkorpus und Dekorfronten',
    description: 'TETRIS SOLID verbindet einen Stahlkorpus in Weißaluminium mit Fronten und Abdeckplatten in Weiß, Lichtgrau, Buche- oder Ahorndekor. Schränke in 1, 2, 3, 5 und 6 Ordnerhöhen, Breiten 800 bis 1.600 mm, abschließbar, mit Bügelgriffen und Sockelblende – vom Beistellschrank in Schreibtischhöhe bis zum Kombischrank mit Hängeregistratur.',
    facts: [{ label: 'Ordnerhöhen', value: '1 / 2 / 3 / 5 / 6 OH' }, { label: 'Breiten', value: '800 / 1.000 / 1.200 / 1.600 mm' }, { label: 'Tiefe', value: '413 mm' }, { label: 'Korpus', value: 'Stahl, weißaluminium' }],
    dataStatus: 'shop', sources: [SRC_SHOP2, SRC_SITE], images: [],
    groups: [{ id: 'modell', name: 'Schranktyp', view: 'hero' }, { id: 'masse', name: 'Breite', view: 'front' }, { id: 'dekor', name: 'Dekor', view: 'hero' }],
    characteristics: [
      { id: 'typ', name: 'Schranktyp', group: 'modell', type: 'choice', display: 'cards', default: typVals.find(v => v.id === 'fluegel2') ? 'fluegel2' : typVals[0].id, values: typVals },
      { id: 'breite', name: 'Breite', group: 'masse', type: 'choice', display: 'buttons', default: bVals.find(v => v.id === '800') ? '800' : bVals[0].id, values: bVals },
      { id: 'dekor', name: 'Dekor Fronten / Abdeckplatte', group: 'dekor', type: 'choice', display: 'cards', default: dekVals.find(v => v.id === 'buche') ? 'buche' : dekVals[0].id, values: dekVals },
    ],
    rules: [],
    positions: [{ id: 'schrank', role: 'main', name: 'TETRIS SOLID', group: 'Schrank', qty: 1, keys: ['typ', 'breite', 'dekor'], rows: rows.map(({ v, sap, shop, text, price }) => ({ v, sap, shop, text, price })), restrict: true }],
    lieferzeiten: leadTimes(rows),
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY}` },
    numbering: { prefix: 'TS', typeKeyOrder: ['typ', 'breite', 'dekor'] },
    model: { type: 'builder', builder: 'cabinet', params: { width: '{breite}', height: '{typ.h}', depth: 413, bodyColor: '9006', frontColor: '9006', front: '{typ.front}', lower: '{typ.lower}', lowerFrac: '{typ.lf}', hrDrawers: '{typ.hr}', doorStyle: 'overlay', handle: 'buegel', lock: 'zylinder', base: 'sockelblende', baseHeight: 45, shelves: '{typ.fb}', shelfType: 'lackiert', frontDecor: '{dekor}', topPlate: '{dekor}', topThickness: '{typ.topT}', contents: 'ordner', nameplate: false } },
    presets: [
      { id: 'sideboard', name: 'Sideboard am Schreibtisch', description: 'Beistellschrank 1.600 mm, Schiebetüren, Buche-Dekor.', values: { typ: 'beistell', breite: '1600', dekor: 'buche' } },
      { id: 'akten', name: 'Aktenschrank 3 OH', description: 'Flügeltürenschrank 1.200 mm, Ahorn-Dekor.', values: { typ: 'fluegel3', breite: '1200', dekor: 'ahorn' } },
      { id: 'registratur', name: 'Registratur 3 OH', description: 'Hängeregistraturschrank 800 mm, Weiß.', values: { typ: 'registratur3', breite: '800', dekor: 'weiss' } },
    ],
    _sort: 62,
  };
}

/* =====================================================================
   Kleiderspinde (Genius, Select, Pure) – ein- und doppelstöckig, Materialspinde
   ===================================================================== */
export function spindShop() {
  const LOCK = s => /sicherheitsdrehriegel/i.test(s) ? 'sicherheitsdrehriegel' : /drehriegel/i.test(s) ? 'drehriegel' : /zylinder/i.test(s) ? 'zylinder' : null;
  const raw = [];
  for (const p of sasPages().filter(p => p.fam === 'spind')) {
    if (!/spind/i.test(p.title) || /Sockel f(ü|ue)r|F(ü|ue)(ss|ß)e f(ü|ue)r|Trennwand|Schrägdach|Sitzbank f(ü|ue)r|Schuhrost/i.test(p.title)) continue;
    const motiv = /gelochten Streifen/i.test(p.title) ? 'lochstreifen' : /Genius/i.test(p.title) ? 'lochfeld' : 'schlitze';
    const typ = /Materialspind/i.test(p.title) && !/Kleider/i.test(p.title) ? 'material' : 'kleider';
    for (const a of articlesOf(p)) {
      const t = a.tech, ab = String(t['Anzahl Abteile [St.]'] || ''), mm = /(\d)\s*x\s*(\d)/.exec(ab);
      const n = mm ? Number(mm[1]) : num(ab), tiers = mm ? Number(mm[2]) : 1;
      const cw = num(t['Abteilbreite [mm]']), unter = { Sockel: 'sockel', 'Füße': 'fuesse', Sitzbank: 'sitzbank' }[t['Unterbau']];
      const lock = LOCK(t['Schließsystem'] || a.name), k = ralOf(t['Farbe Korpus']), d = ralOf(t['Farbe Tür'] || t['Farbe']);
      if (!n || !cw || !unter || !lock || !k || !d) continue;
      const r = row({ typ, motiv, etagen: String(tiers), abteile: String(n), abteilbreite: String(cw), unterbau: unter, verschluss: lock, korpus: k, tuer: d }, a); r._lz = a.lieferzeit;
      raw.push(r);
    }
  }
  const rows = rowsFrom(raw);
  const has = (key, id) => rows.some(r => r.v[key] === id);
  const vals = (key, list) => list.filter(v => has(key, v.id));
  return {
    schema: 1, id: 'spind', name: 'Kleiderspind', family: 'betrieb', category: 'Spinde & Garderobe', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Kleider- und Materialspinde: 1–4 Abteile, ein- oder doppelstöckig, auf Füßen, Sockel oder mit Sitzbank',
    description: 'Spinde aus einbrennlackiertem Stahlblech für Umkleide- und Sozialräume: durchgehende Türen mit Lüftungsfeldern (Lochfelder, gelochte Streifen oder Lüftungsschlitze), je Abteil Hutboden und Kleiderstange mit Haken bzw. Fachböden beim Materialspind. Verschluss mit Zylinderschloss, Drehriegel oder Sicherheits-Drehriegel für Vorhängeschlösser. Unterbau mit Füßen, Sockel oder Sitzbank; 30 Jahre Garantie.',
    facts: [{ label: 'Abteile', value: '1–4, auch doppelstöckig' }, { label: 'Abteilbreite', value: '300 / 400 mm' }, { label: 'Höhe', value: '1.800 / 1.850 / 2.120 mm' }, { label: 'Tiefe', value: '500 mm' }],
    dataStatus: 'shop', sources: [SRC_SHOP2, SRC_SITE], images: [],
    groups: [{ id: 'modell', name: 'Ausführung', view: 'hero' }, { id: 'masse', name: 'Abteile & Maße', view: 'front' }, { id: 'unterbau', name: 'Unterbau', view: 'hero' }, { id: 'verschluss', name: 'Verschluss', view: 'v-detail' }, { id: 'farbe', name: 'Farben', view: 'hero' }],
    characteristics: [
      { id: 'typ', name: 'Spindart', group: 'modell', type: 'choice', display: 'cards', default: 'kleider', values: vals('typ', [{ id: 'kleider', name: 'Kleiderspind', code: 'KS', description: 'Je Abteil Hutboden und Kleiderstange mit verschiebbaren Haken.' }, { id: 'material', name: 'Materialspind', code: 'MS', description: 'Mit Fachböden für Material, Ordner und Werkzeug.' }]) },
      { id: 'motiv', name: 'Türausführung', group: 'modell', type: 'choice', display: 'cards', default: has('motiv', 'lochfeld') ? 'lochfeld' : 'schlitze', values: vals('motiv', [{ id: 'lochfeld', name: 'Lochfelder oben und unten', code: 'LF', description: 'Versetzte Rundlochung oben und unten (Genius).' }, { id: 'lochstreifen', name: 'Gelochter Streifen', code: 'LS', description: 'Durchgehender gelochter Mittelstreifen mit Namensschildhalter (Select).' }, { id: 'schlitze', name: 'Lüftungsschlitze', code: 'SL', description: 'Klassische Lüftungsschlitze oben und unten.' }]) },
      { id: 'etagen', name: 'Etagen', group: 'masse', type: 'choice', display: 'buttons', default: '1', values: vals('etagen', [{ id: '1', name: 'einstöckig', code: '' }, { id: '2', name: 'doppelstöckig', code: '2X' }]) },
      { id: 'abteile', name: 'Abteile (nebeneinander)', group: 'masse', type: 'choice', display: 'buttons', default: '3', values: vals('abteile', ['1', '2', '3', '4'].map(n => ({ id: n, name: `${n} Abteil${n === '1' ? '' : 'e'}`, code: `${n}A` }))) },
      { id: 'abteilbreite', name: 'Abteilbreite', group: 'masse', type: 'choice', display: 'buttons', default: '300', values: vals('abteilbreite', ['300', '400', '630'].map(b => mmv(b))) },
      { id: 'unterbau', name: 'Unterbau', group: 'unterbau', type: 'choice', display: 'cards', default: 'fuesse', values: vals('unterbau', [{ id: 'fuesse', name: 'Füße (150 mm)', code: 'FU', description: 'Gesamthöhe 1.850 mm – Boden darunter leicht zu reinigen.' }, { id: 'sockel', name: 'Sockel (100 mm)', code: 'SO', description: 'Gesamthöhe 1.800 mm, geschlossener Sockel.' }, { id: 'sitzbank', name: 'Mit Sitzbank', code: 'SB', description: 'Untergestellte Sitzbank mit Buchenholzleisten – Gesamthöhe 2.120 mm, Tiefe 820 mm.' }]) },
      { id: 'verschluss', name: 'Verschluss', group: 'verschluss', type: 'choice', display: 'cards', default: 'zylinder', values: vals('verschluss', [{ id: 'zylinder', name: 'Zylinderschloss', code: 'ZY', lock: 'zylinder', description: 'Mit 2 Schlüsseln.' }, { id: 'drehriegel', name: 'Drehriegel für Vorhängeschloss', code: 'DR', lock: 'drehriegel', description: 'Für Vorhängeschlösser mit 5–7 mm Bügel.' }, { id: 'sicherheitsdrehriegel', name: 'Sicherheits-Drehriegel', code: 'SD', lock: 'sicherheitsdrehriegel', description: 'Besonders robust, für Vorhängeschlösser.' }]) },
      { id: 'korpus', name: 'Farbe Korpus', group: 'farbe', type: 'choice', display: 'swatches', default: '7035', values: vals('korpus', ['7035', '9006', '7016'].map(c => ({ id: c, name: ralName(c), code: 'K' + c }))) },
      { id: 'tuer', name: 'Farbe Türen', group: 'farbe', type: 'choice', display: 'swatches', default: '5010', values: vals('tuer', ['7035', '5010', '1021', '3003', '7016', '5021', '1003'].map(c => ({ id: c, name: ralName(c), code: 'T' + c }))) },
    ],
    rules: [],
    positions: [{ id: 'spind', role: 'main', name: 'Spind', group: 'Spind', qty: 1, keys: ['typ', 'motiv', 'etagen', 'abteile', 'abteilbreite', 'unterbau', 'verschluss', 'korpus', 'tuer'], rows: rows.map(({ v, sap, shop, text, price }) => ({ v, sap, shop, text, price })), restrict: true }],
    lieferzeiten: leadTimes(rows),
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY}` },
    numbering: { prefix: 'KS', typeKeyOrder: ['typ', 'motiv', 'etagen', 'abteile', 'abteilbreite', 'unterbau', 'verschluss', 'korpus', 'tuer'] },
    model: { type: 'builder', builder: 'locker', params: { compartments: '{abteile}', compWidth: '{abteilbreite}', tiers: '{etagen}', height: 1700, depth: 500, base: '{unterbau}', doorStyle: '{motiv}', lock: '{verschluss.lock}', bodyColor: '{korpus}', doorColor: '{tuer}', baseColor: '9005', nameplate: true, shelves: '{typ}' } },
    presets: [
      { id: 'umkleide', name: 'Umkleide mit Sitzbank', description: '4 Abteile à 300 mm, Sitzbank, Zylinderschloss.', values: { typ: 'kleider', motiv: 'lochfeld', etagen: '1', abteile: '4', abteilbreite: '300', unterbau: 'sitzbank', verschluss: 'zylinder', korpus: '7035', tuer: '5010' } },
      { id: 'doppel', name: 'Doppelstöckig', description: '3 × 2 Abteile – viele Fächer auf wenig Fläche.', values: { etagen: '2', abteile: '3' } },
      { id: 'streifen', name: 'Mit gelochten Streifen', description: '3 Abteile, Sockel, Namensschildhalter.', values: { motiv: 'lochstreifen', abteile: '3', unterbau: 'sockel' } },
    ],
    _sort: 55,
  };
}
