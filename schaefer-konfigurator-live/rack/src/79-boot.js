/* =====================================================================
   START – Ereignisse, Tastatur, 3D-Interaktion, Ansichten, Initialisierung
   ---------------------------------------------------------------------
   Inhalt
     1. Telefon: schwebende 3D-Ansicht und Großansicht
     2. Titelbild für die Produktübersicht (nur Mitarbeiter-Vorschau)
     3. Ansichten, Kamera, Auswahl hervorheben, Qualitätsstufe
     4. Klick-Aktionen (ein zentraler Verteiler über data-act)
     5. Tastatur
     6. 3D: Hover und Auswahl
     7. Start: Daten laden, Zustand wiederherstellen, erste Darstellung
   ===================================================================== */
/* ---------- Telefon: schwebende 3D-Ansicht und Großansicht ----------
   Unter 920 px Breite löst sich die Bühne beim Scrollen in die Ausstattung als kleines Fenster.
   Großansicht ersetzt auf dem iPhone den dort fehlenden Vollbildmodus für Elemente. */
const StageFloat = createStageFloat({
  wrap: $('#stageWrap'), col: $('.stage-col'), panel: $('#panel'), tab: $('#floatTab'), ctl: $('#floatCtl'), close: $('#stageClose'), stage: $('#stage'), shadow: $('.stage-shadow'),
  allowed: () => App.view === 'config' && !(Shell.summary && Shell.summary.isOpen),
  // unter der Konfigurationsleiste haftet die Schrittleiste („Schritt für Schritt“) bzw. die Fortschrittslinie („Alles untereinander“): das Fenster dockt darunter an
  topInset: () => { const p = $('.sprog.stuck'), c = Design.steps ? $('#dsNav') : p && p.offsetParent ? p : $('#cbar'); return c && c.offsetParent ? Math.max(0, c.getBoundingClientRect().bottom) : 0; },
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
  // Modell wählen: als Einblendung über dem Konfigurator (die ganzseitige Übersicht bleibt nur als Rückfall)
  if (v === 'catalog' && productList().length) { if (App.view !== 'config') showView('config'); Shell.drawer.open(); return; }
  App.view = v;
  $$('.nav button').forEach(b => b.setAttribute('aria-current', b.dataset.go === v ? 'page' : 'false'));
  document.body.classList.toggle('paged', v !== 'config');
  // Wo bin ich? Kopfzeile markiert den aktuellen Bereich
  $$('.gh-r [data-go]').forEach(b => b.toggleAttribute('aria-current', b.dataset.go === v));
  $('#catalogPage').classList.toggle('on', v === 'catalog');
  $('#projectsPage').classList.toggle('on', v === 'projects');
  if (v !== 'config' && Shell.summary.isOpen) Shell.summary.close();
  Stage.pause(v !== 'config');
  if (v === 'catalog') renderCatalog();
  if (v === 'projects') { Projects.flush().then(renderProjects); }
  if (v === 'config') { Stage.resize(); }
  window.scrollTo({ top: 0, behavior: 'instant' });
  StageFloat.check();
  document.title = { config: 'Rack-Konfigurator', catalog: 'Produkte', projects: 'Projekte' }[v] + ' – SCHÄFER IT-Systems';
}
const CAM_VIEW = { iso: 'hero', front: 'front', side: 'side', rear: 'rear', top: 'top' };
function setCam(v) { Shell.views.show(CAM_VIEW[v] || v); }
let selBox = null;
function highlightSelection() {
  if (selBox) { Stage.selGroup.remove(selBox); selBox = null; Stage.invalidate(); }
  const id = App.ui.sel; if (!id) return;
  let obj = null; Stage.root.traverse(o => { if (!obj && o.userData.pick && o.userData.pick.kind === 'device' && o.userData.pick.id === id) obj = o; });
  if (!obj) return;
  const b = new THREE.Box3().setFromObject(obj.userData.proxy || obj); b.expandByScalar(0.004);
  selBox = new THREE.Box3Helper(b, new THREE.Color('#009FE3')); selBox.material.depthTest = false; selBox.renderOrder = 30;
  Stage.selGroup.add(selBox);
  Stage.invalidate();
}
const QUAL = { standard: 'Standard', high: 'Hoch', ultra: 'Ultra' };
function setQuality(q) {
  GFX.quality.level = q; try { localStorage.setItem('rk-quality2', q); } catch (e) {}
  GFX.clearCache('perf'); Devices.templates.clear && Devices.templates.clear();
  Stage.applyQuality(); scheduleBuild(false);
  toast(`Darstellungsqualität: ${QUAL[q]}${q === 'ultra' ? ' – echte Lochgeometrie auch aus größerer Entfernung' : q === 'standard' ? ' – für ältere Grafikkarten' : ''}`);
}
function openQualMenu(anchor) {
  const m = $('#menu'), r = anchor.getBoundingClientRect();
  const d = { standard: 'Schnell, ohne Umgebungsverdeckung', high: 'Empfohlen: Schatten, Umgebungsverdeckung, Lochgeometrie im Nahbereich', ultra: 'Maximale Detailtiefe, 4K-Schatten' };
  m.innerHTML = `<div class="lbl">Darstellungsqualität</div>${Object.keys(QUAL).map(q => `<button role="menuitemradio" aria-checked="${GFX.quality.level === q}" data-act="qual" data-arg="${q}">${GFX.quality.level === q ? icon('check', 's') : '<span></span>'}<span><span class="t">${QUAL[q]}</span><br><span class="d">${d[q]}</span></span></button>`).join('')}`;
  m.style.left = Math.max(12, r.left - 120) + 'px'; m.style.top = 'auto'; m.style.bottom = (innerHeight - r.top + 8) + 'px';
  m.classList.add('on'); $('#scrim').classList.add('on'); $('#scrim').style.background = 'transparent';
}

/* ---------- Klick-Aktionen (Delegation) ---------- */
const ACTIONS = {
  // id: Produkt-ID (Datenbank) oder Grundmodell (Info-Blatt, Serienwechsel)
  // Modellwechsel prüfen: passt die Bestückung nicht (Tiefe, Last), erst die nötige Anpassung zeigen
  model: id => { const P = productRef(id); if (!P) return; if (App.state.product !== P.id) guardedSet(s => modelFrom(s, P.id), `Wechsel zu ${P.name}`, { fit: true }); },
  guardApply: () => { const f = App.guardApply; App.guardApply = null; closeOverlays(); f && f(); },
  series: id => ACTIONS.model({ is1: 'is1server', is1ip54: 'is1ip54', px: 'px', nt: 'nt' }[id] || id),
  preset: k => { const p = PRESETS[k]; if (!p) return; Shell.views.suggest('hero', { animate: false }); set(() => presetState(k), { fit: true, quiet: true }); toast(`Vorlage „${p.name}“ geladen`, { undo: true }); },
  num: arg => { const [k, d] = arg.split('|'); if (k.startsWith('sensors.')) { const key = k.slice(8); set(s => { s.sensors[key] = Math.max(0, (s.sensors[key] || 0) + +d); return s; }); } else set(s => { s[k] = (s[k] || 0) + +d; if (k === 'racksPerRow' && s[k] > 1 && s.sides === 'closed') s.sides = 'bay'; return s; }); },
  acc: arg => { const [k, d] = arg.split('|'); const id = k.slice(4); set(s => { s.accessories[id] = Math.max(0, (s.accessories[id] || 0) + +d); if (!s.accessories[id]) delete s.accessories[id]; return s; }); if ($('#prodDrawer').classList.contains('on')) openProduct(id); },
  accCat: k => { App.ui.accCat = k; renderBody(); },
  accMore: k => { App.ui.accOpen[k] = true; renderBody(); },
  devDel: id => removeDevice(id),
  devMove: d => moveDeviceBy(+d),
  devDup: () => duplicateDevice(),
  optimize: () => openOptimize(),
  optTog: k => { App.optSel[k] = !App.optSel[k]; renderOptimize(); },
  optApply: () => applyOptimize(),
  checks: () => openChecks(),
  fix: json => applyFix(JSON.parse(json)),
  close: () => closeOverlays(),
  export: k => doExport(k),
  request: () => openRequest(),
  undo: () => undo(),
  pwModel: id => { if (!productRef(id)) return; showView('config'); if (App.state.product !== id) { ACTIONS.model(id); goStep(0); } },
  usePdu: id => { const p = productById(id); closeOverlays(); if (set({ pdu: { cls: p.pdu.cls, count: App.state.pdu.count, id } })) toast(`${p.name} als PDU gewählt`, { undo: true }); },
  newProj: () => newProject(),
  openProj: async id => { await Projects.flush(); const p = await Projects.get(id); if (p) { loadProject(p); showView('config'); toast(`Projekt „${p.name}“ geöffnet`); } },
  dupProj: async id => { await Projects.flush(); const src = await Projects.get(id); const p = Projects.newProject(src.state, src.name + ' (Kopie)'); p.thumb = src.thumb; p.net = src.net; p.code = src.code; p.title = src.title; await Projects.put(p); renderProjects(); toast('Projekt dupliziert'); },
  fileProj: async id => { await Projects.flush(); const p = await Projects.get(id); Exporter.json(p); },
  delProj: async id => {
    const p = await Projects.get(id); if (!p) return;
    $('#modal').innerHTML = `<div class="dh"><div><h2>Projekt löschen?</h2><p>„${esc(p.name)}“ wird aus der Projektliste${Projects.folder.linked ? ' und aus dem verknüpften Ordner' : ''} entfernt.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div><div class="db"><p class="hint">Tipp: Vorher als Datei sichern, um es später wieder öffnen zu können.</p></div><div class="df"><button class="btn ghost" data-act="fileProj" data-arg="${id}">${icon('download', 's')} Als Datei sichern</button><button class="btn ghost" data-act="close">Abbrechen</button><button class="btn dark" data-act="delProjOk" data-arg="${id}">${icon('trash', 's')} Löschen</button></div>`;
    openModal();
  },
  delProjOk: async id => {
    closeOverlays(); const wasCur = App.project && App.project.id === id; await Projects.remove(id);
    if (wasCur) { const list = await Projects.list(); if (list.length) loadProject(list[0]); else { const p = Projects.newProject(normalize(DEFAULT_STATE)); await Projects.put(p); loadProject(p); } }
    renderProjects(); toast('Projekt gelöscht');
  },
  importProj: () => { closeOverlays(); $('#fileIn').click(); },
  importCsv: () => { if (!CONFIG.internal) return; closeOverlays(); $('#csvIn').click(); },
  importGlb: () => { if (!CONFIG.internal) return; closeOverlays(); $('#glbIn').click(); },
  clearPrices: async () => { for (const k of Object.keys(PRICE_OVERRIDES)) delete PRICE_OVERRIDES[k]; await Projects.meta('prices', null).catch(() => {}); applyState(App.state, { rebuild: false }); closeOverlays(); toast('Eingelesene Preisliste entfernt – es gelten wieder nur die öffentlichen Shop-Preise'); },
  linkFolder: async () => { try { const n = Projects.folder.name && !Projects.folder.linked ? await Projects.restoreFolder(true) : await Projects.linkFolder(); if (!n && !Projects.folder.linked) await Projects.linkFolder(); toast(`Projektverzeichnis „${Projects.folder.name}“ verknüpft`); renderProjects(); setSaveState('saved'); } catch (e) { if (e.name !== 'AbortError') toast(e.message, { kind: 'err' }); } },
  unlinkFolder: async () => { await Projects.unlinkFolder(); renderProjects(); setSaveState('saved'); toast('Ordner getrennt – Projekte bleiben im Browser gespeichert'); },
  syncFolder: async () => { const n = await Projects.importFromFolder(); renderProjects(); toast(n ? `${plural(n, 'Projekt', 'Projekte')} aus dem Ordner eingelesen` : 'Alle Projekte sind aktuell'); },
  qual: q => { closeOverlays(); setQuality(q); },
  feasApply: () => { const n = App.feasNext; closeOverlays(); if (n) { set(() => clone(n), { quiet: true }); toast('Konfiguration angepasst', { undo: true }); } },
  gross: () => { App.ui.gross = !App.ui.gross; try { localStorage.setItem('rk-gross', App.ui.gross ? '1' : '0'); } catch (e) {} Feas && renderAll(); renderFoot(); },
  toSummary: () => $('#pSum').scrollIntoView({ behavior: 'smooth', block: 'start' }),
  feasPick: arg => { const [gi, oi] = arg.split('|').map(Number), g = (App.feasAlts || [])[gi], o = g && g.opts[oi]; if (!o || !App.feasCtx) return; const sc = $('#feasFly .fly-b').scrollTop; openFeas(App.feasCtx.patch, o.n, App.feasCtx.label); $('#feasFly .fly-b').scrollTop = sc; },
  infoImg: i => { const m = (App.infoImgs || [])[+i]; if (!m) return; const box = $('#isMain'); box.classList.toggle('cut', !!m.cut); box.innerHTML = infoMedia(m); $$('#infoSheet .is-th button').forEach((b, k) => b.setAttribute('aria-selected', k === +i)); },
  reloadApp: async () => { try { await Projects.flush(); } catch (e) {} location.reload(); },
  infoTake: spec => { const [k, raw] = spec.split(':'); const v = /^\d+$/.test(raw) && k !== 'color' ? +raw : raw; closeOverlays(); if (k === 'model' || k === 'series') ACTIONS[k](v); else trySet({ [k]: v }, infoData(k, v).t); },
};
Shell.registerActions();
Object.assign(ACTIONS, KONTO_ACTIONS);   // Speichern, Anfragen, Konto (75-konto.js) ersetzen die reine Gerätesicherung
// Sicherheitsnetz: scheitert eine Aktion, bleibt die Oberfläche bedienbar und der Nutzer erhält einen Hinweis
function actionFailed(e) {
  console.error('Aktion fehlgeschlagen', e);
  const now = performance.now(); if (now - (actionFailed.t || 0) < 4000) return; actionFailed.t = now;
  toast('Das hat leider nicht geklappt – bitte erneut versuchen.', { kind: 'err' });
}
function runSafe(fn, ...args) { try { const r = fn(...args); if (r && typeof r.catch === 'function') r.catch(actionFailed); } catch (e) { actionFailed(e); } }
document.addEventListener('click', e => {
  const t = e.target;
  const go = t.closest('[data-go]'); if (go) { e.preventDefault(); closeOverlays(); runSafe(showView, go.dataset.go); return; }
  const sg = t.closest('[data-step-go]'); if (sg) { closeOverlays(); Shell.summary.close(); runSafe(() => { showView('config'); goStep(sg.dataset.stepGo); }); return; }
  const inf = t.closest('[data-info]'); if (inf) { e.preventDefault(); e.stopPropagation(); runSafe(openInfo, inf.dataset.info); return; }
  const ch = t.closest('[data-cat]'); if (ch) { runSafe(toggleCat, ch.dataset.cat); return; }
  const pr = t.closest('[data-prod]'); if (pr) { runSafe(openProduct, pr.dataset.prod); return; }
  const ad = t.closest('[data-add]'); if (ad) { runSafe(addDevice, ad.dataset.add); return; }
  const dv = t.closest('.dev[data-dev]'); if (dv && !t.closest('[data-act]')) { App.ui.sel = App.ui.sel === dv.dataset.dev ? null : dv.dataset.dev; runSafe(() => { renderBody(); highlightSelection(); }); return; }
  const a = t.closest('[data-act]'); if (a && !a.disabled) { const fn = ACTIONS[a.dataset.act]; if (fn) { e.preventDefault(); runSafe(fn, a.dataset.arg); } return; }
  const sp = t.closest('[data-set]'); if (sp && !sp.disabled && !sp.matches('[aria-disabled="true"]')) { if (sp.getAttribute('aria-checked') === 'true' && sp.getAttribute('role') !== 'checkbox') return; runSafe(() => trySet(JSON.parse(sp.dataset.set), sp.dataset.label || (sp.querySelector('.tl-t, .rw-t, .t') || sp).textContent.trim())); return; }
});
$('#scrim').addEventListener('click', () => { closeOverlays(); $('#scrim').style.background = ''; });
new MutationObserver(() => { if (!$('#scrim').classList.contains('on')) { $('#scrim').style.background = ''; $('#scrim').style.backdropFilter = ''; } }).observe($('#scrim'), { attributes: true, attributeFilter: ['class'] });
$('#checkBtn').addEventListener('click', openChecks);
$('#undoBtn').addEventListener('click', undo);
$('#redoBtn').addEventListener('click', redo);
$('#sumBtn').addEventListener('click', () => { if (Design.steps) { Shell.summary.open(); return; } if (App.view !== 'config') showView('config'); if (Shell.summary.isOpen) Shell.summary.close(); setTimeout(() => $('#pSum').scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); });
$('#reqBtn').addEventListener('click', () => openRequest());
$('#tDownload').addEventListener('click', e => openExportMenu(e.currentTarget));
$('#tCompare').addEventListener('click', () => Shell.openCompare());
// Türen, Maße und Freiansicht sind Funktionen der 3D-Ansicht – aus der Galerie heraus wird dorthin gewechselt
function ensure3D() { if (Shell.views.mode !== '3d') Shell.views.setMode('3d'); }
$('#tDoors').addEventListener('click', () => { ensure3D(); App.ui.doors = !App.ui.doors; Stage.Doors.setAll('all', App.ui.doors); Stage.setAisle(App.ui.doors); applyToggles(); });
$('#tFull').addEventListener('click', () => {
  // Telefon: eigene Großansicht (iPhone kennt kein Vollbild für Elemente); sonst echtes Vollbild
  if (StageFloat.enabled || !(document.fullscreenEnabled || document.webkitFullscreenEnabled)) { StageFloat.toggleFull(); return; }
  const el = $('#stageWrap');
  // Vollbild kann vom Browser abgelehnt werden (z. B. eingebettete Ansicht) – dann einfach nichts tun
  try { const r = document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen ? el.requestFullscreen() : (el.webkitRequestFullscreen && el.webkitRequestFullscreen()); if (r && r.catch) r.catch(() => {}); } catch (e) {}
});
document.addEventListener('fullscreenchange', () => setTimeout(() => Stage.resize(), 60));
$('#projName').addEventListener('change', e => { const v = e.target.value.trim() || 'Unbenanntes Projekt'; e.target.value = v; if (App.project) { App.project.name = v; App.project.savedExplicit = true; saveSoon(); toast('Projekt umbenannt'); } });
$('#projName').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
$('#fileIn').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await Projects.flush(); const p = await Projects.importFile(f); loadProject(p); showView('config'); toast(`Projekt „${p.name}“ geöffnet`); } catch (err) { toast('Datei konnte nicht geöffnet werden: ' + err.message, { kind: 'err' }); } });
$('#csvIn').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) importPriceCsv(f); });
$('#glbIn').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) importGlb(f).catch(err => toast('CAD-Modell konnte nicht geladen werden: ' + err.message, { kind: 'err' })); });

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
document.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details.grp')) { App.ui.grpClosed = App.ui.grpClosed || {}; App.ui.grpClosed[d.dataset.grp] = !d.open; } }, true);

