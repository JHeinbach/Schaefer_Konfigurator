// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Rack-Engine auf dem Server (ohne Datenbank)
   ---------------------------------------------------------------------
   Inhalt
     1. Laden: Katalog, Artikel, Regeln, Produkte und Stückliste aus rack/src (10, 11, 12, 13, 20) –
        derselbe Code wie im Rack-Konfigurator – in einem abgeschotteten node:vm-Kontext
     2. evaluateRack(def, values, discountPercent): Auswahl normalisieren (Katalogregeln), Stückliste und
        Preise in Cent; Ergebnis im Format der allgemeinen Regel-Engine (Evaluation, SummaryRow)
     3. rackDefinitions(): Startdefinitionen der sechs Grundmodelle (Erstbefüllung, tools/rack)
     4. checkRackDefinition(def): Prüfung einer Rack-Produktdefinition (Befunde wie shared/product-check.js)
     5. rackVariante(model, code, maße): Gibt es eine Ausführung des Grundmodells mit genau dieser Bestellnummer? (PIM-Abgleich)
     6. rackMasse(values): Nenn- und Außenmaße, Aufstellung, Ausstattung eines gespeicherten Rack-Stands (Produktblatt, server/lib/produktblatt.js)

   „Dem Browser wird nichts geglaubt“: Beim Speichern rechnet ruleEngineService.evaluateConfiguration()
   für Produkte mit engine: 'rack' hiermit neu. Der Kontext enthält keine Netz-, Datei- oder Prozesszugriffe.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT } from './config.js';
import { checkRackProductData } from '../../shared/rack-product-check.js';
import * as ProductEngine from '../../shared/engine.js';
const { extendedNumber } = ProductEngine;

const SRC = path.join(ROOT, 'rack', 'src');
const PARTS = ['10-catalog.js', '11-products.js', '12-rules.js', '13-produkte.js', '20-engine.js'];
const EXPORTS = ['registerExternalProducts', 'installProducts', 'normalize', 'bom', 'checkReport', 'rackSummary', 'rackCanonical', 'rackDefinition', 'productOf', 'articleNumber',
  'configTitle', 'configTitleShort', 'PX_KINDS', 'COOLING', 'MODELS', 'MODEL_ORDER', 'SERIES', 'COLORS', 'PORTFOLIO', 'PUBLIC_PRICES', 'P', 'BASE_STATE', 'portfolioFor', 'artKey', 'DEVICES', 'productsFor', 'DOORS',
  'outerDims', 'rackHeightMm', 'BASES', 'LOCKS', 'modelEquipment'];

/* 1. Laden (einmal je Prozess) */
/** @type {Record<string, any> | null} */
let api = null;
function load() {
  if (api) return api;
  const code = PARTS.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n;\n') + `\n;globalThis.__rack = { ${EXPORTS.join(', ')} };`;
  // Nur, was der Katalogcode zum Laden braucht: keine Seite, kein Netz, keine Dateien
  const ctx = vm.createContext({ ProductEngine, console, window: {}, location: { search: '', protocol: 'https:', hostname: 'server' }, URLSearchParams, Intl, Date, Math, JSON });
  vm.runInContext(code, ctx, { filename: 'rack-engine.js', timeout: 5000 });
  api = /** @type {Record<string, any>} */ (ctx.__rack);
  return api;
}

/** Zubehör aus den PIM-Daten dem Server-Katalog hinzufügen (sonst würde normalize() unbekannte Artikel verwerfen) @param {{ id: string, name: string, cat?: string, sub?: string, fest?: boolean }[]} list @param {{ ersetzen?: boolean }} [o] ersetzen: Liste ist vollständig, frühere Zuordnungen entfallen */
export function registriereExternesZubehoer(list, o = {}) { return load().registerExternalProducts(list, o); }

