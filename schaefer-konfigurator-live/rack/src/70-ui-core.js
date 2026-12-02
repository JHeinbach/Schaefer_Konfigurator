/* =====================================================================
   UI – Kern: Zustand, Verlauf, 3D-Abgleich, Panel, Schritte 1–7
   ---------------------------------------------------------------------
   Inhalt
     1. Symbole (Icons im 24er Raster)
     2. Anwendungszustand (App): Konfiguration, Auswahl, Ansicht
     3. Zustandsänderung mit Verlauf: set() normalisiert, merkt den alten Stand (Rückgängig),
        applyState() rechnet Regeln, Prüfbericht und Stückliste neu
     4. 3D-Abgleich: Szene nur neu bauen, wenn sich das Modell wirklich ändert
     5. Zustandsschlüssel
     6. Konfigurationsspalte: Kopf, Akkordeons, Preis
     7. Zusammenfassung am Ende der Spalte
     8. Bausteine für Auswahlfelder
     9. Schritte 1–7: Grundmodell, Maße, Türen & Dach, Aufstellung, Klima, Energie, Sicherheit
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Symbole (24er Raster, Linienstärke 1,6) ---------- */
const ICONS = {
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
    const src = y.getAttribute('src'), im = new Image(); im.src = src;
    im.decode().then(() => { if (x.isConnected) x.setAttribute('src', src); }, () => { if (x.isConnected) x.setAttribute('src', src); });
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
const CAT_ICON = { rack: 'rack', network: 'net', acc: 'tools', inner: 'layers', cable: 'cable', cooling: 'wind', contain: 'aisle', power: 'bolt', monitor: 'pulse', security: 'lock', edge: 'edge' };
const CHECK_ICON = { statics: 'weight', install: 'layers', power: 'bolt', climate: 'wind', access: 'lock', info: 'info' };
const LV_ICON = { ok: 'check', info: 'info', warn: 'warn', err: 'alert' };
const plural = (n, a, b) => `${fmtNum(n)} ${n === 1 ? a : b}`;

/* ---------- Anwendungszustand ---------- */
const App = {
  state: null, project: null, step: 0, hist: [], fut: [], report: null, bom: null, view: 'config', camView: 'iso',
  ui: { doors: false, sides: false, dims: false, env: 'studio', hotspots: false, example: true, sel: null, accCat: 'fit', accQ: '', accOpen: {} },
  heroCache: new Map(), lastThumb: 0,
};
const STEPS = [
  { id: 'model', name: 'Modell', lead: 'Baureihe und Grundausführung. Alle weiteren Schritte zeigen nur, was zur Auswahl passt.' },
  { id: 'size', name: 'Maße', lead: 'Breite, Höhe und Tiefe nach Katalog. Nicht lieferbare Kombinationen sind ausgegraut.' },
  { id: 'doors', name: 'Türen', lead: 'Türausführung, Teilung, Abteile und Dach.' },
  { id: 'setup', name: 'Aufstellung', lead: 'Sockel, Füße oder Rollen, Seitenwände und Anreihung.' },
  { id: 'climate', name: 'Klima', lead: 'Kühlkonzept passend zur Wärmelast – von passiver Belüftung bis Kaltwasserkühlung.' },
  { id: 'power', name: 'Energie', lead: 'Rack-PDUs mit Artikelnummer, Abgängen und Leistung.' },
  { id: 'security', name: 'Sicherheit', lead: 'Schließsystem, Monitoring und Brandschutz.' },
  { id: 'fit', name: 'Bestückung', lead: 'Geräte auf die Höheneinheiten verteilen. Ziehen, anklicken oder automatisch optimieren.' },
  { id: 'acc', name: 'Zubehör', lead: 'Ergänzendes Zubehör, das zu dieser Konfiguration passt. Kühlung, Strom, Monitoring und Schließsysteme wählen Sie in den eigenen Schritten.' },
  { id: 'summary', name: 'Übersicht', lead: 'Zusammenfassung, Stückliste mit Artikelnummern, Zeichnung und Export.' },
];
const CHECK_STEP = { statics: 'setup', install: 'fit', power: 'power', climate: 'climate', access: 'security' };
// Akkordeon-Abschnitte der Konfigurationsspalte (die Übersicht ist ein eigenes Vollbild-Blatt)
const BASE_ACC = STEPS.filter(st => st.id !== 'summary'), ACC = [...BASE_ACC];
const SEC_TITLE = { model: 'Modell', size: 'Maße & Farbe', doors: 'Türen & Dach', setup: 'Aufstellung', climate: 'Klimatisierung', power: 'Stromverteilung', security: 'Sicherheit & Monitoring', fit: 'Bestückung', acc: 'Zubehör' };
// Ansicht, die beim Öffnen eines Abschnitts gezeigt wird
const SEC_VIEW = { model: 'hero', size: 'hero', doors: 'front', setup: 'base', climate: 'top', power: 'rearOpen', security: 'handle', fit: 'open' };
const curStep = () => (ACC[App.step] ? ACC[App.step].id : null);

/* ---------- Zustandsänderung mit Verlauf ---------- */
const GEO_KEYS = ['series', 'ntVariant', 'width', 'he', 'depth', 'racksPerRow', 'rows', 'containment', 'aisleWidth', 'base'];
function set(patch, opts = {}) {
  const prev = App.state;
  const raw = typeof patch === 'function' ? patch(clone(prev)) : Object.assign(clone(prev), patch);
  const next = normalize(raw);
  if (JSON.stringify(next) === JSON.stringify(prev)) { if (opts.always) renderAll(); return false; }
  App.hist.push(prev); if (App.hist.length > 100) App.hist.shift(); App.fut = [];
  const fit = opts.fit ?? (GEO_KEYS.some(k => prev[k] !== next[k]) || (prev.cooling !== next.cooling && ['sideCooler', 'wallCooler'].some(c => c === prev.cooling || c === next.cooling)));
  App.focusFeature = (typeof patch === 'object' && patch ? Object.keys(patch)[0] : Object.keys(next).find(k => JSON.stringify(prev[k]) !== JSON.stringify(next[k])));
  // Neues Modell: immer die Gesamtansicht zeigen (nicht die Ansicht des ersten geänderten Merkmals, z. B. „Dach“)
  if (prev.product !== next.product) { Shell.views.resetGuidance(); Shell.spy.reset(); App.focusFeature = '@modell'; }
  applyState(next, { fit });
  // Automatische Anpassungen durch das Regelwerk mitteilen (mit Begründung)
  const prevFix = new Set((prev._fixed || []).map(x => x.id));
  const news = (next._fixed || []).filter(x => !prevFix.has(x.id));
  if (news.length && !opts.quiet) toast(news.map(x => x.text).join(' · '), { undo: true, ms: 7000 });
  // nur für diese Änderung (raw trägt noch den Zähler der vorigen – früher erschien die Meldung bei der nächsten Änderung erneut)
  if (next._dropped) toast(`${plural(next._dropped, 'Gerät passte', 'Geräte passten')} nicht mehr in die Höheneinheiten und wurde${next._dropped === 1 ? '' : 'n'} entfernt.`, { undo: true });
  return true;
}
function applyState(next, { fit = false, rebuild = true } = {}) {
  App.state = next;
  if (typeof PIM !== 'undefined') PIM.ensure(next);   // Zubehör aus dem PIM nachladen (einmal je Artikelnummer)
  App.optionEvaluation = ProductEngine.evaluate(productOf(next)?.definition || {}, next);
  App.report = checkReport(next);
  App.bom = bom(next);
  if (App.ui.sel && !next.devices.some(d => d.id === App.ui.sel)) App.ui.sel = null;
  if (rebuild) scheduleBuild(fit);
  renderAll();
  if (typeof Shell !== 'undefined') Shell.views.refreshKey();
  saveSoon();
}
function undo() { if (!App.hist.length) return; App.fut.push(App.state); const p = App.hist.pop(); applyState(p, { fit: GEO_KEYS.some(k => p[k] !== App.fut[App.fut.length - 1][k]) }); toast('Rückgängig gemacht'); }
function redo() { if (!App.fut.length) return; App.hist.push(App.state); const n = App.fut.pop(); applyState(n, { fit: GEO_KEYS.some(k => n[k] !== App.hist[App.hist.length - 1][k]) }); }

/* ---------- 3D-Abgleich ---------- */
let buildTimer = null, buildToken = 0;
function scheduleBuild(fit) { App.building = true; clearTimeout(buildTimer); buildTimer = setTimeout(() => build3D(fit), 16); }
// Neues Modell aufbauen, zusammenfassen (Batching), Shader im Hintergrund kompilieren – erst dann tauschen
async function build3D(fit) {
  const token = ++buildToken;
  const t0 = performance.now();
  let root = null;
  const doorsBefore = Stage.Doors.snapshot();
  // Ein Aufbaufehler darf die Bühne nie blockieren: das bisherige Modell bleibt stehen, die Oberfläche bleibt bedienbar
  try {
    root = RackModel.build(App.state, { detailLevel: GFX.quality.level === 'standard' ? 'low' : 'auto', batch: true, example: App.ui.example });
    const preparedDoors = Stage.Doors.snapshot();
    Stage.Doors.restore(doorsBefore);
    await Stage.prepare(root);
    while (Stage.exporting && token === buildToken) await new Promise(r => setTimeout(r, 150));   // laufendes Export-Rendering nicht mit neuem Modell mischen
    if (token !== buildToken) return;
    App.perf = { build: Math.round(performance.now() - t0) };
    restoreRackDoors(Stage.Doors.list, preparedDoors.list);
    Stage.Doors.restore(preparedDoors);
    Stage.setContent(root); root = null;
  } catch (e) {
    if (token !== buildToken) return;
    Stage.Doors.restore(doorsBefore);   // Türkinematik gehört weiter zum angezeigten Modell
    console.error('3D-Modell konnte nicht aufgebaut werden', e);
    App.building = false; Stage.ready();
    if (!build3D.warned) { build3D.warned = true; toast('Die 3D-Ansicht konnte für diese Auswahl nicht aktualisiert werden. Preise, Stückliste und Prüfbericht sind korrekt.', { kind: 'err', ms: 7000 }); }
    return;
  } finally {
    if (root) Stage.disposeGroup(root);   // überholter oder gescheiterter Aufbau: Grafikpuffer sofort freigeben
  }
  App.building = false; build3D.warned = false;
  for (const f of [() => applyToggles(true), () => Shell.onBuild(fit), highlightSelection]) { try { f(); } catch (e) { console.error('Nach dem Aufbau', e); } }
  Stage.ready();
}
function applyToggles(fresh = false) {
  const u = App.ui;
  if (typeof Shell !== 'undefined' && Shell.scenePanel) Shell.scenePanel.refresh();
  Stage.root.traverse(o => { if (o.userData && o.userData.isSides) o.visible = !u.sides; });
  Stage.invalidate(true);
  if (fresh) { if (u.doors) { Stage.Doors.setAll('all', true); Stage.setAisle(true); } }
  drawDims();
  const td = $('#tDoors'); td.hidden = !Stage.Doors.list.length; td.setAttribute('aria-pressed', u.doors);   // Racks, Cooler und NT Box haben Türen
  Shell.hotspots.refresh();
}
// Technische Bemaßung: Außenmaße, Einbauhöhe, Reihenlänge, Türschwenkbereiche aus der Kinematik
function drawDims() {
  Stage.Dims.clear();
  Stage.Dims.show(App.ui.dims);
  if (!App.ui.dims) return;
  const s = App.state, root = Stage.root.children[0]; if (!root) return;
  const racks = root.userData.racks || []; if (!racks.length) return;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const od = outerDims(s);
  const base = mm(BASES[s.base] ? BASES[s.base].h : 0);
  const r0 = racks.find(r => Math.abs(r.rotation.y) < 0.01) || racks[0];
  const p = r0.position, W = mm(od.w), D = mm(od.d), H = mm(od.h) + base + (s.series === 'nt' && s.base === 'wall' ? 0 : 0);
  const y0 = p.y;
  const x0 = p.x - W / 2, x1 = p.x + W / 2, zf = p.z + D / 2, zb = p.z - D / 2;
  Stage.Dims.dim(V(x0, y0 + 0.002, zf), V(x1, y0 + 0.002, zf), V(0, 0, 0.2), `${fmtNum(od.w)} mm`);
  Stage.Dims.dim(V(x0, y0, zf), V(x0, y0 + H, zf), V(-0.2, 0, 0), `${fmtNum(od.h + (BASES[s.base] ? BASES[s.base].h : 0))} mm`);
  Stage.Dims.dim(V(x1, y0 + 0.002, zf), V(x1, y0 + 0.002, zb), V(0.2, 0, 0), `${fmtNum(od.d)} mm`);
  const railMid = y0 + base + mm(rackHeightMm(s)) / 2;
  Stage.Dims.label(`${s.he} HE · ${fmtNum(s.he * HE_MM, 1)} mm`, V(p.x, railMid, zf + 0.02), 'he');
  if (BASES[s.base] && BASES[s.base].h >= 55) Stage.Dims.label(`${BASES[s.base].name} ${BASES[s.base].h} mm`, V(p.x, y0 + base / 2, zf + 0.03), 'soft');
  const rowLen = root.userData.rowLen;
  if (racks.length > 1 || (root.userData.coolers || []).length) Stage.Dims.dim(V(-rowLen / 2, y0 + H, zb), V(rowLen / 2, y0 + H, zb), V(0, 0.22, 0), `Reihe ${fmtNum(Math.round(rowLen * 1000))} mm`);
  if (s.rows === 2) Stage.Dims.label(`Gang ${fmtNum(s.aisleWidth)} mm`, V(-rowLen / 2 - 0.25, 0.02, 0), 'soft');
  Stage.Dims.swings();
  Stage.invalidate();
}

/* ---------- Zustandsschlüssel ----------
   Eindeutiger Schlüssel je sichtbarem Zustand (ohne zufällige Geräte-IDs) – ordnet vorberechnete Standbilder zu. */
function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
function canonicalState(s) {
  const o = clone(s); delete o._fixed; delete o._dropped; delete o._sysDropped; delete o.preset;
  o.devices = s.devices.map(d => `${d.type}@${d.u}`).sort();
  return o;
}

/* ---------- Konfigurationsspalte: Kopf, Akkordeons, Preis ---------- */
function renderAll() { renderHead(); renderAcc(); renderFoot(); Shell.search.refresh(); }
function renderHead() {
  const s = App.state, S = SERIES[s.series], od = outerDims(s), st = articleStatus(s), dl = delivery(s);
  $('#cfgSeries').textContent = S.family || (s.series === 'nt' ? 'NT Box' : 'PX Rack');
  $('#cfgTitle').innerHTML = `<span>${esc(configTitleShort(s))}</span>${publicPrice(st.art) ? '<span class="p-tag">Im SCHÄFER Shop</span>' : ''}`;
  const racks = s.racksPerRow * s.rows;
  $('#cfgSub').innerHTML = `<span><b class="num">${fmtDims(nominalDims(s))}</b></span><span>${s.he} HE</span><span>${COLORS[s.color].ral} ${COLORS[s.color].name}</span>${racks > 1 ? `<span>${racks} Schränke${s.rows === 2 ? ' · 2 Reihen' : ''}</span>` : ''}`;   // Bestellnummer steht in Maße, Zusammenfassung und technischen Daten
  $('#cfgTag').innerHTML = `<span class="dotc"></span>${esc(dl.label)} · ${esc(dl.days)}`;
}
function stepFlags() {
  const f = {};
  for (const it of App.report.items) { const st = CHECK_STEP[it.cat]; if (!st) continue; if (it.level === 'err') f[st] = 'err'; else if (it.level === 'warn' && f[st] !== 'err') f[st] = 'warn'; }
  return f;
}
// Kurzfassung der Auswahl je Abschnitt (in der geschlossenen Kopfzeile)
function secSummary(id) {
  const s = App.state, S = SERIES[s.series], m = metrics(s), od = outerDims(s);
  switch (id) {
    case 'model': return configTitleShort(s);
    case 'size': return `${fmtDims(nominalDims(s))} · ${s.he} HE · ${COLORS[s.color].name}`;
    case 'doors': return s.series === 'nt' ? (s.doorFront === 'perf' ? 'Stahltür perforiert' : 'Glastür ESG 4 mm') : `${DOORS[s.doorFront].name}${s.doorStyle === 'double' ? (s.series === 'px' ? '' : ' (zweiflügelig)') : ''} · ${s.cooling === 'backCooler' ? 'BackCooler' : DOORS[s.doorRear].name}${s.series === 'px' && s.doorStyle === 'double' ? ' (zweiflügelig)' : ''}`;
    case 'setup': return `${BASES[s.base].name}${s.series !== 'nt' ? ` · Seitenwände ${{ closed: 'beidseitig', bay: 'angereiht', none: 'ohne' }[s.sides]}` : ''}`;
    case 'climate': return s.model === 'is1network' ? (s.cooling === 'roof2' ? '2 Aktivlüfter im Dach' : 'ohne Lüfter') : `${COOLING[s.cooling].name}${m.coolW ? ` · ${coolNote(s.cooling) ? '≈' : 'bis'} ${fmtKW(m.coolW)}` : ''}${s.containment !== 'none' ? ` · ${s.containment === 'cold' ? 'Kaltgang' : 'Warmgang'}einhausung` : ''}`;
    case 'power': { const pp = pduProduct(s); return pp ? `${s.pdu.count} × ${pp.name}` : PDU_CLASSES[s.pdu.cls].name; }
    case 'security': return `${LOCKS[s.lock].name}${s.series !== 'nt' && s.rms !== 'none' ? ` · ${RMS_UNITS[s.rms].name}` : ''}`;
    case 'fit': { const n = s.devices.filter(d => !DEVICES[d.type].system).length; return n ? `${plural(n, 'Gerät', 'Geräte')} · ${m.usedU} von ${s.he} HE · ${fmtKW(m.itW)}` : 'Noch keine Geräte'; }
    case 'acc': { const n = Object.values(s.accessories).reduce((a, b) => a + b, 0); return n ? `${plural(n, 'Artikel', 'Artikel')} gewählt` : 'Passend gefiltert für diese Konfiguration'; }
  }
  return '';
}
function secCount(id) {
  const s = App.state;
  if (id === 'fit') return s.devices.filter(d => !DEVICES[d.type].system).length;
  if (id === 'acc') return Object.keys(s.accessories).length;
  return 0;
}
/* Kategorien wie bei Porsche: jede Kategorie eine Karte, alle geöffnet, einzeln einklappbar.
   Inhalte werden nur neu geschrieben, wenn sich ihr Markup tatsächlich ändert (Scrollposition bleibt ruhig). */
const catHtml = {};
// Nebensächliches startet eingeklappt (Bestückung = Beispielgeräte, Zubehör); eigene Wahl des Nutzers hat Vorrang
const CAT_DEFAULT_CLOSED = new Set(['fit', 'acc']);
function catClosed(id) { return App.ui.catClosed && id in App.ui.catClosed ? !!App.ui.catClosed[id] : CAT_DEFAULT_CLOSED.has(id); }
function renderAcc() {
  if (Bearbeiten.zieht) return;   // während des Verschiebens im Bearbeiten-Modus bleibt das Markup stehen
  const box = $('#pbody');
  syncProductSections();
  const ids = ACC.map(g => g.id), sectionKey = ids.join('|');
  if (!box.children.length || box.dataset.sections !== sectionKey) {
    const da = new Map([...box.children].map(el => [el.dataset.sec, el]));
    // Nur die Reihenfolge ist anders: Karten umhängen statt neu aufbauen (Bilder und Aufklappzustand bleiben)
    if (da.size === ids.length && ids.every(id => da.has(id))) for (const id of ids) box.append(da.get(id));
    else {
      for (const k of Object.keys(catHtml)) delete catHtml[k];
      box.innerHTML = ACC.map(st => `<section class="cat" data-sec="${st.id}" id="sec-${st.id}"><button class="cat-h" data-cat="${st.id}" aria-expanded="true" aria-controls="catb-${st.id}"><h2>${esc(SEC_TITLE[st.id])}</h2><span class="n" hidden></span><i class="flag" hidden></i><span class="chev">${icon('down', 's')}</span></button><p class="cat-sum"></p><div class="cat-b" id="catb-${st.id}" role="region" aria-label="${esc(SEC_TITLE[st.id])}"></div></section>`).join('');
      Motion.reveal();   // Karten beim Hineinscrollen einblenden
    }
    box.dataset.sections = sectionKey;
  }
  const f = stepFlags(), alles = Bearbeiten.zeigtAlles();
  for (const st of ACC) {
    const el = box.querySelector(`[data-sec="${st.id}"]`), closed = catClosed(st.id);
    const h2 = el.querySelector('.cat-h h2'); if (h2.textContent !== SEC_TITLE[st.id]) { h2.textContent = SEC_TITLE[st.id]; el.querySelector('.cat-b').setAttribute('aria-label', SEC_TITLE[st.id]); }
    el.classList.toggle('eb-aus', alles && Anordnung.abschnittAus(st.id));
    const n = secCount(st.id), nEl = el.querySelector('.n'); nEl.hidden = !n; nEl.textContent = n;
    const fl = el.querySelector('.flag'); fl.hidden = !f[st.id]; fl.className = 'flag ' + (f[st.id] || ''); fl.title = f[st.id] === 'err' ? 'Fehler in diesem Abschnitt' : 'Hinweis in diesem Abschnitt';
    el.querySelector('.cat-sum').textContent = secSummary(st.id);
    el.classList.toggle('closed', closed); el.querySelector('.cat-h').setAttribute('aria-expanded', !closed);
    const c = el.querySelector('.cat-b');
    if (closed) { if (catHtml[st.id]) { c.innerHTML = ''; catHtml[st.id] = ''; } continue; }
    let html; try { html = Anordnung.anwenden(st.id, STEP_RENDER[st.id]()); } catch (e) { console.warn('Abschnitt', st.id, e); html = ''; }
    if (html === catHtml[st.id]) continue;
    const fresh = !catHtml[st.id]; catHtml[st.id] = html;
    // flackerfrei anpassen: nur Geändertes wird ersetzt (Ereignisse hängen per Delegation am Container)
    if (fresh) { c.innerHTML = html; hydrateIcons(c); } else patchHTML(c, html);
    if (STEP_AFTER[st.id]) try { STEP_AFTER[st.id](); } catch (e) { console.warn('Abschnitt', st.id, e); }
  }
  Design.sync();   // Ansicht „Schritt für Schritt“: nur der aktuelle Abschnitt ist sichtbar (77-design.js)
  Shell.progress.update();   // Fortschrittslinie über den Abschnitten
  Bearbeiten.nachRender();
}
const renderBody = () => renderAcc();
const renderSteps = () => {};
function toggleCat(id) {
  App.ui.catClosed = App.ui.catClosed || {};
  App.ui.catClosed[id] = !catClosed(id);
  renderAcc(); saveSoon();
}
// Kategorie ansteuern: aufklappen, hinscrollen, passende Ansicht zeigen
function goStep(i, { toggle = false, view = true, scroll = true } = {}) {
  if (typeof i === 'string') i = ACC.findIndex(x => x.id === i);
  if (i === STEPS.length - 1 && !ACC[i]) { Shell.summary.open(); return; }
  if (i < 0 || i >= ACC.length) return;
  const id = ACC[i].id;
  if (toggle) { toggleCat(id); return; }
  App.step = i;
  if (catClosed(id)) { (App.ui.catClosed ||= {})[id] = false; renderAcc(); }   // auch für standardmäßig eingeklappte Abschnitte
  Design.sync(); Shell.progress.update();
  if (scroll) scrollToSec(id);
  const v = SEC_VIEW[id];
  if (view && v && App.view === 'config') Shell.views.suggest(v, { section: id, force: true });   // nur bei festen Positionen – die freie 3D-Ansicht bleibt, wo sie ist
  saveSoon();
}
function scrollToSec(id) {
  const el = $(`#pbody [data-sec="${id}"]`); if (!el) return;
  Shell.spy.hold(900);
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
// Preis mit weicher Zählanimation
const priceAnim = { v: null, raf: 0 };
// Gesamtpreis nur, wenn jede Position einen öffentlichen Preis hat – sonst „auf Anfrage“ (keine Teilsummen, keine Schätzung)
function animatePrice(to) {
  const els = [$('#priceV'), $('#priceV2')];
  cancelAnimationFrame(priceAnim.raf);
  if (to == null) { priceAnim.v = null; els.forEach(e => e && (e.textContent = 'Auf Anfrage')); return; }
  if (priceAnim.v === null || !isFinite(priceAnim.v)) { priceAnim.v = to; els.forEach(e => e && (e.textContent = fmtPrice(to))); return; }
  const from = priceAnim.v, t0 = performance.now(), dur = 650;
  if (Math.round(from) !== Math.round(to)) { const cp = $('.cb-price'); if (cp) { cp.classList.remove('bump'); void cp.offsetWidth; cp.classList.add('bump'); } }
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = from + (to - from) * e; priceAnim.v = v; els.forEach(el => el && (el.textContent = k < 1 ? fmtEUR(Math.round(v)) : fmtPrice(to))); if (k < 1) priceAnim.raf = requestAnimationFrame(step); else priceAnim.v = to; };
  priceAnim.raf = requestAnimationFrame(step);
}
const shownTotal = b => (!b.complete ? null : App.ui.gross ? b.gross : b.netAfter);
const priceFactor = () => (App.ui.gross ? 1 + BRAND.vat : 1);
function renderFoot() {
  const r = App.report, b = App.bom;
  const srcName = priceSources(b).list ? 'Preisliste' : 'SCHÄFER Shop';
  $('#priceNote').textContent = !b.complete ? 'Angebot durch SCHÄFER IT-Systems' : App.ui.gross ? `${srcName} · inkl. ${Math.round(BRAND.vat * 100)} % MwSt.` : `${srcName} · netto zzgl. MwSt.`;
  $('#grossTog').setAttribute('aria-checked', !!App.ui.gross);
  $('#grossTog').hidden = !b.priced;   // ohne öffentliche Preise ist der MwSt.-Schalter bedeutungslos
  const btn = $('#checkBtn'); btn.className = 'pm-check' + (r.errs ? ' err' : r.warns ? ' warn' : '');
  btn.closest('.p-meta').classList.toggle('clean', !r.errs && !r.warns);   // ohne Beanstandung: nur Lieferzeit zeigen
  btn.querySelector('.ic').innerHTML = icon(r.errs ? 'alert' : r.warns ? 'warn' : 'check', 's');
  $('#checkTxt').textContent = r.errs ? `${plural(r.errs, 'Fehler', 'Fehler')}${r.warns ? ` · ${plural(r.warns, 'Hinweis', 'Hinweise')}` : ''}` : r.warns ? plural(r.warns, 'Hinweis', 'Hinweise') : 'Geprüft: ohne Beanstandung';
  animatePrice(shownTotal(b));
  renderInlineSummary();
  $('#undoBtn').disabled = !App.hist.length; $('#redoBtn').disabled = !App.fut.length;
}

/* ---------- Zusammenfassung am Ende der Spalte (Porsche: „Ihr Traum wird Realität“) ---------- */
const GROUP_SEC = { Schrank: 'size', Aufstellung: 'setup', Klima: 'climate', Kühlung: 'climate', Einhausung: 'climate', Stromverteilung: 'power', Sicherheit: 'security', Monitoring: 'security', Innenausbau: 'fit', Geräte: 'fit', Zubehör: 'acc' };
let inlineSumT = null;
function renderInlineSummary() { clearTimeout(inlineSumT); inlineSumT = setTimeout(renderInlineSummaryNow, 60); }
/* Freisteller für „Ihre Konfiguration ist bereit“: Vorlagen liefern ihn mit, sonst einmalig (klein, 8 Durchläufe)
   gerechnet, sobald die Zusammenfassung sichtbar wird – keine Dauerlast. */
const sumCut = { key: null, url: null, busy: false };
function summaryCutout() {
  const pk = Shell.views.presetDir; if (pk) return `/rack/assets/thumbs/cut-preset-${pk}.webp?v=${THUMB_V}`;
  return sumCut.key === Shell.views.keyFor(1.5) ? sumCut.url : null;
}
async function renderSummaryCutout() {
  if (sumCut.busy || App.building || Shell.views.presetDir || summaryCutout() || !Stage.root.children.length) return;
  const k = Shell.views.keyFor(1.5);
  sumCut.busy = true;
  try {
    await new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 900 }));
    if (App.building || k !== Shell.views.keyFor(1.5)) return;
    const url = Stage.render(1100, 820, { transparent: true, pose: Stage.shotPose('hero', 1100 / 820), samples: 8 });
    sumCut.key = k; sumCut.url = url;
    renderInlineSummaryNow();
  } catch (e) { console.warn('Freisteller', e); } finally { sumCut.busy = false; }
}
function renderInlineSummaryNow() {
  const el = $('#pSum'); if (!el || !App.state) return;
  const s = App.state, b = App.bom, st = articleStatus(s), f = priceFactor();
  const racks = b.lines.filter(l => l.group === 'Schrank').reduce((a, l) => a + (l.total || 0), 0);
  const groups = new Map(); for (const l of b.lines) { if (!groups.has(l.group)) groups.set(l.group, []); groups.get(l.group).push(l); }
  const word = { is1: 'IS-1', is1ip54: 'IS-1', px: 'PX', nt: 'NT' }[s.series] || 'IS-1';
  const cut = summaryCutout();
  const line = (l, g) => {
    const prod = l.id && typeof productById === 'function' ? productById(l.id) : null;
    const th = g === 'Schrank' ? `<span class="th">${cut ? `<img src="${cut}" alt="" style="object-fit:contain">` : icon('rack')}</span>` : prod ? `<span class="th" data-pv="${esc(prod.id)}">${icon(CAT_ICON[prod.cat] || 'cube')}</span>` : `<span class="th">${icon('cube')}</span>`;
    return `<div class="sli">${th}<span class="nm">${l.qty > 1 ? `${fmtNum(l.qty)} × ` : ''}${esc(l.name)}${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</span><span class="art">${l.id ? esc(l.id) : ''}</span><span class="p num">${l.total != null ? fmtPrice(l.total * f) : 'auf Anfrage'}</span><button class="ch" data-step-go="${GROUP_SEC[l.group] || 'model'}">Ändern ${icon('right', 's')}</button></div>`;
  };
  patchHTML(el, `<div class="sum-l">
      <div class="sum-hero"><span class="sum-kick">Ihre Konfiguration ist bereit</span><div class="sum-word" aria-hidden="true">${word}</div><div class="sum-car" id="sumCar">${cut ? `<img src="${cut}" alt="Ihre Konfiguration">` : '<span class="wait"></span>'}</div></div>
      <div class="sum-eq"><h3>Ihre gewählten Ausstattungen</h3>${[...groups].map(([g, list]) => `<div class="seg-h">${esc(g)} <span class="n">${list.length}</span></div>${list.map(l => line(l, g)).join('')}`).join('')}</div>
    </div>
    <aside class="sum-side">
      <h2><span>${esc(configTitleShort(s))}</span>${publicPrice(st.art) ? '<span class="p-tag">Im SCHÄFER Shop</span>' : ''}</h2>
      <div><button class="lnk" data-act="specs">Technische Daten und Serienausstattung</button></div>
      <div class="sum-pr">
        <div class="l"><small>${b.complete ? `Gesamtpreis ${App.ui.gross ? `inkl. ${Math.round(BRAND.vat * 100)} % MwSt.` : 'netto'}` : 'Gesamtpreis'}</small><b class="num" id="priceV2">${b.complete ? fmtPrice(shownTotal(b)) : 'Auf Anfrage'}</b></div>
        ${b.complete ? `<div class="l2"><div><small>Schrank</small><span class="num">${fmtPrice(racks * f)}</span></div>${b.net - racks > 0 ? `<div><small>Ausstattung</small><span class="num">${fmtPrice((b.net - racks) * f)}</span></div>` : ''}<div><small>${App.ui.gross ? 'darin enthaltene MwSt.' : `zzgl. ${Math.round(BRAND.vat * 100)} % MwSt.`}</small><span class="num">${fmtPrice(b.vat)}</span></div></div>` : `<p class="sum-req">Ihr persönliches Angebot mit Preis und Lieferzeit erstellt unser Vertrieb. Das SCHÄFER-Beratungsteam erstellt Ihnen ein verbindliches Angebot.</p>`}
      </div>
      <div class="sum-btns"><button class="btn primary" data-act="request">Unverbindlich anfragen</button><button class="btn grey" data-act="saveNow">${icon('bookmark', 's')} Speichern</button><button class="btn grey" data-act="code">${icon('share', 's')} Konfigurationscode erstellen</button></div>
      <div class="sum-links"><button data-act="export" data-arg="pdf">${icon('download', 's')} Konfiguration herunterladen (PDF)</button><button data-act="summary">${icon('file', 's')} Stückliste, Zeichnung und CAD-Export</button><button data-go="projects">${icon('folder', 's')} Gespeicherte Konfiguration laden</button></div>
      <p class="sum-legal">${esc(priceLegal(b))}; alle übrigen Positionen auf Anfrage. Maße und Bestellnummern nach ${esc(st.src)}; technische Änderungen vorbehalten. Bestell-Nr. <span class="num">${esc(st.art)}</span>.</p>
    </aside>`);
  Previews.observe(el);
  if (!renderInlineSummaryNow.io) { renderInlineSummaryNow.io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) renderSummaryCutout(); }, { rootMargin: '300px 0px' }); renderInlineSummaryNow.io.observe(el); }
}

