/* =====================================================================
   Mitarbeiterbereich – Konfigurations-Studio: Editor
   ---------------------------------------------------------------------
   Inhalt
     1. Laden, Zustand (Arbeitsstand, Testauswahl, Auswahl), Rückgängig/Wiederholen
     2. Rahmen: Kopfzeile (Name, Speicherstand, Verlauf, KI & Code, Prüfen, Übernehmen), drei Spalten
     3. Links: Bauteile (erkannt und gruppiert), Bibliothek (Drag & Drop), Größen & Merkmale, Prüfen
     4. Mitte: 3D-Ansicht (studio-viewport.js) mit Werkzeugleiste und „Konfiguration testen“
     5. Rechts: Inspektor des gewählten Bauteils – Maße & Lage je Achse mit Beziehungen (einrasten/lösen),
        Raster, Bewegung, Sichtbarkeit (Regel), Oberfläche
     6. Änderungen als Schritte (rückgängig machbar), automatisch speichern, Stände sichern (Verlauf)
     7. Tastenkürzel: Entf, ⌘Z/⌘⇧Z, ⌘D, ⌘S, Pfeile (1 mm, ⇧ 10 mm), Bild↑/↓ (Höhe), F (fokussieren), H (ausblenden), Esc

   Speichern: Jede Änderung landet nach kurzer Pause automatisch im Arbeitsstand; der Server legt höchstens
   alle 15 Minuten einen Zwischenstand im Verlauf an. „Stand sichern“ legt sofort einen benannten Stand an.
   ===================================================================== */
import { app, go, fail, esc, icon, api, toast, $, $$ } from './app.js';
import { confirmDialog, promptDialog, relTime, errHtml, errText, debounce } from '../ui.js';
import { evaluate, charById, defaultOf } from '/shared/engine.js';
import { solveStudio, studioIssues, studioCharacteristics, axisMode, parseExpr, exprRefs, parseRef, isRelation, describeSpec, sideName, axisName, snapTargets, roleOf, ROLES, AXES, SHAPES, FINISHES,
  uniqueId, renamePart, dependents, freezeReferences, fmt } from '/shared/studio-model.js';
import { LIBRARY, LIBRARY_GROUPS, libraryById, placePart } from '/shared/studio-library.js';
import { RAL_COLORS } from '/shared/builders-meta.js';
import { TEXTURES } from '/shared/surface-library.js';
import { createStudioViewport, shiftExpr, axisLock } from './studio-viewport.js';
import { openHistory, openAi, openTransfer, openRelations, openCharacteristic } from './studio-dialogs.js';
import { originalInfo, recognizeOriginal, toggleOriginal } from './studio-original.js';

const ROLE_ICON = { seitenwand: 'layers', boden: 'minus', deckel: 'minus', fachboden: 'minus', rueckwand: 'grid', trennwand: 'layers', tuer: 'door', klappe: 'door', schublade: 'box', blende: 'box', kleiderstange: 'ruler', sockel: 'box', fuss: 'box', griff: 'link', haken: 'link', platte: 'minus', rahmen: 'grid', sonstiges: 'cube' };
const FINISH_NAME = { pulver: 'Pulverbeschichtet (RAL)', verzinkt: 'Stahl verzinkt', edelstahl: 'Edelstahl', chrom: 'Chrom', alu: 'Aluminium', holz: 'Holz / Dekor', glas: 'Glas', kunststoff: 'Kunststoff', gummi: 'Gummi', lochblech: 'Lochblech' };
const SHAPE_NAME = { box: 'Quader / Platte', rod: 'Stange / Rohr', handle: 'Bügelgriff' };
const MODES = [['min+max', 'Seiten (links & rechts)'], ['min+size', 'links + Maß'], ['max+size', 'rechts + Maß'], ['center+size', 'Mitte + Maß']];
const modeName = (axis, m) => m.replace('min', sideName(axis, 'min')).replace('max', sideName(axis, 'max')).replace('center', 'Mitte').replace('size', 'Maß').replace('+', ' + ');
const prefs = (() => { try { return { snap: true, grid: 5, tab: 'teile', ...JSON.parse(localStorage.getItem('studio-prefs') || '{}') }; } catch { return { snap: true, grid: 5, tab: 'teile' }; } })();
const keepPrefs = () => { try { localStorage.setItem('studio-prefs', JSON.stringify(prefs)); } catch { /* nur Komfort */ } };
const clone = o => JSON.parse(JSON.stringify(o));
const num = v => { const t = String(v ?? '').trim().replace(/^(-?\d+),(\d+)$/, '$1.$2'); return t; };

/** @type {any} */ let S = null;

/* ---------------------------------------------------------------------
   1. Laden
   --------------------------------------------------------------------- */
export async function render(el, params) {
  const r = await api(`/api/intern/studio/${encodeURIComponent(params.id)}`);
  S = { el, id: r.projekt.id, projekt: r.projekt, def: r.definition, revision: r.revision, versions: r.versionen, canEdit: r.darfBearbeiten && r.projekt.status === 'aktiv',
    test: {}, overrides: {}, sel: null, undo: [], redo: [], dirty: false, saving: null, saveState: 'ok', showHidden: false, viewVersion: null, filter: '', checkResult: null };
  try { S.test = JSON.parse(localStorage.getItem('studio-test-' + S.id) || '{}'); } catch { S.test = {}; }
  el.classList.add('studio-page');
  el.innerHTML = layout();
  if (S.def.model?.type === 'studio') ensureModel();
  solve();
  S.viewport = createStudioViewport($('#stView', el), {
    model: () => S.view.def.model, def: () => S.view.def, solved: () => S.view.solved, ctx: () => ({ definition: S.def, values: S.values, overrides: S.overrides }),
    snap: () => prefs.snap, grid: () => Number(prefs.grid) || 0, tool: () => 'move',
    onSelect: sel => select(sel), onPreview: preview, onCommit: commit, onCancel: () => paintView(),
    onDrop: (id, hit) => insert(id, hit), ghost: ghostFor,
  });
  wire();
  paintAll();
  app.cleanup = () => { flushSave(); S.viewport?.dispose(); el.classList.remove('studio-page'); document.removeEventListener('keydown', onKey); S = null; };
  document.addEventListener('keydown', onKey);
  if (r.befunde?.some(b => b.level === 'fehler')) toast(`${r.befunde.filter(b => b.level === 'fehler').length} offene Punkte – siehe „Prüfen“.`, { kind: 'err', ms: 6000 });
}
function ensureModel() { const m = S.def.model; m.params ||= []; m.parts ||= []; m.version ||= 1; }
/** Testauswahl durch die Regel-Engine (nur zulässige Kombinationen), dann Rechenwerk */
function solve() {
  const def = S.def, m = def.model;
  try { S.values = { ...S.test, ...evaluate(def, S.test).values }; } catch { S.values = { ...S.test }; }
  S.solved = m?.type === 'studio' ? solveStudio(m, { definition: def, values: S.values, overrides: S.overrides }) : null;
  S.issues = m?.type === 'studio' ? [...studioIssues(m, def), ...S.solved.issues].filter((x, i, a) => a.findIndex(y => y.message === x.message) === i) : [];
  S.view = { def, solved: S.solved };
}

/* ---------------------------------------------------------------------
   2. Rahmen
   --------------------------------------------------------------------- */
