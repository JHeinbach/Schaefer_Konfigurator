/* =====================================================================
   Mitarbeiterbereich – Produkt-Assistent (neue Produkte anlegen und pflegen)
   ---------------------------------------------------------------------
   Inhalt
     1. Zustand, Laden, Rechte
     2. Speichern: ausdrücklich per Knopf oder Ja beim Verlassen, mit Konfliktschutz (Revision)
     3. Prüfung: sofort im Browser (shared/product-check.js) + Modellprüfung vom Server
     4. Rahmen: Schrittleiste mit Fehlerzählern, Speicherstand, Befunde des Schritts
     5. Schritt 1 Grunddaten       – Name, Texte, Kennwerte, Produktbilder
     6. Schritt 2 Grundprodukt     – Baukasten (Einstellgrößen ↔ Merkmale) oder CAD/GLB: Leitfaden, Bauteile,
                                     Dehnzonen, Lochraster (schritt-grundprodukt.js); Upload → Optimierung →
                                     Bericht → Zuordnungen unter „Datei und weitere 3D-Einstellungen“; oder Bilder
        Schritt 3 Einbauten        – Fachböden, Schubladen, CAD-Teile in Fächer (schritt-grundprodukt.js)
     7. Schritt 4 Auswahl & Regeln – Reiter „Merkmale“: Kategorien, Merkmale, Werte (IDs entstehen automatisch)
     8.                              Reiter „Regeln“: „Wenn … dann …“ mit Pflicht-Begründung für Kunden
        Schritt 5 Varianten        – alle Konfigurationen als Bilder mit Prüfung (schritt-varianten.js)
     9. Schritt 6 Artikel & Preise – Grundartikel-Tabelle (alle Kombinationen erzeugen,
                                     aus Excel einfügen, Preise gesammelt setzen), Aufpreise
    10. Schritt 7 Prüfen & Veröffentlichen – Befundliste mit „Beheben“, Stichprobe,
                                     Vorlagen, Vorschau, Veröffentlichen, Versionen, Status
    11. Aktionen (Klicks) und Datenbindung (Eingaben)
    12. 3D-Vorschau

   Grundsätze: Kurzbezeichnungen (IDs) werden aus dem Namen erzeugt und danach
   nicht mehr geändert – so können Umbenennungen nichts kaputt machen. Beim
   Löschen von Merkmalen/Werten werden alle Verweise mit entfernt und vorher
   angezeigt. Jeder Befund nennt den Lösungsweg.
   ===================================================================== */
import { app, go, pageHead, helpBox, noteBox, fail, esc, icon, api, toast, $, $$ } from './app.js';
import { openDialog, confirmDialog, promptDialog, relTime, fmtDateTime, fmtEUR, errHtml, debounce } from '../ui.js';
import { checkProduct, STEPS } from '/shared/product-check.js';
import { evaluate, describeRule, renderTemplate, charById, valueOf, nameOf, combinationCount } from '/shared/engine.js';
import { BUILDERS, builderById } from '/shared/builders-meta.js';
import { COMPONENT_LIMIT } from '/shared/model-assembly.js';
import { switchModel, editorActionAllowed } from '/shared/model-editor.js';
import { ruleNodeRefs, withRuleNodeRefs, refContains } from '/shared/model-node-refs.js';
import { pickPreview, bindPreviewPicking, selectionIdentity } from '../preview-selection.js';
import { surfaceOptions } from '/shared/surface-library.js';
import { loadSurfaceLibrary } from '../surface-library.js';
import { uploadFile } from './upload.js';
import { createDraftSession } from '../draft-session.js';
import { groupCards, buttonCards, sectionCard } from './model-workflow.js';
import { GROUP_LIMIT } from '/shared/model-groups.js';
import { animationSections } from '/shared/animation-menu.js';
import { exportModelSection, replaceModelSection, MODEL_SECTIONS, sectionPrompt } from '/shared/model-rule-sections.js';
import { extractJson, modelOutline } from '/shared/ai-import.js';
import { createRackEditor } from './rack-produkt.js';
import { checkRackProductData, rackIssueStep } from '/shared/rack-product-check.js';
import { connectEditorPreview } from '../editor-preview.js';
import { createCoverTool } from './titelbild.js';
import { createProductSteps } from './schritt-grundprodukt.js';
import { createVariantsStep } from './schritt-varianten.js';
import { geometryChars } from '/shared/model-variants.js';

/* ---------------------------------------------------------------------
   1. Zustand
   --------------------------------------------------------------------- */
let editorEpoch = 0, draftSession = null;
// Titelbild der Produktübersicht (automatisch aus der Kundenansicht oder gewählte Ansicht)
const cover = createCoverTool({
  productId: () => E.id, previewUrl: () => previewUrl(), read: () => structuredClone(E.def),
  visiblePreview: () => E.customerPreview, product: () => E.product,
  onChange: () => { for (const el of $$('[data-cover-slot]', E.el)) el.innerHTML = cover.html({ withTake: el.dataset.coverSlot === 'take' }); },
});
const E = { el: null, id: '', def: null, revision: 0, product: null, versions: [], step: 'grunddaten', issues: [], serverIssues: [], canEdit: false, canPublish: false,
  save: { state: 'ok', at: null, msg: '' }, preview: null, buildModel: null, assets: {}, tableFilter: '', pending: false };

export async function render(el, { id, query }) {
  const epoch = ++editorEpoch;
  E.pickState = { mode: 'none', items: [], target: null }; E.previewView = null; E.nodeCatalogs = {}; E.groupHit = null;
  E.openChars = new Set(); E.openChar = null; E.previewWorkspace = 'customer'; E.valueDetails = new Set(); E.modelTabs = {}; E.openFolds = new Set(); E.foldBodies = new Map(); E.selectedAssembly = null;
  draftSession?.dispose(); E.upload?.abort(); E.upload = null; E.pending = false; E.publishing = false; E.operation = false; E.leaveQuestion = null; E.uploadBatch = false; E.activeComponent = ''; E.assets = {}; E.assetRequests = new Set(); E.invalid = new Set(); E.save = { state: 'ok', at: null, msg: '' };
  E.el = el; E.id = id; E.charTab = query.get('schritt') === 'regeln' ? 'regeln' : 'merkmale'; E.variantOpen = null; E.variants = null; E.testValues = null; E.hideFronts = undefined;
  E.step = query.get('schritt') === 'regeln' ? 'auswahl' : query.get('schritt') && STEPS.some(s => s.id === query.get('schritt')) ? query.get('schritt') : 'grunddaten';
  app.cleanup = () => {
    if (epoch !== editorEpoch) return;
    editorEpoch++; draftSession?.dispose(); E.upload?.abort(); disposePreview();
    el.removeEventListener('toggle', onFold, true);
    for (const type of ['input', 'change', 'click', 'dragover', 'dragleave', 'drop']) el.removeEventListener(type, type === 'input' || type === 'change' ? onInput : type === 'click' ? onClick : onDrop);
  };
  await loadSurfaceLibrary(true);
  if (!(await load())) return;
  for (const type of ['input', 'change', 'click', 'dragover', 'dragleave', 'drop']) el.addEventListener(type, type === 'input' || type === 'change' ? onInput : type === 'click' ? onClick : onDrop);
  el.addEventListener('toggle', onFold, true);
  setupSave(epoch); paint();
  // Neues Produkt ohne Bild für die Übersicht: im Hintergrund automatisch aus der Kundenansicht rendern
  if (E.canEdit) cover.refreshAuto();
}
async function load() {
  const epoch = editorEpoch, id = E.id;
  const r = await api(`/api/intern/produkte/${encodeURIComponent(id)}`);
  if (epoch !== editorEpoch) return false;
  E.def = strip(r.definition); E.revision = r.revision; E.product = r.product; E.versions = r.versions;
  E.canEdit = r.darfBearbeiten && E.product.status !== 'archiviert'; E.canPublish = r.darfFreigeben;
  E.serverIssues = (r.issues || []).filter(i => E.def.engine === 'rack' || i.step === 'darstellung' && i.area === 'Darstellung').map(i => E.def.engine === 'rack' ? { ...i, step: rackIssueStep(i.ref) } : i);
  E.rackCatalog = E.def.engine === 'rack' ? await api('/api/intern/rack/katalog') : null;
  if (epoch !== editorEpoch) return false;
  E.rackEditor = E.rackCatalog ? createRackEditor(E, E.rackCatalog, changed) : null;
  ensureShape(E.def); check(); return true;
}
const strip = d => { const x = structuredClone(d); delete x._draft; delete x._version; delete x._publishedAt; return x; };
function ensureShape(d) {
  d.characteristics ||= []; d.rules ||= []; d.groups ||= []; d.images ||= []; d.facts ||= []; d.presets ||= [];
  d.positions ||= []; if (d.engine !== 'rack' && !d.positions.some(p => p.role === 'main')) d.positions.unshift({ id: 'grundartikel', role: 'main', name: 'Grundartikel', group: 'Grundartikel', qty: 1, keys: [], rows: [], restrict: true });
  d.pricing ||= { currency: 'EUR', vat: 0.19, source: '' }; d.numbering ||= { prefix: d.id.replace(/-/g, '').slice(0, 5).toUpperCase() }; d.model ||= { type: 'none' };
}
const isRack = () => E.def?.engine === 'rack';
const previewUrl = () => isRack() ? `/rack?entwurf=${encodeURIComponent(E.id)}&editorVorschau=1` : `/konfigurator?p=${encodeURIComponent(E.id)}&editorVorschau=1`;
const savedPreviewUrl = () => isRack() ? `/rack?entwurf=${encodeURIComponent(E.id)}` : `/konfigurator?p=${encodeURIComponent(E.id)}&entwurf=1`;
const main = () => E.def.positions.find(p => p.role === 'main');
const chars = () => E.def.characteristics;

/* ---------------------------------------------------------------------
   2. Speichern
   --------------------------------------------------------------------- */
