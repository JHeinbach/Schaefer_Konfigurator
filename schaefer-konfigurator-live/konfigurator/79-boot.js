/* =====================================================================
   START – Ereignisse, Tastatur, Ansichten, Initialisierung
   (Ablauf wie Rack-Konfigurator; Produkt, Konto und Speicher kommen
   von der Plattform: /api/produkt, /api/auth, /api/meine/…)
   Aufruf: /konfigurator?p=<produkt>[&vorlage=<id>][&vorgang=<K26-…>][&nr=<Endproduktnummer>][&entwurf=1][#cfg=<Code>]
   ---------------------------------------------------------------------
   Inhalt
     1. Ansichten (Konfigurator, Produktübersicht, Meine Konfigurationen)
     2. Qualitätsstufe setzen
     3. Konfiguration starten
     4. Klick-Aktionen (ACTIONS + ACTIONS_EXTRA) mit Sicherheitsnetz für Fehler
     5. Tastatur und 3D-Klicks
     6. Hinweisleisten (Entwurf, geteilte Konfiguration, Bearbeitung im Auftrag)
     7. Start: Sitzung, Katalog, Produkt (aus dem Link, sonst zuletzt geöffnet bzw. erstes der Übersicht – immer
        direkt in den Konfigurator), gespeicherte Konfiguration, Link, Nummer, Vorlage
   ===================================================================== */
const QS = new URLSearchParams(location.search);
/* ---------- Telefon: schwebende 3D-Ansicht und Großansicht ----------
   Unter 920 px Breite löst sich die Bühne beim Scrollen in die Ausstattung als kleines Fenster.
   Großansicht ersetzt auf dem iPhone den dort fehlenden Vollbildmodus für Elemente. */
const StageFloat = createStageFloat({
  wrap: $('#stageWrap'), col: $('.stage-col'), panel: $('#panel'), tab: $('#floatTab'), ctl: $('#floatCtl'), close: $('#stageClose'), stage: $('#stage'), shadow: $('.stage-shadow'),
  allowed: () => App.view === 'config' && !!P.def && !(Shell.summary && Shell.summary.isOpen),
  // haftet die Fortschrittslinie unter der Konfigurationsleiste, dockt das Fenster darunter an
  topInset: () => { const p = $('.sprog.stuck'), c = p && p.offsetParent ? p : $('#cbar'); return c && c.offsetParent ? Math.max(0, c.getBoundingClientRect().bottom) : 0; },
  // Ausschnitt des Fensters: weicher Kamera-Zoom im Bildschirmtakt, die Leinwand bleibt unverändert
  setZoom: (z, ms) => Stage.setViewZoom(z, ms),
  onChange(st) {
    // Im Fenster und in der Großansicht dreht ein Finger in alle Richtungen; angedockt scrollt senkrechtes Wischen die Seite
    Stage.controls.touchScroll = st === 'docked';
    Shell.views.dismissHint?.();
    if (st === 'full') {
      if (Shell.views.mode !== '3d') Shell.views.setMode('3d');
      // Großansicht noch unsichtbar: neue Größe übernehmen und die Ansicht sofort fürs Hochformat einpassen
      Stage.resize(); Stage.applyShot(Shell.views.current, { dur: 0, keepDoors: true });   // Türen bleiben, wie der Kunde sie gestellt hat
    }
  },
});
/* ---------- Titelbild für die Produktübersicht (nur Mitarbeiter-Vorschau) ----------
   Aktuelle Ansicht – Blickwinkel, Auswahl und Türstellung – freigestellt gerendert. Zuschnitt und Format
   übernimmt editor-preview.js, damit alle Kacheln der Übersicht gleich wirken. */
