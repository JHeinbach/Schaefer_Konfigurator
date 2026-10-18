/* =====================================================================
   SCHÄFER Studio – Ablauf und Oberfläche
   ---------------------------------------------------------------------
   Inhalt
     1. Zustand, Hilfen
     2. Laden: Katalog, Produkt, Startauswahl (Link → lokaler Stand → Standard)
     3. Modelle: Aufbau über die 3D-Baukästen, kleiner Zwischenspeicher
     4. Auswahl: wählen, Vorschau beim Zeigen, Rückgängig, Folgeänderungen
     5. Kapitel: Dock, Optionsleiste, Kamerafahrten
     6. Anzeige: Preis, Maße, Nummer, Werkzeuge
     7. Übersicht: Daten, Stückliste, Aktionen
     8. Ebenen: Sortiment, Suche (⌘K), Anfrage, Tastenkürzel, Menü
     9. Teilen, Foto, AR
    10. Tastatur, Start
   ===================================================================== */
import { createStage } from './stage.js';
import { createProduct, esc, fmtEUR, fmtNum, fmtDelta, swatch, ralCode, colourName, figure, isOffValue } from './product.js';
import { buildModel, setGlbOptions } from '/assets/js/builders/index.js';
import { initKit, defineMaterials } from '/assets/js/kit.js';
import { requestJson } from '/assets/js/request.js';
import { packSelection, unpackSelection } from '/assets/js/share-state.js';
import { createPriceCounter } from '/assets/js/price-counter.js';

/* ---------------------------------------------------------------
   1. Zustand, Hilfen
   --------------------------------------------------------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = () => matchMedia('(max-width: 720px)').matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat */ } } };
const errText = e => !e ? '' : (e.message || String(e)) + (e.hint ? ' ' + e.hint : '');
const ICON = {
  hero: '<svg viewBox="0 0 20 20"><path d="M10 2.8l6.2 3.5v7.4L10 17.2l-6.2-3.5V6.3z"/><path d="M3.8 6.3L10 9.8l6.2-3.5M10 9.8v7.4"/></svg>',
  front: '<svg viewBox="0 0 20 20"><rect x="5" y="3" width="10" height="14" rx="1"/><path d="M10 3v14"/></svg>',
  side: '<svg viewBox="0 0 20 20"><path d="M6 3l8 2.5v11L6 17z"/></svg>',
  focus: '<svg viewBox="0 0 20 20"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/><circle cx="10" cy="10" r="2.2"/></svg>',
  check: '<svg viewBox="0 0 20 20"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg>',
  close: '<svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5L5 15"/></svg>',
  copy: '<svg viewBox="0 0 20 20"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M13 7V5a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2"/></svg>',
  link: '<svg viewBox="0 0 20 20"><path d="M8 12l4-4M7 9l-1.5 1.5a2.9 2.9 0 004 4L11 13M13 11l1.5-1.5a2.9 2.9 0 00-4-4L9 7"/></svg>',
  camera: '<svg viewBox="0 0 20 20"><path d="M3 6.5h3l1.5-2h5l1.5 2h3v9H3z"/><circle cx="10" cy="10.8" r="2.8"/></svg>',
  arrow: '<svg viewBox="0 0 20 20"><path d="M7 4l6 6-6 6"/></svg>',
  minus: '<svg viewBox="0 0 20 20"><path d="M5 10h10"/></svg>',
  plus: '<svg viewBox="0 0 20 20"><path d="M10 5v10M5 10h10"/></svg>',
  cmd: '<svg viewBox="0 0 20 20"><path d="M7 4l6 6-6 6"/></svg>',
  eye: '<svg viewBox="0 0 20 20"><path d="M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z"/><circle cx="10" cy="10" r="2.3"/></svg>',
};
const S = {
  catalog: [], pid: null, product: null, values: {}, qty: 1, chapters: [], chapter: 0, visited: new Set(), mode: 'config',
  history: [], future: [], token: 0, previewKey: null, previewTimer: 0, measure: false, spin: false, hudHidden: false,
};