/* ---------- Bausteine ---------- */
const attr = o => esc(JSON.stringify(o));
function optRow({ checked, patch, act, arg, t, d, r, rs, disabled, why, multi }) {
  return `<button class="opt${multi ? ' multi' : ''}" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${!!checked}" ${patch ? `data-set="${attr(patch)}"` : ''} ${act ? `data-act="${act}" data-arg="${esc(arg ?? '')}"` : ''} ${disabled ? 'disabled' : ''}>
    <span class="radio"></span><span><span class="t">${t}</span>${d ? `<span class="d">${d}</span>` : ''}${disabled && why ? `<span class="why">${esc(why)}</span>` : ''}</span><span class="r">${r ?? ''}${rs ? `<small>${rs}</small>` : ''}</span></button>`;
}
function seg(items) { return `<div class="seg">${items.map(it => `<button ${it.patch ? `data-set="${attr(it.patch)}"` : ''} ${it.act ? `data-act="${it.act}" data-arg="${esc(it.arg ?? '')}"` : ''} aria-pressed="${!!it.on}" ${it.disabled ? `disabled title="${esc(it.why || 'nicht lieferbar')}"` : ''}>${it.t}${it.s ? `<small>${it.s}</small>` : ''}</button>`).join('')}</div>`; }
function sec(title, val, inner, extra = '') { return `<section class="sec" ${extra}><div class="sec-h"><h3>${title}</h3>${val ? `<span class="val">${val}</span>` : ''}</div>${inner}</section>`; }
function stepper(key, val, min, max, act = 'num') { return `<span class="stepper"><button data-act="${act}" data-arg="${esc(key)}|-1" ${val <= min ? 'disabled' : ''} aria-label="weniger">${icon('minus', 's')}</button><output class="num">${val}</output><button data-act="${act}" data-arg="${esc(key)}|1" ${val >= max ? 'disabled' : ''} aria-label="mehr">${icon('plus', 's')}</button></span>`; }
function meter(label, value, limit, unit, fmt = v => fmtNum(v)) {
  const ratio = limit ? value / limit : 0, lv = ratio > 1 ? 'err' : ratio > 0.8 ? 'warn' : '';
  return `<div class="meter ${lv}"><div class="mh"><span>${label}</span><span><b class="num">${fmt(value)}</b> / <span class="num">${fmt(limit)} ${unit}</span></span></div><div class="track"><i style="width:${Math.min(100, Math.round(ratio * 100))}%"></i></div></div>`;
}
function callout(kind, html) { return `<div class="callout ${kind}">${icon(kind === 'err' ? 'alert' : kind === 'warn' ? 'warn' : 'info')}<div>${html}</div></div>`; }
// Prüft, ob ein Patch nach Normalisierung Bestand hat (sonst: nicht lieferbar)
function validPatch(patch) { const n = normalize(Object.assign(clone(App.state), patch)); return Object.keys(patch).every(k => JSON.stringify(n[k]) === JSON.stringify(patch[k])); }
function whyNot(patch) {
  const r = optionReason(App.state, patch); if (r) return r;
  const s = App.state, S = SERIES[s.series];
  if ('depth' in patch && s.series === 'px' && patch.depth === 1200) return 'T 1.200 nur als PX 800 × 2.010 (43 HE)';
  if ('he' in patch && s.series === 'px' && patch.he === 34) return '34 HE nur mit Tiefe 800 mm';
  if ('compartments' in patch) return 'Abteile nur bei Höhe 2.000/2.200 mm und Tiefe ≥ 1.000 mm';
  if ('doorStyle' in patch) return S.doubleDoor === 'rear' ? 'Zweiflügelige Rücktür nur bei 800 × 2.010 mm' : 'Zweiflügelig nur bei Breite 800 und Höhe ≥ 2.000 mm';
  return 'nicht als Standardausführung lieferbar';
}

