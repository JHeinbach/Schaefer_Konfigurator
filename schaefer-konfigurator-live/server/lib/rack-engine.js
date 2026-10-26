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

   „Dem Browser wird nichts geglaubt“: Beim Speichern rechnet ruleEngineService.evaluateConfiguration()
   für Produkte mit engine: 'rack' hiermit neu. Der Kontext enthält keine Netz-, Datei- oder Prozesszugriffe.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT } from './config.js';
import { extendedNumber } from '../../shared/engine.js';

const SRC = path.join(ROOT, 'rack', 'src');
const PARTS = ['10-catalog.js', '11-products.js', '12-rules.js', '13-produkte.js', '20-engine.js'];
const EXPORTS = ['installProducts', 'normalize', 'bom', 'checkReport', 'rackSummary', 'rackCanonical', 'rackDefinition', 'productOf', 'articleNumber',
  'configTitle', 'configTitleShort', 'PX_KINDS', 'COOLING', 'MODELS', 'MODEL_ORDER', 'SERIES', 'COLORS', 'PORTFOLIO', 'PUBLIC_PRICES', 'P', 'BASE_STATE', 'portfolioFor', 'artKey', 'DEVICES', 'productsFor'];

/* 1. Laden (einmal je Prozess) */
/** @type {Record<string, any> | null} */
let api = null;
function load() {
  if (api) return api;
  const code = PARTS.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n;\n') + `\n;globalThis.__rack = { ${EXPORTS.join(', ')} };`;
  // Nur, was der Katalogcode zum Laden braucht: keine Seite, kein Netz, keine Dateien
  const ctx = vm.createContext({ console, window: {}, location: { search: '', protocol: 'https:', hostname: 'server' }, URLSearchParams, Intl, Date, Math, JSON });
  vm.runInContext(code, ctx, { filename: 'rack-engine.js', timeout: 5000 });
  api = /** @type {Record<string, any>} */ (ctx.__rack);
  return api;
}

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
  const known = new Set([...Object.keys(R.BASE_STATE), 'product']);
  const input = Object.fromEntries(Object.entries(raw).filter(([k]) => known.has(k)));
  const s = R.normalize({ ...input, product: def.id });
  const b = R.bom(s);
  const pct = Math.max(0, Math.min(100, Number(discountPercent) || 0));
  const lines = b.lines.map((/** @type {any} */ l, /** @type {number} */ i) => {
    const listUnitCents = cents(l.unit);
    const unitCents = listUnitCents === null ? null : Math.round(listUnitCents * (100 - pct) / 100);
    const totalCents = unitCents === null ? null : unitCents * l.qty;
    return {
      pos: `${l.group}:${i + 1}`, role: /** @type {'main' | 'option'} */ (i === 0 ? 'main' : 'option'), group: l.group, sap: l.id || '', shop: l.shop && l.shop.shop ? String(l.shop.shop) : '',
      text: [l.name, l.detail].filter(Boolean).join(' – ').slice(0, 400), qty: l.qty,
      unit: unitCents === null ? null : unitCents / 100, total: totalCents === null ? null : totalCents / 100,
      listUnit: listUnitCents === null ? null : listUnitCents / 100, listUnitCents, unitCents, totalCents, weight: null, missing: false, variant: null,
    };
  });
  const complete = lines.every((/** @type {any} */ l) => l.listUnitCents !== null);
  const netCents = complete ? lines.reduce((/** @type {number} */ a, /** @type {any} */ l) => a + l.totalCents, 0) : 0;
  const vat = Number(def.pricing && def.pricing.vat) || 0.19;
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
  return { models, articles, shop, cabinets };
}

/* 4. Prüfen */
/** @param {Record<string, any>} def @returns {Array<{ level: 'fehler' | 'hinweis', message: string, step?: string }>} */
export function checkRackDefinition(def) {
  const R = load(), out = /** @type {Array<{ level: 'fehler' | 'hinweis', message: string, step?: string }>} */ ([]);
  const r = def.rack || {};
  if (!String(def.name || '').trim()) out.push({ level: 'fehler', message: 'Der Produktname fehlt.', step: 'grunddaten' });
  if (!R.MODELS[r.model]) { out.push({ level: 'fehler', message: 'Das Grundmodell fehlt oder ist unbekannt.', step: 'grunddaten' }); return out; }
  const a = r.allowed || {};
  const M = R.MODELS[r.model];
  if (r.model !== 'nt') {
    const fits = R.PORTFOLIO.filter((/** @type {any} */ e) => e.m === r.model && (!(a.widths || []).length || a.widths.includes(e.w)) && (!(a.hes || []).length || a.hes.includes(e.he)) && (!(a.depths || []).length || a.depths.includes(e.d)));
    if (!fits.length) out.push({ level: 'fehler', message: `Mit den gewählten Breiten, Höhen und Tiefen gibt es keinen Katalogschrank „${M.name}“.`, step: 'ausfuehrungen' });
  }
  if ((a.colors || []).length && !(a.colors || []).some((/** @type {string} */ c) => R.SERIES[M.series].colors.includes(c))) out.push({ level: 'fehler', message: 'Keine der gewählten Farben gibt es für diese Baureihe.', step: 'ausfuehrungen' });
  const ids = new Set();
  for (const p of r.presets || []) {
    if (!p || !p.id || !/^[A-Za-z][A-Za-z0-9_-]{1,40}$/.test(p.id)) out.push({ level: 'fehler', message: `Vorlage „${(p && p.name) || '?'}“: Kennung fehlt oder enthält Sonderzeichen.`, step: 'vorlagen' });
    else if (ids.has(p.id)) out.push({ level: 'fehler', message: `Die Vorlagen-Kennung „${p.id}“ ist doppelt vergeben.`, step: 'vorlagen' });
    ids.add(p && p.id);
    if (p && !String(p.name || '').trim()) out.push({ level: 'fehler', message: `Vorlage „${p.id}“ hat keinen Namen.`, step: 'vorlagen' });
  }
  if (!(r.presets || []).length) out.push({ level: 'hinweis', message: 'Noch keine Vorlage – Kunden starten dann mit der Standardausführung.', step: 'vorlagen' });
  for (const [k, v] of Object.entries(r.prices || {})) {
    if (!/^[A-Z0-9]{5,20}$/i.test(k)) out.push({ level: 'fehler', message: `Ungültige Bestellnummer „${k}“ in der Preisliste.`, step: 'preise' });
    if (!(typeof v === 'number' && Number.isFinite(v) && v >= 0 && Math.round(v * 100) === Math.round(v * 100 * 1000) / 1000)) out.push({ level: 'fehler', message: `Preis für ${k} ist keine gültige Zahl mit höchstens zwei Nachkommastellen.`, step: 'preise' });
  }
  try { evaluateRack(/** @type {any} */ (def), {}); } catch (e) { out.push({ level: 'fehler', message: 'Die Standardausführung lässt sich nicht berechnen: ' + /** @type {Error} */ (e).message, step: 'ausfuehrungen' }); }
  return out;
}