const stage = createStage({
  canvas: $('#gl'), ghost: $('#ghost'), hotspotLayer: $('#hotspots'), labelLayer: $('#labels'), reducedMotion: reduced,
  onHover: (p, e) => {
    const tip = $('#pickTip');
    if (!p) { tip.hidden = true; return; }
    tip.hidden = false; tip.innerHTML = `${esc(p.label || 'Bauteil')}<small>Klick: öffnen / schließen</small>`;
    if (e) tip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`;
  },
  onDoorChange: n => { const b = $('#doorTool'); b.setAttribute('aria-pressed', String(n > 0)); },
  onUserMove: () => { if (S.spin && S.mode !== 'summary') setSpin(false); },
});
initKit(stage.renderer); defineMaterials();
setGlbOptions({ quality: 'high', maxAnisotropy: stage.renderer.capabilities.getMaxAnisotropy() });

const counter = createPriceCounter({
  render: cents => { $('#prValue').textContent = cents === null ? 'auf Anfrage' : fmtEUR(cents / 100, cents % 100 !== 0); },
  reduced,
});

function toast(text, { kind = 'ok', ms = 3200, action } = {}) {
  const el = document.createElement('div');
  el.className = `toast ${kind}`; el.innerHTML = `<span class="t-dot"></span><span>${esc(text)}</span>`;
  if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = () => { action.run(); close(); }; el.appendChild(b); }
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
  $('#toasts').appendChild(el); setTimeout(close, ms);
  while ($('#toasts').children.length > 3) $('#toasts').firstElementChild.remove();
}
function progress(p, msg) { $('#ldBar').style.transform = `scaleX(${p})`; if (msg) $('#ldMsg').textContent = msg; }

/* ---------------------------------------------------------------
   2. Laden
   --------------------------------------------------------------- */
async function loadCatalog() {
  try { S.catalog = (await requestJson('/api/katalog')).items || []; }
  catch (e) { if (e.status === 401 && e.code === 'zugang') { location.href = '/zugang?ziel=' + encodeURIComponent(location.pathname + location.search); return; } throw e; }
}
async function loadProduct(id, { start = null, intro = false } = {}) {
  const r = await requestJson(`/api/produkt/${encodeURIComponent(id)}`);
  S.pid = id;
  S.product = createProduct(r.definition, { priceList: r.priceList || {}, discount: r.discount || 0 });
  S.history = []; S.future = []; S.visited = new Set();
  const stored = LS.get(`studio:v1:${id}`);
  const startValues = start || (stored && stored.values) || {};
  S.qty = start ? 1 : Math.max(1, Math.min(9999, Number(stored && stored.qty) || 1));
  try { S.values = S.product.normalize(startValues); } catch { S.values = S.product.defaults(); }
  const item = S.catalog.find(c => c.id === id) || {};
  $('#psName').textContent = r.definition.name;
  $('#psCategory').textContent = r.definition.category || item.category || 'Sortiment';
  document.title = `${r.definition.name} – SCHÄFER Studio`;
  const u = new URL(location.href); u.searchParams.set('p', id); history.replaceState(null, '', u.pathname + u.search);
  buildChapters();
  S.chapter = 0; S.mode = 'config';
  return { fromStore: !start && !!(stored && stored.values) };
}

/* ---------------------------------------------------------------
   3. Modelle
   --------------------------------------------------------------- */
const modelCache = new Map();   // Schlüssel → Promise<Group>
let currentGroup = null;
function modelKey(values) { return S.pid + '|' + JSON.stringify(values); }
function getModel(values) {
  const k = modelKey(values);
  if (modelCache.has(k)) { const p = modelCache.get(k); modelCache.delete(k); modelCache.set(k, p); return p; }
  const p = buildModel(S.product.def, values).catch(e => { modelCache.delete(k); throw e; });
  modelCache.set(k, p);
  // höchstens 10 Modelle behalten; das gerade gezeigte nie freigeben
  while (modelCache.size > 10) {
    const [oldK, oldP] = modelCache.entries().next().value; modelCache.delete(oldK);
    oldP.then(g => { if (g && g !== currentGroup && !g.parent) stage.disposeGroup(g); }).catch(() => {});
  }
  return p;
}
async function showValues(values, { mode = 'spread', refit = true } = {}) {
  const token = ++S.token;
  let g;
  try { g = await getModel(values); }
  catch (e) { console.error(e); toast(errText(e) || 'Das 3D-Modell konnte nicht aufgebaut werden.', { kind: 'err', ms: 6000 }); return; }
  if (token !== S.token) return;
  if (g === currentGroup) return;
  const before = stage.dims;
  currentGroup = g;
  stage.setModel(g, { mode, dispose: false });
  updateReadout();
  const after = stage.dims;
  const changed = !before || !after || ['w', 'h', 'd'].some(k => Math.abs((before[k] || 0) - (after[k] || 0)) > 5);
  if (refit && changed && S.mode === 'config') setTimeout(() => { if (token === S.token) enterView(false); }, mode === 'spread' ? 520 : 120);
  buildViewTools();
}

/* ---------------------------------------------------------------
   4. Auswahl
   --------------------------------------------------------------- */
function setValues(next, { record = true, mode = 'spread', note = true } = {}) {
  const prev = S.values;
  if (JSON.stringify(prev) === JSON.stringify(next)) return false;
  if (record) { S.history.push(prev); if (S.history.length > 80) S.history.shift(); S.future = []; }
  S.values = next;
  if (note) noteAdjustments(prev, next);
  cancelPreview(false);
  showValues(next, { mode });
  renderAll();
  persist();
  return true;
}
function choose(chId, valueId) {
  const p = S.product, next = p.ev({ ...S.values, [chId]: valueId }, [chId]).values;
  S.lastChosen = chId;
  setValues(next);
}
function noteAdjustments(prev, next) {
  const p = S.product, ch = [];
  for (const c of p.def.characteristics || []) {
    if (c.id === S.lastChosen || c.internal) continue;
    if (prev[c.id] !== undefined && String(prev[c.id]) !== String(next[c.id]) && !(p.ev(next).state[c.id] || {}).hidden) ch.push(`${c.name}: ${p.shortValue(c, next)}`);
  }
  S.lastChosen = null;
  if (ch.length) toast(`Angepasst – ${ch.join(' · ')}`, { kind: 'warn', ms: 4600, action: { label: 'Rückgängig', run: undo } });
}
function undo() { if (!S.history.length) return toast('Nichts zum Rückgängigmachen', { kind: 'warn', ms: 1600 }); S.future.push(S.values); setValues(S.history.pop(), { record: false, note: false }); }
function redo() { if (!S.future.length) return; S.history.push(S.values); setValues(S.future.pop(), { record: false, note: false }); }
let persistTimer = 0;
function persist() { clearTimeout(persistTimer); persistTimer = setTimeout(() => LS.set(`studio:v1:${S.pid}`, { values: S.values, qty: S.qty, at: Date.now() }), 250); }

// Vorschau: kurz zeigen genügt – das Produkt wechselt live, ein Klick übernimmt
function schedulePreview(chId, valueId) {
  clearTimeout(S.previewTimer);
  if (isMobile() || matchMedia('(hover: none)').matches) return;
  S.previewTimer = setTimeout(() => {
    const next = S.product.ev({ ...S.values, [chId]: valueId }, [chId]).values;
    S.previewKey = `${chId}:${valueId}`;
    showValues(next, { mode: 'fade', refit: false });
    const t0 = S.product.totals(S.values, S.qty), t1 = S.product.totals(next, S.qty);
    if (t0.complete && t1.complete) { const d = (t1.netCents - t0.netCents) / 100; showDelta(d); }
  }, 260);
}
function cancelPreview(restore = true) {
  clearTimeout(S.previewTimer);
  if (S.previewKey) { S.previewKey = null; hideDelta(); if (restore) showValues(S.values, { mode: 'fade', refit: false }); }
}
function showDelta(d) { let el = $('#prDelta'); if (!el) { el = document.createElement('div'); el.id = 'prDelta'; el.className = 'pr-delta'; $('#priceBox').appendChild(el); } el.textContent = fmtDelta(d); el.classList.add('on'); }
function hideDelta() { $('#prDelta')?.classList.remove('on'); }

/* ---------------------------------------------------------------
   5. Kapitel
   --------------------------------------------------------------- */
function buildChapters() {
  const p = S.product, list = [];
  if ((p.def.presets || []).length) list.push({ id: '_start', name: 'Start', kind: 'presets', view: 'hero' });
  for (const c of p.chapters(S.values)) list.push({ ...c, kind: 'group' });
  list.push({ id: '_summary', name: 'Übersicht', kind: 'summary', view: 'summary' });
  // Kapitel-Index erhalten, wenn sich durch Regeln nur Merkmale ein- oder ausblenden
  const cur = S.chapters[S.chapter]?.id;
  S.chapters = list;
  if (cur) { const i = list.findIndex(c => c.id === cur); if (i >= 0) S.chapter = i; }
}
function renderDock() {
  const dock = $('#dock');
  dock.innerHTML = '<span class="dock-pill" id="dockPill"></span>' + S.chapters.map((c, i) => `<button class="dk${S.visited.has(c.id) && i !== S.chapter ? ' done' : ''}" data-ch="${i}" ${i === S.chapter ? 'aria-current="step"' : ''}><span class="dk-i">${String(i + 1).padStart(2, '0')}</span>${esc(c.name)}</button>`).join('');
  requestAnimationFrame(placePill);
}
function placePill() {
  const b = $(`#dock .dk[data-ch="${S.chapter}"]`), pill = $('#dockPill');
  if (!b || !pill) return;
  pill.style.left = b.offsetLeft + 'px'; pill.style.width = b.offsetWidth + 'px';
  if (b.offsetLeft < $('#dock').scrollLeft || b.offsetLeft + b.offsetWidth > $('#dock').scrollLeft + $('#dock').clientWidth) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
}
async function goChapter(i, { fly = true } = {}) {
  i = Math.max(0, Math.min(S.chapters.length - 1, i));
  const c = S.chapters[i];
  cancelPreview();
  if (S.chapters[S.chapter]) S.visited.add(S.chapters[S.chapter].id);
  S.chapter = i;
  if (c.kind === 'summary') { openSummary(); renderDock(); return; }
  if (S.mode === 'summary') closeSummary({ fly: false });
  const rail = $('#rail');
  if (!reduced() && rail.childElementCount) { rail.classList.add('leaving'); await sleep(150); }
  renderRail(); rail.classList.remove('leaving');
  renderDock(); renderPriceBox();
  if (fly) { updateInsets(); enterView(true); }
}
/** Blickpunkt des aktuellen Kapitels (Baukasten-Ansichten haben Vorrang, wenn passend) */
function chapterView(c) {
  const views = stage.views, by = id => views.find(v => v.id === id);
  if (!c) return 'hero';
  if (c.view === 'detail') return by('detail') || 'front';
  if (c.view === 'open') return by('innen') || 'open';
  return c.view || 'hero';
}
function enterView(withDoors) {
  const c = S.chapters[S.chapter];
  const v = chapterView(c);
  stage.frame(v, { dur: 1350, keepDoors: !withDoors });
}

function renderRail() {
  const c = S.chapters[S.chapter], rail = $('#rail');
  if (!c || c.kind === 'summary') { rail.hidden = true; return; }
  rail.hidden = false;
  if (c.kind === 'presets') { rail.innerHTML = presetRow(); return; }
  const fresh = S.product.chapters(S.values).find(x => x.id === c.id);
  const chars = fresh ? fresh.chars : c.chars;
  rail.innerHTML = chars.map(ch => charRow(ch)).join('');
}
function presetRow() {
  const p = S.product, swChars = (p.def.characteristics || []).filter(c => c.display === 'swatches');
  const cards = (p.def.presets || []).map(pr => {
    const dots = swChars.map(c => { const v = (c.values || []).find(x => String(x.id) === String(pr.values?.[c.id])); return v ? `<i style="background:${swatch(v).css}"></i>` : ''; }).join('');
    const active = JSON.stringify(p.normalize(pr.values || {})) === JSON.stringify(S.values);
    return `<button class="pre o" data-preset="${esc(pr.id)}" aria-checked="${active}"><b>${esc(pr.name)}</b><span>${esc(pr.description || '')}</span>${dots ? `<span class="pre-sw">${dots}</span>` : ''}</button>`;
  }).join('');
  return `<div class="row"><div class="row-h"><span class="row-k">Vorlagen</span><span class="row-v">Schnell starten</span><span class="row-help">Eine Vorlage übernehmen und danach frei anpassen.</span></div><div class="presets">${cards}</div></div>`;
}
function charRow(ch) {
  const o = S.product.options(ch, S.values);
  const head = `<div class="row-h"><span class="row-k">${esc(ch.name)}</span><span class="row-v">${esc(S.product.shortValue(ch, S.values))}</span>${ch.help ? `<span class="row-help">${esc(ch.help)}</span>` : ''}</div>`;
  let body = '';
  const dlt = x => x.selected ? 'gewählt' : x.blocked ? 'nicht möglich' : x.delta === null ? 'auf Anfrage' : fmtDelta(x.delta);
  const attrs = x => `data-ch="${esc(ch.id)}" data-v="${esc(x.id)}" data-name="${esc(x.v.name)}" data-delta="${esc(dlt(x))}" role="radio" aria-checked="${x.selected}" ${x.blocked ? 'aria-disabled="true"' : ''} title="${esc(x.reason || '')}"`;
  if (o.kind === 'quantity') {
    body = `<div class="qty" data-qty="${esc(ch.id)}"><button data-step="-1" aria-label="weniger">${ICON.minus}</button><input type="number" value="${esc(o.cur)}" min="${o.min}" max="${o.max}" aria-label="${esc(ch.name)}"><span class="unit">${esc(o.unit)}</span><button data-step="1" aria-label="mehr">${ICON.plus}</button></div>`;
  } else if (o.kind === 'swatches') {
    body = `<div class="sw-row" role="radiogroup" aria-label="${esc(ch.name)}">${o.list.map(x => { const s = swatch(x.v), code = ralCode(x.v); return `<button class="sw o-sw${s.metallic ? ' metal' : ''}${x.blocked ? ' blocked' : ''}" ${attrs(x)} aria-label="${esc(x.v.name)}"><i style="background:${s.css}"></i><span class="sw-tip">${esc(colourName(x.v))}<small>${code ? 'RAL ' + code + ' · ' : ''}${esc(dlt(x))}</small></span></button>`; }).join('')}</div>`;
  } else if (o.kind === 'toggle') {
    const on = o.list.find(x => !isOffValue(x.v)) || o.list[1], off = o.list.find(x => x !== on) || o.list[0];
    const isOn = on && on.selected;
    body = `<button class="tg" data-toggle="${esc(ch.id)}" data-on="${esc(on.id)}" data-off="${esc(off.id)}" role="switch" aria-checked="${isOn}"><span class="tg-k"></span><span class="tg-t"><b>${esc(isOn ? on.v.name : off.v.name)}</b><span class="o-d">${esc(isOn ? 'gewählt' : (on.delta === null ? 'auf Anfrage' : fmtDelta(on.delta)))}</span></span></button>`;
  } else if (o.kind === 'cards') {
    body = `<div class="opts" role="radiogroup" aria-label="${esc(ch.name)}">${o.list.map(x => `<button class="o o-card${x.blocked ? ' blocked' : ''}${x.soft ? ' soft' : ''}" ${attrs(x)}><span class="o-t">${esc(x.v.name)}</span><span class="o-s">${esc(x.v.description || '')}</span><span class="o-d">${esc(dlt(x))}</span><span class="o-check"></span></button>`).join('')}</div>`;
  } else {
    body = `<div class="opts" role="radiogroup" aria-label="${esc(ch.name)}">${o.list.map(x => { const f = figure(x.v); return f.big ? `<button class="o o-fig${x.blocked ? ' blocked' : ''}${x.soft ? ' soft' : ''}" ${attrs(x)}><span class="o-big">${esc(f.big)}<small>${esc(f.small)}</small></span><span class="o-d">${esc(dlt(x))}</span></button>` : `<button class="o o-txt${x.blocked ? ' blocked' : ''}${x.soft ? ' soft' : ''}" ${attrs(x)}><span class="o-t">${esc(x.v.name)}</span><span class="o-d">${esc(dlt(x))}</span></button>`; }).join('')}</div>`;
  }
  return `<div class="row">${head}${body}</div>`;
}

/* ---------------------------------------------------------------
   6. Anzeige
   --------------------------------------------------------------- */
function renderAll() {
  const before = S.chapters.map(c => c.id).join('|');
  buildChapters();
  if (S.chapters.map(c => c.id).join('|') !== before) renderDock();
  if (S.mode === 'summary') renderSummary(); else renderRail();
  renderPriceBox(); updateReadout();
  requestAnimationFrame(updateInsets);
}
function renderPriceBox() {
  const t = S.product.totals(S.values, S.qty);
  counter.set(t.complete ? t.netCents : null);
  $('#prLabel').textContent = S.qty > 1 ? `Gesamt · ${fmtNum(S.qty)} Stück` : 'Ihr Preis';
  $('#prLegal').textContent = $('#priceBox').title = t.complete ? 'Preis netto zzgl. MwSt.' : 'Preis teilweise auf Anfrage';
  $('#prLabel').textContent += t.complete ? ' · netto' : '';
  const next = S.chapters[S.chapter + 1];
  $('#ctaText').textContent = !next ? 'Anfragen' : next.kind === 'summary' ? 'Übersicht' : `Weiter: ${next.name}`;
}
let lastNr = '';
function updateReadout() {
  const d = stage.dims || S.product.dims(S.values) || {};
  $('#roW').textContent = d.w ? fmtNum(d.w) : '–'; $('#roH').textContent = d.h ? fmtNum(d.h) : '–'; $('#roD').textContent = d.d ? fmtNum(d.d) : '–';
  const nr = S.product.numbers(S.values).endNumber || '–';
  const el = $('#roNr'); el.textContent = nr;
  if (lastNr && nr !== lastNr) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  lastNr = nr;
}
function buildViewTools() {
  const views = stage.views;
  const items = [['hero', 'Gesamtansicht', ICON.hero], ['front', 'Front', ICON.front], ['side', 'Seite', ICON.side], ...views.map(v => [v.id, v.name, ICON.focus])];
  const key = items.map(i => i[0]).join('|');
  const box = $('#viewTools');
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.innerHTML = items.map(([id, name, ic]) => `<button class="tool" data-view="${esc(id)}" data-tip="${esc(name)}" aria-label="${esc(name)}">${ic}</button>`).join('');
  $('#doorTool').hidden = !stage.doorCount;
}
function updateInsets() {
  const top = $('#top').getBoundingClientRect().bottom + 8;
  let bottom = 0, right = 0;
  if (S.mode === 'summary') {
    const sm = $('#summary');   // Lage ohne Einfahr-Transformation (offsetLeft/offsetTop)
    if (isMobile()) bottom = window.innerHeight - sm.offsetTop + 8; else right = window.innerWidth - sm.offsetLeft + 12;
  } else if (!S.hudHidden) {
    const cs = $('#console').getBoundingClientRect(), pr = $('#priceBox').getBoundingClientRect();
    bottom = Math.max(window.innerHeight - cs.top, window.innerHeight - pr.top) * (isMobile() ? 0.98 : 0.86) + 6;
  }
  stage.setInsets({ top: S.hudHidden ? 0 : top, bottom, right, left: 0 });
}

/* ---------------------------------------------------------------
   7. Übersicht
   --------------------------------------------------------------- */
function openSummary() {
  S.mode = 'summary';
  document.body.classList.add('mode-summary');
  const sm = $('#summary'); sm.hidden = false; renderSummary();
  requestAnimationFrame(() => { sm.classList.add('on'); requestAnimationFrame(() => { updateInsets(); stage.frame('summary', { dur: 1500 }); setTimeout(() => { if (S.mode === 'summary') setSpin(true, { quiet: true }); }, 1500); }); });
}
function closeSummary({ fly = true } = {}) {
  if (S.mode !== 'summary') return;
  S.mode = 'config';
  document.body.classList.remove('mode-summary');
  const sm = $('#summary'); sm.classList.remove('on'); setTimeout(() => { if (S.mode !== 'summary') sm.hidden = true; }, 640);
  setSpin(false, { quiet: true });
  if (S.chapters[S.chapter]?.kind === 'summary') S.chapter = Math.max(0, S.chapters.length - 2);
  renderRail(); renderDock(); renderPriceBox();
  requestAnimationFrame(() => { updateInsets(); if (fly) enterView(true); });
}
function renderSummary() {
  const p = S.product, def = p.def, t = p.totals(S.values, S.qty), n = p.numbers(S.values), d = stage.dims || p.dims(S.values) || {};
  const rows = p.summary(S.values);
  const chapterOf = cid => S.chapters.findIndex(c => c.kind === 'group' && c.chars.some(x => x.id === cid));
  const lines = (t.lines || []).map(l => `<div class="sm-line"><span class="n">${esc(l.text || l.pos)}</span><span class="m">${fmtNum(l.qtyTotal)} × ${l.unitCents == null ? 'auf Anfrage' : fmtEUR(l.unitCents / 100, true)}${l.sap || l.shop ? ` · ${esc(l.sap || l.shop)}` : ''}</span><span class="p">${l.lineTotalCents == null ? '–' : fmtEUR(l.lineTotalCents / 100, true)}</span></div>`).join('');
  $('#smBody').innerHTML = `
    <button class="icon glass sm-close" data-act="closeSummary" aria-label="Übersicht schließen">${ICON.close}</button>
    <div class="sm-title"><p class="eyebrow">Ihre Konfiguration</p><h2>${esc(def.name)}</h2><p>${esc(def.tagline || '')}</p></div>
    <div class="sm-nr"><div><div class="k">Endproduktnummer</div><div class="v">${esc(n.endNumber || '–')}</div></div><button class="icon" data-act="copyNr" aria-label="Nummer kopieren">${ICON.copy}</button></div>
    <section class="sm-sec"><h3>Ausführung</h3><dl class="sm-specs">
      ${d.w ? `<dt>Außenmaße B × H × T</dt><dd class="num">${fmtNum(d.w)} × ${fmtNum(d.h)} × ${fmtNum(d.d)} mm</dd>` : ''}
      ${rows.map(r => { const i = chapterOf(r.c); return `<dt>${esc(r.name)}</dt><dd>${i >= 0 ? `<button data-ch="${i}">${esc(r.valueName)}</button>` : esc(r.valueName)}</dd>`; }).join('')}
    </dl></section>
    <section class="sm-sec"><h3>Positionen</h3><div class="sm-lines">${lines || '<div class="sm-line"><span class="n">Keine Positionen</span></div>'}</div></section>
    <div class="sm-qty"><span class="row-k">Stückzahl</span><div class="qty" data-qty="_menge"><button data-step="-1" aria-label="weniger">${ICON.minus}</button><input type="number" value="${S.qty}" min="1" max="9999" aria-label="Stückzahl"><button data-step="1" aria-label="mehr">${ICON.plus}</button></div></div>
    <div class="sm-foot"><div class="sm-total">
      ${t.complete ? `<div><span>Netto</span><span class="num">${fmtEUR(t.netCents / 100, true)}</span></div><div><span>MwSt. ${Math.round((t.vat || 0.19) * 100)} %</span><span class="num">${fmtEUR(t.vatCents / 100, true)}</span></div><div class="big"><span>Gesamt brutto</span><b>${fmtEUR(t.grossCents / 100, true)}</b></div>` : '<div class="big"><span>Preis</span><b>auf Anfrage</b></div>'}
    </div>
    <div class="sm-actions">
      <button class="cta" data-act="request"><span>Unverbindlich anfragen</span>${ICON.arrow}</button>
      <div class="two"><button class="btn-line" data-act="share">${ICON.link}Link kopieren</button><button class="btn-line" data-act="photo">${ICON.camera}Foto speichern</button></div>
    </div></div>
    <p class="row-help">${esc((def.pricing && def.pricing.source) || 'Preise netto zzgl. MwSt.')}${p.def && S.product ? '' : ''}</p>`;
}

/* ---------------------------------------------------------------
   8. Ebenen
   --------------------------------------------------------------- */
let openLayer = null, lastFocus = null;
function showLayer(id) {
  if (openLayer) hideLayer();
  const el = $('#' + id); lastFocus = document.activeElement;
  el.hidden = false; el.classList.remove('out'); openLayer = el;
  stage.setHotspotsHidden(true);
  requestAnimationFrame(() => (el.querySelector('[autofocus], input:not([type=hidden]):not([tabindex="-1"]), button') || el).focus());
}
function hideLayer() {
  const el = openLayer; if (!el) return;
  openLayer = null; el.classList.add('out');
  setTimeout(() => { if (openLayer !== el) el.hidden = true; }, 220);
  stage.setHotspotsHidden(false);
  lastFocus?.focus?.();
}
$$('.layer').forEach(l => l.addEventListener('click', e => { if (e.target === l) hideLayer(); }));

function renderProducts() {
  $('#productGrid').innerHTML = S.catalog.map((c, i) => `<button class="pc${c.id === S.pid ? ' cur' : ''}" data-product="${esc(c.id)}" style="animation-delay:${i * 40}ms">
    <span class="pc-img" style="background-image:url('${esc(c.image || '')}')">${c.modelType === 'none' ? '<span class="pc-badge">Bilder</span>' : '<span class="pc-badge">3D</span>'}</span>
    <span class="pc-body"><span class="pc-cat">${esc(c.category || '')}</span><span class="pc-name">${esc(c.name)}</span><span class="pc-tag">${esc(c.tagline || '')}</span>${c.priceFrom ? `<span class="pc-from">ab ${fmtEUR(c.priceFrom)} netto</span>` : ''}</span></button>`).join('');
}
async function switchProduct(id) {
  hideLayer();
  if (id === S.pid) return;
  try {
    if (S.mode === 'summary') closeSummary({ fly: false });
    await loadProduct(id);
    renderDock(); renderRail(); renderPriceBox();
    await showValues(S.values, { mode: 'fade', refit: false });
    updateInsets(); stage.frame('hero', { dur: 1500 });
  } catch (e) { toast(errText(e) || 'Produkt konnte nicht geladen werden.', { kind: 'err', ms: 6000 }); }
}

/* Suche und Befehle */
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
let plItems = [], plSel = 0;
function paletteItems() {
  const p = S.product, items = [];
  for (const [i, c] of S.chapters.entries()) {
    if (c.kind !== 'group') continue;
    for (const ch of c.chars) {
      const o = p.options(ch, S.values);
      if (o.kind === 'quantity') continue;
      for (const x of o.list) {
        if (x.blocked) continue;
        const sw = o.kind === 'swatches' ? swatch(x.v).css : null;
        items.push({ group: c.name, title: x.v.name, sub: ch.name, right: x.selected ? 'gewählt' : x.delta === null ? '' : fmtDelta(x.delta), cur: x.selected, sw, run: () => { goChapter(i); choose(ch.id, x.id); } });
      }
    }
  }
  for (const pr of p.def.presets || []) items.push({ group: 'Vorlagen', title: pr.name, sub: pr.description, run: () => applyPreset(pr.id) });
  const act = (title, run, sub = '') => items.push({ group: 'Befehle', title, sub, icon: ICON.cmd, run });
  S.chapters.forEach((c, i) => act(`Gehe zu: ${c.name}`, () => goChapter(i)));
  act('Türen öffnen / schließen', () => stage.toggleDoors(), 'Leertaste');
  act('Maße ein-/ausblenden', toggleMeasure, 'M');
  act(stage.theme === 'night' ? 'Tageslicht' : 'Nachtbühne', () => setTheme(stage.theme === 'night' ? 'day' : 'night'), 'T');
  act('Drehteller', () => setSpin(!S.spin), 'R');
  act('Foto speichern', savePhoto);
  act('Link kopieren', share);
  act('Unverbindlich anfragen', openRequest);
  act('Standardausführung', resetDefaults);
  for (const c of S.catalog) if (c.id !== S.pid) items.push({ group: 'Sortiment', title: c.name, sub: c.category, icon: ICON.hero, run: () => switchProduct(c.id) });
  return items;
}
function openPalette() { plItems = paletteItems(); showLayer('palette'); const inp = $('#plInput'); inp.value = ''; renderPalette(''); inp.focus(); }
function renderPalette(q) {
  const qs = fold(q).split(/\s+/).filter(Boolean);
  const hit = it => { const hay = fold(`${it.title} ${it.sub || ''} ${it.group}`); return qs.every(w => hay.includes(w)); };
  const list = (qs.length ? plItems.filter(hit) : plItems.filter(it => it.group !== 'Sortiment')).slice(0, 80);
  plSel = Math.min(plSel, Math.max(0, list.length - 1)); if (!qs.length) plSel = 0;
  const mark = s => { let out = esc(s); for (const w of qs) { const i = fold(s).indexOf(w); if (i >= 0) { const raw = String(s); out = esc(raw.slice(0, i)) + '<mark>' + esc(raw.slice(i, i + w.length)) + '</mark>' + esc(raw.slice(i + w.length)); break; } } return out; };
  let html = '', g = null;
  list.forEach((it, i) => {
    if (it.group !== g) { g = it.group; html += `<div class="pl-group">${esc(g)}</div>`; }
    html += `<button class="pl-item${it.cur ? ' cur' : ''}" role="option" data-pl="${i}" aria-selected="${i === plSel}">${it.sw ? `<i class="pl-sw" style="background:${it.sw}"></i>` : `<span class="pl-ic">${it.icon || ICON.check}</span>`}<span class="pl-t">${mark(it.title)}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span><span class="pl-r">${esc(it.right || '')}</span></button>`;
  });
  $('#plList').innerHTML = html || '<div class="pl-empty">Nichts gefunden. Anders formulieren, z. B. „blau“ oder „4 Abteile“.</div>';
  $('#plList').__items = list;
}
$('#plInput').addEventListener('input', e => { plSel = 0; renderPalette(e.target.value); });
$('#plInput').addEventListener('keydown', e => {
  const list = $('#plList').__items || [];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); plSel = (plSel + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % Math.max(1, list.length); $$('#plList .pl-item').forEach((b, i) => { b.setAttribute('aria-selected', String(i === plSel)); if (i === plSel) b.scrollIntoView({ block: 'nearest' }); }); }
  if (e.key === 'Enter') { e.preventDefault(); const it = list[plSel]; if (it) { hideLayer(); it.run(); } }
});
$('#plList').addEventListener('click', e => { const b = e.target.closest('[data-pl]'); if (!b) return; const it = ($('#plList').__items || [])[+b.dataset.pl]; if (it) { hideLayer(); it.run(); } });

/* Anfrage */
async function openRequest() {
  const p = S.product, n = p.numbers(S.values), t = p.totals(S.values, S.qty);
  let thumb = '';
  try { thumb = makeThumb(); } catch { thumb = ''; }
  $('#rqForm').dataset.thumb = thumb;
  $('#rqSummary').innerHTML = `${thumb ? `<img src="${thumb}" alt="">` : ''}<div><b>${esc(p.def.name)}${S.qty > 1 ? ` · ${fmtNum(S.qty)} Stück` : ''}</b><span>${esc(n.endNumber || '')}</span><span>${t.complete ? fmtEUR(t.netCents / 100, true) + ' netto' : 'Preis auf Anfrage'}</span></div>`;
  $('#rqError').hidden = true;
  const f = $('#rqForm'); f.querySelectorAll('.rq-done').forEach(x => x.remove()); [...f.children].forEach(x => { if (!x.classList.contains('layer-head')) x.hidden = false; });
  showLayer('request');
}
function makeThumb() {
  const big = stage.photo({ scale: 1, paint: paintBackdrop });
  const s = 360 / Math.max(big.width, big.height), c = document.createElement('canvas');
  c.width = Math.round(big.width * s); c.height = Math.round(big.height * s);
  c.getContext('2d').drawImage(big, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}
$('#rqForm').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, fd = new FormData(f), err = $('#rqError');
  const kontakt = Object.fromEntries(['name', 'unternehmen', 'email', 'telefon', 'plz', 'ort'].map(k => [k, String(fd.get(k) || '').trim()]));
  if (!kontakt.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(kontakt.email)) { err.textContent = 'Bitte Name und eine gültige E-Mail-Adresse angeben – wir brauchen beides, um zu antworten.'; err.hidden = false; return; }
  if (!fd.get('einwilligung')) { err.textContent = 'Bitte der Verarbeitung Ihrer Angaben zustimmen.'; err.hidden = false; return; }
  const btn = $('#rqSubmit'); btn.disabled = true; btn.querySelector('span').textContent = 'Wird gesendet …';
  try {
    const r = await requestJson('/api/anfrage', { method: 'POST', body: { productId: S.pid, values: S.values, title: S.product.def.name, quantity: S.qty, kommentar: String(fd.get('kommentar') || '').trim(), thumb: f.dataset.thumb || null, kontakt, einwilligung: true, website: String(fd.get('website') || '') } });
    [...f.children].forEach(x => { if (!x.classList.contains('layer-head')) x.hidden = true; });
    const done = document.createElement('div'); done.className = 'rq-done';
    done.innerHTML = `<span class="ok">${ICON.check}</span><h2>Danke – Ihre Anfrage ist da.</h2><p>Vorgangsnummer <span class="mono">${esc(r.vorgang || '')}</span>. Unser Vertrieb meldet sich mit einem Angebot zu Endproduktnummer <span class="mono">${esc(r.nummer || '')}</span>.</p><button type="button" class="btn-line" data-act="close">Schließen</button>`;
    f.appendChild(done); f.reset();
  } catch (ex) { err.textContent = errText(ex) || 'Die Anfrage konnte nicht gesendet werden. Bitte erneut versuchen.'; err.hidden = false; }
  finally { btn.disabled = false; btn.querySelector('span').textContent = 'Anfrage senden'; }
});