/* ---------- Schritt 1: Grundmodell ---------- */
// Bildfassung der Kartenbilder: bei neu erzeugten Bildern erhöhen (Browser-Zwischenspeicher hält sie einen Tag)
const THUMB_V = 'tb2';
const modelImg = id => `/rack/assets/thumbs/cut-model-${id}.webp?v=${THUMB_V}`;
// Kennwerte je Grundmodell aus den Bestelltabellen
function modelValues(id) {
  if (id === 'nt') return { hes: '6 bis 21 HE (Slimline 4 oder 6 HE)', widths: '570 mm (Slimline 600 mm)', depths: '400 / 500 / 600 mm · 3-teilig 650 mm · Slimline 245 / 350 mm Wandaufbau' };
  const L = PORTFOLIO.filter(e => e.m === id), u = a => [...new Set(a)].sort((x, y) => x - y);
  return { hes: u(L.map(e => e.he)).join(' / ') + ' HE', widths: u(L.map(e => e.w)).map(v => fmtNum(v)).join(' / ') + ' mm', depths: u(L.map(e => e.d)).map(v => fmtNum(v)).join(' / ') + ' mm' };
}
// Öffentlicher Einstiegspreis (nur SCHÄFER Shop: PX Rack, NT Box)
// Produkt (Datenbank) zu Produkt-ID oder Grundmodell
const productRef = id => rackProductById(id) || RACK_PRODUCTS.find(p => p.model === id) || null;
function modelFromPrice(id) {
  const pr = productRef(id), mid = pr ? pr.model : id;
  const keys = Object.keys(PUBLIC_PRICES).filter(k => mid === 'px' ? /^B7/.test(k) : mid === 'nt' ? /^7[34]\d{5}$/.test(k) : false);
  const vals = keys.map(k => (pr ? pr.prices[k] : PUBLIC_PRICES[k].price)).filter(v => v != null);
  return vals.length ? Math.min(...vals) : null;
}
// Modellwechsel: Ausführung der ersten Vorlage des Zielmodells; Bestückung und Infrastruktur bleiben innerhalb derselben Baureihe
// id: Produkt-ID (Datenbank) oder Grundmodell; ohne Vorlage gilt die Grundausführung
function modelFrom(s, id) {
  const pr = productRef(id), mid = pr ? pr.model : id, first = presetsFor(pr ? pr.id : mid)[0], same = MODELS[mid].series === MODELS[s.model].series;
  const keep = same ? { pdu: clone(s.pdu), rms: s.rms, sensors: clone(s.sensors), lock: s.lock, fire: s.fire, color: s.color, devices: clone(s.devices), accessories: clone(s.accessories) } : {};
  return { ...clone(BASE_STATE), ...(first ? clone(first[1].state) : {}), ...keep, model: mid, product: pr ? pr.id : null, preset: null };
}
const NT_TEXT = { std: 'Wandgehäuse, vormontiert, T 400/500/600', flat: 'zerlegt geliefert, T 500', '3part': 'Mittelteil schwenkbar, T 500 + 150', mini: 'Standgehäuse 18 HE, T 600', slim: '4 oder 6 HE, 245/350 mm Wandaufbau' };
const STEP_RENDER = {};
const STEP_AFTER = {};
STEP_RENDER.model = () => {
  const s = App.state;
  // Gewähltes Modell als ruhige Karte mit dem echten Produktfoto; gewechselt wird über die Produktwelt (Einblendung von links) –
  // früher standen hier alle sechs Modelle untereinander und machten den ersten Abschnitt sehr lang
  // Im Bearbeiten-Modus gewähltes Produktbild vor allem anderen; echte Daten: Bild aus ANTEROS, sobald vorhanden
  const P = productOf(s), eigen = P && P.definition.anordnung && P.definition.anordnung.produktbild;
  const photo = eigen || (nurAnteros(s) && P && P.image) || productPhotos({ rackModel: s.model })[0];
  let html = grp('Produkt', productName(s), `<div class="cur-model"><span class="cm-img"><img src="${esc(photo || (P && P.image) || modelImg(s.model))}" alt="" onerror="this.src='${esc(modelImg(s.model))}'"></span>
      <span class="cm-b"><span class="cm-t">${esc(productName(s))}${P && P.draft ? ' <small style="color:var(--warn)">Entwurf</small>' : ''}</span><span class="cm-d">${esc((P && P.line) || MODELS[s.model].line)}</span>
      <button class="btn ghost sm" type="button" data-act="changeModel">${icon('grid', 's')} Modell wechseln</button></span>
      <button class="ib" data-info="model:${s.model}" aria-label="Mehr Informationen über ${esc(productName(s))}">${icon('info', 's')}</button></div>`);
  if (s.model === 'px') {
    const cur = pxKind(s), img = { network: 'glass', backwall: 'wall', server: 'perf' };
    html += grp('Ausführung', PX_KINDS[cur].name, tiles(Object.entries(PX_KINDS).map(([k, v]) => ({ patch: { doorFront: v.doorFront, doorRear: v.doorRear }, t: esc(v.name), d: esc(v.d), img: optImg('pxType', img[k]), checked: cur === k }))));
  }
  if (s.model === 'is1colo') html += grp('Abteile', `${s.compartments} Abteile`, tiles([2, 3].map(n => ({ patch: { compartments: n }, t: `${n} Abteile`, d: n === 2 ? '20 bis 23 HE je Abteil' : '13 bis 15 HE je Abteil', img: optImg('type', 'colo' + n), checked: s.compartments === n }))));
  if (s.model === 'nt') {
    const V = SERIES.nt.variants;
    html += grp('Ausführung', V[s.ntVariant].name, tiles(allowedNt(s, Object.keys(V), 'variant').map(k => ({ patch: { ntVariant: k }, t: esc(V[k].name.replace('NT Box ', '').replace('NT ', '')), d: esc(NT_TEXT[k]), img: optImg('ntVariant', k), checked: s.ntVariant === k }))));
  }
  return html;
};

