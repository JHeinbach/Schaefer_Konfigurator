/* =====================================================================
   SCHÄFER Atelier – Ablauf und Oberfläche
   ---------------------------------------------------------------------
   Inhalt
     1. Zustand, Hilfen (Ziffern-Rollen, Hinweise)
     2. Bühne und Studiofotograf
     3. Laden: Katalog, Produkt, Startauswahl (Link → lokaler Stand → Standard)
     4. Modelle (Bühne) und Fotos (Bildkarten)
     5. Auswahl: wählen, Vorschau bei Farben, Rückgängig, Folgeänderungen
     6. Schritte und Spalte
     7. Titel, Preis, Werkzeuge, Stimmungen
     8. Zusammenfassung / Datenblatt
     9. Sortiment, Anfrage, Teilen
    10. Ereignisse, Tastatur, Start
   ===================================================================== */
import { createStage, MOODS } from './stage.js';
import { createPhotographer } from './thumbs.js';
import { createProduct, esc, fmtEUR, fmtNum, fmtDelta, swatch, ralCode, colourName, isOffValue } from './product.js';
import { buildModel, setGlbOptions } from '/assets/js/builders/index.js';
import { initKit, defineMaterials } from '/assets/js/kit.js';
import { requestJson } from '/assets/js/request.js';
import { packSelection, unpackSelection } from '/assets/js/share-state.js';

/* ---------------------------------------------------------------
   1. Zustand, Hilfen
   --------------------------------------------------------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = () => matchMedia('(max-width: 900px)').matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat */ } } };
const errText = e => !e ? '' : (e.message || String(e)) + (e.hint ? ' ' + e.hint : '');
const I = {
  check: '<svg viewBox="0 0 20 20"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg>',
  hero: '<svg viewBox="0 0 20 20"><path d="M10 2.8l6.2 3.5v7.4L10 17.2l-6.2-3.5V6.3z"/><path d="M3.8 6.3L10 9.8l6.2-3.5M10 9.8v7.4"/></svg>',
  front: '<svg viewBox="0 0 20 20"><rect x="5" y="3" width="10" height="14" rx="1"/><path d="M10 3v14"/></svg>',
  side: '<svg viewBox="0 0 20 20"><path d="M6.5 3l7 2.4v11.2l-7 .4z"/></svg>',
  focus: '<svg viewBox="0 0 20 20"><circle cx="9" cy="9" r="5"/><path d="M12.7 12.7L17 17"/></svg>',
  close: '<svg viewBox="0 0 20 20"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9"/></svg>',
  back: '<svg viewBox="0 0 20 20"><path d="M12.5 4.5L7 10l5.5 5.5"/></svg>',
  arrow: '<svg viewBox="0 0 20 20"><path d="M7.5 4.5L13 10l-5.5 5.5"/></svg>',
  print: '<svg viewBox="0 0 20 20"><path d="M5.5 7.5V3h9v4.5M5.5 14H3.5V8.5h13V14h-2"/><path d="M5.5 11.5h9V17h-9z"/></svg>',
  link: '<svg viewBox="0 0 20 20"><path d="M8 12l4-4M7 9l-1.5 1.5a2.9 2.9 0 004 4L11 13M13 11l1.5-1.5a2.9 2.9 0 00-4-4L9 7"/></svg>',
  image: '<svg viewBox="0 0 20 20"><rect x="3" y="4" width="14" height="12" rx="2"/><circle cx="7.5" cy="8.5" r="1.3"/><path d="M3.5 14l4-4 3 3 2-2 4 4"/></svg>',
  copy: '<svg viewBox="0 0 20 20"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M13 7V5a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2"/></svg>',
  minus: '<svg viewBox="0 0 20 20"><path d="M5 10h10"/></svg>',
  plus: '<svg viewBox="0 0 20 20"><path d="M10 5v10M5 10h10"/></svg>',
};
const S = { catalog: [], pid: null, P: null, values: {}, qty: 1, steps: [], step: 0, visited: new Set(), history: [], future: [], token: 0, previewing: false, measure: false };

/** Ziffern-Rolle: jede Ziffer läuft als Band an ihren Platz */
function odo(el, text) {
  text = String(text);
  if (el.dataset.v === text) return;
  const prev = el.dataset.v; el.dataset.v = text;
  const shape = s => (s || '').replace(/\d/g, '0');
  const col = d => `<span class="d"><span style="transform:translateY(${-d * 1.05}em)">${'0123456789'.split('').map(n => `<span>${n}</span>`).join('')}</span></span>`;
  if (prev === undefined || reduced()) { el.innerHTML = [...text].map(c => /\d/.test(c) ? col(+c) : `<span class="c">${esc(c)}</span>`).join(''); return; }
  if (shape(prev) !== shape(text)) {
    el.innerHTML = [...text].map(c => /\d/.test(c) ? col(0) : `<span class="c">${esc(c)}</span>`).join('');
    void el.offsetWidth;
  }
  const cols = $$('.d > span', el); let k = 0;
  [...text].forEach(c => { if (/\d/.test(c)) { const s = cols[k++]; if (s) s.style.transform = `translateY(${-c * 1.05}em)`; } });
}
function toast(text, { kind = 'ok', ms = 3400, action } = {}) {
  const el = document.createElement('div'); el.className = `toast ${kind}`;
  el.innerHTML = `<span class="td"></span><span>${esc(text)}</span>`;
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 240); };
  if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = () => { action.run(); close(); }; el.appendChild(b); }
  $('#toasts').appendChild(el); setTimeout(close, ms);
  while ($('#toasts').children.length > 3) $('#toasts').firstElementChild.remove();
}
const progress = (p, msg) => { $('#ldBar').style.transform = `scaleX(${p})`; if (msg) $('#ldMsg').textContent = msg; };

/* ---------------------------------------------------------------
   2. Bühne und Studiofotograf
   --------------------------------------------------------------- */