/* Menü */
function toggleMenu(force) {
  const m = $('#moreMenu'), b = $('#moreBtn'), show = force ?? m.hidden;
  if (!show) { m.hidden = true; b.setAttribute('aria-expanded', 'false'); return; }
  const r = b.getBoundingClientRect(); m.style.top = r.bottom + 8 + 'px'; m.style.right = window.innerWidth - r.right + 'px';
  m.hidden = false; b.setAttribute('aria-expanded', 'true');
}
document.addEventListener('pointerdown', e => { if (!$('#moreMenu').hidden && !e.target.closest('#moreMenu, #moreBtn')) toggleMenu(false); });

/* ---------------------------------------------------------------
   9. Teilen, Foto, AR, Bühne
   --------------------------------------------------------------- */
async function share() {
  try {
    const packed = await packSelection(S.values, S.pid);
    const url = `${location.origin}/?p=${encodeURIComponent(S.pid)}#cfg=${packed}`;
    try { await navigator.clipboard.writeText(url); toast('Link kopiert – er öffnet genau diese Konfiguration.'); }
    catch { window.prompt('Link zum Kopieren:', url); }
  } catch (e) { toast(errText(e), { kind: 'err' }); }
}
function paintBackdrop(g, w, h) {
  if (stage.theme === 'day') {
    const lg = g.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, '#e9ebee'); lg.addColorStop(0.58, '#f4f5f7'); lg.addColorStop(1, '#e3e6ea'); g.fillStyle = lg; g.fillRect(0, 0, w, h);
    const rg = g.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.max(w, h) * 0.45); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
  } else {
    const rg = g.createRadialGradient(w / 2, h * 0.38, 0, w / 2, h * 0.38, Math.max(w, h) * 0.62); rg.addColorStop(0, '#1d2025'); rg.addColorStop(0.55, '#0e1013'); rg.addColorStop(1, '#070809'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
    const sg = g.createRadialGradient(w / 2, h * 0.44, 0, w / 2, h * 0.44, Math.max(w, h) * 0.3); sg.addColorStop(0, 'rgba(70,78,92,.34)'); sg.addColorStop(1, 'rgba(70,78,92,0)'); g.fillStyle = sg; g.fillRect(0, 0, w, h);
  }
}
async function savePhoto() {
  try {
    const n = S.product.numbers(S.values).endNumber || '';
    const out = stage.photo({ scale: 2, paint: paintBackdrop, caption: (g, w, h, k) => {
      const pad = 28 * k, ink = stage.theme === 'day' ? 'rgba(13,15,18,' : 'rgba(243,244,246,';
      g.fillStyle = ink + '.92)'; g.font = `650 ${15 * k}px Geist, system-ui, sans-serif`; g.textBaseline = 'bottom';
      if ('letterSpacing' in g) g.letterSpacing = `${2.4 * k}px`;
      g.fillText('SCHÄFER', pad, h - pad - 20 * k);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
      g.fillStyle = ink + '.6)'; g.font = `450 ${11.5 * k}px "Geist Mono", ui-monospace, monospace`;
      g.fillText(`${S.product.def.name}  ·  ${n}`, pad, h - pad);
    } });
    const blob = await new Promise(r => out.toBlob(r, 'image/png'));
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `SCHAEFER-${S.product.def.name.replace(/[^\wäöüÄÖÜß-]+/g, '-')}-${n || 'Konfiguration'}.png`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Foto gespeichert');
  } catch (e) { console.error(e); toast('Das Foto konnte nicht erstellt werden.', { kind: 'err' }); }
}
// AR Quick Look gibt es nur auf iPhone und iPad (iPadOS meldet sich als Mac mit Touch)
const arSupported = (() => { try { const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); return ios && document.createElement('a').relList.supports('ar'); } catch { return false; } })();
$('#arItem').hidden = !arSupported;
async function openAR() {
  try {
    toast('AR-Modell wird erstellt …', { ms: 1800 });
    const blob = await stage.exportUSDZ();
    const a = document.createElement('a'); a.rel = 'ar'; a.href = URL.createObjectURL(blob); a.appendChild(document.createElement('img'));
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) { toast(errText(e) || 'AR ist auf diesem Gerät nicht verfügbar.', { kind: 'err' }); }
}
function setTheme(name) {
  document.documentElement.dataset.theme = name; stage.setTheme(name);
  $$('.seg [data-act="theme"]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === name)));
  $('meta[name="theme-color"]').content = name === 'day' ? '#eef0f3' : '#0b0c0e';
  LS.set('studio:theme', name); try { localStorage.setItem('studio:theme', name); } catch { /* privat */ }
}
function toggleMeasure() { S.measure = !S.measure; stage.setMeasure(S.measure); $('[data-act="measure"]').setAttribute('aria-pressed', String(S.measure)); }
function setSpin(on, { quiet = false } = {}) { S.spin = !!on; stage.setAutoRotate(S.spin); $('[data-act="spin"]').setAttribute('aria-pressed', String(S.spin)); if (!quiet && on) toast('Drehteller an – ziehen beendet ihn', { ms: 1800 }); }
function toggleFullscreen() { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
function toggleHud(force) {
  S.hudHidden = force ?? !S.hudHidden;
  document.body.classList.toggle('hud-off', S.hudHidden);
  if (S.hudHidden) toast('Fokusansicht – H oder Esc blendet die Bedienung wieder ein', { ms: 2600 });
  updateInsets(); setTimeout(() => stage.frame(S.mode === 'summary' ? 'summary' : chapterView(S.chapters[S.chapter]), { dur: 1100, keepDoors: true }), 30);
}
function applyPreset(id) {
  const pr = (S.product.def.presets || []).find(x => x.id === id); if (!pr) return;
  if (setValues(S.product.normalize(pr.values || {}), { note: false })) toast(`Vorlage „${pr.name}“ übernommen`);
}
function resetDefaults() { if (setValues(S.product.defaults(), { note: false })) toast('Standardausführung geladen', { action: { label: 'Rückgängig', run: undo } }); }

/* ---------------------------------------------------------------
   Klicks und Zeigen (eine Ereignisbehandlung für alles)
   --------------------------------------------------------------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button, a[data-act]'); if (!t) return;
  if (t.closest('#moreMenu')) toggleMenu(false);
  if (t.dataset.preset) return applyPreset(t.dataset.preset);
  if (t.dataset.product) return switchProduct(t.dataset.product);
  if (t.dataset.view) { const v = stage.views.find(x => x.id === t.dataset.view) || t.dataset.view; stage.frame(v, { dur: 1100, keepDoors: typeof v === 'string' }); return; }
  if (t.dataset.toggle) { const ch = t.dataset.toggle, on = t.getAttribute('aria-checked') === 'true'; return choose(ch, on ? t.dataset.off : t.dataset.on); }
  if (t.dataset.step) { const box = t.closest('[data-qty]'), inp = box.querySelector('input'); inp.value = String(Math.max(+inp.min || 0, Math.min(+inp.max || 9999, (+inp.value || 0) + +t.dataset.step))); inp.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (t.dataset.ch && t.dataset.v !== undefined) { if (t.getAttribute('aria-disabled') === 'true') return toast(t.title ? `Nicht möglich: ${t.title}` : 'Diese Option passt nicht zur aktuellen Auswahl.', { kind: 'warn' }); return choose(t.dataset.ch, t.dataset.v); }
  if (t.dataset.ch !== undefined && t.classList.contains('dk')) return goChapter(+t.dataset.ch);
  if (t.dataset.ch !== undefined && t.closest('.sm-specs')) { closeSummary({ fly: false }); return goChapter(+t.dataset.ch); }
  const act = t.dataset.act; if (!act) return;
  switch (act) {
    case 'products': renderProducts(); showLayer('products'); break;
    case 'palette': openPalette(); break;
    case 'theme': setTheme(t.dataset.v); break;
    case 'more': toggleMenu(); break;
    case 'measure': toggleMeasure(); break;
    case 'doors': stage.toggleDoors(); break;
    case 'spin': setSpin(!S.spin); break;
    case 'fullscreen': toggleFullscreen(); break;
    case 'share': share(); break;
    case 'photo': savePhoto(); break;
    case 'ar': openAR(); break;
    case 'undo': undo(); break;
    case 'reset': resetDefaults(); break;
    case 'keys': showLayer('keys'); break;
    case 'close': hideLayer(); break;
    case 'request': openRequest(); break;
    case 'closeSummary': closeSummary(); break;
    case 'copyNr': navigator.clipboard?.writeText(S.product.numbers(S.values).endNumber || '').then(() => toast('Nummer kopiert'), () => {}); break;
    case 'summary': { const next = S.chapter + 1; if (next < S.chapters.length) goChapter(next); else openRequest(); break; }
    case 'hud': toggleHud(); break;
  }
});
document.addEventListener('change', e => {
  const box = e.target.closest('[data-qty]'); if (!box) return;
  const v = Math.round(Number(e.target.value) || 0), id = box.dataset.qty;
  if (id === '_menge') { S.qty = Math.max(1, Math.min(9999, v || 1)); e.target.value = S.qty; renderPriceBox(); renderSummary(); persist(); return; }
  choose(id, v);
});
// Vorschau beim Zeigen auf Optionen
$('#rail').addEventListener('pointerover', e => {
  const b = e.target.closest('[data-ch][data-v]'); if (!b || b.getAttribute('aria-checked') === 'true' || b.getAttribute('aria-disabled') === 'true') return;
  schedulePreview(b.dataset.ch, b.dataset.v);
  const rv = b.closest('.row')?.querySelector('.row-v');
  if (rv) { if (rv.dataset.orig === undefined) rv.dataset.orig = rv.textContent; rv.classList.add('pv'); rv.innerHTML = `${esc(b.dataset.name)}<small>${esc(b.dataset.delta || '')}</small>`; }
});
function restoreRowTitles() { $$('#rail .row-v.pv').forEach(rv => { rv.classList.remove('pv'); rv.textContent = rv.dataset.orig ?? rv.textContent; delete rv.dataset.orig; }); }
$('#rail').addEventListener('pointerout', e => {
  const b = e.target.closest('[data-ch][data-v]'); if (!b || (e.relatedTarget && b.contains(e.relatedTarget))) return;
  cancelPreview(); restoreRowTitles();
});
$('#rail').addEventListener('pointerleave', () => { cancelPreview(); restoreRowTitles(); });

/* ---------------------------------------------------------------
   10. Tastatur, Start
   --------------------------------------------------------------- */
document.addEventListener('keydown', e => {
  const typing = e.target.closest('input, textarea, select, [contenteditable]');
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); openLayer?.id === 'palette' ? hideLayer() : openPalette(); return; }
  if (e.key === 'Escape') { if (!$('#moreMenu').hidden) return toggleMenu(false); if (openLayer) return hideLayer(); if (S.hudHidden) return toggleHud(false); if (S.mode === 'summary') return closeSummary(); return; }
  if (typing || openLayer) return;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); goChapter(S.chapter + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); goChapter(S.chapter - 1); }
  else if (/^[1-9]$/.test(e.key)) goChapter(+e.key - 1);
  else if (e.key === ' ') { if (e.target.closest('button')) return; e.preventDefault(); stage.toggleDoors(); }
  else if (e.key.toLowerCase() === 'm') toggleMeasure();
  else if (e.key.toLowerCase() === 'r') setSpin(!S.spin);
  else if (e.key.toLowerCase() === 't') setTheme(stage.theme === 'night' ? 'day' : 'night');
  else if (e.key.toLowerCase() === 'f') toggleFullscreen();
  else if (e.key.toLowerCase() === 'h') toggleHud();
  else if (e.key === '?') showLayer('keys');
});
// Geteilter Link in einem bereits offenen Studio (nur der #-Teil ändert sich)
window.addEventListener('hashchange', async () => {
  const m = location.hash.match(/#cfg=([\w-]+)/); if (!m || !S.product) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const o = await unpackSelection(m[1]);
    if (o.p !== S.pid) { if (S.mode === 'summary') closeSummary({ fly: false }); await loadProduct(o.p, { start: o.v }); renderDock(); renderRail(); renderPriceBox(); await showValues(S.values, { mode: 'fade' }); }
    else setValues(S.product.normalize(o.v), { note: false });
    toast('Geteilte Konfiguration geöffnet');
  } catch (e) { toast(errText(e) || 'Link konnte nicht gelesen werden', { kind: 'err' }); }
});
let resizeTimer = 0;
window.addEventListener('resize', () => { placePill(); clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { updateInsets(); stage.frame(S.mode === 'summary' ? 'summary' : chapterView(S.chapters[S.chapter]), { dur: 600, keepDoors: true }); }, 180); });