/* ---------- Schritt 2: Maße ---------- */
STEP_RENDER.size = () => {
  const s = App.state, S = SERIES[s.series];
  let html = '', adv = '';
  if (s.series === 'nt') {
    const V = S.variants[s.ntVariant], hes = V.hes || S.hes;
    html += grp('Höheneinheiten', `${s.he} HE`, chips(hes.map(h => ({ t: `${h} HE`, s: s.ntVariant === 'slim' ? `B ${fmtNum(600)} × T ${fmtNum(V.widthByHe[h])}` : `${fmtNum(typeof V.heightMm === 'number' ? V.heightMm : (S.heightMm[h] || 0))} mm`, patch: { he: h }, on: s.he === h, label: `${h} HE` }))));
    if (V.depths.length > 1) html += grp('Tiefe', `${fmtNum(s.depth)} mm`, chips(V.depths.map(d => ({ t: fmtNum(d), s: 'mm', patch: { depth: d }, on: s.depth === d, label: `Tiefe ${fmtNum(d)} mm` }))));
    if (s.ntVariant === 'slim') html += `<p class="hint">Die Slimline hängt mit der 600 × 600 mm großen Rückseite an der Wand; die 19"-Ebene steht senkrecht hinter der seitlichen Glastür. Aufbautiefe <b>245 mm (4 HE)</b> bzw. <b>350 mm (6 HE)</b>.</p>`;
  } else {
    const pv = portfolioValues(s), withPlinth = s.model === 'is1network' || s.model === 'is1ip54';
    html += grp('Breite', `${fmtNum(s.width)} mm`, chips(pv.widths.map(w => ({ t: fmtNum(w), s: 'mm', patch: { width: w }, on: s.width === w, label: `Breite ${fmtNum(w)} mm` }))) + (s.width === 700 ? `<p class="hint">Bei 700 mm Breite sind die 19"-Lochwinkel asymmetrisch rechts angeordnet.</p>` : ''));
    html += grp('Höhe', `${s.he} HE · ${fmtNum(rackHeightMm(s) + (withPlinth ? 100 : 0))} mm`, chips(pv.hes.map(h => ({ t: `${h} HE`, s: `${fmtNum(S.heightMm[h] + (withPlinth ? 100 : 0))} mm`, patch: { he: h }, on: s.he === h, label: `Höhe ${h} HE` }))) + (withPlinth ? `<p class="hint">Höhe einschließlich Sockel H 100 (Serienausstattung).</p>` : ''));
    html += grp('Tiefe', `${fmtNum(s.depth)} mm`, chips(pv.depths.map(d => ({ t: fmtNum(d), s: 'mm', patch: { depth: d }, on: s.depth === d, label: `Tiefe ${fmtNum(d)} mm` }))));
    // 19"-Ebene: zwei einrastende Schieberegler statt Knopfreihen – Fachwissen, daher unter „Weitere Optionen“
    const opts = frontSpaceOptions(s), gaps = planeGapOptions(s).slice().sort((a, b) => a - b);
    // Echte Daten: die 19"-Ebene ist kein Artikel in ANTEROS
    if (opts.length > 1 && !nurAnteros(s)) adv += grp('19"-Ebene', `vorne ${s.frontSpace} mm · hinten ${rearSpace(s)} mm`,
      `<div class="snap-row"><div class="snap-l"><b>Abstand zur Front</b><span>Rangierraum vorne</span></div>${snap(opts.map(v => ({ t: `${v}`, patch: { frontSpace: v }, on: s.frontSpace === v, label: `Rangierraum ${v} mm` })), 'mm', 'Abstand der 19"-Ebene zur Front')}</div>`
      + (gaps.length > 1 && s.planes !== 1 ? `<div class="snap-row"><div class="snap-l"><b>Ebenenabstand</b><span>vordere zu hinterer Ebene</span></div>${snap(gaps.map(g => ({ t: `${g}`, patch: { planeGap: g }, on: planeGap(s) === g, label: `Ebenenabstand ${g} mm` })), 'mm', 'Ebenenabstand')}</div>` : ''), 'ebene');
  }
  html += grp('Farbe', `${COLORS[s.color].ral} ${COLORS[s.color].name}`, `<div class="swatches">${S.colors.map(c => { const on = s.color === c, { r, attrs } = feasAttr({ color: c }, `${COLORS[c].ral} ${COLORS[c].name}`, on); return `<div class="swatch ${r.st}" role="radio" ${attrs} aria-pressed="${on}" title="${esc(`${COLORS[c].ral} ${COLORS[c].name}`)}"><i style="background-color:${COLORS[c].hex}"></i><span>${COLORS[c].name}</span><small>${COLORS[c].ral}</small></div>`; }).join('')}</div>${S.colors.length === 1 ? `<p class="hint">${esc(MODELS[s.model].name)} gibt es in ${COLORS[S.colors[0]].ral} ${COLORS[S.colors[0]].name}.</p>` : ''}`);
  // Echte Daten: mehrere Schränke nur, wenn ANTEROS den Anreihsatz für diesen Schrank führt
  if (S.bayable && (!nurAnteros(s) || anterosOption(s, { racksPerRow: 2, sides: 'bay' }))) {
    adv += grp('Anzahl und Anordnung', `${s.racksPerRow * s.rows} ${s.racksPerRow * s.rows === 1 ? 'Schrank' : 'Schränke'}`, `<div class="row"><div class="l"><div class="t">Schränke je Reihe</div><div class="d">Verbindung mit Anreihsatz 506790200</div></div>${stepper('racksPerRow', s.racksPerRow, 1, 8)}</div>
      <div class="row"><div class="l"><div class="t">Reihen</div><div class="d">Zwei Reihen bilden einen Gang (Kalt- oder Warmgang)</div></div>${chips([{ t: '1', patch: { rows: 1 }, on: s.rows === 1, label: '1 Reihe' }, { t: '2', patch: { rows: 2 }, on: s.rows === 2, label: '2 Reihen' }])}</div>
      ${s.rows === 2 ? `<div class="row"><div class="l"><div class="t">Gangbreite</div></div>${chips([1000, 1200, 1800].map(a => ({ t: fmtNum(a), s: 'mm', patch: { aisleWidth: a }, on: s.aisleWidth === a, label: `Gangbreite ${fmtNum(a)} mm` })))}</div>` : ''}`);
  }
  // Kennwerte (Bestellnummer, Außenmaß, Traglast …) stehen in Zusammenfassung, PDF und „Technische Daten“ – nicht in der Auswahl
  return html + more('size', adv);
};