// Erst aufnehmen, wenn das Modell fertig aufgebaut ist; automatisch = Standardansicht, gewählt = aktueller
// Blickwinkel – beide passend eingerahmt, damit in der Übersicht nichts abgeschnitten oder winzig ist.
const captureCover = async ({ view = 'hero' } = {}) => {
  for (let i = 0; i < 300 && (App.building || !Stage.contentBox || Stage.contentBox.isEmpty()); i++) await new Promise(r => setTimeout(r, 100));
  await new Promise(r => setTimeout(r, 250));
  const opts = view === 'current' ? { framing: 'current' } : { pose: Stage.shotPose('hero', 4 / 3) || undefined, framing: 'current' };
  return Stage.renderBlob(2000, 1500, { transparent: true, samples: 32, ...opts });
};
function showView(v) {
  if (v === 'config' && !P.def) v = 'catalog';
  // Produkte wählen: mit geladenem Produkt als Einblendung über dem Konfigurator, sonst als Seite (kein Produkt veröffentlicht)
  if (v === 'catalog' && P.def) { Shell.drawer.open(); return; }
  App.view = v;
  document.body.classList.toggle('no-product', !P.def);
  document.body.classList.toggle('paged', v !== 'config');
  // Wo bin ich? Kopfzeile markiert den aktuellen Bereich
  $$('.gh-r [data-go]').forEach(b => b.toggleAttribute('aria-current', b.dataset.go === v));
  $('#catalogPage').classList.toggle('on', v === 'catalog');
  $('#projectsPage').classList.toggle('on', v === 'projects');
  if (v !== 'config' && Shell.summary.isOpen) Shell.summary.close();
  Stage.pause(v !== 'config');
  if (v === 'catalog') renderCatalog();
  if (v === 'projects') renderProjects();
  if (v === 'config') Stage.resize();
  window.scrollTo({ top: 0, behavior: 'instant' });
  StageFloat.check();
  Motion.enter(v);
  document.title = (v === 'config' && DEF ? `${DEF.name} konfigurieren` : { config: 'Konfigurator', catalog: 'Produkte', projects: 'Meine Konfigurationen' }[v]) + ' – SCHÄFER';
}
const QUAL = { standard: 'Standard', high: 'Hoch', ultra: 'Ultra' };
function setQuality(q) {
  GFX.quality.level = q; LS.set('skp-quality', q);
  Stage.applyQuality(); scheduleBuild(false); Shell.views.invalidateKey();
  toast(`Darstellungsqualität: ${QUAL[q]}${q === 'standard' ? ' – für ältere Grafikkarten' : q === 'ultra' ? ' – maximale Detailtiefe' : ''}`);
}

/* ---------- Konfiguration starten (Produkt geladen) ---------- */
function startWith(values, { name = '', saved = null, begonnenKey = crypto.randomUUID() } = {}) {
  App.begonnenKey = begonnenKey;
  Shell.views.resetGuidance(); Shell.spy.reset();
  App.hist = []; App.fut = []; App.saved = saved; App.preset = null;
  $('#projName').value = name;
  applyState(normalize(values || {}), { fit: true });
  setSaveState('saved');
}
function presetById(id) { return (DEF.presets || []).find(p => p.id === id) || null; }