function layout() {
  const ro = !S.canEdit;
  return `<div class="studio${ro ? ' readonly' : ''}">
    <header class="st-head">
      <a class="btn quiet sm" href="/intern/studio" title="Zur Studio-Übersicht">${icon('arrowL', 's')} Studio</a>
      <input class="st-name" id="stName" value="${esc(S.def.name || S.projekt.name)}" aria-label="Projektname" ${ro ? 'readonly' : ''}>
      <span class="st-save" id="stSave" aria-live="polite"></span>
      <div class="st-acts">
        <button class="btn quiet sm icon" id="stUndo" title="Rückgängig (⌘Z)">${icon('undo', 's')}</button><button class="btn quiet sm icon" id="stRedo" title="Wiederholen (⌘⇧Z)">${icon('redo', 's')}</button>
        <button class="btn ghost sm" id="stHist" title="Entwurfsverlauf: alle gesicherten Stände ansehen und wiederherstellen">${icon('clock', 's')} Verlauf <span class="cnt" id="stHistN"></span></button>
        <button class="btn ghost sm" id="stAi" title="Vorgefertigter KI-Prompt oder Code einfügen">${icon('wand', 's')} KI &amp; Code</button>
        <button class="btn ghost sm" id="stCheckAll" title="Alle Ausführungen durchrechnen">${icon('rules', 's')} Prüfen</button>
        ${ro ? '' : `<button class="btn ghost sm" id="stStand" title="Benannten Stand im Verlauf sichern (⌘S)">${icon('save', 's')} Stand sichern</button>
        <button class="btn primary sm" id="stOut">${icon('send', 's')} In Produkt übernehmen</button>`}
      </div>
    </header>
    <aside class="st-left">
      <div class="st-tabs" role="tablist">${[['teile', 'Bauteile'], ['bibliothek', 'Bibliothek'], ['groessen', 'Größen'], ['pruefen', 'Prüfen']].map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${prefs.tab === k}">${t}${k === 'pruefen' ? '<span class="cnt" id="stIssN"></span>' : ''}</button>`).join('')}</div>
      <div class="st-panel" id="stLeft"></div>
    </aside>
    <main class="st-main">
      <div class="st-tools" id="stTools"></div>
      <div class="st-view" id="stView"><div class="st-banner" id="stBanner" hidden></div></div>
      <div class="st-test" id="stTest"></div>
    </main>
    <aside class="st-right" id="stInsp"></aside>
  </div>`;
}
function wire() {
  const el = S.el;
  $('#stName', el).addEventListener('change', e => { const v = e.target.value.trim().slice(0, 120); if (v) change(() => { S.def.name = v; }, 'Name'); });
  $('#stUndo', el).onclick = undo; $('#stRedo', el).onclick = redo;
  $('#stHist', el).onclick = () => openHistory(api_());
  $('#stAi', el).onclick = () => openAi(api_());
  $('#stCheckAll', el).onclick = runCheck;
  $('#stStand', el)?.addEventListener('click', saveVersion);
  $('#stOut', el)?.addEventListener('click', () => openTransfer(api_()));
  $$('.st-tabs [data-tab]', el).forEach(b => b.onclick = () => { prefs.tab = b.dataset.tab; keepPrefs(); $$('.st-tabs [data-tab]', el).forEach(x => x.setAttribute('aria-selected', String(x === b))); paintLeft(); });
  $('#stLeft', el).addEventListener('click', onLeftClick);
  $('#stLeft', el).addEventListener('change', onLeftChange);
  $('#stLeft', el).addEventListener('input', e => { onFilterInput(e); onExprInput(e); });
  $('#stLeft', el).addEventListener('dragstart', e => { const t = e.target.closest?.('[data-lib]'); if (!t) return; e.dataTransfer.setData('application/x-studio-teil', t.dataset.lib); e.dataTransfer.effectAllowed = 'copy'; $('#stView', el).dataset.dragEntry = t.dataset.lib; });
  $('#stLeft', el).addEventListener('dragend', () => { delete $('#stView', el).dataset.dragEntry; });
  $('#stInsp', el).addEventListener('click', onInspClick);
  $('#stInsp', el).addEventListener('change', onInspChange);
  $('#stInsp', el).addEventListener('input', onExprInput);
  $('#stTools', el).addEventListener('click', onToolClick);
  $('#stTools', el).addEventListener('change', e => { if (e.target.dataset.act === 'grid') { prefs.grid = Number(e.target.value); keepPrefs(); } });
  $('#stTest', el).addEventListener('change', onTestChange);
  $('#stTest', el).addEventListener('click', e => { if (e.target.closest('[data-act="testReset"]')) { S.test = {}; S.overrides = {}; keepTest(); refresh(); } });
}
/** Schnittstelle für die Dialoge (studio-dialogs.js) */
function api_() {
  return { get S() { return S; }, change, refresh, save, select, solveOf: (def, values = S.values) => solveStudio(def.model, { definition: def, values }), showVersion, setTest: values => { S.test = { ...values }; S.overrides = {}; keepTest(); refresh(); },
    recognize: () => recognizeOriginal(api_()), applyDefinition, toastOk: msg => toast(msg, { kind: 'ok' }) };
}

/* ---------------------------------------------------------------------
   6. Änderungen, Rückgängig, Speichern
   --------------------------------------------------------------------- */
function change(mut, label = '', { select: nextSel, stand = '', notiz = '' } = {}) {
  if (!S.canEdit) { toast('Nur ansehen: Ihre Rolle darf nicht ändern (oder das Projekt ist archiviert).', { kind: 'err' }); return false; }
  const before = JSON.stringify(S.def);
  try { mut(S.def.model, S.def); } catch (e) { fail(e); S.def = JSON.parse(before); return false; }
  if (JSON.stringify(S.def) === before) return false;
  S.undo.push({ json: before, label, sel: S.sel }); if (S.undo.length > 200) S.undo.shift(); S.redo = [];
  if (nextSel !== undefined) S.sel = nextSel;
  if (S.sel && !S.def.model?.parts?.some(p => p.id === S.sel.id)) S.sel = null;
  refresh();
  markDirty(stand, notiz);
  return true;
}
function applyDefinition(def, label, stand = '', notiz = '') { return change(() => { S.def = def; }, label, { stand, notiz }); }
function undo() { const u = S.undo.pop(); if (!u) return; S.redo.push({ json: JSON.stringify(S.def), label: u.label, sel: S.sel }); S.def = JSON.parse(u.json); S.sel = u.sel; refresh(); markDirty(); toast(`Rückgängig: ${u.label || 'Änderung'}`); }
function redo() { const r = S.redo.pop(); if (!r) return; S.undo.push({ json: JSON.stringify(S.def), label: r.label, sel: S.sel }); S.def = JSON.parse(r.json); S.sel = r.sel; refresh(); markDirty(); toast(`Wiederholt: ${r.label || 'Änderung'}`); }
function refresh() { if (S.def.model?.type === 'studio') ensureModel(); solve(); paintAll(); }
const scheduleSave = debounce(() => save({ stand: 'automatisch' }), 1200);
let pendingStand = null;
function markDirty(stand = '', notiz = '') {
  S.dirty = true; paintSaveState('dirty');
  app.leaveGuard = async () => { await flushSave(); return true; };
  if (stand) { pendingStand = { stand, notiz }; save(pendingStand); pendingStand = null; } else scheduleSave();
}
async function flushSave() { if (S?.dirty && !S.saving) await save({ stand: 'automatisch' }); else if (S?.saving) await S.saving; }
async function save({ stand = '', notiz = '' } = {}) {
  if (!S || !S.canEdit) return;
  if (S.saving) { await S.saving; if (!S?.dirty && !stand) return; }
  const json = JSON.stringify(S.def), rev = S.revision;
  paintSaveState('saving');
  S.saving = (async () => {
    try {
      const r = await api(`/api/intern/studio/${encodeURIComponent(S.id)}`, { method: 'PUT', body: { definition: JSON.parse(json), expectedRevision: rev, stand, notiz } });
      if (!S) return;
      S.revision = r.revision;
      if (r.versionen) { S.versions = r.versionen; paintHistCount(); }
      if (JSON.stringify(S.def) === json) { S.dirty = false; app.leaveGuard = null; }
      paintSaveState('ok', r.stand ? `Stand ${r.stand} gesichert` : '');
      if (r.stand && stand !== 'automatisch') toast(`Stand ${r.stand} im Verlauf gesichert${notiz ? ` – „${notiz}“` : ''}.`, { kind: 'ok' });
      else if (r.stand) paintSaveState('ok', `Zwischenstand ${r.stand}`);
    } catch (e) {
      if (!S) return;
      paintSaveState('err');
      if (e.code === 'veraltet') conflict(e); else toast(errText(e), { kind: 'err', ms: 9000 });
    } finally { if (S) S.saving = null; }
  })();
  await S.saving;
  if (S?.dirty && JSON.stringify(S.def) !== json && !S.saving) scheduleSave();
}
async function conflict(e) {
  const keep = await confirmDialog({ title: 'Jemand hat das Projekt geändert', text: `${esc(e.message)} Ihr Stand ist noch hier im Browser. „Meinen Stand behalten“ sichert den Stand der anderen Person im Verlauf und speichert Ihren darüber.`, ok: 'Meinen Stand behalten', cancel: 'Neu laden' });
  if (!S) return;
  if (!keep) { S.dirty = false; app.leaveGuard = null; go(`/intern/studio/${encodeURIComponent(S.id)}`, { replace: true }); return; }
  try { const r = await api(`/api/intern/studio/${encodeURIComponent(S.id)}`); S.revision = r.revision; await save({ stand: 'manuell', notiz: 'Eigener Stand nach gleichzeitiger Änderung' }); } catch (x) { fail(x); }
}
async function saveVersion() {
  if (!S.canEdit) return;
  const note = await promptDialog({ title: 'Stand sichern', label: 'Was ist das für ein Stand? (optional)', help: 'Der Stand bleibt dauerhaft im Verlauf – auch Wochen später lässt er sich ansehen und wiederherstellen.', ok: 'Stand sichern' });
  if (note === null || note === undefined) return;
  await save({ stand: 'manuell', notiz: String(note).trim() });
}
function paintSaveState(state, text = '') {
  if (state) S.saveState = state;
  const el = $('#stSave', S.el); if (!el) return;
  el.dataset.state = S.saveState;
  el.textContent = S.saveState === 'saving' ? 'Speichert …' : S.saveState === 'dirty' ? 'Ungespeichert' : S.saveState === 'err' ? 'Nicht gespeichert – erneut versuchen' : (text || 'Gespeichert');
  el.onclick = S.saveState === 'err' ? () => save({ stand: 'automatisch' }) : null;
}
const keepTest = () => { try { localStorage.setItem('studio-test-' + S.id, JSON.stringify(S.test)); } catch { /* nur Komfort */ } };

/* ---------------------------------------------------------------------
   Auswahl, Ziehen (Vorschau/Übernahme), Einsetzen
   --------------------------------------------------------------------- */
function select(sel, { focus = false } = {}) {
  S.sel = sel && S.def.model?.parts?.some(p => p.id === sel.id) ? { id: sel.id, n: sel.n || 0 } : null;
  S.viewport.select(S.sel); paintInspector(); paintLeft();
  if (focus && S.sel) S.viewport.focus(S.sel.id, S.sel.n);
}
const part = id => S.def.model.parts.find(p => p.id === id);
function applyProposal(def, prop) {
  const p = def.model.parts.find(x => x.id === prop.partId);
  for (const [a, spec] of Object.entries(prop.specs || {})) p[a] = spec;
  return def;
}
function preview(prop) {
  const def = applyProposal(clone(S.def), prop), overrides = { ...S.overrides };
  if (prop.param) overrides[prop.param.id] = prop.param.value;
  const solved = solveStudio(def.model, { definition: def, values: S.values, overrides });
  S.view = { def, solved };
  S.viewport.render({ light: true, values: S.values, solved, showHidden: S.showHidden });
  paintDims(solved);
}
function commit(prop) {
  const p = prop.param;
  if (p?.merkmal) {
    // Größe kommt aus einem Merkmal: Testauswahl auf den passenden Wert setzen
    const ch = charById(S.def, p.merkmal);
    if (ch?.type === 'quantity') S.test[p.merkmal] = Math.max(ch.min ?? -Infinity, Math.min(ch.max ?? Infinity, Math.round(p.value / (ch.step || 1)) * (ch.step || 1)));
    else if (ch) {
      const vals = (ch.values || []).filter(v => Number.isFinite(Number(v.id))); const best = [...vals].sort((a, b) => Math.abs(Number(a.id) - p.value) - Math.abs(Number(b.id) - p.value))[0];
      if (best) S.test[p.merkmal] = best.id;
      // Gezogener Wert liegt zwischen/außerhalb der Werte: als neue Ausführung anbieten (z. B. Breite 1350 mm)
      const want = Math.round(p.value / 10) * 10;
      if (vals.length && !vals.some(v => Math.abs(Number(v.id) - want) < 1) && want > 0 && S.canEdit) {
        keepTest();
        toast(`„${ch.name}“ ist ein Merkmal mit festen Werten – Testauswahl auf ${S.test[p.merkmal]} gesetzt.`, { ms: 9000, action: `${want} mm als neuen Wert anlegen`, onAction: () => addCharValue(ch.id, want) });
        refresh(); return;
      }
    }
    keepTest(); toast(`„${ch?.name || p.merkmal}“ ist ein Merkmal – Testauswahl auf ${S.test[p.merkmal]} gesetzt. Feste Werte im Bereich „Größen“ ändern.`);
  }
  const changed = change(() => {
    applyProposal(S.def, prop);
    if (p && !p.merkmal) { const q = S.def.model.params.find(x => x.id === p.id); if (q) q.value = Math.round(p.value * 10) / 10; }
  }, prop.param && !Object.keys(prop.specs || {}).length ? `Größe ${p.id}` : `${part(prop.partId)?.name || prop.partId} ${Object.keys(prop.specs || {}).length ? 'verschoben/geändert' : ''}`);
  if (!changed) refresh();
}
/** Neuen Zahlenwert an ein Auswahlmerkmal hängen (sortiert) und gleich testen */
function addCharValue(id, value) {
  change((m, def) => {
    const ch = def.characteristics.find(c => c.id === id); if (!ch || (ch.values || []).some(v => String(v.id) === String(value))) return;
    ch.values = [...ch.values, { id: String(value), name: `${value} mm`, code: String(value).slice(0, 4) }].sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
  }, `Wert ${value} mm`);
  S.test[id] = String(value); keepTest(); refresh();
  toast(`Neue Ausführung ${value} mm angelegt. Artikelnummer und Preis dafür im Produkt-Assistenten ergänzen.`, { kind: 'ok', ms: 7000 });
}
function ghostFor(entryId, hit) {
  const entry = libraryById(entryId); if (!entry || S.def.model?.type !== 'studio') return null;
  const p = placePart(S.def.model, S.solved, entry, hit);
  const m = { ...S.def.model, parts: [...S.def.model.parts, p] };
  const s = solveStudio(m, { definition: S.def, values: S.values, overrides: S.overrides }), b = s.boxes.get(p.id);
  if (!b) return null;
  const rels = AXES.flatMap(a => ['min', 'max', 'center'].filter(k => p[a]?.[k] !== undefined && isRelation(p[a][k])).map(k => describeSpec(m, a, k, p[a][k]))).slice(0, 3);
  return { ...b, text: `${entry.name}${rels.length ? ' · rastet ein ' + rels.join(', ') : ''}` };
}
function insert(entryId, hit) {
  const entry = libraryById(entryId); if (!entry) return;
  if (S.def.model?.type !== 'studio') { toast('Zuerst ein Studio-Modell anlegen (siehe Hinweis in der Ansicht).', { kind: 'err' }); return; }
  const p = placePart(S.def.model, S.solved, entry, hit || { point: centerPoint(), normal: [0, 0, 1], partId: null });
  change(m => { m.parts.push(p); }, `${entry.name} eingesetzt`, { select: { id: p.id, n: 0 } });
  const rel = AXES.filter(a => ['min', 'max', 'center'].some(k => p[a]?.[k] !== undefined && isRelation(p[a][k])));
  toast(rel.length ? `${entry.name} eingesetzt – rastet ein (${rel.map(axisName).join(', ')}).` : `${entry.name} eingesetzt.`, { kind: 'ok' });
}
const centerPoint = () => { const b = S.solved?.bounds; return b ? b.min.map((v, k) => (v + b.max[k]) / 2) : [500, 900, 250]; };
function showVersion(v, def) {
  if (!def) { S.viewVersion = null; S.view = { def: S.def, solved: S.solved }; paintView(); paintBanner(); return; }
  S.viewVersion = v; S.sel = null;
  const solved = solveStudio(def.model, { definition: def, values: S.values });
  S.view = { def, solved }; S.viewport.select(null); paintInspector();
  S.viewport.render({ values: S.values, solved, showHidden: S.showHidden }); paintBanner(); paintDims(solved);
}

/* ---------------------------------------------------------------------
   Malen
   --------------------------------------------------------------------- */
function paintAll() { paintView(); paintTools(); paintTest(); paintLeft(); paintInspector(); paintBanner(); paintSaveState(); paintHistCount(); $('#stUndo', S.el).disabled = !S.undo.length; $('#stRedo', S.el).disabled = !S.redo.length; }
function paintView() {
  if (!S.viewport) return;
  S.view = S.viewVersion ? S.view : { def: S.def, solved: S.solved };
  if (S.def.model?.type !== 'studio') { S.viewport.clear(); return; }
  S.viewport.render({ values: S.values, solved: S.view.solved, overrides: S.overrides, showHidden: S.showHidden });
  S.viewport.select(S.viewVersion ? null : S.sel);
  paintDims(S.view.solved);
}
function paintHistCount() { const n = $('#stHistN', S.el); if (n) n.textContent = S.versions?.length || ''; const i = $('#stIssN', S.el); if (i) { const f = S.issues.filter(x => x.level === 'fehler').length; i.textContent = f || ''; i.hidden = !f; } }
function paintBanner() {
  const b = $('#stBanner', S.el); if (!b) return;
  if (S.viewVersion) {
    b.hidden = false; b.dataset.kind = 'version';
    b.innerHTML = `${icon('clock', 's')}<span>Ansicht von <b>Stand ${S.viewVersion}</b> – nur ansehen.</span>${S.canEdit ? `<button class="btn primary sm" data-act="restoreShown">Diesen Stand wiederherstellen</button>` : ''}<button class="btn ghost sm" data-act="backToCurrent">Zurück zum aktuellen Stand</button>`;
    b.querySelector('[data-act="backToCurrent"]').onclick = () => showVersion(null);
    b.querySelector('[data-act="restoreShown"]')?.addEventListener('click', () => openHistory(api_(), { restore: S.viewVersion }));
    return;
  }
  if (S.def.model?.type !== 'studio') {
    const info = originalInfo(S.def);
    b.hidden = false; b.dataset.kind = 'start';
    b.innerHTML = `<div><b>Noch kein Studio-Modell</b><p class="small muted">${esc(info.text)}</p><div class="st-banner-acts">
      ${info.canRecognize ? `<button class="btn primary sm" data-act="recognize">${icon('wand', 's')} Bauteile aus dem 3D-Modell erkennen</button>` : ''}
      <button class="btn ghost sm" data-act="startEmpty">${icon('plus', 's')} Leer beginnen</button></div></div>`;
    b.querySelector('[data-act="recognize"]')?.addEventListener('click', () => recognizeOriginal(api_()));
    b.querySelector('[data-act="startEmpty"]').onclick = () => change((m, def) => { def.modelAlternatives = { ...(def.modelAlternatives || {}), ...(def.model?.type && def.model.type !== 'none' ? { [def.model.type]: def.model } : {}) }; def.model = { type: 'studio', version: 1, params: [{ id: 'breite', name: 'Breite', value: 1000, unit: 'mm' }, { id: 'hoehe', name: 'Höhe', value: 1800, unit: 'mm' }, { id: 'tiefe', name: 'Tiefe', value: 500, unit: 'mm' }, { id: 'staerke', name: 'Materialstärke', value: 19, unit: 'mm' }], parts: [] }; }, 'Studio-Modell angelegt');
    return;
  }
  if (!S.def.model.parts.length) { b.hidden = false; b.dataset.kind = 'hint'; b.innerHTML = `${icon('info', 's')}<span>Bauteile aus der <b>Bibliothek</b> (links) in die Ansicht ziehen – sie rasten automatisch an den Nachbarn ein.</span>`; return; }
  b.hidden = true;
}
function paintTools() {
  const t = $('#stTools', S.el); if (!t) return;
  const hasOrig = !!originalInfo(S.def).original;
  t.innerHTML = `<div class="seg" role="group" aria-label="Einrasten"><button type="button" data-act="snap" aria-pressed="${prefs.snap}" title="An Flächen anderer Bauteile einrasten (Alt beim Ziehen: aus)">${icon('link', 's')} Einrasten</button></div>
    <label class="st-grid" title="Raster beim freien Ziehen">${icon('grid', 's')}<select data-act="grid">${[0, 1, 5, 10, 50].map(g => `<option value="${g}" ${Number(prefs.grid) === g ? 'selected' : ''}>${g ? g + ' mm' : 'frei'}</option>`).join('')}</select></label>
    <div class="seg" role="group" aria-label="Ansicht">${[['perspektive', '3D'], ['vorne', 'Vorne'], ['seite', 'Seite'], ['oben', 'Oben']].map(([k, n]) => `<button type="button" data-view="${k}">${n}</button>`).join('')}</div>
    <button class="btn quiet sm" data-act="anims" title="Türen, Klappen, Schubladen öffnen/schließen">${icon('door', 's')} Öffnen</button>
    <button class="btn quiet sm" data-act="hidden" aria-pressed="${S.showHidden}" title="Ausgeblendete und abgeschaltete Bauteile zeigen">${icon(S.showHidden ? 'eye' : 'eyeOff', 's')}</button>
    ${hasOrig ? `<button class="btn quiet sm" data-act="original" aria-pressed="false" title="Ursprüngliches 3D-Modell halbdurchsichtig einblenden">${icon('layers', 's')} Original</button>` : ''}
    <span class="st-dims" id="stDims"></span>`;
}
function paintDims(solved) { const d = $('#stDims', S.el); if (d) d.textContent = solved?.bounds ? `B ${solved.dims.w} × H ${solved.dims.h} × T ${solved.dims.d} mm` : ''; }
function onToolClick(e) {
  const b = e.target.closest('button,select'); if (!b) return;
  if (b.dataset.view) { S.viewport.setView(b.dataset.view); return; }
  const act = b.dataset.act;
  if (act === 'snap') { prefs.snap = !prefs.snap; keepPrefs(); b.setAttribute('aria-pressed', String(prefs.snap)); }
  if (act === 'anims') { if (!S.viewport.hasAnims()) toast('Keine beweglichen Bauteile (Tür, Klappe, Schublade) – im Inspektor unter „Bewegung“ festlegen.'); else S.viewport.toggleAnims(); }
  if (act === 'hidden') { S.showHidden = !S.showHidden; paintTools(); paintView(); }
  if (act === 'original') { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); toggleOriginal(api_(), S.viewport, on); }
}

/* 4. Konfiguration testen */
function paintTest() {
  const t = $('#stTest', S.el); if (!t) return;
  if (S.def.model?.type !== 'studio') { t.innerHTML = ''; return; }
  const ids = studioCharacteristics(S.def.model), chars = ids.map(id => charById(S.def, id)).filter(Boolean);
  if (!chars.length) { t.innerHTML = `<span class="small muted">${icon('info', 's')} Noch keine Merkmale verknüpft. Unter „Größen“ eine Größe mit einem Merkmal (z. B. Breite) verbinden – dann hier alle Ausführungen durchspielen.</span>`; return; }
  t.innerHTML = `<b class="st-test-h">Konfiguration testen</b>${chars.map(ch => {
    const v = S.values[ch.id] ?? defaultOf(ch);
    if (ch.type === 'quantity') return `<label class="st-tc"><span>${esc(ch.name)}</span><input type="number" data-test="${esc(ch.id)}" value="${esc(v)}" min="${ch.min ?? ''}" max="${ch.max ?? ''}" step="${ch.step ?? 1}"></label>`;
    return `<label class="st-tc"><span>${esc(ch.name)}</span><select data-test="${esc(ch.id)}">${(ch.values || []).map(x => `<option value="${esc(x.id)}" ${String(x.id) === String(v) ? 'selected' : ''}>${esc(x.name || x.id)}</option>`).join('')}</select></label>`;
  }).join('')}<button class="btn quiet sm" data-act="testReset" title="Standardausführung">${icon('undo', 's')} Standard</button>`;
}
function onTestChange(e) {
  const id = e.target.dataset.test; if (!id) return;
  const ch = charById(S.def, id);
  S.test[id] = ch?.type === 'quantity' ? Number(e.target.value) : e.target.value; S.overrides = {}; keepTest();
  refresh();
}

/* ---------------------------------------------------------------------
   3. Links
   --------------------------------------------------------------------- */
function paintLeft() {
  const el = $('#stLeft', S.el); if (!el) return;
  if (el.contains(document.activeElement) && document.activeElement.matches('input[type=text],input:not([type]),textarea')) return;   // nicht beim Tippen neu malen
  const tab = prefs.tab;
  if (S.def.model?.type !== 'studio' && tab !== 'groessen') { el.innerHTML = `<p class="small muted" style="padding:14px">Sobald ein Studio-Modell angelegt ist, erscheinen hier die Bauteile.</p>`; return; }
  if (tab === 'bibliothek') el.innerHTML = libraryHtml();
  else if (tab === 'groessen') el.innerHTML = paramsHtml();
  else if (tab === 'pruefen') el.innerHTML = checkHtml();
  else el.innerHTML = partsHtml();
}
function partsHtml() {
  const m = S.def.model, q = S.filter.trim().toLowerCase();
  const counts = new Map(); for (const it of S.solved?.items || []) counts.set(it.id, (counts.get(it.id) || 0) + 1);
  const groups = new Map();
  for (const p of m.parts) { const r = roleOf(p, S.solved); if (q && !`${p.name} ${p.id} ${ROLES[r]}`.toLowerCase().includes(q)) continue; if (!groups.has(r)) groups.set(r, []); groups.get(r).push(p); }
  const order = Object.keys(ROLES);
  const recog = [...groups.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  const relCount = p => AXES.reduce((n, a) => n + ['min', 'max', 'center'].filter(k => p[a]?.[k] !== undefined && isRelation(p[a][k])).length, 0);
  const row = p => {
    const b = S.solved?.boxes.get(p.id), size = b ? b.max.map((v, k) => Math.round(v - b.min[k])).join(' × ') : '–', n = counts.get(p.id) || 0, it = S.solved?.items.find(i => i.id === p.id);
    return `<div class="st-row${S.sel?.id === p.id ? ' on' : ''}${it && !it.visible ? ' off' : ''}" data-sel="${esc(p.id)}" role="button" tabindex="0">
      <span class="st-dot" style="--c:${esc(swatch(p))}"></span><span class="nm"><b>${esc(p.name || p.id)}</b><span>${size} mm</span></span>
      <span class="bdg">${n > 1 ? `<span title="Raster/Exemplare">×${n}</span>` : ''}${relCount(p) ? `<span title="${relCount(p)} Beziehungen">${icon('link', 's')}${relCount(p)}</span>` : ''}${p.motion ? `<span title="beweglich">${icon('door', 's')}</span>` : ''}${p.when?.length ? `<span title="Regel: nur bei bestimmter Auswahl sichtbar">${icon('rules', 's')}</span>` : ''}</span>
      <button class="btn quiet sm icon" data-act="hide" data-id="${esc(p.id)}" title="${p.hidden ? 'Einblenden' : 'Ausblenden'}">${icon(p.hidden ? 'eyeOff' : 'eye', 's')}</button></div>`;
  };
  return `<div class="st-pad"><label class="prod-search sm">${icon('search', 's')}<input id="stFilter" type="search" placeholder="Bauteil suchen" value="${esc(S.filter)}"></label>
    ${m.parts.length ? `<p class="st-recog">${icon('wand', 's')} Erkannt: ${recog.map(([r, xs]) => `<span>${xs.length} × ${esc(ROLES[r])}</span>`).join('')}</p>` : ''}</div>
    <div class="st-tree">${recog.map(([r, xs]) => `<div class="st-group"><h4>${icon(ROLE_ICON[r] || 'cube', 's')} ${esc(ROLES[r])} <span>${xs.length}</span></h4>${xs.map(row).join('')}</div>`).join('') || '<p class="small muted st-pad">Keine Bauteile.</p>'}</div>
    ${S.canEdit && m.parts.length ? `<div class="st-pad st-left-acts"><button class="btn ghost sm block" data-act="relations">${icon('link', 's')} Beziehungen automatisch erkennen</button></div>` : ''}`;
}
function swatch(p) {
  const f = p.material?.finish || 'pulver', c = String(p.material?.color || '').replace(/^\{([^}.]+)(?:\.[^}]+)?\}$/, (_, id) => String(S.values[id] ?? ''));
  if (f === 'pulver' || f === 'lochblech') return RAL_COLORS[c]?.hex || '#C8CBC8';
  return { verzinkt: '#C4CAD0', edelstahl: '#D3D7DB', chrom: '#F2F4F6', alu: '#C9CDD1', holz: '#C9A06B', glas: '#BFE3F0', kunststoff: '#2A2C2F', gummi: '#111214' }[f] || '#888';
}
function libraryHtml() {
  return `<div class="st-pad small muted">In die 3D-Ansicht ziehen – das Bauteil rastet an den Nachbarn ein (z. B. Kleiderstange von Wand zu Wand). Oder anklicken: wird mittig eingesetzt.</div>
    ${LIBRARY_GROUPS.map(g => `<div class="st-group"><h4>${esc(g)}</h4><div class="st-lib">${LIBRARY.filter(e => e.group === g).map(e => `<div class="st-lib-item" draggable="${S.canEdit}" data-lib="${esc(e.id)}" role="button" tabindex="0" title="${esc(e.hint)}">
      ${icon(ROLE_ICON[e.role] || 'cube')}<b>${esc(e.name)}</b><span>${esc(e.hint)}</span></div>`).join('')}</div></div>`).join('')}`;
}
function paramsHtml() {
  const m = S.def.model?.type === 'studio' ? S.def.model : { params: [] }, chars = S.def.characteristics || [];
  const used = id => (S.def.model?.parts || []).some(p => JSON.stringify(p).includes(id)) || (m.params || []).some(q => q.id !== id && String(q.formel || '').includes(id));
  const row = (p, i) => {
    const src = p.formel ? 'formel' : p.merkmal ? 'merkmal' : 'wert', ch = p.merkmal ? charById(S.def, p.merkmal) : null;
    const attrs = ch && ch.type !== 'quantity' ? [...new Set((ch.values || []).flatMap(v => Object.keys(v).filter(k => !['id', 'name', 'code', 'default'].includes(k) && Number.isFinite(Number(v[k])))))] : [];
    return `<div class="st-param" data-param="${i}">
      <div class="st-param-h"><input class="st-in" data-pf="name" value="${esc(p.name || p.id)}" aria-label="Name"><code>${esc(p.id)}</code><b class="st-val">= ${fmt(S.solved?.params?.[p.id] ?? p.value)}${p.unit ? ' ' + esc(p.unit) : ''}</b></div>
      <div class="st-param-b"><select data-pf="src">${[['wert', 'fester Wert'], ['merkmal', 'aus Merkmal'], ['formel', 'Formel']].map(([k, t]) => `<option value="${k}" ${src === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      ${src === 'wert' ? `<input class="st-in" data-pf="value" value="${esc(p.value)}" inputmode="decimal">` : src === 'merkmal' ? `<select data-pf="merkmal"><option value="">– Merkmal –</option>${chars.filter(c => c.type !== 'text').map(c => `<option value="${esc(c.id)}" ${c.id === p.merkmal ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>${attrs.length ? `<select data-pf="attr"><option value="">Wert selbst</option>${attrs.map(a => `<option value="${esc(a)}" ${a === p.attr ? 'selected' : ''}>Attribut ${esc(a)}</option>`).join('')}</select>` : ''}`
        : `<input class="st-in mono" data-pf="formel" data-expr value="${esc(p.formel)}" placeholder="z. B. abteile * abteilbreite">`}
      ${S.canEdit && !used(p.id) ? `<button class="btn quiet sm icon" data-act="delParam" title="Größe löschen (wird nirgends verwendet)">${icon('trash', 's')}</button>` : ''}</div></div>`;
  };
  return `<div class="st-pad"><p class="small muted">Größen sind die Stellschrauben des Modells. Bauteile beziehen sich darauf (z. B. „breite“). Kommt eine Größe aus einem <b>Merkmal</b>, ändert sie sich mit der Auswahl im Konfigurator.</p></div>
    <div class="st-params">${(m.params || []).map(row).join('')}</div>
    ${S.canEdit && S.def.model?.type === 'studio' ? `<div class="st-pad"><button class="btn ghost sm block" data-act="addParam">${icon('plus', 's')} Größe hinzufügen</button></div>` : ''}
    <div class="st-group"><h4>${icon('rules', 's')} Merkmale (Ausführungen) <span>${chars.length}</span></h4>
      ${chars.map(c => `<div class="st-char"><b>${esc(c.name)}</b><span class="small muted">${esc(c.id)} · ${c.type === 'quantity' ? `Zahl ${c.min ?? ''}–${c.max ?? ''}` : `${(c.values || []).length} Werte`}</span></div>`).join('') || '<p class="small muted st-pad">Noch keine Merkmale.</p>'}
      ${S.canEdit ? `<div class="st-pad"><button class="btn ghost sm block" data-act="addChar">${icon('plus', 's')} Merkmal anlegen (z. B. Breite 800/1000/1200)</button></div>` : ''}
      <p class="small muted st-pad">Artikelnummern, Preise und Regeln zwischen Merkmalen pflegt danach der Produkt-Assistent.</p></div>`;
}
function checkHtml() {
  const list = S.issues || [];
  return `<div class="st-pad">${list.length ? `<p class="small"><b>${list.filter(i => i.level === 'fehler').length} Fehler</b>, ${list.filter(i => i.level !== 'fehler').length} Hinweise in der aktuellen Ausführung.</p>` : `<div class="note ok">${icon('check')}<span>Keine Fehler in der aktuellen Ausführung.</span></div>`}</div>
    <div class="st-issues">${list.map(i => { const m = /parts\.(\d+)/.exec(i.path || ''), p = m ? S.def.model.parts[Number(m[1])] : null; return `<div class="st-issue ${i.level}">${icon(i.level === 'fehler' ? 'warn' : 'info', 's')}<span>${esc(i.message)}</span>${p ? `<button class="btn quiet sm" data-sel="${esc(p.id)}">Zeigen</button>` : ''}</div>`; }).join('')}</div>
    <div class="st-pad"><button class="btn primary sm block" data-act="checkAll">${icon('rules', 's')} Alle Ausführungen durchrechnen</button><p class="small muted" style="margin-top:8px">Rechnet jede Kombination der Merkmale (Farben ausgenommen) mit der Regel-Engine: negative Maße, Kreise, Überschneidungen.</p></div>
    ${S.checkResult ? checkResultHtml(S.checkResult) : ''}`;
}
function checkResultHtml(r) {
  if (!r.kombinationen) return `<div class="st-pad small muted">Zuerst die Fehler oben beheben.</div>`;
  const k = r.kombinationen;
  return `<div class="st-pad"><p class="small"><b>${k.checked}</b> von ${k.total} Ausführungen gerechnet${k.checked < k.total ? ' (Stichprobe: Standard, jeder Wert einzeln, Extreme)' : ''}.</p>
    ${k.findings.length ? k.findings.map((f, i) => `<div class="st-issue ${f.level}">${icon(f.level === 'fehler' ? 'warn' : 'info', 's')}<span>${esc(f.message)}${f.count > 1 ? ` <small>(${f.count}×)</small>` : ''}<br><small class="muted">z. B. ${esc(f.exampleText || 'Standard')}</small></span><button class="btn quiet sm" data-act="showCombo" data-i="${i}">Zeigen</button></div>`).join('')
      : `<div class="note ok">${icon('check')}<span>Alle gerechneten Ausführungen sind in Ordnung.</span></div>`}</div>`;
}
async function onLeftClick(e) {
  const t = e.target.closest('[data-act],[data-sel],[data-lib]'); if (!t) return;
  if (t.dataset.act === 'hide') { e.stopPropagation(); const p = part(t.dataset.id); change(() => { p.hidden = !p.hidden; if (!p.hidden) delete p.hidden; }, p.hidden ? 'Einblenden' : 'Ausblenden'); return; }
  if (t.dataset.sel) { select({ id: t.dataset.sel, n: 0 }, { focus: e.detail > 1 }); return; }
  if (t.dataset.lib) { insert(t.dataset.lib, null); return; }
  const act = t.dataset.act;
  if (act === 'relations') openRelations(api_());
  if (act === 'addParam') { const name = await promptDialog({ title: 'Größe hinzufügen', label: 'Name', value: 'Neue Größe', help: 'z. B. „Sockelhöhe“ oder „Abteilbreite“. Daraus entsteht die Kennung für Rechnungen.' }); if (name) change(m => { m.params.push({ id: uniqueId(m, name), name, value: 100, unit: 'mm' }); }, 'Größe hinzugefügt'); }
  if (act === 'delParam') { const i = Number(t.closest('[data-param]').dataset.param); change(m => { m.params.splice(i, 1); }, 'Größe gelöscht'); }
  if (act === 'addChar') openCharacteristic(api_());
  if (act === 'checkAll') runCheck();
  if (act === 'showCombo') { const f = S.checkResult?.kombinationen?.findings[Number(t.dataset.i)]; if (f) { S.test = { ...f.example }; keepTest(); refresh(); toast(`Ausführung: ${f.exampleText || 'Standard'}`); } }
}
export async function runCheck() {
  try { S.checkResult = await api(`/api/intern/studio/${encodeURIComponent(S.id)}/pruefen`, { method: 'POST', body: { definition: S.def } }); prefs.tab = 'pruefen'; keepPrefs(); $$('.st-tabs [data-tab]', S.el).forEach(x => x.setAttribute('aria-selected', String(x.dataset.tab === 'pruefen'))); paintLeft(); }
  catch (e) { fail(e); }
}
function onLeftChange(e) {
  const t = e.target;
  if (t.id === 'stFilter') return;
  const row = t.closest('[data-param]'); if (!row) return;
  const i = Number(row.dataset.param), f = t.dataset.pf;
  change(m => {
    const p = m.params[i];
    if (f === 'name') p.name = t.value.trim() || p.id;
    if (f === 'value') { const v = Number(num(t.value)); if (!Number.isFinite(v)) throw new Error('Bitte eine Zahl eingeben.'); p.value = v; }
    if (f === 'src') { delete p.formel; delete p.merkmal; delete p.attr; if (t.value === 'formel') p.formel = String(S.solved?.params?.[p.id] ?? p.value); if (t.value === 'merkmal') p.merkmal = (S.def.characteristics || []).find(c => c.type !== 'text')?.id || ''; }
    if (f === 'merkmal') { p.merkmal = t.value; delete p.attr; }
    if (f === 'attr') { if (t.value) p.attr = t.value; else delete p.attr; }
    if (f === 'formel') { parseExpr(t.value); p.formel = t.value.trim(); }
  }, `Größe ${S.def.model.params[i]?.name || ''}`);
}
function onFilterInput(e) {
  if (e.target.id !== 'stFilter') return;
  S.filter = e.target.value; const pos = e.target.selectionStart; paintLeftForce();
  const f = $('#stFilter', S.el); if (f) { f.focus(); f.setSelectionRange(pos, pos); }
}
function paintLeftForce() { const el = $('#stLeft', S.el); if (el) el.innerHTML = partsHtml(); }
/** Rechnungen live prüfen (rot markieren), übernommen wird beim Verlassen des Felds */
function onExprInput(e) {
  const t = e.target; if (!t.matches('[data-expr]')) return;
  try { parseExpr(num(t.value)); const r = exprRefs(num(t.value)); const bad = r.ids.find(n => { const b = n.split('.'); return b.length === 1 ? !S.def.model.params.some(p => p.id === n) : !S.def.model.parts.some(p => p.id === b[0]); }); if (bad) throw new Error(`„${bad}“ ist unbekannt.`); t.classList.remove('bad'); t.title = ''; }
  catch (x) { t.classList.add('bad'); t.title = x.message; }
}

/* ---------------------------------------------------------------------
   5. Inspektor
   --------------------------------------------------------------------- */
function paintInspector() {
  const el = $('#stInsp', S.el); if (!el) return;
  if (el.contains(document.activeElement) && document.activeElement.matches('input:not([type=checkbox]),textarea')) return;
  const p = S.sel && S.def.model?.type === 'studio' ? part(S.sel.id) : null;
  if (!p) { el.innerHTML = overviewHtml(); return; }
  const b = S.solved?.boxes.get(p.id), items = (S.solved?.items || []).filter(i => i.id === p.id), deps = dependents(S.def.model, p.id);
  const role = roleOf(p, S.solved), ro = S.canEdit ? '' : 'disabled';
  el.innerHTML = `<div class="st-insp-h"><span class="st-dot lg" style="--c:${esc(swatch(p))}"></span><div><input class="st-in st-pname" data-f="name" value="${esc(p.name || p.id)}" ${ro} aria-label="Name"><span class="small muted">${esc(ROLES[role])}${items.length > 1 ? ` · Exemplar ${(S.sel.n || 0) + 1} von ${items.length}` : ''}</span></div></div>
    <div class="st-insp-acts">${S.canEdit ? `<button class="btn quiet sm" data-act="dup" title="Duplizieren (⌘D)">${icon('copy', 's')} Duplizieren</button><button class="btn quiet sm" data-act="del" title="Löschen (Entf)">${icon('trash', 's')} Löschen</button>` : ''}<button class="btn quiet sm" data-act="focus" title="Heranfahren (F)">${icon('search', 's')}</button></div>
    ${sec('Maße & Lage', 'ruler', AXES.map(a => axisHtml(p, a, b)).join(''), true)}
    ${sec('Raster', 'grid', repeatHtml(p), !!p.repeat || !!p.repeatWith)}
    ${sec('Bewegung', 'door', motionHtml(p), !!p.motion || !!p.follow)}
    ${sec('Sichtbar wenn …', 'rules', whenHtml(p), !!p.when?.length)}
    ${sec('Oberfläche & Form', 'layers', materialHtml(p), false)}
    ${sec('Art & Kennung', 'info', `<div class="st-f"><label>Bauteilart</label><select data-f="role" ${ro}>${Object.entries(ROLES).map(([k, n]) => `<option value="${k}" ${k === role ? 'selected' : ''}>${n}${!p.role && k === role ? ' (erkannt)' : ''}</option>`).join('')}</select></div>
      <div class="st-f"><label>Kennung (für Rechnungen)</label><input class="st-in mono" data-f="id" value="${esc(p.id)}" ${ro}><span class="help">Umbenennen passt alle Bezüge automatisch an.</span></div>
      ${deps.length ? `<p class="small muted">Hängen davon ab: ${deps.map(d => `<button class="lnk" data-goto="${esc(d)}">${esc(part(d)?.name || d)}</button>`).join(', ')}</p>` : ''}`, false)}`;
}
const sec = (title, ic, body, open) => `<details class="st-sec" ${open ? 'open' : ''}><summary>${icon(ic, 's')} ${title}</summary><div>${body}</div></details>`;
function overviewHtml() {
  const s = S.solved, m = S.def.model;
  return `<div class="st-pad"><h3 style="margin:4px 0 6px">${esc(S.def.name || '')}</h3>
    ${s?.bounds ? `<p class="st-big">${s.dims.w} × ${s.dims.h} × ${s.dims.d} <small>mm</small></p>` : ''}
    <p class="small muted">${m?.parts ? `${m.parts.length} Bauteile · ${(m.params || []).length} Größen · ${(S.def.characteristics || []).length} Merkmale` : ''}${S.projekt.quelle ? ` · Klon von „${esc(S.projekt.quelle)}“` : ''}</p>
    <div class="st-tips"><b>So geht's</b>
      <div class="st-tip">${icon('cube', 's')}<p>Bauteil <b>anklicken</b> – hier erscheinen Maße, Beziehungen, Raster, Bewegung und Regeln.</p></div>
      <div class="st-tip">${icon('expand', 's')}<p>Am gewählten Bauteil <b>ziehen</b> verschiebt es, an den <b>weißen Griffen</b> ändert sich die Größe. Es rastet an Flächen anderer Teile ein.</p></div>
      <div class="st-tip">${icon('link', 's')}<p>Eingerastete Seiten bleiben verbunden: Rücken die Seitenwände auseinander, wird die Kleiderstange länger.</p></div>
      <div class="st-tip">${icon('box', 's')}<p>Aus der <b>Bibliothek</b> Bauteile in die Ansicht ziehen – sie rasten automatisch zwischen den Nachbarn ein.</p></div>
      <div class="st-tip">${icon('rules', 's')}<p>Unten <b>Konfiguration testen</b>: Ausführungen durchschalten und zusehen, wie alles mitwächst.</p></div>
      <div class="st-tip">${icon('clock', 's')}<p>Alles wird automatisch gespeichert; „Stand sichern“ legt einen benannten Stand im <b>Verlauf</b> an.</p></div>
      <p class="st-keys"><kbd>Entf</kbd> löschen · <kbd>⌘D</kbd> duplizieren · <kbd>⌘Z</kbd> rückgängig · <kbd>Pfeile</kbd> 1 mm (<kbd>⇧</kbd> 10 mm) · <kbd>F</kbd> heranfahren · <kbd>H</kbd> ausblenden</p></div></div>`;
}
function axisHtml(p, a, b) {
  const spec = p[a] || {}, mode = axisMode(spec) || 'min+size', k = AXES.indexOf(a), lock = axisLock(p, a), ro = S.canEdit ? '' : 'disabled';
  const val = b ? `${fmt(b.max[k] - b.min[k])} mm` : '–', keys = mode.split('+');
  const field = key => {
    const v = spec[key] ?? '', rel = v !== '' && isRelation(v), r = parseRef(String(v));
    const computed = b ? (key === 'min' ? b.min[k] : key === 'max' ? b.max[k] : key === 'center' ? (b.min[k] + b.max[k]) / 2 : b.max[k] - b.min[k]) : null;
    return `<div class="st-spec${rel ? ' rel' : ''}"><label>${key === 'size' ? axisName(a) : sideName(a, key)}</label>
      <input class="st-in mono" data-spec="${a}.${key}" data-expr value="${esc(v)}" ${ro} title="Zahl, Größe (breite), Bauteilseite (seite_l.max) oder Rechnung">
      <span class="st-eq">= ${computed === null ? '–' : fmt(computed)}</span>
      ${key !== 'size' && S.canEdit ? `<select class="st-anchor" data-anchor="${a}.${key}" title="An einer Fläche einrasten"><option value="">einrasten an …</option>${anchorOptions(p, a, key)}</select>` : ''}
      ${rel ? `<span class="st-rel">${icon('link', 's')} ${esc(describeSpec(S.def.model, a, key, v))}${S.canEdit ? ` <button class="lnk" data-act="unlink" data-spec="${a}.${key}" title="Bezug lösen: feste Zahl an der jetzigen Stelle">lösen</button>` : ''}</span>` : r ? '' : ''}</div>`;
  };
  return `<div class="st-axis"><div class="st-axis-h"><b>${axisName(a)}</b><span>${val}</span>${lock === 'beide' ? `<span class="badge gelb" title="Beide Seiten eingerastet – Lage und Größe folgen den Nachbarn">eingerastet</span>` : lock === 'groessen' ? '<span class="badge blau" title="Beide Seiten kommen aus Größen – Ziehen an einer Seite ändert die Größe">über Größen</span>' : lock === 'raster' ? '<span class="badge blau">Raster</span>' : ''}
    <select data-mode="${a}" ${ro} title="Was ist festgelegt?">${MODES.map(([m]) => `<option value="${m}" ${m === mode ? 'selected' : ''}>${modeName(a, m)}</option>`).join('')}</select></div>
    ${keys.map(field).join('')}</div>`;
}
function anchorOptions(p, a, key) {
  const targets = snapTargets(S.def.model, S.solved, p.id, a).filter(t => t.part);
  const byPart = new Map(); for (const t of targets) { if (!byPart.has(t.part)) byPart.set(t.part, []); byPart.get(t.part).push(t); }
  return [...byPart.entries()].map(([pid, ts]) => `<optgroup label="${esc(part(pid)?.name || pid)}">${ts.map(t => `<option value="${esc(t.expr)}">${esc(t.text)} (${fmt(t.v)})</option>`).join('')}</optgroup>`).join('')
    + (S.def.model.params || []).map(q => `<option value="${esc(q.id)}">Größe ${esc(q.name || q.id)} (${fmt(S.solved?.params?.[q.id])})</option>`).join('');
}
function repeatHtml(p) {
  const r = p.repeat, ro = S.canEdit ? '' : 'disabled', others = S.def.model.parts.filter(x => x.id !== p.id && x.repeat);
  const inp = (k, ph) => `<div class="st-spec"><label>${{ count: 'Anzahl', from: 'von', to: 'bis', gap: 'Spalt', step: 'Abstand' }[k]}</label><input class="st-in mono" data-rep="${k}" data-expr value="${esc(r?.[k] ?? '')}" placeholder="${ph}" ${ro}></div>`;
  return `<div class="st-f"><label>Raster</label><select data-f="repeatMode" ${ro}><option value="">kein Raster</option>${[['verteilen', 'gleichmäßig verteilen (z. B. Fachböden)'], ['felder', 'in Felder teilen (z. B. Türen je Abteil)'], ['abstand', 'fester Abstand (z. B. Haken)']].map(([k, t]) => `<option value="${k}" ${r?.mode === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    ${r ? `<div class="st-f"><label>Richtung</label><select data-f="repeatAxis" ${ro}>${AXES.map(a => `<option value="${a}" ${r.axis === a ? 'selected' : ''}>${axisName(a)} (${a})</option>`).join('')}</select></div>
      ${inp('count', 'z. B. fachboeden')}${r.mode === 'abstand' ? inp('step', 'mm') : inp('from', 'z. B. boden.max') + inp('to', 'z. B. deckel.min')}${r.mode === 'felder' ? inp('gap', 'mm (optional)') : ''}` : ''}
    ${!r ? `<div class="st-f"><label>Wiederholt sich wie</label><select data-f="repeatWith" ${ro}><option value="">– nein –</option>${others.map(x => `<option value="${esc(x.id)}" ${p.repeatWith === x.id ? 'selected' : ''}>${esc(x.name || x.id)}</option>`).join('')}</select><span class="help">z. B. ein Griff je Tür</span></div>` : ''}`;
}
function motionHtml(p) {
  const m = p.motion, ro = S.canEdit ? '' : 'disabled', movers = S.def.model.parts.filter(x => x.id !== p.id && x.motion);
  return `<div class="st-f"><label>Bewegung</label><select data-f="motion" ${ro}><option value="">keine</option>${[['door', 'Tür (dreht)'], ['flap', 'Klappe'], ['drawer', 'Schublade (fährt aus)']].map(([k, t]) => `<option value="${k}" ${m?.type === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    ${m && m.type !== 'drawer' ? `<div class="st-f"><label>Band</label><select data-f="hinge" ${ro}>${[['left', 'links'], ['right', 'rechts'], ['top', 'oben'], ['bottom', 'unten']].map(([k, t]) => `<option value="${k}" ${m.hinge === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div class="st-f"><label>Öffnungswinkel (°)</label><input class="st-in" data-f="angle" value="${esc(m.angle)}" inputmode="numeric" ${ro}></div>` : ''}
    ${m?.type === 'drawer' ? `<div class="st-f"><label>Auszug (mm)</label><input class="st-in" data-f="distance" value="${esc(m.distance)}" inputmode="numeric" ${ro}></div>` : ''}
    ${!m ? `<div class="st-f"><label>Bewegt sich mit</label><select data-f="follow" ${ro}><option value="">– nein –</option>${movers.map(x => `<option value="${esc(x.id)}" ${p.follow === x.id ? 'selected' : ''}>${esc(x.name || x.id)}</option>`).join('')}</select><span class="help">z. B. Griff auf der Tür</span></div>` : ''}`;
}
function whenHtml(p) {
  const chars = (S.def.characteristics || []).filter(c => c.type !== 'text'), ro = S.canEdit ? '' : 'disabled';
  const rows = (p.when || []).map((c, i) => {
    const ch = charById(S.def, c.c);
    return `<div class="st-cond" data-cond="${i}"><select data-cf="c" ${ro}>${chars.map(x => `<option value="${esc(x.id)}" ${x.id === c.c ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      ${ch?.type === 'quantity' ? `<span class="small">ab</span><input class="st-in" data-cf="min" value="${esc(c.min ?? '')}" ${ro}>` : `<div class="st-vals">${(ch?.values || []).map(v => `<label><input type="checkbox" data-cf="in" value="${esc(v.id)}" ${(c.in || []).map(String).includes(String(v.id)) ? 'checked' : ''} ${ro}> ${esc(v.name || v.id)}</label>`).join('')}</div>`}
      ${S.canEdit ? `<button class="btn quiet sm icon" data-act="delCond" title="Bedingung entfernen">${icon('x', 's')}</button>` : ''}</div>`;
  }).join('');
  return `<p class="small muted">Ohne Bedingung ist das Bauteil immer da. Mit Bedingung nur bei dieser Auswahl – z. B. Kleiderstange nur „mit Kleiderstange“.</p>${rows}
    ${S.canEdit && chars.length ? `<button class="btn ghost sm" data-act="addCond">${icon('plus', 's')} Bedingung</button>` : !chars.length ? '<p class="small muted">Erst ein Merkmal anlegen (Größen → Merkmal anlegen).</p>' : ''}`;
}
function materialHtml(p) {
  const f = p.material?.finish || 'pulver', c = p.material?.color ?? '', ro = S.canEdit ? '' : 'disabled';
  const chars = (S.def.characteristics || []).filter(x => (x.values || []).some(v => RAL_COLORS[v.id] || TEXTURES[v.id]) || /farbe|korpus|tuer|front|dekor/i.test(x.id));
  const charAttrs = chars.flatMap(ch => [`{${ch.id}}`, ...[...new Set((ch.values || []).flatMap(v => Object.keys(v).filter(k => !['id', 'name', 'code', 'default'].includes(k) && typeof v[k] === 'string' && (RAL_COLORS[v[k]] || TEXTURES[v[k]]))))].map(a => `{${ch.id}.${a}}`)]);
  const colors = f === 'holz' ? Object.keys(TEXTURES) : Object.keys(RAL_COLORS);
  return `<div class="st-f"><label>Form</label><select data-f="shape" ${ro}>${SHAPES.map(s => `<option value="${s}" ${(p.shape || 'box') === s ? 'selected' : ''}>${SHAPE_NAME[s]}</option>`).join('')}</select></div>
    <div class="st-f"><label>Oberfläche</label><select data-f="finish" ${ro}>${FINISHES.map(x => `<option value="${x}" ${f === x ? 'selected' : ''}>${FINISH_NAME[x]}</option>`).join('')}</select></div>
    ${['pulver', 'holz', 'lochblech', 'kunststoff'].includes(f) ? `<div class="st-f"><label>Farbe</label><select data-f="color" ${ro}>
      ${charAttrs.length ? `<optgroup label="Aus Merkmal (folgt der Auswahl)">${charAttrs.map(x => `<option value="${esc(x)}" ${x === c ? 'selected' : ''}>${esc(x)}</option>`).join('')}</optgroup>` : ''}
      <optgroup label="Fest">${colors.map(x => `<option value="${esc(x)}" ${x === c ? 'selected' : ''}>${esc(f === 'holz' ? (TEXTURES[x]?.name || x) : `RAL ${x} ${RAL_COLORS[x]?.name || ''}`)}</option>`).join('')}</optgroup>
      ${c && !charAttrs.includes(c) && !colors.includes(c) ? `<option value="${esc(c)}" selected>${esc(c)}</option>` : ''}</select></div>` : ''}`;
}
async function onInspClick(e) {
  const t = e.target.closest('[data-act],[data-goto]'); if (!t) return;
  const p = part(S.sel?.id); if (!p) return;
  if (t.dataset.goto) { select({ id: t.dataset.goto, n: 0 }, { focus: true }); return; }
  const act = t.dataset.act;
  if (act === 'focus') S.viewport.focus(p.id, S.sel.n);
  if (act === 'dup') duplicate(p);
  if (act === 'del') remove(p);
  if (act === 'unlink') { const [a, key] = t.dataset.spec.split('.'); const b = S.solved.boxes.get(p.id), k = AXES.indexOf(a); const v = key === 'min' ? b.min[k] : key === 'max' ? b.max[k] : (b.min[k] + b.max[k]) / 2; change(() => { p[a][key] = fmt(v); }, 'Bezug gelöst'); }
  if (act === 'addCond') { const ch = (S.def.characteristics || []).find(c => c.type !== 'text'); change(() => { p.when = [...(p.when || []), ch.type === 'quantity' ? { c: ch.id, min: ch.min ?? 1 } : { c: ch.id, in: [String(defaultOf(ch))] }]; }, 'Bedingung'); }
  if (act === 'delCond') { const i = Number(t.closest('[data-cond]').dataset.cond); change(() => { p.when.splice(i, 1); if (!p.when.length) delete p.when; }, 'Bedingung entfernt'); }
}
function onInspChange(e) {
  const t = e.target, p = part(S.sel?.id); if (!p) return;
  if (t.dataset.anchor) { if (!t.value) return; const [a, key] = t.dataset.anchor.split('.'); change(() => { p[a] = { ...p[a], [key]: t.value }; }, `${p.name} eingerastet`); return; }
  if (t.dataset.spec) {
    const [a, key] = t.dataset.spec.split('.'), v = num(t.value);
    if (!v) { toast('Bitte einen Wert eintragen (Zahl, Größe oder Bezug).', { kind: 'err' }); paintInspector(); return; }
    change(() => { parseExpr(v); p[a] = { ...p[a], [key]: v }; }, `${p.name} ${axisName(a)}`); return;
  }
  if (t.dataset.mode) {
    const a = t.dataset.mode, k = AXES.indexOf(a), b = S.solved.boxes.get(p.id), spec = p[a] || {};
    const cur = { min: fmt(b.min[k]), max: fmt(b.max[k]), center: fmt((b.min[k] + b.max[k]) / 2), size: fmt(b.max[k] - b.min[k]) };
    change(() => { p[a] = Object.fromEntries(t.value.split('+').map(key => [key, spec[key] !== undefined && spec[key] !== '' ? spec[key] : cur[key]])); }, `${p.name}: ${axisName(a)} anders festgelegt`); return;
  }
  if (t.dataset.rep) { const key = t.dataset.rep, v = num(t.value); change(() => { if (v) { parseExpr(v); p.repeat[key] = v; } else delete p.repeat[key]; }, 'Raster'); return; }
  if (t.dataset.cf) {
    const i = Number(t.closest('[data-cond]').dataset.cond), c = p.when[i];
    change(() => {
      if (t.dataset.cf === 'c') { const ch = charById(S.def, t.value); p.when[i] = ch?.type === 'quantity' ? { c: t.value, min: ch.min ?? 1 } : { c: t.value, in: [String(defaultOf(ch))] }; }
      if (t.dataset.cf === 'in') { const set = new Set((c.in || []).map(String)); if (t.checked) set.add(t.value); else set.delete(t.value); c.in = [...set]; if (!c.in.length) c.in = [t.value]; }
      if (t.dataset.cf === 'min') c.min = Number(num(t.value)) || 0;
    }, 'Bedingung'); return;
  }
  const f = t.dataset.f; if (!f) return;
  if (f === 'id') { const to = t.value.trim(); if (!/^[a-z][a-z0-9_]{0,40}$/.test(to)) { toast('Kennung: klein, beginnt mit Buchstabe, nur a–z, 0–9 und _.', { kind: 'err' }); paintInspector(); return; } if (S.def.model.parts.some(x => x.id === to) || S.def.model.params.some(x => x.id === to)) { toast('Diese Kennung ist schon vergeben.', { kind: 'err' }); paintInspector(); return; } const from = p.id; change(m => renamePart(m, from, to), 'Kennung geändert', { select: { id: to, n: S.sel.n } }); return; }
  change(() => {
    if (f === 'name') p.name = t.value.trim() || p.id;
    if (f === 'role') p.role = t.value;
    if (f === 'shape') p.shape = t.value;
    if (f === 'finish') { p.material = { ...(p.material || {}), finish: t.value }; if (t.value === 'holz' && !TEXTURES[p.material.color]) p.material.color = 'buche'; if (!['pulver', 'holz', 'lochblech', 'kunststoff'].includes(t.value)) delete p.material.color; }
    if (f === 'color') p.material = { ...(p.material || {}), color: t.value };
    if (f === 'repeatMode') { if (!t.value) delete p.repeat; else { const b = S.solved.boxes.get(p.id), s = b.max.map((v, k) => v - b.min[k]), a = p.repeat?.axis || AXES[s.indexOf(Math.min(...s))]; p.repeat = { axis: a, mode: t.value, count: p.repeat?.count || '3', ...(t.value === 'abstand' ? { step: fmt(s[AXES.indexOf(a)] + 10) } : { from: p.repeat?.from || fmt(b.min[AXES.indexOf(a)]), to: p.repeat?.to || fmt(b.max[AXES.indexOf(a)] + s[AXES.indexOf(a)] * 3) }) }; delete p.repeatWith; } }
    if (f === 'repeatAxis') p.repeat.axis = t.value;
    if (f === 'repeatWith') { if (t.value) p.repeatWith = t.value; else delete p.repeatWith; }
    if (f === 'motion') { if (!t.value) delete p.motion; else { p.motion = t.value === 'drawer' ? { type: 'drawer', distance: 400 } : { type: t.value, hinge: t.value === 'flap' ? 'bottom' : 'left', angle: t.value === 'flap' ? 90 : 105 }; delete p.follow; } }
    if (f === 'hinge') p.motion.hinge = t.value;
    if (f === 'angle') p.motion.angle = Math.max(1, Math.min(180, Number(num(t.value)) || 90));
    if (f === 'distance') p.motion.distance = Math.max(1, Math.min(2000, Number(num(t.value)) || 300));
    if (f === 'follow') { if (t.value) p.follow = t.value; else delete p.follow; }
  }, `${p.name}: ${f}`);
}
function duplicate(p) {
  const id = uniqueId(S.def.model, p.id), copy = clone(p); copy.id = id; copy.name = `${p.name || p.id} (Kopie)`;
  const free = AXES.find(a => !axisLock(p, a) && a === 'y') || AXES.find(a => !axisLock(p, a));
  if (free) { const spec = copy[free], key = ['min', 'max', 'center'].find(k => spec[k] !== undefined && spec[k] !== ''); const b = S.solved.boxes.get(p.id), k = AXES.indexOf(free); if (key) spec[key] = shiftExpr(spec[key], (b.max[k] - b.min[k]) + 20); }
  change(m => { m.parts.splice(m.parts.indexOf(p) + 1, 0, copy); }, `${p.name} dupliziert`, { select: { id, n: 0 } });
}
async function remove(p) {
  const deps = dependents(S.def.model, p.id);
  if (deps.length && !(await confirmDialog({ title: `„${esc(p.name)}“ löschen?`, text: `${deps.length} Bauteil${deps.length === 1 ? ' hängt' : 'e hängen'} daran (${esc(deps.map(d => part(d)?.name || d).join(', '))}). Ihre Bezüge werden durch feste Maße an der jetzigen Stelle ersetzt – nichts verrutscht. Rückgängig mit ⌘Z.`, ok: 'Löschen', danger: true }))) return;
  change(m => { freezeReferences(m, S.solved, p.id); m.parts = m.parts.filter(x => x.id !== p.id); }, `${p.name} gelöscht`, { select: null });
}

/* 7. Tastenkürzel */
function onKey(e) {
  if (!S || !S.el.isConnected) return;
  const typing = /input|textarea|select/i.test(document.activeElement?.tagName || '') || document.querySelector('.dialog');
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (mod && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); redo(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveVersion(); return; }
  if (typing) return;
  const p = S.sel ? part(S.sel.id) : null;
  if (e.key === 'Escape') { select(null); return; }
  if (!p) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(p); return; }
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(p); return; }
  if (e.key === 'f' || e.key === 'F') { S.viewport.focus(p.id, S.sel.n); return; }
  if (e.key === 'h' || e.key === 'H') { change(() => { p.hidden = !p.hidden; if (!p.hidden) delete p.hidden; }, 'Ausblenden'); return; }
  const dir = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['z', -1], ArrowDown: ['z', 1], PageUp: ['y', 1], PageDown: ['y', -1] }[e.key];
  if (dir) {
    e.preventDefault();
    const [a, sgn] = dir, step = (e.shiftKey ? 10 : 1) * sgn;
    if (axisLock(p, a)) { toast(`${axisName(a)}: beidseitig eingerastet bzw. Raster – Lage folgt den Nachbarn.`); return; }
    const spec = p[a], key = ['min', 'max', 'center'].find(k => spec[k] !== undefined && spec[k] !== '');
    change(() => { if (axisMode(spec) === 'min+max') { p[a] = { min: shiftExpr(spec.min, step), max: shiftExpr(spec.max, step) }; } else p[a] = { ...spec, [key]: shiftExpr(spec[key], step) }; }, `${p.name} ${step > 0 ? '+' : ''}${step} mm`);
  }
}
export { relTime, errHtml };