/* ---------- Schritt 3: Türen & Dach ---------- */
STEP_RENDER.doors = () => {
  const s = App.state, S = SERIES[s.series];
  if (s.series === 'nt') {
    if (s.ntVariant === 'mini') return grp('Fronttür', s.doorFront === 'perf' ? 'Stahltür perforiert' : 'Glastür', tiles(['glass', 'perf'].map(k => ({ patch: { doorFront: k }, t: k === 'glass' ? 'Glastür' : 'Stahltür perforiert', d: k === 'glass' ? 'Einscheibensicherheitsglas 4 mm' : 'passiv belüftet', img: optImg('doorFront', k), checked: s.doorFront === k }))));
    return grp('Fronttür', 'Glastür', `<dl class="kv"><dt>Tür</dt><dd>Glastür, Einscheibensicherheitsglas 4 mm</dd><dt>Verschluss</dt><dd>Vorreiber mit Schließung EK333</dd><dt>Öffnungswinkel</dt><dd>110°</dd></dl>`)
      + (s.ntVariant === 'slim' ? callout('info', 'Glastür seitlich; Front und rechte Seite deckt eine abnehmbare, passiv belüftete Winkeltür mit Schloss ab.') : s.ntVariant === '3part' ? callout('info', 'Mittelteil (500 mm) schwenkbar; das 150 mm tiefe Wandteil ist perforiert und mit Doppelbartschloss gesichert.') : '');
  }
  const doorName = k => ({ perf: 'passiv belüftet', glass: 'Sichttür', steel: 'geschlossen', backwall: 'Rückwand verschraubt' }[k]);
  const e = portfolioEntry(s), dblPossible = portfolioFor(s).some(x => x.dbl);
  // Türen sind je Modell fest: kurz als Serienausstattung nennen statt einer Tabelle mit Glasstärken und Winkeln
  const std = `<p class="std-note">${icon('check', 's')}<span>Serienmäßig – vorne ${esc(doorName(s.doorFront))}, hinten ${esc(s.cooling === 'backCooler' ? 'BackCooler' : doorName(s.doorRear))}.</span></p>`;
  let html = '', adv = '';
  if (dblPossible) {
    const lbl = s.series === 'px' ? ['Rücktür einflügelig', 'Rücktür zweiflügelig'] : ['Einflügelig', 'Zweiflügelig'];
    html += grp(s.series === 'px' ? 'Rücktür' : 'Türteilung', s.doorStyle === 'double' ? 'zweiflügelig' : 'einflügelig', rows([{ patch: { doorStyle: 'single' }, t: lbl[0], d: '', info: 'doorStyle:single', checked: s.doorStyle !== 'double' }, { patch: { doorStyle: 'double' }, t: lbl[1], d: 'halber Schwenkradius – für schmale Gänge', info: 'doorStyle:double', checked: s.doorStyle === 'double' }]));
  }
  if (s.series === 'px' && s.doorRear === 'backwall') adv += grp('19"-Ebenen', s.planes === 1 ? '1 Ebene' : '2 Ebenen', chips([{ t: '2 Ebenen', s: '4 Lochwinkel', patch: { planes: 2 }, on: s.planes !== 1 }, { t: '1 Ebene', s: '2 Lochwinkel', patch: { planes: 1 }, on: s.planes === 1 }]));
  if (s.model === 'is1server') html += grp('Dach', ROOF_NAMES[s.roof], tiles(['entry', 'closed', 'closedRaised'].map(k => ({ patch: { roof: k }, t: ROOF_NAMES[k], d: { entry: 'Serienausstattung', closed: 'Dach geschlossen IP54', closedRaised: 'mit Distanzbolzen, IP10' }[k], img: optImg('roof', k), info: `roof:${k}`, checked: s.roof === k }))));
  return std + html + more('doors', adv);
};