/* 2. Auswerten */
const cents = (/** @type {number | null} */ v) => (v === null || v === undefined ? null : Math.round(Number(v) * 100));
/**
 * @param {import('./data/domain.types.js').ProductDefinition} def Rack-Produktdefinition (veröffentlichte Version oder Entwurf)
 * @param {Record<string, unknown> | null | undefined} values Auswahl aus dem Browser (wird vollständig neu normalisiert)
 * @param {number} [discountPercent]
 * @returns {{ ev: import('./data/domain.types.js').Evaluation, rows: import('./data/domain.types.js').SummaryRow[] }}
 */
export function evaluateRack(def, values, discountPercent = 0) {
  const R = load();
  R.installProducts([def]);
  // Nur bekannte Merkmale übernehmen – unbekannte Felder aus dem Browser (z. B. Preise) werden verworfen
  const raw = values && typeof values === 'object' ? JSON.parse(JSON.stringify(values)) : {};
  const known = new Set([...Object.keys(R.BASE_STATE), ...(def.characteristics || []).map(c => c.id), 'product']);
  const input = Object.fromEntries(Object.entries(raw).filter(([k]) => known.has(k)));
  const s = R.normalize({ ...input, product: def.id });
  const b = R.bom(s);
  const pct = Math.max(0, Math.min(100, Number(discountPercent) || 0));
  const lines = b.lines.map((/** @type {any} */ l, /** @type {number} */ i) => {
    const listUnitCents = cents(l.unit);
    const unitCents = listUnitCents === null ? null : Math.round(listUnitCents * (100 - pct) / 100);
    const totalCents = unitCents === null ? null : unitCents * l.qty;
    return {
      pos: l.pos || `${l.group}:${i + 1}`, role: /** @type {'main' | 'option'} */ (i === 0 ? 'main' : 'option'), group: l.group, sap: l.id || '', shop: l.shop && l.shop.shop ? String(l.shop.shop) : '',
      text: [l.name, l.detail].filter(Boolean).join(' – ').slice(0, 400), qty: l.qty,
      unit: unitCents === null ? null : unitCents / 100, total: totalCents === null ? null : totalCents / 100,
      listUnit: listUnitCents === null ? null : listUnitCents / 100, listUnitCents, unitCents, totalCents, weight: null, missing: false, variant: null,
    };
  });
  const complete = lines.every((/** @type {any} */ l) => l.listUnitCents !== null);
  const netCents = complete ? lines.reduce((/** @type {number} */ a, /** @type {any} */ l) => a + l.totalCents, 0) : 0;
  const vat = Number.isFinite(def.pricing?.vat) ? Number(def.pricing?.vat) : 0.19;
  const grossCents = Math.round(netCents * (1 + vat));
  const canonical = R.rackCanonical(s);
  const prefix = String((def.numbering && def.numbering.prefix) || 'RACK').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'RACK';
  const configured = extendedNumber(prefix, canonical, 5);
  const report = R.checkReport(s);
  /** @type {import('./data/domain.types.js').Problem[]} */
  const problems = (report.items || []).filter((/** @type {any} */ x) => x.level === 'err' || x.level === 'warn')
    .map((/** @type {any} */ x) => ({ level: x.level === 'err' ? 'fehler' : 'hinweis', message: String(x.title || x.text || '') }));
  const rows = R.rackSummary(s);
  const clean = JSON.parse(JSON.stringify(s));
  for (const k of Object.keys(clean)) if (k.startsWith('_')) delete clean[k];
  return {
    ev: {
      values: clean, state: { article: b.article ? b.article.art : '', title: R.configTitle(s) },
      adjustments: (s._fixed || []).map((/** @type {any} */ f) => ({ c: String(f.id || ''), from: '', to: '', reason: String(f.text || '') })),
      valid: !problems.some(p => p.level === 'fehler'), problems,
      bom: { lines, net: netCents / 100, netCents, complete, gross: grossCents / 100, grossCents, vat, currency: 'EUR', mainMissing: false, discount: pct / 100 },
      numbers: { canonical, base: lines[0] ? lines[0].sap : '', typeKey: b.article ? String(b.article.art || '') : '', endNumber: configured, configuredNumber: configured, isCatalogItem: false },
    },
    rows,
  };
}