/* ---------- Klick-Aktionen (Delegation) ---------- */
const ACTIONS = {
  preset: id => { const p = presetById(id); if (!p) return; Shell.views.suggest('hero', { animate: false }); App.preset = p.id; set(() => Shell.presetState(p), { quiet: true, pinned: Object.keys(p.values || {}), focusView: 'hero' }); toast(`Vorlage „${p.name}“ geladen`, { undo: true }); },
  num: arg => { const [k, d] = arg.split('|'); const ch = charById(k); if (!ch) return; const st = App.ev.state[k] || {}; const min = st.min ?? ch.min ?? 0, max = st.max ?? ch.max ?? 99; const v = Math.max(min, Math.min(max, Number(App.state[k] || 0) + Number(d))); set({ [k]: v }); },
  checks: () => openChecks(),
  close: () => closeOverlays(),
  export: k => doExport(k),
  request: () => openRequest(),
  undo: () => undo(),
  qual: q => { closeOverlays(); setQuality(q); },
  pwFilter: c => { pwFilter = c || ''; renderCatalog(); },
  feasApply: () => { const n = App.feasNext; closeOverlays(); if (n) { set(() => clone(n), { quiet: true }); toast('Konfiguration angepasst', { undo: true }); } },
  gross: () => { App.ui.gross = !App.ui.gross; LS.set('skp-gross', App.ui.gross ? '1' : '0'); renderAll(); },
  toSummary: () => $('#pSum').scrollIntoView({ behavior: 'smooth', block: 'start' }),
  feasPick: arg => { const [gi, oi] = arg.split('|').map(Number), g = (App.feasAlts || [])[gi], o = g && g.opts[oi]; if (!o || !App.feasCtx) return; const sc = $('#feasFly .fly-b').scrollTop; openFeas(App.feasCtx.patch, o.n, App.feasCtx.label); $('#feasFly .fly-b').scrollTop = sc; },
  infoImg: i => { const m = (App.infoImgs || [])[+i]; if (!m) return; const box = $('#isMain'); box.classList.toggle('cut', !!m.cut); box.innerHTML = infoMedia(m); Previews.observe(box); $$('#infoSheet .is-th button').forEach((b, k) => b.setAttribute('aria-selected', k === +i)); },
  infoTake: spec => { const i = spec.indexOf(':'), k = spec.slice(0, i), raw = spec.slice(i + 1); closeOverlays(); trySet({ [k]: raw }, infoData(k, raw).t); },
  reloadApp: () => { if (persistDraft()) location.reload(); else toast('Bitte Ihre Auswahl zuerst über Teilen oder als Datei sichern. Der Browser konnte sie nicht zwischenspeichern.', { kind: 'err', ms: 12000 }); },
  // Konto und Speichern (Plattform)
  account: () => openAccountMenu($('#accBtn')),
  login: () => { closeOverlays(); openLogin(); },
  logout: () => logout(),
  pwChange: () => { closeOverlays(); openPwChange(false); },
  saveNow: async () => { const it = await saveNow(); if (it) toast(`Gespeichert in „Meine Konfigurationen“ (${it.id})`, { action: { act: 'goProjects', t: 'Anzeigen' } }); },
  goProjects: () => showView('projects'),
  sumQty: d => setQty((App.ui.qty || 1) + Number(d)),
  openIntern: id => { location.href = `/intern/konfigurationen/${encodeURIComponent(id)}`; },
  openCfg: async id => {
    const it = await openSavedConfig(id); if (!it) return;
    App.ui.qty = it.quantity || 1;
    startWith(it.values || {}, { name: it.title || '', saved: { id: it.id, status: it.status, revision: it.revision, staff: isStaff(), qty: it.quantity || 1, title: it.title || DEF.name, dirtyFrom: JSON.stringify(normalize(it.values || {})) } });
    history.replaceState(null, '', `/konfigurator?p=${encodeURIComponent(P.id)}&vorgang=${encodeURIComponent(it.id)}`);
    showView('config'); toast(`„${it.title || it.id}“ geöffnet`);
  },
  copyCfg: async id => { await API.call(`/api/meine/konfigurationen/${encodeURIComponent(id)}/kopieren`, { method: 'POST' }); toast('Kopie angelegt'); renderProjects(); refreshProjCount(); },
  submitCfg: async id => { await API.call(`/api/meine/konfigurationen/${encodeURIComponent(id)}/uebermitteln`, { method: 'POST', body: {} }); toast('An SCHÄFER übermittelt'); if (App.saved && App.saved.id === id) App.saved.status = 'uebermittelt'; renderProjects(); },
  delCfg: id => {
    $('#modal').innerHTML = `<div class="dh"><div><h2>Konfiguration löschen?</h2><p>Der Entwurf ${esc(id)} wird aus „Meine Konfigurationen“ entfernt.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div><div class="df"><button class="btn ghost" data-act="close">Abbrechen</button><button class="btn dark" data-act="delCfgOk" data-arg="${esc(id)}">${icon('trash', 's')} Löschen</button></div>`;
    openModal();
  },
  delCfgOk: async id => { closeOverlays(); await API.call(`/api/meine/konfigurationen/${encodeURIComponent(id)}`, { method: 'DELETE' }); if (App.saved && App.saved.id === id) { App.saved = null; setSaveState('saved'); } toast('Konfiguration gelöscht'); renderProjects(); refreshProjCount(); },
};
ACTIONS.retryModel = () => scheduleBuild(true);
Object.assign(ACTIONS, ACTIONS_EXTRA);
Shell.registerActions();
// Sicherheitsnetz: scheitert eine Aktion, bleibt die Oberfläche bedienbar und der Nutzer erhält einen Hinweis
function actionFailed(e) {
  console.error('Aktion fehlgeschlagen', e);
  const now = performance.now(); if (actionFailed.t && now - actionFailed.t < 4000) return; actionFailed.t = now;
  toast(e && e.status !== undefined && e.message ? errText(e) : 'Das hat leider nicht geklappt – bitte erneut versuchen. Bleibt der Fehler, bitte die Seite neu laden.', { kind: 'err', ms: 7000 });
}
function runSafe(fn, ...args) { try { const r = fn(...args); if (r && typeof r.catch === 'function') r.catch(actionFailed); } catch (e) { actionFailed(e); } }
document.addEventListener('click', e => {
  const t = e.target;
  const go = t.closest('[data-go]'); if (go) { e.preventDefault(); closeOverlays(); runSafe(showView, go.dataset.go); return; }
  const sg = t.closest('[data-step-go]'); if (sg) { closeOverlays(); Shell.summary.close(); runSafe(() => { showView('config'); goStep(sg.dataset.stepGo); }); return; }
  const inf = t.closest('[data-info]'); if (inf) { e.preventDefault(); e.stopPropagation(); runSafe(openInfo, inf.dataset.info); return; }
  const ch = t.closest('[data-cat]'); if (ch) { runSafe(toggleCat, ch.dataset.cat); return; }
  const a = t.closest('[data-act]'); if (a && !a.disabled) { const fn = ACTIONS[a.dataset.act]; if (fn) { e.preventDefault(); runSafe(fn, a.dataset.arg); } return; }
  const sp = t.closest('[data-set]'); if (sp && !sp.disabled && !sp.matches('[aria-disabled="true"]')) { if (sp.getAttribute('aria-checked') === 'true' && sp.getAttribute('role') !== 'checkbox') return; runSafe(() => trySet(JSON.parse(sp.dataset.set), sp.dataset.label || (sp.querySelector('.tl-t, .rw-t, .t') || sp).textContent.trim())); return; }
});
// Stückzahl sofort übernehmen: ein neu gerenderter Abschluss darf einen eingetippten Wert nicht zurücksetzen.
document.addEventListener('input', event => {
  const input = event.target;
  if (!['inlineQty', 'sumQty'].includes(input.id) || input.value === '' || !input.validity.valid) return;
  runSafe(setQty, input.value);
});
// Freitext-Merkmale (z. B. Beschriftung): übernehmen beim Verlassen des Felds bzw. mit Enter
document.addEventListener('change', e => { const f = e.target.closest && e.target.closest('[data-txt]'); if (f) runSafe(() => set({ [f.dataset.txt]: f.value.trim() })); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-txt]')) e.target.blur(); });
$('#scrim').addEventListener('click', () => { closeOverlays(); $('#scrim').style.background = ''; });
new MutationObserver(() => { if (!$('#scrim').classList.contains('on')) { $('#scrim').style.background = ''; $('#scrim').style.backdropFilter = ''; } }).observe($('#scrim'), { attributes: true, attributeFilter: ['class'] });
$('#checkBtn').addEventListener('click', openChecks);
$('#undoBtn').addEventListener('click', undo);
$('#redoBtn').addEventListener('click', redo);
$('#sumBtn').addEventListener('click', () => { if (App.view !== 'config') showView('config'); if (Shell.summary.isOpen) Shell.summary.close(); setTimeout(() => $('#pSum').scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); });
$('#reqBtn').addEventListener('click', () => openRequest());
$('#tDownload').addEventListener('click', e => openExportMenu(e.currentTarget));
$('#tCompare').addEventListener('click', () => runSafe(Shell.openCompare));
// Türen, Maße und Freiansicht sind Funktionen der 3D-Ansicht – aus der Galerie heraus wird dorthin gewechselt
function ensure3D() { if (Shell.views.mode !== '3d') Shell.views.setMode('3d'); }
$('#tDoors').addEventListener('click', () => { ensure3D(); App.ui.doors = !App.ui.doors; Stage.Doors.setAll('all', App.ui.doors); for (const d of Stage.Doors.list) if (d.opens && !d.door) d.target = App.ui.doors ? d.max : 0; Stage.invalidate(true); applyToggles(); });
// „3D-Ansicht“ schaltet immer in die freie Ansicht; feste Positionen wählt man unten in der Bildleiste
// keine eigene 3D-Taste mehr: die Bühne ist immer frei drehbar
$('#tFull').addEventListener('click', () => {
  // Telefon: eigene Großansicht (iPhone kennt kein Vollbild für Elemente); sonst echtes Vollbild
  if (StageFloat.enabled || !(document.fullscreenEnabled || document.webkitFullscreenEnabled)) { StageFloat.toggleFull(); return; }
  const el = $('#stageWrap');
  try { const r = document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen ? el.requestFullscreen() : (el.webkitRequestFullscreen && el.webkitRequestFullscreen()); if (r && r.catch) r.catch(() => {}); } catch (e) {}
});
document.addEventListener('fullscreenchange', () => setTimeout(() => Stage.resize(), 60));
$('#projName').addEventListener('change', e => { const v = e.target.value.trim(); e.target.value = v; saveSoon(); if (App.saved && App.saved.id) { App.saved.dirty = true; setSaveState('dirty'); } toast(v ? 'Konfiguration umbenannt' : 'Name entfernt'); });
$('#projName').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
$('#fileIn').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    if (f.size > 1048576) throw new Error('Die Konfigurationsdatei ist größer als 1 MB. Bitte eine Konfigurationsdatei auswählen, kein 3D-Modell.');
    const d = JSON.parse(await f.text()), pid = d.produkt && d.produkt.id, vals = d.auswahl || d.values;
    if (!vals || typeof vals !== 'object' || Array.isArray(vals)) throw new Error('Die Datei muss eine Auswahl als Objekt enthalten. Bitte eine im Konfigurator exportierte JSON-Datei verwenden.');
    if (pid && pid !== P.id) { location.href = `/konfigurator?p=${encodeURIComponent(pid)}#cfg=${await packState(vals, pid)}`; return; }
    set(() => normalize(vals), { quiet: true }); toast('Konfiguration aus Datei geöffnet', { undo: true });
  } catch (err) { toast('Datei konnte nicht geöffnet werden: ' + err.message, { kind: 'err' }); }
});