/* ---------- Schritt 4: Aufstellung ---------- */
STEP_RENDER.setup = () => {
  const s = App.state, m = metrics(s), bases = baseOptions(s);
  let html;
  if (bases.length === 1) html = `<p class="std-note">${icon('check', 's')}<span>Serienmäßig: ${esc(BASES[bases[0]].name)}.</span></p>`;
  else html = grp('Aufstellung', BASES[s.base].name, tiles(bases.map(k => ({ patch: { base: k }, t: esc(k === 'plinth' && s.series === 'px' ? 'PX Sockel H 100' : BASES[k].name), d: esc(k === 'plinth' && s.series === 'px' ? '2 Blenden geschlossen, 2 perforiert' : BASES[k].sub), img: optImg('base', k), info: `base:${k}`, checked: s.base === k }))));
  let adv = s.base === 'castors' ? meter('Gesamtgewicht je Rack (Schrank geschätzt)', m.totalKg, 300, 'kg') : '';
  if (s.series !== 'nt') {
    const e = portfolioEntry(s), multi = s.racksPerRow * s.rows > 1;
    const opts = [{ patch: { sides: 'closed' }, t: 'Beidseitig', d: SERIES[s.series].sidesSplitRule ? 'ab 1.800 mm Höhe und 1.000 mm Tiefe vertikal geteilt' : 'innenliegend, verschraubt', checked: s.sides === 'closed' }];
    if (SERIES[s.series].bayable) opts.push({ patch: { sides: 'bay' }, t: 'Angereiht', d: multi ? (e && e.open ? 'Seitenwände nur an den Reihenenden' : 'mit Anreihsatz verbunden') : 'ab zwei Schränken je Reihe', checked: s.sides === 'bay' });
    if ((e && e.open) || anterosSeiten(s).includes('none')) opts.push({ patch: { sides: 'none' }, t: 'Ohne', d: 'Schrank ohne Seitenwände (Katalogausführung)', checked: s.sides === 'none' });
    // Echte Daten: beidseitig nur, wenn es die Ausführung mit Seitenwänden als Artikel gibt
    if (nurAnteros(s) && !anterosSeiten(s).includes('closed')) opts.shift();
    html += grp('Seitenwände', SIDES_NAMES[s.sides], rows(opts));
  }
  adv += grp('Zuladung', `${fmtNum(m.devKg)} kg`, meter('Einbauten / Belastbarkeit', m.devKg, m.loadKg || 1, 'kg'), 'gewicht');
  return html + more('setup', adv);
};

