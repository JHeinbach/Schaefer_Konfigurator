/* =====================================================================
   UI – Überlagerungen, Prüfbericht, Produktwelt, Projekte, Export, Anfrage
   ===================================================================== */

/* ---------- Meldungen ---------- */
let toastTimer = null;
function toast(msg, { undo: withUndo = false, kind = '', ms = 3800 } = {}) {
  const t = $('#toast');
  t.innerHTML = `${kind === 'err' ? icon('alert', 's') : ''}<span>${esc(msg)}</span>${withUndo ? `<button data-act="undo">Rückgängig</button>` : ''}`;
  t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}
function openDrawer(id) { closeOverlays(true); $('#scrim').classList.add('on'); lockScroll(true); $(id).classList.add('on'); const f = $(id).querySelector('button, input'); f && f.focus({ preventScroll: true }); }
// Dialog öffnen – Breite immer ausdrücklich setzen (sonst erbte z. B. die Anfrage die Breite der Empfehlungen)
function openModal(wide = false) { closeOverlays(true); const m = $('#modal'); m.classList.toggle('wide', !!wide); m.scrollTop = 0; $('#scrim').classList.add('on'); lockScroll(true); m.classList.add('on'); }
// Hintergrund während Dialogen nicht scrollen (wie Porsche)
function lockScroll(on) { document.documentElement.classList.toggle('ovl', on); }
function closeOverlays(keepScrim = false) { $$('.drawer.on, .modal.on, .menu.on, .flyout.on, .isheet.on').forEach(e => e.classList.remove('on')); if (!keepScrim) { $('#scrim').classList.remove('on'); lockScroll(false); } }
addEventListener('scroll', () => { const m = $('#menu'); if (m && m.classList.contains('on')) closeOverlays(); }, { passive: true });

/* ---------- Prüfbericht ---------- */
function openChecks() { renderChecks(); openDrawer('#checkDrawer'); }
function renderChecks() {
  const r = App.report;
  const groups = Object.keys(CHECK_CATS).map(k => [k, r.items.filter(i => i.cat === k)]).filter(([, l]) => l.length);
  const order = { err: 0, warn: 1, info: 2, ok: 3 };
  const fmtV = it => it.value == null ? '' : `${fmtNum(it.value, it.unit === 'kW' ? 2 : 0)} / ${fmtNum(it.limit, it.unit === 'kW' ? 2 : 0)} ${it.unit || ''}`;
  $('#checkDrawer').innerHTML = `<div class="dh"><div><h2 id="chkH">Prüfbericht</h2><p>${esc(configTitle(App.state))}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="db">
      <div class="sumbar"><div class="e"><b class="num">${r.errs}</b><span>Fehler</span></div><div class="w"><b class="num">${r.warns}</b><span>Hinweise</span></div><div class="o"><b class="num">${r.items.filter(i => i.level === 'ok').length}</b><span>erfüllt</span></div></div>
      ${groups.map(([k, list]) => `<div class="cgroup"><h3>${icon(CHECK_ICON[k], 's')}${esc(CHECK_CATS[k].name)}</h3>${list.slice().sort((a, b) => order[a.level] - order[b.level]).map(it => `
        <div class="citem ${it.level}"><span class="lv ${it.level}">${icon(LV_ICON[it.level], 's')}</span><div>
          <div class="t"><span>${esc(it.title)}</span><span class="v num">${esc(fmtV(it))}</span></div>
          <div class="d">${esc(it.detail)}</div>
          ${it.value != null && it.limit && it.level !== 'ok' ? `<div class="meter ${it.level === 'err' ? 'err' : it.level === 'warn' ? 'warn' : ''}"><div class="track"><i style="width:${Math.min(100, Math.round((it.ratio || 0) * 100))}%"></i></div></div>` : ''}
          ${it.fix && it.level !== 'ok' ? `<div class="fix"><button class="btn sm ghost" data-act="fix" data-arg="${esc(JSON.stringify(it.fix))}">${icon('wand', 's')} ${esc(it.fix.label)}</button>${CHECK_STEP[it.cat] ? ` <button class="btn link" style="margin-left:10px;font-size:13px" data-step-go="${CHECK_STEP[it.cat]}">Zum Schritt</button>` : ''}</div>` : ''}
        </div></div>`).join('')}</div>`).join('')}
    </div>
    <div class="df"><button class="btn ghost" data-act="close">Schließen</button><button class="btn dark" data-act="optimize">${icon('wand', 's')} Automatisch optimieren</button></div>`;
}
function applyFix(fix) {
  if (fix.action === 'optimize') { openOptimize(); return; }
  if (fix.action === 'fillBlanks') { const plan = optimizePlan(App.state, { layout: false, blanks: true, infra: false }); if (set(plan.state)) toast('Offene Höheneinheiten mit Blindplatten geschlossen', { undo: true }); }
  else if (fix.patch) { if (set(fix.patch)) toast(`Übernommen: ${fix.label}`, { undo: true }); }
  if ($('#checkDrawer').classList.contains('on')) renderChecks();
}