// Optionen (Kacheln/Zeilen/Chips) per Tastatur wählen; Aufklappzustand der Untergruppen merken
/* Schieberegler live: beim Ziehen jeden passenden Wert sofort übernehmen (3D aktualisiert sich mit), im Verlauf
   bleibt der ganze Zug EIN Schritt. Werte, die eine Anpassung bräuchten, zeigt erst das Loslassen (Dialog). */
document.addEventListener('snap:live', e => {
  const t = e.detail.tick; if (!t || t.dataset.feas !== 'ok' || t.getAttribute('aria-checked') === 'true') return;
  const first = App.snapDrag !== e.detail.drag, n = App.hist.length;
  App.snapDrag = e.detail.drag;
  if (set(JSON.parse(t.dataset.set), { quiet: true }) && !first && App.hist.length > n) App.hist.pop();
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="radio"][data-set], [role="checkbox"][data-set], [role="radio"][data-act]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('click', e => {
  const summary = e.target.closest?.('details.grp > summary'); if (!summary) return;
  e.preventDefault(); App.motionUntil = performance.now() + 320;
  const d = summary.parentElement, running = disclosureAnimations.get(d);
  const opening = d.dataset.closing === '1' || !d.open, from = d.getBoundingClientRect().height;
  running?.cancel(); delete d.dataset.closing;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { d.open = opening; return; }
  d.open = true;
  const to = opening ? d.getBoundingClientRect().height : summary.getBoundingClientRect().height;
  if (!opening) d.dataset.closing = '1';
  const anim = d.animate([{ height: `${from}px`, overflow: 'hidden' }, { height: `${to}px`, overflow: 'hidden' }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' });
  disclosureAnimations.set(d, anim);
  anim.onfinish = () => { if (disclosureAnimations.get(d) !== anim) return; d.open = opening; delete d.dataset.closing; disclosureAnimations.delete(d); };
});
document.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details.grp')) { App.ui.grpClosed = App.ui.grpClosed || {}; App.ui.grpClosed[d.dataset.grp] = !d.open; } }, true);

/* ---------- Tastatur ---------- */
['pointerdown', 'wheel', 'keydown'].forEach(t => window.addEventListener(t, () => { App.lastInput = performance.now(); }, { passive: true, capture: true }));
// Mausrad über einem fokussierten Zahlenfeld (z. B. Stückzahl) ändert nie versehentlich den Wert – die Seite scrollt weiter
window.addEventListener('wheel', e => { const t = e.target; if (t && t.matches && t.matches('input[type="number"]') && t === document.activeElement) t.blur(); }, { passive: true, capture: true });
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
  const mod = e.metaKey || e.ctrlKey;
  if (e.key === 'Escape') { if (!$('.modal.on, .drawer.on, .menu.on, .flyout.on, .isheet.on') && Shell.summary.isOpen) Shell.summary.close(); closeOverlays(); return; }
  if (typing || $('.modal.on, .drawer.on, .menu.on, .flyout.on, .isheet.on, .sheet.on')) return;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod) return;
  if (App.view !== 'config' || !DEF) return;
  const k = e.key.toLowerCase();
  // 3D-Ansicht per Tastatur: Pfeile drehen, +/− zoomen
  if (Shell.views.mode === '3d' && !document.activeElement.matches('button, a, [role=radio], [role=tab]')) {
    const orb = { arrowleft: [0.12, 0], arrowright: [-0.12, 0], arrowup: [0, 0.08], arrowdown: [0, -0.08] }[k];
    if (orb) { e.preventDefault(); Stage.orbitBy(orb[0], orb[1]); return; }
    if (k === '+' || k === '=') { Stage.zoomBy(0.85); return; } if (k === '-') { Stage.zoomBy(1.18); return; }
  }
  if (k === 't' && !$('#tDoors').hidden) $('#tDoors').click();
  else if (k === 'm') { ensure3D(); App.ui.dims = !App.ui.dims; applyToggles(); Shell.scenePanel.refresh(); }
  else if (/^[1-9]$/.test(k) && Shell.views.list[+k - 1]) Shell.views.show(Shell.views.list[+k - 1].id);
});

