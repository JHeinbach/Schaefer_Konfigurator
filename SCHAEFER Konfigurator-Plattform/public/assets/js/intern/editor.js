/* =====================================================================
   Produkt-Editor (No-Code)
   Jede Eingabe wird sofort im ENTWURF gespeichert. Kunden sehen weiter die
   freigegebene Version, bis „Freigeben“ gedrückt wird.
   Eingabefelder sind über data-bind="pfad.zum.wert" an die Produktdefinition gebunden.
   ===================================================================== */
import { app, can, go, pageHead, helpBox, $, $$, esc, icon, api, toast } from './app.js';
import { openDialog, confirmDialog, fmtEUR, fmtDateTime, relTime, debounce, dataUrlToBlob } from '../ui.js';
import { evaluate, validateDefinition, describeRule, describeCond, combinationCount, charById, defaultOf, nameOf, renderTemplate } from '/shared/engine.js';
import { BUILDERS, builderById, RAL_COLORS, resolveModelParams } from '/shared/builders-meta.js';

import { DraftWriter } from './draft-writer.js';

const STEPS = [
  { id: 'grund', name: 'Grunddaten', areas: ['Grunddaten'], icon: 'file' },
  { id: 'darstellung', name: 'Bilder & 3D', areas: ['Darstellung'], icon: 'cube' },
  { id: 'merkmale', name: 'Auswahlmöglichkeiten', areas: ['Auswahlmöglichkeiten'], icon: 'layers' },
  { id: 'regeln', name: 'Regeln', areas: ['Regeln'], icon: 'rules' },
  { id: 'artikel', name: 'Artikelnummern & Preise', areas: ['Artikelnummern & Preise'], icon: 'euro' },
  { id: 'vorlagen', name: 'Vorlagen', areas: ['Vorlagen'], icon: 'star' },
  { id: 'pruefen', name: 'Prüfen & Testen', areas: ['Prüfung'], icon: 'ok' },
  { id: 'freigabe', name: 'Freigeben & Versionen', areas: [], icon: 'flag' },
];
const FAM = { betrieb: 'Betriebseinrichtung', buero: 'Büroeinrichtung', it: 'IT-Infrastruktur', blech: 'Lochbleche' };
const DISPLAY = { buttons: 'Knöpfe nebeneinander', cards: 'Kacheln mit Beschreibung', swatches: 'Farbfelder', select: 'Auswahlliste (viele Werte)', toggle: 'Schalter (ja/nein)', stepper: 'Zähler – / +', slider: 'Schieberegler' };
const RESERVED = new Set(['id', 'name', 'description', 'image', 'default', 'code', 'sap']);
const E = {};

export async function render(el, { id }) {
  const r = await api('/api/intern/produkte/' + encodeURIComponent(id));
  if (!el.isConnected) return;
  if (E.writer) E.writer.dispose();
  Object.assign(E, { el, id, history: r.history || [], def: r.definition, product: r.product, versions: r.versions, issues: r.issues, combos: r.combinations, step: (E.id === id && E.step) || app.params.query.get('schritt') || 'grund', savedAt: r.product.draftUpdatedAt, saving: false, pending: false, readOnly: !can('produkte'), artPage: 0, artFilter: {}, openChars: new Set() });
  delete E.def._draft; delete E.def._version; delete E.def._publishedAt;
  E.modelInfo = null; E.modelInfoUrl = null;
  E.liveDef = null;
  E.saveError = null;
  const writer = new DraftWriter({ revision: r.product.revision,
    send: body => api('/api/intern/produkte/' + encodeURIComponent(id), { method: 'PUT', body }),
    onSaved: result => { if (E.writer !== writer) return; E.issues = result.issues; E.combos = result.combinations; E.savedAt = result.savedAt; E.product.hasDraft = true; E.product.revision = result.revision; },
    onState: state => { if (E.writer !== writer) return; E.pending = state.dirty; E.saving = !!state.running; E.saveError = state.error; paintSaveState(); paintSteps(); }
  });
  E.writer = writer;
  if (E.ac) E.ac.abort();
  E.ac = new AbortController(); const o = { signal: E.ac.signal };
  el.addEventListener('input', onInput, o);
  el.addEventListener('change', onChange, o);
  el.addEventListener('click', onClick, o);
  el.addEventListener('dragover', e => { if (e.target.closest('.dropzone')) e.preventDefault(); }, o);
  el.addEventListener('drop', e => { const zone = e.target.closest('.dropzone'); const input = zone && $('input[data-file]', zone); if (!input) return; e.preventDefault(); if (!E.readOnly) upload(input.dataset.file, [...e.dataTransfer.files]); }, o);
  el.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.char) { if (d.open) E.openChars.add(d.dataset.char); else E.openChars.delete(d.dataset.char); } }, { ...o, capture: true });
  window.addEventListener('beforeunload', e => { if (E.pending || E.saving) { e.preventDefault(); e.returnValue = ''; } }, o);
  app.leaveGuard = async () => {
    try { await flush(); return true; }
    catch (err) { toast('Die Seite bleibt geöffnet: ' + err.message, { kind: 'err', ms: 9000 }); return false; }
  };
  app.cleanup = () => { if (E.writer) E.writer.dispose(); if (E.preview) { E.preview.dispose(); E.preview = null; } if (E.ac) { E.ac.abort(); E.ac = null; } };
  paint();
}

/* ---------------- Speichern ---------------- */
const scheduleSave = debounce(writer => { if (!writer.disposed) save(writer); }, 900);
function changed() { if (E.readOnly) return; E.writer.mark(E.def); scheduleSave(E.writer); }
async function save(writer = E.writer) {
  try { await writer.flush(); }
  catch (err) { if (writer === E.writer) toast(err.message, { kind: 'err', ms: 8000 }); }
}
async function flush() { if (E.writer) await E.writer.flush(); }
function paintSaveState() {
  const s = $('#saveState'); if (!s) return;
  if (E.saveError) { s.innerHTML = `<span role="alert" class="save-error">${icon('warn', 's')} ${E.saveError.status === 409 ? 'Gleichzeitig geändert. Ihre Eingaben sind erhalten.' : 'Noch nicht gespeichert.'}</span><button class="btn quiet sm" data-act="${E.saveError.status === 409 ? 'compareConflict' : 'saveNow'}">${E.saveError.status === 409 ? 'Stand vergleichen' : 'Erneut speichern'}</button><button class="btn quiet sm" data-act="backupDraft">Eingaben sichern</button>`; return; }
  s.innerHTML = E.readOnly ? `${icon('lock', 's')} Nur ansehen (keine Bearbeitungsrechte)` : E.saving || E.pending ? `<span class="dot busy"></span> Wird gespeichert …` : `<span class="dot"></span> Entwurf gespeichert ${E.savedAt ? esc(relTime(E.savedAt)) : ''}`;
}

/* ---------------- Rahmen ---------------- */
function paint() {
  const d = E.def, p = E.product;
  E.el.innerHTML = `${pageHead({ crumbs: '<a href="/intern/produkte">Produkte</a> / ' + esc(d.name), title: esc(d.name),
    lead: `${p.live ? '<span class="badge gruen">live</span>' : '<span class="badge gelb">nicht live</span>'} ${p.publishedVersion ? `Version ${p.publishedVersion} ist veröffentlicht.` : 'Noch nie freigegeben.'} ${p.hasDraft ? 'Sie bearbeiten den <b>Entwurf</b>.' : 'Der Entwurf entspricht der Live-Version.'}`,
    acts: `${!E.readOnly ? `<button class="btn ghost" data-act="saveNow">${icon('save', 's')} Speichern</button>` : ''}<a class="btn ghost" href="/konfigurator?p=${encodeURIComponent(E.id)}&entwurf=1" target="_blank">${icon('eye', 's')} Vorschau öffnen</a>${can('freigabe') ? `<button class="btn primary" data-step="freigabe">${icon('flag', 's')} Freigeben …</button>` : ''}` })}
    <div class="editor"><nav class="steps" id="steps"></nav><section id="stepBody"></section></div>`;
  paintSteps(); paintStep();
}
function issuesFor(step) { const s = STEPS.find(x => x.id === step); return (E.issues || []).filter(i => s.areas.includes(i.area)); }
function paintSteps() {
  const el = $('#steps'); if (!el) return;
  el.innerHTML = STEPS.map((s, i) => { const iss = issuesFor(s.id); const err = iss.filter(x => x.level === 'fehler').length, warn = iss.filter(x => x.level === 'warnung').length;
    return `<button data-step="${s.id}" ${E.step === s.id ? 'aria-current="step"' : ''}><span class="no">${i + 1}</span><span>${esc(s.name)}</span>${err ? `<span class="err" title="${err} Fehler">${err}</span>` : warn ? `<span class="warn" title="${warn} Warnungen">${warn}</span>` : ''}</button>`; }).join('') + `<div class="savestate" id="saveState"></div>`;
  paintSaveState();
}
function paintStep() {
  if (E.preview && E.step !== 'darstellung') { E.preview.dispose(); E.preview = null; }
  const body = $('#stepBody');
  const i = STEPS.findIndex(s => s.id === E.step);
  body.innerHTML = (RENDER[E.step] || RENDER.grund)() + `<div class="ed-foot">${i > 0 ? `<button class="btn ghost lg" data-step="${STEPS[i - 1].id}">${icon('arrowL', 's')} ${esc(STEPS[i - 1].name)}</button>` : '<span></span>'}${i < STEPS.length - 1 ? `<button class="btn dark lg" data-step="${STEPS[i + 1].id}">Weiter: ${esc(STEPS[i + 1].name)} ${icon('arrowR', 's')}</button>` : ''}</div>`;
  $$('.field', body).forEach((field,index) => { const label = $('label',field), control = $('input:not([type=hidden]),select,textarea',field); if (label && control && !label.htmlFor) { control.id ||= 'editor-field-' + index; label.htmlFor = control.id; } });
  if (E.readOnly) $$('input, select, textarea, [data-act]', body).forEach(x => { if (!x.dataset.ro) x.disabled = true; });
  if (E.step === 'darstellung') { initPreview(); inspectCurrentModel(); }
  if (E.step === 'pruefen') runChecks();
}