/* 3. Startdefinitionen */
/** @returns {Array<import('./data/domain.types.js').ProductDefinition>} */
export function rackDefinitions() { const R = load(); return R.MODEL_ORDER.map((/** @type {string} */ m) => R.rackDefinition(m)); }
/** Laufzeitdaten für den Produkteditor: Grundmodelle, Baureihen, Portfolio und alle Artikel mit Shop-Preis */
export function rackCatalogInfo() {
  const R = load();
  const models = R.MODEL_ORDER.map((/** @type {string} */ id) => {
    const M = R.MODELS[id], S = R.SERIES[M.series];
    const entries = R.PORTFOLIO.filter((/** @type {any} */ e) => e.m === id);
    const uniq = (/** @type {number[]} */ a) => [...new Set(a)].sort((x, y) => x - y);
    return { id, name: M.name, line: M.line, series: M.series, colors: S.colors.map((/** @type {string} */ c) => ({ id: c, name: `${R.COLORS[c].ral} ${R.COLORS[c].name}`, hex: R.COLORS[c].hex })),
      widths: id === 'nt' ? [] : uniq(entries.map((/** @type {any} */ e) => e.w)), hes: id === 'nt' ? S.hes : uniq(entries.map((/** @type {any} */ e) => e.he)),
      depths: id === 'nt' ? S.depths : uniq(entries.map((/** @type {any} */ e) => e.d)), ntVariants: id === 'nt' ? Object.entries(S.variants).map(([k, v]) => ({ id: k, name: /** @type {any} */ (v).name })) : [] };
  });
  // Komplettschränke je Grundmodell mit Bestellnummer (für die Preisliste im Produkteditor): alle Katalogeinträge × Farben
  R.installProducts([]);
  const cabinets = [];
  const seen = new Set();
  const push = (/** @type {Record<string, any>} */ st, /** @type {string} */ label) => {
    const n = R.normalize(st), art = R.artKey(R.articleNumber(n));
    if (!art || seen.has(art)) return; seen.add(art);
    cabinets.push({ id: art, model: n.model, name: `${R.configTitleShort(n)} · ${label} · ${R.COLORS[n.color].ral}` });
  };
  for (const e of R.PORTFOLIO) for (const color of R.SERIES[R.MODELS[e.m].series].colors) {
    const kind = e.m === 'px' ? R.PX_KINDS[e.k] : null;
    push({ model: e.m, width: e.w, he: e.he, depth: e.d, color, doorStyle: e.dbl ? 'double' : 'single', compartments: e.comp, cooling: e.fans ? 'roof2' : 'passive', sides: 'closed', ...(kind ? { doorFront: kind.doorFront, doorRear: kind.doorRear } : {}) },
      `${e.w} × ${e.he} HE × ${e.d}${e.dbl ? ', zweiflügelig' : ''}${e.fans ? ', 2 Lüfter' : ''}${e.comp > 1 ? `, ${e.comp} Abteile` : ''}`);
  }
  const NT = R.SERIES.nt;
  for (const [v, V] of Object.entries(NT.variants)) for (const he of /** @type {any} */ (V).hes || NT.hes) for (const d of /** @type {any} */ (V).depths) push({ model: 'nt', ntVariant: v, he, depth: d === 650 ? 500 : d }, `${he} HE · T ${d}`);
  const articles = R.P.map((/** @type {any} */ p) => ({ id: R.artKey(p.id), name: p.name, cat: p.cat, sub: p.sub || '', series: (p.fits && p.fits.series) || null }));
  const shop = Object.entries(R.PUBLIC_PRICES).map(([id, v]) => ({ id, price: /** @type {any} */ (v).price, shop: /** @type {any} */ (v).shop }));
  return { models, articles, shop, cabinets, reservedFields: [...Object.keys(R.BASE_STATE), 'product', '__proto__', 'constructor', 'prototype'], entries: JSON.parse(JSON.stringify(R.PORTFOLIO)) };
}