function setupSave(epoch = editorEpoch) {
  draftSession?.dispose();
  draftSession = createDraftSession({
    read: () => {
      if (E.invalid.size) throw { message: 'Eine Zahl ist noch ungültig.', hint: 'Bitte das markierte Zahlenfeld korrigieren, zum Beispiel 1.234,50.', code: 'eingabe_zahl' };
      return structuredClone(E.def);
    },
    write: async definition => {
      const r = await api(`/api/intern/produkte/${encodeURIComponent(E.id)}`, { method: 'PUT', body: { definition, expectedRevision: E.revision } });
      if (epoch !== editorEpoch) return;
      E.revision = r.revision; E.product.hasDraft = true; E.product.revision = r.revision; E.serverIssues = (r.issues || []).filter(i => E.def.engine === 'rack' || i.step === 'darstellung' && i.area === 'Darstellung').map(i => E.def.engine === 'rack' ? { ...i, step: rackIssueStep(i.ref) } : i);
    },
    onState: (state, error) => {
      if (epoch !== editorEpoch) return;
      E.pending = state !== 'ok';
      E.save = { state, at: state === 'ok' ? new Date() : E.save.at, msg: error?.message || '', hint: error?.hint || '' };
      updateLeaveGuard();
      check(); paintChrome();
      if (error?.code === 'veraltet') {
        draftSession.dispose();
        const d = openDialog({ title: 'Inzwischen von jemand anderem geändert', dismissable: false, body: '<p>Ihre Änderungen wurden nicht gespeichert, damit keine fremden Änderungen überschrieben werden. Sichern Sie Ihren Entwurf als Datei und laden Sie anschließend den aktuellen Stand.</p>', foot: '<button class="btn ghost" id="backup">Meinen Entwurf sichern</button><button class="btn primary" id="rl">Neuen Stand laden</button>' });
        d.$('#backup').onclick = () => {
          const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(E.def, null, 2)], { type: 'application/json' })); a.download = `${E.id}-entwurf.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        };
        d.$('#rl').onclick = async () => { if (await load()) { E.invalid.clear(); E.pending = false; E.save = { state: 'ok', at: new Date(), msg: '' }; setupSave(); app.leaveGuard = null; d.close(); paint(); } };
      }
    },
  });
}
function changed({ rerender = false } = {}) {
  if (!E.canEdit) return;
  check(); draftSession.mark();
  if (rerender) paintStep(); else if (E.step === 'darstellung' || E.step === 'einbauten') schedulePreview();
  if (E.step === 'einbauten') steps.checkInserts();
}
async function save() {
  if (E.upload || E.uploadBatch) { toast('Bitte den Upload zuerst abschließen oder abbrechen.', { kind: 'err' }); return false; }
  try { await draftSession?.save(); return !E.pending; } catch { return false; }
}
function updateLeaveGuard() { app.leaveGuard = E.pending || E.upload || E.uploadBatch || E.save.state === 'busy' || E.operation ? leaveGuard : null; }
function setOperation(active) { E.operation = active; lockUploadControls(active); updateLeaveGuard(); paintChrome(); }
async function savedStandRequired() {
  try { await draftSession?.wait(); } catch { return false; }
  if (E.pending) { toast('Bitte die Änderungen zuerst mit „Als Entwurf speichern“ sichern.', { kind: 'err', ms: 7000 }); return false; }
  return true;
}
async function leaveGuard() {
  if (E.operation) { toast('Bitte den laufenden Vorgang zuerst abschließen lassen.', { kind: 'err' }); return false; }
  if (E.leaveQuestion) return E.leaveQuestion;
  E.leaveQuestion = (async () => {
    try { await draftSession?.wait(); } catch { /* Bei Fehlern entscheiden die Nutzer über Speichern oder Verwerfen. */ }
    if (!E.pending && !E.upload && !E.uploadBatch) return true;
    const choice = await new Promise(resolve => {
      const d = openDialog({ title: 'Entwurf speichern?', body: `<p>Sie haben ungespeicherte Änderungen.</p>${E.upload ? '<p>Der laufende Upload wird beim Verlassen abgebrochen. Bereits zugeordnete Dateien können Sie speichern.</p>' : ''}<p>Mit „Ja“ speichern Sie den aktuellen Entwurf. Mit „Nein“ verlassen Sie die Bearbeitung ohne diese Änderungen zu speichern.</p>`, foot: '<button class="btn ghost" data-draft-no>Nein</button><button class="btn primary" data-draft-yes>Ja</button>', onClose: resolve });
      d.$('[data-draft-no]').onclick = () => d.close(false); d.$('[data-draft-yes]').onclick = () => d.close(true);
    });
    if (choice === undefined) return false;
    E.upload?.abort();
    // Die Queue darf nach einem bewussten Abbruch keine weitere Datei mehr zuordnen.
    if (E.uploadBatch) { E.uploadBatch = false; E.uploadBatchCancelled = true; }
    if (!choice) return true;
    // Ein abgebrochener Upload fügt nichts mehr hinzu; bereits zugeordnete Teile sind in E.def.
    E.upload = null; lockUploadControls(false);
    return save();
  })();
  try { return await E.leaveQuestion; } finally { E.leaveQuestion = null; }
}

/* ---------------------------------------------------------------------
   3. Prüfung
   --------------------------------------------------------------------- */
function check() { const issues = isRack() ? checkRackProductData(E.def, E.rackCatalog).map(i => ({ ...i, step: rackIssueStep(i.step) })) : checkProduct(E.def); E.issues = [...issues, ...E.serverIssues.filter(s => !issues.some(i => i.message === s.message))]; }
const issuesOf = step => E.issues.filter(i => i.step === step);
const LEVEL = { fehler: ['err', 'Muss behoben werden'], warnung: ['warn', 'Sollte geklärt werden'], hinweis: ['info', 'Empfehlung'] };
const issueHtml = (i, jump = true) => `<div class="issue ${i.level}"><span class="ic">${icon(LEVEL[i.level][0] === 'info' ? 'info' : 'warn', 's')}</span><div><b>${esc(i.message)}</b>${i.hint ? `<div class="small muted" style="margin-top:3px">${esc(i.hint)}</div>` : ''}</div>${jump ? `<button class="btn ${i.level === 'fehler' ? 'primary' : 'ghost'} sm" data-act="goIssue" data-arg="${E.issues.indexOf(i)}">Zur Stelle ${icon('arrowR', 's')}</button>` : `<span class="small muted">${LEVEL[i.level][1]}</span>`}</div>`;

/* Befund → genaue Stelle im Assistenten: Schritt, Modell-Reiter, aufzuklappende Bereiche und Element zum Hervorheben.
   Modellbefunde tragen path (z. B. model.movements.2), Produktbefunde ref (merkmal:…, regel:…, artikel). */
const MODEL_TAB = { nodes: 'sichtbarkeit', materials: 'oberflaechen', movements: 'animationen', animations: 'animationen', buttons: 'animationen', assemblies: 'baugruppen', repetitions: 'geometrie', transforms: 'geometrie', dimensions: 'geometrie', components: 'dateien' };
function issueTarget(i) {
  const m = /^(model(?:\.components\.\d+\.model)?)\.([a-zA-Z]+)(?:\.(\d+))?/.exec(i.path || '');
  if (m && m[2] === 'inserts') return { step: 'einbauten', folds: m[3] !== undefined ? [`model.inserts.${m[3]}`] : [], selector: m[3] !== undefined ? `[data-fold="model.inserts.${m[3]}"]` : '#stepIssues' };
  if (m) {
    const [, modelPath, key, idx] = m, tab = MODEL_TAB[key] || 'dateien';
    const folds = idx !== undefined ? [`${modelPath}.${key}.${idx}`] : key === 'components' ? ['model.montage'] : tab === 'dateien' ? [modelPath + '.report'] : [];
    // Feld innerhalb des Eintrags nach dem Inhalt der Meldung wählen (Bauteil, Achse, Grenzen, Drehpunkt …)
    const item = `${modelPath}.${key}.${idx}`, field = idx === undefined ? '' : /Bauteil|Baugruppe|Ziel/.test(i.message) ? `[data-model-target="${item}"], [data-node-rule="${item}"]` : /Achse/.test(i.message) ? `[data-path="${item}.axis"]` : /Grenzen/.test(i.message) ? `[data-path="${item}.to"]` : /Drehpunkt/.test(i.message) ? `[data-path="${item}.pivot.0"]` : /Clip/.test(i.message) ? `[data-path="${item}.clip"]` : /Anzahl/.test(i.message) ? `[data-path="${item}.count"]` : /Abstand/.test(i.message) ? `[data-path="${item}.step"]` : /benennen|Bezeichnung/.test(i.message) ? `[data-path="${item}.label"]` : '';
    return { step: 'darstellung', modelPath, tab, folds, field, selector: folds.length ? `[data-fold="${folds[0]}"]` : `[data-path^="${modelPath}.${key}"]` };
  }
  const ref = String(i.ref || '');
  if (ref.startsWith('regel:')) return { step: 'auswahl', charTab: 'regeln', folds: [`rules.${ref.slice(6)}`], selector: `[data-rule="${ref.slice(6)}"]`, field: /Begründung/.test(i.message) ? `[data-path="rules.${ref.slice(6)}.message"]` : '' };
  const charId = ref.startsWith('merkmal:') ? ref.slice(8) : ref && charById(E.def, ref) ? ref : '';
  if (charId) return { step: 'auswahl', charTab: 'merkmale', char: charId, selector: `[data-char="${CSS.escape(charId)}"]` };
  if (ref === 'artikel') return { step: 'artikel', selector: '#stepBody .editor-table, #stepBody .ed-card' };
  if (i.step === 'grunddaten') return { step: 'grunddaten', selector: /name/i.test(i.message) ? '[data-path="name"]' : /kategorie/i.test(i.message) ? '[data-path="category"]' : /bild|3d/i.test(i.message) ? '.cover-tool, [data-path="images"]' : '#stepBody .ed-card' };
  return { step: i.step, selector: '#stepIssues' };
}
function focusIssue(i) {
  if (!i) return;
  if (E.upload) { toast('Bitte den Upload zuerst abschließen lassen oder über Abbrechen beenden.', { kind: 'err' }); return; }
  if (E.invalid.size) { toast('Bitte zuerst die ungültigen Zahlenfelder korrigieren.', { kind: 'err' }); return; }
  const t = issueTarget(i);
  E.step = t.step || i.step;
  if (t.charTab) E.charTab = t.charTab;
  if (t.modelPath) showModelTab(t.modelPath, t.tab);
  for (const f of t.folds || []) E.openFolds.add(f);
  if (t.char) E.openChars.add(t.char);
  paint();
  setTimeout(() => {
    const el = (t.selector && $(t.selector, E.el)) || $('#stepIssues', E.el); if (!el) return;
    if (el.tagName === 'DETAILS' && !el.open) el.open = true;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    const input = el.matches('input, select, textarea') ? el : (t.field && el.querySelector(t.field)) || el.querySelector('input:not([type=radio]):not([type=checkbox]):not([type=file]), select, textarea');
    input?.focus({ preventScroll: true });
  }, 80);
}
/* Felder mit offenen Fehlern im aktuellen Schritt rot markieren – Fehler sind ohne Suchen sichtbar */
function markIssues() {
  for (const x of $$('.has-issue', E.el)) { x.classList.remove('has-issue'); x.removeAttribute('data-issue'); }
  for (const i of issuesOf(E.step)) {
    if (i.level === 'hinweis') continue;
    const t = issueTarget(i), el = t.step === E.step && t.selector !== '#stepIssues' && $(t.selector, E.el);
    if (!el) continue;
    el.classList.add('has-issue'); el.dataset.issue = i.level;
    if (!el.title) el.title = i.message;
  }
}

/* ---------------------------------------------------------------------
   4. Rahmen
   --------------------------------------------------------------------- */
function paint() {
  const p = E.product;
  E.el.innerHTML = pageHead({ title: esc(E.def.name || 'Produkt'), crumbs: '<a href="/intern/produkte">Produkte</a> ›',
    lead: `${p.live ? `<span class="badge gruen">veröffentlicht · Version ${p.publishedVersion}</span>` : p.status === 'archiviert' ? '<span class="badge grau">archiviert</span>' : '<span class="badge gelb">nicht öffentlich</span>'} · Produkt bearbeiten`,
    acts: `<a id="savedPreview" class="btn ghost" href="${savedPreviewUrl()}" target="_blank" rel="noopener">${icon('eye', 's')} Gespeicherten Stand ansehen</a>` })
    + (!E.canEdit ? noteBox('eye', 'Nur ansehen', E.product.status === 'archiviert' ? 'Das Produkt ist archiviert. Zum Bearbeiten im Schritt „Prüfen & Veröffentlichen“ wieder auf „offline“ setzen.' : 'Ihre Rolle darf dieses Produkt nicht ändern.') : '')
    + `<div class="editor"><aside><nav class="steps" id="steps"></nav><div class="savestate" id="sv"></div><section id="todo" class="todo" aria-live="polite" aria-label="Offene Punkte"></section><div id="draftButtons" style="display:grid;gap:8px;margin-top:12px"></div></aside><div id="stepBody"></div></div>`;
  paintChrome(); paintStep();
}
function paintChrome() {
  $('#steps', E.el).innerHTML = STEPS.map((s, i) => { const iss = issuesOf(s.id), e = iss.filter(x => x.level === 'fehler').length, w = iss.filter(x => x.level === 'warnung').length;
    return `<button data-act="goStep" data-arg="${s.id}" aria-label="${i + 1} ${s.title}" title="${s.title}" ${s.id === E.step ? 'aria-current="step"' : ''}><span class="no">${i + 1}</span><span>${s.short || s.title}<span class="step-sub">${s.sub}</span></span>${e ? `<span class="err" title="${e} Fehler">${e}</span>` : w ? `<span class="warn" title="${w} Warnungen">${w}</span>` : ''}</button>`; }).join('');
  const s = E.save;
  $('#sv', E.el).innerHTML = !E.canEdit ? '<span class="muted">schreibgeschützt</span>' : s.state === 'busy' ? '<span class="dot busy"></span> Speichert …' : s.state === 'dirty' ? '<span class="dot" style="background:var(--warn)"></span> Ungespeicherte Änderungen' : s.state === 'err' ? `<span class="dot" style="background:var(--err)"></span><span><b>Nicht gespeichert</b><br>${esc(s.msg)}${s.hint ? `<br>${esc(s.hint)}` : ''}<br><button type="button" class="btn ghost sm" data-act="saveDraft">Erneut als Entwurf speichern</button></span>` : `<span class="dot"></span> ${s.at ? `Gespeichert ${s.at.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : 'Gespeicherter Stand'}`;
  $('#draftButtons', E.el).innerHTML = E.canEdit ? `<button class="btn primary" data-act="saveDraft" ${!E.pending || E.save.state === 'busy' || E.upload || E.uploadBatch || E.operation ? 'disabled' : ''}>Als Entwurf speichern</button>${E.product.hasDraft ? `<button class="btn ghost sm" data-act="deleteDraft" ${E.save.state === 'busy' || E.upload || E.uploadBatch || E.operation ? 'disabled' : ''}>${icon('trash', 's')} Entwurf löschen</button>` : ''}` : '';
  paintPublishState();
  const box = $('#stepIssues', E.el); if (box) box.innerHTML = issuesBox(E.step);
  paintTodo(); markIssues();
}
/* „Offene Punkte“ in der klebenden Schrittleiste: immer sichtbar, Klick öffnet die Liste, jeder Eintrag springt zur Stelle */
function paintTodo() {
  const el = $('#todo', E.el); if (!el) return;
  const open = E.issues.filter(i => i.level !== 'hinweis'), errors = open.filter(i => i.level === 'fehler');
  const wasOpen = !!el.querySelector('details[open]');
  el.className = 'todo ' + (errors.length ? 'bad' : open.length ? 'warn' : 'good');
  el.innerHTML = !open.length ? `<span class="todo-pill">${icon('check', 's')} Keine offenen Fehler</span>`
    : `<details ${wasOpen ? 'open' : ''}><summary class="todo-pill">${icon('warn', 's')} ${errors.length ? `${errors.length} Fehler offen` : `${open.length} Punkt${open.length === 1 ? '' : 'e'} klären`}<span class="chev">▾</span></summary>
      <div class="todo-list"><p class="small muted">Klicken Sie auf einen Punkt – der Assistent öffnet genau die betroffene Stelle.</p>
      <ol>${open.slice(0, 12).map(i => `<li><button type="button" data-act="goIssue" data-arg="${E.issues.indexOf(i)}" class="${i.level}"><span class="st">${esc(STEPS.find(s => s.id === i.step)?.title.split(' ')[0] || '')}</span><span class="tx">${esc(i.message)}</span>${icon('arrowR', 's')}</button></li>`).join('')}</ol>
      ${open.length > 12 ? `<button type="button" class="btn quiet sm" data-act="goStep" data-arg="pruefen">Alle ${open.length} ansehen</button>` : ''}</div></details>`;
}
function paintPublishState() {
  const button = $('[data-act="publish"]', E.el);
  if (button) button.disabled = !E.product.hasDraft || E.pending || E.issues.some(i => i.level === 'fehler') || !!E.publishing;
  const hint = $('#publishHint', E.el); if (hint) hint.textContent = E.pending ? 'Bitte Änderungen zuerst als Entwurf speichern.' : !E.product.hasDraft && E.product.publishedVersion ? 'Keine Änderungen seit der letzten Veröffentlichung.' : '';
  const preview = $('#savedPreview', E.el); if (preview) { preview.setAttribute('aria-disabled', String(E.pending)); preview.title = E.pending ? 'Für die Vorschau bitte zuerst als Entwurf speichern.' : 'Gespeicherten Stand im Konfigurator öffnen'; }
}
const issuesBox = step => {
  const iss = issuesOf(step), errors = iss.filter(i => i.level === 'fehler').length;
  // Fehler sind sofort sichtbar (aufgeklappt); reine Hinweise bleiben eingeklappt
  return iss.length ? `<details class="step-issues ${errors ? 'bad' : ''}" ${errors || iss.some(i => i.level === 'warnung') ? 'open' : ''}><summary>${icon(errors ? 'warn' : 'info', 's')}<span>${errors ? `${errors} Fehler in diesem Schritt – bitte beheben` : `${iss.length} Hinweis${iss.length === 1 ? '' : 'e'} zu diesem Schritt`}</span><span class="small muted">ein-/ausklappen</span></summary><div>${iss.map(i => issueHtml(i)).join('')}</div></details>` : '';
};
function paintStep() {
  const focused = document.activeElement, focusPath = focused?.dataset?.path;
  const selection = focusPath && typeof focused.selectionStart === 'number' ? [focused.selectionStart, focused.selectionEnd] : null;
  const invalidInputs = new Map($$('[data-path][aria-invalid="true"]', E.el).map(input => [input.dataset.path, input.value]));
  for (const fold of $$('[data-fold]', E.el)) { if (fold.open) E.openFolds.add(fold.dataset.fold); else E.openFolds.delete(fold.dataset.fold); }
  for (const fold of $$('[data-char]', E.el)) { if (fold.open) E.openChars.add(fold.dataset.char); else E.openChars.delete(fold.dataset.char); }
  E.foldBodies.clear();
  disposePreview();
  const i = STEPS.findIndex(s => s.id === E.step), s = STEPS[i];
  const rackFields = isRack() && ['auswahl', 'artikel'].includes(E.step);
  const body = (rackFields ? '<section class="card ed-card"><h3>Katalogausführung</h3><div id="rackFields"></div></section>' : '') + { grunddaten: stepBasics, darstellung: stepModel, einbauten: stepInserts, auswahl: stepChoices, varianten: variants.html, artikel: stepArticles, pruefen: stepPublish }[E.step]();
  $('#stepBody', E.el).innerHTML = `<header class="step-intro"><span class="eyebrow">Schritt ${i + 1} von ${STEPS.length}</span><h2>${s.title}</h2><p>${s.sub}</p></header><div id="stepIssues">${E.step === 'pruefen' ? '' : issuesBox(E.step)}</div>${body}
    <div class="ed-foot">${i > 0 ? `<button class="btn ghost" data-act="goStep" data-arg="${STEPS[i - 1].id}">${icon('arrowL', 's')} ${STEPS[i - 1].title}</button>` : '<span></span>'}${i < STEPS.length - 1 ? `<button class="btn primary" data-act="goStep" data-arg="${STEPS[i + 1].id}">Weiter: ${STEPS[i + 1].title} ${icon('arrowR', 's')}</button>` : ''}</div>`;
  for (const fold of $$('[data-fold]', E.el)) fold.open = E.openFolds.has(fold.dataset.fold);
  for (const input of $$('[data-path]', E.el)) if (invalidInputs.has(input.dataset.path)) { input.value = invalidInputs.get(input.dataset.path); input.setAttribute('aria-invalid', 'true'); input.style.borderColor = 'var(--err)'; }
  if (focusPath) { const next = $$('[data-path]', E.el).find(input => input.dataset.path === focusPath); if (next) { next.focus({ preventScroll: true }); if (selection) next.setSelectionRange?.(...selection); } }
  if (rackFields) E.rackEditor.mount($('#rackFields', E.el), E.step);
  if (isRack() && E.step === 'pruefen') E.rackEditor.mount($('#rackPresets', E.el), 'pruefen');
  wrapEditorTables($('#stepBody', E.el)); enhanceLongSelects($('#stepBody', E.el));
  if (!E.canEdit) $$('#stepBody input, #stepBody select, #stepBody textarea, #stepBody [data-edit]', E.el).forEach(x => { x.disabled = true; });
  paintPublishState();
  if (E.upload || E.uploadBatch || E.operation) lockUploadControls(true);
  if (E.step === 'darstellung' || E.step === 'einbauten') initPreview();
  if (E.step === 'varianten') variants.after().catch(fail);
  markIssues();
  history.replaceState(null, '', `?schritt=${E.step}`);
}

/* ---------------------------------------------------------------------
   Formular-Helfer
   --------------------------------------------------------------------- */
const fld = (label, path, { help = '', type = 'text', area = false, ph = '', value } = {}) => {
  const v = value !== undefined ? value : getPath(E.def, path), id = 'ed-' + path.replace(/[^a-z0-9_-]/gi, '-');
  return `<div class="field"><label for="${id}">${label}</label>${area ? `<textarea id="${id}" data-path="${path}" placeholder="${esc(ph)}">${esc(v ?? '')}</textarea>` : `<input id="${id}" data-path="${path}" ${type === 'num' ? 'data-t="num" inputmode="decimal"' : ''} value="${esc(v ?? '')}" placeholder="${esc(ph)}">`}${help ? `<div class="help">${help}</div>` : ''}</div>`;
};
const sel = (path, options, cur, { t = '', rerender = true, empty } = {}) => `<select data-path="${path}" ${t ? `data-t="${t}"` : ''} ${rerender ? 'data-rr="1"' : ''}>${empty !== undefined ? `<option value="">${esc(empty)}</option>` : ''}${options.map(([v, n]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
const card = (title, sub, inner, acts = '') => `<section class="card ed-card"><h3>${title}${acts ? `<span style="display:flex;gap:8px;flex-wrap:wrap">${acts}</span>` : ''}</h3>${sub ? `<p class="sub">${sub}</p>` : ''}${inner}</section>`;
const itemFold = (key, label, sub, body) => { E.foldBodies.set(key, body); return `<details class="editor-item" data-fold="${esc(key)}"><summary><b>${esc(label)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</summary>${E.openFolds.has(key) ? `<div class="item-body">${body()}</div>` : ''}</details>`; };
/* Lange Bauteil-/Materiallisten (CAD-Modelle mit Hunderten Teilen): Suchfeld direkt darüber, filtert die Einträge */
function enhanceLongSelects(root) {
  for (const select of $$('select', root)) {
    if (select.options.length <= 25 || select.previousElementSibling?.classList.contains('select-filter')) continue;
    const input = document.createElement('input');
    input.type = 'search'; input.className = 'select-filter'; input.placeholder = `In ${select.options.length} Einträgen suchen …`; input.setAttribute('aria-label', 'Liste durchsuchen');
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      for (const o of select.options) o.hidden = !!q && !o.selected && !o.textContent.toLowerCase().includes(q) && o.value !== '';
    });
    select.before(input);
  }
}
function wrapEditorTables(root) {
  for (const table of $$('table.vtable', root)) if (!table.parentElement.classList.contains('editor-table')) { const wrap = document.createElement('div'); wrap.className = 'editor-table'; table.before(wrap); wrap.append(table); }
}
function onFold(event) {
  const fold = event.target, key = fold.dataset?.fold;
  if (!fold.isConnected) return;
  if (fold.dataset?.char) { if (fold.open) E.openChars.add(fold.dataset.char); else E.openChars.delete(fold.dataset.char); if (E.openChar === fold.dataset.char) E.openChar = null; return; }
  if (!key) return;
  if (!fold.open) { E.openFolds.delete(key); return; }
  E.openFolds.add(key);
  if (!fold.querySelector('.item-body') && E.foldBodies.has(key) && !E.upload && !E.uploadBatch && !E.operation) {
    const body = document.createElement('div'); body.className = 'item-body'; body.innerHTML = E.foldBodies.get(key)(); fold.append(body);
    wrapEditorTables(body); enhanceLongSelects(body);
    if (!E.canEdit) $$('input, select, textarea, [data-edit]', body).forEach(input => { input.disabled = true; });
  }
}
const btn = (act, arg, label, cls = 'ghost sm', ic = '') => `<button class="btn ${cls}" data-act="${act}" data-arg="${esc(arg ?? '')}" data-edit>${ic ? icon(ic, 's') : ''} ${label}</button>`;
const charOpts = (filter = () => true) => chars().filter(filter).map(c => [c.id, c.name || c.id]);
const valueOpts = cid => (charById(E.def, cid)?.values || []).map(v => [v.id, v.name || v.id]);
const chips = (path, cid, selected) => `<div class="chipsel">${valueOpts(cid).map(([v, n]) => `<button type="button" data-act="toggleChip" data-arg="${esc(path)}|${esc(v)}" aria-pressed="${(selected || []).map(String).includes(String(v))}" data-edit>${esc(n)}</button>`).join('') || '<span class="small muted">Zuerst ein Merkmal wählen.</span>'}</div>`;

/* ---------------------------------------------------------------------
   5. Schritt 1 – Grunddaten
   --------------------------------------------------------------------- */
function stepBasics() {
  const d = E.def;
  return card('Grunddaten', 'So erscheint das Produkt für Kunden.',
    `<div class="grid2">${fld('Produktname *', 'name', { ph: 'z. B. Kleiderspind Serie 3' })}${fld('Kategorie', 'category', { ph: 'z. B. Spinde & Garderobe' })}</div>
     ${fld('Kurzbeschreibung (eine Zeile)', 'tagline', { ph: 'z. B. Für Umkleideräume: 2–4 Abteile, 300 oder 400 mm breit' })}
     ${fld('Beschreibung', 'description', { area: true, help: 'Material, Einsatzzweck, Serienausstattung – zwei bis drei Sätze.' })}
`)
    + itemFold('produktdetails', 'Weitere Produktdetails', 'Marke, Nummerierung und Kennwerte', () => card('Produktdetails', '', `<div class="grid2">${fld('Marke', 'brand')}${fld('Kürzel für Endproduktnummern', 'numbering.prefix', { help: 'Bis 6 Buchstaben/Ziffern, z. B. KS → KS-1A2B3C4D-X' })}</div>`) + card('Kennwerte', 'Kurze Fakten in der Produktübersicht, z. B. „Höhe: 1.800 mm“.', `<table class="vtable"><thead><tr><th>Bezeichnung</th><th>Wert</th><th></th></tr></thead><tbody>${d.facts.map((f, i) => `<tr><td><input data-path="facts.${i}.label" value="${esc(f.label)}"></td><td><input data-path="facts.${i}.value" value="${esc(f.value)}"></td><td>${btn('delFact', i, icon('trash', 's'), 'icn del')}</td></tr>`).join('')}</tbody></table><div style="margin-top:10px">${btn('addFact', '', 'Kennwert hinzufügen', 'ghost sm', 'plus')}</div>`))
    + card('Bild in der Produktübersicht', 'Damit Kunden das Produkt in der Übersicht sofort erkennen. Eine bestimmte Ansicht wählen Sie im Schritt „Darstellung“ in der Kundenansicht.', `<div data-cover-slot="info">${cover.html({ withTake: false })}</div>`)
    + card('Produktbilder', 'Fotos für Produktübersicht und Galerie. Bilder werden beim Hochladen verkleinert und ohne Metadaten (z. B. GPS) gespeichert.', `<div class="imgs">${d.images.map((u, i) => `<div class="im"><img src="${esc(u)}" alt=""><div class="a"><span class="small muted">Bild ${i + 1}${i === 0 ? ' (Titel)' : ''}</span>${btn('delImage', i, icon('trash', 's'), 'icn del')}</div></div>`).join('')}</div>
      <label class="dropzone" style="display:block;margin-top:12px" data-edit>${icon('upload')}<br>Bild hierher ziehen oder klicken (JPG, PNG, WebP bis 25 MB)<input type="file" accept=".jpg,.jpeg,.png,.webp" data-upload="bild" hidden></label><div id="upProg"></div>`);
}

/* ---------------------------------------------------------------------
   6. Schritt 2 – 3D-Darstellung
   --------------------------------------------------------------------- */
const MODEL_TYPES = [['builder', 'cube', 'Baukasten', 'Das 3D-Modell entsteht aus den Auswahlmöglichkeiten (z. B. Spind mit Abteilen, Farben).'], ['glb', 'upload', 'Eigenes GLB-Modell', 'Modell aus CAD/Blender. Wird geprüft und in zwei Qualitäten optimiert (Web und Ultra).'], ['images', 'image', 'Nur Bilder', 'Zeigt die Produktbilder aus Schritt 1.'], ['none', 'eyeOff', 'Ohne Darstellung', 'Nur Auswahl und Preise.']];
function stepModel() {
  const m = E.def.model;
  const current = MODEL_TYPES.find(([id]) => id === m.type);
  const choose = isRack() ? '' : itemFold('darstellungsart', 'Darstellung: ' + (current?.[2] || m.type), 'Art ändern', () => `<p class="small muted">Bisherige Modelle und Einstellungen bleiben beim Wechsel erhalten.</p><div class="big-choice">${MODEL_TYPES.map(([k, i, t, sub]) => `<button type="button" data-act="modelType" data-arg="${k}" aria-pressed="${m.type === k}" data-edit>${icon(i)}<b>${t}</b><span>${sub}</span></button>`).join('')}</div>`);
  const preview = previewColumn();
  if (m.type === 'rack') return `<div class="map-layout"><div>${E.rackEditor.modelCard()}</div>${preview}</div>`;
  if (m.type === 'builder') return choose + `<div class="map-layout"><div>${builderCard()}</div>${preview}</div>`;
  if (m.type === 'glb') return choose + `<div class="map-layout"><div>${steps.grundprodukt()}</div>${preview}</div>`;
  if (m.type === 'images') return choose + helpBox('Bilder', `Es werden die ${E.def.images.length} Produktbilder aus Schritt 1 gezeigt.`);
  return choose;
}
/* Vorschauspalte rechts (Kundenansicht oder Bauteile bearbeiten) – gleich in „Grundprodukt“ und „Einbauten“ */
function previewColumn() {
  const canDrag = E.def.model.type === 'glb' && ['darstellung', 'einbauten'].includes(E.step);
  if (E.previewWorkspace === 'ziehen' && !canDrag) E.previewWorkspace = 'customer';
  const mode = E.previewWorkspace, editing = mode === 'edit', dragging = mode === 'ziehen';
  const head = dragging ? ['Ziehen', E.step === 'darstellung' ? 'Gelbe Griffe am blauen Band ziehen = Dehnbereich' : 'Einbau anklicken und ziehen · Griffe = Größe · Pfeil = Breite testen'] : editing ? ['Bauteile bearbeiten', 'Teile auswählen und zuordnen'] : ['Kundenansicht', 'Aktueller Entwurf · Original-Konfigurator'];
  return `<section class="pv-col card">${testBar()}<header class="preview-head"><div><b>${head[0]}</b><span>${head[1]}</span></div><div class="seg" aria-label="Vorschaumodus"><button type="button" data-act="previewWorkspace" data-arg="customer" aria-pressed="${mode === 'customer'}">Ansehen</button>${canDrag ? `<button type="button" data-act="previewWorkspace" data-arg="ziehen" aria-pressed="${dragging}">Ziehen</button>` : ''}<button type="button" data-act="previewWorkspace" data-arg="edit" aria-pressed="${editing}">Bearbeiten</button></div></header>
    ${dragging ? `<div class="preview3d drag-stage" id="pv"></div><p class="preview-status">${E.step === 'darstellung' ? 'Zeigt das CAD im Ausgangsmaß. Griffe rasten an Bauteilflächen ein.' : 'Fachboden hoch/runter ziehen rastet im Lochraster ein; in ein anderes Fach ziehen ändert das Fach.'} Speichern mit „Als Entwurf speichern“.</p>` : editing ? '<div class="preview3d" id="pv"></div><details class="preview-functions"><summary>Bewegungen testen</summary><div class="toolbar" id="pvTools"></div></details>' : `<div class="customer-preview"><iframe id="customerPreview" title="Kundenansicht des aktuellen Produktentwurfs" src="${previewUrl()}" allow="fullscreen"></iframe></div><p class="preview-status" id="customerPreviewStatus" role="status">Kundenansicht wird geladen …</p><div data-cover-slot="take">${cover.html()}</div>`}
    ${editing && !isRack() ? previewPickControls() : ''}</section>`;
}
/* „Konfiguration testen“ über der Vorschau: Merkmale, die das 3D-Modell verändern, direkt umschalten (nur Vorschau, wird nicht gespeichert) */
function testBar() {
  if (isRack()) return '';
  const list = geometryChars(E.def).filter(c => c.type === 'quantity' || (c.values || []).length > 1);
  if (!list.length) return '';
  const ev = evaluate(E.def, E.testValues || {}).values;
  const field = c => c.type === 'quantity'
    ? `<label><span>${esc(c.name || c.id)}</span><input type="number" min="${c.min}" max="${c.max}" step="${c.step || 1}" value="${esc(ev[c.id] ?? c.default ?? c.min)}" data-test-char="${esc(c.id)}"></label>`
    : `<label><span>${esc(c.name || c.id)}</span><select data-test-char="${esc(c.id)}">${(c.values || []).map(v => `<option value="${esc(v.id)}" ${String(ev[c.id]) === String(v.id) ? 'selected' : ''}>${esc(v.name || v.id)}</option>`).join('')}</select></label>`;
  const fronts = E.def.model.type === 'glb' && E.base?.parts?.some(p => FRONT_ROLES.includes(p.role));
  return `<div class="test-bar" role="group" aria-label="Konfiguration testen"><b>${icon('cube', 's')} Konfiguration testen</b><div class="test-fields">${list.map(field).join('')}</div>${fronts ? `<label class="test-check"><input type="checkbox" data-test-fronts ${hideFronts() ? 'checked' : ''}> Türen und Fronten ausblenden (Einbauten sehen)</label>` : ''}<span class="small muted">Nur zum Ansehen – wird nicht gespeichert.</span></div>`;
}
/* Vorschau-Fassung des Entwurfs: auf Wunsch ohne Türen/Fronten, damit Einbauten sichtbar sind (nur Vorschau) */
const FRONT_ROLES = ['tuer', 'klappe', 'blende', 'griff'];
const hideFronts = () => E.hideFronts ?? E.step === 'einbauten';
function previewDefinition(force = false) {
  const def = structuredClone(E.def);
  const refs = (force || hideFronts()) && def.model?.type === 'glb' ? (E.base?.parts || []).filter(p => FRONT_ROLES.includes(p.role)).map(p => p.ref) : [];
  if (refs.length) def.model.nodes = [...(def.model.nodes || []), { refs, showIf: [{ c: '__vorschau_fronten', in: ['sichtbar'] }] }];
  return def;
}
/* Schritt „Einbauten“: Teile in die Fächer des Grundprodukts setzen (schritt-grundprodukt.js) */
function stepInserts() {
  if (isRack()) return helpBox('Einbauten', 'Racks werden im Rack-Katalog ausgestattet (Geräte, Kühlung, Zubehör); hier ist nichts zu tun.');
  return `<div class="map-layout"><div>${steps.einbauten()}</div>${E.def.model.type === 'glb' ? previewColumn() : ''}</div>`;
}
/* Baukasten: jede Einstellgröße ist fest oder kommt aus einem Merkmal */
function builderCard() {
  const m = E.def.model, b = builderById(m.builder) || BUILDERS.find(x => x.id === 'locker');
  m.builder = b.id; m.params ||= {};
  const sources = [];
  for (const c of chars()) { sources.push([`{${c.id}}`, `${c.name} (Wert)`]); for (const a of attrsOf(c)) sources.push([`{${c.id}.${a}}`, `${c.name} → ${a}`]); }
  const rows = b.params.map(p => {
    const v = m.params[p.id], fromChar = typeof v === 'string' && v.includes('{');
    const fixed = p.type === 'enum' ? sel(`model.params.${p.id}`, p.options.map(o => [o.v, o.label]), v ?? p.default, { rerender: false })
      : p.type === 'bool' ? sel(`model.params.${p.id}`, [['true', 'ja'], ['false', 'nein']], String(v ?? p.default), { rerender: false })
      : p.type === 'ral' ? sel(`model.params.${p.id}`, surfaceOptions(String(v ?? p.default)), v ?? p.default, { rerender: false })
      : `<input data-path="model.params.${p.id}" ${p.type === 'text' ? '' : 'data-t="num"'} value="${esc(v ?? p.default)}">`;
    return `<div class="maprow"><span class="lbl">${esc(p.label)}${p.help ? `<small>${esc(p.help)}</small>` : ''}</span>
      <select data-act-mode="${p.id}" data-edit><option value="fest" ${fromChar ? '' : 'selected'}>fest</option><option value="merkmal" ${fromChar ? 'selected' : ''} ${sources.length ? '' : 'disabled'}>aus Auswahl</option></select>
      <span>${fromChar ? sel(`model.params.${p.id}`, sources, v, { rerender: false }) : fixed}</span></div>`;
  }).join('');
  return card('Baukasten', `${esc(b.description)}`, `<div class="field"><label>Baukasten</label>${sel('model.builder', BUILDERS.map(x => [x.id, x.name]), b.id)}</div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin:6px 0"><b>Einstellgrößen</b>${btn('suggestParams', '', 'Aus Merkmalsnamen vorschlagen', 'ghost sm', 'wand')}</div>${rows}`);
}
/* GLB: Upload, Optimierungsbericht, Zuordnungen */
function assetReportFor(m) {
  const a = m?.assetId ? E.assets[m.assetId] : null;
  if (m?.assetId && !a && !E.assetRequests.has(m.assetId)) {
    const id = m.assetId, epoch = editorEpoch; E.assetRequests.add(id);
    api(`/api/intern/medien/${encodeURIComponent(id)}`).then(r => {
      if (epoch !== editorEpoch) return; E.assets[id] = r.item; if (E.step === 'darstellung' && !E.upload && !E.uploadBatch) paintStep();
    }).catch(error => { if (epoch !== editorEpoch) return; E.assets[id] = { error }; if (E.step === 'darstellung' && !E.upload && !E.uploadBatch) paintStep(); })
      .finally(() => { if (epoch === editorEpoch) E.assetRequests.delete(id); });
  }
  return a;
}
function glbCards(m = E.def.model, path = 'model') {
  m.nodes ||= []; m.materials ||= []; m.movements ||= []; m.repetitions ||= [];
  const a = assetReportFor(m);
  const rep = a && a.report;
  const upload = card('3D-Modell (GLB)', 'Aus CAD oder Blender als „glTF Binary (.glb)“ mit eingebetteten Texturen exportieren. Draco-/Meshopt-Kompression ist erlaubt.', `<label class="dropzone" style="display:block" data-edit>${icon('upload')}<br>${m.assetId ? 'Anderes Modell hochladen' : 'GLB-Datei hierher ziehen oder klicken (bis 150 MB)'}<input type="file" accept=".glb" data-upload="modell" data-upload-path="${path}" hidden></label>${btn('chooseGlb', path, 'Vorhandene GLB-Datei wählen', 'ghost sm', 'folder')}${m.url ? btn('clearGlb', path, 'Dateizuordnung entfernen', 'ghost sm', 'trash') : ''}<div id="upProg-${path.replace(/[^a-z0-9]/gi, '-')}"></div>`);
  const assembly = () => path === 'model' ? itemFold('model.montage', 'Weitere Modelle & Montage', `${m.components?.length || 0} zusätzliche GLB-Dateien`, glbComponentsCard) : '';
  if (!rep) return upload + (a?.error ? `<div class="note err" role="alert"><span>${errHtml(a.error)}<br><button type="button" class="btn ghost sm" data-act="retryAssetReport" data-arg="${esc(m.assetId)}">Bericht erneut laden</button></span></div>` : m.assetId ? '<p class="muted" role="status">Bericht wird geladen …</p>' : '') + assembly();
  const mb = n => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toLocaleString('de-DE', { maximumFractionDigits: 1 })} KB` : `${(n / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB`;
  const v = rep.varianten || {};
  const report = () => card('Optimierung', `Geprüft mit dem Khronos-Validator (0 Fehler). Geometrie <b>${esc(rep.geometrie)}</b>: Maße und Kanten bleiben exakt.`, `<table class="vtable"><thead><tr><th></th><th>Original</th><th>Web (Standard/Hoch)</th><th>Ultra</th></tr></thead><tbody>
      <tr><td>Dateigröße</td><td>${mb(rep.original.bytes)}</td><td>${mb(v.web.bytes)} <span class="small muted">${v.web.einsparungProzent > 0 ? `−${v.web.einsparungProzent} %` : 'optimierte Fassung'}</span></td><td>${mb(v.ultra.bytes)} <span class="small muted">${v.ultra.einsparungProzent > 0 ? `−${v.ultra.einsparungProzent} %` : 'optimierte Fassung'}</span></td></tr>
      <tr><td>Texturen</td><td class="small">${rep.original.textures.map(t => `${t.w}×${t.h}`).join(', ') || '–'}</td><td class="small">${v.web.textures.map(t => `${t.w}×${t.h} WebP`).join(', ') || '–'}</td><td class="small">${v.ultra.textures.map(t => `${t.w}×${t.h} WebP`).join(', ') || '–'}</td></tr>
      <tr><td>Umfang</td><td colspan="3">${rep.original.triangles.toLocaleString('de-DE')} Dreiecke · ${plural(rep.original.meshes, 'Teil', 'Teile')} · ${plural(rep.materialien.length, 'Material', 'Materialien')} · ${plural(rep.animationen.length, 'Animation', 'Animationen')}</td></tr>
      <tr><td>Maße</td><td colspan="3">${rep.masse ? `${rep.masse.breiteMm.toLocaleString('de-DE')} × ${rep.masse.hoeheMm.toLocaleString('de-DE')} × ${rep.masse.tiefeMm.toLocaleString('de-DE')} mm (B × H × T, Einheit im Modell: ${rep.masse.einheit === 'mm' ? 'Millimeter' : 'Meter'})` : 'unbekannt'}</td></tr></tbody></table>
      ${rep.hinweise.length ? `<div style="margin-top:12px">${rep.hinweise.map(h => `<div class="note warn" style="margin-top:6px">${icon('info')}<span>${esc(h.startsWith('Bauteile mit mehrfachen Namen:') ? 'Mehrere Bauteile tragen denselben CAD-Namen. Einzelne Teile und Baugruppen können über ihre Modellbaumposition ausgewählt werden.' : h)}</span></div>`).join('')}</div>` : ''}
      <div class="grid2" style="margin-top:14px"><div class="field"><label for="model-scale-${path.replace(/[^a-z0-9]/gi, '-')}">Maßstab</label><input id="model-scale-${path.replace(/[^a-z0-9]/gi, '-')}" data-path="${path}.scale" data-t="num" value="${esc(m.scale ?? 1)}"><div class="help">1 = Modell in Metern, 0,001 = Millimeter. Vorschlag: ${String(rep.vorschlagMassstab).replace('.', ',')}</div></div><div class="field"><label>Welche Modellachse zeigt nach oben?</label>${sel(path + '.upAxis', [['y', '+Y (Standard)'], ['z', '+Z'], ['x', '+X'], ['-y', '−Y'], ['-z', '−Z'], ['-x', '−X']], m.upAxis || 'y', { rerender: false })}</div></div>
      <div class="grid3" style="margin-top:14px">${['X', 'Y', 'Z'].map(axis => `<div class="field"><label for="model-rotate${axis}-${path.replace(/[^a-z0-9]/gi, '-')}">Drehung um ${axis} (Grad)</label><input id="model-rotate${axis}-${path.replace(/[^a-z0-9]/gi, '-')}" data-path="${path}.rotate${axis}" data-t="num" inputmode="decimal" value="${esc(m['rotate' + axis] ?? 0)}"></div>`).join('')}</div>
      <div class="help">Zuerst wird die gewählte Modellachse nach oben ausgerichtet. Danach erfolgen zusätzliche Drehungen um X (quer), Y (hoch) und Z (Tiefe), in dieser Reihenfolge. Beispiel: Für ein Modell mit Z als Hochachse „+Z“ wählen und die Drehungen auf 0 lassen.</div>`);
  const refOpts = (rep.bauteilMetadaten || []).filter(n => n.ref).map(n => [n.ref, n.label || n.name || n.ref]);
  const nodeOpts = rep.bauteile.map(n => [n, n]), matOpts = rep.materialien.map(n => [n, n]);
  const vis = () => card('Bauteile ein- und ausblenden', 'Bauteile und Baugruppen werden über ihre Position im Modellbaum unterschieden, auch bei gleichen CAD-Namen. Mehrfachauswahl mit Strg/⌘ oder direkt in der Vorschau.', `${m.nodes.map((n, i) => { const c = (n.showIf || [])[0] || {}; return itemFold(`${path}.nodes.${i}`, `Sichtbarkeitsregel ${i + 1}`, `${(n.refs || n.names || (n.name ? [n.name] : [])).length} Bauteile`, () => `<div class="field"><label>Bauteile (Mehrfachauswahl)</label><select multiple size="5" data-node-rule="${path}.nodes.${i}" data-edit aria-label="Bauteile der Sichtbarkeitsregel">${nodeChoiceOptions(m,path,n)}</select></div>${btn('pickRule', `${path}|${i}`, 'Bauteile in Vorschau auswählen', 'ghost sm', 'target')}<div class="maprow"><span>${sel(`${path}.nodes.${i}.showIf.0.c`, charOpts(), c.c, { empty: '– wenn Merkmal –' })}</span><span>${c.c ? chips(`${path}.nodes.${i}.showIf.0.in`, c.c, c.in) : ''}</span>${btn('delItem', `${path}.nodes|${i}`, icon('trash', 's'), 'icn del')}</div>`); }).join('')}<div style="margin-top:10px">${btn('addItem', path + '.nodes', 'Bauteil-Regel hinzufügen', 'ghost sm', 'plus')}</div>`);
  const colors = () => card('Farben und Texturen auf Materialien', 'Oberfläche aus der Bibliothek oder aus einem Merkmal zuordnen. Fehlende Texturkoordinaten werden automatisch erzeugt.', `${m.materials.map((x, i) => itemFold(`${path}.materials.${i}`, x.name || 'Neue Oberfläche', '', () => `<div class="field"><label>Material</label>${sel(`${path}.materials.${i}.name`, matOpts, x.name, { empty: '– Material –', rerender: false })}</div>${btn('pickMaterial', `${path}|${i}`, 'Material in Vorschau auswählen', 'ghost sm', 'target')}<div class="field"><label>Gilt für</label><select data-surface-scope="${path}.materials.${i}" data-edit>${materialScopeOptions(m,path,x.nodeRef)}</select></div>${glbBinding('Farbe / Textur', `${path}.materials.${i}.colorFrom`, { color: true })}${textureMappingFields(x,`${path}.materials.${i}`)}${btn('delItem', `${path}.materials|${i}`, 'Farbzuordnung entfernen', 'danger sm', 'trash')}`)).join('')}<div style="margin-top:10px">${btn('addItem', path + '.materials', 'Farbzuordnung hinzufügen', 'ghost sm', 'plus')}</div>`);
  const moves = () => card('Bewegungen (Türen, Schubladen)', 'Kunden können Türen öffnen und Schubladen ausziehen. Drehpunkt in Millimetern im Bauteil-Koordinatensystem, Weg in Grad bzw. Millimetern.', `${m.movements.map((x, i) => itemFold(`${path}.movements.${i}`, x.label || x.id, x.assembly ? 'Baugruppe' : 'Bauteil', () => `<div class="grid3">
      <div class="field"><label>Bezeichnung</label><input data-path="${path}.movements.${i}.label" value="${esc(x.label || '')}"></div><div class="field"><label>Bauteil</label>${glbTargetSelect(x, `${path}.movements.${i}`, nodeOpts, refOpts)}</div>
      <div class="field"><label>Art</label>${sel(`${path}.movements.${i}.kind`, [['door', 'Tür (drehen)'], ['slide', 'Schublade (schieben)'], ['height', 'Höhenverstellung'], ['custom', 'Weitere Funktion']], x.kind, { rerender: false })}</div>
      <div class="field"><label>Bewegung</label>${sel(`${path}.movements.${i}.type`, [['rotate', 'Drehen (Grad)'], ['translate', 'Schieben (mm)']], x.type, { rerender: false })}</div><div class="field"><label>Achse</label>${sel(`${path}.movements.${i}.axis`, [['y', 'Y (hoch)'], ['x', 'X (quer)'], ['z', 'Z (Tiefe)']], x.axis, { rerender: false })}</div>
      <div class="field"><label>Startwert</label><input data-path="${path}.movements.${i}.from" data-t="num" value="${esc(x.from ?? 0)}"></div><div class="field"><label>Weg bis offen</label><input data-path="${path}.movements.${i}.to" data-t="num" value="${esc(x.to ?? '')}"></div>
      <div class="field"><label>Drehpunkt X / Y / Z (mm)</label><div style="display:flex;gap:6px">${[0, 1, 2].map(k => `<input data-path="${path}.movements.${i}.pivot.${k}" data-t="num" value="${esc((x.pivot || [0, 0, 0])[k])}" style="min-width:0">`).join('')}</div></div></div>
      ${x.type === 'rotate' ? `<div class="pivot-tools"><span class="small muted">Drehpunkt setzen</span>${PIVOT_PRESETS.map(([k, t]) => btn('pivotPreset', `${path}|${i}|${k}`, t, 'ghost sm')).join('')}${btn('pickPivot', `${path}|${i}`, 'Im 3D wählen …', 'primary sm', 'cube')}</div>` : ''}
      <div class="field"><label>Im Animationsmenü anzeigen</label>${sel(`${path}.movements.${i}.menu`, [['true', 'Ja'], ['false', 'Nein – über Button bedienbar']], x.menu !== false, { t: 'bool', rerender: false })}</div>${btn('delItem', `${path}.movements|${i}`, 'Bewegung entfernen', 'danger sm', 'trash')}`)).join('')}${btn('addMovement', path, 'Bewegung hinzufügen', 'ghost sm', 'plus')}`);
  const animations = () => card('Animationen aus der GLB-Datei', 'Vorhandene Clips als Modellfunktionen anbieten. Für vervielfältigte Teile die oben definierten Bewegungen verwenden; importierte Clips steuern die ursprünglichen Bauteile.',
    (m.animations || []).map((x, i) => itemFold(`${path}.animations.${i}`, x.label || x.id, 'GLB-Clip', () => `<div class="grid3"><div class="field"><label>Bezeichnung</label><input data-path="${path}.animations.${i}.label" value="${esc(x.label || '')}"></div><div class="field"><label>Clip</label>${sel(`${path}.animations.${i}.clip`, rep.animationen.map(name => [name, name]), x.clip, { empty: '– Animation –', rerender: false })}</div><div class="field"><label>Art</label>${sel(`${path}.animations.${i}.kind`, [['door', 'Tür'], ['slide', 'Schublade'], ['height', 'Höhenverstellung'], ['custom', 'Weitere Funktion']], x.kind || 'custom', { rerender: false })}</div></div><div class="field"><label>Im Animationsmenü anzeigen</label>${sel(`${path}.animations.${i}.menu`, [['true', 'Ja'], ['false', 'Nein – über Button bedienbar']], x.menu !== false, { t: 'bool', rerender: false })}</div>${btn('delItem', `${path}.animations|${i}`, 'Animation entfernen', 'danger sm', 'trash')}`)).join('') + btn('addAnimation', path, 'Animation hinzufügen', 'ghost sm', 'plus'));
  const ui = { card, fld, sel, btn, esc, fold: itemFold }, tab = E.modelTabs[path] || 'dateien';
  const tabs = [['dateien', 'Dateien & Montage'], ['baugruppen', `Baugruppen (${m.assemblies?.length || 0})`], ['animationen', `Animationen & Buttons (${m.movements.length + (m.buttons?.length || 0)})`], ['oberflaechen', 'Farben & Texturen'], ['geometrie', 'Maße & Anordnung'], ['sichtbarkeit', 'Sichtbarkeit']];
  const navigation = `<nav class="model-tabs" aria-label="Modelleinstellungen">${tabs.slice(0, 3).map(([id, label]) => `<button type="button" class="btn ghost sm" data-act="modelTab" data-arg="${path}|${id}" aria-pressed="${tab === id}">${esc(label)}</button>`).join('')}<details class="model-more" ${tabs.slice(3).some(([id]) => id === tab) ? 'open' : ''}><summary>Weitere Einstellungen</summary><div>${tabs.slice(3).map(([id, label]) => `<button type="button" class="btn ghost sm" data-act="modelTab" data-arg="${path}|${id}" aria-pressed="${tab === id}">${esc(label)}</button>`).join('')}</div></details></nav>`;
  const content = { dateien: () => (m.url ? itemFold(path + '.datei', a?.name || 'GLB-Datei zugeordnet', 'Datei ändern', () => upload) : upload) + itemFold(path + '.report', 'Modellinformationen & Ausrichtung', 'Maße, Qualität, Maßstab und Achsen', report) + assembly(), baugruppen: () => groupCards(m, path, () => nodeCatalogFor(m, path), ui), animationen: () => moves() + (rep.animationen.length ? animations() : '') + buttonCards(m, path, (b, bp) => glbTargetSelect(b, bp, nodeOpts, refOpts), ui), oberflaechen: colors, geometrie: () => glbDimensionsCard(path) + glbRepetitionsCard(nodeOpts, m, path, refOpts), sichtbarkeit: vis };
  return navigation + (content[tab] || content.dateien)() + itemFold(path + '.ki', 'Gezielt mit KI ändern', 'Einzelne Modellabschnitte austauschen', () => sectionCard(path, ui));
}
/* GLB-Zahlen und Farben: feste Einstellung oder Wert/Attribut aus einem Merkmal */
function nodeCatalogFor(model, path) {
  const cached = E.nodeCatalogs?.[path];
  if (cached?.source === (model.assetId || model.url)) return cached.nodes;
  return (E.assets[model.assetId]?.report?.bauteilMetadaten || []).filter(n=>n.ref);
}
function nodeChoiceOptions(model, path, rule) {
  const catalog = nodeCatalogFor(model,path), refs = ruleNodeRefs(rule,catalog);
  const known = catalog.filter(n=>n.ref), unknown = (rule.refs || []).filter(ref=>!known.some(n=>n.ref===ref));
  return known.map(n=>`<option value="${esc(n.ref)}" ${refs.includes(n.ref) ? 'selected' : ''}>${esc((n.kind === 'group' ? 'Baugruppe: ' : '') + (n.label || n.name))}</option>`).join('') + unknown.map(ref=>`<option selected value="${esc(ref)}">Nicht im Modell gefunden: ${esc(ref)}</option>`).join('');
}
function materialScopeOptions(model,path,ref) {
  const catalog = nodeCatalogFor(model,path);
  return '<option value="">Alle Bauteile mit diesem Material</option>' + catalog.map(n=>`<option value="${esc(n.ref)}" ${n.ref===ref?'selected':''}>${esc((n.kind === 'group'?'Baugruppe: ':'')+(n.label||n.name))}</option>`).join('') + (ref && !catalog.some(n=>n.ref===ref) ? `<option selected value="${esc(ref)}">Nicht im Modell gefunden: ${esc(ref)}</option>` : '');
}
function refreshNodeChoices() {
  const stage = E.preview; if (!stage?.model) return;
  stage.model.traverse(o=>{ if (o.userData.modelPath && o.userData.nodeCatalog) { const path = o.userData.modelPath, model = getPath(E.def,path); if (model) E.nodeCatalogs[path] = { source:model.assetId || model.url,nodes:o.userData.nodeCatalog.filter(n=>n.ref) }; } });
  for (const select of $$('[data-node-rule]',E.el)) {
    const path = select.dataset.nodeRule.replace(/\.nodes\.\d+$/,''), model = getPath(E.def,path), rule = getPath(E.def,select.dataset.nodeRule);
    if (model && rule) select.innerHTML = nodeChoiceOptions(model,path,rule);
  }
  for (const select of $$('[data-surface-scope]',E.el)) {
    const path = select.dataset.surfaceScope.replace(/\.materials\.\d+$/,''), model = getPath(E.def,path), mapping = getPath(E.def,select.dataset.surfaceScope);
    if (model && mapping) select.innerHTML = materialScopeOptions(model,path,mapping.nodeRef);
  }
  for (const select of $$('[data-assembly-refs]', E.el)) {
    const path = select.dataset.assemblyRefs.replace(/\.assemblies\.\d+$/, ''), model = getPath(E.def, path), group = getPath(E.def, select.dataset.assemblyRefs);
    if (model && group) select.innerHTML = nodeChoiceOptions(model, path, group);
  }
  for (const select of $$('[data-model-target]', E.el)) {
    const path = select.dataset.modelTarget, modelPath = path.replace(/\.(movements|buttons|repetitions)\.\d+$/, ''), model = getPath(E.def, modelPath), rule = getPath(E.def, path);
    if (model && rule) select.innerHTML = glbTargetSelect(rule, path, (E.assets[model.assetId]?.report?.bauteile || []).map(n => [n, n]), [], true);
  }
  for (const select of $$('select[data-path$=".originRef"]', E.el)) {
    const path = select.dataset.path.replace(/\.assemblies\.\d+\.originRef$/, ''), model = getPath(E.def, path), ref = getPath(E.def, select.dataset.path);
    if (model) select.innerHTML = '<option value="">– GLB-Dateiursprung –</option>' + materialScopeOptions(model, path, ref).replace('<option value="">Alle Bauteile mit diesem Material</option>', '');
  }
  enhanceLongSelects($('#stepBody', E.el));
}

function textureMappingFields(material, path) {
  const t = material.texture || {};
  return `<details><summary>Texturausrichtung</summary><div class="field"><label>Projektion</label>${sel(path+'.texture.projection', [['auto','Automatisch (UV erhalten, sonst Flächenprojektion)'],['xy','XY – Vorderseite'],['xz','XZ – Oberseite'],['yz','YZ – Seite']],t.projection || 'auto',{rerender:false})}</div><div class="grid2">${[['rotation','Drehung (Grad)',0],['repeatX','Kachelung waagerecht',1],['repeatY','Kachelung senkrecht',1],['offsetX','Versatz waagerecht',0],['offsetY','Versatz senkrecht',0]].map(([key,label,value])=>`<div class="field"><label>${label}</label><input data-path="${path}.texture.${key}" data-t="num" inputmode="decimal" value="${esc(t[key] ?? value)}"></div>`).join('')}</div></details>`;
}
function previewPickControls() {
  if (E.def.model.type !== 'glb' || !E.canEdit) return '';
  return `<div class="card" style="padding:12px"><div class="toolbar">${btn('previewMode','none','Drehen / Zoom','ghost sm')}${btn('previewMode','nodes','Bauteile auswählen','ghost sm')}${btn('previewMode','groups','Baugruppe auswählen','ghost sm')}${btn('previewMode','material','Material auswählen','ghost sm')}</div><p id="pvSelection" role="status" class="small"></p><div id="pvGroups" class="toolbar"></div><div class="toolbar" id="pvSelectionActions" hidden>${btn('applyPickedNodes','','Auswahl als Regel übernehmen','ghost sm')}${btn('groupPicked','','Als Baugruppe zusammenfassen','ghost sm')}${btn('selectedAssemblyButton','','Button an gewählte Baugruppe','ghost sm')}${btn('clearPicked','','Auswahl leeren','ghost sm')}</div></div>`;
}

function glbBinding(label, path, { color = false, optional = false, fallback = 0 } = {}) {
  const value = getPath(E.def, path), linked = typeof value === 'string' && value.includes('{');
  const sources = [];
  for (const c of chars().filter(c => c.type !== 'text')) {
    sources.push([`{${c.id}}`, `${c.name} (Wert)`]);
    for (const a of attrsOf(c)) sources.push([`{${c.id}.${a}}`, `${c.name} → ${a}`]);
  }
  const fixed = color ? sel(path, surfaceOptions(value).concat(value && !surfaceOptions(value).some(([id]) => id === value) ? [[value, value]] : []), value, { empty: '– Originalfarbe –', rerender: false })
    : `<input data-path="${path}" data-t="num" inputmode="decimal" value="${esc(value ?? '')}" placeholder="${optional ? 'Originalmaß' : fallback}">`;
  return `<div class="maprow"><span class="lbl">${esc(label)}</span><select data-glb-mode="${path}" data-default="${fallback}" data-optional="${optional || color ? '1' : ''}" data-edit><option value="fixed" ${linked ? '' : 'selected'}>fest</option><option value="source" ${linked ? 'selected' : ''} ${sources.length ? '' : 'disabled'}>aus Auswahl</option></select><span>${linked ? sel(path, sources, value, { empty: '– Merkmal wählen –', rerender: false }) : fixed}</span></div>`;
}
function glbDimensionsCard(path = 'model') {
  return card('Außenmaße', 'Breite, Höhe und Tiefe in Millimetern: fest oder aus einem Merkmal. Leer lässt das Originalmaß bestehen. Die gesamte Geometrie wird nach Ausrichtung und Vervielfältigung gestreckt; Materialstärken und Abstände ändern sich dabei mit.',
    [['width', 'Breite (mm)'], ['height', 'Höhe (mm)'], ['depth', 'Tiefe (mm)']].map(([key, label]) => glbBinding(label, `${path}.dimensions.${key}`, { optional: true })).join(''));
}
function glbTargetSelect(rule, path, nodeOpts, refOpts, optionsOnly = false) {
  const modelPath = path.replace(/\.(movements|repetitions|buttons)\.\d+$/, ''), model = getPath(E.def, modelPath);
  const live = nodeCatalogFor(model, modelPath); if (live.length) refOpts = live.map(n => [n.ref, n.label || n.name || n.ref]);
  const options = [...(!path.includes('.repetitions.') ? (model.assemblies || []).map(g => ['assembly:' + g.id, 'Baugruppe: ' + g.label]) : []), ...refOpts.map(([ref, label]) => ['ref:' + ref, label]), ...nodeOpts.map(([name, label]) => ['name:' + name, 'CAD-Name: ' + label])];
  const value = rule.assembly ? 'assembly:' + rule.assembly : rule.ref ? 'ref:' + rule.ref : rule.name ? 'name:' + rule.name : '';
  if (value && !options.some(([id]) => id === value)) options.unshift([value, 'Nicht gefunden: ' + value]);
  const html = '<option value="">– Baugruppe / Bauteil –</option>' + options.map(([id, label]) => `<option value="${esc(id)}" ${id === value ? 'selected' : ''}>${esc(label)}</option>`).join('');
  return optionsOnly ? html : `<select data-model-target="${esc(path)}" data-edit>${html}</select>`;
}
function glbRepetitionsCard(nodeOpts, model = E.def.model, path = 'model', refOpts = []) {
  return card('Bauteile vervielfältigen', 'Die Anzahl enthält das ursprüngliche Bauteil (0 blendet es aus, maximal 100). Kopien entstehen mit gleichem Abstand entlang der gewählten Achse im Koordinatensystem des übergeordneten Bauteils, vor der Modellausrichtung und der Anpassung der Außenmaße. Farben, Sichtbarkeit und zugeordnete Tür-/Schubladenbewegungen gelten auch für die Kopien. Übergeordnete und untergeordnete Bauteile nicht gleichzeitig vervielfältigen.',
    model.repetitions.map((r, i) => itemFold(`${path}.repetitions.${i}`, r.name || r.ref || 'Neue Vervielfältigung', '', () => `<div class="grid2"><div class="field"><label>Bauteil</label>${glbTargetSelect(r, `${path}.repetitions.${i}`, nodeOpts, refOpts)}</div><div class="field"><label>Achse</label>${sel(`${path}.repetitions.${i}.axis`, [['x', 'X (quer)'], ['y', 'Y (hoch)'], ['z', 'Z (Tiefe)']], r.axis, { rerender: false })}</div></div>${glbBinding('Anzahl', `${path}.repetitions.${i}.count`, { fallback: 1 })}${glbBinding('Abstand (mm)', `${path}.repetitions.${i}.step`, { fallback: 300 })}${btn('delItem', `${path}.repetitions|${i}`, 'Vervielfältigung entfernen', 'danger sm', 'trash')}`)).join('') + btn('addRepetition', path, 'Vervielfältigung hinzufügen', 'ghost sm', 'plus'));
}
/* Bauteildateien, Varianten, Artikelzuordnung und Montage */
function componentFromAsset(item = null) {
  const list = E.def.model.components ||= [], label = item?.name?.replace(/\.glb$/i, '') || 'Neues Bauteil';
  const part = { id: uniqueId('teil-' + label, list), label, slot: '', when: [], model: { type: 'glb', scale: 1, upAxis: 'y', nodes: [], materials: [], movements: [], repetitions: [] }, mount: { parent: '', origin: 'file', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 } };
  if (item) assignGlb(part.model, item);
  list.push(part); E.activeComponent = part.id; return part;
}
function assignGlb(model, item) {
  Object.assign(model, { type: 'glb', assetId: item.id, url: item.url, urlUltra: item.urlUltra, scale: item.report?.vorschlagMassstab ?? model.scale ?? 1 });
  E.assets[item.id] = item;
}
function glbComponentsCard() {
  const parts = E.def.model.components ||= [];
  const list = parts.map((p, i) => `<div class="maprow" style="grid-template-columns:1fr auto auto"><span><b>${esc(p.label || p.id)}</b><br><span class="small muted">${p.slot ? `Variante: ${esc(p.slot)}` : 'Zusätzliches Bauteil'} · ${p.model?.url ? 'GLB zugeordnet' : 'Datei fehlt'}${p.when?.length ? ` · ${p.when.length} Bedingung(en)` : ' · immer'}</span></span><button class="btn ghost sm" data-act="editComponent" data-arg="${esc(p.id)}">${E.canEdit ? 'Bearbeiten' : 'Ansehen'}</button>${btn('delComponent', p.id, 'Entfernen', 'danger sm', 'trash')}</div>`).join('');
  const upload = `<label class="dropzone" style="display:block" data-edit>${icon('upload')} Mehrere GLB-Bauteile hinzufügen<input type="file" accept=".glb" multiple data-upload="components" hidden></label><div id="upProg-components"></div>`;
  const active = parts.findIndex(p => p.id === E.activeComponent);
  return card('GLB-Bauteile & Varianten', 'Zusätzliche Dateien für Türen, Unterbauten, Gehäuse und Zubehör. Eine leere Variantengruppe bedeutet zusätzliches Bauteil. Dateien derselben Gruppe wechseln sich anhand ihrer Bedingungen ab. Ohne Grundmodell lässt sich das Produkt vollständig aus diesen Dateien zusammensetzen.', list + upload + btn('addComponent', '', 'Bauteil anlegen / Datei auswählen', 'ghost sm', 'plus'))
    + (active >= 0 ? componentEditor(parts[active], active) : '');
}
function componentEditor(part, i) {
  part.mount ||= {}; part.when ||= [];
  const path = `model.components.${i}`, mount = part.mount;
  const parentModel = mount.parent === 'base' ? E.def.model : E.def.model.components.find(p => p.id === mount.parent)?.model;
  const parentReport = assetReportFor(parentModel)?.report, ownReport = assetReportFor(part.model)?.report;
  const targets = (parentReport?.bauteile || []).map(name => [name, name]), anchors = (ownReport?.bauteile || []).map(name => [name, name]);
  const header = `<div class="grid2">${fld('Bezeichnung', `${path}.label`)}${fld('Variantengruppe (leer = zusätzlich)', `${path}.slot`, { ph: 'z. B. Türen oder Unterbau' })}<div class="field"><label>Artikel-/Teilproduktposition (optional)</label>${sel(`${path}.positionId`, E.def.positions.map(p => [p.id, p.name || p.id]), part.positionId, { empty: '– nur grafisches Bauteil –', rerender: false })}<div class="help">Wird nur eingebaut, wenn diese Stücklistenposition in der Konfiguration vorhanden ist. Preise und Artikel werden weiterhin in „Artikel & Preise“ gepflegt.</div></div></div>`;
  const conditions = `<h4>Einsatz je Konfiguration</h4><p class="small muted">Alle Bedingungen müssen passen. Ohne Bedingung wird die Datei immer eingesetzt, sofern ihr Montageziel vorhanden ist.</p>${part.when.map((c, k) => `<div class="maprow" style="grid-template-columns:1fr 2fr auto">${sel(`${path}.when.${k}.c`, charOpts(c => (c.type || 'choice') === 'choice'), c.c, { empty: '– Merkmal –' })}${chips(`${path}.when.${k}.in`, c.c, c.in)}${btn('delItem', `${path}.when|${k}`, 'Bedingung entfernen', 'ghost sm')}</div>`).join('')}${btn('addComponentCondition', part.id, 'Bedingung hinzufügen', 'ghost sm', 'plus')}`;
  const parents = [['', 'Produkt / gemeinsamer Ursprung'], ...(E.def.model.url ? [['base', 'Grundmodell']] : []), ...E.def.model.components.filter(p => p.id !== part.id).map(p => [p.id, p.label || p.id])];
  const montage = `<h4>Montage & Verbindungspunkte</h4><div class="grid2"><div class="field"><label>Montieren an</label>${sel(`${path}.mount.parent`, parents, mount.parent || '')}</div><div class="field"><label>Ziel-Verbindungspunkt</label>${sel(`${path}.mount.targetNode`, targets, mount.targetNode, { empty: '– Ursprung des Montageziels –', rerender: false })}</div><div class="field"><label>Eigener Verbindungspunkt</label>${sel(`${path}.mount.sourceNode`, anchors, mount.sourceNode, { empty: '– gewählter Bezugspunkt –', rerender: false })}</div><div class="field"><label>Bezug ohne eigenen Verbindungspunkt</label>${sel(`${path}.mount.origin`, [['file', 'Dateiursprung (CAD)'], ['center', 'Unten / mittig']], mount.origin || 'file', { rerender: false })}</div><div class="field"><label>Originalbauteil am Montageziel ausblenden</label>${sel(`${path}.mount.replaceNode`, targets, mount.replaceNode, { empty: '– nichts ersetzen –', rerender: false })}</div>${fld('Montageskalierung (1 = Originalgröße)', `${path}.mount.scale`, { type: 'num', value: mount.scale ?? 1 })}</div>
    <p class="small muted">Verbindungspunkte sind eindeutig benannte Bauteile oder Leerobjekte aus CAD/Blender. Eigener Punkt und Zielpunkt werden einschließlich ihrer Ausrichtung verbunden. Der Versatz gilt anschließend entlang der Zielachsen. Ein angebautes Teil folgt den Bewegungen seines Montageziels. Ein ausgeblendetes Originalteil darf den Zielpunkt nicht enthalten.</p>
    <div class="grid3">${['X', 'Y', 'Z'].map((axis, k) => fld(`Versatz ${axis} (mm)`, `${path}.mount.position.${k}`, { type: 'num', value: mount.position?.[k] ?? 0 })).join('')}</div>
    <div class="grid3">${['X', 'Y', 'Z'].map((axis, k) => fld(`Montagedrehung ${axis} (Grad)`, `${path}.mount.rotation.${k}`, { type: 'num', value: mount.rotation?.[k] ?? 0 })).join('')}</div>`;
  return card(`Bauteil: ${esc(part.label || part.id)}`, '', header + conditions + montage) + glbCards(part.model, `${path}.model`);
}
const plural = (n, one, many) => `${n.toLocaleString('de-DE')} ${n === 1 ? one : many}`;
const attrsOf = c => { const s = new Set(); for (const v of c.values || []) for (const k of Object.keys(v)) if (!['id', 'name', 'code', 'description', 'image', 'default'].includes(k) && typeof v[k] !== 'object') s.add(k); return [...s]; };

/* ---------------------------------------------------------------------
   7. Schritt 3 – Auswahlmöglichkeiten
   --------------------------------------------------------------------- */
const DISPLAY = [['buttons', 'Knöpfe nebeneinander'], ['cards', 'Kacheln mit Beschreibung'], ['swatches', 'Farbfelder (Wert = RAL-Nummer)'], ['select', 'Auswahlliste (viele Werte)']];
function stepChars() {
  const d = E.def;
  const groups = card('Kategorien', 'Abschnitte im Konfigurator, z. B. „Maße“, „Ausstattung“, „Farben“.', `<div style="display:grid;gap:8px">${d.groups.map((g, i) => `<div style="display:flex;gap:8px"><input class="input" data-path="groups.${i}.name" value="${esc(g.name)}">${btn('delGroup', i, icon('trash', 's'), 'icn del')}</div>`).join('')}</div><div style="margin-top:10px">${btn('addGroup', '', 'Kategorie hinzufügen', 'ghost sm', 'plus')}</div>`);
  const list = chars().map((c, i) => `<details class="charbox" ${E.openChar === c.id || E.openChars.has(c.id) ? 'open' : ''} data-char="${esc(c.id)}" data-text="${esc([c.name, c.id, ...(c.values || []).map(v => v.name)].join(' ').toLowerCase())}"><summary>${icon(c.type === 'quantity' ? 'plus' : 'layers')}<span><span class="t">${esc(c.name || '(ohne Namen)')}</span><br><span class="s">${c.type === 'quantity' ? `Anzahl ${c.min ?? 0}–${c.max ?? 10}` : `${(c.values || []).length} Werte`} · ${esc((d.groups.find(g => g.id === c.group) || {}).name || 'ohne Kategorie')}</span></span><span>${btn('moveChar', `${i}|-1`, '↑', 'icn')}${btn('moveChar', `${i}|1`, '↓', 'icn')}</span></summary><div class="inner">
      <div class="grid3">${fld('Name', `characteristics.${i}.name`)}<div class="field"><label>Kategorie</label>${sel(`characteristics.${i}.group`, d.groups.map(g => [g.id, g.name]), c.group, { empty: '– keine –' })}</div>${c.type === 'quantity' ? fld('Einheit', `characteristics.${i}.unit`, { ph: 'Stück' }) : `<div class="field"><label>Darstellung</label>${sel(`characteristics.${i}.display`, DISPLAY, c.display || 'buttons')}</div>`}</div>
      ${fld('SAP-Merkmal (optional)', `characteristics.${i}.sapName`, { ph: 'z. B. SCHLOSS' })}
      ${isRack() ? E.rackEditor.featureFields(c, i) : ''}
      ${fld('Hilfetext für Kunden (optional)', `characteristics.${i}.help`, { ph: 'z. B. Gesamtbreite = Abteile × Abteilbreite + 30 mm' })}
      ${c.type === 'quantity' ? `<div class="grid3">${fld('Minimum', `characteristics.${i}.min`, { type: 'num' })}${fld('Maximum', `characteristics.${i}.max`, { type: 'num' })}${fld('Voreinstellung', `characteristics.${i}.default`, { type: 'num' })}</div>` : valuesTable(c, i)}
      <div style="margin-top:12px">${btn('delChar', i, 'Merkmal löschen', 'danger sm', 'trash')}</div></div></details>`).join('');
  const tools = chars().length > 4 ? `<div class="list-tools"><label class="prod-search">${icon('search', 's')}<input type="search" data-filter="chars" placeholder="Merkmal oder Wert suchen" aria-label="Merkmale durchsuchen"></label><span class="small muted" data-filter-info="chars"></span><button type="button" class="btn quiet sm" data-act="foldAll" data-arg="chars|1">Alle aufklappen</button><button type="button" class="btn quiet sm" data-act="foldAll" data-arg="chars|0">Alle zuklappen</button></div>` : '';
  return card('Merkmale und Werte', 'Öffnen Sie das Merkmal, das Sie bearbeiten möchten. Die Reihenfolge entspricht der Kundenauswahl.', tools + (list || '<p class="muted">Noch keine Merkmale.</p>') + `<div style="display:flex;gap:8px;margin-top:12px">${btn('addChar', 'choice', 'Auswahl-Merkmal hinzufügen', 'primary sm', 'plus')}${btn('addChar', 'quantity', 'Anzahl-Merkmal hinzufügen', 'ghost sm', 'plus')}</div>`) + itemFold('kategorien', 'Kategorien verwalten', `${d.groups.length} Abschnitte in der Kundenauswahl`, () => groups);
}
function valuesTable(c, i) {
  const extra = attrsOf(c);
  return `<div class="value-editor ${E.valueDetails.has(c.id) ? 'show-technical' : ''}"><div class="value-tools"><span class="small muted">Werte und Voreinstellung</span><button type="button" class="btn quiet sm" data-act="valueDetails" data-arg="${esc(c.id)}" aria-pressed="${E.valueDetails.has(c.id)}">Codes & weitere Eigenschaften</button></div><table class="vtable"><thead><tr><th>Voreinst.</th><th>Name</th><th class="technical" title="Kurzcode im Typenschlüssel">Code</th>${extra.map(a => `<th class="technical">${esc(a)}</th>`).join('')}<th class="technical">ID</th><th></th></tr></thead><tbody>${(c.values || []).map((v, k) => `<tr>
    <td><input type="radio" name="def_${esc(c.id)}" data-act="setDefault" data-arg="${i}|${esc(v.id)}" ${String(c.default ?? (c.values[0] || {}).id) === String(v.id) ? 'checked' : ''} data-edit style="width:auto;min-height:0"></td>
    <td><input data-path="characteristics.${i}.values.${k}.name" value="${esc(v.name)}"></td><td class="technical" style="width:110px"><input data-path="characteristics.${i}.values.${k}.code" value="${esc(v.code ?? '')}"></td>
    ${extra.map(a => `<td class="technical"><input data-path="characteristics.${i}.values.${k}.${a}" value="${esc(v[a] ?? '')}"></td>`).join('')}
    <td class="mono small technical">${esc(v.id)}</td><td style="white-space:nowrap">${btn('delValue', `${i}|${k}`, icon('trash', 's'), 'icn del')}</td></tr>`).join('')}</tbody></table>
    <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">${btn('addValue', i, 'Wert hinzufügen', 'ghost sm', 'plus')}<span class="technical">${btn('addAttr', i, 'Weitere Eigenschaft (Spalte)', 'ghost sm', 'plus')}</span></div>
    ${c.display === 'swatches' ? '<p class="help small muted" style="margin-top:6px">Farbfelder: Als Wert-ID wird die RAL-Nummer erwartet (z. B. 7035). Neue Werte mit dem Namen „Lichtgrau RAL 7035“ erhalten automatisch die ID 7035.</p>' : ''}</div>`;
}

/* Schritt „Auswahl & Regeln“: zwei Reiter in einem Schritt – erst Merkmale, dann was nicht zusammenpasst */
function stepChoices() {
  const tab = E.charTab === 'regeln' ? 'regeln' : 'merkmale', rules = (E.def.rules || []).length;
  const ruleIssues = issuesOf('auswahl').filter(i => String(i.ref || '').startsWith('regel:') && i.level === 'fehler').length;
  const nav = `<nav class="model-tabs choice-tabs" aria-label="Auswahl und Regeln"><button type="button" class="btn ghost" data-act="charTab" data-arg="merkmale" aria-pressed="${tab === 'merkmale'}">${icon('grid', 's')} Merkmale (${chars().length})</button><button type="button" class="btn ghost" data-act="charTab" data-arg="regeln" aria-pressed="${tab === 'regeln'}">${icon('flag', 's')} Regeln (${rules})${ruleIssues ? ` <span class="err">${ruleIssues}</span>` : ''}</button></nav>`;
  return nav + (tab === 'regeln' ? stepRules() : stepChars());
}
/* ---------------------------------------------------------------------
   8. Schritt 4 – Regeln & Begründungen
   --------------------------------------------------------------------- */
const EFFECTS = [['only', 'nur erlauben'], ['not', 'nicht erlauben'], ['set', 'festlegen auf'], ['hide', 'ausblenden']];
function stepRules() {
  const rules = E.def.rules;
  const list = rules.map((r, i) => {
    const eff = r.then || {}, effKind = ['only', 'not', 'set', 'hide'].find(k => eff[k] !== undefined) || 'only';
    const conds = (r.when || []).map((c, k) => `<div class="line"><span class="w">${k ? 'und' : 'Wenn'}</span>${sel(`rules.${i}.when.${k}.c`, charOpts(), c.c, { empty: '– Merkmal –' })}${sel(`rules.${i}.when.${k}.__op`, [['in', 'ist'], ['notIn', 'ist nicht']], c.notIn ? 'notIn' : 'in')}<span>${c.c ? chips(`rules.${i}.when.${k}.${c.notIn ? 'notIn' : 'in'}`, c.c, c.notIn || c.in) : ''}</span>${btn('delItem', `rules.${i}.when|${k}`, icon('x', 's'), 'icn del')}</div>`).join('');
    const ok = String(r.message || '').trim();
    const complete = (r.when || []).length && (r.when || []).every(c => c.c && ((c.in || c.notIn || []).length)) && eff.c && (effKind === 'hide' || (effKind === 'set' ? eff.set !== undefined && eff.set !== '' : (eff[effKind] || []).length));
    // Eingeklappt: Nummer + Klartext der Regel; aufgeklappt: Bearbeitung. So bleiben auch 100 Regeln überschaubar.
    const chars0 = [...new Set([...(r.when || []).map(c => c.c), eff.c].filter(Boolean))].join(' ');
    return `<details class="rulecard ${r.enabled === false ? 'off' : ''}" data-fold="rules.${i}" data-rule="${i}" data-chars="${esc(chars0)}" data-text="${esc((complete ? describeRule(E.def, r) : '') + ' ' + (r.message || '')).toLowerCase()}" ${E.openFolds.has('rules.' + i) ? 'open' : ''}><summary><span class="rule-no">Regel ${i + 1}${r.enabled === false ? ' · inaktiv' : ''}</span><span class="plain">${complete ? esc(describeRule(E.def, r)) : '<span class="muted">Regel noch unvollständig – bitte Merkmale wählen und Werte anklicken.</span>'}</span>${ok ? '' : '<span class="badge rot">Begründung fehlt</span>'}</summary><div class="rule-body">
      ${conds}<div style="margin:6px 0 0 78px">${btn('addCond', i, 'weitere Bedingung', 'quiet sm', 'plus')}</div>
      <div class="line"><span class="w">dann</span>${sel(`rules.${i}.then.c`, charOpts(), eff.c, { empty: '– Merkmal –' })}${sel(`rules.${i}.then.__kind`, EFFECTS, effKind)}<span>${eff.c && effKind !== 'hide' ? (effKind === 'set' ? sel(`rules.${i}.then.set`, valueOpts(eff.c), eff.set, { empty: '– Wert –' }) : chips(`rules.${i}.then.${effKind}`, eff.c, eff[effKind])) : ''}</span><span></span></div>
      <div class="field" style="margin-top:12px"><label>Begründung für Kunden *</label><textarea data-path="rules.${i}.message" placeholder="Warum geht das nicht? z. B. „Vier Abteile gibt es nur mit 300 mm Abteilbreite, sonst wird der Spind breiter als 1,2 m.“" style="${ok ? '' : 'border-color:var(--err)'}">${esc(r.message || '')}</textarea><div class="help">Erscheint im Konfigurator, wenn eine Auswahl dadurch nicht möglich ist oder angepasst wird. Pflichtfeld.</div></div>
      <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap"><label class="check small"><input type="checkbox" data-act="toggleRule" data-arg="${i}" ${r.enabled === false ? '' : 'checked'} data-edit> Regel aktiv</label>${btn('delItem', `rules|${i}`, 'Regel löschen', 'danger sm', 'trash')}</div></div></details>`;
  }).join('');
  return helpBox('Wozu Regeln?', 'Regeln beschreiben, was technisch nicht zusammenpasst. Fehlt eine Kombination in der Artikeltabelle (Schritt 5), erklärt der Konfigurator das automatisch („… gibt es laut Lieferprogramm nicht zusammen mit …“). Regeln brauchen Sie, wenn Sie den Grund genauer erklären oder eine Auswahl automatisch festlegen möchten.')
    + card('Regeln', `${rules.length} Regel${rules.length === 1 ? '' : 'n'} · zum Bearbeiten aufklappen`, (rules.length > 3 ? `<div class="list-tools"><label class="prod-search">${icon('search', 's')}<input type="search" data-filter="rules" placeholder="Regeln durchsuchen – Text oder Begründung" aria-label="Regeln durchsuchen"></label><select data-filter-char="rules" aria-label="Nach Merkmal filtern"><option value="">Alle Merkmale</option>${charOpts().map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</select><span class="small muted" data-filter-info="rules"></span><button type="button" class="btn quiet sm" data-act="foldAll" data-arg="rules|1">Alle aufklappen</button><button type="button" class="btn quiet sm" data-act="foldAll" data-arg="rules|0">Alle zuklappen</button></div>` : '') + (list || '<p class="muted">Noch keine Regeln.</p>') + `<div style="margin-top:10px">${btn('addRule', '', 'Regel hinzufügen', 'primary sm', 'plus')}</div>`);
}

/* ---------------------------------------------------------------------
   9. Schritt 5 – Artikel & Preise
   --------------------------------------------------------------------- */
const MAX_SHOWN = 400;
function stepArticles() {
  const mp = main() || { keys: [], rows: [] }, keys = mp.keys || [], combos = keys.length ? keys.reduce((n, k) => n * Math.max(1, (charById(E.def, k)?.values || []).length), 1) : 1;
  const keyCard = card('Was bestimmt die Artikelnummer?', 'Wählen Sie die Merkmale, für die es eigene Artikelnummern gibt (z. B. Abteile, Breite, Farbe). Ohne Auswahl gilt eine Artikelnummer für alle Ausführungen.', `<div class="chipsel">${chars().filter(c => (c.type || 'choice') === 'choice').map(c => `<button type="button" data-act="toggleKey" data-arg="${esc(c.id)}" aria-pressed="${keys.includes(c.id)}" data-edit>${esc(c.name)}</button>`).join('')}</div><p class="small muted" style="margin-top:8px">${keys.length ? `${combos.toLocaleString('de-DE')} mögliche Kombinationen · ${mp.rows.length.toLocaleString('de-DE')} Zeilen angelegt` : 'Eine Artikelnummer für alle Ausführungen.'}</p>`);
  let table;
  if (isRack()) table = '';
  else if (!keys.length) {
    mp.rows = mp.rows.length ? [{ ...mp.rows[0], v: {} }] : [{ v: {}, sap: '', price: null, text: '' }];
    const pi = E.def.positions.indexOf(mp);
    table = card('Grundartikel', 'Eine Artikelnummer und ein Preis für alle Ausführungen. Aufpreise für einzelne Optionen legen Sie unten an.', `<div class="grid3">${fld('Artikelnummer (SAP)', `positions.${pi}.rows.0.sap`)}${fld('Preis netto (€)', `positions.${pi}.rows.0.price`, { type: 'num' })}${fld('Bezeichnung', `positions.${pi}.rows.0.text`)}</div>`);
  } else {
    const pi = E.def.positions.indexOf(mp);
    const [fc, fv] = (E.tableFilter || '|').split('|');
    const shown = mp.rows.map((r, i) => [r, i]).filter(([r]) => !fc || String(r.v?.[fc]) === fv);
    table = card('Grundartikel je Kombination', 'Jede Zeile ist eine lieferbare Ausführung. <b>Nicht lieferbare Kombinationen einfach löschen</b> – der Konfigurator erklärt Kunden dann automatisch, welche Auswahl nicht zusammenpasst.',
      `<div class="toolbar" style="margin-bottom:8px">${btn('genRows', '', 'Zeilen für alle Kombinationen erzeugen', 'primary sm', 'wand')}${btn('pasteRows', '', 'Aus Excel einfügen', 'ghost sm', 'table')}${btn('bulkPrice', '', 'Preise gesammelt setzen', 'ghost sm', 'euro')}${btn('clearRows', '', 'Alle Zeilen löschen', 'danger sm', 'trash')}
        <select id="tf" data-act-filter="1"><option value="|">Alle Zeilen anzeigen</option>${keys.map(k => valueOpts(k).map(([v, n]) => `<option value="${esc(k)}|${esc(v)}" ${E.tableFilter === `${k}|${v}` ? 'selected' : ''}>nur ${esc(charById(E.def, k)?.name)}: ${esc(n)}</option>`).join('')).join('')}</select></div>
      <div style="overflow-x:auto"><table class="vtable"><thead><tr>${keys.map(k => `<th>${esc(charById(E.def, k)?.name || k)}</th>`).join('')}<th>Artikelnummer (SAP)</th><th>Preis netto €</th><th>Bezeichnung (optional)</th><th></th></tr></thead><tbody>
        ${shown.slice(0, MAX_SHOWN).map(([r, i]) => `<tr ${!r.sap ? 'class="missing"' : ''}>${keys.map(k => `<td>${sel(`positions.${pi}.rows.${i}.v.${k}`, valueOpts(k), r.v?.[k], { rerender: false })}</td>`).join('')}<td><input data-path="positions.${pi}.rows.${i}.sap" value="${esc(r.sap || '')}" placeholder="fehlt"></td><td class="num" style="width:120px"><input data-path="positions.${pi}.rows.${i}.price" data-t="num" value="${r.price ?? ''}" placeholder="auf Anfrage"></td><td><input data-path="positions.${pi}.rows.${i}.text" value="${esc(r.text || '')}"></td><td>${btn('delItem', `positions.${pi}.rows|${i}`, icon('trash', 's'), 'icn del')}</td></tr>`).join('')}
      </tbody></table></div>${shown.length > MAX_SHOWN ? `<p class="small muted">Es werden die ersten ${MAX_SHOWN} von ${shown.length} Zeilen angezeigt – bitte oben filtern.</p>` : ''}
      <div style="margin-top:10px">${btn('addRow', '', 'Zeile hinzufügen', 'ghost sm', 'plus')}</div>
      ${fld('Eigener Text, wenn eine Kombination nicht lieferbar ist (optional)', `positions.${pi}.missingMessage`, { help: 'Leer lassen empfohlen: Dann nennt der Konfigurator genau, welche Auswahl nicht zusammenpasst.' })}`);
  }
  const opts = E.def.positions.map((p, i) => [p, i]).filter(([p]) => p.role !== 'main');
  const extras = card('Aufpreise und Zubehör', 'Zusätzliche Stücklistenposition, wenn ein bestimmter Wert gewählt ist – z. B. „Sitzbank“ als eigener Artikel.', `${opts.map(([p, i]) => { const c = (p.when || [])[0] || {}; return `<div class="maprow" style="grid-template-columns:1.3fr 1fr 1fr 1fr 110px auto"><input data-path="positions.${i}.name" value="${esc(p.name || '')}" placeholder="Bezeichnung">${sel(`positions.${i}.when.0.c`, charOpts(), c.c, { empty: '– wenn Merkmal –' })}${c.c ? sel(`positions.${i}.when.0.in.0`, valueOpts(c.c), (c.in || [])[0], { empty: '– Wert –', rerender: false }) : '<span></span>'}<input data-path="positions.${i}.sap" value="${esc(p.sap || '')}" placeholder="Artikelnummer"><input data-path="positions.${i}.price" data-t="num" value="${p.price ?? ''}" placeholder="Preis">${btn('delItem', `positions|${i}`, icon('trash', 's'), 'icn del')}</div>`; }).join('')}<div style="margin-top:10px">${btn('addExtra', '', 'Aufpreis hinzufügen', 'ghost sm', 'plus')}</div>`);
  const pricing = card('Preisangaben', '', `<div class="grid2">${fld('Preisstand (für Kunden sichtbar)', 'pricing.source', { ph: 'z. B. Preisliste 2027, netto zzgl. USt.' })}${fld('Mehrwertsteuer (z. B. 0,19)', 'pricing.vat', { type: 'num' })}</div>`);
  return (isRack() ? '' : keyCard + table) + extras + pricing;
}

/* ---------------------------------------------------------------------
   10. Schritt 6 – Prüfen & Veröffentlichen
   --------------------------------------------------------------------- */
function stepPublish() {
  const errs = E.issues.filter(i => i.level === 'fehler'), rest = E.issues.filter(i => i.level !== 'fehler');
  const p = E.product;
  const issues = card(errs.length ? `${errs.length} Punkt${errs.length === 1 ? '' : 'e'} verhindern die Veröffentlichung` : 'Bereit zur Veröffentlichung', errs.length ? '„Zur Stelle“ öffnet genau das betroffene Feld und markiert es.' : 'Es gibt keine Fehler. Hinweise und Warnungen sind Empfehlungen.', (errs.map(i => issueHtml(i, true)).join('') || `<div class="note ok">${icon('ok')}<span>Alle Pflichtangaben sind vollständig.</span></div>`) + (rest.length ? `<details style="margin-top:12px"><summary class="small">Weitere ${rest.length} Hinweise/Warnungen</summary>${rest.map(i => issueHtml(i, true)).join('')}</details>` : ''));
  const test = card('Stichprobe', 'Wertet 500 zufällige Auswahlen aus und zeigt, ob jede zu einem Artikel führt.', `<div id="testOut"></div>${btn('runTest', '', 'Stichprobe starten', 'ghost sm', 'play')}`);
  const presets = card('Vorlagen (Startpunkte für Kunden)', 'Fertige Zusammenstellungen, die Kunden mit einem Klick laden – z. B. „Umkleide mit Sitzbank“.', `${E.def.presets.map((pr, i) => `<div class="charbox" style="padding:12px 14px"><div class="grid2">${fld('Name', `presets.${i}.name`)}${fld('Beschreibung', `presets.${i}.description`)}</div><div class="grid3">${chars().filter(c => (c.type || 'choice') === 'choice').map(c => `<div class="field"><label>${esc(c.name)}</label>${sel(`presets.${i}.values.${c.id}`, valueOpts(c.id), (pr.values || {})[c.id], { empty: '– Voreinstellung –', rerender: false })}</div>`).join('')}</div>${btn('delItem', `presets|${i}`, 'Vorlage löschen', 'danger sm', 'trash')}</div>`).join('')}${btn('addPreset', '', 'Vorlage hinzufügen', 'ghost sm', 'plus')}`);
  const publish = p.status === 'archiviert' ? card('Archiviertes Produkt', 'Zum Bearbeiten aus dem Archiv holen. Das Produkt bleibt anschließend offline, bis Sie es ausdrücklich veröffentlichen.', E.canPublish ? '<button class="btn ghost sm" data-act="setStatus" data-arg="entwurf">Aus dem Archiv holen</button>' : 'Nur Produktmanagement und Verwaltung können Produkte aus dem Archiv holen.') : card('Veröffentlichen', E.canPublish ? 'Kunden sehen danach diesen Stand. Bereits gespeicherte Konfigurationen behalten ihre Version und Preise.' : 'Veröffentlichen darf das Produktmanagement bzw. die Verwaltung.', E.canPublish ? `<div class="field"><label for="pubNote">Was hat sich geändert? (für die Versionsliste)</label><input id="pubNote" placeholder="z. B. neue Türfarbe Rubinrot"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" data-act="publish" ${errs.length || !p.hasDraft && p.publishedVersion ? 'disabled' : ''}>${icon('flag', 's')} Jetzt veröffentlichen</button>${p.publishedVersion ? (p.live ? btn('setStatus', 'entwurf', 'Offline nehmen', 'ghost sm', 'eyeOff') : btn('setStatus', 'live', 'Wieder online stellen', 'ghost sm', 'eye')) : ''}${p.status !== 'archiviert' ? btn('setStatus', 'archiviert', 'Archivieren', 'danger sm', 'trash') : `<button class="btn ghost sm" data-act="setStatus" data-arg="entwurf">Aus dem Archiv holen</button>`}</div><p id="publishHint" class="small muted" style="margin-top:8px"></p>` : '');
  const versions = card('Versionen', '', E.versions.length ? `<table class="vtable"><thead><tr><th>Version</th><th>Veröffentlicht</th><th>Von</th><th>Notiz</th><th></th></tr></thead><tbody>${E.versions.map(v => `<tr><td>${v.version}</td><td>${fmtDateTime(v.publishedAt)}</td><td>${esc(v.publishedBy)}</td><td>${esc(v.note)}</td><td>${btn('restore', v.version, 'Zur Bearbeitung laden', 'ghost sm')}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Noch nie veröffentlicht.</p>');
  return issues + (isRack() ? '<section class="card ed-card"><h3>Vorlagen (Startpunkte für Kunden)</h3><div id="rackPresets"></div></section>' : test + presets) + publish + versions;
}

/* ---------------------------------------------------------------------
   11. Aktionen und Datenbindung
   --------------------------------------------------------------------- */
function getPath(o, path) { return path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o); }
function setPath(o, path, val) { const ks = path.split('.'); let x = o; for (let i = 0; i < ks.length - 1; i++) { const k = ks[i]; if (x[k] == null) x[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; x = x[k]; } x[ks[ks.length - 1]] = val; }
const num = v => { const s = String(v).trim().replace(/\s/g, ''); if (!s) return null; const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(n) ? n : NaN; };
const slugify = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
const uniqueId = (base, list) => { let id = slugify(base) || 'neu', k = 2; while (list.some(x => String(x.id) === id)) id = `${slugify(base) || 'neu'}-${k++}`; return id; };

/* Listen filtern (nur Anzeige, ändert keine Daten): Regeln nach Text/Merkmal, Merkmale nach Name/Wert */
function applyListFilter(kind) {
  const q = ($(`[data-filter="${kind}"]`, E.el)?.value || '').trim().toLowerCase(), c = $(`[data-filter-char="${kind}"]`, E.el)?.value || '';
  let shown = 0, total = 0;
  for (const el of $$(kind === 'rules' ? '[data-rule]' : '[data-char]', E.el)) {
    total++;
    const hit = (!q || (el.dataset.text || el.textContent).toLowerCase().includes(q)) && (!c || (el.dataset.chars || '').split(' ').includes(c));
    el.hidden = !hit; if (hit) shown++;
  }
  const info = $(`[data-filter-info="${kind}"]`, E.el); if (info) info.textContent = q || c ? `${shown} von ${total}` : '';
}
function onInput(e) {
  const t = e.target;
  if (t.dataset.filter || t.dataset.filterChar) { applyListFilter(t.dataset.filter || t.dataset.filterChar); return; }
  if (t.dataset.modelTarget && e.type === 'change') {
    if (!E.canEdit) return;
    const rule = getPath(E.def, t.dataset.modelTarget), split = t.value.indexOf(':');
    delete rule.assembly; delete rule.ref; delete rule.name;
    if (split > 0) rule[t.value.slice(0, split)] = t.value.slice(split + 1);
    changed(); return;
  }
  if (t.dataset.assemblyRefs && e.type === 'change') { if (!E.canEdit) return; getPath(E.def, t.dataset.assemblyRefs).refs = [...t.selectedOptions].map(o => o.value); changed(); return; }
  if (t.dataset.buttonPosition && e.type === 'change') { if (!E.canEdit) return; const b = getPath(E.def, t.dataset.buttonPosition); if (t.value === 'manual') b.position ||= [0, 0, 0]; else delete b.position; changed({ rerender: true }); return; }
  if (t.dataset.nodeRule && e.type === 'change') {
    if (!E.canEdit) return;
    const rule = getPath(E.def,t.dataset.nodeRule); setPath(E.def,t.dataset.nodeRule,withRuleNodeRefs(rule,[...t.selectedOptions].map(o=>o.value)));
    changed(); return;
  }
  if (t.dataset.surfaceScope && e.type === 'change') { if (!E.canEdit) return; const mapping = getPath(E.def,t.dataset.surfaceScope); if (t.value) mapping.nodeRef = t.value; else delete mapping.nodeRef; changed(); return; }
  if (t.dataset.actFilter && e.type === 'change') { E.tableFilter = t.value === '|' ? '' : t.value; paintStep(); return; }
  if (t.dataset.glbMode && e.type === 'change') {
    if (!E.canEdit) return;
    const value = t.value === 'source' ? (chars().find(c => c.type !== 'text') ? `{${chars().find(c => c.type !== 'text').id}}` : '') : t.dataset.optional ? undefined : Number(t.dataset.default);
    setPath(E.def, t.dataset.glbMode, value); changed({ rerender: true }); return;
  }
  if (t.dataset.actMode && e.type === 'change') { modeChange(t.dataset.actMode, t.value); return; }
  if (t.dataset.upload && e.type === 'change') { handleUploadFiles([...t.files], t).catch(fail); t.value = ''; return; }
  // Testauswahl über der Vorschau: nur Vorschau neu zeichnen, nichts am Entwurf ändern
  if (t.dataset.testFronts !== undefined) { if (e.type === 'change') { E.hideFronts = t.checked; schedulePreview(); } return; }
  if (t.dataset.testChar) { if (e.type !== 'change') return; const c = charById(E.def, t.dataset.testChar); E.testValues = { ...(E.testValues || {}), [t.dataset.testChar]: c?.type === 'quantity' ? Number(t.value) : t.value }; schedulePreview(); return; }
  // Felder der Schritte „Grundprodukt“/„Einbauten“ (Rollen, Dehnzonen, Raster, Einbauten)
  if (t.dataset.hook) { if (e.type === 'change' && E.canEdit) steps.input(t); return; }
  const path = t.dataset.path; if (!path || !E.canEdit) return;
  if (e.type === 'input' && t.tagName === 'SELECT') return;
  if (e.type === 'change' && t.tagName !== 'SELECT') return;   // Änderung wurde bereits über „input“ gemerkt
  // Sonderfälle: Operator/Wirkung in Regeln
  if (path.endsWith('.__op')) { const base = path.slice(0, -5), c = getPath(E.def, base); const vals = c.in || c.notIn || []; delete c.in; delete c.notIn; c[t.value] = vals; return changed({ rerender: true }); }
  if (path.endsWith('.__kind')) { const base = path.slice(0, -7), eff = getPath(E.def, base); for (const k of ['only', 'not', 'set', 'hide']) delete eff[k]; eff[t.value] = t.value === 'hide' ? true : t.value === 'set' ? undefined : []; return changed({ rerender: true }); }
  let v = t.value;
  if (t.dataset.t === 'bool') v = v === 'true';
  if (t.dataset.t === 'num') { v = num(v); if (Number.isNaN(v)) { E.invalid.add(path); t.setAttribute('aria-invalid', 'true'); t.style.borderColor = 'var(--err)'; t.title = 'Bitte eine Zahl eingeben, z. B. 1.234,50'; draftSession.mark(); return; } E.invalid.delete(path); t.removeAttribute('aria-invalid'); t.style.borderColor = ''; t.title = ''; }
  if (path.startsWith('model.params.') && (v === 'true' || v === 'false')) v = v === 'true';
  // Wechsel des Merkmals in einer Bedingung/Wirkung: zugehörige Werte leeren
  if (/\.(c)$/.test(path) && t.tagName === 'SELECT') { const base = getPath(E.def, path.slice(0, -2)) || {}; for (const k of ['in', 'notIn', 'only', 'not']) if (Array.isArray(base[k])) base[k] = []; if (base.set !== undefined) delete base.set; }
  if (/^model\.components\.\d+\.mount\.parent$/.test(path)) { const mount = getPath(E.def, path.slice(0, -7)); delete mount.targetNode; delete mount.replaceNode; }
  if (/^model\.rackButtons\.(front|rear)\.offset\.[0-2]$/.test(path)) { const base = path.slice(0, -2); if (!getPath(E.def, base)) setPath(E.def, base, [0, 0, 0]); }
  setPath(E.def, path, v === '' && t.tagName === 'SELECT' ? undefined : v);
  if (path === 'name') { $('h1', E.el).textContent = v || 'Produkt'; }
  if (/^characteristics\.\d+\.values\.\d+\.name$/.test(path)) { /* ID bleibt bewusst fest */ }
  changed({ rerender: t.dataset.rr === '1' && e.type === 'change' });
}
function modeChange(pid, mode) {
  const p = builderById(E.def.model.builder).params.find(x => x.id === pid);
  const c = chars()[0];
  E.def.model.params[pid] = mode === 'merkmal' ? (c ? `{${c.id}}` : p.default) : p.default;
  changed({ rerender: true });
}

async function addAssembly(path, selected = []) {
  const epoch = editorEpoch, model = getPath(E.def, path); model.assemblies ||= [];
  if (model.assemblies.length >= GROUP_LIMIT) { toast(`Höchstens ${GROUP_LIMIT} Baugruppen pro GLB.`, { kind: 'err' }); return; }
  const label = (await promptDialog({ title: 'Neue bewegliche Baugruppe', label: 'Bezeichnung', help: 'z. B. Tür links, Schublade oder Klinke' }) || '').trim();
  if (!label || epoch !== editorEpoch || model !== getPath(E.def, path)) return;
  const refs = [...new Set(selected)].filter(ref => !selected.some(other => other !== ref && refContains(other, ref)));
  const id = uniqueId(label, model.assemblies); model.assemblies.push({ id, label, refs });
  E.openFolds.add(`${path}.assemblies.${model.assemblies.length - 1}`); showModelTab(path, 'baugruppen');
  E.selectedAssembly = { path, id }; E.pickState = { mode: 'none', items: [], target: null }; changed({ rerender: true });
}
function addAssemblyMotion(path, id) {
  const model = getPath(E.def, path), group = model.assemblies.find(g => g.id === id); model.movements ||= [];
  let motion = model.movements.find(m => m.assembly === id);
  if (!motion) { motion = { id: uniqueId('bewegen-' + id, [...model.movements, ...(model.animations || [])]), label: group.label, assembly: id, kind: group.parent ? 'custom' : 'door', type: 'rotate', axis: 'y', from: 0, to: 90, pivot: [0, 0, 0], menu: !group.parent }; model.movements.push(motion); }
  E.openFolds.add(`${path}.movements.${model.movements.indexOf(motion)}`); return motion;
}
function addButton(model, path, motion, target) {
  model.buttons ||= [];
  if (model.buttons.length >= 100) { toast('Höchstens 100 Animationsbuttons pro GLB.', { kind: 'err' }); return; }
  model.buttons.push({ id: uniqueId('button-' + motion.id, model.buttons), label: motion.label || motion.id, animation: motion.id, ...target });
  E.openFolds.add(`${path}.buttons.${model.buttons.length - 1}`); showModelTab(path, 'animationen');
}
function showModelTab(path, tab) {
  E.modelTabs[path] = tab;
  const part = /^model\.components\.(\d+)\.model$/.exec(path);
  if (part) { E.openFolds.add('model.montage'); E.activeComponent = E.def.model.components[+part[1]]?.id || ''; E.modelTabs.model = 'dateien'; }
}
function addAssemblyButton(path, id) {
  const model = getPath(E.def, path);
  addButton(model, path, addAssemblyMotion(path, id), { assembly: id }); changed({ rerender: true });
}
function editModelSection(path, section) {
  if (E.invalid.size) { toast('Bitte zuerst ungültige Zahlen korrigieren.', { kind: 'err' }); return; }
  const epoch = editorEpoch, before = JSON.stringify(E.def), model = getPath(E.def, path), component = E.def.model.components?.find(p => p.model === model);
  const original = exportModelSection(E.def, component?.id || 'base', section);
  const rep0 = assetReportFor(model)?.report;
  const prompt = sectionPrompt({ section, original, nodes: nodeCatalogFor(model, path), materials: rep0?.materialien || [], clips: rep0?.animationen || [], characteristics: E.def.characteristics || [], outline: modelOutline });
  const d = openDialog({ title: MODEL_SECTIONS[section].label + ' mit KI ändern', body: `<p>Prompt kopieren, unten Ihre Änderungswünsche anhängen und zusammen mit dem GLB an die KI geben. Deren JSON-Antwort darunter einfügen. Die Prüfung ändert noch keine Produktdaten.</p><div class="field"><label for="sectionWish">Was soll die KI ändern?</label><textarea id="sectionWish" rows="3" placeholder="z. B. Beide Türen als eigene Baugruppen mit Scharnier links bzw. rechts, Öffnungswinkel 110°"></textarea></div><details class="section-peek"><summary>Prompt ansehen (${prompt.length.toLocaleString('de-DE')} Zeichen)</summary><textarea id="sectionPrompt" class="section-code" readonly>${esc(prompt)}</textarea></details><button type="button" class="btn ghost sm" id="copySection">Prompt kopieren</button><div class="field"><label for="sectionAnswer">KI-Antwort / geänderter Abschnitt</label><textarea id="sectionAnswer" class="section-code" spellcheck="false">${esc(JSON.stringify(original, null, 2))}</textarea></div><div id="sectionResult" role="status"></div>`, foot: '<button class="btn ghost" data-close>Abbrechen</button><button class="btn ghost" id="checkSection">Abschnitt prüfen</button><button class="btn primary" id="applySection" disabled>Geprüften Abschnitt übernehmen</button>' });
  let candidate = null, answer = '';
  const fullPrompt = () => prompt + (d.$('#sectionWish').value.trim() || '(Bitte hier die gewünschten Änderungen ergänzen.)') + '\n';
  d.$('#copySection').onclick = async () => { const text = fullPrompt(); d.$('#sectionPrompt').value = text; try { await navigator.clipboard.writeText(text); toast('Prompt kopiert – zusammen mit dem GLB an die KI geben.', { kind: 'ok' }); } catch { d.$('.section-peek').open = true; d.$('#sectionPrompt').select(); toast('Prompt markieren und mit Strg/⌘ + C kopieren.'); } };
  d.$('#sectionAnswer').oninput = () => { candidate = null; d.$('#applySection').disabled = true; d.$('#sectionResult').textContent = 'Geändert – bitte erneut prüfen.'; };
  d.$('#checkSection').onclick = async () => {
    candidate = null; d.$('#applySection').disabled = true; d.$('#checkSection').disabled = true;
    try {
      const text = d.$('#sectionAnswer').value, patch = extractJson(text);
      if (patch.section !== section || patch.modelId !== original.modelId) throw new Error('Bitte genau den hier geöffneten Abschnitt ändern.');
      const rep = assetReportFor(model)?.report, metadata = rep?.bauteilMetadaten ? { nodes: rep.bauteilMetadaten, materials: rep.materialien.map(name => ({ name })), animations: rep.animationen.map(name => ({ name })) } : undefined;
      const next = replaceModelSection(E.def, patch, metadata);
      const report = await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/testen`, { method: 'POST', body: { definition: next } });
      if (!d.el.isConnected || epoch !== editorEpoch) return;
      if (JSON.stringify(E.def) !== before || d.$('#sectionAnswer').value !== text) throw new Error('Der Stand hat sich geändert. Bitte den Abschnitt neu öffnen und erneut prüfen.');
      const errors = (report.modellBefunde || []).filter(i => i.level === 'fehler');
      if (errors.length) throw new Error(errors.map(i => i.message).join('\n'));
      candidate = next; answer = text; d.$('#applySection').disabled = false;
      d.$('#sectionResult').textContent = 'Modellzuordnungen erfolgreich geprüft. Die Übernahme ersetzt nur die gelieferten Felder dieses Abschnitts; anschließend als Entwurf speichern.';
    } catch (error) { if (d.el.isConnected) d.$('#sectionResult').textContent = error.message || 'Prüfung fehlgeschlagen.'; }
    finally { if (d.el.isConnected) d.$('#checkSection').disabled = false; }
  };
  d.$('#applySection').onclick = () => {
    if (!candidate || epoch !== editorEpoch || JSON.stringify(E.def) !== before || d.$('#sectionAnswer').value !== answer) return;
    E.def = candidate; E.serverIssues = []; d.close(); changed({ rerender: true }); toast('Abschnitt übernommen. Bitte als Entwurf speichern.', { kind: 'ok' });
  };
}

const ACT = {
  charTab: tab => { E.charTab = tab === 'regeln' ? 'regeln' : 'merkmale'; paintStep(); },
  coverTake: () => cover.takeVisible().then(() => toast('Ansicht übernommen. Sie ist sofort in der Produktübersicht zu sehen.', { kind: 'ok' })).catch(fail),
  coverAuto: () => cover.refreshAuto({ force: true }).then(() => E.product.cover && toast('Bild automatisch erstellt.', { kind: 'ok' })),
  previewWorkspace: mode => { if (!['customer', 'edit', 'ziehen'].includes(mode)) return; E.previewWorkspace = mode; E.pickState = { mode: 'none', items: [], target: null }; E.selectedAssembly = null; paintStep(); },
  valueDetails: id => { if (E.valueDetails.has(id)) E.valueDetails.delete(id); else E.valueDetails.add(id); paintStep(); },
  modelTab: arg => { const [path, tab] = arg.split('|'); if (E.invalid.size) { toast('Bitte zuerst ungültige Zahlen korrigieren.', { kind: 'err' }); return; } E.modelTabs[path] = tab; paintStep(); },
  newAssembly: path => addAssembly(path),
  groupPicked: () => { const items = E.pickState.items; if (!items.length) { toast('Bitte zuerst Bauteile in der Vorschau auswählen.'); return; } return addAssembly(items[0].path, items.map(i => i.ref)); },
  selectAssembly: arg => { const [path, id] = arg.split('|'); E.selectedAssembly = { path, id }; E.pickState = { mode: 'none', items: [], target: null }; paintPickState(); $('#pv', E.el)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); },
  selectedAssemblyButton: () => { if (!E.selectedAssembly) { toast('Bitte eine Baugruppe auswählen: in der Vorschau anklicken oder bei der Baugruppe „In Vorschau auswählen“ wählen.'); return; } return addAssemblyButton(E.selectedAssembly.path, E.selectedAssembly.id); },
  assemblyMovement: arg => { const [path, id] = arg.split('|'); addAssemblyMotion(path, id); showModelTab(path, 'animationen'); changed({ rerender: true }); },
  assemblyButton: arg => { const [path, id] = arg.split('|'); return addAssemblyButton(path, id); },
  deleteAssembly: async arg => {
    const [path, id] = arg.split('|'), model = getPath(E.def, path);
    if ([...(model.movements || []), ...(model.buttons || [])].some(x => x.assembly === id) || model.assemblies.some(g => g.parent === id)) { toast('Bitte zuerst zugehörige Bewegungen, Buttons und Untergruppen entfernen oder neu zuordnen.', { kind: 'err' }); return; }
    if (!await confirmDialog({ title: 'Baugruppe entfernen?', text: 'Die Bauteile bleiben an ihrer ursprünglichen CAD-Position erhalten.', ok: 'Entfernen' })) return;
    model.assemblies = model.assemblies.filter(g => g.id !== id); E.selectedAssembly = null; changed({ rerender: true });
  },
  newModelButton: path => {
    const model = getPath(E.def, path), motion = [...(model.movements || []), ...(model.animations || [])][0];
    if (!motion) { toast('Bitte zuerst eine Bewegung oder GLB-Animation hinzufügen.'); return; }
    addButton(model, path, motion, motion.assembly ? { assembly: motion.assembly } : motion.ref ? { ref: motion.ref } : motion.name ? { name: motion.name } : model.assemblies?.[0] ? { assembly: model.assemblies[0].id } : {});
    changed({ rerender: true });
  },
  pickPivot: arg => { const [path, index] = arg.split('|'); E.pickState = { mode: 'pivot', target: { path, index: +index }, items: [] }; paintPickState(); $('#pv', E.el)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); },
  pivotPreset: arg => {
    const [path, index, kind] = arg.split('|');
    if (applyPivotPreset(path, +index, kind)) return;
    // Vorschau steht schon, aber die Bewegung hat kein Ziel: sofort sagen, was fehlt (nicht später unbemerkt anwenden)
    if (E.preview?.model) { toast('Bitte der Bewegung zuerst ein Bauteil oder eine Baugruppe zuordnen.', { kind: 'err' }); return; }
    // Vorschau zum Rechnen nötig: Bearbeitungsansicht öffnen, nach dem Aufbau anwenden
    E.pendingPivot = { path, index: +index, kind };
    if (E.previewWorkspace !== 'edit') { E.previewWorkspace = 'edit'; paintStep(); }
  },
  placeButton: arg => { const [path, index] = arg.split('|'); E.pickState = { mode: 'button', target: { path, index: +index }, items: [] }; paintPickState(); $('#pv', E.el)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); },
  modelSection: arg => { const [path, section] = arg.split('|'); return editModelSection(path, section); },
  previewMode: mode => { const old = E.pickState; E.pickState = { mode, items: ['nodes','groups'].includes(mode) && ['nodes','groups'].includes(old.mode) ? old.items : [], target: ['nodes','groups'].includes(mode) && ['nodes','groups'].includes(old.mode) ? old.target : null }; E.groupHit = null; paintPickState(); },
  clearPicked: () => { E.pickState.items = []; E.pickState.target = null; E.selectedAssembly = null; paintPickState(); },
  pickRule: arg => { const [path,index] = arg.split('|'); const rule = getPath(E.def,path).nodes[+index]; E.pickState = { mode:'nodes', target:{path,index:+index}, items:ruleNodeRefs(rule,nodeCatalogFor(getPath(E.def,path),path)).map(ref=>({path,ref,...nodeCatalogFor(getPath(E.def,path),path).find(n=>n.ref===ref)})) }; paintPickState(); $('#pv',E.el)?.scrollIntoView({block:'center',behavior:'smooth'}); },
  pickGroup: ref => { const hit = E.groupHit, item = hit?.ancestors.find(n=>n.ref === ref); if (item) togglePickedNode({...item,path:hit.path}); },
  pickMaterial: arg => { const [path,index] = arg.split('|'); E.pickState = {mode:'material', target:{path,index:+index},items:[]}; paintPickState(); $('#pv',E.el)?.scrollIntoView({block:'center',behavior:'smooth'}); },
  applyPickedNodes: () => {
    const state = E.pickState; if (!state.items.length) { toast('Bitte Bauteile in der Vorschau anklicken.'); return; }
    const path = state.items[0].path, model = getPath(E.def,path); model.nodes ||= [];
    const refs = state.items.map(i=>i.ref), target = state.target;
    if (target && target.path === path && model.nodes[target.index]) model.nodes[target.index] = withRuleNodeRefs(model.nodes[target.index],refs);
    else model.nodes.push({refs:[...new Set(refs)],showIf:[{c:'',in:[]}]});
    showModelTab(path, 'sichtbarkeit'); E.openFolds.add(`${path}.nodes.${target?.index ?? model.nodes.length - 1}`);
    state.mode = 'none'; state.target = null; changed({rerender:true});
  },

  addComponent: () => { if ((E.def.model.components || []).length >= COMPONENT_LIMIT) { toast(`Höchstens ${COMPONENT_LIMIT} GLB-Bauteile pro Produkt.`, { kind: 'err' }); return; } componentFromAsset(); changed({ rerender: true }); },
  editComponent: id => { E.activeComponent = id; paintStep(); },
  delComponent: async id => {
    const parts = E.def.model.components, part = parts.find(p => p.id === id);
    if (parts.some(p => p.mount?.parent === id)) { toast('Bitte zuerst die an diesem Bauteil montierten Teile auf ein anderes Montageziel umstellen.', { kind: 'err' }); return; }
    if (!(await confirmDialog({ title: 'GLB-Bauteil entfernen?', text: `„${part.label || id}“ und dessen Zuordnungen werden aus diesem Produkt entfernt. Die hochgeladene Datei bleibt in der Medienbibliothek.`, ok: 'Entfernen', danger: true }))) return;
    E.def.model.components = parts.filter(p => p.id !== id); if (E.activeComponent === id) E.activeComponent = ''; changed({ rerender: true });
  },
  addComponentCondition: id => { E.def.model.components.find(p => p.id === id).when.push({ c: '', in: [] }); changed({ rerender: true }); },
  clearGlb: async path => {
    if (!(await confirmDialog({ title: 'Dateizuordnung entfernen?', text: 'Die GLB-Datei bleibt in der Medienbibliothek. Bestehende Modell- und Montageeinstellungen bleiben erhalten und werden beim erneuten Zuordnen geprüft.', ok: 'Zuordnung entfernen' }))) return;
    const model = getPath(E.def, path); delete model.url; delete model.urlUltra; delete model.assetId; changed({ rerender: true });
  },
  chooseGlb: async path => {
    const epoch = editorEpoch, model = getPath(E.def, path), r = await api('/api/intern/medien?art=modell');
    if (epoch !== editorEpoch) return;
    const d = openDialog({ title: 'Vorhandene GLB-Datei wählen', body: `<div class="field"><label>GLB-Datei</label><select id="glbAsset">${r.items.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></div>${r.items.length ? '' : '<p class="muted">Noch keine GLB-Dateien vorhanden. Bitte eine Datei hochladen.</p>'}`, foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="assignAsset" ${r.items.length ? '' : 'disabled'}>Zuordnen</button>` });
    d.$('#assignAsset').onclick = () => { if (epoch !== editorEpoch || E.upload || getPath(E.def, path) !== model) return; const item = r.items.find(a => a.id === d.$('#glbAsset').value); assignGlb(model, item); d.close(); changed({ rerender: true }); };
  },
  saveDraft: async () => { if (await save()) toast('Entwurf gespeichert.', { kind: 'ok' }); },
  retrySave: () => save(),
  deleteDraft: async () => {
    if (E.save.state === 'busy') return;
    const text = E.product.publishedVersion ? 'Der gespeicherte Entwurf und ungespeicherte Eingaben werden verworfen. Die veröffentlichte Version bleibt erhalten.' : 'Dieses noch nie veröffentlichte Produkt wird einschließlich seines Entwurfs entfernt. Hochgeladene Dateien bleiben erhalten.';
    if (!(await confirmDialog({ title: 'Entwurf löschen?', text, ok: 'Entwurf löschen', danger: true }))) return;
    const epoch = editorEpoch; setOperation(true);
    try {
      const r = await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/verwerfen`, { method: 'POST', body: { expectedRevision: E.revision } });
      draftSession?.dispose(); E.pending = false; app.leaveGuard = null;
      if (r.removed) { E.operation = false; toast('Entwurf gelöscht.', { kind: 'ok' }); await go('/intern/produkte'); }
      else { await load(); setupSave(); E.save = { state: 'ok', at: null, msg: '' }; paint(); toast('Entwurf gelöscht. Die veröffentlichte Version ist wieder geladen.', { kind: 'ok' }); }
    } catch (e) { fail(e); } finally { if (epoch === editorEpoch) setOperation(false); }
  },
  retryAssetReport: id => { delete E.assets[id || E.def.model.assetId]; paintStep(); },
  goIssue: n => { $('#todo details', E.el)?.removeAttribute('open'); focusIssue(E.issues[Number(n)]); },
  goStep: async id => { if (E.upload) { toast('Bitte den Upload zuerst abschließen lassen oder über Abbrechen beenden.', { kind: 'err' }); return; } if (E.invalid.size) { toast('Bitte zuerst die ungültigen Zahlenfelder korrigieren.', { kind: 'err' }); return; } E.step = id; paint(); window.scrollTo({ top: 0 }); },
  addFact: () => { E.def.facts.push({ label: '', value: '' }); changed({ rerender: true }); },
  delFact: i => { E.def.facts.splice(+i, 1); changed({ rerender: true }); },
  delImage: i => { E.def.images.splice(+i, 1); changed({ rerender: true }); },
  modelType: t => {
    if (E.upload || E.uploadBatch || E.def.model.type === t) return;
    if (E.invalid.size) { toast('Bitte zuerst die ungültigen Zahlenfelder korrigieren.', { kind: 'err' }); return; }
    const fresh = switchModel(E.def, t);
    if (fresh && t === 'builder') suggest(); changed({ rerender: true });
  },
  suggestParams: () => { const n = suggest(); toast(n ? `${n} Einstellgrößen zugeordnet.` : 'Keine passenden Merkmalsnamen gefunden – bitte von Hand zuordnen.'); changed({ rerender: true }); },
  addItem: path => { const list = getPath(E.def, path) || []; list.push(path.endsWith('.nodes') ? { name: '', showIf: [{ c: '', in: [] }] } : path.endsWith('.materials') ? { name: '', colorFrom: '' } : {}); setPath(E.def, path, list); E.openFolds.add(`${path}.${list.length - 1}`); changed({ rerender: true }); },
  delItem: arg => { const [path, i] = arg.split('|'), list = getPath(E.def, path), item = list[+i]; if (/\.(movements|animations)$/.test(path) && getPath(E.def, path.replace(/\.[^.]+$/, '')).buttons?.some(b => b.animation === item.id)) { toast('Bitte zuerst die verknüpften Buttons entfernen oder einer anderen Animation zuordnen.', { kind: 'err' }); return; } list.splice(+i, 1); changed({ rerender: true }); },
  addAnimation: path => { const m = getPath(E.def, path || 'model'); m.animations ||= []; m.animations.push({ id: uniqueId('animation', [...m.movements, ...m.animations]), label: 'Animation', clip: '', kind: 'custom' }); E.openFolds.add(`${path}.animations.${m.animations.length - 1}`); changed({ rerender: true }); },
  addRepetition: path => { const m = getPath(E.def, path || 'model'); m.repetitions.push({ name: '', count: 1, axis: 'y', step: 300 }); E.openFolds.add(`${path}.repetitions.${m.repetitions.length - 1}`); changed({ rerender: true }); },
  addMovement: path => { const m = getPath(E.def, path || 'model'); m.movements ||= []; m.movements.push({ id: uniqueId('bewegung', [...m.movements, ...(m.animations || [])]), label: 'Tür', name: '', kind: 'door', type: 'rotate', axis: 'y', from: 0, to: 100, pivot: [0, 0, 0] }); E.openFolds.add(`${path}.movements.${m.movements.length - 1}`); changed({ rerender: true }); },
  addGroup: async () => { const name = (await promptDialog({ title: 'Neue Kategorie', label: 'Name', help: 'z. B. „Ausstattung“ oder „Farben“' }) || '').trim(); if (!name) return; E.def.groups.push({ id: uniqueId(name, E.def.groups), name }); changed({ rerender: true }); },
  delGroup: i => { const g = E.def.groups[+i]; for (const c of chars()) if (c.group === g.id) c.group = undefined; E.def.groups.splice(+i, 1); changed({ rerender: true }); },
  addChar: async type => {
    const name = (await promptDialog({ title: type === 'quantity' ? 'Neues Anzahl-Merkmal' : 'Neues Merkmal', label: 'Name', help: type === 'quantity' ? 'z. B. „Zusätzliche Fachböden“' : 'z. B. „Abteilbreite“ oder „Farbe Türen“' }) || '').trim(); if (!name) return;
    const c = { id: uniqueId(name, [...chars(), ...(E.rackCatalog?.reservedFields || []).map(id => ({ id }))]), name, group: (E.def.groups[0] || {}).id, type };
    if (type === 'quantity') Object.assign(c, { min: 0, max: 10, default: 0, unit: 'Stück' }); else Object.assign(c, { display: 'buttons', values: [] });
    chars().push(c); E.openChar = c.id; changed({ rerender: true });
  },
  moveChar: arg => { const [i, d] = arg.split('|').map(Number), j = i + d, list = chars(); if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; changed({ rerender: true }); },
  delChar: async i => {
    const c = chars()[+i], refs = refsTo(c.id);
    if (!(await confirmDialog({ title: `„${esc(c.name)}“ löschen?`, text: `Dabei werden auch entfernt: ${refs.length ? refs.map(esc).join(', ') : 'keine weiteren Verweise'}.`, ok: 'Löschen', danger: true }))) return;
    removeChar(c.id); chars().splice(+i, 1); changed({ rerender: true });
  },
  addValue: async i => {
    const c = chars()[+i]; const name = (await promptDialog({ title: `Neuer Wert für „${c.name}“`, label: 'Name', help: c.display === 'swatches' ? 'z. B. „Rubinrot RAL 3003“ – die RAL-Nummer wird zur ID' : 'z. B. „400 mm“' }) || '').trim(); if (!name) return;
    const ral = /RAL\s*(\d{4})/i.exec(name), plain = /^\s*(\d+)\s*(mm|cm|m)?\s*$/.exec(name);
    const id = ral && !c.values.some(v => v.id === ral[1]) ? ral[1] : plain && !c.values.some(v => v.id === plain[1]) ? plain[1] : uniqueId(name, c.values);
    c.values.push({ id, name, code: id.toUpperCase().slice(0, 6) }); E.openChar = c.id; changed({ rerender: true });
  },
  addAttr: async i => { const c = chars()[+i]; const a = slugify(await promptDialog({ title: 'Weitere Eigenschaft', label: 'Name der Eigenschaft', help: 'Für Zuordnungen im 3D-Modell, z. B. „lock“ für die Verschlussart. Nur Kleinbuchstaben.' }) || '').replace(/-/g, '_'); if (!a) return; for (const v of c.values) v[a] ??= ''; E.openChar = c.id; changed({ rerender: true }); },
  delValue: async arg => {
    const [i, k] = arg.split('|').map(Number), c = chars()[i], v = c.values[k];
    const rows = (main()?.rows || []).filter(r => String(r.v?.[c.id]) === String(v.id)).length;
    if (!(await confirmDialog({ title: `Wert „${esc(v.name)}“ löschen?`, text: `${rows ? `${rows} Zeile(n) der Artikeltabelle mit diesem Wert werden gelöscht. ` : ''}Regeln und Vorlagen werden angepasst.`, ok: 'Löschen', danger: true }))) return;
    removeValue(c.id, v.id); c.values.splice(k, 1); if (String(c.default) === String(v.id)) delete c.default; E.openChar = c.id; changed({ rerender: true });
  },
  setDefault: arg => { const [i, v] = arg.split('|'); chars()[+i].default = v; changed(); },
  toggleChip: (arg, b) => { const [path, v] = arg.split('|'); const list = (getPath(E.def, path) || []).map(String); const on = list.includes(v); setPath(E.def, path, on ? list.filter(x => x !== v) : [...list, v]); b.setAttribute('aria-pressed', String(!on)); changed({ rerender: E.step === 'auswahl' && E.charTab === 'regeln' }); },
  addRule: () => { const c = chars(); E.def.rules.push({ when: [{ c: c[0]?.id || '', in: [] }], then: { c: c[1]?.id || '', only: [] }, message: '' }); E.openFolds.add(`rules.${E.def.rules.length - 1}`); changed({ rerender: true }); },
  foldAll: arg => { const [kind, on] = arg.split('|'); for (const d of $$(kind === 'rules' ? '[data-rule]' : '[data-char]', E.el)) if (!d.hidden) d.open = on === '1'; },
  addCond: i => { E.def.rules[+i].when.push({ c: '', in: [] }); changed({ rerender: true }); },
  toggleRule: (i, b) => { E.def.rules[+i].enabled = b.checked ? undefined : false; changed({ rerender: true }); },
  toggleKey: k => {
    const mp = main(); mp.keys ||= [];
    if (mp.keys.includes(k)) { mp.keys = mp.keys.filter(x => x !== k); for (const r of mp.rows) if (r.v) delete r.v[k]; }
    else { mp.keys.push(k); const d = String(charById(E.def, k).default ?? charById(E.def, k).values[0]?.id); for (const r of mp.rows) { r.v ||= {}; r.v[k] = d; } }
    changed({ rerender: true });
  },
  genRows: () => {
    const mp = main(), keys = mp.keys;
    const d = openDialog({ title: 'Zeilen für alle Kombinationen erzeugen', cls: 'narrow', body: `<p>Es werden alle fehlenden Kombinationen aus ${keys.map(k => `„${esc(charById(E.def, k).name)}“`).join(', ')} angelegt. Vorhandene Zeilen bleiben unverändert.</p>
      <div class="field" style="margin-top:12px"><label for="pat">Muster für die Artikelnummer (optional)</label><input id="pat" placeholder="z. B. ${esc(E.def.numbering.prefix || 'KS')}-${keys.map(k => `{${k}.code}`).join('')}"><div class="help">Platzhalter: ${keys.map(k => `{${k}} (ID), {${k}.code} (Code)`).join(', ')}. Leer lassen und später eintragen ist auch möglich.</div></div>
      <div class="field"><label for="pp">Preis netto für neue Zeilen (optional)</label><input id="pp" inputmode="decimal" placeholder="leer = auf Anfrage"></div>`,
      foot: '<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="ok">Erzeugen</button>' });
    d.$('#ok').onclick = () => {
      const lists = keys.map(k => (charById(E.def, k).values || []).map(v => v.id));
      const total = lists.reduce((n, l) => n * l.length, 1);
      if (total > 5000) { toast(`Das wären ${total.toLocaleString('de-DE')} Zeilen – zu viele. Bitte weniger Merkmale für die Artikelnummer wählen oder Werte zusammenfassen.`, { kind: 'err', ms: 9000 }); return; }
      const have = new Set(mp.rows.map(r => keys.map(k => r.v?.[k]).join('|'))), price = num(d.$('#pp').value), pat = d.$('#pat').value.trim();
      let n = 0;
      const rec = (i, v) => { if (i === keys.length) { const key = keys.map(k => v[k]).join('|'); if (have.has(key)) return; mp.rows.push({ v: { ...v }, sap: pat ? renderTemplate(pat, E.def, v) : '', price: Number.isFinite(price) ? price : null }); n++; return; } for (const x of lists[i]) rec(i + 1, { ...v, [keys[i]]: x }); };
      rec(0, {}); d.close(); toast(`${n} Zeile(n) angelegt.`, { kind: 'ok' }); changed({ rerender: true });
    };
  },
  pasteRows: () => {
    const mp = main(), keys = mp.keys;
    const d = openDialog({ title: 'Aus Excel einfügen', body: `<p>Spalten in dieser Reihenfolge kopieren: ${keys.map(k => `<b>${esc(charById(E.def, k).name)}</b>`).join(', ')}, <b>Artikelnummer</b>, <b>Preis</b> (optional <b>Bezeichnung</b>). Werte dürfen als Name („300 mm“) oder ID („300“) angegeben sein. Vorhandene Zeilen mit gleicher Kombination werden aktualisiert.</p><textarea id="pt" class="input" style="min-height:220px;font-family:ui-monospace,monospace;margin-top:10px" placeholder="Hier einfügen (Strg/Cmd+V)"></textarea><div class="note err" id="pe" hidden>${icon('warn')}<span></span></div>`,
      foot: '<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="ok">Übernehmen</button>' });
    d.$('#ok').onclick = () => {
      const errs = [], lines = d.$('#pt').value.split(/\r?\n/).filter(l => l.trim());
      let added = 0, updated = 0;
      lines.forEach((l, li) => {
        const cols = l.split(/\t|;/).map(s => s.trim());
        const v = {}; for (let k = 0; k < keys.length; k++) { const c = charById(E.def, keys[k]); const hit = (c.values || []).find(x => String(x.id) === cols[k] || String(x.name).toLowerCase() === String(cols[k]).toLowerCase()); if (!hit) { errs.push(`Zeile ${li + 1}: „${cols[k] || ''}“ ist kein Wert von „${c.name}“.`); return; } v[keys[k]] = hit.id; }
        const sap = cols[keys.length] || '', price = num(cols[keys.length + 1] || ''), text = cols[keys.length + 2] || '';
        if (Number.isNaN(price)) { errs.push(`Zeile ${li + 1}: Preis „${cols[keys.length + 1]}“ ist keine Zahl.`); return; }
        const ex = mp.rows.find(r => keys.every(k => String(r.v?.[k]) === String(v[k])));
        if (ex) { Object.assign(ex, { sap, price, ...(text ? { text } : {}) }); updated++; } else { mp.rows.push({ v, sap, price, ...(text ? { text } : {}) }); added++; }
      });
      if (errs.length) { d.$('#pe').hidden = false; $('span', d.$('#pe')).innerHTML = `<b>${errs.length} Zeile(n) nicht übernommen:</b><br>${errs.slice(0, 8).map(esc).join('<br>')}${errs.length > 8 ? '<br>…' : ''}`; }
      if (added || updated) { toast(`${added} neu, ${updated} aktualisiert.`, { kind: 'ok' }); changed({ rerender: !errs.length }); }
      if (!errs.length) d.close();
    };
  },
  bulkPrice: () => {
    const mp = main(), [fc, fv] = (E.tableFilter || '|').split('|');
    const target = mp.rows.filter(r => !fc || String(r.v?.[fc]) === fv);
    const d = openDialog({ title: 'Preise gesammelt setzen', cls: 'narrow', body: `<p>Betrifft ${target.length} Zeile(n)${fc ? ` (Filter: ${esc(charById(E.def, fc).name)} = ${esc(nameOf(charById(E.def, fc), fv))})` : ''}.</p><div class="field" style="margin-top:12px"><label for="bm">Aktion</label><select id="bm"><option value="set">Preis setzen auf</option><option value="add">Preis erhöhen um (€)</option><option value="pct">Preis ändern um (%)</option></select></div><div class="field"><label for="bv">Wert</label><input id="bv" inputmode="decimal"></div>`,
      foot: '<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="ok">Anwenden</button>' });
    d.$('#ok').onclick = () => {
      const x = num(d.$('#bv').value), m = d.$('#bm').value; if (!Number.isFinite(x)) { toast('Bitte eine Zahl eingeben.', { kind: 'err' }); return; }
      for (const r of target) r.price = Math.round((m === 'set' ? x : m === 'add' ? (r.price || 0) + x : (r.price || 0) * (1 + x / 100)) * 100) / 100;
      d.close(); changed({ rerender: true });
    };
  },
  clearRows: async () => { if (await confirmDialog({ title: 'Alle Zeilen löschen?', text: 'Die gesamte Artikeltabelle wird geleert.', ok: 'Löschen', danger: true })) { main().rows = []; changed({ rerender: true }); } },
  addRow: () => { const mp = main(), v = {}; for (const k of mp.keys) v[k] = String(charById(E.def, k).values[0]?.id); mp.rows.push({ v, sap: '', price: null }); changed({ rerender: true }); },
  addExtra: () => { E.def.positions.push({ id: uniqueId('aufpreis', E.def.positions), role: 'option', name: '', group: 'Ausstattung', qty: 1, when: [{ c: '', in: [] }], sap: '', price: null, text: '' }); changed({ rerender: true }); },
  addPreset: async () => { const name = (await promptDialog({ title: 'Neue Vorlage', label: 'Name', help: 'z. B. „Umkleide mit Sitzbank“' }) || '').trim(); if (!name) return; E.def.presets.push({ id: uniqueId(name, E.def.presets), name, description: '', values: {} }); changed({ rerender: true }); },
  runTest: async () => {
    const out = $('#testOut', E.el); out.innerHTML = '<span class="spinner"></span>';
    try {
      if (E.invalid.size) { toast('Bitte zuerst die ungültigen Zahlenfelder korrigieren.', { kind: 'err' }); return; }
      const r = await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/testen`, { method: 'POST', body: { definition: structuredClone(E.def) } });
      out.innerHTML = `<div class="note ${r.ohneArtikel ? 'err' : 'ok'}" style="margin-bottom:12px">${icon(r.ohneArtikel ? 'warn' : 'ok')}<span><b>${r.gesamt - r.ohneArtikel} von ${r.gesamt}</b> zufälligen Auswahlen ergeben einen Artikel. ${r.ohnePreis} ohne vollständigen Preis, ${r.angepasst} wurden durch Regeln/Tabelle angepasst (das ist normal).${r.beispiele.length ? `<br><br><b>Beispiele ohne Artikel</b> (Zeile in Schritt 5 ergänzen oder per Regel verbieten):<br>${r.beispiele.map(esc).join('<br>')}` : ''}</span></div>`;
    } catch (e) { out.innerHTML = `<div class="note err">${icon('warn')}<span>${errHtml(e)}</span></div>`; }
  },
  publish: async () => {
    if (!(await savedStandRequired()) || E.publishing) return;
    E.publishing = true; setOperation(true);
    try { const r = await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/veroeffentlichen`, { method: 'POST', body: { notiz: $('#pubNote', E.el)?.value || '', expectedRevision: E.revision } }); toast(`Version ${r.version} ist veröffentlicht.`, { kind: 'ok', ms: 6000 }); await load(); setupSave(); paint();
      // Automatisch erstelltes Titelbild zeigt danach den veröffentlichten Stand (gewählte Ansichten bleiben)
      if (!E.product.cover || E.product.cover.auto) cover.refreshAuto({ force: true }); }
    catch (e) { if (e.details && e.details.issues) { E.serverIssues = e.details.issues.filter(i => i.step === 'darstellung'); check(); paint(); } fail(e); }
    finally { E.publishing = false; setOperation(false); }
  },
  setStatus: async status => {
    if (status === 'archiviert' && !(await confirmDialog({ title: 'Produkt archivieren?', text: 'Es verschwindet aus dem Konfigurator. Gespeicherte Konfigurationen bleiben erhalten. Es kann wieder hervorgeholt werden.', ok: 'Archivieren', danger: true }))) return;
    if ((E.pending || E.save.state === 'busy') && !(await leaveGuard())) return;
    setOperation(true);
    try { await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/status`, { method: 'POST', body: { status, expectedRevision: E.revision } }); toast('Status geändert.', { kind: 'ok' }); await load(); setupSave(); E.pending = false; E.save = { state: 'ok', at: null, msg: '' }; updateLeaveGuard(); paint(); } catch (e) { fail(e); } finally { setOperation(false); }
  },
  restore: async v => {
    if (!(await confirmDialog({ title: `Version ${v} zur Bearbeitung laden?`, text: 'Ungespeicherte Eingaben werden ersetzt. Der gespeicherte Entwurf bleibt erhalten, bis Sie ausdrücklich „Als Entwurf speichern“ wählen.', ok: 'Version laden' }))) return;
    setOperation(true);
    try { const r = await api(`/api/intern/produkte/${encodeURIComponent(E.id)}/version/${encodeURIComponent(v)}`); E.def = strip(r.definition); ensureShape(E.def); E.invalid.clear(); E.serverIssues = []; changed(); paint(); toast('Version geladen. Änderungen sind noch nicht gespeichert.', { kind: 'ok' }); } catch (e) { fail(e); } finally { setOperation(false); }
  },
  testMove: id => { if (E.preview) E.preview.toggle(id); },
};
function onClick(e) {
  if (e.target.closest('#savedPreview') && E.pending) { e.preventDefault(); toast('Bitte zuerst als Entwurf speichern, um den bearbeiteten Stand im Konfigurator zu sehen.', { kind: 'err' }); return; }
  const b = e.target.closest('[data-act]'); if (!b || !E.el.contains(b)) return;
  if (E.invalid.size && !['testMove', 'saveDraft', 'retrySave', 'deleteDraft', 'retryAssetReport', 'clearPicked', 'previewMode', 'previewWorkspace', 'valueDetails', 'selectAssembly', 'pickGroup', 'pickRule', 'pickMaterial'].includes(b.dataset.act)) { e.preventDefault(); toast('Bitte zuerst die markierten Zahlenfelder korrigieren.', { kind: 'err' }); $('[aria-invalid="true"]', E.el)?.focus(); return; }
  if ((E.upload || E.uploadBatch) && !['testMove', 'retrySave'].includes(b.dataset.act)) { toast('Bitte den laufenden Upload zuerst abschließen oder abbrechen.', { kind: 'err' }); return; }
  if (E.operation || b.disabled || !editorActionAllowed(b.dataset.act, { canEdit: E.canEdit, canPublish: E.canPublish, archived: E.product.status === 'archiviert' }, b.dataset.arg)) return;
  if (b.tagName !== 'INPUT') e.preventDefault();
  const fn = ACT[b.dataset.act]; if (!fn) return;
  Promise.resolve().then(() => fn(b.dataset.arg, b)).catch(fail);
}

/* Verweise auf ein Merkmal finden bzw. entfernen (beim Löschen) */
function refsTo(cid) {
  const out = [];
  const nRules = E.def.rules.filter(r => (r.when || []).some(c => c.c === cid) || (r.then || {}).c === cid).length; if (nRules) out.push(`${nRules} Regel(n)`);
  if ((main()?.keys || []).includes(cid)) out.push('Spalte der Artikeltabelle');
  if (JSON.stringify([E.def.model, E.def.modelAlternatives || {}]).includes(`{${cid}`)) out.push('Zuordnung im 3D-Modell');
  const componentConditions = [E.def.model, ...Object.values(E.def.modelAlternatives || {})].flatMap(m => m.components || []).filter(p => p.when?.some(c => c.c === cid)).length;
  if (componentConditions) out.push(`${componentConditions} Einsatzbedingung(en) von GLB-Bauteilen`);
  if (E.def.presets.some(p => (p.values || {})[cid] !== undefined)) out.push('Werte in Vorlagen');
  return out;
}
function removeChar(cid) {
  E.def.rules = E.def.rules.filter(r => (r.then || {}).c !== cid).map(r => ({ ...r, when: (r.when || []).filter(c => c.c !== cid) })).filter(r => (r.when || []).length);
  for (const p of E.def.positions) { if (p.keys) { p.keys = p.keys.filter(k => k !== cid); for (const r of p.rows || []) if (r.v) delete r.v[cid]; } p.when = (p.when || []).filter(c => c.c !== cid); }
  const models = [E.def.model, ...Object.values(E.def.modelAlternatives || {})];
  for (const root of [...models]) for (const part of root.components || []) { part.when = (part.when || []).filter(c => c.c !== cid); models.push(part.model); }
  for (const m of models) {
    if (m.params) for (const [k, v] of Object.entries(m.params)) if (typeof v === 'string' && v.includes(`{${cid}`)) delete m.params[k];
    if (m.dimensions) for (const [k, v] of Object.entries(m.dimensions)) if (typeof v === 'string' && v.includes(`{${cid}`)) delete m.dimensions[k];
    for (const list of ['nodes', 'materials', 'repetitions']) if (m[list]) m[list] = m[list].filter(x => !JSON.stringify(x).includes(cid));
  }
  for (const p of E.def.presets) if (p.values) delete p.values[cid];
}
function removeValue(cid, vid) {
  const s = String(vid);
  for (const r of E.def.rules) for (const c of [...(r.when || []), r.then || {}]) if (c.c === cid) { for (const k of ['in', 'notIn', 'only', 'not']) if (Array.isArray(c[k])) c[k] = c[k].filter(x => String(x) !== s); if (String(c.set) === s) delete c.set; }
  for (const root of [E.def.model, ...Object.values(E.def.modelAlternatives || {})]) for (const part of root.components || []) for (const condition of part.when || []) if (condition.c === cid && Array.isArray(condition.in)) condition.in = condition.in.filter(v => String(v) !== s);
  for (const p of E.def.positions) if (p.rows) p.rows = p.rows.filter(r => String(r.v?.[cid]) !== s);
  for (const p of E.def.presets) if (p.values && String(p.values[cid]) === s) delete p.values[cid];
}
/* Baukasten-Einstellgrößen aus Merkmalsnamen vorschlagen (Breite → width usw.) */
function suggest() {
  const m = E.def.model, b = builderById(m.builder); if (!b) return 0; m.params ||= {};
  const words = { width: /breite|width/, compWidth: /abteilbreite/, compartments: /abteil(e|anzahl)|anzahl abteile/, height: /h(ö|oe)he/, depth: /tiefe/, bodyColor: /korpus/, doorColor: /t(ü|ue)r/, frontColor: /front|t(ü|ue)r/, base: /unterbau|sockel/, lock: /verschluss|schloss/, shelves: /fachb(ö|oe)den/ };
  let n = 0;
  for (const p of b.params) {
    const re = words[p.id]; if (!re) continue;
    const c = chars().find(x => re.test(String(x.name).toLowerCase()) && !(p.id === 'width' && /abteil/.test(String(x.name).toLowerCase())));
    if (!c) continue;
    const attr = attrsOf(c).find(a => a === p.id || (p.id === 'lock' && a === 'lock'));
    m.params[p.id] = attr ? `{${c.id}.${attr}}` : `{${c.id}}`; n++;
  }
  return n;
}
/* Datei hochladen (Bild oder GLB) mit Fortschritt und verständlichen Fehlern */
function onDrop(event) {
  const zone = event.target.closest('.dropzone');
  if (!zone) return;
  event.preventDefault();
  if (event.type === 'dragleave') { if (!zone.contains(event.relatedTarget)) zone.classList.remove('over'); return; }
  zone.classList.add('over');
  if (event.type !== 'drop') return;
  zone.classList.remove('over');
  const files = [...(event.dataTransfer?.files || [])];
  const input = zone.querySelector('[data-upload]');
  if (input && !input.disabled) handleUploadFiles(files, input).catch(fail);
}
function lockUploadControls(locked) {
  if (locked) for (const field of $$('#stepBody input, #stepBody select, #stepBody textarea, #stepBody button[data-edit]', E.el)) {
    if (!field.disabled) { field.dataset.uploadLocked = '1'; field.disabled = true; }
  }
  else for (const field of $$('[data-upload-locked]', E.el)) { field.disabled = !E.canEdit; delete field.dataset.uploadLocked; }
}
async function handleUploadFiles(files, input) {
  if (!files.length || !E.canEdit || E.upload || E.uploadBatch) return;
  const kind = input.dataset.upload;
  if (kind !== 'components') {
    if (files.length !== 1) { toast('Bitte hier genau eine Datei auswählen. Mehrere GLB-Dateien können Sie unter „GLB-Bauteile & Varianten“ hinzufügen.', { kind: 'err' }); return; }
    await doUpload(files[0], kind, input.dataset.uploadPath || 'model'); return;
  }
  if ((E.def.model.components || []).length + files.length > COMPONENT_LIMIT) { toast(`Höchstens ${COMPONENT_LIMIT} GLB-Bauteile pro Produkt.`, { kind: 'err' }); return; }
  const epoch = editorEpoch; E.uploadBatch = true; E.uploadBatchCancelled = false;
  try { for (const file of files) { if (epoch !== editorEpoch || E.uploadBatchCancelled || !(await doUpload(file, 'component'))) break; } }
  finally { if (epoch === editorEpoch) { E.uploadBatch = false; lockUploadControls(false); updateLeaveGuard(); paintChrome(); } }
}
async function doUpload(file, kind, path = 'model') {
  if (!E.canEdit || E.upload) return;
  const epoch = editorEpoch, rootModel = E.def.model, model = getPath(E.def, path), controller = new AbortController();
  E.upload = controller; app.leaveGuard = leaveGuard;
  const prog = kind === 'bild' ? $('#upProg', E.el) : $('#upProg-' + (kind === 'component' ? 'components' : path.replace(/[^a-z0-9]/gi, '-')), E.el);
  const show = html => { if (prog?.isConnected) { prog.innerHTML = html; const cancel = prog.querySelector('[data-cancel-upload]'); if (cancel) cancel.onclick = () => controller.abort(); } };
  const cancel = '<button class="btn ghost sm" type="button" data-cancel-upload>Abbrechen</button>';
  lockUploadControls(true);
  try {
    show(`<div class="note" role="status" style="margin-top:10px">${icon('upload')}<span>${esc(file.name)}: Lädt hoch … <b id="pc">0 %</b></span>${cancel}</div>`);
    const result = await uploadFile(file, { produkt: E.id, kind: kind === 'component' ? 'modell' : kind, signal: controller.signal, onProgress: p => { const el = prog?.querySelector('#pc'); if (el) el.textContent = Math.round(p * 100) + ' %'; }, onPhase: phase => phase === 'verarbeiten' && show(`<div class="note" role="status" style="margin-top:10px"><span class="spinner"></span><span>Wird geprüft und optimiert … Bei großen Modellen kann dies einige Minuten dauern.</span>${cancel}</div>`) });
    if (epoch !== editorEpoch || controller.signal.aborted || E.def.model !== rootModel || (kind === 'modell' && getPath(E.def, path) !== model)) return;
    const item = result.item;
    if (kind === 'bild') { E.def.images.push(item.url); toast(result.vorhanden ? 'Das vorhandene Bild wurde wiederverwendet.' : 'Bild hochgeladen.', { kind: 'ok' }); }
    else {
      if (kind === 'component') componentFromAsset(item); else assignGlb(model, item); toast('Modell geprüft und optimiert. Web- und Ultra-Variante sind verfügbar.', { kind: 'ok' });
    }
    changed({ rerender: true }); return true;
  } catch (error) {
    if (epoch !== editorEpoch) return;
    show(controller.signal.aborted ? '<div class="note" role="status" style="margin-top:10px">Upload abgebrochen. Die bisherige Darstellung bleibt erhalten.</div>' : `<div class="note err" role="alert" style="margin-top:10px">${icon('warn')}<span>${errHtml(error)}</span></div>`);
  } finally {
    if (epoch === editorEpoch) { E.upload = null; if (!E.uploadBatch) lockUploadControls(false); updateLeaveGuard(); paintChrome(); }
  }
}

/* ---------------------------------------------------------------------
   12. 3D-Vorschau
   --------------------------------------------------------------------- */
let pvTimer = 0, pvGen = 0;
const schedulePreview = () => { clearTimeout(pvTimer); pvTimer = setTimeout(updatePreview, 300); };
async function initPreview() {
  const frame = $('#customerPreview', E.el);
  if (frame) {
    E.customerPreview = connectEditorPreview({ frame, read: () => previewDefinition(), readValues: () => E.testValues || null, onStatus: (status, message) => {
      const el = $('#customerPreviewStatus', E.el); if (!el) return;
      el.textContent = status === 'error' ? (message || 'Kundenansicht nicht verfügbar. Bitte Vorschau erneut öffnen.') : status === 'loading' ? 'Kundenansicht wird geladen …' : status === 'updating' ? 'Entwurf wird aktualisiert …' : 'Ziehen zum Drehen · Animationen direkt am Modell oder unter „Szene anpassen“. ';
    } });
    return;
  }
  const host = $('#pv', E.el); if (!host || !['builder', 'glb', 'rack'].includes(E.def.model.type)) return;
  const gen = ++pvGen;
  try {
    const [{ Stage, disposeOwned }, mod, THREE] = await Promise.all([import('../stage.js'), import('../builders/index.js'),import('three')]);
    if (gen !== pvGen || !host.isConnected) return;
    E.buildModel = mod.buildModel; E.disposeModel = disposeOwned; E.preview = new Stage(host, { quality: 'standard' }); E.preview.controls.enableZoom = true; E.THREE = THREE;
    if (E.previewWorkspace === 'ziehen') {
      // Ziehen: eigenes Werkzeug statt Bauteil-Auswahl (editor-ziehen.js)
      const { createDragEditor } = await import('./editor-ziehen.js');
      if (gen !== pvGen) return;
      E.drag = createDragEditor({ THREE, stage: E.preview, host, E, step: E.step,
        setZone: (i, a, b) => steps.setZone(i, a, b),
        commit: () => changed({ rerender: true }),
        testValue: (cid, value) => { E.testValues = { ...(E.testValues || {}), [cid]: value }; const f = $(`[data-test-char="${CSS.escape(cid)}"]`, E.el); if (f) f.value = String(value); schedulePreview(); },
        // Eintrag im Formular aufklappen, ohne die Seite zu verschieben (sonst springt das 3D-Fenster beim Ziehen weg)
        openInsert: i => { const d = $(`[data-fold="model.inserts.${i}"]`, E.el); if (d && !d.open) d.open = true; } });
    } else E.unbindPicking = bindPreviewPicking(E.preview.renderer.domElement,e=>onPreviewPick(e));
    await updatePreview(true);
    if (E.previewView && E.preview) { E.preview.camera.position.fromArray(E.previewView.position); E.preview.controls.target.fromArray(E.previewView.target); E.preview.userMoved = true; E.preview.controls.update(); E.preview.invalidate(); }
    paintPickState();
  } catch (e) { host.innerHTML = `<div style="padding:20px" class="muted">3D-Vorschau nicht verfügbar: ${esc(e.message)}. Die Grafikkarte oder der Browser unterstützt WebGL eventuell nicht.</div>`; }
}
async function updatePreview(first) {
  if (E.customerPreview) { E.customerPreview.update(); return; }
  if (!E.preview || !E.buildModel) return;
  const stage = E.preview, dispose = E.disposeModel, gen = ++pvGen;
  try {
    const def = E.previewWorkspace === 'ziehen' ? (E.step === 'darstellung' ? steps.baseDefinition() : previewDefinition(true)) : previewDefinition(false), ev = isRack() ? { values: {} } : evaluate(def, E.testValues || {});
    if (def.model.type === 'glb' && !def.model.url && !def.model.components?.length) return;
    const g = await E.buildModel(def, ev.values);
    if (gen !== pvGen || stage !== E.preview) { if (g) dispose?.(g); return; }
    clearPickHighlights();
    if (g) stage.setModel(g, { keepView: !first });
    if (g) E.drag?.refresh(g);
    if (E.isolated && E.isolated.model !== stage.model) E.isolated = null;   // altes Modell ist ersetzt
    if (E.pendingPivot) { const p = E.pendingPivot; E.pendingPivot = null; if (!applyPivotPreset(p.path, p.index, p.kind)) toast('Drehpunkt konnte nicht berechnet werden: Der Bewegung ist noch kein Bauteil zugeordnet.', { kind: 'err' }); }
    refreshNodeChoices();
    paintPickState();
    const tools = $('#pvTools', E.el), expanded = new Set(tools ? [...tools.querySelectorAll('details[data-assembly][open]')].map(el => el.dataset.assembly) : []);
    if (tools) tools.innerHTML = animationSections(Object.entries(stage.anims || {}).map(([id, a]) => ({ ...a, id }))).map(s => {
      const buttons = s.items.map(a => `<button class="btn ghost sm" data-act="testMove" data-arg="${esc(a.id)}">${esc(a.label || a.id)} testen</button>`).join('');
      return s.id ? `<details class="preview-animation-group" data-assembly="${esc(s.id)}" ${expanded.has(s.id) ? 'open' : ''}><summary>${esc(s.label)}</summary><div class="toolbar">${buttons}</div></details>` : buttons;
    }).join('');
  } catch (e) { if (gen === pvGen) toast('Vorschau: ' + e.message, { kind: 'err' }); }
}
function clearPickHighlights() {
  for (const helper of E.pickHighlights || []) { helper.removeFromParent(); helper.geometry.dispose(); helper.material.dispose(); }
  E.pickHighlights = [];
}
function paintPickState() {
  const state = E.pickState; if (!state) return;
  if ((state.mode !== 'none' || E.selectedAssembly) && E.previewWorkspace !== 'edit') { E.previewWorkspace = 'edit'; paintStep(); return; }
  for (const b of $$('[data-act="previewMode"]',E.el)) b.setAttribute('aria-pressed',String(b.dataset.arg === state.mode));
  const label = $('#pvSelection',E.el);
  if (label) label.textContent = state.mode === 'material' ? 'Material am Modell anklicken.' : state.items.length ? `${state.items.length} Bauteil(e): ${state.items.map(i=>i.label || i.name || i.ref).join(', ')}${state.target ? ' – Auswahl ersetzt die Bauteilauswahl der gewählten Regel.' : ''}` : state.mode === 'groups' ? 'Eine Fläche anklicken, anschließend die gewünschte Baugruppe im Modellbaum wählen.' : state.mode === 'nodes' ? 'Bauteile anklicken. Ein weiterer Klick entfernt sie aus der Auswahl.' : 'Ziehen zum Drehen, Mausrad zum Zoomen.';
  if (label && state.mode === 'button') label.textContent = 'Auf eine Fläche des gewählten Button-Ziels klicken. Die Position bleibt lokal an diesem Ziel verankert.';
  if (label && state.mode === 'pivot') label.textContent = 'Nur dieses Bauteil wird gezeigt. Auf den Drehpunkt klicken – Kanten und Mitte rasten ein. Abbrechen: „Ansehen“ oder anderen Modus wählen.';
  if (label && E.selectedAssembly && state.mode === 'none') label.textContent = 'Gewählte Baugruppe: ' + (getPath(E.def, E.selectedAssembly.path)?.assemblies?.find(g => g.id === E.selectedAssembly.id)?.label || E.selectedAssembly.id);
  const groupChoices = $('#pvGroups',E.el); if (groupChoices) groupChoices.innerHTML = state.mode === 'groups' && E.groupHit ? E.groupHit.assemblies.map(g => btn('selectAssembly', `${E.groupHit.path}|${g.id}`, 'Baugruppe: ' + esc(g.label), 'ghost sm')).join('') + E.groupHit.ancestors.filter(n=>n.kind === 'group').map(n=>btn('pickGroup',n.ref,esc(n.label || n.name),'ghost sm')).join('') || '<span class="small">Diese Fläche gehört zu keiner CAD-Baugruppe.</span>' : '';
  const actions = $('#pvSelectionActions', E.el); if (actions) { actions.hidden = !state.items.length && !E.selectedAssembly; for (const button of actions.querySelectorAll('[data-act]')) button.hidden = button.dataset.act === 'selectedAssemblyButton' ? !E.selectedAssembly : button.dataset.act !== 'clearPicked' && !state.items.length; }
  clearPickHighlights();
  const stage = E.preview; if (!stage?.model || !E.THREE) return;
  if (state.mode === 'pivot') { const joint = motionJoint(state.target.path, state.target.index); if (joint) { isolatePart(joint); if (joint.userData.rest) pivotMarker(joint, state.target.index, state.target.path); } }
  else if (E.isolated) restoreIsolation();
  stage.model.traverseVisible(o=>{if (!o.isMesh) return; const id = selectionIdentity(o); if (state.items.some(i=>i.path===id.path && id.ancestors.some(a=>refContains(i.ref,a.ref))) || E.selectedAssembly?.path === id.path && id.assemblies.some(g => g.id === E.selectedAssembly.id)) {const helper = new E.THREE.BoxHelper(o,0x00a5df); helper.material.depthTest = false; helper.renderOrder = 1000; stage.scene.add(helper); E.pickHighlights.push(helper);}});
  stage.invalidate();
}
/* ---------- Drehpunkt am Modell setzen (Schnellwahl oder Klick im 3D) ----------
   Rechnet im selben Bezugsrahmen wie die Bewegung (Bauteil bzw. Baugruppe in Ruhelage), Ergebnis in Millimetern. */
const PIVOT_PRESETS = [['mitte', 'Mitte'], ['links', 'Kante links'], ['rechts', 'Kante rechts'], ['oben', 'Kante oben'], ['unten', 'Kante unten']];
function motionJoint(path, index) {
  const m = getPath(E.def, path)?.movements?.[index], root = E.preview?.model; if (!m || !root) return null;
  let wrap = null; root.traverse(o => { if (!wrap && o.userData.modelPath === path) wrap = o; });
  // Nur im eigenen Modell suchen (darin montierte Komponenten haben eigene Bewegungen gleicher Kennung)
  let joint = null;
  const visit = o => { if (joint || (o !== wrap && o.userData.componentRoot)) return; const a = o.userData.pick?.kind === 'motion' && o.userData.pick.anim; if (a && (a === m.id || a.endsWith(':' + m.id))) { joint = o; return; } o.children.forEach(visit); };
  if (wrap) visit(wrap);
  return joint;
}
function frameLocal(joint, world) {
  const r = joint.userData.rest, p = joint.worldToLocal(world.clone()).multiply(joint.scale);
  return p.applyQuaternion(r.quaternion).add(r.position);
}
function partBox(joint) {
  const T = E.THREE, box = new T.Box3(), v = new T.Vector3();
  joint.updateWorldMatrix(true, true);
  joint.traverseVisible(o => { if (!o.isMesh) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) box.expandByPoint(frameLocal(joint, v.set(x, y, z).applyMatrix4(o.matrixWorld))); });
  return box;
}
// Klickpunkt an Kanten, Flächen und Mitte einrasten (6 % der Bauteilgröße je Achse)
function snapPivot(L, box) {
  const out = L.clone(), size = box.getSize(new E.THREE.Vector3()), c = box.getCenter(new E.THREE.Vector3());
  for (const k of ['x', 'y', 'z']) { const tol = Math.max(size[k] * .06, 1e-4); if (Math.abs(L[k] - box.min[k]) < tol) out[k] = box.min[k]; else if (Math.abs(L[k] - box.max[k]) < tol) out[k] = box.max[k]; else if (Math.abs(L[k] - c[k]) < tol) out[k] = c[k]; }
  return out;
}
function setPivot(path, index, L, label) {
  const model = getPath(E.def, path), m = model.movements[index], s = Number(model.scale) || 1;
  m.pivot = L.toArray().map(v => Math.round(v * 1000 * s * 10) / 10);
  E.openFolds.add(`${path}.movements.${index}`);
  changed({ rerender: true });
  toast(`Drehpunkt ${label}: ${m.pivot.map(v => v.toLocaleString('de-DE')).join(' / ')} mm${m.axis ? ` · Achse ${m.axis.toUpperCase()}` : ''}. Mit „testen“ in der Vorschau prüfen.`, { kind: 'ok' });
}
function applyPivotPreset(path, index, kind) {
  const joint = motionJoint(path, index); if (!joint?.userData.rest) return false;
  const b = partBox(joint); if (b.isEmpty()) return false;
  const T = E.THREE, c = b.getCenter(new T.Vector3()), m = getPath(E.def, path).movements[index];
  // „links/oben/vorne“ wie der Kunde es sieht: lokale Achsen des Bewegungsrahmens den Weltachsen des fertig
  // ausgerichteten Modells zuordnen (CAD-Knoten können gedreht sein, Modelle mit Z oben exportiert)
  joint.parent.updateWorldMatrix(true, false);
  const q = joint.parent.getWorldQuaternion(new T.Quaternion()), used = new Set();
  const local = { x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 1, 0), z: new T.Vector3(0, 0, 1) };
  const along = world => { let best = null; for (const k of ['x', 'y', 'z']) { if (used.has(k)) continue; const d = local[k].clone().applyQuaternion(q).dot(world); if (!best || Math.abs(d) > Math.abs(best.d)) best = { k, d }; } used.add(best.k); return { k: best.k, sign: Math.sign(best.d) || 1 }; };
  const up = along(new T.Vector3(0, 1, 0)), right = along(new T.Vector3(1, 0, 0)), front = along(new T.Vector3(0, 0, 1));
  const end = (a, positive) => (positive === a.sign > 0 ? b.max[a.k] : b.min[a.k]);
  const L = c.clone(); if (kind !== 'mitte') L[front.k] = end(front, true);   // Kanten an der Vorderseite (Scharnierseite)
  if (kind === 'links') L[right.k] = end(right, false); else if (kind === 'rechts') L[right.k] = end(right, true);
  else if (kind === 'oben') L[up.k] = end(up, true); else if (kind === 'unten') L[up.k] = end(up, false);
  else if (kind !== 'mitte') return false;
  // Türen drehen um die senkrechte Kante, Klappen um die waagrechte – Achse im Bewegungsrahmen
  if (kind === 'links' || kind === 'rechts') m.axis = up.k; else if (kind === 'oben' || kind === 'unten') m.axis = right.k;
  setPivot(path, index, L, (PIVOT_PRESETS.find(p => p[0] === kind) || [])[1] || '');
  return true;
}
// Einzelansicht: nur das bewegte Teil zeigen und heranholen, bis der Drehpunkt gesetzt oder abgebrochen ist
function isolatePart(joint) {
  const stage = E.preview; if (!stage?.model) return;
  if (E.isolated?.joint === joint && E.isolated.model === stage.model) return;
  restoreIsolation();
  const hidden = []; stage.model.traverse(o => { if (!o.isMesh || !o.visible) return; let inside = false; for (let p = o; p; p = p.parent) if (p === joint) { inside = true; break; } if (!inside) { o.visible = false; hidden.push(o); } });
  const box = new E.THREE.Box3().setFromObject(joint), c = box.getCenter(new E.THREE.Vector3()), r = Math.max(box.getSize(new E.THREE.Vector3()).length(), .05);
  const dir = stage.camera.position.clone().sub(stage.controls.target).normalize();
  E.isolated = { joint, model: stage.model, hidden, view: { position: stage.camera.position.clone(), target: stage.controls.target.clone() } };
  // ganz im Bild: Abstand aus Bauteil-Diagonale und Bildwinkel (mit etwas Rand)
  const fov = E.THREE.MathUtils.degToRad(stage.camera.fov), dist = r / (2 * Math.tan(fov / 2)) * 1.15 / Math.min(1, stage.camera.aspect);
  stage.flyTo(c.clone().addScaledVector(dir, dist), c, 500);
}
function restoreIsolation({ instant = false } = {}) {
  const iso = E.isolated; if (!iso) return; E.isolated = null;
  for (const o of iso.hidden) o.visible = true;
  if (E.preview && iso.model === E.preview.model) {
    // sofort, wenn gleich neu gezeichnet wird – sonst würde der nahe Ausschnitt als Ansicht übernommen
    if (instant) { E.preview.flight = null; E.preview.camera.position.copy(iso.view.position); E.preview.controls.target.copy(iso.view.target); E.preview.controls.update(); }
    else E.preview.flyTo(iso.view.position, iso.view.target, 500);
  }
  E.preview?.invalidate();
}
function pivotMarker(joint, index, path) {
  const m = getPath(E.def, path).movements[index], s = Number(getPath(E.def, path).scale) || 1;
  const local = new E.THREE.Vector3(...(m.pivot || [0, 0, 0])).multiplyScalar(.001 / s);
  // Ruhelage-Rahmen → Welt: Elternrahmen der Bewegung
  const world = joint.parent.localToWorld(local.clone());
  const size = new E.THREE.Box3().setFromObject(joint).getSize(new E.THREE.Vector3()).length();
  const dot = new E.THREE.Mesh(new E.THREE.SphereGeometry(Math.max(size * .012, .004), 16, 12), new E.THREE.MeshBasicMaterial({ color: 0xe5484d, depthTest: false }));
  dot.renderOrder = 10; dot.position.copy(E.preview.model.worldToLocal(world)); E.preview.model.add(dot); E.pickHighlights.push(dot);
}