/* ---------------- Datenbindung ---------------- */
function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
function setPath(obj, path, val) {
  const ks = path.split('.'); let o = obj;
  for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null) o[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[ks[i]]; }
  const last = ks[ks.length - 1];
  if (val === undefined) delete o[last]; else o[last] = val;
}
const SKIP = Symbol('skip');
/** „1.234,50“ / „1234,5“ / „1234.5“ → Zahl; ungültig → NaN */
function parseNum(v) {
  let s = String(v ?? '').trim().replace(/\s|€/g, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d*)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(',', '.');
  return s === '' || s === '-' ? NaN : Number(s);
}
function readVal(el) {
  const t = el.dataset.type;
  if (el.type === 'checkbox') return el.checked;
  if (t === 'number') { if (el.value.trim() === '') return el.dataset.emptynull ? null : undefined; const n = parseNum(el.value); return Number.isFinite(n) ? n : SKIP; }
  if (t === 'pct') { const n = parseNum(el.value); return Number.isFinite(n) ? n / 100 : SKIP; }
  return el.value;
}
function onInput(e) {
  if (e.target.dataset.actNum) { const n = parseNum(e.target.value); if (Number.isFinite(n)) { getPath(E.def, e.target.dataset.actNum)[e.target.dataset.op] = n; changed(); } return; }
  const el = e.target.closest('[data-bind]'); if (!el || el.tagName === 'SELECT' || el.type === 'checkbox') return;
  const v = readVal(el); if (v === SKIP) return;
  setPath(E.def, el.dataset.bind, v); changed();
  if (el.dataset.bind?.startsWith('model.')) schedulePreview();
  if (el.dataset.live) refreshLive(el.dataset.live);
}
function onChange(e) {
  if (special(e.target)) return;
  const el = e.target.closest('[data-bind]');
  if (el && (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'number')) { const v = readVal(el); if (v === SKIP) return; setPath(E.def, el.dataset.bind, v); changed(); if (el.dataset.bind?.startsWith('model.')) schedulePreview(); if (el.dataset.rerender !== undefined) paintStep(); else if (el.dataset.live) refreshLive(el.dataset.live); return; }
  const f = e.target.closest('[data-file]'); if (f && f.files.length) { upload(f.dataset.file, [...f.files]); f.value = ''; }
  const fl = e.target.closest('[data-filter]'); if (fl) { if (fl.value === '') delete E.artFilter[fl.dataset.filter]; else E.artFilter[fl.dataset.filter] = fl.value; E.artPage = 0; paintStep(); }
}
function refreshLive(what) { if (what === 'preview') schedulePreview(); }
function onClick(e) {
  const st = e.target.closest('[data-step]'); if (st) { E.step = st.dataset.step; history.replaceState(null, '', `/intern/produkte/${encodeURIComponent(E.id)}?schritt=${E.step}`); paintSteps(); paintStep(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const a = e.target.closest('[data-act]'); if (!a || E.readOnly && !a.dataset.ro) return;
  if (a.dataset.act === 'previewMotion') { E.preview?.toggle(a.dataset.arg); return; }
  const fn = ACT[a.dataset.act]; if (fn) { e.preventDefault(); Promise.resolve(fn(a.dataset.arg, a)).catch(err => toast(err.message, { kind: 'err', ms: 8000 })); }
}
const opts = (list, cur, { empty } = {}) => (empty !== undefined ? `<option value="">${esc(empty)}</option>` : '') + list.map(([v, n]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('');
const chars = () => E.def.characteristics || (E.def.characteristics = []);
const slugify = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
function uniqueId(base, list) { let id = slugify(base) || 'neu'; let k = 2; while (list.some(x => String(x.id) === id)) id = slugify(base) + '-' + k++; return id; }
function attrsOf(ch) { const s = new Set(); for (const v of ch.values || []) for (const k of Object.keys(v)) if (!RESERVED.has(k) && typeof v[k] !== 'object') s.add(k); return [...s]; }

/* =====================================================================
   Schritte
   ===================================================================== */
const RENDER = {};

RENDER.grund = () => {
  const d = E.def;
  return `${helpBox('Grunddaten', 'Name und Texte erscheinen in der Produktwelt und im Konfigurator. Schreiben Sie so, wie Sie es einem Kunden am Telefon erklären würden.')}
  <div class="card ed-card"><h3>Produkt</h3><div class="grid2">
    <div class="field"><label>Produktname</label><input data-bind="name" value="${esc(d.name)}"></div>
    <div class="field"><label>Kurzbezeichnung (fest)</label><input value="${esc(d.id)}" disabled><div class="help">Wird in Adressen und Exporten verwendet und kann nicht geändert werden.</div></div>
    <div class="field"><label>Bereich</label><select data-bind="family">${opts(Object.entries(FAM), d.family)}</select></div>
    <div class="field"><label>Kategorie (Untergruppe)</label><input data-bind="category" value="${esc(d.category || '')}" placeholder="z. B. Werkstatt- & Materialschränke"></div>
    <div class="field" style="grid-column:1/-1"><label>Einzeiler (unter dem Namen)</label><input data-bind="tagline" value="${esc(d.tagline || '')}" maxlength="160"></div>
    <div class="field" style="grid-column:1/-1"><label>Beschreibung</label><textarea data-bind="description" rows="5">${esc(d.description || '')}</textarea></div>
    <div class="field"><label>Marke</label><input data-bind="brand" value="${esc(d.brand || '')}"></div>
    <div class="field"><label>Datenstand</label><select data-bind="dataStatus">${opts([['katalog', 'Katalogdaten (SAP-Nummern geprüft)'], ['shop', 'Shopdaten (SAP-Nummern folgen)'], ['import', 'SAP-Import'], ['entwurf', 'Entwurf / unvollständig']], d.dataStatus)}</select></div>
  </div></div>
  <div class="card ed-card"><h3>Technische Daten (Kennwerte) <button class="btn quiet sm" data-act="addFact">${icon('plus', 's')} Kennwert</button></h3><p class="sub">Erscheinen auf der Produktkarte und unter „Technische Daten“.</p>
    <table class="vtable"><thead><tr><th>Bezeichnung</th><th>Wert</th><th></th></tr></thead><tbody>${(d.facts || []).map((f, i) => `<tr><td><input data-bind="facts.${i}.label" value="${esc(f.label)}"></td><td><input data-bind="facts.${i}.value" value="${esc(f.value)}"></td><td><button class="icn del" data-act="delFact" data-arg="${i}" title="Entfernen">${icon('trash', 's')}</button></td></tr>`).join('')}</tbody></table></div>
  <div class="card ed-card"><h3>Nummern &amp; Preise</h3><div class="grid3">
    <div class="field"><label>Präfix der Endproduktnummer</label><input data-bind="numbering.prefix" value="${esc((d.numbering || {}).prefix || '')}" maxlength="6"><div class="help">z. B. „FS“ → FS-7KQ2M9XA-T</div></div>
    <div class="field"><label>Mehrwertsteuer in %</label><input data-bind="pricing.vat" data-type="pct" type="number" step="1" value="${Math.round(((d.pricing || {}).vat ?? 0.19) * 100)}"></div>
    <div class="field"><label>Preisquelle (Hinweis für Kunden)</label><input data-bind="pricing.source" value="${esc((d.pricing || {}).source || '')}"></div>
  </div></div>
  <div class="card ed-card"><h3>Quellen <button class="btn quiet sm" data-act="addSource">${icon('plus', 's')} Quelle</button></h3><p class="sub">Woher stammen Maße, Nummern und Preise? (Katalog, SAP-Liste, Datenblatt)</p>
    <table class="vtable"><thead><tr><th>Titel</th><th>Adresse (optional)</th><th>Stand</th><th></th></tr></thead><tbody>${(d.sources || []).map((s, i) => `<tr><td><input data-bind="sources.${i}.title" value="${esc(s.title || '')}"></td><td><input data-bind="sources.${i}.url" value="${esc(s.url || '')}"></td><td style="width:150px"><input data-bind="sources.${i}.date" value="${esc(s.date || '')}" placeholder="2026-10-06"></td><td><button class="icn del" data-act="delSource" data-arg="${i}">${icon('trash', 's')}</button></td></tr>`).join('')}</tbody></table></div>
  ${d.externalUrl !== undefined ? `<div class="card ed-card"><h3>Externer Konfigurator</h3><div class="field"><label>Adresse</label><input data-bind="externalUrl" value="${esc(d.externalUrl)}"></div></div>` : ''}`;
};

/* ---------- Bilder & 3D ---------- */
RENDER.darstellung = () => {
  const d = E.def, m = d.model || (d.model = { type: 'none' });
  const types = [['builder', 'cube', '3D-Baukasten', 'Das 3D-Modell entsteht automatisch aus Maßen und Auswahl (Schrank, Spind, Arbeitstisch, Container, Lochblech).'], ['glb', 'upload', 'Eigenes 3D-Modell (GLB)', 'Ein 3D-Modell aus CAD oder Blender hochladen; Bauteile je Auswahl ein-/ausblenden, Farben übernehmen.'], ['images', 'image', 'Nur Bilder', 'Fotos je Auswahl anzeigen – ohne 3D.'], ['none', 'eyeOff', 'Ohne Darstellung', 'Nur Texte und Stückliste.']];
  let model = '';
  if (m.type === 'builder') {
    const b = builderById(m.builder);
    model = `<div class="card ed-card"><h3>Welcher Baukasten?</h3><div class="big-choice">${BUILDERS.map(x => `<button data-act="setBuilder" data-arg="${x.id}" aria-pressed="${m.builder === x.id}"><b>${esc(x.name)}</b><span>${esc(x.description)}</span></button>`).join('')}</div></div>
    ${b ? `<div class="card ed-card"><h3>Einstellungen des 3D-Modells</h3><p class="sub">Legen Sie für jede Einstellung fest, ob sie <b>fest</b> ist oder <b>aus einer Auswahlmöglichkeit</b> kommt. Die Vorschau rechts zeigt sofort das Ergebnis.</p>
      <div class="map-layout"><div>${b.params.map(p => mapRow(p, (m.params || {})[p.id])).join('')}</div>
      <div class="pv-col"><div class="preview3d" id="pv"></div><div class="field" style="margin-top:10px"><label>Vorschau mit Vorlage</label><select id="pvPreset" data-ro="1" class="input">${opts((d.presets || []).map(p => [p.id, p.name]), '', { empty: 'Voreinstellungen' })}</select></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn quiet sm" data-act="pvTurn" data-ro="1">${icon('rotate', 's')} Drehen</button><button class="btn quiet sm" data-act="pvDoors" data-ro="1">${icon('door', 's')} Türen</button><button class="btn dark sm" data-act="thumbFrom3d">${icon('camera', 's')} Als Produktbild übernehmen</button></div></div></div></div>` : ''}`;
  } else if (m.type === 'glb') {
    model = `<div class="card ed-card"><h3>3D-Modell (GLB)</h3><p class="sub">Exportieren Sie das Modell aus CAD/Blender als <b>.glb</b> (Maßeinheit Meter, Boden = 0). Benennen Sie Bauteile, die je Auswahl erscheinen sollen, sprechend (z. B. „Tuer_links“).</p>
      ${m.url ? `<p>Aktuelles Modell: <a href="${esc(m.url)}" target="_blank">${esc(m.url)}</a></p>` : ''}
      <button class="btn ghost" data-act="pickModel">3D-Modell aus Medienbibliothek wählen</button><label class="dropzone" style="display:block;margin-top:12px">${icon('upload', 'l')}<div style="margin-top:8px"><b>GLB-Datei auswählen</b> oder hierher ziehen</div><input type="file" accept=".glb" data-file="glb" hidden></label>
      <div class="grid2" style="margin-top:14px"><div class="field"><label>Maßstab (1 = Meter, 0.001 = Millimeter)</label><input data-bind="model.scale" data-type="number" value="${esc(m.scale ?? 1)}" data-live="preview"></div><div class="field"><label>Drehung um die Hochachse (Grad)</label><input data-bind="model.rotateY" data-type="number" value="${esc(m.rotateY ?? 0)}" data-live="preview"></div></div>
      <h4 style="margin:12px 0 6px">Bauteile ein-/ausblenden <button class="btn quiet sm" data-act="addNode">${icon('plus', 's')} Regel</button></h4>
      ${(m.nodes || []).map((n, i) => `<div class="rulecard"><div class="grid2"><div class="field"><label>Bauteilname im Modell</label><input data-bind="model.nodes.${i}.name" value="${esc(n.name)}" list="glbNodes"></div><div class="field"><label>sichtbar, wenn</label>${condEditor(`model.nodes.${i}.showIf`, n.showIf || [])}</div></div><button class="btn danger sm" data-act="delNode" data-arg="${i}">${icon('trash', 's')} Entfernen</button></div>`).join('') || '<p class="muted small">Keine – alle Bauteile werden immer gezeigt.</p>'}
      <h4 style="margin:12px 0 6px">Farben aus der Auswahl <button class="btn quiet sm" data-act="addMat">${icon('plus', 's')} Farbzuordnung</button></h4>
      ${(m.materials || []).map((x, i) => `<div class="maprow"><div class="lbl">Material im Modell<small>Name wie in Blender/CAD</small></div><input class="input" list="glbMaterials" data-bind="model.materials.${i}.name" value="${esc(x.name)}"><div style="display:flex;gap:8px"><select class="input" data-bind="model.materials.${i}.colorFrom">${opts(colorSources(), x.colorFrom, { empty: 'Farbe aus …' })}</select><button class="icn del" data-act="delMat" data-arg="${i}">${icon('trash', 's')}</button></div></div>`).join('')}
      ${modelFunctions(m)}<datalist id="glbNodes"></datalist><datalist id="glbMaterials"></datalist><datalist id="glbAnimations"></datalist><div id="modelInspection" class="model-inspection" role="status"></div><div class="preview3d" id="pv" style="margin-top:16px"></div></div>`;
  } else if (m.type === 'images') {
    model = `<div class="card ed-card"><h3>Bild je Auswahl <button class="btn quiet sm" data-act="addImgRule">${icon('plus', 's')} Bildregel</button></h3><p class="sub">Das erste passende Bild wird gezeigt. Ohne passende Regel erscheint das erste Produktbild. Tipp: Bilder können auch direkt an Werten hinterlegt werden (Schritt 3).</p>
      ${(m.images || []).map((x, i) => `<div class="rulecard"><div class="grid2"><div class="field"><label>Bild</label><select class="input" data-bind="model.images.${i}.url">${opts((d.images || []).map(u => [u, u.split('/').pop()]), x.url, { empty: '– Bild wählen –' })}</select></div><div class="field"><label>zeigen, wenn</label>${condEditor(`model.images.${i}.when`, x.when || [])}</div></div><button class="btn danger sm" data-act="delImgRule" data-arg="${i}">${icon('trash', 's')}</button></div>`).join('') || '<p class="muted small">Noch keine Bildregeln.</p>'}</div>`;
  }
  return `${helpBox('Bilder & 3D-Darstellung', 'Produktbilder erscheinen in der Produktwelt. Für die Darstellung im Konfigurator wählen Sie einen 3D-Baukasten (empfohlen), ein eigenes 3D-Modell oder reine Fotos.')}
  <div class="card ed-card"><h3>Produktbilder</h3><p class="sub">Das erste Bild ist das Titelbild in der Produktwelt. Erlaubt: JPG, PNG, WebP.</p>
    <div class="imgs">${(d.images || []).map((u, i) => `<div class="im"><img src="${esc(u)}" alt=""><div class="a"><button class="icn" data-act="imgLeft" data-arg="${i}" title="nach vorne">${icon('arrowL', 's')}</button><button class="icn del" data-act="imgDel" data-arg="${i}" title="entfernen">${icon('trash', 's')}</button></div></div>`).join('')}
      <label class="dropzone" style="width:220px;display:grid;place-items:center">${icon('upload', 'l')}<span>Bilder hochladen</span><input type="file" accept="image/*" multiple data-file="bild" hidden></label>
      <button class="dropzone" data-act="pickMedia" style="width:220px">${icon('image', 'l')}<span>Aus Medienbibliothek</span></button></div></div>
  <div class="card ed-card"><h3>Darstellung im Konfigurator</h3><div class="big-choice">${types.map(([k, i, t, s]) => `<button data-act="setModelType" data-arg="${k}" aria-pressed="${m.type === k}">${icon(i, 'l')}<b>${t}</b><span>${s}</span></button>`).join('')}</div></div>
  ${model}`;
};
function modelFunctions(m) {
  return `<div class="model-functions"><h4 style="margin-top:20px">Bewegungsfunktionen <button class="btn quiet sm" data-act="addMovement">${icon('plus','s')} Funktion hinzufügen</button></h4><p class="sub">Für Türen, Schubladen und Hubmechanik. Maße in Millimetern, Winkel in Grad. Der Drehpunkt muss zur tatsächlichen Konstruktion passen.</p>
  ${(m.movements || []).map((a,i) => `<div class="rulecard"><div class="grid2"><div class="field"><label>Bezeichnung für Kunden</label><input data-bind="model.movements.${i}.label" value="${esc(a.label)}"></div><div class="field"><label>Bauteil im 3D-Modell</label><input list="glbNodes" data-bind="model.movements.${i}.name" value="${esc(a.name)}"></div><div class="field"><label>Funktion</label><select data-bind="model.movements.${i}.kind">${opts([['door','Tür'],['slide','Schublade / Auszug'],['height','Höhenverstellung'],['custom','Andere Bewegung']],a.kind || (a.type === 'translate' ? 'slide' : 'door'))}</select></div><div class="field"><label>Bewegung</label><select data-bind="model.movements.${i}.type">${opts([['rotate','Drehen (Tür)'],['translate','Verschieben (Schublade / Hub)']],a.type)}</select></div><div class="field"><label>Achse im Bauteil</label><select data-bind="model.movements.${i}.axis">${opts([['x','X'],['y','Y (Hochachse)'],['z','Z']],a.axis)}</select></div><div class="field"><label>Geschlossen / Anfang (Grad oder mm)</label><input data-type="number" data-bind="model.movements.${i}.from" value="${esc(a.from)}"></div><div class="field"><label>Geöffnet / Ende (Grad oder mm)</label><input data-type="number" data-bind="model.movements.${i}.to" value="${esc(a.to)}"></div></div><details><summary>Drehpunkt im Bauteil einstellen (mm)</summary><div class="grid3">${['X','Y','Z'].map((n,j)=>`<div class="field"><label>${n}</label><input data-type="number" data-bind="model.movements.${i}.pivot.${j}" value="${esc((a.pivot||[])[j] || 0)}"></div>`).join('')}</div><p class="small muted">0 / 0 / 0 verwendet den im Modell angelegten Bauteilursprung.</p></details><button class="btn danger sm" data-act="delMovement" data-arg="${i}">Funktion entfernen</button></div>`).join('')}
  <h4 style="margin-top:20px">Animationen aus dem Modell <button class="btn quiet sm" data-act="addAnimation">${icon('plus','s')} Animation zuordnen</button></h4><p class="sub">Eine bereits im Modell enthaltene Animation wählen und verständlich benennen.</p>${(m.animations || []).map((a,i)=>`<div class="rulecard"><div class="grid2"><div class="field"><label>Animation im Modell</label><input list="glbAnimations" data-bind="model.animations.${i}.clip" value="${esc(a.clip)}"></div><div class="field"><label>Bezeichnung für Kunden</label><input data-bind="model.animations.${i}.label" value="${esc(a.label)}"></div></div><button class="btn danger sm" data-act="delAnimation" data-arg="${i}">Zuordnung entfernen</button></div>`).join('')}${m.animations===undefined ? '<small>Ohne eigene Zuordnung werden vorhandene Modellanimationen automatisch angeboten.</small>' : ''}</div>`;
}
async function inspectCurrentModel() {
  const url=E.def.model?.url, id=E.id;
  const host=$('#modelInspection'); if(!host || !url) return;
  try {
    if(E.modelInfoUrl!==url){ const match=/^\/media\/([a-z0-9]+)$/i.exec(url);if(!match){host.textContent='Für die Bauteilanalyse bitte ein Modell in die Medienbibliothek hochladen.';return;}const r=await api('/api/intern/medien/'+match[1]+'/analyse');if(E.id!==id||E.def.model?.url!==url)return;E.modelInfo=r.inspection;E.modelInfoUrl=url; }
    const info=E.modelInfo;if(!info)return;
    for(const [selector,list] of [['#glbNodes',info.nodes],['#glbMaterials',info.materials],['#glbAnimations',info.animations]]){const dl=$(selector);if(dl)dl.innerHTML=list.filter(n=>n.name).map(n=>`<option value="${esc(n.name)}">`).join('');}
    const current=$('#modelInspection');if(current)current.innerHTML=`<b>${info.nodes.length} Bauteile · ${info.materials.length} Materialien · ${info.animations.length} Animationen erkannt</b><small>${info.warnings.map(esc).join('<br>') || 'Bauteile und Materialien können jetzt aus den Vorschlagslisten gewählt werden.'}</small>`;
  } catch(err){const current=$('#modelInspection');if(current)current.textContent=err.message;}
}
function colorSources() {
  const out = [];
  for (const c of chars()) { if (c.type === 'quantity') continue; out.push([`{${c.id}}`, `${c.name} (Wert)`]); for (const a of attrsOf(c)) out.push([`{${c.id}.${a}}`, `${c.name} → ${a}`]); }
  return out;
}
function mapRow(p, cur) {
  const fromChar = typeof cur === 'string' && cur.includes('{');
  const path = `model.params.${p.id}`;
  let fixed = '';
  const val = cur === undefined || fromChar ? p.default : cur;
  if (p.type === 'enum') fixed = `<select class="input" data-bind="${path}" data-live="preview">${opts(p.options.map(o => [o.v, o.label]), val)}</select>`;
  else if (p.type === 'bool') fixed = `<label class="check"><input type="checkbox" data-bind="${path}" data-live="preview" ${val === true || val === 'true' ? 'checked' : ''}> ja</label>`;
  else if (p.type === 'ral') fixed = `<select class="input" data-bind="${path}" data-live="preview">${opts(Object.entries(RAL_COLORS).map(([k, c]) => [k, `RAL ${k} ${c.name}`]), val)}</select>`;
  else if (p.type === 'text') fixed = `<input class="input" data-bind="${path}" data-live="preview" value="${esc(val)}" placeholder="${esc(p.help || '')}">`;
  else fixed = `<input class="input" type="number" data-type="number" data-bind="${path}" data-live="preview" value="${esc(val)}">`;
  const src = fromChar ? `<div style="display:grid;gap:6px"><select class="input" data-bind="${path}" data-live="preview">${opts(colorSources().concat(numberSources()), cur)}</select>${!colorSources().concat(numberSources()).some(([v]) => v === cur) ? `<input class="input" data-bind="${path}" data-live="preview" value="${esc(cur)}" title="Formel">` : ''}</div>` : fixed;
  return `<div class="maprow"><div class="lbl">${esc(p.label)}${p.help ? `<small>${esc(p.help)}</small>` : ''}</div><select class="input" data-act-mode="${p.id}">${opts([['fest', 'fest'], ['merkmal', 'aus Auswahl']], fromChar ? 'merkmal' : 'fest')}</select><div data-modecell="${p.id}">${src}</div></div>`;
}
function numberSources() { return chars().filter(c => c.type === 'quantity').map(c => [`{${c.id}}`, `${c.name} (Anzahl)`]); }

/* Live-3D-Vorschau im Editor */
let pvTimer = 0, previewGeneration = 0;
function schedulePreview() { clearTimeout(pvTimer); pvTimer = setTimeout(updatePreview, 250); }
async function initPreview() {
  const host = $('#pv'); if (!host) return; const generation = ++previewGeneration; const productId = E.id;
  const sel = $('#pvPreset'); if (sel) sel.onchange = () => updatePreview();
  try {
    const [{ Stage }, mod] = await Promise.all([import('../stage.js'), import('../builders/index.js')]);
    if (generation !== previewGeneration || productId !== E.id || !host.isConnected || E.step !== 'darstellung') return;
    E.buildModel = mod.buildModel;
    if (E.preview) E.preview.dispose();
    E.preview = new Stage(host, { quality: 'standard' });
    E.preview.controls.enableZoom = false; // Mausrad scrollt die Seite, nicht das Modell
    host.insertAdjacentHTML('beforeend', '<div class="small muted" style="position:absolute;left:12px;bottom:10px;pointer-events:none">Mit der Maus ziehen zum Drehen</div>');
    await updatePreview(true);
  } catch (e) { host.innerHTML = `<div style="padding:20px" class="muted">3D-Vorschau nicht verfügbar: ${esc(e.message)}</div>`; }
}
async function updatePreview(first) {
  if (!E.preview || !E.buildModel || E.step !== 'darstellung') return;
  const stage = E.preview, generation = ++previewGeneration, def = structuredClone(E.def);
  try {
    const sel = $('#pvPreset'); const pr = sel && sel.value ? (E.def.presets || []).find(p => p.id === sel.value) : null;
    const ev = evaluate(def, pr ? pr.values : {});
    const g = await E.buildModel(def, ev.values);
    if (generation !== previewGeneration || E.preview !== stage || stage.disposed || E.step !== 'darstellung') { if (g) { const { disposeOwned } = await import('../stage.js'); disposeOwned(g); } return; }
    if (g) stage.setModel(g, { keepView: !first });
    let controls = $('#modelFunctionControls');
    if (!controls) { controls = document.createElement('div'); controls.id = 'modelFunctionControls'; controls.className = 'toolbar'; stage.host.after(controls); }
    controls.innerHTML = Object.entries(stage.anims).map(([id,a]) => `<button class="btn ghost" data-ro="1" data-act="previewMotion" data-arg="${esc(id)}">${esc(a.label || id)} testen</button>`).join('');
    if (E.def.model.type === 'glb' && g) { const names = []; g.traverse(o => { if (o.name && o.name !== 'Scene') names.push(o.userData.sourceNodeName || o.name); }); const dl = $('#glbNodes'); if (dl) dl.innerHTML = [...new Set(names)].map(n => `<option value="${esc(n)}">`).join(''); }
  } catch (e) { if (generation !== previewGeneration || stage.disposed) return; console.warn(e); toast('Vorschau: ' + e.message, { kind: 'err' }); }
}
function onModeChange(sel) {
  const pid = sel.dataset.actMode; if (!pid) return;
  const b = builderById(E.def.model.builder); const p = b.params.find(x => x.id === pid);
  E.def.model.params = E.def.model.params || {};
  if (sel.value === 'merkmal') { const first = (p.type === 'mm' || p.type === 'number' ? numberSources().concat(colorSources()) : colorSources())[0]; E.def.model.params[pid] = first ? first[0] : '{}'; }
  else E.def.model.params[pid] = p.default;
  changed(); $(`[data-modecell="${pid}"]`).innerHTML = mapRow(p, E.def.model.params[pid]).match(/<div data-modecell="[^"]+">([\s\S]*)<\/div><\/div>$/)[1];
  schedulePreview();
}

/* ---------- Auswahlmöglichkeiten ---------- */
RENDER.merkmale = () => {
  const d = E.def; const groups = d.groups || (d.groups = []);
  const gOpts = groups.map(g => [g.id, g.name]);
  return `${helpBox('Auswahlmöglichkeiten (in SAP: Merkmale und Merkmalswerte)', 'Jede Auswahlmöglichkeit ist eine Frage an den Kunden, z. B. „Breite“ mit den Werten „800 mm“, „1.000 mm“. Die <b>Kurzbezeichnung</b> wird intern verwendet, der <b>Code</b> erscheint im Typenschlüssel, der <b>SAP-Wert</b> im SAP-Export. Zusatzwerte (z. B. „korpus = 7035“) steuern das 3D-Modell.')}
  <div class="card ed-card"><h3>Kategorien (Karten im Konfigurator) <button class="btn quiet sm" data-act="addGroup">${icon('plus', 's')} Kategorie</button></h3><p class="sub">Reihenfolge = Reihenfolge im Konfigurator.</p>
    <table class="vtable"><thead><tr><th>Name</th><th>Kurzbezeichnung</th><th>Auswahlmöglichkeiten</th><th></th></tr></thead><tbody>${groups.map((g, i) => `<tr><td><input data-bind="groups.${i}.name" value="${esc(g.name)}"></td><td class="mono small">${esc(g.id)}</td><td>${chars().filter(c => c.group === g.id).length}</td><td style="white-space:nowrap"><button class="icn" data-act="groupUp" data-arg="${i}" title="nach oben">${icon('chevU', 's')}</button><button class="icn del" data-act="delGroup" data-arg="${i}" title="löschen">${icon('trash', 's')}</button></td></tr>`).join('')}</tbody></table></div>
  <div class="card ed-card"><h3>Auswahlmöglichkeiten (${chars().length}) <span style="display:flex;gap:8px"><button class="btn quiet sm" data-act="openAll" data-ro="1">Alle aufklappen</button><button class="btn dark sm" data-act="addChar">${icon('plus', 's')} Neue Auswahlmöglichkeit</button></span></h3>
    ${chars().map((c, i) => charBox(c, i, gOpts)).join('') || '<p class="muted">Noch keine Auswahlmöglichkeit. Beginnen Sie z. B. mit „Breite“.</p>'}</div>`;
};
function charBox(c, i, gOpts) {
  const type = c.type || 'choice';
  const p = `characteristics.${i}`;
  const isOpen = E.openChars.has(c.id);
  const vals = type === 'choice' ? `
    <table class="vtable"><thead><tr><th title="Voreinstellung">Std.</th><th>Anzeigename</th><th>Kurzbez.</th><th>Code</th><th>SAP-Wert</th>${c.display === 'swatches' ? '<th>Farbe</th>' : ''}<th>Beschreibung</th><th>Zusatz</th><th></th></tr></thead><tbody>
    ${(c.values || []).map((v, j) => `<tr><td><input type="radio" name="def_${i}" ${String(c.default ?? (c.values[0] || {}).id) === String(v.id) ? 'checked' : ''} data-act="setDefault" data-arg="${i}:${j}"></td>
      <td><input data-bind="${p}.values.${j}.name" value="${esc(v.name)}"></td><td class="mono tiny muted" style="width:90px" title="Interne Kennung (wird automatisch vergeben)">${esc(v.id)}</td>
      <td style="width:90px"><input data-bind="${p}.values.${j}.code" value="${esc(v.code ?? '')}"></td><td style="width:100px"><input data-bind="${p}.values.${j}.sap" value="${esc(v.sap ?? '')}"></td>
      ${c.display === 'swatches' ? `<td style="width:150px"><select data-bind="${p}.values.${j}.ral">${opts(Object.entries(RAL_COLORS).map(([k, x]) => [k, `${k} ${x.name}`]), v.ral || (RAL_COLORS[v.id] ? v.id : ''), { empty: 'automatisch' })}</select></td>` : ''}
      <td><input data-bind="${p}.values.${j}.description" value="${esc(v.description || '')}"></td>
      <td style="white-space:nowrap"><button class="btn quiet sm" data-act="editAttrs" data-arg="${i}:${j}" title="Zusatzwerte für 3D und Stückliste">${attrsOf({ values: [v] }).length || '+'}</button></td>
      <td style="white-space:nowrap"><button class="icn" data-act="valUp" data-arg="${i}:${j}">${icon('chevU', 's')}</button><button class="icn del" data-act="delVal" data-arg="${i}:${j}">${icon('trash', 's')}</button></td></tr>`).join('')}</tbody></table>
    <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn quiet sm" data-act="addVal" data-arg="${i}">${icon('plus', 's')} Wert hinzufügen</button><button class="btn quiet sm" data-act="pasteVals" data-arg="${i}">${icon('copy', 's')} Werte einfügen (Liste)</button></div>`
    : type === 'quantity' ? `<div class="grid3"><div class="field"><label>Minimum</label><input type="number" data-type="number" data-bind="${p}.min" value="${esc(c.min ?? 0)}"></div><div class="field"><label>Maximum</label><input type="number" data-type="number" data-bind="${p}.max" value="${esc(c.max ?? 10)}"></div><div class="field"><label>Schrittweite</label><input type="number" data-type="number" data-bind="${p}.step" value="${esc(c.step ?? 1)}"></div><div class="field"><label>Voreinstellung</label><input type="number" data-type="number" data-bind="${p}.default" value="${esc(c.default ?? 0)}"></div><div class="field"><label>Einheit</label><input data-bind="${p}.unit" value="${esc(c.unit || '')}" placeholder="z. B. mm, Stück"></div><div class="field"><label>Kürzel im Typenschlüssel</label><input data-bind="${p}.code" value="${esc(c.code || '')}"></div></div>`
    : `<div class="grid2"><div class="field"><label>Platzhalter</label><input data-bind="${p}.placeholder" value="${esc(c.placeholder || '')}"></div><div class="field"><label>Maximale Länge</label><input type="number" data-type="number" data-bind="${p}.maxLength" value="${esc(c.maxLength || 200)}"></div></div>`;
  const show = (c.showIf || []);
  return `<details class="charbox" data-char="${esc(c.id)}" ${isOpen ? 'open' : ''}><summary><span class="badge plain">${i + 1}</span><span><span class="t">${esc(c.name || '(ohne Namen)')}</span><br><span class="s">${esc({ choice: 'Auswahl', quantity: 'Anzahl', text: 'Freitext' }[type])} · ${type === 'choice' ? (c.values || []).length + ' Werte' : ''} · ${esc((E.def.groups.find(g => g.id === c.group) || {}).name || 'ohne Kategorie')}${show.length ? ' · nur sichtbar, wenn …' : ''}${c.scene ? ' · nur Darstellung' : ''}</span></span><span style="white-space:nowrap"><button class="icn" data-act="charUp" data-arg="${i}" title="nach oben">${icon('chevU', 's')}</button><button class="icn" data-act="charDup" data-arg="${i}" title="kopieren">${icon('copy', 's')}</button><button class="icn del" data-act="delChar" data-arg="${i}" title="löschen">${icon('trash', 's')}</button></span></summary>
    <div class="inner"><div class="grid3" style="margin-top:12px">
      <div class="field"><label>Name (sieht der Kunde)</label><input data-bind="${p}.name" value="${esc(c.name || '')}"></div>
      <div class="field"><label>Kategorie</label><select data-bind="${p}.group">${opts(gOpts, c.group, { empty: '– keine –' })}</select></div>
      <div class="field"><label>Art</label><select data-bind="${p}.type" data-rerender>${opts([['choice', 'Auswahl aus Werten'], ['quantity', 'Anzahl (Zahl)'], ['text', 'Freitext (z. B. Beschriftung)']], type)}</select></div>
      <div class="field"><label>Darstellung</label><select data-bind="${p}.display" data-rerender>${opts(Object.entries(DISPLAY).filter(([k]) => type === 'quantity' ? ['stepper', 'slider'].includes(k) : type === 'choice' ? !['stepper', 'slider'].includes(k) : false), c.display || '', { empty: 'automatisch' })}</select></div>
      <div class="field"><label>SAP-Merkmal</label><input data-bind="${p}.sapName" value="${esc(c.sapName || '')}" placeholder="z. B. FS_BREITE"></div>
      <div class="field"><label>Kurzbezeichnung (intern)</label><input value="${esc(c.id)}" disabled></div>
      <div class="field" style="grid-column:1/-1"><label>Hilfetext für Kunden</label><input data-bind="${p}.help" value="${esc(c.help || '')}"></div></div>
      <div class="field"><label>Nur sichtbar, wenn … (leer = immer sichtbar)</label>${condEditor(`${p}.showIf`, show)}</div>
      <div style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:10px"><label class="check"><input type="checkbox" data-bind="${p}.affectsNumber" ${c.affectsNumber === false ? '' : 'checked'}> beeinflusst die Endproduktnummer</label><label class="check"><input type="checkbox" data-bind="${p}.scene" ${c.scene ? 'checked' : ''}> nur für die Darstellung (kein Artikel)</label></div>
      ${vals}</div></details>`;
}
/** Bedingungseditor (Liste von „Merkmal ist/ist nicht Werte“), gebunden an pfad */
function condEditor(path, conds) {
  return `<div class="conds">${conds.map((c, k) => condRow(path, c, k)).join('')}<button class="btn quiet sm" data-act="addCond" data-arg="${path}">${icon('plus', 's')} Bedingung</button></div>`;
}
function condRow(path, c, k) {
  const ch = charById(E.def, c.c); const p = `${path}.${k}`;
  const op = c.notIn ? 'notIn' : c.min !== undefined ? 'min' : c.max !== undefined ? 'max' : 'in';
  const list = c.in || c.notIn || [];
  const valuesUi = !ch ? '' : ch.type === 'quantity' ? `<input class="input" type="number" style="max-width:120px" value="${esc(op === 'min' ? c.min : c.max)}" data-act-num="${p}" data-op="${op}">`
    : `<div class="chipsel">${(ch.values || []).map(v => `<button type="button" data-act="toggleCondVal" data-arg="${p}|${esc(v.id)}" aria-pressed="${list.map(String).includes(String(v.id))}">${esc(v.name)}</button>`).join('')}</div>`;
  return `<div class="line" style="display:grid;grid-template-columns:200px 130px 1fr auto;gap:8px;align-items:start;margin-bottom:8px">
    <select class="input" data-act-condchar="${p}">${opts(chars().map(x => [x.id, x.name]), c.c, { empty: '– Auswahlmöglichkeit –' })}</select>
    <select class="input" data-act-condop="${p}">${opts(ch && ch.type === 'quantity' ? [['min', 'mindestens'], ['max', 'höchstens']] : [['in', 'ist'], ['notIn', 'ist nicht']], op)}</select>
    ${valuesUi}<button class="icn del" data-act="delCond" data-arg="${p}">${icon('x', 's')}</button></div>`;
}

/* ---------- Regeln ---------- */
const EFF = [['only', 'nur erlauben'], ['not', 'nicht erlauben'], ['set', 'festlegen auf'], ['hide', 'ausblenden'], ['max', 'höchstens'], ['min', 'mindestens']];
RENDER.regeln = () => {
  const rules = E.def.rules || (E.def.rules = []);
  return `${helpBox('Regeln: Was passt zusammen?', 'Eine Regel lautet immer „<b>Wenn</b> … <b>dann</b> …“. Beispiel: <i>Wenn Gestell ist „elektrisch“, dann Gestellfarbe nur erlauben „Weißaluminium“.</i> Schreiben Sie eine kurze Begründung – Kunden sehen sie, wenn eine Auswahl nicht möglich ist. Kombinationen, die es laut Artikeltabelle nicht gibt, sperrt das System ohnehin automatisch.')}
  <div class="card ed-card"><h3>Regeln (${rules.length}) <button class="btn dark sm" data-act="addRule">${icon('plus', 's')} Neue Regel</button></h3>
  ${rules.map((r, i) => ruleCard(r, i)).join('') || '<p class="muted">Noch keine Regeln.</p>'}</div>`;
};
function ruleCard(r, i) {
  const effs = Array.isArray(r.then) ? r.then : r.then ? [r.then] : [];
  let plain = ''; try { plain = esc(describeRule(E.def, r)).replace(/^Wenn/, '<b>Wenn</b>').replace(', dann', ', <b>dann</b>'); } catch { plain = '(unvollständig)'; }
  return `<div class="rulecard ${r.enabled === false ? 'off' : ''}"><div class="plain">${plain}</div>
    <div style="font-weight:700;margin:6px 0">Wenn</div>${condEditor(`rules.${i}.when`, r.when || [])}
    <div style="font-weight:700;margin:12px 0 6px">dann</div>
    ${effs.map((e, k) => effRow(i, e, k, Array.isArray(r.then))).join('')}<button class="btn quiet sm" data-act="addEff" data-arg="${i}">${icon('plus', 's')} weitere Wirkung</button>
    <div class="field" style="margin-top:12px"><label>Begründung für Kunden</label><input data-bind="rules.${i}.message" value="${esc(r.message || '')}" placeholder="z. B. Das elektrische Gestell gibt es nur in Weißaluminium."></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><label class="check"><input type="checkbox" data-bind="rules.${i}.enabled" ${r.enabled === false ? '' : 'checked'} data-rerender> Regel aktiv</label><span style="flex:1"></span><button class="btn quiet sm" data-act="dupRule" data-arg="${i}">${icon('copy', 's')} Kopieren</button><button class="btn danger sm" data-act="delRule" data-arg="${i}">${icon('trash', 's')} Löschen</button></div></div>`;
}
function effRow(i, e, k, isArr) {
  const p = isArr ? `rules.${i}.then.${k}` : `rules.${i}.then`;
  const ch = charById(E.def, e.c);
  const act = e.hide ? 'hide' : e.set !== undefined ? 'set' : e.not ? 'not' : e.max !== undefined ? 'max' : e.min !== undefined ? 'min' : 'only';
  const list = e.only || e.not || (e.set !== undefined ? [e.set] : []);
  const vals = !ch || act === 'hide' ? '' : ch.type === 'quantity' ? `<input class="input" type="number" style="max-width:120px" value="${esc(e[act] ?? '')}" data-act-num="${p}" data-op="${act}">`
    : `<div class="chipsel">${(ch.values || []).map(v => `<button type="button" data-act="toggleEffVal" data-arg="${p}|${esc(v.id)}" aria-pressed="${list.map(String).includes(String(v.id))}">${esc(v.name)}</button>`).join('')}</div>`;
  return `<div style="display:grid;grid-template-columns:200px 150px 1fr auto;gap:8px;align-items:start;margin-bottom:8px">
    <select class="input" data-act-effchar="${p}">${opts(chars().map(x => [x.id, x.name]), e.c, { empty: '– Auswahlmöglichkeit –' })}</select>
    <select class="input" data-act-effop="${p}">${opts(ch && ch.type === 'quantity' ? EFF.filter(x => ['max', 'min', 'set', 'hide'].includes(x[0])) : EFF.filter(x => !['max', 'min'].includes(x[0])), act)}</select>
    ${vals}<button class="icn del" data-act="delEff" data-arg="${i}:${k}">${icon('x', 's')}</button></div>`;
}

/* ---------- Artikelnummern & Preise ---------- */
RENDER.artikel = () => {
  const pos = E.def.positions || (E.def.positions = []);
  return `${helpBox('Artikelnummern & Preise (Stückliste)', 'Der <b>Grundartikel</b> ist das Hauptprodukt: eine Tabelle, welche Kombination welche SAP-Materialnummer und welchen Preis hat. Nur Kombinationen aus dieser Tabelle sind bestellbar. <b>Zusatzpositionen</b> (Zubehör) kommen in die Stückliste, wenn ihre Bedingung erfüllt ist. Große Tabellen importieren Sie am einfachsten aus SAP (Menü „SAP-Liste importieren“).')}
  ${pos.map((p, i) => posCard(p, i)).join('')}
  <button class="btn dark" data-act="addPos">${icon('plus', 's')} Zusatzposition (Zubehör) anlegen</button>`;
};
function posCard(p, i) {
  const keys = p.keys || [];
  const rows = p.rows || [];
  const isMain = p.role === 'main';
  const filtered = rows.map((r, idx) => ({ r, idx })).filter(({ r }) => isMain ? Object.entries(E.artFilter).every(([k, v]) => String((r.v || {})[k] ?? '*') === v || (r.v || {})[k] === '*' || Array.isArray((r.v || {})[k]) && r.v[k].map(String).includes(v)) : true);
  const per = 40, page = isMain ? E.artPage : 0;
  const shown = filtered.slice(page * per, page * per + (isMain ? per : 200));
  const keyCell = (r, idx, k) => { const ch = charById(E.def, k); const v = (r.v || {})[k]; return `<td><select data-act-cell="${i}:${idx}:${esc(k)}">${opts([['*', '(alle)'], ...((ch && ch.values) || []).map(x => [x.id, x.name])], Array.isArray(v) ? v[0] : (v ?? '*'))}</select></td>`; };
  const qty = typeof p.qty === 'string' ? p.qty : String(p.qty ?? 1);
  return `<div class="card ed-card"><h3>${isMain ? 'Grundartikel' : 'Zusatzposition'}: ${esc(p.name || p.id)} ${!isMain ? `<button class="btn danger sm" data-act="delPos" data-arg="${i}">${icon('trash', 's')} Position löschen</button>` : ''}</h3>
    <div class="grid3" style="margin-top:10px"><div class="field"><label>Bezeichnung</label><input data-bind="positions.${i}.name" value="${esc(p.name || '')}"></div>
      <div class="field"><label>Gruppe in der Stückliste</label><input data-bind="positions.${i}.group" value="${esc(p.group || '')}"></div>
      ${isMain ? `<div class="field"><label>Gültige Kombinationen</label><label class="check"><input type="checkbox" data-bind="positions.${i}.restrict" ${p.restrict === false ? '' : 'checked'}> nur Kombinationen aus der Tabelle erlauben</label></div>` : `<div class="field"><label>Menge</label><select class="input" data-act-qty="${i}">${opts([['1', 'immer 1'], ...chars().filter(c => c.type === 'quantity').map(c => [`{${c.id}}`, `Anzahl aus „${c.name}“`]), ...chars().filter(c => attrsOf(c).includes('qty')).map(c => [`{${c.id}.qty}`, `Menge aus „${c.name}“ (Zusatzwert qty)`])], qty)}</select></div>`}</div>
    ${!isMain ? `<div class="field"><label>In die Stückliste, wenn …</label>${condEditor(`positions.${i}.when`, p.when || [])}</div>` : ''}
    <div class="field"><label>Spalten der Tabelle (von welchen Auswahlmöglichkeiten hängt die Artikelnummer ab?)</label><div class="chipsel">${chars().filter(c => c.type !== 'text').map(c => `<button type="button" data-act="toggleKey" data-arg="${i}|${esc(c.id)}" aria-pressed="${keys.includes(c.id)}">${esc(c.name)}</button>`).join('')}</div></div>
    ${isMain && keys.length ? `<div class="toolbar" style="margin-top:6px">${keys.map(k => { const ch = charById(E.def, k); return ch ? `<select class="input" data-filter="${esc(k)}" style="min-width:150px">${opts((ch.values || []).map(v => [v.id, v.name]), E.artFilter[k] ?? '', { empty: ch.name + ': alle' })}</select>` : ''; }).join('')}
      <button class="btn quiet sm" data-act="bulkPrice" data-arg="${i}">${icon('euro', 's')} Preise ändern (%)</button><button class="btn quiet sm" data-act="missingRows" data-arg="${i}">${icon('search', 's')} Fehlende Kombinationen</button></div>` : ''}
    <div class="table-wrap" style="margin-top:8px"><table class="vtable"><thead><tr>${keys.map(k => `<th>${esc((charById(E.def, k) || {}).name || k)}</th>`).join('')}<th>SAP-Material</th><th>Shop-Nr.</th><th>Bezeichnung</th><th class="r">Preis netto €</th><th></th></tr></thead><tbody>
      ${shown.map(({ r, idx }) => `<tr class="${!r.sap && !r.shop ? 'missing' : ''}">${keys.map(k => keyCell(r, idx, k)).join('')}<td style="width:150px"><input data-bind="positions.${i}.rows.${idx}.sap" value="${esc(r.sap || '')}"></td><td style="width:100px"><input data-bind="positions.${i}.rows.${idx}.shop" value="${esc(r.shop || '')}"></td><td><input data-bind="positions.${i}.rows.${idx}.text" value="${esc(r.text || '')}"></td><td class="num" style="width:110px"><input data-bind="positions.${i}.rows.${idx}.price" data-type="number" data-emptynull="1" value="${r.price ?? ''}" placeholder="auf Anfrage"></td><td><button class="icn del" data-act="delRow" data-arg="${i}:${idx}">${icon('trash', 's')}</button></td></tr>`).join('') || `<tr><td colspan="${keys.length + 5}" class="muted">Keine Zeilen${Object.keys(E.artFilter).length && isMain ? ' für diesen Filter' : ''}.</td></tr>`}
    </tbody></table></div>
    <div class="pager"><button class="btn quiet sm" data-act="addRow" data-arg="${i}">${icon('plus', 's')} Zeile${isMain && Object.keys(E.artFilter).length ? ' (mit Filterwerten)' : ''}</button><span style="flex:1"></span>${isMain && filtered.length > per ? `<button class="btn quiet sm" data-act="artPage" data-arg="-1" ${page ? '' : 'disabled'}>${icon('arrowL', 's')}</button><span>Zeilen ${page * per + 1}–${Math.min(filtered.length, (page + 1) * per)} von ${filtered.length}</span><button class="btn quiet sm" data-act="artPage" data-arg="1" ${(page + 1) * per < filtered.length ? '' : 'disabled'}>${icon('arrowR', 's')}</button>` : `<span>${filtered.length} Zeilen</span>`}</div></div>`;
}

/* ---------- Vorlagen ---------- */
RENDER.vorlagen = () => {
  const pr = E.def.presets || (E.def.presets = []);
  return `${helpBox('Vorlagen', 'Vorlagen sind fertige Zusammenstellungen für typische Einsätze (z. B. „Montagearbeitsplatz“). Kunden starten damit schneller. Felder ohne Angabe nutzen die Voreinstellung.')}
  <div class="card ed-card"><h3>Vorlagen (${pr.length}) <button class="btn dark sm" data-act="addPreset">${icon('plus', 's')} Neue Vorlage</button></h3>
  ${pr.map((p, i) => `<div class="rulecard"><div class="grid2"><div class="field"><label>Name</label><input data-bind="presets.${i}.name" value="${esc(p.name || '')}"></div><div class="field"><label>Kurzbeschreibung</label><input data-bind="presets.${i}.description" value="${esc(p.description || '')}"></div></div>
    <div class="grid3">${chars().filter(c => c.type !== 'text').map(c => `<div class="field"><label>${esc(c.name)}</label>${c.type === 'quantity' ? `<input type="number" data-type="number" data-bind="presets.${i}.values.${c.id}" value="${esc((p.values || {})[c.id] ?? '')}" placeholder="Voreinstellung">` : `<select data-bind="presets.${i}.values.${c.id}">${opts((c.values || []).map(v => [v.id, v.name]), (p.values || {})[c.id] ?? '', { empty: '(Voreinstellung)' })}</select>`}</div>`).join('')}</div>
    <div style="display:flex;gap:8px"><a class="btn ghost sm" target="_blank" href="/konfigurator?p=${encodeURIComponent(E.id)}&entwurf=1&vorlage=${encodeURIComponent(p.id)}">${icon('eye', 's')} Vorschau</a><span style="flex:1"></span><button class="btn danger sm" data-act="delPreset" data-arg="${i}">${icon('trash', 's')} Löschen</button></div></div>`).join('') || '<p class="muted">Noch keine Vorlagen.</p>'}</div>`;
};

/* ---------- Prüfen & Testen ---------- */
RENDER.pruefen = () => `${helpBox('Prüfen vor der Freigabe', 'Das System prüft das Produkt wie ein zweiter Kollege: fehlende Angaben, widersprüchliche Regeln, Kombinationen ohne Artikelnummer, Preise. <b>Fehler</b> verhindern die Freigabe, <b>Warnungen</b> und <b>Hinweise</b> nicht. Öffnen Sie außerdem die Vorschau und spielen Sie typische Kundenwünsche durch.')}
  <div class="kpis"><div class="card kpi"><span class="n" id="kErr">–</span><span class="l">Fehler</span></div><div class="card kpi"><span class="n" id="kWarn">–</span><span class="l">Warnungen</span></div><div class="card kpi"><span class="n">${(E.combos || 0).toLocaleString('de-DE')}</span><span class="l">rechnerische Kombinationen</span></div><div class="card kpi"><span class="n" id="kTest">–</span><span class="l">Stichprobe ohne Artikel</span></div></div>
  <div class="card ed-card"><h3>Prüfbericht <span style="display:flex;gap:8px"><button class="btn quiet sm" data-act="runChecks" data-ro="1">${icon('rotate', 's')} Erneut prüfen</button><button class="btn quiet sm" data-act="runTest" data-ro="1">${icon('play', 's')} Stichprobe (500 Konfigurationen)</button><a class="btn primary sm" target="_blank" href="/konfigurator?p=${encodeURIComponent(E.id)}&entwurf=1">${icon('eye', 's')} Vorschau öffnen</a></span></h3><div id="issues"><span class="spinner"></span></div><div id="testRes"></div></div>`;
async function runChecks() {
  let iss;
  try { const r = await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/pruefen`, { method: 'POST', body: { definition: E.def } }); iss = r.issues; E.combos = r.combinations; }
  catch { iss = validateDefinition(E.def); }
  if (E.step !== 'pruefen' || !$('#issues')) return;
  const RANK = { fehler: 0, warnung: 1, hinweis: 2 }; iss = [...iss].sort((a, b) => (RANK[a.level] ?? 3) - (RANK[b.level] ?? 3));
  E.issues = iss; paintSteps();
  const err = iss.filter(i => i.level === 'fehler'), warn = iss.filter(i => i.level === 'warnung');
  $('#kErr').textContent = err.length; $('#kWarn').textContent = warn.length;
  const stepOf = area => (STEPS.find(s => s.areas.includes(area)) || STEPS[6]).id;
  $('#issues').innerHTML = iss.length ? iss.map(i => `<div class="issue ${i.level}"><span class="ic">${icon(i.level === 'fehler' ? 'err' : i.level === 'warnung' ? 'warn' : 'info', 's')}</span><div><b>${esc(i.area)}</b><br>${esc(i.message)}</div><button class="btn quiet sm" data-step="${stepOf(i.area)}">Beheben ${icon('arrowR', 's')}</button></div>`).join('') : `<div class="note ok">${icon('ok')}<span><b>Keine Auffälligkeiten.</b> Das Produkt kann freigegeben werden.</span></div>`;
}

/* ---------- Freigeben & Versionen ---------- */
RENDER.freigabe = () => {
  const p = E.product; const err = (E.issues || []).filter(i => i.level === 'fehler').length;
  return `${helpBox('Freigeben', 'Mit der Freigabe wird der Entwurf zur neuen Live-Version – Kunden sehen sie sofort (oder ab dem gewählten Datum). Gespeicherte Kundenkonfigurationen behalten ihre Version. Jede frühere Version können Sie als Entwurf zurückholen.')}
  <div class="card ed-card"><h3>Status</h3><dl class="kv"><dt>Sichtbarkeit</dt><dd>${p.live ? '<span class="badge gruen">live – für Kunden sichtbar</span>' : p.status === 'archiviert' ? '<span class="badge grau">archiviert</span>' : '<span class="badge gelb">nicht live</span>'}</dd><dt>Live-Version</dt><dd>${p.publishedVersion || '–'}</dd><dt>Entwurf</dt><dd>${p.hasDraft ? `geändert ${esc(relTime(E.savedAt))}` : 'keine offenen Änderungen'}</dd>${p.liveFrom ? `<dt>live ab</dt><dd>${esc(fmtDateTime(p.liveFrom))}</dd>` : ''}</dl>
    ${p.planned ? `<div class="note info" style="margin-top:14px"><span>Version ${p.planned.version}: ${p.planned.state === 'planned' ? 'Veröffentlichung' : 'Veröffentlicht'} am ${esc(fmtDateTime(p.planned.publishAt))}${p.planned.expireAt ? ' · Ende ' + esc(fmtDateTime(p.planned.expireAt)) : ''}.</span>${can('freigabe') ? '<button class="btn ghost sm" data-act="cancelPlan">Planung aufheben</button>' : ''}</div>` : ''}
    <div id="releaseDiff">${diffHtml()}</div></div>
  ${can('freigabe') ? `<div class="card ed-card"><h3>Entwurf freigeben</h3>
    ${err ? `<div class="note err" style="margin-bottom:14px">${icon('err')}<span>Es gibt noch <b>${err} Fehler</b>. Bitte unter „Prüfen &amp; Testen“ beheben.</span></div>` : ''}
    <div class="grid2"><div class="field"><label for="relNote">Was hat sich geändert? (für das Protokoll)</label><input id="relNote" class="input" placeholder="z. B. Preise 2027 übernommen, neue Farbe Enzianblau"></div><div class="field"><label for="relFrom">Live ab (optional)</label><input id="relFrom" class="input" type="datetime-local"><div class="help">Leer = sofort.</div><div class="field"><label for="relUntil">Sichtbar bis (optional, Ortszeit)</label><input id="relUntil" class="input" type="datetime-local"><small>Ohne Enddatum bleibt das Produkt sichtbar.</small></div></div></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary lg" data-act="publish" ${err ? 'disabled' : ''}>${icon('flag', 's')} Jetzt freigeben</button>${p.publishedVersion && p.hasDraft ? `<button class="btn ghost lg" data-act="discard">${icon('undo', 's')} Entwurf verwerfen</button>` : ''}</div></div>
  <div class="card ed-card"><h3>Sichtbarkeit</h3><div style="display:flex;gap:10px;flex-wrap:wrap">${p.live ? `<button class="btn ghost" data-act="setStatus" data-arg="offline">${icon('eyeOff', 's')} Offline nehmen</button>` : p.publishedVersion ? `<button class="btn ghost" data-act="setStatus" data-arg="live">${icon('eye', 's')} Wieder live schalten</button>` : ''}${p.status !== 'archiviert' ? `<button class="btn danger" data-act="setStatus" data-arg="archiviert">${icon('trash', 's')} Archivieren</button>` : ''}
    <div class="field" style="margin:0 0 0 auto;min-width:200px"><label>Reihenfolge in der Produktwelt</label><input id="sortNo" class="input" type="number" value="${esc(p.sort)}"></div><button class="btn quiet" data-act="saveSort" style="align-self:end">Übernehmen</button></div></div>` : ''}
  <div class="card ed-card"><h3>Gesicherte Arbeitsstände</h3><p class="sub">Beim Bearbeiten und Zurücksetzen werden vorherige Entwürfe erhalten. Zurückholen ändert die Kundenversion nicht.</p>
  <div class="table-wrap"><table class="table"><thead><tr><th>Arbeitsstand</th><th>Gespeichert</th><th>Bearbeiter</th><th></th></tr></thead><tbody>${E.history.map(h => `<tr><td>${h.revision}</td><td>${esc(fmtDateTime(h.savedAt))}</td><td>${esc(h.savedBy)}</td><td>${can('produkte') ? `<button class="btn quiet sm" data-act="restoreWorking" data-arg="${h.id}">Zurückholen</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="4">Noch keine früheren Arbeitsstände.</td></tr>'}</tbody></table></div></div>
  <div class="card ed-card"><h3>Versionen</h3><div class="table-wrap"><table class="table"><thead><tr><th>Version</th><th>Freigegeben</th><th>von</th><th>Änderung</th><th></th></tr></thead><tbody>${E.versions.map(v => `<tr><td><b>${v.version}</b>${v.version === p.publishedVersion && p.live ? ' <span class="badge gruen">live</span>' : ''}</td><td>${esc(fmtDateTime(v.published_at))}</td><td>${esc(v.published_by || '')}</td><td>${esc(v.note || '')}</td><td>${can('produkte') ? `<button class="btn quiet sm" data-act="restore" data-arg="${v.version}">${icon('undo', 's')} Als Entwurf zurückholen</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Noch keine Version.</td></tr>'}</tbody></table></div></div>`;
};
function diffHtml() {
  if (!E.product.publishedVersion) return '<p class="muted" style="margin-top:12px">Noch nie freigegeben – mit der ersten Freigabe wird das Produkt für Kunden sichtbar.</p>';
  if (!E.liveDef) { api(`/api/intern/produkte/${encodeURIComponent(E.id)}/version/${E.product.publishedVersion}`).then(r => { E.liveDef = r.definition; if (E.step === 'freigabe' && $('#releaseDiff')) $('#releaseDiff').innerHTML = diffHtml(); }).catch(() => {}); return '<p class="muted" style="margin-top:12px"><span class="spinner"></span> Änderungen werden ermittelt …</p>'; }
  const a = E.liveDef, b = E.def, out = [];
  const ids = l => new Set((l || []).map(x => x.id));
  const ca = ids(a.characteristics), cb = ids(b.characteristics);
  for (const c of b.characteristics || []) if (!ca.has(c.id)) out.push(`Neue Auswahlmöglichkeit „${c.name}“`);
  for (const c of a.characteristics || []) if (!cb.has(c.id)) out.push(`Auswahlmöglichkeit „${c.name}“ entfernt`);
  for (const c of b.characteristics || []) { const o = (a.characteristics || []).find(x => x.id === c.id); if (!o) continue; const va = ids(o.values), vb = ids(c.values); const add = (c.values || []).filter(v => !va.has(v.id)), rem = (o.values || []).filter(v => !vb.has(v.id)); if (add.length) out.push(`„${c.name}“: neue Werte ${add.map(v => '„' + v.name + '“').join(', ')}`); if (rem.length) out.push(`„${c.name}“: entfernte Werte ${rem.map(v => '„' + v.name + '“').join(', ')}`); }
  if ((a.rules || []).length !== (b.rules || []).length) out.push(`Regeln: ${(a.rules || []).length} → ${(b.rules || []).length}`);
  const rowsA = new Map((a.positions || []).flatMap(p => (p.rows || []).map(r => [p.id + JSON.stringify(r.v), r]))); let pc = 0, nc = 0;
  for (const p of b.positions || []) for (const r of p.rows || []) { const o = rowsA.get(p.id + JSON.stringify(r.v)); if (!o) nc++; else if (o.price !== r.price || o.sap !== r.sap) pc++; }
  if (nc) out.push(`${nc} neue Artikelzeilen`); if (pc) out.push(`${pc} geänderte Preise/Artikelnummern`);
  if (JSON.stringify(a.model) !== JSON.stringify(b.model)) out.push('3D-Darstellung geändert');
  if (a.name !== b.name || a.description !== b.description || a.tagline !== b.tagline) out.push('Texte geändert');
  return `<h4 style="margin:16px 0 8px">Änderungen gegenüber der Live-Version</h4>${out.length ? `<ul style="padding-left:18px;display:grid;gap:4px">${out.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted">Keine Unterschiede.</p>'}`;
}

/* =====================================================================
   Aktionen
   ===================================================================== */
const ACT = {
  addMovement() { (E.def.model.movements ||= []).push({id:uniqueId('funktion-'+(E.def.model.movements.length+1),E.def.model.movements),name:'',label:'Neue Funktion',kind:'door',type:'rotate',axis:'y',from:0,to:90,pivot:[0,0,0]});changed();paintStep(); },
  delMovement(i) { E.def.model.movements.splice(+i,1);changed();paintStep(); },
  addAnimation() { (E.def.model.animations ||= []).push({id:uniqueId('animation-'+(E.def.model.animations.length+1),E.def.model.animations),clip:'',label:'Neue Animation'});changed();paintStep(); },
  delAnimation(i) { E.def.model.animations.splice(+i,1);changed();paintStep(); },
  async pickModel() { const r=await api('/api/intern/medien?art=modell');const d=openDialog({title:'3D-Modell auswählen',body:`<div class="list">${r.items.map(m=>`<button class="row-item" data-model="${esc(m.url)}">${icon('cube')}<span><b>${esc(m.name)}</b><small>${Math.round(m.size/1024)} KB</small></span></button>`).join('')||'<p>Noch keine Modelle. Laden Sie zuerst eine GLB-Datei hoch.</p>'}</div>`});$$('[data-model]',d.el).forEach(b=>b.onclick=()=>{E.def.model.url=b.dataset.model;E.modelInfo=null;E.modelInfoUrl=null;changed();d.close();paintStep();}); },
  async saveNow() { await flush(); toast('Alle Änderungen sind gespeichert.', { kind: 'ok' }); },
  backupDraft() { const url = URL.createObjectURL(new Blob([JSON.stringify(E.def, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = E.id + '-entwurf.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); },
  async compareConflict() {
    const latest = await api('/api/intern/produkte/' + encodeURIComponent(E.id));
    const dialog = openDialog({ title: 'Gleichzeitige Bearbeitung', body: `<p>Der Serverstand wurde von <b>${esc(latest.product.draftUpdatedBy || 'einer anderen Person')}</b> geändert. Ihre Eingaben bleiben im Editor. Sie können sie als eigene Produktkopie sichern, ohne den anderen Stand zu überschreiben.</p><dl class="kv"><dt>Ihr Produktname</dt><dd>${esc(E.def.name)}</dd><dt>Aktueller Produktname</dt><dd>${esc(latest.definition.name)}</dd></dl><pre style="max-height:240px;overflow:auto;font-size:12px">${esc(JSON.stringify(latest.definition, null, 2))}</pre><button class="btn primary" id="conflictCopy">Meine Eingaben als Produktkopie sichern</button>` });
    $('#conflictCopy', dialog.el).onclick = async () => {
      try { const r = await api('/api/intern/produkte', { method: 'POST', body: { name: E.def.name + ' (Arbeitskopie)', definition: E.def } }); E.writer.saved = E.writer.generation; dialog.close(); toast('Ihre Eingaben sind in einer eigenen Arbeitskopie gesichert.', { kind: 'ok' }); go('/intern/produkte/' + r.id); }
      catch (err) { toast(err.message, { kind: 'err' }); }
    };
  },
  async cancelPlan() { await flush(); if (!(await confirmDialog({ title: 'Planung aufheben?', text: 'Der bereits sichtbare Kundenstand bleibt erhalten. Die geplante Version bleibt in der Versionshistorie.', ok: 'Planung aufheben' }))) return; await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/planung-aufheben`, { method: 'POST', body: { expectedRevision: E.writer.revision } }); await render(E.el, { id: E.id }); },
  async restoreWorking(historyId) { await flush(); if (!(await confirmDialog({ title: 'Arbeitsstand zurückholen?', text: 'Ihr bisheriger gespeicherter Entwurf bleibt in der Historie. Kunden sehen weiterhin ihre freigegebene Version.', ok: 'Zurückholen' }))) return; await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/arbeitsstand`, { method: 'POST', body: { historyId: Number(historyId), expectedRevision: E.writer.revision } }); await render(E.el, { id: E.id }); },
  addFact() { (E.def.facts = E.def.facts || []).push({ label: '', value: '' }); changed(); paintStep(); },
  delFact(i) { E.def.facts.splice(+i, 1); changed(); paintStep(); },
  addSource() { (E.def.sources = E.def.sources || []).push({ title: '', url: '', date: new Date().toISOString().slice(0, 10) }); changed(); paintStep(); },
  delSource(i) { E.def.sources.splice(+i, 1); changed(); paintStep(); },
  setModelType(t) { const m = E.def.model || {}; if (m.type === t) return; E.def.model = t === 'builder' ? { type: 'builder', builder: m.builder || 'cabinet', params: m.params || {} } : t === 'glb' ? { type: 'glb', url: m.url || '', scale: 1, rotateY: 0, nodes: [], materials: [] } : t === 'images' ? { type: 'images', images: [] } : { type: 'none' }; changed(); paintStep(); },
  setBuilder(b) { E.def.model.builder = b; E.def.model.params = suggestParams(b); changed(); paintStep(); toast('Einstellungen wurden – soweit erkennbar – automatisch den Auswahlmöglichkeiten zugeordnet. Bitte prüfen.'); },
  imgLeft(i) { i = +i; if (!i) return; const a = E.def.images; [a[i - 1], a[i]] = [a[i], a[i - 1]]; changed(); paintStep(); },
  imgDel(i) { E.def.images.splice(+i, 1); changed(); paintStep(); },
  async pickMedia() { const r = await api('/api/intern/medien?art=bild'); const d = openDialog({ title: 'Bild aus der Medienbibliothek', cls: 'wide', body: `<div class="imgs">${r.items.map(m => `<button class="im" data-url="${esc(m.url)}" style="cursor:pointer;padding:0"><img src="${esc(m.url)}" alt=""><div class="small" style="padding:4px">${esc(m.name)}</div></button>`).join('') || '<p class="muted">Noch keine Bilder hochgeladen.</p>'}</div>` }); $$('[data-url]', d.el).forEach(b => b.onclick = () => { (E.def.images = E.def.images || []).push(b.dataset.url); changed(); d.close(); paintStep(); }); },
  async thumbFrom3d() { if (!E.preview) return; const url = E.preview.snapshot({ width: 1200, height: 900, type: 'image/jpeg', quality: 0.9 }); const blob = dataUrlToBlob(url); const r = await api(`/api/intern/medien?name=${encodeURIComponent(E.id + '-vorschau.jpg')}&produkt=${encodeURIComponent(E.id)}`, { method: 'POST', raw: blob, headers: { 'Content-Type': 'image/jpeg' } }); E.def.images = [r.item.url, ...(E.def.images || []).filter(u => u !== r.item.url)]; changed(); paintStep(); toast('Produktbild aus der 3D-Ansicht übernommen.', { kind: 'ok' }); },
  pvTurn() { if (!E.preview) return; const v = E.preview.views(); E.pvView = ((E.pvView || 0) + 1) % v.length; E.preview.setView(v[E.pvView].id); },
  pvDoors() { if (!E.preview) return; for (const k of Object.keys(E.preview.anims)) if (k !== 'hoehe') E.preview.toggle(k); },
  addNode() { (E.def.model.nodes = E.def.model.nodes || []).push({ name: '', showIf: [] }); changed(); paintStep(); },
  delNode(i) { E.def.model.nodes.splice(+i, 1); changed(); paintStep(); },
  addMat() { (E.def.model.materials = E.def.model.materials || []).push({ name: '', colorFrom: '' }); changed(); paintStep(); },
  delMat(i) { E.def.model.materials.splice(+i, 1); changed(); paintStep(); },
  addImgRule() { (E.def.model.images = E.def.model.images || []).push({ url: '', when: [] }); changed(); paintStep(); },
  delImgRule(i) { E.def.model.images.splice(+i, 1); changed(); paintStep(); },
  /* Kategorien & Merkmale */
  async addGroup() { const n = await askText('Neue Kategorie', 'Name der Kategorie', 'z. B. Ausstattung'); if (!n) return; E.def.groups.push({ id: uniqueId(n, E.def.groups), name: n }); changed(); paintStep(); },
  groupUp(i) { i = +i; if (!i) return; const g = E.def.groups; [g[i - 1], g[i]] = [g[i], g[i - 1]]; changed(); paintStep(); },
  async delGroup(i) { const g = E.def.groups[+i]; if (chars().some(c => c.group === g.id)) { toast('Die Kategorie enthält noch Auswahlmöglichkeiten. Bitte diese zuerst einer anderen Kategorie zuordnen.', { kind: 'err' }); return; } E.def.groups.splice(+i, 1); changed(); paintStep(); },
  openAll() { chars().forEach(c => E.openChars.add(c.id)); paintStep(); },
  async addChar() { const n = await askText('Neue Auswahlmöglichkeit', 'Name (so sieht ihn der Kunde)', 'z. B. Breite'); if (!n) return; const id = uniqueId(n, chars()); chars().push({ id, name: n, group: (E.def.groups[0] || {}).id, type: 'choice', display: 'buttons', values: [{ id: 'wert-1', name: 'Wert 1', code: '' }], default: 'wert-1' }); E.openChars.add(id); changed(); paintStep(); setTimeout(() => { const el = $(`[data-char="${id}"]`); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50); },
  charUp(i) { i = +i; if (!i) return; const c = chars(); [c[i - 1], c[i]] = [c[i], c[i - 1]]; changed(); paintStep(); },
  charDup(i) { const c = JSON.parse(JSON.stringify(chars()[+i])); c.id = uniqueId(c.id + '-kopie', chars()); c.name += ' (Kopie)'; chars().splice(+i + 1, 0, c); E.openChars.add(c.id); changed(); paintStep(); },
  async delChar(i) {
    const c = chars()[+i]; const used = refsTo(c.id);
    if (!(await confirmDialog({ title: `„${esc(c.name)}“ löschen?`, text: used.length ? `Achtung, sie wird noch verwendet: ${used.map(esc).join(', ')}. Diese Verweise werden mit entfernt.` : 'Die Auswahlmöglichkeit wird aus dem Entwurf entfernt.', ok: 'Löschen', danger: true }))) return;
    chars().splice(+i, 1); removeRefs(c.id); changed(); paintStep();
  },
  setDefault(arg) { const [i, j] = arg.split(':').map(Number); const c = chars()[i]; c.default = c.values[j].id; changed(); },
  addVal(i) { const c = chars()[+i]; c.values = c.values || []; const id = uniqueId('wert-' + (c.values.length + 1), c.values); c.values.push({ id, name: 'Neuer Wert', code: '' }); E.openChars.add(c.id); changed(); paintStep(); },
  valUp(arg) { const [i, j] = arg.split(':').map(Number); if (!j) return; const v = chars()[i].values; [v[j - 1], v[j]] = [v[j], v[j - 1]]; E.openChars.add(chars()[i].id); changed(); paintStep(); },
  async delVal(arg) { const [i, j] = arg.split(':').map(Number); const c = chars()[i]; const v = c.values[j]; if (c.values.length <= 1) { toast('Es muss mindestens ein Wert bleiben.', { kind: 'err' }); return; } if (!(await confirmDialog({ title: `Wert „${esc(v.name)}“ löschen?`, text: 'Artikelzeilen mit diesem Wert werden ebenfalls entfernt.', ok: 'Löschen', danger: true }))) return; c.values.splice(j, 1); if (String(c.default) === String(v.id)) c.default = c.values[0].id; for (const p of E.def.positions || []) p.rows = (p.rows || []).filter(r => String((r.v || {})[c.id]) !== String(v.id)); E.openChars.add(c.id); changed(); paintStep(); },
  async pasteVals(i) {
    const c = chars()[+i];
    const t = await askText('Werte einfügen', 'Eine Zeile je Wert: Anzeigename; Code; SAP-Wert (Code und SAP-Wert optional) – z. B. aus Excel kopiert', '800 mm;08;800\n1.000 mm;10;1000', true);
    if (!t) return; let n = 0;
    for (const line of t.split(/\r?\n/)) { const [name, code, sap] = line.split(/[;\t]/).map(s => (s || '').trim()); if (!name) continue; c.values.push({ id: uniqueId(sap || code || name, c.values), name, code: code || '', sap: sap || '' }); n++; }
    E.openChars.add(c.id); changed(); paintStep(); toast(`${n} Werte hinzugefügt.`, { kind: 'ok' });
  },
  editAttrs(arg) {
    const [i, j] = arg.split(':').map(Number); const c = chars()[i]; const v = c.values[j];
    const attrs = Object.entries(v).filter(([k, x]) => !RESERVED.has(k) && typeof x !== 'object');
    const d = openDialog({ title: `Zusatzwerte für „${esc(v.name)}“`, sub: 'Zusatzwerte steuern das 3D-Modell (z. B. „korpus“ = 7035, „w“ = 1055) oder Mengen in der Stückliste („qty“ = 2). Sie erscheinen nicht beim Kunden.',
      body: `<table class="vtable" id="at"><thead><tr><th>Name</th><th>Wert</th><th></th></tr></thead><tbody>${attrs.map(([k, x]) => `<tr><td><input value="${esc(k)}"></td><td><input value="${esc(x)}"></td><td><button class="icn del" data-rm>${icon('trash', 's')}</button></td></tr>`).join('')}</tbody></table><button class="btn quiet sm" id="addA" style="margin-top:8px">${icon('plus', 's')} Zusatzwert</button>
        <div class="field" style="margin-top:14px"><label>Bild zu diesem Wert (optional)</label><input id="vImg" class="input" value="${esc(v.image || '')}" placeholder="/media/… (aus der Medienbibliothek kopieren)"></div>`,
      foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="okA">Übernehmen</button>` });
    const tb = d.$('#at tbody');
    d.$('#addA').onclick = () => tb.insertAdjacentHTML('beforeend', `<tr><td><input></td><td><input></td><td><button class="icn del" data-rm>${icon('trash', 's')}</button></td></tr>`);
    tb.onclick = e => { const b = e.target.closest('[data-rm]'); if (b) b.closest('tr').remove(); };
    d.$('#okA').onclick = () => {
      for (const [k] of attrs) delete v[k];
      $$('tr', tb).forEach(tr => { const [a, b] = $$('input', tr).map(x => x.value.trim()); if (a && !RESERVED.has(a)) v[a] = /^-?\d+(\.\d+)?$/.test(b) ? Number(b) : b; });
      const img = d.$('#vImg').value.trim(); if (img) v.image = img; else delete v.image;
      E.openChars.add(c.id); changed(); d.close(); paintStep();
    };
  },
  addCond(path) { const list = getPath(E.def, path) || []; list.push({ c: '', in: [] }); setPath(E.def, path, list); changed(); paintStep(); },
  delCond(p) { const ks = p.split('.'); const idx = +ks.pop(); const list = getPath(E.def, ks.join('.')); list.splice(idx, 1); changed(); paintStep(); },
  toggleCondVal(arg) { const [p, val] = arg.split('|'); const c = getPath(E.def, p); const key = c.notIn ? 'notIn' : 'in'; const l = (c[key] || []).map(String); c[key] = l.includes(val) ? l.filter(x => x !== val) : [...l, val]; changed(); paintStep(); },
  /* Regeln */
  addRule() { E.def.rules.push({ when: [{ c: '', in: [] }], then: { c: '', only: [] }, message: '' }); changed(); paintStep(); setTimeout(() => { const l = $$('.rulecard'); if (l.length) l[l.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 40); },
  dupRule(i) { E.def.rules.splice(+i + 1, 0, JSON.parse(JSON.stringify(E.def.rules[+i]))); changed(); paintStep(); },
  async delRule(i) { if (!(await confirmDialog({ title: 'Regel löschen?', text: 'Die Regel wird aus dem Entwurf entfernt.', ok: 'Löschen', danger: true }))) return; E.def.rules.splice(+i, 1); changed(); paintStep(); },
  addEff(i) { const r = E.def.rules[+i]; r.then = Array.isArray(r.then) ? r.then : r.then ? [r.then] : []; r.then.push({ c: '', only: [] }); changed(); paintStep(); },
  delEff(arg) { const [i, k] = arg.split(':').map(Number); const r = E.def.rules[i]; if (Array.isArray(r.then)) r.then.splice(k, 1); else r.then = []; changed(); paintStep(); },
  toggleEffVal(arg) { const [p, val] = arg.split('|'); const e = getPath(E.def, p); if (e.set !== undefined) e.set = val; else { const key = e.not ? 'not' : 'only'; const l = (e[key] || []).map(String); e[key] = l.includes(val) ? l.filter(x => x !== val) : [...l, val]; } changed(); paintStep(); },
  /* Artikel */
  addPos() { E.def.positions.push({ id: uniqueId('zubehoer', E.def.positions), name: 'Neues Zubehör', group: 'Zubehör', qty: 1, when: [], keys: [], rows: [{ v: {}, sap: '', shop: '', text: 'Neues Zubehör', price: null }] }); changed(); paintStep(); },
  async delPos(i) { if (!(await confirmDialog({ title: 'Zusatzposition löschen?', text: 'Die Position und ihre Artikeltabelle werden entfernt.', ok: 'Löschen', danger: true }))) return; E.def.positions.splice(+i, 1); changed(); paintStep(); },
  toggleKey(arg) { const [i, k] = arg.split('|'); const p = E.def.positions[+i]; p.keys = p.keys || []; p.keys = p.keys.includes(k) ? p.keys.filter(x => x !== k) : [...p.keys, k]; changed(); paintStep(); },
  addRow(i) { const p = E.def.positions[+i]; const v = {}; for (const k of p.keys || []) v[k] = E.artFilter[k] || '*'; (p.rows = p.rows || []).push({ v, sap: '', shop: '', text: '', price: null }); changed(); const per = 40; E.artPage = Math.floor((p.rows.length - 1) / per); paintStep(); },
  delRow(arg) { const [i, idx] = arg.split(':').map(Number); E.def.positions[i].rows.splice(idx, 1); changed(); paintStep(); },
  artPage(d) { E.artPage = Math.max(0, E.artPage + Number(d)); paintStep(); },
  async bulkPrice(i) {
    const t = await askText('Preise ändern', `Um wie viel Prozent sollen die Preise der ${Object.keys(E.artFilter).length ? 'gefilterten' : ''} Zeilen geändert werden? (z. B. 3,5 oder -2)`, '3');
    if (t === null || t === '') return; const pct = Number(String(t).replace(',', '.')); if (!Number.isFinite(pct)) { toast('Bitte eine Zahl eingeben.', { kind: 'err' }); return; }
    let n = 0; for (const r of E.def.positions[+i].rows) { if (!Object.entries(E.artFilter).every(([k, v]) => String((r.v || {})[k]) === v)) continue; if (typeof r.price === 'number') { r.price = Math.round(r.price * (1 + pct / 100) * 100) / 100; n++; } }
    changed(); paintStep(); toast(`${n} Preise um ${pct} % geändert.`, { kind: 'ok' });
  },
  missingRows(i) {
    const p = E.def.positions[+i]; const keys = p.keys || []; const cs = keys.map(k => charById(E.def, k)).filter(Boolean);
    let combos = [{}]; for (const c of cs) combos = combos.flatMap(o => (c.values || []).map(v => ({ ...o, [c.id]: String(v.id) })));
    if (combos.length > 5000) { toast(`${combos.length.toLocaleString('de-DE')} Kombinationen – bitte zuerst über die Filter eingrenzen.`, { kind: 'err' }); return; }
    const has = o => p.rows.some(r => Object.entries(r.v || {}).every(([k, v]) => v === '*' || (Array.isArray(v) ? v.map(String).includes(o[k]) : String(v) === o[k])));
    const miss = combos.filter(o => Object.entries(E.artFilter).every(([k, v]) => o[k] === v)).filter(o => !has(o));
    const d = openDialog({ title: `${miss.length} Kombinationen ohne Artikel`, sub: 'Diese Kombinationen sind derzeit nicht bestellbar. Sie können sie als leere Zeilen anlegen und Artikelnummern eintragen – oder bewusst gesperrt lassen.', cls: 'wide',
      body: miss.length ? `<div class="table-wrap" style="max-height:340px"><table class="table">${miss.slice(0, 200).map(o => `<tr>${cs.map(c => `<td>${esc(nameOf(c, o[c.id]))}</td>`).join('')}</tr>`).join('')}</table></div>${miss.length > 200 ? `<p class="small muted">… und ${miss.length - 200} weitere</p>` : ''}` : '<p>Alle Kombinationen haben einen Artikel.</p>',
      foot: miss.length ? `<button class="btn ghost" data-close>Schließen</button><button class="btn primary" id="addM">${miss.length} leere Zeilen anlegen</button>` : '<button class="btn primary" data-close>Schließen</button>' });
    const b = d.$('#addM'); if (b) b.onclick = () => { for (const o of miss) p.rows.push({ v: o, sap: '', shop: '', text: '', price: null }); changed(); d.close(); paintStep(); toast(`${miss.length} Zeilen angelegt – rot markiert, bis eine Nummer eingetragen ist.`, { kind: 'ok' }); };
  },
  /* Vorlagen */
  async addPreset() { const n = await askText('Neue Vorlage', 'Name der Vorlage', 'z. B. Montagearbeitsplatz'); if (!n) return; E.def.presets.push({ id: uniqueId(n, E.def.presets), name: n, description: '', values: {} }); changed(); paintStep(); },
  delPreset(i) { E.def.presets.splice(+i, 1); changed(); paintStep(); },
  /* Prüfen */
  runChecks() { runChecks(); },
  async runTest() { await flush(); $('#testRes').innerHTML = '<p style="margin-top:12px"><span class="spinner"></span> Teste 500 zufällige Konfigurationen …</p>'; const r = await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/testen`, { method: 'POST', body: { definition: E.def } }); $('#kTest').textContent = r.ohneArtikel; $('#testRes').innerHTML = `<div class="note ${r.ohneArtikel ? 'warn' : 'ok'}" style="margin-top:14px">${icon(r.ohneArtikel ? 'warn' : 'ok')}<span>Von ${r.gesamt} zufälligen Konfigurationen: <b>${r.ohneArtikel}</b> ohne Grundartikel, <b>${r.ohnePreis}</b> mit Positionen ohne Preis, <b>${r.angepasst}</b> wurden durch Regeln automatisch angepasst (normal).</span></div>`; },
  /* Freigabe */
  async publish() {
    await flush();
    if (!(await confirmDialog({ title: 'Jetzt freigeben?', text: 'Der Entwurf wird zur neuen Live-Version. Kunden sehen die Änderungen ' + ($('#relFrom').value ? 'ab dem gewählten Zeitpunkt.' : 'sofort.'), ok: 'Freigeben' }))) return;
    try {
      const from = $('#relFrom').value ? new Date($('#relFrom').value).toISOString() : null;
      const r = await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/freigeben`, { method: 'POST', body: { notiz: $('#relNote').value, liveAb: from, liveBis: $('#relUntil').value ? new Date($('#relUntil').value).toISOString() : null, expectedRevision: E.writer.revision } });
      toast(r.scheduled ? `Version ${r.version} ist eingeplant. Der bisherige Kundenstand bleibt bis dahin erhalten.` : `Version ${r.version} ist veröffentlicht.`, { kind: 'ok' }); render(E.el, { id: E.id });
    } catch (e) { toast(e.message, { kind: 'err', ms: 8000 }); if (e.details && e.details.issues) { E.issues = e.details.issues; E.step = 'pruefen'; paintSteps(); paintStep(); } }
  },
  async discard() { if (!(await confirmDialog({ title: 'Entwurf verwerfen?', text: 'Alle Änderungen seit der letzten Freigabe gehen verloren. Der Entwurf entspricht danach wieder der Live-Version.', ok: 'Verwerfen', danger: true }))) return; await flush(); await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/verwerfen`, { method: 'POST', body: { expectedRevision: E.writer.revision } }); toast('Entwurf verworfen.', { kind: 'ok' }); render(E.el, { id: E.id }); },
  async restore(v) { if (!(await confirmDialog({ title: `Version ${v} zurückholen?`, text: 'Der aktuelle Entwurf wird durch diese Version ersetzt. Live ändert sich erst nach einer Freigabe.', ok: 'Zurückholen' }))) return; await flush(); await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/zurueckholen`, { method: 'POST', body: { version: Number(v), expectedRevision: E.writer.revision } }); toast(`Version ${v} ist jetzt der Entwurf.`, { kind: 'ok' }); render(E.el, { id: E.id }); },
  async setStatus(s) { const txt = { offline: 'Das Produkt verschwindet aus der Produktwelt. Gespeicherte Konfigurationen bleiben erhalten.', live: 'Das Produkt erscheint wieder in der Produktwelt.', archiviert: 'Das Produkt wird archiviert und ist für Kunden nicht mehr sichtbar.' }[s]; if (!(await confirmDialog({ title: 'Sichtbarkeit ändern?', text: txt, ok: 'Ändern', danger: s === 'archiviert' }))) return; await flush(); await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/status`, { method: 'POST', body: { status: s, expectedRevision: E.writer.revision } }); render(E.el, { id: E.id }); },
  async saveSort() { await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/status`, { method: 'POST', body: { sort: Number($('#sortNo').value) } }); toast('Reihenfolge gespeichert.', { kind: 'ok' }); },
};
// Auswahlfelder ohne data-bind (Bedingungen, Wirkungen, Tabellenzellen, Mengen, Modus fest/aus Auswahl)
function special(t) {
  const d = t.dataset || {};
  if (d.actMode) { onModeChange(t); return true; }
  if (d.actCondchar) { const c = getPath(E.def, d.actCondchar); c.c = t.value; delete c.notIn; delete c.min; delete c.max; c.in = []; const ch = charById(E.def, t.value); if (ch && ch.type === 'quantity') { delete c.in; c.min = 1; } changed(); paintStep(); return true; }
  if (d.actCondop) { const c = getPath(E.def, d.actCondop); const vals = c.in || c.notIn || []; delete c.in; delete c.notIn; delete c.min; delete c.max; if (t.value === 'in' || t.value === 'notIn') c[t.value] = vals; else c[t.value] = 0; changed(); paintStep(); return true; }
  if (d.actEffchar) { const e2 = { c: t.value, only: [] }; const ch = charById(E.def, t.value); if (ch && ch.type === 'quantity') { delete e2.only; e2.max = 1; } setPath(E.def, d.actEffchar, e2); changed(); paintStep(); return true; }
  if (d.actEffop) { const e2 = getPath(E.def, d.actEffop); const vals = e2.only || e2.not || (e2.set !== undefined ? [e2.set] : []); for (const k of ['only', 'not', 'set', 'hide', 'max', 'min']) delete e2[k]; if (t.value === 'hide') e2.hide = true; else if (t.value === 'set') e2.set = vals[0] ?? ''; else if (t.value === 'max' || t.value === 'min') e2[t.value] = 0; else e2[t.value] = vals; changed(); paintStep(); return true; }
  if (d.actCell) { const [i, idx, k] = d.actCell.split(':'); const r = E.def.positions[+i].rows[+idx]; r.v = r.v || {}; if (t.value === '*') delete r.v[k]; else r.v[k] = t.value; changed(); return true; }
  if (d.actQty) { const p = E.def.positions[+d.actQty]; p.qty = t.value === '1' ? 1 : t.value; changed(); return true; }
  if (d.actNum) return true;
  return false;
}

/* Hilfsfunktionen */
function askText(title, label, placeholder = '', multi = false) {
  return new Promise(res => {
    const d = openDialog({ title, cls: 'narrow', body: `<div class="field"><label for="askT">${esc(label)}</label>${multi ? `<textarea id="askT" class="input" rows="6" placeholder="${esc(placeholder)}"></textarea>` : `<input id="askT" placeholder="${esc(placeholder)}">`}</div>`, foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="askOk">Übernehmen</button>`, onClose: r => res(r ?? null) });
    const ok = () => d.close(d.$('#askT').value.trim()); d.$('#askOk').onclick = ok; if (!multi) d.$('#askT').addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
  });
}
function refsTo(cid) {
  const out = []; const d = E.def;
  (d.rules || []).forEach((r, i) => { if (JSON.stringify(r).includes(`"c":"${cid}"`)) out.push(`Regel ${i + 1}`); });
  (d.positions || []).forEach(p => { if ((p.keys || []).includes(cid) || JSON.stringify(p.when || []).includes(`"c":"${cid}"`) || String(p.qty).includes(`{${cid}`)) out.push(`Position „${p.name}“`); });
  if (JSON.stringify(d.model || {}).includes(`{${cid}`)) out.push('3D-Modell');
  return out;
}
function removeRefs(cid) {
  const d = E.def; const strip = conds => (conds || []).filter(c => c.c !== cid);
  d.rules = (d.rules || []).map(r => ({ ...r, when: strip(r.when), then: Array.isArray(r.then) ? r.then.filter(t => t.c !== cid) : (r.then && r.then.c === cid ? [] : r.then) })).filter(r => (Array.isArray(r.then) ? r.then.length : r.then));
  for (const p of d.positions || []) { p.keys = (p.keys || []).filter(k => k !== cid); p.when = strip(p.when); for (const r of p.rows || []) if (r.v) delete r.v[cid]; }
  for (const c of chars()) c.showIf = strip(c.showIf);
  for (const pr of d.presets || []) if (pr.values) delete pr.values[cid];
  if (d.model && d.model.params) for (const [k, v] of Object.entries(d.model.params)) if (typeof v === 'string' && v.includes(`{${cid}`)) delete d.model.params[k];
}
/** Baukasten gewählt: Einstellungen anhand der Merkmalsnamen vorschlagen (Breite → width usw.) */
function suggestParams(builder) {
  const b = builderById(builder); const out = {};
  const find = re => chars().find(c => re.test(c.id + ' ' + (c.name || '')));
  const map = { width: /breite/i, height: /h(ö|oe)he/i, depth: /tiefe/i, bodyColor: /korpus|farbe/i, frontColor: /t(ü|ue)r|front|farbe/i, shelves: /fachb(ö|oe)den|b(ö|oe)den/i, compartments: /abteile/i, compWidth: /abteilbreite/i, base: /unterbau|sockel/i, lock: /schloss|verschluss/i, frame: /gestell/i, top: /platte/i };
  for (const p of b.params) {
    const re = map[p.id]; if (!re) continue; const c = find(re); if (!c) continue;
    const at = attrsOf(c);
    if (p.id === 'bodyColor' && at.includes('korpus')) out[p.id] = `{${c.id}.korpus}`;
    else if (p.id === 'frontColor' && at.includes('front')) out[p.id] = `{${c.id}.front}`;
    else out[p.id] = `{${c.id}}`;
  }
  return out;
}
async function upload(kind, files) {
  for (const f of files) {
    try {
      const r = await api(`/api/intern/medien?name=${encodeURIComponent(f.name)}&produkt=${encodeURIComponent(E.id)}`, { method: 'POST', raw: f, headers: { 'Content-Type': f.type || 'application/octet-stream' } });
      if (kind === 'glb') { E.def.model.url = r.item.url; E.modelInfo = r.inspection; E.modelInfoUrl = r.item.url; toast('3D-Modell hochgeladen.', { kind: 'ok' }); }
      else { E.def.images = [...(E.def.images || []), r.item.url]; }
      changed();
    } catch (e) { toast(`${f.name}: ${e.message}`, { kind: 'err' }); }
  }
  paintStep();
}