/* 4. Prüfen */
/** @param {Record<string, any>} def @returns {Array<{ level: 'fehler' | 'hinweis', message: string, step?: string }>} */
export function checkRackDefinition(def) {
  const out = checkRackProductData(def, rackCatalogInfo());
  if (out.some(i => i.step === 'grunddaten')) return out;
  try { evaluateRack(/** @type {any} */ (def), {}); }
  catch (e) { out.push({ level: 'fehler', message: 'Die Standardausführung lässt sich nicht berechnen: ' + /** @type {Error} */ (e).message, step: 'ausfuehrungen', hint: 'Ausführungen prüfen.' }); }
  return out;
}

/* 5. PIM-Abgleich: Artikelnummer ↔ Ausführung */
const ohneB = (/** @type {string} */ c) => String(c).replace(/^B(?=\d)/, '');
/** Zusätzliche Merkmale je Grundmodell, die in der Bestellnummer stecken */
const EXTRA = /** @type {Record<string, Record<string, unknown>[]>} */ ({
  is1colo: [{ compartments: 2 }, { compartments: 3 }], is1network: [{ cooling: 'passive' }, { cooling: 'roof2' }], px: [{ planes: 2 }, { planes: 1 }],
  nt: ['std', 'mini', 'slim', 'flat', '3part'].map(v => ({ ntVariant: v })),
});
/**
 * Sucht die Ausführung des Grundmodells, deren Bestellnummer genau dem PIM-Code entspricht. Maße und Farbe kommen aus dem PIM;
 * Türen, Seitenwände und modellabhängige Merkmale werden durchprobiert. Gilt nur, wenn die Katalogregeln die Ausführung zulassen.
 * @param {string} model @param {string} code @param {{ w: number, he: number, d: number, ral: string }} m
 * @returns {Record<string, unknown> | null} Auswahl (width, he, depth, color, doorFront, doorRear, doorStyle, sides, …)
 */
export function rackVariante(model, code, m) {
  const R = load(), M = R.MODELS[model];
  if (!M || !R.COLORS[m.ral]) return null;
  const ziel = ohneB(code), tueren = Object.keys(R.DOORS);
  /** @type {Record<string, unknown> | null} */
  let roh = null;
  suche: for (const extra of EXTRA[model] || [{}]) for (const sides of ['closed', 'none']) for (const doorStyle of ['single', 'double']) for (const doorFront of tueren) for (const doorRear of tueren) {
    const s = { ...R.BASE_STATE, model, series: M.series, width: m.w, he: m.he, depth: m.d, color: m.ral, doorFront, doorRear, doorStyle, sides, ...extra };
    let nr = '';
    try { nr = R.articleNumber(s); } catch { continue; }
    if (ohneB(nr) === ziel) { roh = { width: m.w, he: m.he, depth: m.d, color: m.ral, doorFront, doorRear, doorStyle, sides, ...extra }; break suche; }
  }
  if (!roh) return null;
  // Gegenprobe mit den Katalogregeln: Bleibt die Ausführung nach dem Normalisieren dieselbe Bestellnummer?
  const basis = R.rackDefinition(model);
  R.installProducts([basis]);
  const s = R.normalize({ ...roh, model, product: basis.id });
  return ohneB(R.articleNumber(s)) === ziel ? roh : null;
}
/** Kennungen der Grundmodelle mit Namen (Auswahl in der Verwaltung) @returns {{ id: string, name: string }[]} */
export function rackModelle() { const R = load(); return R.MODEL_ORDER.map((/** @type {string} */ id) => ({ id, name: R.MODELS[id].name })); }
/** Untergruppen je Kategorie, wie sie der Zubehörkatalog schon kennt (Auswahl beim Einordnen von PIM-Zubehör) @returns {Record<string, string[]>} */
export function rackUntergruppen() {
  /** @type {Record<string, string[]>} */
  const out = {};
  for (const p of load().P) if (p.cat && p.sub && !p.pim && !(out[p.cat] ||= []).includes(p.sub)) out[p.cat].push(p.sub);
  return out;
}

