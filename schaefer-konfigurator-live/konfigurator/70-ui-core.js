/* =====================================================================
   UI – Kern: Zustand, Verlauf, 3D-Abgleich, Panel (übernommen aus dem
   Rack-Konfigurator; Inhalte kommen aus der Produktdefinition)
   ---------------------------------------------------------------------
   Inhalt
     1. Symbole, Markup flackerfrei anpassen (patchHTML)
     2. Zustandsänderung mit Verlauf, 3D-Abgleich
     3. Konfigurationsspalte: Kopf, Abschnitte (renderAcc – mit Anordnung des Produkts und Bearbeiten-Modus), Preis
     4. Zusammenfassung in der Spalte, kleine Bausteine (seg, stepper, meter, callout)
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Symbole (24er Raster, Linienstärke 1,6) ---------- */
const ICONS = {
  user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c1.4-3.6 4.2-5.2 7.5-5.2s6.1 1.6 7.5 5.2"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  send: '<path d="M4 12l16-8-6 16-3-7z"/><path d="M11 13l9-9"/>',
  table: '<path d="M3.5 9h17M5 9v10M19 9v10M3.5 9l2-3.5h13l2 3.5"/>',
  cabinet: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M12 3v18M10.2 11.5v1.5M13.8 11.5v1.5"/>',
  drawer: '<rect x="4.5" y="3.5" width="15" height="17" rx="1"/><path d="M4.5 9h15M4.5 14.5h15M10.5 6.2h3M10.5 11.7h3M10.5 17.2h3"/>',
  locker: '<rect x="4" y="3" width="16" height="17" rx="1"/><path d="M9.3 3v17M14.7 3v17M6 6h1.5M11.3 6h1.5M16.6 6h1.5"/><path d="M5 20v1.5M19 20v1.5"/>',
  cube: '<path d="M12 2.8 20.5 7.4v9.2L12 21.2l-8.5-4.6V7.4z"/><path d="M3.5 7.4 12 12l8.5-4.6M12 12v9.2"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>',
  folder: '<path d="M3.5 6.5a1.5 1.5 0 0 1 1.5-1.5h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.3a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  download: '<path d="M12 3.5v11.5M7 10.5l5 5 5-5M4.5 20h15"/>',
  upload: '<path d="M12 15.5V4M7 8.5l5-5 5 5M4.5 20h15"/>',
  door: '<path d="M5 20.5V4.5a1 1 0 0 1 1-1h8v17"/><path d="M14 3.5 19 5.5v15l-5-1.5"/><path d="M16.2 12.5v1"/><path d="M3 20.5h18"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  ruler: '<path d="M3.5 16.5 16.5 3.5l4 4-13 13z"/><path d="m7 13 1.8 1.8M10 10l1.8 1.8M13 7l1.8 1.8"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  left: '<path d="m14.5 5-7 7 7 7"/>', right: '<path d="m9.5 5 7 7-7 7"/>',
  up: '<path d="m5 14.5 7-7 7 7"/>', down: '<path d="m5 9.5 7 7 7-7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.4"/>',
  warn: '<path d="M12 4 21 19.5H3z"/><path d="M12 10v4.5M12 17v.3"/>',
  alert: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16v.4"/>',
  bolt: '<path d="M13.5 3 5.5 13.5H12L10.5 21l8-10.5H12z"/>',
  wind: '<path d="M3 9h11.5a2.5 2.5 0 1 0-2.5-2.5M3 13h15.5a2.5 2.5 0 1 1-2.5 2.5M3 17h7"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="1.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5"/>',
  pulse: '<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>',
  weight: '<path d="M6.5 8.5h11l2 11.5h-15z"/><circle cx="12" cy="5.5" r="2.2"/>',
  trash: '<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l1 13.5h9l1-13.5M10.5 10.5v6M13.5 10.5v6"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5v-3a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>',
  file: '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7.3l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2"/><path d="M14 10a4 4 0 0 0-5.7-.3l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  rack: '<rect x="6" y="2.5" width="12" height="19" rx="1"/><path d="M8.5 6h7M8.5 9h7M8.5 12h7M8.5 15h7"/><path d="M7 21.5v1M17 21.5v1"/>',
  net: '<rect x="3" y="8" width="18" height="8" rx="1"/><path d="M6.5 12h.01M9.5 12h.01M12.5 12h.01M15.5 12h.01"/><path d="M8 8V5.5M16 8V5.5M8 16v2.5M16 16v2.5"/>',
  tools: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3z"/><path d="m4 4 5 5M4 8V4h4"/>',
  cable: '<path d="M6 3.5v5a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v6"/><rect x="4" y="2" width="4" height="3" rx=".5"/><rect x="16" y="19" width="4" height="3" rx=".5"/>',
  aisle: '<path d="M3 20V6h6v14M15 20V6h6v14"/><path d="M3 6l6-2.5h6L21 6"/><path d="M11 20v-5M13 20v-5"/>',
  edge: '<rect x="5" y="4" width="14" height="16" rx="1.5"/><path d="M8 8h8M8 11.5h8"/><circle cx="12" cy="16" r="1.5"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="1.5"/><path d="m4 6.5 8 6.5 8-6.5"/>',
  phone: '<path d="M6.5 3.5h3l1.5 4-2 1.5a10 10 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/>',
  print: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="1.5"/><path d="M7 14h10v6.5H7z"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5.5-5 4 3.5 2.5-2 4 3.5"/>',
  wand: '<path d="M4 20 15 9"/><path d="m15 9 2-2 2 2-2 2zM18 3v2M21 6h-2M20 11v.01M10 4v.01"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.8l-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  dots: '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  back: '<path d="M19.5 12h-15M10.5 6l-6 6 6 6"/>',
  bookmark: '<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/>',
  share: '<path d="M12 15V3.8M7.5 8 12 3.5 16.5 8"/><path d="M8 11.5H5.5v9h13v-9H16"/>',
  hand: '<path d="M8.5 11.5V5a1.5 1.5 0 0 1 3 0v6"/><path d="M11.5 10V3.5a1.5 1.5 0 0 1 3 0V10"/><path d="M14.5 10V5a1.5 1.5 0 0 1 3 0v8.5a7 7 0 0 1-7 7h-.5a6.5 6.5 0 0 1-5.4-2.9L2.8 14a1.5 1.5 0 0 1 2.4-1.8l3.3 3.3"/>',
  compare: '<path d="M4 8h13M13.5 4.5 17 8l-3.5 3.5"/><path d="M20 16H7M10.5 12.5 7 16l3.5 3.5"/>',
  orbit: '<circle cx="12" cy="12" r="3"/><path d="M3.5 12c0-2.8 3.8-5 8.5-5s8.5 2.2 8.5 5-3.8 5-8.5 5c-1.3 0-2.6-.2-3.7-.5"/><path d="m9.5 14.7-1.7 1.8 2.2 1.1"/>',
  drag: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
/* Flackerfreies Aktualisieren: statt innerHTML komplett zu ersetzen, nur geänderte Knoten und Attribute anpassen.
   Unveränderte Bilder bleiben stehen (kein Neuladen, kein Aufblitzen); geänderte Bilder werden erst getauscht,
   wenn das neue dekodiert ist. Nachgeladene Produktbilder ([data-pv]) und Symbole bleiben erhalten. */
function patchHTML(el, html) {
  const tpl = document.createElement('template'); tpl.innerHTML = html;
  hydrateIcons(tpl.content); patchKids(el, tpl.content);
}
function patchKids(a, b) {
  const an = [...a.childNodes], bn = [...b.childNodes];
  bn.forEach((y, i) => { const x = an[i]; if (!x) a.appendChild(y); else patchNode(x, y); });
  for (let i = bn.length; i < an.length; i++) an[i].remove();
}
function patchNode(x, y) {
  if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { x.replaceWith(y); return; }
  if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
  if (x.tagName === 'IMG' && x.getAttribute('src') !== y.getAttribute('src')) {
    const src = y.getAttribute('src'), im = new Image(); x.dataset.nextSrc = src; im.src = src;
    const apply = () => { if (x.isConnected && x.dataset.nextSrc === src) { x.setAttribute('src', src); delete x.dataset.nextSrc; } };
    im.decode().then(apply, apply);
    for (const at of [...y.attributes]) if (at.name !== 'src' && x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
    return;
  }
  const keepPv = x.hasAttribute('data-pv') && x.getAttribute('data-pv') === y.getAttribute('data-pv');
  for (const at of [...x.attributes]) if (!y.hasAttribute(at.name) && !(keepPv && at.name === 'class')) x.removeAttribute(at.name);
  for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value && !(keepPv && at.name === 'class')) x.setAttribute(at.name, at.value);
  if (x.tagName === 'DETAILS') x.open = y.hasAttribute('open');
  if (x.tagName === 'INPUT' && x !== document.activeElement) x.value = y.value;
  if (keepPv || (x.tagName === 'svg' && x.innerHTML === y.innerHTML)) return;
  patchKids(x, y);
}
function hydrateIcons(root = document) { root.querySelectorAll('svg[data-ic]').forEach(el => { el.setAttribute('viewBox', '0 0 24 24'); el.setAttribute('aria-hidden', 'true'); el.innerHTML = ICONS[el.dataset.ic] || ''; el.removeAttribute('data-ic'); }); }
const CAT_ICON = {};
const CHECK_ICON = { artikel: 'cube', preis: 'bolt', regeln: 'info', info: 'info' };
const LV_ICON = { ok: 'check', info: 'info', warn: 'warn', err: 'alert' };
const plural = (n, a, b) => `${fmtNum(n)} ${n === 1 ? a : b}`;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------- Anwendungszustand ---------- */
const App = {
  state: null, ev: null, project: null, step: 0, hist: [], fut: [], report: null, bom: null, view: 'config', camView: 'iso',
  ui: { doors: false, sides: false, dims: false, env: 'studio', hotspots: false, example: true, sel: null, gross: false, qty: 1 },
  saved: null,      // gespeicherte Konfiguration (Kundenkonto) bzw. Vorgang (Mitarbeiter)
  heroCache: new Map(), lastThumb: 0,
};
const curStep = () => (ACC[App.step] ? ACC[App.step].id : null);

/* ---------- Zustandsänderung mit Verlauf ----------
   Jede Änderung läuft durch die Regel-Engine: Regeln, Sichtbarkeit und Artikeltabelle werden durchgesetzt,
   die gerade gewählten Merkmale bleiben fest („Porsche-Prinzip“), Anpassungen werden mit Begründung gemeldet. */
function set(patch, opts = {}) {
  const prev = App.state;
  const raw = typeof patch === 'function' ? patch(clone(prev)) : Object.assign(clone(prev), patch);
  const pinned = opts.pinned || (typeof patch === 'object' && patch ? Object.keys(patch) : []);
  const ev = evalState(raw, pinned), next = ev.values;
  if (eq(next, prev)) { if (opts.always) renderAll(); return false; }
  App.hist.push(prev); if (App.hist.length > 100) App.hist.shift(); App.fut = [];
  const live = liveAnimOnly(prev, next);
  App.focusView = opts.focusView || null;
  App.focusFeature = App.focusView ? null : pinned.find(k => charById(k)) || null;
  applyState(next, { fit: true, rebuild: !live });
  if (live) syncLiveAnims(true);
  const adj = (ev.adjustments || []).filter(a => !a.hidden && !pinned.includes(a.c));
  if (adj.length && !opts.quiet) toast(adj.map(a => { const ch = charById(a.c); return `${ch ? ch.name : a.c}: ${nameOfV(ch, a.to)}${a.reason ? ` – ${a.reason}` : ''}`; }).join(' · '), { undo: true, ms: 7000 });
  return true;
}
// Nur eine Live-Bewegung geändert (z. B. Arbeitshöhe am elektrischen Tisch) → kein Neuaufbau, die Bewegung fährt
function liveAnimOnly(a, b) {
  if (!a || !b) return false;
  const diff = Object.keys(b).filter(k => !eq(a[k], b[k]));
  return diff.length > 0 && diff.every(k => { const ch = charById(k); return ch && ch.liveAnim; });
}
function syncLiveAnims(animate) {
  for (const ch of (DEF.characteristics || []).filter(c => c.liveAnim)) {
    const d = Stage.Doors.list.find(x => x.id === ch.liveAnim); if (!d || !d.range) continue;
    const v = Number(App.state[ch.id]); const k = Math.max(0, Math.min(1, (v - d.range[0]) / (d.range[1] - d.range[0])));
    Stage.setAnim(ch.liveAnim, k); if (!animate) { d.ang = k; d.vel = 0; d.anim.value = k; try { d.set(k); } catch (e) {} }
  }
}
function applyState(next, { fit = false, rebuild = true } = {}) {
  App.state = next;
  App.ev = evalState(next);
  App.report = checkReport(next);
  App.bom = bom(next);
  if (rebuild) scheduleBuild(fit);
  renderAll();
  if (typeof Shell !== 'undefined') Shell.views.refreshKey();
  saveSoon();
}
function undo() { if (!App.hist.length) return; App.fut.push(App.state); const p = App.hist.pop(); applyState(p, { fit: true }); toast('Rückgängig gemacht'); }
function redo() { if (!App.fut.length) return; App.hist.push(App.state); const n = App.fut.pop(); applyState(n, { fit: true }); }

/* ---------- 3D-Abgleich ---------- */
let buildTimer = null, buildToken = 0;
function scheduleBuild(fit) { App.building = true; const token = ++buildToken; clearTimeout(buildTimer); buildTimer = setTimeout(() => build3D(fit, token), 16); }
// Neues Modell aufbauen, Shader im Hintergrund kompilieren – erst dann tauschen
async function build3D(fit, token = ++buildToken) {
  const stateKey = JSON.stringify(App.state);
  const t0 = performance.now();
  let root = null;
  const doorsBefore = Stage.Doors.snapshot();
  try {
    root = await buildModel(DEF, App.state, { example: App.ui.example !== false });
    if (token !== buildToken) return;
    if (!root) { $('#modelError').hidden = true; App.building = false; Stage.ready(); Shell.views.noModel(); return; }
    await Stage.prepare(root);
    while (Stage.exporting && token === buildToken) await new Promise(r => setTimeout(r, 150));
    if (token !== buildToken) return;
    App.perf = { build: Math.round(performance.now() - t0) };
    Stage.setContent(root);
    // Maße des gebauten Modells für genau diese Auswahl merken → Kopfzeile, Kennwerte, Unterlage zeigen dieselben Maße wie die Zeichnung
    const md = root.userData && root.userData.dims, prevDims = App.modelDims && JSON.stringify(App.modelDims.dims);
    App.modelDims = { key: stateKey, dims: md || null }; root = null;
    if (md && JSON.stringify(md) !== prevDims) { try { renderHead(); renderAcc(); Shell.summary.refresh(); } catch (e) { console.error(e); } }
  } catch (e) {
    if (token !== buildToken) return;
    Stage.Doors.restore(doorsBefore);
    console.error('3D-Modell konnte nicht aufgebaut werden', e);
    App.building = false; Stage.ready();
    const notice = $('#modelError'); notice.hidden = false; notice.innerHTML = `${icon('warn', 's')} Die 3D-Ansicht zeigt noch den vorherigen Stand. Ihre neue Auswahl konnte nicht dargestellt werden. Bitte die Verbindung prüfen und erneut versuchen. <small>Fehlercode: modell_aufbau</small><br><button class="btn ghost" data-act="retryModel">3D-Ansicht erneut laden</button>`;
    return;
  } finally {
    if (root) Stage.disposeGroup(root);
  }
  App.building = false; $('#modelError').hidden = true;
  for (const f of [() => syncLiveAnims(false), () => applyToggles(true), () => Shell.onBuild(fit)]) { try { f(); } catch (e) { console.error('Nach dem Aufbau', e); } }
  Stage.ready();
}
function applyToggles(fresh = false) {
  const u = App.ui;
  if (typeof Shell !== 'undefined' && Shell.scenePanel) Shell.scenePanel.refresh();
  Stage.root.traverse(o => { if (o.userData && o.userData.isSides) o.visible = !u.sides; });
  Stage.invalidate(true);
  if (fresh && u.doors) Stage.Doors.setAll('all', true);
  drawDims(fresh);
  // Tür-Knopf auch für Produkte, deren Bewegungen nur als eigene GLB-Animation angelegt sind (opens)
  const td = $('#tDoors'); td.hidden = !Stage.Doors.list.some(d => d.door || d.opens); td.setAttribute('aria-pressed', u.doors);
  // mehrere einzeln klickbare Türen (Gruppe) → „Türen“ öffnet alle; sonst Bezeichnung der einen Bewegung
  const tl = td.querySelector('.lbl'); if (tl) { const dd = Stage.Doors.list.filter(d => d.door), ds = dd.length ? dd : Stage.Doors.list.filter(d => d.opens && d.anim && d.anim.menu !== false), f = ds.find(d => d.openWithView) || ds[0]; const gl = [...new Set(ds.filter(d => d.anim.group).map(d => d.anim.groupLabel || 'Türen'))]; tl.textContent = ds.length > 1 && gl.length ? (gl.length === 1 ? gl[0] : 'Türen') : f ? String(f.label).replace(/\s+(öffnen|schließen|auf|zu)$/i, '') || 'Türen' : 'Türen'; td.title = `${tl.textContent} öffnen/schließen (T)`; }
}
// Technische Bemaßung: Außenmaße aus dem Modell (Breite, Höhe, Tiefe)
function drawDims(fresh = false) {
  if (!App.ui.dims) { Stage.Dims.show(false, fresh); if (fresh) { Stage.Dims.clear(); drawDims.key = null; } return; }
  const modelKey = Stage.root.children[0]?.uuid;
  if (drawDims.key === modelKey && Stage.dimGroup.children.length) { Stage.Dims.show(true, fresh); return; }
  Stage.Dims.clear(); drawDims.key = modelKey;
  const b = Stage.contentBox; if (!b || b.isEmpty()) return;
  const g = Stage.root.children[0], ud = (g && g.userData.dims) || {};
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const W = Math.round((b.max.x - b.min.x) * 1000), H = Math.round(b.max.y * 1000), D = Math.round((b.max.z - b.min.z) * 1000);
  const x0 = b.min.x, x1 = b.max.x, zf = b.max.z, zb = b.min.z, y0 = 0;
  Stage.Dims.dim(V(x0, y0 + 0.002, zf), V(x1, y0 + 0.002, zf), V(0, 0, 0.2), `${fmtNum(ud.w || W)} mm`);
  Stage.Dims.dim(V(x0, y0, zf), V(x0, b.max.y, zf), V(-0.2, 0, 0), `${fmtNum(ud.h || H)} mm`);
  Stage.Dims.dim(V(x1, y0 + 0.002, zf), V(x1, y0 + 0.002, zb), V(0.2, 0, 0), `${fmtNum(ud.d || D)} mm`);
  for (const e of ud.extra || []) if (e.a && e.b) Stage.Dims.dim(V(...e.a), V(...e.b), V(0, 0.12, 0), e.text, 'soft');
  Stage.Dims.show(true, fresh); Stage.invalidate();
}

/* ---------- Zustandsschlüssel (Standbilder) ---------- */
function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
function canonicalState(s) { return { p: P.id, v: s, d: P.preview ? 1 : 0 }; }

/* ---------- Konfigurationsspalte: Kopf, Kategorien, Preis ---------- */
function renderAll() { if (!App.state) return; renderHead(); renderAcc(); renderFoot(); Shell.search.refresh(); Shell.refreshRecoSelection(); }
function renderHead() {
  const s = App.state, st = articleStatus(s), dl = delivery(s), dims = nominalDims(s);
  $('#cfgSeries').textContent = [FAMILIES[DEF.family] || 'SCHÄFER', DEF.category].filter(Boolean).join(' · ');
  $('#cfgTitle').innerHTML = `<span>${esc(DEF.name)}</span>${P.preview ? '<span class="p-tag">Entwurf</span>' : ''}`;
  $('#cfgCrumb').textContent = DEF.name;
  // Kennwerte unter dem Titel (wie Rack: Maße · HE · Farbe): ausdrücklich markierte Merkmale, sonst die sichtbaren Farben
  const vis = visibleChars(s), marked = vis.filter(c => c.headline);
  const key = (marked.length ? marked : vis.filter(c => c.display === 'swatches').slice(0, 2)).map(c => nameOfV(c, s[c.id]));
  $('#cfgSub').innerHTML = `${dims ? `<span><b class="num">${esc(fmtDims(dims))}</b></span>` : ''}${key.map(k => `<span>${esc(k)}</span>`).join('')}<span class="num">${esc(st.art)}</span>`;
  $('#cfgTag').innerHTML = `<span class="dotc"></span>${esc(dl.label)} · ${esc(dl.days)}`;
  const raum = $('#raumLink'); if (raum) raum.hidden = false;
}
function stepFlags() { return {}; }
// Kurzfassung der Auswahl je Kategorie (unter der Überschrift)
function secSummary(id) {
  const s = App.state, st = evalState(s).state;
  return charsOfSec(id).filter(c => !(st[c.id] && st[c.id].hidden) && !c.internal && c.type !== 'text').slice(0, 4).map(c => nameOfV(c, s[c.id])).join(' · ');
}
function secCount(id) { return 0; }
/* Kategorien wie bei Porsche: jede Kategorie eine Karte, alle geöffnet, einzeln einklappbar.
   Inhalte werden nur neu geschrieben, wenn sich ihr Markup tatsächlich ändert (Scrollposition bleibt ruhig). */
let catHtml = {};
// Nebensächliches (Zubehör, Extras, Beispielinhalte) startet eingeklappt; eigene Wahl des Nutzers hat Vorrang
const secTitleOf = id => String(SEC_TITLE[id] || '');
const catDefaultClosed = id => ACC.length > 2 && /zubehör|extras|beispiel|weitere|sonstig/i.test(secTitleOf(id));
function catClosed(id) { return App.ui.catClosed && id in App.ui.catClosed ? !!App.ui.catClosed[id] : catDefaultClosed(id); }
function renderAcc(only = null) {
  if (Bearbeiten.zieht) return;   // während des Verschiebens im Bearbeiten-Modus bleibt das Markup stehen
  const box = $('#pbody');
  syncSections();   // Reihenfolge, Titel und Ausblenden aus der Anordnung des Produkts
  const ids = ACC.map(st => st.id), key = P.id + ':' + ids.join('|');
  if (!box.children.length || box.dataset.sections !== key) {
    const da = new Map([...box.children].map(el => [el.dataset.sec, el]));
    // Nur die Reihenfolge ist anders: Karten umhängen statt neu aufbauen (Bilder und Aufklappzustand bleiben)
    if (box.dataset.p === P.id && da.size === ids.length && ids.every(id => da.has(id))) for (const id of ids) box.append(da.get(id));
    else {
      box.dataset.p = P.id; catHtml = {};
      box.innerHTML = ACC.map(st => `<section class="cat" data-sec="${esc(st.id)}" id="sec-${esc(st.id)}"><button class="cat-h" data-cat="${esc(st.id)}" aria-expanded="true" aria-controls="catb-${esc(st.id)}"><h2>${esc(SEC_TITLE[st.id])}</h2><span class="n" hidden></span><i class="flag" hidden></i><span class="chev">${icon('down', 's')}</span></button><div class="cat-summary"><div><p class="cat-sum"></p></div></div><div class="cat-b" id="catb-${esc(st.id)}" role="region" aria-label="${esc(SEC_TITLE[st.id])}"><div class="cat-bi"></div></div></section>`).join('');
      Motion.reveal();
    }
    box.dataset.sections = key;
  }
  const alles = Bearbeiten.zeigtAlles();
  for (const st of ACC) {
    if (only && st.id !== only) continue;
    const el = box.querySelector(`[data-sec="${CSS.escape(st.id)}"]`), closed = catClosed(st.id);
    const h2 = el.querySelector('.cat-h h2'); if (h2.textContent !== SEC_TITLE[st.id]) { h2.textContent = SEC_TITLE[st.id]; el.querySelector('.cat-b').setAttribute('aria-label', SEC_TITLE[st.id]); }
    el.classList.toggle('eb-aus', alles && Anordnung.abschnittAus(st.id));
    el.querySelector('.cat-sum').textContent = secSummary(st.id);
    el.querySelector('.cat-summary').setAttribute('aria-hidden', String(!closed));
    el.classList.toggle('closed', closed); el.querySelector('.cat-h').setAttribute('aria-expanded', !closed);
    const region = el.querySelector('.cat-b'), c = region.querySelector('.cat-bi');
    region.inert = closed; region.setAttribute('aria-hidden', String(closed));
    if (closed) continue;
    let html; try { html = sectionView(st.id); } catch (e) { console.warn('Abschnitt', st.id, e); html = ''; }
    el.hidden = !html;
    if (html === catHtml[st.id]) continue;
    const fresh = !catHtml[st.id]; catHtml[st.id] = html;
    if (fresh) { c.innerHTML = html; hydrateIcons(c); } else patchHTML(c, html);
  }
  Previews.observe(only ? box.querySelector(`[data-sec="${CSS.escape(only)}"]`) || box : box);
  Shell.progress.update();   // Fortschrittslinie: Abschnitte können sich ein- und ausblenden
  Bearbeiten.nachRender();
}
const renderBody = () => renderAcc();
const disclosureAnimations = new WeakMap();
function toggleCat(id) {
  App.motionUntil = performance.now() + 440;
  App.ui.catClosed = App.ui.catClosed || {};
  App.ui.catClosed[id] = !catClosed(id);
  // Nur diese Kategorie aktualisieren; beim Öffnen auch zwischenzeitlich
  // geänderte Optionen nachziehen. Unbeteiligte Gruppen bleiben unverändert.
  renderAcc(id);
}

// Kategorie ansteuern: aufklappen, hinscrollen, passende Ansicht zeigen
function goStep(i, { toggle = false, view = true, scroll = true } = {}) {
  if (typeof i === 'string') i = ACC.findIndex(x => x.id === i);
  if (i < 0 || i >= ACC.length) return;
  const id = ACC[i].id;
  if (toggle) { toggleCat(id); return; }
  App.step = i;
  if (catClosed(id)) { (App.ui.catClosed ||= {})[id] = false; renderAcc(); }   // auch für standardmäßig eingeklappte Abschnitte
  Shell.progress.update();
  if (scroll) scrollToSec(id);
  const v = SEC_VIEW[id];
  if (view && v && App.view === 'config') Shell.views.suggest(v, { section: id, force: true });
}
function scrollToSec(id) {
  const el = $(`#pbody [data-sec="${id}"]`); if (!el) return;
  Shell.spy.hold(900);
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
// Der Zähler gestaltet nur die Anzeige; Berechnung und Angebot behalten den exakten Endpreis.
function animatePrice(to) { Motion.price(to); }

const shownTotal = b => (!b.complete ? null : App.ui.gross ? b.gross : b.netAfter);
const priceFactor = () => (App.ui.gross ? 1 + BRAND.vat : 1);
function renderFoot() {
  const r = App.report, b = App.bom;
  $('#priceNote').textContent = ((App.ui.qty || 1) > 1 && b.complete ? 'je Stück · ' : '') + (!b.complete ? 'Angebot durch SCHÄFER' : App.ui.gross ? `inkl. ${Math.round(BRAND.vat * 100)} % MwSt.${P.discount ? ' · mit Ihrem Rabatt' : ''}` : `netto zzgl. MwSt.${P.discount ? ' · mit Ihrem Rabatt' : ''}`);
  $('#grossTog').setAttribute('aria-checked', !!App.ui.gross);
  $('#grossTog').hidden = !b.priced;
  const btn = $('#checkBtn'); btn.className = 'pm-check' + (r.errs ? ' err' : r.warns ? ' warn' : '');
  btn.closest('.p-meta').classList.toggle('clean', !r.errs && !r.warns);
  btn.querySelector('.ic').innerHTML = icon(r.errs ? 'alert' : r.warns ? 'warn' : 'check', 's');
  $('#checkTxt').textContent = r.errs ? `${plural(r.errs, 'Fehler', 'Fehler')}` : r.warns ? plural(r.warns, 'Hinweis', 'Hinweise') : 'Geprüft: lieferbare Kombination';
  animatePrice(shownTotal(b));
  renderInlineSummary();
  $('#undoBtn').disabled = !App.hist.length; $('#redoBtn').disabled = !App.fut.length;
  const rq = $('#reqBtn'), requestLabel = isStaff() ? (App.saved && App.saved.staff ? (savedEditable() ? 'Vorgang aktualisieren' : 'Als neuen Vorgang anlegen') : 'Als Vorgang anlegen') : isCustomer() ? 'An SCHÄFER übermitteln' : 'Unverbindlich anfragen';
  rq.innerHTML = !isStaff() && !isCustomer() ? '<span><span class="request-long">Unverbindlich anfragen</span><span class="request-short">Anfragen</span></span>' : esc(requestLabel);
  rq.setAttribute('aria-label', requestLabel);
}

/* ---------- Zusammenfassung am Ende der Spalte (Porsche: „Ihr Traum wird Realität“) ---------- */
let inlineSumT = null;
function renderInlineSummary() { clearTimeout(inlineSumT); inlineSumT = setTimeout(renderInlineSummaryNow, 60); }
/* Typografisches Finale: neutraler Produktfreisteller mit echtem Bodenschatten vor großem Schriftzug. */
const sumCut = { key: null, url: null, busy: false };
const summaryImageKey = () => 'editorial3-' + fnv(JSON.stringify([P.id, P.preview, App.state]));
function summaryCutout() { return sumCut.key === summaryImageKey() ? sumCut.url : null; }
async function renderSummaryCutout() {
  if (sumCut.busy || App.building || summaryCutout() || !Stage.root.children.length) return;
  const k = summaryImageKey();
  sumCut.busy = true;
  try {
    await new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 900 }));
    if (App.building || k !== summaryImageKey()) return;
    // Abschlusskamera in Bildschirmschärfe (bis 1,5-fache Pixeldichte), einschließlich echter Bodenschatten.
    const k2 = Math.min(1.5, Math.max(1, window.devicePixelRatio || 1)), cw = Math.round(1100 * k2), chh = Math.round(820 * k2);
    const canvas = await Stage.renderShot('finish', cw, chh, { samples: 32, chunk: 1, allowPaused: true, presentation: 'editorial', alive: () => !App.building && k === summaryImageKey(), gate: async () => { while (App.entering || Stage.cameraMoving || Stage.idleMs < 300 || performance.now() - (App.lastInput || 0) < 220 || performance.now() < (App.motionUntil || 0)) await new Promise(r => setTimeout(r, 100)); } });
    if (!canvas || k !== summaryImageKey()) return;
    const blob = await new Promise(r => canvas.toBlob(r, 'image/webp', 0.94));
    if (!blob || k !== summaryImageKey()) return;
    const url = await dataUrlOf(blob); if (k !== summaryImageKey()) return;
    sumCut.key = k; sumCut.url = url;
    renderInlineSummaryNow();
  } catch (e) { console.warn('Abschlussaufnahme', e); } finally { sumCut.busy = false; }
}
// Wort hinter dem Produkt: kurzer Serien-/Produktname (FS, MS, AST31 …)
function seriesWord() { return DEF.word || (DEF.name.match(/\b(AST ?31|FS|MS|TETRIS|PW[i]?|SF|WSK|SB)\b/i) || [DEF.name.split(' ')[0]])[0].toUpperCase().replace(' ', ''); }
/* Schriftfeld unter dem Produktbild (wie auf einer technischen Zeichnung): Außenmaße, Farben mit RAL-Feld und die
   wichtigsten weiteren Merkmale – höchstens sechs Felder, alles Weitere steht in der Liste darunter */