/* ---------- Tastatur ---------- */
['pointerdown', 'wheel', 'keydown'].forEach(t => window.addEventListener(t, () => { App.lastInput = performance.now(); }, { passive: true, capture: true }));
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
  const mod = e.metaKey || e.ctrlKey;
  if (e.key === 'Escape') { if (!$('.modal.on, .drawer.on, .menu.on') && Shell.summary.isOpen) Shell.summary.close(); closeOverlays(); return; }
  if (typing) return;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod) return;
  if (App.view !== 'config') return;
  const k = e.key.toLowerCase();
  // 3D-Ansicht per Tastatur: Pfeile drehen, +/− zoomen
  if (Shell.views.mode === '3d' && !App.ui.sel) {
    const orb = { arrowleft: [0.12, 0], arrowright: [-0.12, 0], arrowup: [0, 0.08], arrowdown: [0, -0.08] }[k];
    if (orb) { e.preventDefault(); Stage.orbitBy(orb[0], orb[1]); return; }
    if (k === '+' || k === '=') { Stage.zoomBy(0.85); return; } if (k === '-') { Stage.zoomBy(1.18); return; }
  }
  if (k === 't') { ensure3D(); $('#tDoors').click(); }
  else if (k === 's') { App.ui.sides = !App.ui.sides; applyToggles(); Shell.views.refreshKey(); }
  else if (k === 'm') { ensure3D(); App.ui.dims = !App.ui.dims; applyToggles(); }
  else if (k === 'b') Shell.setExample(!App.ui.example);   // Beispielbestückung ein/aus
  else if (/^[1-9]$/.test(k) && Shell.views.list[+k - 1]) Shell.views.show(Shell.views.list[+k - 1].id);
  else if (App.ui.sel && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); moveDeviceBy(e.key === 'ArrowUp' ? 1 : -1); }
  else if (App.ui.sel && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); removeDevice(App.ui.sel); }
});