/* ---------- 3D: Klick auf eine Tür/Schublade (oder ihren Klickpunkt) öffnet bzw. schließt sie ---------- */
function toggleAnim(id) {
  const d = Stage.Doors.list.find(x => x.id === id); if (!d) return;
  Stage.Doors.toggle(d); Stage.invalidate(true);
  App.ui.doors = Stage.Doors.list.some(x => x.door && x.target > 0.5); $('#tDoors').setAttribute('aria-pressed', App.ui.doors); Shell.scenePanel.refresh();
}
Stage.onHover(h => { const a = h && h.info && h.info.anim; Stage.renderer.domElement.style.cursor = a ? 'pointer' : ''; Stage.hoverHotspot(a || null); });
Stage.onPick(h => { if (h && h.info && h.info.anim) toggleAnim(h.info.anim); });
Stage.onHotspot(h => toggleAnim(h.anim));

/* ---------- Hinweisleisten: Entwurfsvorschau, Bearbeitung eines Vorgangs im Auftrag ---------- */
function topBar(html) { const el = document.createElement('div'); el.className = 'preview-bar'; el.innerHTML = html; hydrateIcons(el); $('#cbar').before(el); }

/* ---------- Start ---------- */
(async function boot() {
  hydrateIcons();
  // Die Mitarbeiter-Vorschau benutzt dieselbe Bühne und dieselben Bedienelemente.
  // Der eigene Startpfad liest nur: kein Wiederherstellen oder Speichern von Kundenentwürfen.
  if (CONFIG.editorPreview) {
    document.documentElement.classList.add('editor-preview');
    try {
      await loadSessionUser();
      if (!isStaff()) throw new Error('Bitte im Mitarbeiterbereich anmelden.');
      const pid = QS.get('p');
      await loadProduct(pid, { draft: true });
      const q = LS.get('skp-quality'); if (q && QUAL[q]) GFX.quality.level = q;
      Stage.applyQuality();
      startWith({}); showView('config'); Shell.views.setMode('3d');
      serveEditorPreview({ productId: pid, capture: captureCover, apply: definition => {
        DEF = P.def = definition; evMemo.clear(); buildSections();
        Shell.views.invalidateKey(); applyState(normalize(App.state || {}), { fit: false });
      } });
    } catch (error) {
      window.parent.postMessage({ type: 'schaefer:editor-preview:error', message: errText(error) }, location.origin);
      $('#loaderText').textContent = errText(error);
    }
    window.__rkOk && window.__rkOk();
    return;
  }
  { const q = LS.get('skp-quality'); if (q && QUAL[q]) GFX.quality.level = q; Stage.applyQuality(); }
  { const sc = LS.get('skp-scene'); if (sc && sc !== 'studio') Shell.setScene(sc); }
  App.ui.gross = LS.get('skp-gross') === '1';
  App.ui.example = LS.get('skp-beispiel') !== '0';   // Beispielinhalt (Werkzeug, Ordner …) wie zuletzt gewählt
  document.documentElement.classList.toggle('embed', !!CONFIG.embed);
  $$('[data-legal]').forEach(a => { a.href = CONFIG.url(a.dataset.legal); });
  await Promise.all([loadSessionUser(), loadCatalog()]);
  renderAccount();
  // Nur ein Produkt: kein Pfad „Produkte › …“ (es gibt nichts zu wählen)
  document.body.classList.toggle('single-product', (P.catalog || []).filter(x => !x.external).length < 2);
  // Immer direkt in den Konfigurator: Produkt aus dem Link, sonst das zuletzt geöffnete bzw. erste der Übersicht.
  // Die Adresse nennt danach das Produkt (Neuladen und Teilen öffnen dasselbe).
  const linked = QS.get('p') || QS.get('produkt');
  const pid = linked || startProductId();
  if (!linked && pid) { const u = new URL(location.href); u.searchParams.set('p', pid); history.replaceState(history.state, '', u); }
  // Nur ohne veröffentlichtes Produkt: Produktübersicht
  if (!pid) { showView('catalog'); $('#stageLoader').classList.add('hide'); window.__rkOk && window.__rkOk(); exposeDebug(); return; }
  let storedItem = null;
  if (QS.get('vorgang')) {
    try {
      const key = encodeURIComponent(QS.get('vorgang'));
      storedItem = (await API.call(isStaff() ? `/api/intern/konfigurationen/${key}` : `/api/meine/konfigurationen/${key}`)).item;
      if (storedItem && storedItem.productId !== pid) { location.replace(`/konfigurator?p=${encodeURIComponent(storedItem.productId)}&vorgang=${key}`); return; }
    } catch (e) { toast(errText(e), { kind: 'err', ms: 7000 }); showView('catalog'); return; }
  }
  try { await loadProduct(pid, { stored: storedItem, draft: QS.get('entwurf') === '1' && isStaff() }); }
  catch (e) {
    window.__rkOk && window.__rkOk(); showView('catalog');
    toast(e.status === 404 ? 'Dieses Produkt ist derzeit nicht verfügbar – bitte wählen Sie ein anderes.' : errText(e), { kind: 'err', ms: 7000 });
    exposeDebug(); return;
  }
  // Produkt mit eigener Seite: dorthin – eine gespeicherte Auswahl (Vorgang) geht als Merkmal=Wert in der Adresse mit
  if (DEF.externalUrl) { const v = storedItem && storedItem.values ? '?' + new URLSearchParams(Object.entries(storedItem.values).map(([k, x]) => [k, String(x)])).toString() : ''; location.replace(DEF.externalUrl + (DEF.externalUrl.includes('?') ? v.replace('?', '&') : v)); return; }
  if (!P.preview) LS.set(LAST_PRODUCT, P.id);
  if (P.preview) topBar(`<svg class="i s" data-ic="eye"></svg> Vorschau des Entwurfs – nicht öffentlich sichtbar. <a href="/intern/produkte/${esc(P.id)}">Zurück zum Produkt-Assistenten</a>`);
  // Startwerte: gespeicherter Vorgang > geteilter Link > Endproduktnummer > alter Link > Vorlage > zuletzt im Browser > Voreinstellung
  let start = null, name = '', saved = null, begonnenKey;
  const vg = QS.get('vorgang');
  if (vg) {
    try {
      const it = storedItem || await openSavedConfig(vg); if (!it) return;
      start = it.values || {}; name = it.title || ''; App.ui.qty = it.quantity || 1;
      saved = { id: it.id, status: it.status, revision: it.revision, staff: isStaff(), qty: it.quantity || 1, title: it.title || DEF.name, dirtyFrom: JSON.stringify(normalize(start)) };
      if (!isStaff() && it.source === 'vertrieb' && it.betreuung) topBar(`<svg class="i s" data-ic="user"></svg> ${esc(it.betreuung.name)} (SCHÄFER) hat Ihnen diese Konfiguration freigegeben. Ihre Änderungen sieht ${esc(it.betreuung.name.split(' ')[0])} sofort.`);
      if (it.productVersion) topBar(`Gespeicherter Produktstand: Version ${esc(it.productVersion)}. Änderungen werden mit den aktuellen Preisen neu berechnet.`);
      if (isStaff()) topBar(`<svg class="i s" data-ic="shield"></svg> Sie bearbeiten Konfiguration <b>${esc(it.id)}</b>${it.kunde ? ` für ${esc(it.kunde.firma)}` : ''}${it.shared ? ' – <b>für den Kunden freigegeben</b>, er sieht Ihre Änderungen' : ''}. <a href="/intern/konfigurationen/${esc(it.id)}">Zurück zur Konfiguration</a>`);
    } catch (e) { toast('Die gespeicherte Konfiguration konnte nicht geladen werden: ' + errText(e), { kind: 'err', ms: 7000 }); }
  }
  let localRecovered = false;
  if (start && saved) {
    try {
      let draft = JSON.parse(LS.get(draftKey()) || 'null');
      if (draftRecovery(draft, saved) === 'none') draft = JSON.parse(LS.get(draftKey() + ':konflikt') || 'null');
      const recovery = draftRecovery(draft, saved);
      if (recovery === 'restore') { begonnenKey = draft.begonnenKey; start = draft.v; name = draft.name || ''; App.ui.qty = Math.max(1, Math.min(9999, Math.round(Number(draft.quantity) || 1))); localRecovered = true; }
      else if (recovery === 'conflict') App.localDraftConflict = draft;
    } catch { /* beschädigte lokale Daten blockieren den Serverstand nicht */ }
  }
  if (!start && /#cfg=/.test(location.hash)) {
    try { const o = await unpackState(location.hash.match(/#cfg=([\w-]+)/)[1]); if (o.p === P.id) { start = o.v; App.fromLink = true; } } catch (e) { toast('Link konnte nicht gelesen werden', { kind: 'err' }); }
    history.replaceState(null, '', location.pathname + location.search);
  }
  if (!start && QS.get('nr')) { try { const r = await API.call(`/api/nummer/${encodeURIComponent(QS.get('nr'))}`); if (r.productId === P.id) start = r.values; } catch (e) { toast('Nummer nicht gefunden', { kind: 'err' }); } }
  if (!start && QS.get('c')) start = decodeLegacy(QS.get('c'));
  if (!start && QS.get('vorlage')) { const p = presetById(QS.get('vorlage')); if (p) { start = p.values; App.presetStart = p.id; } }
  if (!start) { try { const d = JSON.parse(LS.get(draftKey()) || 'null'); if (d && d.v) { begonnenKey = d.begonnenKey; start = d.v; name = d.name || ''; App.ui.qty = Math.max(1, Math.min(9999, Math.round(Number(d.quantity) || 1))); } } catch (e) {} }
  // Ein beschädigter Zwischenstand darf den Start nie verhindern: dann mit der Standardausführung beginnen
  try { startWith(start || {}, { name, saved, begonnenKey }); }
  catch (e) { console.error('Auswahl konnte nicht übernommen werden', e); startWith({}, {}); toast('Die zuletzt gespeicherte Auswahl passte nicht mehr – die Standardausführung wurde geladen.', { kind: 'err', ms: 7000 }); }
  if (App.presetStart) App.preset = App.presetStart;
  if (App.fromLink) toast('Geteilte Konfiguration geöffnet');
  if (localRecovered) { setSaveState('dirty'); toast('Ihre lokalen, noch nicht gespeicherten Änderungen wurden wiederhergestellt. Bitte den Vorgang speichern.', { ms: 10000 }); }
  if (App.localDraftConflict) { const notice = $('#draftRecoveryNotice'); notice.hidden = false; notice.innerHTML = 'Es gibt einen lokalen Entwurf zu einem inzwischen geänderten Vorgang. Der Serverstand bleibt erhalten.<br><button class="lnk" data-act="localDraft">Lokalen Entwurf ansehen</button>'; }
  Shell.renderRecoCard();
  Shell.spy.observe();
  await Begonnen.init();
  await raumVerbindung({ toast, bereit: () => !App.building, moeglich: ['builder', 'glb'].includes(DEF?.model?.type),
    lesen: () => raumMomentaufnahme(DEF, App.state, 'betrieb'),
    anwenden: k => { if (k.produktId !== P.id) throw new Error('Der Raum gehört zu einem anderen Produkt.'); startWith(k.werte, { name: k.name }); },
  });
  showView('config');
  Bearbeiten.init();   // Mitarbeiter mit Produktrechten: Konfigurator direkt hier einrichten (76-bearbeiten.js)
  window.addEventListener('beforeunload', e => { saveSoon(); if (App.saved && App.saved.dirty && P.user) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveSoon(); });
  window.__rkOk && window.__rkOk();
  exposeDebug();
})().catch(e => { console.error('Start fehlgeschlagen', e); window.__rkFailLoad && window.__rkFailLoad(); });
function exposeDebug() { window.SKP = { App, P, set, Stage, Shell, Previews, Feas, Engine, GFX, THREE, normalize, bom, checkReport, articleStatus, showView, goStep }; }

// Neue Raumtexturen entwerten auch die gerasterten Ansichten und das Abschlussfoto.
let materialRefresh = null;
addEventListener('stage-materials-ready', () => { clearTimeout(materialRefresh); materialRefresh = setTimeout(() => { Shell.views.refreshKey(); renderInlineSummary(); renderSummaryCutout(); }, 120); });

// Vorlagen bleiben als feste Trefferflächen ruhig; Hover und Auswahl gestaltet das gemeinsame CSS.