async function boot() {
  if (!window.__studioWebGL) return;
  setTheme(document.documentElement.dataset.theme === 'day' ? 'day' : 'night');
  stage.setTheme(stage.theme, { instant: true });
  progress(0.12, 'Sortiment wird geladen');
  await loadCatalog();
  const qs = new URLSearchParams(location.search);
  let start = null, pid = qs.get('p'), fromLink = false;
  if (/#cfg=/.test(location.hash)) {
    try { const o = await unpackSelection(location.hash.match(/#cfg=([\w-]+)/)[1]); pid = o.p; start = o.v; fromLink = true; }
    catch (e) { toast(errText(e) || 'Link konnte nicht gelesen werden', { kind: 'err' }); }
    history.replaceState(null, '', location.pathname + location.search);
  }
  if (!pid || !S.catalog.some(c => c.id === pid)) pid = (S.catalog.find(c => c.id === 'spind') || S.catalog.find(c => c.modelType !== 'none') || S.catalog[0] || {}).id;
  if (!pid) throw Object.assign(new Error('Im Sortiment ist derzeit kein Produkt veröffentlicht.'), { hint: 'Bitte später erneut versuchen.' });
  progress(0.4, 'Produktdaten werden geladen');
  const { fromStore } = await loadProduct(pid, { start });
  if (qs.get('vorlage')) { const pr = (S.product.def.presets || []).find(x => x.id === qs.get('vorlage')); if (pr) S.values = S.product.normalize(pr.values); }
  progress(0.62, '3D-Modell wird aufgebaut');
  const g = await getModel(S.values);
  currentGroup = g;
  stage.setModel(g, { mode: 'instant', dispose: false });
  buildViewTools();
  renderDock(); renderRail(); renderPriceBox(); updateReadout();
  progress(1, 'Bereit');
  await sleep(reduced() ? 0 : 380);
  updateInsets();
  stage.setInsets({}, { instant: true });
  stage.playIntro();
  $('#loader').classList.add('done');
  document.body.classList.add('ready');
  setTimeout(updateInsets, 1200);
  if (fromLink) toast('Geteilte Konfiguration geöffnet');
  else if (fromStore) toast('Ihre letzte Konfiguration ist wieder da', { action: { label: 'Neu beginnen', run: resetDefaults }, ms: 5200 });
  // Vorschaumodelle im Leerlauf vorbereiten, damit das Zeigen auf Optionen sofort wirkt
  idleWarm();
}
function idleWarm() {
  const run = window.requestIdleCallback || (f => setTimeout(f, 400));
  const c = S.chapters[S.chapter]; if (!c || c.kind !== 'group') return;
  const queue = [];
  for (const ch of c.chars) for (const v of (ch.values || []).slice(0, 6)) if (String(S.values[ch.id]) !== String(v.id)) queue.push([ch.id, v.id]);
  const step = () => { const n = queue.shift(); if (!n) return; getModel(S.product.ev({ ...S.values, [n[0]]: n[1] }, [n[0]]).values).catch(() => {}); if (queue.length) run(step); };
  run(step);
}
boot().catch(e => { console.error(e); window.__studioFail?.('data', errText(e) || 'Die Produktdaten konnten nicht geladen werden. Bitte die Seite neu laden.'); });