function summaryTitleBlock(s) {
  const dims = nominalDims(s), vis = visibleChars(s).filter(c => (c.type || 'choice') === 'choice');
  const cells = [];
  if (dims) cells.push([ 'Maße B × H × T', esc(fmtDims(dims)) ]);
  for (const c of vis.filter(c => c.display === 'swatches')) { const bg = swatchBg(c, s[c.id]); cells.push([esc(c.name), `<i class="sw" style="background:${bg}"></i>${esc(nameOfV(c, s[c.id]))}`]); }
  for (const c of vis.filter(c => c.display !== 'swatches')) { if (cells.length >= 6) break; cells.push([esc(c.name), esc(nameOfV(c, s[c.id]))]); }
  return cells.length ? `<div class="sum-tb">${cells.slice(0, 6).map(([k, v]) => `<div><span class="k-label">${k}</span><b>${v}</b></div>`).join('')}</div>` : '';
}
const GROUP_SEC = {};
function renderInlineSummaryNow() {
  const el = $('#pSum'); if (!el || !App.state) return;
  const s = App.state, b = App.bom, st = articleStatus(s), f = priceFactor(), offer = offerData(s);
  const lines = b.lines.map((line, i) => ({ ...line, qty: offer.lines[i].qty, total: offer.lines[i].total }));
  const main = lines.filter(l => l.role === 'main').reduce((a, l) => a + (l.total || 0), 0);
  const groups = new Map(); for (const l of lines) { if (!groups.has(l.group)) groups.set(l.group, []); groups.get(l.group).push(l); }
  const cut = summaryCutout();
  const firstSec = ACC[0] ? ACC[0].id : '';
  const secOfLine = l => { const k = Object.keys(App.state).find(c => { const ch = charById(c); return ch && l.pos && (l.pos === c || (ch.name && l.name && l.name.toLowerCase().includes(ch.name.toLowerCase()))); }); const ch = k ? charById(k) : null; return (ch && ch.group) || firstSec; };
  const line = l => `<div class="sli"><span class="th">${l.role === 'main' && cut ? `<img src="${cut}" alt="" style="object-fit:contain">` : icon(l.role === 'main' ? 'cube' : 'layers')}</span><span class="nm">${l.qty > 1 ? `${fmtNum(l.qty)} × ` : ''}${esc(l.name)}${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</span><span class="art">${l.id ? esc(l.id) : ''}</span><span class="p num">${l.total != null ? fmtPrice(l.total * f) : 'auf Anfrage'}</span><button class="ch" data-step-go="${esc(secOfLine(l))}">Ändern ${icon('right', 's')}</button></div>`;
  patchHTML(el, `<div class="sum-l">
      <div class="sum-hero"><span class="sum-kick">Ihre Konfiguration ist bereit</span><div class="sum-word" aria-hidden="true" style="--n:${Math.max(4, seriesWord().length)}">${esc(seriesWord())}</div><div class="sum-car" id="sumCar">${cut ? `<img src="${cut}" alt="Ihre Konfiguration">` : '<span class="wait"></span>'}</div></div>
      ${summaryTitleBlock(s)}
      <div class="sum-eq"><h3>Ihre gewählten Ausstattungen</h3>${[...groups].map(([g, list]) => `<div class="seg-h">${esc(g)} <span class="n">${list.length}</span></div>${list.map(line).join('')}`).join('')}</div>
    </div>
    <aside class="sum-side">
      <h2><span>${esc(configTitleShort(s))}</span></h2>
      <div><button class="lnk" data-act="specs">Technische Daten und Serienausstattung</button></div>
      <div class="sum-qty"><label for="inlineQty">Stückzahl</label><div class="stepper"><button type="button" data-act="sumQty" data-arg="-1" aria-label="Ein Stück weniger" ${offer.menge <= 1 ? 'disabled' : ''}>−</button><input id="inlineQty" type="number" inputmode="numeric" min="1" max="9999" value="${offer.menge}" aria-label="Stückzahl der Konfiguration"><button type="button" data-act="sumQty" data-arg="1" aria-label="Ein Stück mehr">+</button></div></div>
      <div class="sum-pr">
        <div class="l"><small>${b.complete ? `Gesamtpreis ${App.ui.gross ? `inkl. ${Math.round(offer.mwstSatz * 100)} % MwSt.` : 'netto'}${offer.menge > 1 ? ` · ${fmtNum(offer.menge)} Stück` : ''}` : 'Gesamtpreis'}</small><b class="num" id="priceV2">${b.complete ? fmtPrice(App.ui.gross ? offer.summen.brutto : offer.summen.netto) : 'Auf Anfrage'}</b></div>
        ${b.complete ? `<div class="l2"><div><small>Grundartikel</small><span class="num">${fmtPrice(main * f)}</span></div>${offer.summen.netto - main > 0.004 ? `<div><small>Ausstattung</small><span class="num">${fmtPrice((offer.summen.netto - main) * f)}</span></div>` : ''}<div><small>${App.ui.gross ? 'darin enthaltene MwSt.' : `zzgl. ${Math.round(BRAND.vat * 100)} % MwSt.`}</small><span class="num">${fmtPrice(offer.summen.mwst)}</span></div></div>` : `<p class="sum-req">Ihr persönliches Angebot mit Preis und Lieferzeit erstellt unser Vertrieb. Das SCHÄFER-Beratungsteam erstellt Ihnen ein verbindliches Angebot.</p>`}
      </div>
      <div class="sum-btns"><button class="btn primary" data-act="request">${esc($('#reqBtn').getAttribute('aria-label') || $('#reqBtn').textContent)}</button><button class="btn grey" data-act="saveNow">${icon('bookmark', 's')} Speichern</button><button class="btn grey" data-act="code">${icon('share', 's')} Konfigurationscode erstellen</button></div>
      <div class="sum-links"><button data-act="export" data-arg="pdf">${icon('download', 's')} Konfiguration herunterladen (PDF)</button><button data-act="summary">${icon('file', 's')} Stückliste, Zeichnung und Export</button><button data-go="projects">${icon('folder', 's')} Meine Konfigurationen</button></div>
      <p class="sum-legal">${esc(priceLegal(b))}. Endproduktnummer <span class="num">${esc(st.art)}</span> · Typenschlüssel <span class="num">${esc(st.typeKey)}</span>. Angaben nach ${esc(st.src)}; technische Änderungen vorbehalten.</p>
    </aside>`);
  const quantity = $('#inlineQty', el); if (quantity) quantity.onchange = () => setQty(quantity.value);
  if (!renderInlineSummaryNow.io) { renderInlineSummaryNow.io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) renderSummaryCutout(); }, { rootMargin: '300px 0px' }); renderInlineSummaryNow.io.observe(el); }
}