/* ---------- Produktwelt: sechs Grundmodelle, je 3–5 geprüfte Vorlagen ----------
   Keine Liste aller Maßvarianten: Breite, Höhe, Tiefe und Ausstattung wählt man im Konfigurator. */
function modelFacts(id) {
  const M = MODELS[id], S = SERIES[M.series], v = modelValues(id);
  const load = id === 'nt' ? '3 kg je HE (Slimline 5 kg je HE)' : `${fmtNum(S.loadKg)} kg statisch`;
  return [['Höheneinheiten', v.hes], ['Breite', v.widths], ['Tiefe', v.depths], ['Belastbarkeit', load], ['Schutzart', S.ip], ['Farbe', S.colors.map(c => `${COLORS[c].ral} ${COLORS[c].name}`).join(' oder ')], ['Lieferung', S.delivery]];
}
function presetPriceOf(k) { try { const b = bom(normalize(presetState(k))); return b.complete ? b.netAfter : null; } catch (e) { return null; } }
function renderCatalog() {
  const s = App.state, page = $('#catalogPage');
  const total = MODEL_ORDER.reduce((n, id) => n + presetsFor(id).length, 0);
  const card = (k, p) => { const pr = presetPriceOf(k), cur = s.preset === k; return `<button class="rc" data-act="pwPreset" data-arg="${k}" aria-pressed="${cur}"><span class="ri"><img src="/rack/assets/thumbs/cut-preset-${k}.webp" alt="" loading="lazy" onerror="this.style.visibility='hidden'"></span><span class="rb"><span class="rt">${esc(p.name)}</span><span class="rd">${esc(p.text)}</span><span class="rp">${pr != null ? `<b class="num">${fmtPrice(pr * priceFactor())}</b>` : '<span class="rq">Preis auf Anfrage</span>'}<span>${cur ? 'Geladen' : 'Übernehmen'} ›</span></span></span></button>`; };
  page.innerHTML = `<div class="page-in"><button class="lnk page-back" data-go="config">${icon('left', 's')} Zurück zur Konfiguration</button>
    <div class="page-h"><div><h1>Produktwelt</h1><p>Sechs Grundmodelle von SCHÄFER IT-Systems – jedes im Konfigurator frei einstellbar. Dazu ${total} geprüfte Vorlagen für typische Einsatzzwecke. Alle Maße entsprechen den Komplettschränken im Katalog IT-Rack; Datenstand ${esc(BRAND.dataDate)}.</p></div>
      <button class="btn ghost" data-go="config">${icon('cube', 's')} Zum Konfigurator</button></div>
    <nav class="pw-nav" aria-label="Grundmodelle">${MODEL_ORDER.map((id, i) => `<button class="chip" data-act="pwJump" data-arg="${id}" aria-pressed="${i === 0}">${esc(MODELS[id].name)}</button>`).join('')}</nav>
    ${MODEL_ORDER.map(id => { const M = MODELS[id], pr = modelFromPrice(id), cur = s.model === id, list = presetsFor(id); return `<section class="pw-model" id="pw-${id}" aria-labelledby="pwh-${id}">
      <div class="pw-head">
        <div class="pw-img"><img src="${modelImg(id)}" alt="${esc(M.name)}" loading="lazy" onerror="this.style.visibility='hidden'"></div>
        <div class="pw-info">
          <span class="pw-fam">${esc(SERIES[M.series].family)}${cur ? ' · <b>aktuelles Grundmodell</b>' : ''}</span>
          <h2 id="pwh-${id}">${esc(M.name)}</h2>
          <p class="pw-line">${esc(M.line)}</p>
          <dl class="kv">${modelFacts(id).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
          <div class="pw-acts"><button class="btn primary" data-act="pwModel" data-arg="${id}">${icon('cube', 's')} ${cur ? 'Weiter konfigurieren' : 'Konfigurieren'}</button><a class="btn ghost" href="${esc(M.url)}" target="_blank" rel="noopener">${icon('link', 's')} Produktseite</a><span class="pw-pr">${pr != null ? `ab <b class="num">${fmtPrice(pr * priceFactor())}</b> netto` : 'Preis auf Anfrage'}</span></div>
          <p class="pw-src">Quelle: ${esc(M.src)}</p>
        </div>
      </div>
      <h3 class="pw-sub">Vorlagen <span>${list.length}</span></h3>
      <div class="pw-presets">${list.map(([k, p]) => card(k, p)).join('')}</div>
    </section>`; }).join('')}
  </div>`;
}
// Produktwelt: die Leiste markiert den Abschnitt, der gerade im Blick ist (am Seitenende den letzten).
// Nach einem Klick auf die Leiste gilt sofort das Ziel; während der Scrollfahrt wird nicht umgeschaltet.
const pwSpy = (() => {
  let raf = 0, lockUntil = 0, moved = false;
  const mark = id => $$('.pw-nav .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.arg === id));
  function update() {
    if (App.view !== 'catalog' || performance.now() < lockUntil) return;
    const secs = $$('.pw-model'); if (!secs.length) return;
    const off = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cbar-h')) || 72) + 90;
    let cur = secs[0].id.slice(3);
    for (const sec of secs) if (sec.getBoundingClientRect().top - off <= 0) cur = sec.id.slice(3);
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) cur = secs[secs.length - 1].id.slice(3);
    mark(cur);
  }
  addEventListener('scroll', () => { moved = true; if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }, { passive: true });
  // Ende der eigenen Scrollfahrt (nicht ein älteres scrollend vor deren Beginn) gibt die Markierung wieder frei
  addEventListener('scrollend', () => { if (performance.now() < lockUntil && !moved) return; lockUntil = 0; update(); });
  return { lock(id) { mark(id); moved = false; lockUntil = performance.now() + 2000; }, update };
})();
function fitsText(p) {
  const f = p.fits; if (!f) return 'Universell';
  const parts = [];
  if (f.series) parts.push(f.series.map(x => SERIES[x] ? SERIES[x].short : x).join(', '));
  if (f.w) parts.push('Breite ' + (Array.isArray(f.w) ? f.w.map(v => fmtNum(v)).join('/') : fmtNum(f.w)) + ' mm');
  if (f.d) parts.push('Tiefe ' + fmtNum(f.d) + ' mm');
  if (f.h) parts.push('Höhe ' + fmtNum(f.h) + ' mm');
  if (f.he) parts.push(f.he + ' HE');
  return parts.join(' · ');
}
function openProduct(id) {
  const p = productById(id); if (!p) return;
  const s = App.state, fits = productsFor(s).includes(p), qty = s.accessories[p.id] || 0;
  const specRows = Object.entries(p.specs || {});
  if (p.dims) specRows.push(['Abmessungen', typeof p.dims === 'string' ? p.dims : Object.entries(p.dims).map(([k, v]) => `${k} ${v}`).join(' · ')]);
  if (p.kg) specRows.push(['Gewicht', `${fmtNum(p.kg, p.kg < 10 ? 1 : 0)} kg`]);
  if (p.pdu) specRows.push(['Abgänge', [p.pdu.c13 && `${p.pdu.c13} × C13`, p.pdu.c19 && `${p.pdu.c19} × C19`, p.pdu.sch && `${p.pdu.sch} × Schuko`].filter(Boolean).join(' · ')], ['Anschluss', `${p.pdu.ph === 3 ? '3~' : '1~'} ${p.pdu.amp} A · ${fmtNum(p.pdu.kw, 1)} kW`], ['Bauform', p.pdu.mount === '0U' ? `0 HE, ${fmtNum(p.pdu.len)} mm` : '19" / 1 HE']);
  const price = priceOf(p.id);
  let action = '';
  if (p.pdu && fits) action = `<button class="btn primary" data-act="usePdu" data-arg="${esc(p.id)}">${icon('bolt', 's')} Als PDU verwenden</button>`;
  else if (fits) action = qty ? `<div class="row" style="flex:1"><div class="l"><div class="t">In der Konfiguration</div></div>${stepper('acc.' + p.id, qty, 0, 99, 'acc')}</div>` : `<button class="btn primary" data-act="acc" data-arg="acc.${esc(p.id)}|1">${icon('plus', 's')} Zur Konfiguration hinzufügen</button>`;
  $('#prodDrawer').innerHTML = `<div class="dh"><div><p style="margin:0 0 4px;text-transform:uppercase;font-size:11px;font-weight:700;letter-spacing:.06em">${esc(p.sub || '')}</p><h2>${esc(p.name)}</h2><p class="num">Art.-Nr. ${esc(p.id)}${p.colors ? ` (RAL 7035) · ${esc(p.colors['9005'] || '')} (RAL 9005)` : p.idAlt ? ' / ' + esc(p.idAlt) : ''}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="db">
      <div class="hero" id="prodHero" style="aspect-ratio:5/3;margin-top:16px;display:grid;place-items:center;color:var(--ink-4)">${icon(CAT_ICON[p.cat] || 'cube', 'l')}</div>
      ${callout(fits ? 'info' : 'warn', fits ? `Passt zur aktuellen Konfiguration (${esc(configTitle(s))}).` : `Passt nicht zur aktuellen Konfiguration. Geeignet für: ${esc(fitsText(p))}.`)}
      ${specRows.length ? `<table class="spec" style="margin-top:14px"><tbody>${specRows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}<tr><th>Eignung</th><td>${esc(fitsText(p))}</td></tr><tr><th>Preis netto</th><td>${price != null ? `${fmtPrice(price)} (SCHÄFER Shop)` : 'auf Anfrage'}</td></tr></tbody></table>` : ''}
    </div>
    <div class="df">${action || '<span class="hint" style="margin:0">Für diese Konfiguration nicht wählbar.</span>'}</div>`;
  openDrawer('#prodDrawer');
  Previews.request(p.id, url => { const h = $('#prodHero'); if (url && h) h.innerHTML = `<img src="${url}" alt="${esc(p.name)}">`; });
}
/* ---------- Projekte ---------- */
async function renderProjects() {
  const list = await Projects.list(), f = Projects.folder;
  $('#projCount').textContent = list.length;
  const fmtD = t => new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  $('#projectsPage').innerHTML = `<div class="page-in"><button class="lnk page-back" data-go="config">${icon('left', 's')} Zurück zur Konfiguration</button>
    <div class="page-h"><div><h1>Projekte</h1><p>Jede Änderung wird automatisch gespeichert. Ein neues Projekt lässt alle bisherigen unverändert.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-act="importProj">${icon('upload', 's')} Projektdatei öffnen</button><button class="btn primary" data-act="newProj">${icon('plus', 's')} Neues Projekt</button></div></div>
    <div class="folder">${icon('folder', 'l')}<div class="grow"><div class="t">${f.linked ? `Projektverzeichnis „${esc(f.name)}“` : 'Projektverzeichnis'}</div><div class="d">${f.linked ? 'Jedes Projekt liegt dort zusätzlich als eigene Datei „Name (ID).rack.json“ und wird bei jeder Änderung aktualisiert.' : f.supported ? (f.name ? `Zuletzt verknüpft: „${esc(f.name)}“ – Zugriff erneut erlauben, um die Synchronisierung fortzusetzen.` : 'Einen Ordner verknüpfen, um alle Projekte zusätzlich als Dateien abzulegen (z. B. im Netzlaufwerk).') : 'Ordnersynchronisierung erfordert Chrome oder Edge. Projekte bleiben im Browser gespeichert und lassen sich als Datei exportieren.'}</div></div>
      ${f.supported ? (f.linked ? `<button class="btn sm ghost" data-act="syncFolder">${icon('download', 's')} Aus Ordner einlesen</button><button class="btn sm ghost" data-act="unlinkFolder">Trennen</button>` : `<button class="btn sm dark" data-act="linkFolder">${icon('link', 's')} ${f.name ? 'Zugriff erlauben' : 'Ordner verknüpfen'}</button>`) : ''}</div>
    ${list.length ? `<div class="plist">${list.map(p => `<article class="pj ${App.project && p.id === App.project.id ? 'cur' : ''}"><div class="pv" data-act="openProj" data-arg="${p.id}" role="button" tabindex="0" aria-label="${esc(p.name)} öffnen">${p.thumb ? `<img src="${p.thumb}" alt="">` : icon('rack', 'l')}</div>
      <div class="pb"><div class="t">${esc(p.name)}</div><div class="m">${esc(p.title || '')}</div><div class="m">Geändert ${fmtD(p.updated)} · <span class="num">${esc(p.code || '')}</span></div><div class="m">${p.net != null ? `<b class="num" style="color:var(--ink)">${fmtPrice(p.net)}</b> netto` : 'Preis auf Anfrage'}</div></div>
      <div class="acts">${App.project && p.id === App.project.id ? `<span class="pill ok">${icon('check', 's')} Geöffnet</span>` : `<button class="btn sm dark" data-act="openProj" data-arg="${p.id}">Öffnen</button>`}<button class="btn sm ghost" data-act="dupProj" data-arg="${p.id}">${icon('copy', 's')} Duplizieren</button><button class="btn sm ghost" data-act="fileProj" data-arg="${p.id}">${icon('download', 's')} Datei</button><button class="btn sm ghost" data-act="delProj" data-arg="${p.id}" aria-label="Löschen">${icon('trash', 's')}</button></div></article>`).join('')}</div>` : `<div class="empty">Noch keine Projekte.</div>`}
  </div>`;
}
async function refreshProjCount() { try { $('#projCount').textContent = (await Projects.list()).length; } catch (e) {} }
function loadProject(p) {
  App.project = p; App.hist = []; App.fut = []; App.ui.sel = null;
  App.step = Math.min(ACC.length - 1, p.step ?? 0);
  $('#projName').value = p.name;
  applyState(normalize(p.state), { fit: true });
  Projects.meta('last', p.id).catch(() => {});
  refreshProjCount();
}
async function newProject() {
  await Projects.flush();
  const p = Projects.newProject(normalize(DEFAULT_STATE));
  await Projects.put(p); loadProject(p); App.step = 0; renderAll(); showView('config');
  toast('Neues Projekt angelegt – das bisherige bleibt gespeichert');
}
let saveThumbTimer = null;
function saveSoon() {
  if (!App.project) return;
  Projects.autosave(App.project, App.state, { net: App.bom.complete ? App.bom.netAfter : null, code: articleStatus(App.state).art, title: configTitle(App.state), step: App.step });
  saveThumbSoon();
}
// Projekt-Vorschaubild aus dem ohnehin berechneten Standbild „Perspektive“ – nie ein zusätzliches Rendering
// (früher entstand nach jeder Änderung synchron ein Bild auf der Grafikkarte → spürbares Stocken)
function saveThumbSoon(tries = 0) {
  clearTimeout(saveThumbTimer);
  saveThumbTimer = setTimeout(() => {
    if (!App.project || App.view !== 'config' || document.hidden) { if (tries < 30) saveThumbSoon(tries + 1); return; }
    const hero = Shell.views.thumbFull('hero');
    if (!hero) { if (tries < 30) saveThumbSoon(tries + 1); return; }
    const proj = App.project, im = new Image();
    im.onload = () => {
      if (App.project !== proj) return;
      try {
        const c = document.createElement('canvas'); c.width = 480; c.height = 300; const sc = Math.max(480 / im.width, 300 / im.height);
        c.getContext('2d').drawImage(im, (480 - im.width * sc) / 2, (300 - im.height * sc) / 2, im.width * sc, im.height * sc);
        proj.thumb = c.toDataURL('image/jpeg', 0.82); Projects.autosave(proj, App.state, { step: App.step });
      } catch (e) {}
    };
    im.src = hero;
  }, tries ? 3000 : 2500);
}
function setSaveState(st) {
  const el = $('#saveState'); el.dataset.s = st; el.title = st === 'saving' ? 'Speichert …' : st === 'error' ? 'Nicht gespeichert' : 'Automatisch gespeichert' + (Projects.folder.linked ? ` · Ordner „${Projects.folder.name}“` : ' im Browser');
  el.querySelector('span').textContent = st === 'saving' ? 'Speichert …' : st === 'error' ? 'Nicht gespeichert' : Projects.folder.linked ? `Gespeichert · ${Projects.folder.name}` : 'Gespeichert';
}

/* ---------- Export ---------- */
async function doExport(k) {
  const s = App.state; closeOverlays();
  try {
    if (k === 'glb') { toast('3D-Modell wird erstellt …', { ms: 8000 }); await Exporter.glb(s); toast('GLB exportiert – in Blender: Datei › Importieren › glTF 2.0'); }
    else if (k === 'usdz') { toast('AR-Modell wird erstellt …', { ms: 8000 }); await Exporter.usdz(s); toast('USDZ exportiert'); }
    else if (k === 'dxf') { Exporter.dxf(s); toast('DXF-Aufstellplan exportiert (Einheit mm)'); }
    else if (k === 'svg') { Exporter.svg(s); toast('Technische Zeichnung exportiert'); }
    else if (k === 'csv') { Exporter.csv(s); toast('Stückliste exportiert'); }
    else if (k === 'png' || k === 'png8' || k === 'pngT') {
      // Große Renderings entstehen gekachelt im Hintergrund – die Seite bleibt bedienbar, der Fortschritt steht in der Meldung
      if (Stage.exporting) { toast('Es wird bereits ein Rendering berechnet – bitte einen Moment warten.'); return; }
      const [w, h, tr, label] = { png: [3840, 2160, false, 'Rendering 4K'], png8: [7680, 4320, false, 'Rendering 8K'], pngT: [3000, 3000, true, 'Freigestelltes Rendering'] }[k];
      let pct = -1; const prog = f => { const p = Math.min(99, Math.floor(f * 100)); if (p !== pct) { pct = p; toast(`${label} wird berechnet … ${p} %`, { ms: 120000 }); } };
      prog(0); await new Promise(r => setTimeout(r, 30));
      await Exporter.png(s, w, h, tr, 64, prog);
      toast(`${label} exportiert (${fmtNum(w)} × ${fmtNum(h)} Pixel)`);
    }
    else if (k === 'json') { await Projects.flush(); Exporter.json(App.project); toast('Projektdatei exportiert'); }
    else if (k === 'pdf') printDoc();
  } catch (e) { console.error(e); toast('Export fehlgeschlagen: ' + e.message, { kind: 'err', ms: 6000 }); }
}
function openExportMenu(anchor) {
  const m = $('#menu'), r = anchor.getBoundingClientRect();
  m.innerHTML = `<div class="lbl">Export</div>${EXPORTS.map(e => `<button role="menuitem" data-act="export" data-arg="${e.k}"><span class="ext" style="font-size:10px;font-weight:800;color:var(--ink-3)">${e.ext}</span><span><span class="t">${e.t}</span><br><span class="d">${e.d}</span></span></button>`).join('')}<hr><div class="lbl">Import</div>
    <button role="menuitem" data-act="importProj">${icon('upload', 's')}<span><span class="t">Projektdatei öffnen</span><br><span class="d">.rack.json</span></span></button>
    ${CONFIG.internal ? `<div class="lbl">Intern (Vertrieb)</div><button role="menuitem" data-act="importCsv">${icon('file', 's')}<span><span class="t">Preisliste einlesen</span><br><span class="d">CSV: Artikelnummer; Preis netto</span></span></button>
    <button role="menuitem" data-act="importGlb">${icon('cube', 's')}<span><span class="t">CAD-Modell einblenden</span><br><span class="d">GLB aus SCHÄFER-CAD zum Abgleich</span></span></button>${Object.keys(PRICE_OVERRIDES).length ? `<button role="menuitem" data-act="clearPrices">${icon('trash', 's')}<span><span class="t">Preisliste entfernen</span><br><span class="d">${plural(Object.keys(PRICE_OVERRIDES).length, 'Preis', 'Preise')} eingelesen</span></span></button>` : ''}` : ''}`;
  placeMenu(m, r);
}
async function importPriceCsv(file) {
  const text = (await file.text()).replace(/^\uFEFF/, ''); let n = 0;
  // Trennzeichen je Datei: Semikolon (Excel DE), Tabulator oder Komma – das Komma nie als Trenner, wenn Semikolon/Tab vorkommen
  const sep = /;/.test(text) ? ';' : /\t/.test(text) ? '\t' : ',';
  const split = line => line.split(new RegExp(`${sep === '\t' ? '\\t' : sep}(?=(?:[^"]*"[^"]*")*[^"]*$)`)).map(c => c.replace(/^"|"$/g, '').trim());
  // Zahlen deutsch oder englisch: 1.234,50 · 1234,50 · 1,234.50 · 1234.50 · 899 €
  const num = str => {
    let t = String(str).replace(/[\s€]|EUR/gi, '');
    if (!/^-?[\d.,]+$/.test(t)) return NaN;
    const c = t.lastIndexOf(','), d = t.lastIndexOf('.');
    if (c >= 0 && d >= 0) t = c > d ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
    else if (c >= 0) t = /^\d{1,3}(,\d{3})+$/.test(t) && sep !== ',' ? t.replace(/,/g, '') : t.replace(',', '.');
    else if (d >= 0 && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    return parseFloat(t);
  };
  for (const line of text.split(/\r?\n/)) {
    const cells = split(line);
    if (cells.length < 2) continue;
    const id = cells[0].replace(/\s/g, ''), pr = num(cells[cells.length - 1]);
    if (/^[A-Z0-9]{6,14}$/i.test(id) && isFinite(pr) && pr >= 0) { PRICE_OVERRIDES[id] = pr; n++; }
  }
  await Projects.meta('prices', { ...PRICE_OVERRIDES }).catch(() => {});
  applyState(App.state, { rebuild: false });
  toast(n ? `${plural(n, 'Preis', 'Preise')} aus der Preisliste übernommen` : 'Keine gültigen Zeilen gefunden (Format: Artikelnummer;Preis)', { kind: n ? '' : 'err' });
}
async function importGlb(file) {
  const url = URL.createObjectURL(file);
  const gltf = await new GLTFLoader().loadAsync(url); URL.revokeObjectURL(url);
  const obj = gltf.scene; const b = new THREE.Box3().setFromObject(obj), sz = b.getSize(new THREE.Vector3());
  if (Math.max(sz.x, sz.y, sz.z) > 20) obj.scale.setScalar(0.001);                  // CAD in mm
  const b2 = new THREE.Box3().setFromObject(obj); obj.position.y -= b2.min.y; obj.position.x += 0; obj.name = 'CAD-Abgleich: ' + file.name;
  obj.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; o.material.depthWrite = false; } });
  const old = Stage.helpers.getObjectByName('CAD'); if (old) Stage.helpers.remove(old);
  const g = new THREE.Group(); g.name = 'CAD'; g.add(obj); Stage.helpers.add(g);
  toast(`CAD-Modell „${file.name}“ halbtransparent eingeblendet`);
}

