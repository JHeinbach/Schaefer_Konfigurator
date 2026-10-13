/* =====================================================================
   PRODUKT – Brücke zwischen der Oberfläche (Aufbau wie Rack-Konfigurator)
   und den Produktdefinitionen der Plattform (shared/engine.js).
   Jedes Produkt ist eine Definition: Auswahlmöglichkeiten (Merkmale),
   Regeln, Artikeltabellen, 3D-Baukasten. Der Zustand der Oberfläche ist
   die Auswahl { merkmal: wert }.
   ---------------------------------------------------------------------
   Inhalt
     1. Server-Aufrufe (API.call, errText: Meldung + Lösungshinweis)
     2. Produkt laden, Rollen (isStaff/isCustomer)
     3. Auswertung über die Regel-Engine (zwischengespeichert)
     4. Stückliste und Preise
     5. Nummern, Titel, Kennwerte, Maße
     6. Prüfbericht
     7. Abschnitte (Kategorien als Karten)
     8. Teilen: Auswahl kompakt im Link
     9. Lokale Sicherung im Browser (Gäste)
   ===================================================================== */
const clone = o => (o === undefined ? o : JSON.parse(JSON.stringify(o)));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNum = (v, d = 0) => (v === null || v === undefined || !isFinite(v)) ? '–' : Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtEUR = v => Number(v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmtPrice = v => (v === null || v === undefined || !isFinite(v)) ? 'auf Anfrage' : Number(v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDelta = v => (v > 0 ? '+ ' : v < 0 ? '− ' : '') + fmtPrice(Math.abs(v));
const mm = v => v / 1000;
const yieldTask = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

/* ---------- Server ---------- */
/** Zusätzliche Klick-Aktionen aus späteren Bausteinen (werden in 79-boot.js in ACTIONS übernommen) */
const ACTIONS_EXTRA = {};
/** Fehlermeldung mit Lösungshinweis in einem Satz für Hinweise und Dialoge */
const errText = e => !e ? '' : (e.message || String(e)) + (e.hint ? ' ' + e.hint : '');
const API = {
  async call(path, { method = 'GET', body } = {}) {
    const opts = { method, headers: { 'X-SKP': '1' }, credentials: 'same-origin' };
    if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers['Content-Type'] = 'application/json'; }
    let r; try { r = await fetch(path, opts); } catch (e) { const err = new Error('Keine Verbindung zum Server.'); err.hint = 'Bitte die Internetverbindung prüfen und erneut versuchen. Ihre Auswahl bleibt in diesem Browser gespeichert.'; err.status = 0; throw err; }
    const data = (r.headers.get('content-type') || '').includes('json') ? await r.json().catch(() => null) : null;
    if (!r.ok) {
      // Zugangsschutz abgelaufen → Seite neu laden (zeigt die Zugangsseite)
      if (r.status === 401 && data && data.code === 'zugang') { location.reload(); }
      const err = new Error((data && data.fehler) || `Der Server hat mit Fehler ${r.status} geantwortet.`);
      err.status = r.status; err.code = data && data.code; err.hint = (data && data.hinweis) || ''; err.details = data && data.details; throw err;
    }
    return data;
  },
};

/* ---------- Produkt ---------- */
const BRAND = { name: 'SCHÄFER Betriebseinrichtungen', vat: 0.19, phone: '+49 2741 283-770', dataDate: '06.10.2026' };
const CONFIG = { url: k => ({ imprint: 'https://www.schaefer-betriebseinrichtungen.com/de/impressum/', privacy: 'https://www.schaefer-betriebseinrichtungen.com/de/datenschutz/', contact: 'https://www.schaefer-betriebseinrichtungen.com/de/kontakt/' }[k] || '/'), internal: false, embed: /[?&]embed=1\b/.test(location.search) };
const P = { id: null, def: null, priceList: {}, discount: 0, preview: false, texte: {}, catalog: [], user: null };
const FAMILIES = { betrieb: 'Betriebseinrichtung', buero: 'Büroeinrichtung', it: 'IT-Infrastruktur', blech: 'Lochbleche' };
let DEF = null;

async function loadSessionUser() { try { P.user = (await API.call('/api/auth/ich')).user; } catch (e) { P.user = null; } return P.user; }
async function loadCatalog() { try { P.catalog = (await API.call('/api/katalog')).items || []; } catch (e) { P.catalog = []; } return P.catalog; }
async function loadProduct(id, { draft = false, stored = null } = {}) {
  const r = stored?.summary?.definition ? { definition: stored.summary.definition, priceList: stored.priceList, discount: stored.discount, preview: false } : await API.call(`/api/produkt/${encodeURIComponent(id)}${draft ? '?entwurf=1' : ''}`);
  P.id = id; P.def = r.definition; P.priceList = r.priceList || {}; P.discount = r.discount || 0; P.preview = !!r.preview; P.texte = r.texte || {};
  DEF = P.def;
  buildSections();
  return P.def;
}
const isStaff = () => !!(P.user && P.user.kind === 'mitarbeiter');
const isCustomer = () => !!(P.user && P.user.kind === 'kunde');

/* ---------- Auswertung (zwischengespeichert) ---------- */
const evMemo = new Map();
function evalState(values, pinned = []) {
  const k = JSON.stringify([values, pinned, P.discount]);
  if (evMemo.has(k)) return evMemo.get(k);
  const ev = Engine.evaluate(DEF, values || {}, { pinned, priceList: P.priceList, discount: P.discount });
  if (evMemo.size > 400) evMemo.delete(evMemo.keys().next().value);
  evMemo.set(k, ev); return ev;
}
const normalize = (values, pinned = []) => evalState(values, pinned).values;
const charById = id => (DEF && DEF.characteristics || []).find(c => c.id === id) || null;
const valueOfC = (ch, v) => Engine.valueOf(ch, v);
const nameOfV = (ch, v) => Engine.nameOf(ch, v);
const visibleChars = (values = App.state) => { const st = evalState(values).state; return (DEF.characteristics || []).filter(c => !(st[c.id] && st[c.id].hidden) && !c.internal); };
const DEFAULT_STATE = () => normalize({});

/* ---------- Stückliste ---------- */
function bom(values = App.state) {
  const b = evalState(values).bom;
  const lines = b.lines.map(l => ({ id: l.sap || l.shop || '', sap: l.sap || '', shop: l.shop || '', name: l.text || l.pos, detail: [l.sap && l.shop ? `Shop-Nr. ${l.shop}` : '', l.missing ? 'Artikel nicht hinterlegt' : ''].filter(Boolean).join(' · '),
    qty: l.qty, unit: l.unit, total: l.total, group: l.group || (l.role === 'main' ? 'Grundartikel' : 'Ausstattung'), role: l.role, missing: !!l.missing, pos: l.pos, src: P.priceList[l.sap] !== undefined ? 'Preisliste' : (l.unit != null ? 'Produktdaten' : '') }));
  const vat = Math.round((b.gross - b.net) * 100) / 100;
  return { lines, complete: b.complete, priced: lines.some(l => l.total != null), net: b.net, netAfter: b.net, gross: b.gross, vat, vatRate: b.vat, discount: b.discount, mainMissing: b.mainMissing };
}
function priceSources(b) { return { list: b.lines.some(l => l.src === 'Preisliste') }; }
function priceLegal(b) { return b.complete ? `Preise netto zzgl. ${Math.round(BRAND.vat * 100)} % USt.${P.discount ? `, inkl. ${Math.round(P.discount * 100)} % Kundenrabatt` : ''}${(DEF.pricing && DEF.pricing.source) ? ` (${DEF.pricing.source})` : ''}` : 'Preise teilweise auf Anfrage'; }

/* ---------- Nummern, Titel, Kennwerte ---------- */
function articleStatus(values = App.state) {
  const ev = evalState(values), n = ev.numbers;
  const src = (DEF.sources || []).map(s => s.title).filter(Boolean).slice(0, 2).join(' · ') || 'Produktdaten SCHÄFER';
  return { art: n.endNumber, base: n.base, typeKey: n.typeKey, catalog: n.isCatalogItem, src, canonical: n.canonical };
}
function configTitleShort(values = App.state) { return DEF ? DEF.name : ''; }
function configTitle(values = App.state) { const a = articleStatus(values); return `${DEF.name} · ${a.typeKey}`; }
function mainLine(values = App.state) { return bom(values).lines.find(l => l.role === 'main') || null; }
function delivery(values = App.state) {
  const a = articleStatus(values), ml = mainLine(values);
  const lz = ml && DEF.lieferzeiten ? DEF.lieferzeiten[ml.shop] || DEF.lieferzeiten[ml.sap] : null;
  return a.catalog ? { label: 'Katalogartikel', days: lz || 'Lieferzeit auf Anfrage' } : { label: 'Konfiguration', days: lz ? `Grundartikel ${lz}` : 'Lieferzeit auf Anfrage' };
}
// Hauptmaße aus den Werten (für Kopfzeile und Zeichnung): Breite/Höhe/Tiefe über die 3D-Parameter
function nominalDims(values = App.state) {
  try {
    const p = resolveModelParams(DEF, values, Engine.renderTemplate) || {};
    const w = p.width || (p.compartments && p.compWidth ? p.compartments * p.compWidth : null), h = p.height || p.workHeight || null, d = p.depth || null;
    if (!w && !h && !d) return null;
    return { w, h, d };
  } catch (e) { return null; }
}
const fmtDims = d => d ? [d.w, d.h, d.d].filter(Boolean).map(v => fmtNum(v)).join(' × ') + ' mm' : '';
function techRows(values = App.state) {
  const ev = evalState(values), a = articleStatus(values), out = [];
  out.push(['Endproduktnummer', a.art]);
  if (a.base && a.base !== a.art) out.push(['Grundartikel', a.base]);
  out.push(['Typenschlüssel', a.typeKey]);
  for (const r of Engine.summarize(DEF, ev)) out.push([r.name, r.valueName]);
  for (const f of DEF.facts || []) out.push([f.label, f.value]);
  return out;
}
// Serienausstattung: Kennwerte und Beschreibung der Definition
function modelEquipment() { return (DEF.equipment && DEF.equipment.length ? DEF.equipment : (DEF.facts || []).map(f => `${f.label}: ${f.value}`)); }

/* ---------- Prüfbericht (aus der Auswertung) ---------- */
const CHECK_CATS = { artikel: { name: 'Artikel & Nummer' }, preis: { name: 'Preis' }, regeln: { name: 'Regeln & Anpassungen' } };
function checkReport(values = App.state) {
  const ev = evalState(values), b = ev.bom, items = [];
  items.push(b.mainMissing ? { cat: 'artikel', level: 'err', title: 'Kein Grundartikel', detail: 'Für diese Kombination ist kein Artikel hinterlegt. Bitte eine andere Auswahl treffen oder beim Vertrieb anfragen.' }
    : { cat: 'artikel', level: 'ok', title: ev.numbers.isCatalogItem ? 'Katalogartikel' : 'Lieferbare Kombination', detail: `Endproduktnummer ${ev.numbers.endNumber}` });
  const missing = b.lines.filter(l => l.unit === null || l.unit === undefined);
  items.push(missing.length ? { cat: 'preis', level: 'info', title: `${missing.length} Position${missing.length === 1 ? '' : 'en'} auf Anfrage`, detail: missing.map(l => l.text).join(', ') } : { cat: 'preis', level: 'ok', title: 'Alle Positionen mit Preis', detail: fmtPrice(b.net) + ' netto' });
  for (const p of ev.problems || []) if (p.level === 'fehler' && !/Grundartikel/.test(p.message)) items.push({ cat: 'regeln', level: 'err', title: 'Hinweis', detail: p.message });
  const errs = items.filter(i => i.level === 'err').length, warns = items.filter(i => i.level === 'warn').length;
  return { items, errs, warns };
}

/* ---------- Abschnitte (Kategorien wie Porsche: Karten) ---------- */
let ACC = [];
const SEC_TITLE = {}, SEC_VIEW = {};
const VIEW_GUESS = [[/ma(ss|ß)e|abmess|groesse|größe|grund|modell|typ|serie|baureihe/i, 'hero'], [/farb/i, 'hero'], [/t(ü|ue)r|front|verschluss|schloss/i, 'front'], [/innen|ausstattung|einrichtung|fach|schub|zubeh/i, 'open'], [/aufbau|portal|platte/i, 'hero'], [/unterbau|sockel|gestell/i, 'side']];
function buildSections() {
  const groups = (DEF.groups && DEF.groups.length ? DEF.groups : [{ id: '_alle', name: 'Ausstattung' }]).map(g => ({ id: g.id, name: g.name, view: g.view }));
  const used = new Set((DEF.characteristics || []).map(c => c.group));
  ACC = groups.filter(g => g.id === '_alle' || used.has(g.id));
  if ((DEF.characteristics || []).some(c => !groups.some(g => g.id === c.group)) && !ACC.some(g => g.id === '_alle')) ACC.push({ id: '_rest', name: 'Weitere Optionen' });
  for (const g of ACC) { SEC_TITLE[g.id] = g.name; SEC_VIEW[g.id] = g.view || (VIEW_GUESS.find(([re]) => re.test(g.id + ' ' + g.name)) || [0, 'hero'])[1]; }
}
const charsOfSec = id => (DEF.characteristics || []).filter(c => id === '_alle' ? true : id === '_rest' ? !ACC.some(g => g.id === c.group) : c.group === id);

/* ---------- Teilen: Auswahl kompakt im Link ---------- */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = str => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function packState(values) {
  const data = new TextEncoder().encode(JSON.stringify({ p: P.id, v: values }));
  if (!window.CompressionStream) return 'j' + b64u(data);
  const cs = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return 'z' + b64u(await new Response(cs).arrayBuffer());
}
async function unpackState(str) {
  let bytes = unb64u(str.slice(1));
  if (str[0] === 'z') bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  return JSON.parse(new TextDecoder().decode(bytes));
}
// alte Links (?c=…, aus der ersten Fassung des Konfigurators)
const decodeLegacy = s => { try { return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))); } catch { return null; } };

/* ---------- Lokale Sicherung (Gäste) ---------- */
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
const draftKey = () => `skp:entwurf:${P.id}`;