/* 6. Maße und Ausstattung für das Produktblatt */
/**
 * Maße eines gespeicherten (schon normalisierten) Rack-Stands, z. B. quotes.ui_config_state.values. Rechnet nicht neu und ändert nichts.
 * Nennmaße wie in den Bestelltabellen; Außenmaße mit Zuschlägen laut Katalog (Tür +6, Seitenwand +4,5, Dach +10,5 mm).
 * @param {Record<string, any> | null | undefined} values
 */
export function rackMasse(values) {
  const R = load();
  const s = { ...JSON.parse(JSON.stringify(R.BASE_STATE)), ...(values && typeof values === 'object' ? JSON.parse(JSON.stringify(values)) : {}) };
  if (!R.MODELS[s.model]) return null;
  s.series = R.MODELS[s.model].series;
  const S = R.SERIES[s.series], a = R.outerDims(s), b = R.BASES[s.base] || { name: String(s.base || ''), h: 0 }, c = R.COLORS[s.color] || { ral: String(s.color || ''), name: '', hex: '#C5C7C4' };
  const tuer = (/** @type {string} */ k) => (R.DOORS[k] || {}).name || String(k || '');
  let bestellnummer = '';
  try { bestellnummer = R.articleNumber(s); } catch { bestellnummer = ''; }
  return {
    modell: s.model, modellName: R.MODELS[s.model].name, serie: S.name, serieKurz: S.short, familie: S.family,
    breite: Number(s.width), hoeheMm: Number(R.rackHeightMm(s)), tiefe: Number(s.depth), he: Number(s.he),
    aussen: { breite: Math.round(a.w * 10) / 10, hoehe: Math.round(a.h * 10) / 10, tiefe: Math.round(a.d * 10) / 10 },
    rahmen: { breite: Math.round(a.frameW * 10) / 10, hoehe: Math.round(a.frameH * 10) / 10, tiefe: Math.round(a.frameD * 10) / 10 },
    aufstellung: { code: String(s.base || ''), name: b.name, hoehe: Number(b.h) || 0 },
    farbe: { code: String(s.color || ''), ral: c.ral, name: c.name, hex: c.hex },
    tuerVorne: tuer(s.doorFront), tuerHinten: s.cooling === 'backCooler' ? 'BackCooler' : tuer(s.doorRear), teilung: s.doorStyle === 'double' ? 'zweiflügelig' : 'einflügelig',
    seitenwaende: s.sides === 'none' ? 'ohne' : s.sides === 'bay' ? 'angereiht' : 'beidseitig', dach: s.roof === 'closed' ? 'geschlossen' : s.roof === 'closedRaised' ? 'geschlossen, erhöht' : 'mit Kabeleinführung',
    kuehlung: (R.COOLING[s.cooling] || {}).name || String(s.cooling || ''), schloss: (R.LOCKS[s.lock] || {}).name || String(s.lock || ''),
    schutzart: S.ip || '', traglastKg: S.loadKg || null, rahmenabstandVorne: S.frameOffset || null, material: S.material || '', lieferung: S.delivery || '',
    zweifluegelig: s.doorStyle === 'double', ohneSeitenwaende: s.sides === 'none', rollen: s.base === 'castors', sockel: /^plinth/.test(String(s.base || '')), belueftet: s.doorFront === 'perf',
    ausstattung: /** @type {string[]} */ (R.modelEquipment(s) || []).map(String), bestellnummer, anordnung: { jeReihe: Number(s.racksPerRow) || 1, reihen: Number(s.rows) || 1 },
  };
}