/* ---------- 3D: Hover und Auswahl ---------- */
Stage.onHover((h, ev) => {
  const tip = $('#hoverTip');
  if (h && ev && Shell.views.photoOn) return;
  if (!h || !ev) { tip.classList.remove('on'); $('#stage canvas').style.cursor = ''; return; }
  const i = h.info; let html = '';
  if (i.kind === 'door') { const d = h.obj.userData.door; html = `${esc(i.label)}<small>${d ? `öffnet bis ${Math.round(THREE.MathUtils.radToDeg(d.max))}° · ${d.limitReason === 'Kollision' ? 'begrenzt durch Nachbarobjekt' : 'Anschlag'}` : ''} · Klicken</small>`; }
  else if (i.kind === 'device') { const d = App.state.devices.find(x => x.id === i.id); const D = DEVICES[i.type]; html = `${esc(D.name)}<small>HE ${d ? d.u : ''}${D.u > 1 && d ? '–' + (d.u + D.u - 1) : ''}${D.w ? ' · ' + fmtNum(D.w) + ' W' : ''} · Klicken zum Bearbeiten</small>`; }
  else if (i.kind === 'aisleDoor') html = `${esc(i.label)}<small>Klicken zum Öffnen</small>`;
  else if (i.kind === 'cooler') html = `${esc(i.label)}<small>Klicken: Klimatisierung</small>`;
  if (!html) { tip.classList.remove('on'); return; }
  const r = $('#stageWrap').getBoundingClientRect();
  tip.innerHTML = html; tip.style.left = (ev.clientX - r.left) + 'px'; tip.style.top = (ev.clientY - r.top) + 'px'; tip.classList.add('on');
  $('#stage canvas').style.cursor = 'pointer';
});
Stage.onPick(h => {
  if (!h) { if (App.ui.sel) { App.ui.sel = null; highlightSelection(); if (curStep() === 'fit') renderBody(); } return; }
  const i = h.info;
  if (i.kind === 'device' && !DEVICES[i.type].system) { App.ui.sel = i.id; if (curStep() !== 'fit') goStep('fit', { view: false, scroll: false }); else renderBody(); highlightSelection(); setTimeout(() => { const el = $(`.dev[data-dev="${i.id}"]`); el && el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 80); }
  else if (i.kind === 'cooler') goStep('climate', { view: false });
  else if (i.kind === 'door') syncDoorUi();   // geöffnet/geschlossen hat die Bühne bereits (Klick auf die Tür)
});


/* ---------- Start ---------- */
(async function boot() {
  hydrateIcons();
  try { const q = localStorage.getItem('rk-quality2'); if (q && QUAL[q]) GFX.quality.level = q; } catch (e) {}
  try { const sc = localStorage.getItem('rk-scene'); if (sc && sc !== 'studio') Shell.setScene(sc); } catch (e) {}
  Projects.onStatus(setSaveState);
  Projects.onChange(() => refreshProjCount());
  // Konto und Rack-Produkte (Datenbank) vor dem ersten Aufbau: Namen, erlaubte Ausführungen, Vorlagen und Preise je Produkt
  await Promise.all([loadSession(), loadRackProducts()]);
  renderAccount();
  if (CONFIG.editorPreview) {
    document.documentElement.classList.add('editor-preview');
    if (!isStaff()) throw new Error('Bitte im Mitarbeiterbereich anmelden.');
    const pid = new URLSearchParams(location.search).get('entwurf');
    const apply = definition => {
      const values = App.state || {};
      installProducts([definition]); K.preview = pid;
      Shell.views.invalidateKey();
      applyState(normalize({ ...values, product: pid, model: definition.rack.model }), { fit: !App.state });
      showView('config');
    };
    const def = (await API.call(`/api/produkt/${encodeURIComponent(pid)}?entwurf=1`)).definition;
    apply(def);
    serveEditorPreview({ productId: pid, apply, capture: captureCover });
    window.__rkOk && window.__rkOk();
    window.RK = { App, set, Stage, Shell, THREE };
    return;
  }
  let project = null, firstVisit = false;
  try {
    await Projects.open();
    await Projects.restoreFolder(false).catch(() => {});
    const last = await Projects.meta('last');
    project = (last && await Projects.get(last)) || (await Projects.list())[0] || null;
    if (!project) { firstVisit = true; project = Projects.newProject(normalize(DEFAULT_STATE), 'Mein erstes Rack'); await Projects.put(project); }
  } catch (e) {
    console.warn('Projektspeicher nicht verfügbar', e);
    project = Projects.newProject(normalize(DEFAULT_STATE), 'Projekt (nicht gespeichert)');
    setSaveState('error');
  }
  try { App.ui.gross = localStorage.getItem('rk-gross') === '1'; } catch (e) {}
  // Ein beschädigtes gespeichertes Projekt darf den Start nie verhindern: dann mit einem frischen Projekt beginnen
  try { loadProject(project); }
  catch (e) {
    console.error('Projekt konnte nicht geöffnet werden', e);
    project = Projects.newProject(normalize(DEFAULT_STATE), 'Neues Projekt');
    try { await Projects.put(project); } catch (_) {}
    loadProject(project);
    toast('Das zuletzt geöffnete Projekt war beschädigt – ein neues Projekt wurde angelegt.', { kind: 'err', ms: 7000 });
  }
  Shell.spy.observe();
  Design.init();
  const hash = location.hash, fromUrl = await openSavedFromUrl();
  if (!fromUrl) await Shell.openFromHash();
  applyPreviewProduct();
  const roomProduct = new URLSearchParams(location.search).get('p');
  if (roomProduct && !fromUrl && !new URLSearchParams(location.search).get('raum')) { const p = productList().find(x => x.id === roomProduct); if (p) { const fresh = Projects.newProject(normalize({ product: p.id, model: p.model })); await Projects.put(fresh); loadProject(fresh); } }
  await Begonnen.init();
  await raumVerbindung({ toast, bereit: () => !App.building,
    lesen: () => raumMomentaufnahme(productOf(App.state).definition, cleanState(App.state), 'rack'),
    anwenden: async k => { const p = Projects.newProject(normalize({ ...k.werte, product: k.produktId }), k.name); await Projects.put(p); loadProject(p); },
  });
  if (Design.steps) goStep(0, { scroll: false });
  Bearbeiten.init();   // Mitarbeiter mit Produktrechten: Konfigurator direkt hier einrichten (76-bearbeiten.js)
  // Erster Besuch ohne Link: Konfigurator mit Standardmodell, darüber die Produktwelt zur Modellwahl (wiederkehrend: zuletzt geöffnetes Projekt)
  if (firstVisit && !fromUrl && !hash && !K.preview && !roomProduct) setTimeout(() => Shell.drawer.open(), 700);
  setSaveState('saved');
  window.addEventListener('beforeunload', () => { Projects.flush(); });
  // Im Leerlauf vorbereiten: alle Vorlagen und Baureihen einmal bauen, Shader kompilieren, gemeinsame Geometrie hochladen
  const idle = () => new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 1500 }));
  const busy = () => App.view === 'config' && Stage.stats && performance.now() - (App.lastInput || 0) < 1500;
  (async () => {
    await new Promise(r => setTimeout(r, 1200));
    const variants = [...Object.values(PRESETS).map(p => p.state), { series: 'px' }, { series: 'is1ip54' }, { series: 'nt', ntVariant: 'mini' }, { series: 'nt', ntVariant: 'slim' }, { color: '7035', doorFront: 'glass' }, { width: 800, doorStyle: 'double', he: 43 }];
    for (const v of variants) {
      await idle(); while (busy()) await new Promise(r => setTimeout(r, 500));
      // Türliste sofort nach dem (synchronen) Aufbau zurücksetzen – ein währenddessen gestarteter echter Neuaufbau bleibt unberührt
      const saved = Stage.Doors.snapshot();
      let root = null;
      try { root = RackModel.build(normalize({ ...clone(DEFAULT_STATE), ...clone(v) }), { batch: true }); }
      catch (e) { console.warn('Vorbereitung', e); }
      finally { Stage.Doors.restore(saved); }
      if (!root) continue;
      try { await Stage.prepare(root); } catch (e) { console.warn('Vorbereitung', e); }
      Stage.disposeGroup(root);
    }
    App.warm = true;
    // Keine Hintergrund-Grafikjobs: Produktbilder entstehen erst, wenn sie sichtbar werden
  })();
  document.addEventListener('visibilitychange', () => { if (document.hidden) Projects.flush(); });
  // Entwicklung: Bildgenerator setzt nach einem Neuladen automatisch fort (index.html?gen=1)
  if (CONFIG.local && /[?&]gen=1\b/.test(location.search)) {
    window.__noBackground = true; App.project = null;
    // verdeckte Tabs drosseln Zeitgeber auf 1 s – für den Generator durch eine Nachrichtenschleife ersetzen
    window.setTimeout = (f, ms = 0, ...a) => { const t0 = performance.now(); const tick = () => { if (performance.now() - t0 >= ms) f(...a); else { const c = new MessageChannel(); c.port1.onmessage = tick; c.port2.postMessage(0); } }; const c = new MessageChannel(); c.port1.onmessage = tick; c.port2.postMessage(0); return 0; };
    const go = () => import('/tools/generate-assets.js?v=' + Date.now()).then(G => { window.G = G; if (G.pending()) G.resume(); });
    const wait = () => (Stage.root.children.length && !App.building ? setTimeout(go, 1500) : setTimeout(wait, 300)); wait();
  }
  // Einsatz: eingebettet ohne eigene Kopf-/Fußzeile; Rechtslinks aus der Konfiguration; Startprüfung „bereit“
  document.documentElement.classList.toggle('embed', !!CONFIG.embed);
  $$('[data-legal]').forEach(a => { a.href = CONFIG.url(a.dataset.legal); });
  window.__rkOk && window.__rkOk();
  window.RK = { App, set, Stage, Shell, Exporter, Photo, Feas, M: GFX.M, LOCKS, COOLING, BASES, DOORS, ACC, curStep, normalize, goStep, setCam, openChecks, openOptimize, showView, RackModel, GFX, PRESETS, DEFAULT_STATE, MODELS, MODEL_ORDER, PORTFOLIO, presetState, presetsFor, publicPrice, PUBLIC_PRICES, bom, checkReport, P, DEVICES, SERIES, Projects, Previews, Batch, THREE, rearSpace, articleStatus, accessoryStatus, deviceStatus, optionReason, frontSpaceOptions, usableDepthMm, metrics, drawingSVG };
})();

// Freitextmerkmale aus der gemeinsamen Produktdefinition.
document.addEventListener('change', e => { const input = e.target.closest('[data-txt]'); if (input && productOf(App.state)?.definition.characteristics?.some(c => c.id === input.dataset.txt && c.type === 'text')) set({ [input.dataset.txt]: input.value }); });