const stage = createStage({
  canvas: $('#stage'), hotspotLayer: $('#hotspots'), labelLayer: $('#labels'), reducedMotion: reduced,
  onHover: (p, e) => {
    const t = $('#pick');
    if (!p) { t.hidden = true; return; }
    t.hidden = false; t.innerHTML = `${esc(p.label || 'Bauteil')}<small>Klick öffnet</small>`;
    if (e) t.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`;
  },
  onDoors: (open, total) => { const b = $('#doorBtn'); b.hidden = !total; b.setAttribute('aria-pressed', String(open > 0)); b.querySelector('span').textContent = open > 0 ? 'Schließen' : 'Öffnen'; },
});
initKit(stage.renderer); defineMaterials();
setGlbOptions({ quality: 'high', maxAnisotropy: stage.renderer.capabilities.getMaxAnisotropy() });
const cam = createPhotographer();
$('#stage').addEventListener('pointerenter', () => document.body.classList.add('stage-hover'));
$('#stage').addEventListener('pointerleave', () => document.body.classList.remove('stage-hover'));

/* ---------------------------------------------------------------
   3. Laden
   --------------------------------------------------------------- */
async function loadCatalog() {
  try { S.catalog = (await requestJson('/api/katalog')).items || []; }
  catch (e) { if (e.status === 401 && e.code === 'zugang') { location.href = '/zugang?ziel=' + encodeURIComponent(location.pathname + location.search); return; } throw e; }
}
async function loadProduct(id, { start = null } = {}) {
  const r = await requestJson(`/api/produkt/${encodeURIComponent(id)}`);
  S.pid = id; S.P = createProduct(r.definition, { priceList: r.priceList || {}, discount: r.discount || 0 });
  S.history = []; S.future = []; S.visited = new Set(); S.step = 0;
  const stored = LS.get(`atelier:v1:${id}`);
  S.qty = start ? 1 : Math.max(1, Math.min(9999, Number(stored && stored.qty) || 1));
  try { S.values = S.P.normalize(start || (stored && stored.values) || {}); } catch { S.values = S.P.defaults(); }
  const def = r.definition;
  $('#tName').textContent = def.name;
  $('#swCat').textContent = def.category || 'Sortiment';
  document.title = `${def.name} – SCHÄFER Konfigurator`;
  const u = new URL(location.href); u.searchParams.set('p', id); history.replaceState(null, '', u.pathname + u.search);
  buildSteps();
  return { restored: !start && !!(stored && stored.values) };
}

/* ---------------------------------------------------------------
   4. Modelle (Bühne) und Fotos (Bildkarten)
   --------------------------------------------------------------- */
const models = new Map(); let current = null;
function getModel(values) {
  const k = S.pid + '|' + JSON.stringify(values);
  if (models.has(k)) { const p = models.get(k); models.delete(k); models.set(k, p); return p; }
  const p = buildModel(S.P.def, values).catch(e => { models.delete(k); throw e; });
  models.set(k, p);
  while (models.size > 8) { const [ok, op] = models.entries().next().value; models.delete(ok); op.then(g => { if (g && g !== current && !g.parent) stage.disposeGroup(g); }).catch(() => {}); }
  return p;
}
async function show(values, mode = 'sweep') {
  const token = ++S.token;
  let g;
  try { g = await getModel(values); } catch (e) { console.error(e); toast(errText(e) || 'Das 3D-Modell konnte nicht aufgebaut werden.', { kind: 'err', ms: 6000 }); return; }
  if (token !== S.token || g === current) return;
  const before = stage.dims;
  current = g; stage.setModel(g, { mode, dispose: false });
  renderTitle(); buildViewTools();
  const after = stage.dims;
  if (mode === 'sweep' && (!before || !after || ['w', 'h', 'd'].some(k => Math.abs((before[k] || 0) - (after[k] || 0)) > 5))) setTimeout(() => { if (token === S.token) enterView(false); }, 560);
}
function disposeThumb(g) { g.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.userData.ownMaterial) for (const m of [].concat(o.material)) m?.dispose(); }); }
/** Foto einer Auswahl; view: Name einer Baukasten-Ansicht oder { dir, … } */
function photo(values, view = 'hero', { w = 360, h = 360, tag = '' } = {}) {
  const key = `${S.pid}|${JSON.stringify(values)}|${typeof view === 'string' ? view : JSON.stringify(view)}|${w}x${h}|${tag}`;
  const def = S.P.def;
  return cam.photo(key, () => buildModel(def, values), { w, h, view: resolveView(view) }, { dispose: disposeThumb });
}
const PHOTO_VIEWS = {
  hero: { dir: [0.62, 0.24, 1] }, front: { dir: [0, 0.08, 1], fill: 0.86 }, side: { dir: [1, 0.12, 0.3] }, low: { dir: [0.9, 0.05, 1] },
  colour: { dir: [-0.55, 0.2, 1] }, open: { dir: [0.3, 0.14, 1], open: true },
};
function resolveView(v) {
  if (typeof v !== 'string') return v;
  return group => (group.userData.views || []).find(x => x.id === v) || PHOTO_VIEWS[v] || PHOTO_VIEWS.hero;
}
function fillImage(img, url) {
  if (!img || img.dataset.src === url) return;
  const pre = new Image(); pre.onload = () => { img.src = url; img.dataset.src = url; requestAnimationFrame(() => img.classList.add('in')); }; pre.src = url;
}

/* ---------------------------------------------------------------
   5. Auswahl
   --------------------------------------------------------------- */
function setValues(next, { record = true, note = true, chosen = null } = {}) {
  const prev = S.values;
  if (JSON.stringify(prev) === JSON.stringify(next)) return false;
  if (record) { S.history.push(prev); if (S.history.length > 80) S.history.shift(); S.future = []; }
  S.values = next; S.previewing = false; hideDelta();
  if (note) noteChanges(prev, next, chosen);
  show(next, 'sweep');
  buildSteps(); renderSteps(); renderBody({ keepScroll: true }); renderPrice();
  persist();
  return true;
}
function choose(cid, vid) { setValues(S.P.ev({ ...S.values, [cid]: vid }, [cid]).values, { chosen: cid }); }
function noteChanges(prev, next, chosen) {
  const out = [];
  for (const c of S.P.def.characteristics || []) {
    if (c.id === chosen || c.internal) continue;
    if (prev[c.id] !== undefined && String(prev[c.id]) !== String(next[c.id]) && !(S.P.ev(next).state[c.id] || {}).hidden) out.push(`${c.name}: ${S.P.shortValue(c, next)}`);
  }
  if (out.length) toast(`Angepasst – ${out.join(' · ')}`, { kind: 'warn', ms: 5000, action: { label: 'Rückgängig', run: undo } });
}
function undo() { if (!S.history.length) return; S.future.push(S.values); setValues(S.history.pop(), { record: false, note: false }); }
function redo() { if (!S.future.length) return; S.history.push(S.values); setValues(S.future.pop(), { record: false, note: false }); }
let persistT = 0;
function persist() { clearTimeout(persistT); persistT = setTimeout(() => LS.set(`atelier:v1:${S.pid}`, { values: S.values, qty: S.qty }), 300); }
// Farbvorschau: Zeigen auf ein Farbfeld färbt das Produkt sofort, Verlassen stellt zurück
let previewT = 0;
function previewColour(cid, vid, name) {
  clearTimeout(previewT);
  previewT = setTimeout(() => {
    const next = S.P.ev({ ...S.values, [cid]: vid }, [cid]).values;
    S.previewing = true; show(next, 'instant');
    const sv = $(`.sec[data-c="${cid}"] .sv`); if (sv) { sv.textContent = name; sv.classList.add('pv'); }
    const t0 = S.P.totals(S.values, S.qty), t1 = S.P.totals(next, S.qty); if (t0.complete && t1.complete) showDelta((t1.netCents - t0.netCents) / 100);
  }, 90);
}
function endPreview() {
  clearTimeout(previewT);
  if (!S.previewing) return;
  S.previewing = false; show(S.values, 'instant'); hideDelta();
  $$('.sec .sv.pv').forEach(sv => { sv.classList.remove('pv'); sv.textContent = sv.dataset.v; });
}
function showDelta(d) { let el = $('#prDelta'); if (!el) { el = document.createElement('span'); el.id = 'prDelta'; el.className = 'pr-delta'; $('#prK').appendChild(el); } el.textContent = Math.abs(d) < 0.005 ? 'inklusive' : fmtDelta(d); el.classList.add('on'); }
function hideDelta() { $('#prDelta')?.classList.remove('on'); }

/* ---------------------------------------------------------------
   6. Schritte und Spalte
   --------------------------------------------------------------- */
function buildSteps() {
  const list = [];
  if ((S.P.def.presets || []).length) list.push({ id: '_start', name: 'Ausführung', kind: 'presets', view: 'hero', sub: 'Mit einer bewährten Ausführung beginnen – danach ist alles frei anpassbar.' });
  for (const c of S.P.chapters(S.values)) list.push({ ...c, kind: 'group' });
  const cur = S.steps[S.step]?.id;
  S.steps = list;
  if (cur) { const i = list.findIndex(s => s.id === cur); if (i >= 0) S.step = i; }
  S.step = Math.min(S.step, list.length - 1);
}
function renderSteps() {
  $('#steps').innerHTML = S.steps.map((s, i) => `<li><button data-step="${i}" ${i === S.step ? 'aria-current="step"' : ''} class="${S.visited.has(s.id) && i !== S.step ? 'done' : ''}"><i>${String(i + 1).padStart(2, '0')}</i>${esc(s.name)}</button></li>`).join('');
  $('#progress').style.width = `${((S.step + 1) / (S.steps.length + 1)) * 100}%`;
  const cur = $('#steps [aria-current]'); cur?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  const next = S.steps[S.step + 1];
  $('#nextTxt').textContent = next ? `Weiter: ${next.name}` : 'Zusammenfassung';
  $('#prevBtn').disabled = S.step === 0;
}
async function goStep(i, { fly = true } = {}) {
  i = Math.max(0, Math.min(S.steps.length - 1, i));
  if (S.steps[S.step]) S.visited.add(S.steps[S.step].id);
  endPreview();
  const changed = i !== S.step; S.step = i;
  if (changed && !reduced()) { $('#body').classList.add('leave'); await sleep(150); }
  renderSteps(); renderBody(); $('#body').classList.remove('leave'); $('#body').scrollTop = 0;
  if (fly) enterView(true);
}
function chapterView(s) {
  const views = stage.views, by = id => views.find(v => v.id === id);
  if (!s) return 'hero';
  if (s.view === 'detail') return 'lock';
  if (s.view === 'open') return by('innen') || 'open';
  return s.view || 'hero';
}
function enterView(withDoors) {
  const v = chapterView(S.steps[S.step]);
  document.body.classList.toggle('view-close', v === 'lock' || (typeof v === 'object' && !!(v.span || (v.zoom && v.zoom < 0.7))));
  stage.frame(v, { dur: 1500, keepDoors: !withDoors });
}

const imageChar = ch => ch.type !== 'quantity' && ch.display !== 'swatches' && ch.display !== 'toggle';
const photoViewFor = (ch, s) => /verschluss|schloss/i.test(`${ch.id} ${ch.name}`) ? 'detail' : /unterbau|sockel|bank|gestell/i.test(`${ch.id} ${ch.name}`) ? 'low' : 'hero';
function renderBody({ keepScroll = false } = {}) {
  const s = S.steps[S.step], body = $('#body'), top = body.scrollTop;
  if (!s) return;
  let html = `<h2 class="step-h">${esc(s.name)}</h2>`;
  if (s.kind === 'presets') {
    html += `<p class="step-sub">${esc(s.sub)}</p><div class="presets">${(S.P.def.presets || []).map(pr => {
      const v = S.P.normalize(pr.values || {}), t = S.P.totals(v), sel = JSON.stringify(v) === JSON.stringify(S.values);
      return `<button class="preset" data-preset="${esc(pr.id)}" aria-checked="${sel}"><span class="img"><img alt="" data-ph="${esc(JSON.stringify(v))}"></span><span><b>${esc(pr.name)}</b><span>${esc(pr.description || '')}</span><span class="pp">${t.complete ? fmtEUR(t.netCents / 100) + ' netto' : 'Preis auf Anfrage'}</span></span></button>`;
    }).join('')}</div>`;
  } else {
    const fresh = S.P.chapters(S.values).find(c => c.id === s.id);
    const chars = fresh ? fresh.chars : s.chars;
    html += `<p class="step-sub">${esc(subFor(s, chars))}</p>`;
    html += chars.map(ch => section(ch, s)).join('');
  }
  body.innerHTML = html;
  if (keepScroll) body.scrollTop = top;
  loadPhotos();
}
function subFor(s, chars) {
  if (chars.some(c => c.display === 'swatches')) return 'Pulverbeschichtet, kratzfest, in RAL-Farben. Zeigen genügt – das Modell färbt sich live.';
  if (/verschluss|schloss/i.test(s.id + s.name)) return 'Wie soll jedes Abteil gesichert werden?';
  if (/unterbau|sockel/i.test(s.id + s.name)) return 'Auf Sockel oder mit untergebauter Sitzbank.';
  return 'Die Grundmaße bestimmen Platzbedarf und Preis.';
}
function section(ch, s) {
  const o = S.P.options(ch, S.values), val = S.P.shortValue(ch, S.values);
  const head = `<div class="sec-h"><h3>${esc(ch.name)}</h3><span class="sv" data-v="${esc(val)}">${esc(val)}</span></div>${ch.help ? `<p class="sec-help">${esc(ch.help)}</p>` : ''}`;
  const dl = x => x.selected ? 'Ihre Wahl' : x.blocked ? (x.reason || 'nicht kombinierbar') : x.delta === null ? 'Preis auf Anfrage' : fmtDelta(x.delta);
  let body = '';
  if (o.kind === 'quantity') {
    body = `<div class="qty" data-qty="${esc(ch.id)}"><button data-step-q="-1" aria-label="weniger">${I.minus}</button><input type="number" value="${esc(o.cur)}" min="${o.min}" max="${o.max}" aria-label="${esc(ch.name)}"><button data-step-q="1" aria-label="mehr">${I.plus}</button></div>`;
  } else if (o.kind === 'swatches') {
    const sel = o.list.find(x => x.selected);
    body = `<div class="swatches" role="radiogroup" aria-label="${esc(ch.name)}">${o.list.map(x => { const sw = swatch(x.v); return `<button class="sw${sw.metallic ? ' metal' : ''}${x.blocked ? ' blocked' : ''}" role="radio" aria-checked="${x.selected}" aria-label="${esc(x.v.name)}" data-c="${esc(ch.id)}" data-v="${esc(x.id)}" data-name="${esc(x.v.name)}" ${x.blocked ? 'aria-disabled="true"' : ''} title="${esc(colourName(x.v))}"><i style="background:${sw.css}"></i></button>`; }).join('')}</div>
      <div class="sw-name"><b>${esc(sel ? colourName(sel.v) : '')}</b><span>${sel && ralCode(sel.v) ? 'RAL ' + ralCode(sel.v) : ''}</span></div>`;
  } else if (o.kind === 'toggle') {
    const on = o.list.find(x => !isOffValue(x.v)) || o.list[1], off = o.list.find(x => x !== on) || o.list[0], isOn = !!(on && on.selected);
    body = `<button class="toggle" role="switch" aria-checked="${isOn}" data-toggle="${esc(ch.id)}" data-on="${esc(on.id)}" data-off="${esc(off.id)}"><span><b>${esc(on.v.name)}</b><span>${esc(isOn ? 'Ihre Wahl' : (on.delta === null ? 'Preis auf Anfrage' : fmtDelta(on.delta)))}</span></span><span class="k"></span></button>`;
  } else {
    const view = photoViewFor(ch, s), cls = o.list.length >= 3 && o.list.length !== 4 ? 'cards c3' : 'cards';
    body = `<div class="${cls}" role="radiogroup" aria-label="${esc(ch.name)}">${o.list.map(x => {
      const v = x.selected ? S.values : S.P.ev({ ...S.values, [ch.id]: x.id }, [ch.id]).values;
      return `<button class="card${x.blocked ? ' blocked' : ''}${x.soft ? ' adjust' : ''}" role="radio" aria-checked="${x.selected}" data-c="${esc(ch.id)}" data-v="${esc(x.id)}" ${x.blocked ? 'aria-disabled="true"' : ''}>
        <span class="img"><img alt="" data-ph="${esc(JSON.stringify(v))}" data-view="${view}"><span class="ph"></span></span>
        <span class="meta"><span class="nm">${esc(x.v.name)}</span>${x.v.description ? `<span class="ds">${esc(x.v.description)}</span>` : ''}<span class="dl">${esc(dl(x))}</span></span>
        <span class="ck">${I.check}</span></button>`;
    }).join('')}</div>`;
  }
  return `<section class="sec" data-c="${esc(ch.id)}">${head}${body}</section>`;
}
function loadPhotos() {
  const imgs = $$('#body img[data-ph]');
  cam.cancelPending();
  for (const img of imgs) {
    const v = JSON.parse(img.dataset.ph), view = img.dataset.view || 'hero';
    photo(v, view, { w: 400, h: img.closest('.c3') ? 500 : 400 }).then(url => fillImage(img, url)).catch(() => {});
  }
}

/* ---------------------------------------------------------------
   7. Titel, Preis, Werkzeuge, Stimmungen
   --------------------------------------------------------------- */
function renderTitle() {
  const d = stage.dims || S.P.dims(S.values) || {};
  odo($('#tDims'), d.w ? `${fmtNum(d.w)} × ${fmtNum(d.h)} × ${fmtNum(d.d)}` : '–');
  odo($('#tNr'), S.P.numbers(S.values).endNumber || '–');
}
function renderPrice() {
  const t = S.P.totals(S.values, S.qty);
  odo($('#prV'), t.complete ? fmtEUR(t.netCents / 100) : 'auf Anfrage');
  $('#prK').firstChild.textContent = S.qty > 1 ? `Gesamt · ${fmtNum(S.qty)} Stück ` : 'Ihr Preis ';
  $('#prL').textContent = t.complete ? 'netto zzgl. MwSt.' : 'Preis teilweise auf Anfrage';
  if (S.P.def.pricing?.source) $('#prL').title = S.P.def.pricing.source;
}
function buildViewTools() {
  const items = [['hero', 'Gesamt', I.hero], ['front', 'Front', I.front], ['side', 'Seite', I.side], ...stage.views.map(v => [v.id, v.name, I.focus])];
  const box = $('#viewTools'), key = items.map(i => i[0]).join('|');
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.innerHTML = items.map(([id, name, ic]) => `<button class="tb icon" data-view="${esc(id)}" data-tip="${esc(name)}" aria-label="${esc(name)}">${ic}</button>`).join('');
}
const MOOD_SW = { studio: 'linear-gradient(135deg,#f6f5f2,#d9d7d2)', nacht: 'linear-gradient(135deg,#3a3c41,#0d0e10)', licht: 'linear-gradient(135deg,#ffffff,#e8e3d8)', umkleide: 'linear-gradient(135deg,#eef0ee,#6c7275)', werkhalle: 'linear-gradient(135deg,#e4e6e3,#8c8f8b)', personal: 'linear-gradient(135deg,#ebe8e1,#b49a74)' };
function renderMoodMenu() {
  const cur = stage.mood, row = k => `<button role="menuitemradio" aria-checked="${k === cur}" data-mood="${k}"><i style="background:${MOOD_SW[k]}"></i>${esc(MOODS[k].name)}</button>`;
  $('#moodMenu').innerHTML = `<div class="mm-k">Studio</div>${['studio', 'licht', 'nacht'].map(row).join('')}<div class="mm-k">Am Einsatzort</div>${['umkleide', 'werkhalle', 'personal'].map(row).join('')}`;
}
async function setMood(k) {
  await stage.setMood(k);
  document.body.classList.toggle('mood-dark', k === 'nacht');
  document.body.classList.toggle('mood-room', !!MOODS[k].room);
  $('#moodName').textContent = MOODS[k].name;
  $('meta[name="theme-color"]').content = k === 'nacht' ? '#1a1b1e' : '#efeeeb';
  LS.set('atelier:mood', k);
}
function updateInsets() {
  if (mobile()) { const sheet = $('#panel').getBoundingClientRect(); stage.setInsets({ top: 100, right: 0, bottom: window.innerHeight - sheet.top + 60, left: 0 }); }
  else { const p = $('#panel').getBoundingClientRect(); stage.setInsets({ top: 64, right: window.innerWidth - p.left + 8, bottom: 96, left: 0 }); }
}

/* ---------------------------------------------------------------
   8. Zusammenfassung / Datenblatt
   --------------------------------------------------------------- */
const SHOTS = [['hero', 'Gesamtansicht'], ['front', 'Front'], ['side', 'Seite'], ['detail', 'Verschluss'], ['innen', 'Innenansicht']];
function openSummary() {
  if (S.steps[S.step]) S.visited.add(S.steps[S.step].id);
  const P = S.P, def = P.def, t = P.totals(S.values, S.qty), n = P.numbers(S.values), d = stage.dims || P.dims(S.values) || {};
  const rows = P.summary(S.values), stepOf = cid => S.steps.findIndex(s => s.kind === 'group' && s.chars.some(c => c.id === cid));
  const date = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' });
  const views = SHOTS.filter(([id]) => id === 'hero' || id === 'front' || id === 'side' || stage.views.some(v => v.id === id));
  $('#sInner').innerHTML = `
    <div class="s-top"><a class="brand" href="#" data-act="closeSummary"><span class="brand-word">SCHÄFER</span><span class="brand-line"></span><span class="brand-sub">Konfigurator</span></a>
      <button class="btn-line no-print" data-act="closeSummary">${I.back}Weiter konfigurieren</button></div>
    <div class="s-grid">
      <div>
        <div class="s-hero"><img id="sHero" alt="${esc(def.name)} – Gesamtansicht"><span class="cap" id="sCap">Gesamtansicht</span></div>
        <div class="s-thumbs">${views.map(([id, name], i) => `<button data-shot="${id}" data-name="${esc(name)}" ${i === 0 ? 'aria-current="true"' : ''} aria-label="${esc(name)}"><img alt=""></button>`).join('')}</div>
      </div>
      <div class="s-side">
        <p class="eyebrow">${esc(def.category || 'Ihre Konfiguration')}</p>
        <h1>${esc(def.name)}</h1>
        <p class="s-lead">${esc(def.tagline || def.description || '')}</p>
        <div class="s-nr"><div><div class="k">Endproduktnummer</div><div class="v">${esc(n.endNumber || '–')}</div></div><button class="btn-round no-print" data-act="copyNr" aria-label="Nummer kopieren">${I.copy}</button></div>
        <section class="s-sec"><h2>Ausführung</h2><dl class="spec">
          ${d.w ? `<dt>Außenmaße B × H × T</dt><dd class="mono">${fmtNum(d.w)} × ${fmtNum(d.h)} × ${fmtNum(d.d)} mm</dd>` : ''}
          ${rows.map(r => { const i = stepOf(r.c); return `<dt>${esc(r.name)}</dt><dd>${i >= 0 ? `<button data-jump="${i}">${esc(r.valueName)}</button>` : esc(r.valueName)}</dd>`; }).join('')}
        </dl></section>
        <section class="s-sec"><h2>Positionen</h2><div class="lines">${(t.lines || []).map(l => `<div class="ln"><span>${esc(l.text || l.pos)}</span><span class="m">${fmtNum(l.qtyTotal)} × ${l.unitCents == null ? 'auf Anfrage' : fmtEUR(l.unitCents / 100, true)}${l.sap || l.shop ? ` · Art.-Nr. ${esc(l.sap || l.shop)}` : ''}</span><span class="p">${l.lineTotalCents == null ? '–' : fmtEUR(l.lineTotalCents / 100, true)}</span></div>`).join('')}</div></section>
        <div class="s-qty"><span class="eyebrow" style="margin:0">Stückzahl</span><div class="qty" data-qty="_menge"><button data-step-q="-1" aria-label="weniger">${I.minus}</button><input type="number" value="${S.qty}" min="1" max="9999" aria-label="Stückzahl"><button data-step-q="1" aria-label="mehr">${I.plus}</button></div></div>
        <div class="totals">${t.complete ? `<div><span>Netto</span><span class="mono">${fmtEUR(t.netCents / 100, true)}</span></div><div><span>MwSt. ${Math.round((t.vat || 0.19) * 100)} %</span><span class="mono">${fmtEUR(t.vatCents / 100, true)}</span></div><div class="big"><span>Gesamt brutto</span><span class="mono">${fmtEUR(t.grossCents / 100, true)}</span></div>` : '<div class="big"><span>Preis</span><span class="mono">auf Anfrage</span></div>'}</div>
        <div class="s-actions"><button class="btn-primary" data-act="request"><span>Unverbindlich anfragen</span>${I.arrow}</button>
          <div class="row"><button class="btn-line" data-act="print">${I.print}Datenblatt</button><button class="btn-line" data-act="share">${I.link}Link</button><button class="btn-line" data-act="savePhoto">${I.image}Foto</button></div></div>
        <p class="s-legal">${esc(def.pricing?.source || 'Preise netto zzgl. MwSt.')} · Stand ${date}</p>
        <div class="print-only print-foot"><span>SCHÄFER Betriebseinrichtungen · Konfiguration vom ${date}</span><span>${esc(location.origin)}</span></div>
      </div>
    </div>`;
  const sum = $('#summary'); sum.hidden = false; sum.classList.remove('out'); sum.scrollTop = 0;
  stage.setHotspotsHidden(true);
  // Fotoserie: Hauptbild groß, Miniaturen klein
  cam.cancelPending();
  photo(S.values, 'hero', { w: 1600, h: 1200, tag: 'sum' }).then(u => fillImage($('#sHero'), u)).catch(() => {});
  for (const b of $$('.s-thumbs button')) photo(S.values, viewForShot(b.dataset.shot), { w: 480, h: 480, tag: 'sum' }).then(u => fillImage(b.querySelector('img'), u)).catch(() => {});
}
const viewForShot = id => id === 'innen' ? { ...(stage.views.find(v => v.id === 'innen') || PHOTO_VIEWS.open), open: true, openAll: false } : id;
function closeSummary() { const s = $('#summary'); s.classList.add('out'); setTimeout(() => { s.hidden = true; s.classList.remove('out'); }, 340); stage.setHotspotsHidden(false); }
async function showShot(id, name) {
  $$('.s-thumbs button').forEach(b => b.setAttribute('aria-current', String(b.dataset.shot === id)));
  $('#sCap').textContent = name; const img = $('#sHero'); img.classList.remove('in');
  const u = await photo(S.values, viewForShot(id), { w: 1600, h: 1200, tag: 'sum' }); fillImage(img, u); img.dataset.src = ''; img.src = u; requestAnimationFrame(() => img.classList.add('in'));
}
async function savePhoto() {
  try {
    toast('Foto wird entwickelt …', { ms: 1600 });
    const u = await photo(S.values, 'hero', { w: 2400, h: 1800, tag: 'png' });
    const a = document.createElement('a'); a.href = u; a.download = `SCHAEFER-${S.P.def.name.replace(/[^\wäöüÄÖÜß-]+/g, '-')}-${S.P.numbers(S.values).endNumber || 'Konfiguration'}.webp`;
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) { toast('Das Foto konnte nicht erstellt werden.', { kind: 'err' }); }
}

/* ---------------------------------------------------------------
   9. Sortiment, Anfrage, Teilen
   --------------------------------------------------------------- */
let layer = null, lastFocus = null;
function openLayer(id) { if (layer) closeLayer(); const el = $('#' + id); lastFocus = document.activeElement; el.hidden = false; el.classList.remove('out'); layer = el; requestAnimationFrame(() => (el.querySelector('input:not([tabindex="-1"]), button') || el).focus()); }
function closeLayer() { const el = layer; if (!el) return; layer = null; el.classList.add('out'); setTimeout(() => { if (layer !== el) el.hidden = true; }, 220); lastFocus?.focus?.(); }
$$('.layer').forEach(l => l.addEventListener('click', e => { if (e.target === l) closeLayer(); }));
function openProducts() {
  $('#pgrid').innerHTML = S.catalog.map(c => `<button class="pc${c.id === S.pid ? ' cur' : ''}" data-product="${esc(c.id)}"><span class="pi" style="background-image:url('${esc(c.image || '')}')"></span><span class="pm"><span class="pk">${esc(c.category || '')}</span><span class="pn">${esc(c.name)}</span>${c.priceFrom ? `<span class="pf">ab ${fmtEUR(c.priceFrom)} netto</span>` : ''}</span></button>`).join('');
  openLayer('products');
}
async function switchProduct(id) {
  closeLayer(); if (id === S.pid) return;
  try { await loadProduct(id); renderSteps(); renderBody(); renderPrice(); await show(S.values, 'sweep'); enterView(true); }
  catch (e) { toast(errText(e) || 'Produkt konnte nicht geladen werden.', { kind: 'err', ms: 6000 }); }
}
async function openRequest() {
  const P = S.P, n = P.numbers(S.values), t = P.totals(S.values, S.qty);
  let thumb = '';
  try { const url = await photo(S.values, 'hero', { w: 360, h: 360, tag: 'jpg' }); thumb = await toDataURL(url); } catch { thumb = ''; }
  $('#rForm').dataset.thumb = thumb;
  $('#rSum').innerHTML = `${thumb ? `<img src="${thumb}" alt="">` : ''}<div><b>${esc(P.def.name)}${S.qty > 1 ? ` · ${fmtNum(S.qty)} Stück` : ''}</b><span>${esc(n.endNumber || '')}</span><span>${t.complete ? fmtEUR(t.netCents / 100, true) + ' netto' : 'Preis auf Anfrage'}</span></div>`;
  $('#rErr').hidden = true;
  const f = $('#rForm'); f.querySelectorAll('.r-done').forEach(x => x.remove()); [...f.children].forEach(x => { if (!x.classList.contains('sh-head')) x.hidden = false; });
  openLayer('request');
}
async function toDataURL(url) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
  g.fillStyle = '#f4f3f0'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
  return c.toDataURL('image/jpeg', 0.84);
}
$('#rForm').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, fd = new FormData(f), err = $('#rErr');
  const kontakt = Object.fromEntries(['name', 'unternehmen', 'email', 'telefon', 'plz', 'ort'].map(k => [k, String(fd.get(k) || '').trim()]));
  if (!kontakt.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(kontakt.email)) { err.textContent = 'Bitte Name und eine gültige E-Mail-Adresse angeben – beides brauchen wir für die Antwort.'; err.hidden = false; return; }
  if (!fd.get('einwilligung')) { err.textContent = 'Bitte der Verarbeitung Ihrer Angaben zustimmen.'; err.hidden = false; return; }
  const btn = $('#rSend'); btn.disabled = true; btn.querySelector('span').textContent = 'Wird gesendet …';
  try {
    const r = await requestJson('/api/anfrage', { method: 'POST', body: { productId: S.pid, values: S.values, title: S.P.def.name, quantity: S.qty, kommentar: String(fd.get('kommentar') || '').trim(), thumb: f.dataset.thumb || null, kontakt, einwilligung: true, website: String(fd.get('website') || '') } });
    [...f.children].forEach(x => { if (!x.classList.contains('sh-head')) x.hidden = true; });
    const done = document.createElement('div'); done.className = 'r-done';
    done.innerHTML = `<span class="ok">${I.check}</span><h2>Danke – Ihre Anfrage ist eingegangen.</h2><p>Vorgang <b class="mono">${esc(r.vorgang || '')}</b> · Endproduktnummer <b class="mono">${esc(r.nummer || '')}</b>. Der SCHÄFER Vertrieb meldet sich mit Ihrem Angebot.</p><button type="button" class="btn-line" data-act="close">Schließen</button>`;
    f.appendChild(done); f.reset();
  } catch (ex) { err.textContent = errText(ex) || 'Die Anfrage konnte nicht gesendet werden. Bitte erneut versuchen.'; err.hidden = false; }
  finally { btn.disabled = false; btn.querySelector('span').textContent = 'Anfrage senden'; }
});
async function share() {
  try {
    const url = `${location.origin}/?p=${encodeURIComponent(S.pid)}#cfg=${await packSelection(S.values, S.pid)}`;
    try { await navigator.clipboard.writeText(url); toast('Link kopiert – er öffnet genau diese Konfiguration.'); } catch { window.prompt('Link zum Kopieren:', url); }
  } catch (e) { toast(errText(e), { kind: 'err' }); }
}
function applyPreset(id) { const pr = (S.P.def.presets || []).find(x => x.id === id); if (pr && setValues(S.P.normalize(pr.values || {}), { note: false })) toast(`„${pr.name}“ übernommen`); }

/* ---------------------------------------------------------------
   10. Ereignisse, Tastatur, Start
   --------------------------------------------------------------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button, a[data-act]'); if (!t) { if (!e.target.closest('#moodMenu')) $('#moodMenu').hidden = true; return; }
  if (!t.closest('.moodwrap')) { $('#moodMenu').hidden = true; $('#moodBtn').setAttribute('aria-expanded', 'false'); }
  if (t.dataset.step !== undefined) return goStep(+t.dataset.step);
  if (t.dataset.preset) return applyPreset(t.dataset.preset);
  if (t.dataset.product) return switchProduct(t.dataset.product);
  if (t.dataset.mood) { $('#moodMenu').hidden = true; return setMood(t.dataset.mood); }
  if (t.dataset.view) { const v = stage.views.find(x => x.id === t.dataset.view) || t.dataset.view; return stage.frame(v, { dur: 1200, keepDoors: typeof v === 'string' }); }
  if (t.dataset.toggle) return choose(t.dataset.toggle, t.getAttribute('aria-checked') === 'true' ? t.dataset.off : t.dataset.on);
  if (t.dataset.stepQ) { const box = t.closest('[data-qty]'), inp = box.querySelector('input'); inp.value = String(Math.max(+inp.min || 0, Math.min(+inp.max || 9999, (+inp.value || 0) + +t.dataset.stepQ))); inp.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (t.dataset.c && t.dataset.v !== undefined) {
    if (t.getAttribute('aria-disabled') === 'true') return toast(t.title ? `Nicht möglich: ${t.title}` : 'Diese Option passt nicht zur aktuellen Auswahl.', { kind: 'warn' });
    if (t.getAttribute('aria-checked') === 'true' && !S.previewing) return;
    return choose(t.dataset.c, t.dataset.v);
  }
  if (t.dataset.shot) return showShot(t.dataset.shot, t.dataset.name);
  if (t.dataset.jump !== undefined) { closeSummary(); return goStep(+t.dataset.jump); }
  const act = t.dataset.act; if (!act) return;
  e.preventDefault();
  switch (act) {
    case 'next': if (S.step < S.steps.length - 1) goStep(S.step + 1); else openSummary(); break;
    case 'prev': goStep(S.step - 1); break;
    case 'doors': stage.toggleDoors(); break;
    case 'measure': S.measure = !S.measure; stage.setMeasure(S.measure); t.setAttribute('aria-pressed', String(S.measure)); break;
    case 'moodMenu': { const m = $('#moodMenu'); renderMoodMenu(); m.hidden = !m.hidden; t.setAttribute('aria-expanded', String(!m.hidden)); break; }
    case 'products': openProducts(); break;
    case 'close': closeLayer(); break;
    case 'closeSummary': closeSummary(); break;
    case 'request': openRequest(); break;
    case 'share': share(); break;
    case 'print': window.print(); break;
    case 'savePhoto': savePhoto(); break;
    case 'copyNr': navigator.clipboard?.writeText(S.P.numbers(S.values).endNumber || '').then(() => toast('Nummer kopiert'), () => {}); break;
  }
});
document.addEventListener('change', e => {
  const box = e.target.closest('[data-qty]'); if (!box) return;
  const v = Math.round(Number(e.target.value) || 0);
  if (box.dataset.qty === '_menge') { S.qty = Math.max(1, Math.min(9999, v || 1)); renderPrice(); persist(); openSummary(); return; }
  choose(box.dataset.qty, v);
});
$('#body').addEventListener('pointerover', e => { const b = e.target.closest('.sw'); if (b && b.getAttribute('aria-checked') !== 'true' && b.getAttribute('aria-disabled') !== 'true' && matchMedia('(hover: hover)').matches) previewColour(b.dataset.c, b.dataset.v, b.dataset.name); });
$('#body').addEventListener('pointerout', e => { const b = e.target.closest('.sw'); if (b && !(e.relatedTarget && e.relatedTarget.closest?.('.sw'))) endPreview(); });
document.addEventListener('keydown', e => {
  if (e.target.closest('input, textarea')) return;
  const mod = e.metaKey || e.ctrlKey;
  if (e.key === 'Escape') { if (layer) return closeLayer(); if (!$('#summary').hidden) return closeSummary(); $('#moodMenu').hidden = true; return; }
  if (layer || !$('#summary').hidden) return;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if (mod) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); $('#nextBtn').click(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); goStep(S.step - 1); }
  else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); stage.toggleDoors(); }
  else if (e.key.toLowerCase() === 'm') $('[data-act="measure"]').click();
});
window.addEventListener('hashchange', async () => {
  const m = location.hash.match(/#cfg=([\w-]+)/); if (!m || !S.P) return;
  history.replaceState(null, '', location.pathname + location.search);
  try { const o = await unpackSelection(m[1]); if (o.p !== S.pid) { await loadProduct(o.p, { start: o.v }); renderSteps(); renderBody(); renderPrice(); show(S.values); } else setValues(S.P.normalize(o.v), { note: false }); toast('Geteilte Konfiguration geöffnet'); }
  catch (e) { toast(errText(e), { kind: 'err' }); }
});
let rz = 0;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { updateInsets(); stage.frame(chapterView(S.steps[S.step]), { dur: 500, keepDoors: true }); }, 160); });

async function boot() {
  if (!window.__gl2) return;
  progress(0.1, 'Studio wird eingeleuchtet');
  const mood = MOODS[LS.get('atelier:mood')] ? LS.get('atelier:mood') : 'studio';
  await Promise.all([stage.init(mood), loadCatalog()]);
  document.body.classList.toggle('mood-dark', mood === 'nacht'); $('#moodName').textContent = MOODS[mood].name;
  progress(0.35, 'Sortiment geladen');
  const qs = new URLSearchParams(location.search);
  let start = null, pid = qs.get('p'), fromLink = false;
  if (/#cfg=/.test(location.hash)) {
    try { const o = await unpackSelection(location.hash.match(/#cfg=([\w-]+)/)[1]); pid = o.p; start = o.v; fromLink = true; } catch (e) { toast(errText(e), { kind: 'err' }); }
    history.replaceState(null, '', location.pathname + location.search);
  }
  if (!pid || !S.catalog.some(c => c.id === pid)) pid = (S.catalog.find(c => c.id === 'spind') || S.catalog.find(c => c.modelType !== 'none') || S.catalog[0] || {}).id;
  if (!pid) throw Object.assign(new Error('Im Sortiment ist derzeit kein Produkt veröffentlicht.'), { hint: 'Bitte später erneut versuchen.' });
  const { restored } = await loadProduct(pid, { start });
  progress(0.6, 'Modell wird gefertigt');
  const g = await getModel(S.values);
  renderSteps(); renderBody(); renderPrice();
  progress(1, 'Bereit');
  updateInsets(); stage.setInsets({}, { instant: true });
  await sleep(reduced() ? 0 : 300);
  current = g; stage.setModel(g, { mode: 'sweep', dispose: false });
  buildViewTools(); renderTitle();
  stage.playIntro();
  $('#loader').classList.add('done'); document.body.classList.add('ready');
  setTimeout(updateInsets, 1200);
  if (fromLink) toast('Geteilte Konfiguration geöffnet');
  else if (restored) toast('Ihre letzte Konfiguration ist wieder da', { ms: 5200, action: { label: 'Neu beginnen', run: () => setValues(S.P.defaults(), { note: false }) } });
}
boot().catch(e => { console.error(e); window.__fail('Die Produktdaten konnten nicht geladen werden.', errText(e) || 'Bitte die Seite neu laden.'); });