/* ---------- Schritt 5: Klima ---------- */
const coolNote = k => ['roof2', 'roof4', 'roof6', 'filter', 'filterL', 'ntFan'].includes(k) ? ' (rechnerisch)' : '';
STEP_RENDER.climate = () => {
  const s = App.state, m = metrics(s);
  const kpi = `<div class="kpi">${m.coolW == null ? callout('info', `Abwärme der Einbaugeräte: <b>${fmtKW(m.itW)}</b> je Schrank (${fmtNum(m.btu)} BTU/h) – sie wird an den Raum abgegeben und muss von der Raumklimatisierung abgeführt werden.`) : `${meter(`Wärmelast / Kühlleistung${coolNote(s.cooling)}`, m.itW, Math.max(1, m.coolW), 'kW', v => fmtNum(v / 1000, 2))}<p class="hint">Wärmelast der Einbaugeräte: <b>${fmtKW(m.itW)}</b> (${fmtNum(m.btu)} BTU/h).${coolNote(s.cooling) ? ' Lüfterleistung aus dem Luftvolumenstrom bei ΔT = 10 K berechnet.' : ''}</p>`}</div>`;
  const list = coolingOptions(s);
  let html = '', adv = grp('Wärmelast', fmtKW(m.itW), kpi, 'waerme');
  if (s.model === 'is1network') html += grp('Belüftung', s.cooling === 'roof2' ? 'Aktivlüfter im Dach' : 'ohne Lüfter', rows([{ patch: { cooling: 'passive' }, t: 'Ohne Lüfter', d: 'Netzwerkrack IS-1 ohne Belüftung', checked: s.cooling !== 'roof2' }, { patch: { cooling: 'roof2' }, t: '2 Aktivlüfter im Dach', d: 'Netzwerkrack IS-1 belüftet, Lüfter mit Anschlusskabel', checked: s.cooling === 'roof2' }]));
  else if (list.length > 1) html += grp('Kühlkonzept', COOLING[s.cooling].name, tiles(list.map(k => { const nk = normalize(Object.assign(clone(s), { cooling: k })), cap = nk.cooling === k ? coolingCapacityW(nk) : null; return { patch: { cooling: k }, t: esc(COOLING[k].name), d: cap ? `${coolNote(k) ? '≈' : 'bis'} ${fmtKW(cap)}${coolNote(k)}` : esc(k === 'passive' ? 'Raumklimatisierung' : COOLING[k].sub.split(' · ')[0]), img: optImg('cooling', k), info: `cooling:${k}`, checked: s.cooling === k }; })));
  else html += grp('Kühlkonzept', COOLING[s.cooling].name, `<p class="hint" style="margin:0">${esc(DESC['cooling:passive'])}</p>`);
  if (s.cooling === 'sideCooler') html += grp('SideCooler-Modell', SIDECOOLERS[s.sideCooler].name, rows(Object.entries(SIDECOOLERS).map(([k, v]) => ({ patch: { sideCooler: k }, t: esc(v.name), d: v.dx ? 'Kältemittel R410A/R32, mit Außeneinheit' : v.hpc ? 'Kaltwasser, Höhe 2.200 mm, Tiefe 1.200 mm' : 'Kaltwasser oder Wasser-Glykol', checked: s.sideCooler === k }))));
  if (s.cooling === 'backCooler') html += grp('Inside Ventilation-Unit', s.backCoolerIVU ? 'mit IVU' : 'ohne', rows([{ patch: { backCoolerIVU: !s.backCoolerIVU }, t: 'Inside Ventilation-Unit', d: '4 EC-Axialventilatoren innen am BackCooler, max. 4.500 m³/h', checked: s.backCoolerIVU }], { multi: true }));
  if (s.model === 'is1server' || s.model === 'is1colo') {
    adv += grp('Gangeinhausung', { none: 'ohne', cold: 'Kaltgang', hot: 'Warmgang' }[s.containment], chips([{ t: 'Ohne', patch: { containment: 'none' }, on: s.containment === 'none' }, { t: 'Kaltgang', patch: { containment: 'cold' }, on: s.containment === 'cold', label: 'Kaltgangeinhausung' }, { t: 'Warmgang', patch: { containment: 'hot' }, on: s.containment === 'hot', label: 'Warmgangeinhausung' }]) + (s.containment === 'none' ? `<p class="hint">Setzt zwei Reihen mit je mindestens zwei Schränken und eine Tiefe ab 1.000 mm voraus – nötige Änderungen werden beim Auswählen angezeigt.</p>` : ''));
    if (s.containment !== 'none') adv += grp('Gangtüren', AISLE_NAMES[s.aisleDoor], rows(Object.entries(AISLE_NAMES).map(([k, t]) => ({ patch: { aisleDoor: k }, t, d: AISLE_DETAIL[k], checked: s.aisleDoor === k }))));
  }
  return html + more('climate', adv);
};