function onPreviewPick(e) {
  const state = E.pickState, stage = E.preview; if (!E.canEdit || !stage || state.mode === 'none') return;
  const hit = pickPreview(E.THREE,stage.model,stage.camera,stage.renderer.domElement.getBoundingClientRect(),e.clientX,e.clientY); if (!hit) return;
  if (state.mode === 'pivot') {
    const joint = motionJoint(state.target.path, state.target.index); if (!joint?.userData.rest) { toast('Die Bewegung ist in der Vorschau noch nicht aufgebaut. Bitte Bauteil oder Baugruppe zuerst wählen.'); return; }
    const L = snapPivot(frameLocal(joint, new E.THREE.Vector3(...hit.point)), partBox(joint));
    const { path, index } = state.target; E.pickState = { mode: 'none', items: [], target: null };
    restoreIsolation({ instant: true }); setPivot(path, index, L, 'gesetzt'); return;
  }
  if (state.target && state.target.path !== hit.path) { toast('Bitte ein Bauteil aus der zugehörigen GLB-Datei auswählen.'); return; }
  if (state.mode === 'button') {
    const model = getPath(E.def, hit.path), b = model.buttons[state.target.index];
    let target = null;
    for (let p = hit.object; p; p = p.parent) if (b.assembly ? p.userData.sourceAssemblyId === b.assembly : b.ref ? p.userData.sourceNodeRef === b.ref : (p.userData.sourceNodeName || p.name) === b.name) { target = p; break; }
    if (!target) { toast('Bitte eine Fläche des Bauteils oder der Baugruppe anklicken, an der dieser Button befestigt ist.'); return; }
    target.updateWorldMatrix(true, false);
    b.position = target.worldToLocal(new E.THREE.Vector3(...hit.point)).multiplyScalar(1000 * (Number(model.scale) || 1)).toArray().map(v => Math.round(v * 1000) / 1000);
    state.mode = 'none'; state.target = null; changed({ rerender: true }); return;
  }
  if (state.mode === 'material') {
    if (!hit.material) { toast('Das getroffene Material hat keinen Namen. Bitte im CAD-Modell einen Namen vergeben.'); return; }
    const model = getPath(E.def,hit.path); model.materials ||= [];
    let index = state.target?.index ?? model.materials.findIndex(m=>m.name === hit.material && m.nodeRef === hit.ref);
    if (index < 0) { index = model.materials.length; model.materials.push({name:hit.material,nodeRef:hit.ref,colorFrom:''}); }
    else { model.materials[index].name = hit.material; model.materials[index].nodeRef = hit.ref; }
    showModelTab(hit.path, 'oberflaechen'); E.openFolds.add(`${hit.path}.materials.${index}`);
    state.mode = 'none'; state.target = null;
    changed({rerender:true});
    setTimeout(()=>{ const input = $$('[data-path]',E.el).find(x=>x.dataset.path===`${hit.path}.materials.${index}.name`); input?.scrollIntoView({block:'center',behavior:'smooth'}); input?.focus({preventScroll:true}); },0);
    toast(`Material „${hit.material}“ ausgewählt.`); return;
  }
  if (!hit.ref) { toast('Dieses Teil hat keine auswählbare Position im CAD-Modellbaum.'); return; }
  if (state.mode === 'groups') { E.groupHit = hit; paintPickState(); return; }
  togglePickedNode({path:hit.path,ref:hit.ref,name:hit.name,label:hit.label});
}
function togglePickedNode(hit) {
  const state = E.pickState;
  if (state.items.length && state.items[0].path !== hit.path) { toast('Eine gemeinsame Regel gilt für Bauteile derselben GLB-Datei.'); return; }
  const i = state.items.findIndex(item=>item.path===hit.path && item.ref===hit.ref);
  if (i < 0) state.items.push(hit); else state.items.splice(i,1);
  paintPickState();
}
function disposePreview() { E.drag?.dispose(); E.drag = null; E.isolated = null; E.customerPreview?.dispose(); E.customerPreview = null; E.unbindPicking?.(); E.unbindPicking = null; clearPickHighlights(); if (E.preview) E.previewView = {position:E.preview.camera.position.toArray(),target:E.preview.controls.target.toArray()}; ++pvGen; clearTimeout(pvTimer); if (E.preview) { try { E.preview.dispose(); } catch { /* egal */ } E.preview = null; } }
/* Schritte „Grundprodukt“ und „Einbauten“ (eigenes Modul) mit den Helfern dieses Assistenten */
const steps = createProductSteps({ E, card, fld, sel, btn, esc, icon, itemFold, chips, changed, paintStep, toast, glbCards: () => glbCards(), assetReport: assetReportFor, attrsOf, uniqueId, getPath, setPath });
Object.assign(ACT, steps.actions);
const variants = createVariantsStep({ E, card, btn, esc, icon, changed, toast, paintStep, frontless: () => previewDefinition(true), measure: () => steps.measure() });
Object.assign(ACT, variants.actions);
export { fmtEUR, relTime, combinationCount, valueOf };