/* ---------- Angebotsunterlage (Druck/PDF) ---------- */
function printDoc() {
  const s = App.state, b = App.bom, img = Stage.render(2000, 1400, { view: 'iso' });
  const date = new Date().toLocaleDateString('de-DE');
  $('#printDoc').innerHTML = `<div class="ph"><img src="/rack/assets/schaefer-it-systems-logo.png" alt="SCHÄFER IT-Systems"><div style="text-align:right;font-size:9pt">Konfiguration vom ${date}<br>${esc(App.project ? App.project.name : '')}</div></div>
    <h1>${esc(configTitle(s))}</h1><div style="font-size:10pt;margin-bottom:4mm">Bestell-Nr. ${esc(articleStatus(s).art)} · ${esc(delivery(s).label)} · ${esc(delivery(s).days)}</div>
    <img class="hero2" src="${img}" alt="">
    <h2>Technische Daten</h2><table><tbody>${techRows(s).map(([k, v]) => `<tr><td style="width:40%">${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</tbody></table>
    <h2>Prüfbericht</h2><table><tbody>${App.report.items.filter(i => i.cat !== 'info' || i.level !== 'ok').map(i => `<tr><td style="width:18%">${{ ok: 'erfüllt', info: 'Hinweis', warn: 'Warnung', err: 'Fehler' }[i.level]}</td><td><b>${esc(i.title)}</b> – ${esc(i.detail)}</td></tr>`).join('')}</tbody></table>
    <h2 class="pb">Stückliste</h2><table class="bomp"><thead><tr><th class="nw">Pos.</th><th class="nw">Bestell-Nr.</th><th>Bezeichnung</th><th class="r">Menge</th><th class="r">Einzel</th><th class="r">Gesamt</th></tr></thead><tbody>${b.lines.map((l, i) => `<tr><td class="nw">${i + 1}</td><td class="nw num">${esc(l.id || '–')}</td><td><b>${esc(l.name)}</b><br>${esc(l.detail || '')}</td><td class="r">${fmtNum(l.qty)}</td><td class="r">${l.unit != null ? fmtPrice(l.unit) : 'auf Anfrage'}</td><td class="r">${l.total != null ? fmtPrice(l.total) : '–'}</td></tr>`).join('')}</tbody>
    <tfoot>${b.complete ? `<tr><td colspan="5"><b>Summe netto</b></td><td class="r"><b>${fmtPrice(b.netAfter)}</b></td></tr><tr><td colspan="5">MwSt. ${Math.round(BRAND.vat * 100)} %</td><td class="r">${fmtPrice(b.vat)}</td></tr><tr><td colspan="5"><b>Gesamt brutto</b></td><td class="r"><b>${fmtPrice(b.gross)}</b></td></tr>` : `<tr><td colspan="6"><b>Gesamtpreis auf Anfrage</b></td></tr>`}</tfoot></table>
    <h2 class="pb">Technische Zeichnung</h2><div class="drawing2">${drawingSVG(s)}</div>
    <div class="foot">${esc(priceLegal(b))}; alle übrigen Positionen auf Anfrage. Verbindliches Angebot: SCHÄFER IT-Systems, ${esc(BRAND.phone)}, ${esc(BRAND.email)}. Maße und Bestellnummern nach ${esc(articleStatus(s).src)}; technische Änderungen vorbehalten.</div>`;
  setTimeout(() => window.print(), 250);
}

/* ---------- Anfrage ---------- */
function openRequest() {
  const s = App.state, b0 = App.bom, src = priceSources(b0).list ? 'Preisliste' : 'SCHÄFER Shop', api = CONFIG.requestEndpoint;
  $('#modal').innerHTML = `<div class="dh"><div><h2>Jetzt anfragen</h2><p>${esc(configTitle(s))}${b0.complete ? ` · ${fmtPrice(b0.netAfter)} netto (${src})` : ''}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <form class="db" id="reqForm" style="padding-top:18px">
      <div class="grid2"><div class="field"><label for="rqName">Name</label><input id="rqName" autocomplete="name" required></div><div class="field"><label for="rqCompany">Unternehmen</label><input id="rqCompany" autocomplete="organization" required></div></div>
      <div class="grid2"><div class="field"><label for="rqMail">E-Mail</label><input id="rqMail" type="email" autocomplete="email" required></div><div class="field"><label for="rqPhone">Telefon</label><input id="rqPhone" type="tel" autocomplete="tel"></div></div>
      <div class="grid2"><div class="field"><label for="rqSite">Standort / Lieferort</label><input id="rqSite" autocomplete="address-level2"></div><div class="field"><label for="rqDate">Gewünschter Liefertermin</label><input id="rqDate" type="month"></div></div>
      <div class="field"><label for="rqNote">Anmerkungen</label><textarea id="rqNote" rows="3" placeholder="z. B. Anzahl, Aufstellort, Montage vor Ort"></textarea></div>
      ${api ? `<label class="consent"><input type="checkbox" id="rqConsent" required> <span>Ich bin einverstanden, dass SCHÄFER IT-Systems meine Angaben zur Bearbeitung der Anfrage verwendet. Hinweise in der <a href="${esc(CONFIG.url('privacy'))}" target="_blank" rel="noopener">Datenschutzerklärung</a>.</span></label>`
        : `<p class="hint">Die Anfrage wird mit Konfiguration und Stückliste in Ihrem E-Mail-Programm an ${esc(BRAND.requestEmail || BRAND.email)} vorbereitet. Es werden keine Daten an Dritte übertragen.</p>`}
    </form>
    <div class="df"><button class="btn ghost" data-act="export" data-arg="pdf">${icon('print', 's')} PDF beilegen</button><button class="btn primary" type="submit" form="reqForm" id="rqSend">${icon('mail', 's')} ${api ? 'Anfrage senden' : 'Anfrage vorbereiten'}</button></div>`;
  openModal();
  $('#reqForm').addEventListener('submit', async e => {
    e.preventDefault();
    const v = id => $('#' + id).value.trim();
    const st = App.state, b = App.bom, art = articleStatus(st).art, lsrc = priceSources(b).list ? 'Preisliste' : 'SCHÄFER Shop';
    const lines = b.lines.map((l, i) => `${i + 1}. ${l.qty} × ${l.name}${l.id ? ` (Bestell-Nr. ${l.id})` : ''}`).join('\n');
    const contact = { name: v('rqName'), unternehmen: v('rqCompany'), email: v('rqMail'), telefon: v('rqPhone'), standort: v('rqSite'), wunschtermin: v('rqDate'), anmerkungen: v('rqNote') };
    const body = `Sehr geehrte Damen und Herren,\n\nbitte senden Sie mir ein Angebot für folgende Konfiguration:\n\n${configTitle(st)}\nBestellnummer: ${art}${b.complete ? `\nPreis netto (${lsrc}): ${fmtPrice(b.netAfter)}` : ''}\n\nStückliste:\n${lines}\n\nName: ${contact.name}\nUnternehmen: ${contact.unternehmen}\nE-Mail: ${contact.email}\nTelefon: ${contact.telefon}\nStandort: ${contact.standort}\nWunschtermin: ${contact.wunschtermin}\n\n${contact.anmerkungen}\n\nProjekt: ${App.project ? App.project.name : ''}`;
    const mail = () => { location.href = `mailto:${BRAND.requestEmail || BRAND.email}?subject=${encodeURIComponent('Anfrage Rack-Konfiguration – ' + art)}&body=${encodeURIComponent(body)}`; };
    if (!api) { mail(); closeOverlays(); toast('Anfrage im E-Mail-Programm vorbereitet'); return; }
    // Schnittstelle der Website (z. B. TYPO3-Formular/CRM): Kontakt, Konfiguration und Stückliste als JSON
    const btn = $('#rqSend'); btn.disabled = true;
    try {
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        kontakt: contact, titel: configTitle(st), bestellnummer: art, zustand: canonicalState(st),
        stueckliste: b.lines.map(l => ({ gruppe: l.group, bestellnummer: l.id, bezeichnung: l.name, menge: l.qty, einzelpreis: l.unit, quelle: l.src })),
        summeNetto: b.complete ? b.netAfter : null, erstellt: new Date().toISOString() }) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      closeOverlays(); toast('Vielen Dank – Ihre Anfrage ist bei SCHÄFER IT-Systems eingegangen.', { ms: 6000 });
    } catch (err) {
      console.warn('Anfrage', err); btn.disabled = false;
      toast('Die Anfrage konnte nicht gesendet werden – sie wird stattdessen im E-Mail-Programm vorbereitet.', { kind: 'err', ms: 6000 }); mail();
    }
  });
}