/* ---------- Schritt 6: Energie ---------- */
STEP_RENDER.power = () => {
  const s = App.state, m = metrics(s), pp = pduProduct(s);
  const psus = s.devices.reduce((a, d) => a + (DEVICES[d.type].psu || 0), 0);
  const outlets = pp ? pduOutletTotal(pp) * s.pdu.count : 0;
  const kpi = `<div class="kpi">${pp ? meter(s.pdu.count === 2 ? 'Last je Einspeisung (A/B)' : 'Last / Nennleistung PDU', m.itW, pp.pdu.kw * 1000 * 0.8, 'kW', v => fmtNum(v / 1000, 2)) + meter('Belegte Abgänge', psus, Math.max(1, outlets), '') : callout('info', 'Ohne PDU erfolgt die Stromverteilung bauseits.')}</div>`;
  const classes = s.series === 'nt' ? ['none', 'B'] : Object.keys(PDU_CLASSES).filter(k => k === 'none' || pduCandidates(s, k).length);
  let html = '', adv = pp ? grp('Auslastung', `${fmtKW(m.itW)} Last`, kpi, 'last') : '';
  html += grp('PDU-Klasse', PDU_CLASSES[s.pdu.cls].name, rows(classes.map(k => ({ patch: { pdu: { ...s.pdu, cls: k, id: null } }, t: esc(PDU_CLASSES[k].name), d: esc(PDU_CLASSES[k].sub), checked: s.pdu.cls === k }))));
  if (s.pdu.cls !== 'none' && s.series !== 'nt') html += grp('Einspeisung', s.pdu.count === 2 ? 'redundant A/B' : 'einfach', chips([{ t: '1 PDU', patch: { pdu: { ...s.pdu, count: 1 } }, on: s.pdu.count === 1 }, { t: '2 PDUs (A/B)', patch: { pdu: { ...s.pdu, count: 2 } }, on: s.pdu.count === 2, label: 'Redundante A/B-Einspeisung' }]));
  if (s.pdu.cls !== 'none') {
    const cand = pduCandidates(s);
    adv += grp('PDU-Modell', `${cand.length} passende Artikel`, rows(cand.map(p => {
      const o = [p.pdu.c13 && `${p.pdu.c13} × C13`, p.pdu.c19 && `${p.pdu.c19} × C19`, p.pdu.sch && `${p.pdu.sch} × Schuko`].filter(Boolean).join(' · ');
      return { patch: { pdu: { ...s.pdu, id: p.id } }, t: esc(p.name), d: `<span class="num">${esc(p.id)}</span> · ${o} · ${p.pdu.mount === '0U' ? `vertikal, ${fmtNum(p.pdu.len)} mm` : '19", 1 HE'} · ${fmtNum(p.pdu.kw, 1)} kW`, checked: s.pdu.id === p.id };
    })), 'pdumodell');
  }
  return html + more('power', adv);
};

/* ---------- Schritt 7: Sicherheit ---------- */
STEP_RENDER.security = () => {
  const s = App.state, nt = s.series === 'nt';
  const locks = nt ? ['std', 'cyl'] : s.series === 'px' ? ['std', 'cyl', 'eStandalone'] : Object.keys(LOCKS);
  let html = grp('Schließsystem', LOCKS[s.lock].name, tiles(locks.map(k => ({ patch: { lock: k }, t: esc(nt && k === 'std' ? 'Vorreiber mit EK333 (Serie)' : nt && k === 'cyl' ? 'Griff für Profilhalbzylinder' : LOCKS[k].name), d: esc(nt && k === 'cyl' ? 'Bestell-Nr. 7100010, Zylinder bauseits' : nt && k === 'std' ? 'Serienausstattung' : LOCKS[k].sub), img: optImg('lock', k), info: nt ? null : `lock:${k}`, checked: s.lock === k }))) + (s.lock === 'eWired' || s.lock === 'eWireless' ? `<p class="hint">Mit ${s.lock === 'eWired' ? 'Access Unit Wired (je 2 Griffe)' : 'Access Unit Wireless'} und Control Unit; Verwaltung über die e-lock Software.</p>` : ''));
  let adv = '';
  if (!nt) {
    html += grp('Monitoring', RMS_UNITS[s.rms].name, rows(Object.entries(RMS_UNITS).map(([k, v]) => ({ patch: { rms: k, sensors: k === 'none' ? {} : (Object.keys(s.sensors).length ? s.sensors : { temp: 2, door: 2 }) }, t: esc(v.name), d: esc(v.sub || 'Überwachung bauseits oder nicht erforderlich'), info: k !== 'none' ? `rms:${k}` : null, checked: s.rms === k }))));
    if (s.rms !== 'none') {
      const ports = s.rms === 'rms842' ? 8 : 4, used = Object.values(s.sensors).reduce((a, b) => a + b, 0);
      adv += grp('Sensoren', `${used} von ${ports} Sensoreingängen${used > ports ? ' + Erweiterung' : ''}`, Object.entries(SENSORS).map(([k, v]) => `<div class="row"><div class="l"><div class="t">${esc(v.name)}</div><div class="d"><span class="num">${v.art}</span> · ${esc(v.sub)}</div></div>${stepper('sensors.' + k, s.sensors[k] || 0, 0, 16)}</div>`).join('') + (used > ports ? `<p class="hint">Mehr Sensoren als Eingänge: Die RMS extension unit (7808100) wird ergänzt.</p>` : ''));
    }
    html += grp('Brandschutz', { none: 'ohne', fire1: 'Früherkennung', fire: 'Früherkennung mit Löschung' }[s.fire], rows([['none', 'Ohne', 'bauseitige Raumlösung'], ['fire1', 'TITANUS RACK·SENS (1 HE)', 'Ansaugrauchmelder zur Brandfrüherkennung'], ['fire', 'TITANUS RACK·SENS (2 HE)', 'Brandfrüherkennung mit integrierter Löschung']].map(([k, t, d]) => ({ patch: { fire: k }, t, d, info: k !== 'none' ? `fire:${k}` : null, checked: s.fire === k }))));
  }
  return html + more('security', adv);
};