/* ---------- Bausteine ---------- */
const attr = o => esc(JSON.stringify(o));
function seg(items) { return `<div class="seg">${items.map(it => `<button ${it.patch ? `data-set="${attr(it.patch)}"` : ''} ${it.act ? `data-act="${it.act}" data-arg="${esc(it.arg ?? '')}"` : ''} aria-pressed="${!!it.on}" ${it.disabled ? `disabled title="${esc(it.why || 'nicht lieferbar')}"` : ''}>${it.t}${it.s ? `<small>${it.s}</small>` : ''}</button>`).join('')}</div>`; }
function stepper(key, val, min, max, act = 'num') { return `<span class="stepper"><button data-act="${act}" data-arg="${esc(key)}|-1" ${val <= min ? 'disabled' : ''} aria-label="weniger">${icon('minus', 's')}</button><output class="num">${val}</output><button data-act="${act}" data-arg="${esc(key)}|1" ${val >= max ? 'disabled' : ''} aria-label="mehr">${icon('plus', 's')}</button></span>`; }
function meter(label, value, limit, unit, fmt = v => fmtNum(v)) {
  const ratio = limit ? value / limit : 0, lv = ratio > 1 ? 'err' : ratio > 0.8 ? 'warn' : '';
  return `<div class="meter ${lv}"><div class="mh"><span>${label}</span><span><b class="num">${fmt(value)}</b> / <span class="num">${fmt(limit)} ${unit}</span></span></div><div class="track"><i style="width:${Math.min(100, Math.round(ratio * 100))}%"></i></div></div>`;
}
function callout(kind, html) { return `<div class="callout ${kind}">${icon(kind === 'err' ? 'alert' : kind === 'warn' ? 'warn' : 'info')}<div>${html}</div></div>`; }
