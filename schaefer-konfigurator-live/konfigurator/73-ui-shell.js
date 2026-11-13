/* =====================================================================
   UI – Hülle (wie Rack-Konfigurator): Ansichten (Standbilder mit Überblendung),
   Ausstattungssuche, Empfehlungen (Vorlagen), Produktwechsel, Vergleich,
   Konfigurationscode, Szene, technische Daten und Zusammenfassung
   ---------------------------------------------------------------------
   Inhalt
     1. Menüplatzierung, Bildspeicher (IndexedDB)
     2. Galerie mit festen Ansichten
     3. Ausstattungssuche
     4. Empfehlungen (Vorlagen)
     5. Produkt wechseln, technische Daten, Vergleich
     6. Konfigurationscode (Endproduktnummer + Link)
     7. Szene anpassen, Zusammenfassung
     8. Scroll-Spy, Konfigurationsleiste, Produktwelt (Seiteneinblendung „Unsere Produkte“)
     9. Aktionen registrieren
   ===================================================================== */
function placeMenu(m, r) {
  m.style.maxHeight = 'none'; m.scrollTop = 0;
  const w = m.offsetWidth || 320, need = m.scrollHeight, above = r.top - 22, below = innerHeight - r.bottom - 20;
  const up = need > below && above > below;
  m.style.maxHeight = Math.max(160, Math.min(need, up ? above : below)) + 'px';
  m.style.left = Math.max(12, Math.min(innerWidth - w - 12, up ? r.left : r.right - w)) + 'px';
  if (up) { m.style.top = 'auto'; m.style.bottom = (innerHeight - r.top + 10) + 'px'; }
  else { m.style.bottom = 'auto'; m.style.top = (r.bottom + 8) + 'px'; }
  m.classList.add('on'); $('#scrim').classList.add('on'); $('#scrim').style.background = 'transparent'; $('#scrim').style.backdropFilter = 'none';
}
const nextFrame = () => new Promise(r => requestAnimationFrame(r));
/* Standbilder als Daten-Adresse statt blob:-Adresse: eine blob:-Adresse wird beim Aufräumen des Bildspeichers
   freigegeben, während Zusammenfassung, Vergleich oder Info-Panel sie noch zeigen – dann erschien ein kaputtes Bild.
   Daten-Adressen bleiben gültig, solange irgendein <img> sie hält (auch Safari mit Blobs aus IndexedDB). */
const dataUrlOf = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });

/* ---------- kleiner Bildspeicher (IndexedDB): geglättete Standbilder bleiben über das Neuladen erhalten ---------- */
const ShotStore = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('skp-standbilder', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('s', mode), st = t.objectStore('s'); const q = fn(st); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)).catch(() => null), put: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => null), del: k => tx('readwrite', s => s.delete(k)).catch(() => null) };
})();

const Shell = (() => {
  /* ---------- Galerie: Ansichten wie beim Porsche-Konfigurator ----------
     Keine Grafiklast beim Nutzer: je Ansicht entsteht einmalig ein geglättetes Echtzeitbild (wenige Durchläufe,
     nur im Leerlauf, eine Ansicht nach der anderen), danach im Browser gespeichert. */
  const SHOT_VERSION = 'werkstattlicht1';   // erhöhen, wenn sich Kamera, Licht oder Modelle ändern – gespeicherte Standbilder werden dann neu gerechnet
  const views = (() => {
    const mem = new Map();
    let cur = 'hero', key = null, entry = {}, token = 0, rasterBusy = false, photoOn = false, flip = 0, mode = 'gallery';
    const strip = $('#views'), photo = $('#photo'), imgs = [...photo.querySelectorAll('img')], wrap = $('#stageWrap');
    const aspectBucket = () => { const [w, h] = Stage.size; return Math.round(Math.min(1.5, w / Math.max(1, h)) * 10) / 10; };
    const viewKey = (a = aspectBucket()) => fnv(JSON.stringify({ v: SHOT_VERSION, materials: Stage.materialRevision, shots: Stage.shotOrder.map(id => [id, Stage.shots[id]]), s: canonicalState(App.state), e: App.ui.env, sd: App.ui.sides, ex: App.ui.example !== false, a, q: GFX.quality.level === 'standard' ? 's' : 'h' }));
    const rasterSamples = () => ({ standard: 8, high: 16, ultra: 32 }[GFX.quality.level] || 16);
    const VL = () => Stage.shotOrder.map(id => ({ id, label: Stage.shots[id].label }));
    const idx = () => Math.max(0, VL().findIndex(v => v.id === cur));
    const lbl = v => v.label;
    let prevEntry = {};
    function renderStrip() {
      patchHTML(strip, VL().map((v, i) => { const e = entry[v.id] || prevEntry[v.id]; return `<button class="vw${entry[v.id] ? '' : ' wait'}" style="--vi:${i}" role="tab" data-view="${v.id}" aria-selected="${v.id === cur}" title="${esc(lbl(v))}"><img src="${e ? e.thumb : ''}" alt="" draggable="false"><span class="vl">${esc(lbl(v))}</span><i class="vp"></i></button>`; }).join(''));
    }
    function updateThumb(id) {
      const b = strip.querySelector(`[data-view="${id}"]`); if (!b) return renderStrip();
      const e = entry[id] || prevEntry[id]; b.classList.toggle('wait', !entry[id]);
      const im = b.querySelector('img'); if (e && im.getAttribute('src') !== e.thumb) im.src = e.thumb;
    }
    function markSelected() { strip.querySelectorAll('.vw').forEach(b => b.setAttribute('aria-selected', b.dataset.view === cur)); const b = strip.querySelector('[aria-selected="true"]'); if (b) { const left = b.offsetLeft, right = left + b.offsetWidth; if (left < strip.scrollLeft || right > strip.scrollLeft + strip.clientWidth) strip.scrollTo({ left: left - (strip.clientWidth - b.offsetWidth) / 2, behavior: reduced() ? 'instant' : 'smooth' }); } }
    function counter() { const c = $('#gCount'); if (c) c.textContent = `${idx() + 1} / ${VL().length}`; const l = $('#gLabel'); const v = VL()[idx()]; if (l && v) l.textContent = lbl(v); }
    async function showImage(url, dir = 0) {
      const next = imgs[flip ^ 1], prev = imgs[flip];
      next.style.transition = 'none'; next.classList.remove('on');
      next.style.transform = dir ? `translateX(${dir * 3}%) scale(1.01)` : 'scale(1.012)';
      if (next.getAttribute('src') !== url) { next.src = url; try { await next.decode(); } catch (e) { return; } }
      if (mode !== 'gallery') return;
      void next.offsetWidth; next.style.transition = ''; next.style.transform = '';
      next.classList.add('on'); prev.classList.remove('on'); prev.style.transform = dir ? `translateX(${-dir * 3}%) scale(1.01)` : '';
      flip ^= 1; photoOn = true; note();
      $('#stageLoader').classList.add('hide');
    }
    function hideImage() { imgs.forEach(i => i.classList.remove('on')); photoOn = false; note(); }
    async function refreshKey() {
      if (!App.state || !Stage.shotOrder.length) return;
      const k = viewKey(); if (k === key) return;
      key = k; const tok = ++token;
      if (Object.keys(entry).length) prevEntry = entry;
      entry = mem.get(k) || {};
      mem.set(k, entry); if (mem.size > 10) mem.delete(mem.keys().next().value);
      if (!VL().some(v => v.id === cur)) cur = 'hero';
      renderStrip(); counter();
      try {
        const rec = await ShotStore.get('sv:' + k);
        if (tok !== token) return;
        if (rec && rec.shots) for (const [id, v] of Object.entries(rec.shots)) if (v.blob && !entry[id]) { const full = await dataUrlOf(v.blob).catch(() => null); if (tok !== token) return; if (full && !entry[id]) { entry[id] = { full, thumb: v.thumb, blob: v.blob }; updateThumb(id); } }
      } catch (e) {}
      if (tok !== token) return;
      if (mode === 'gallery') { if (entry[cur]) showImage(entry[cur].full); else { Stage.applyShot(cur, { dur: 0 }); Stage.renderOnce(); hideImage(); } }
      pump();
    }
    function show(id, { animate = true, dir = 0, automatic = false } = {}) {
      follower.cancel(); if (!automatic) { follower.manual(); spy.manual(950); }
      if (!Stage.shots[id]) id = 'hero';
      if (!Stage.shots[id]) return;
      if (!dir) { const a = idx(), b = VL().findIndex(v => v.id === id); dir = b > a ? 1 : b < a ? -1 : 0; }
      cur = id;
      const sh = Stage.shots[id];
      App.ui.doors = sh.doors === 'open';
      // Die Bühne ist immer live und frei drehbar: feste Ansichten sind Kamerafahrten, keine Bildwechsel
      if (mode !== '3d') setMode('3d', { animate: false });
      Stage.applyShot(id, { dur: animate && canFly() ? 'auto' : 0 });
      hideImage();
      markSelected(); counter();
      $('#tDoors').setAttribute('aria-pressed', App.ui.doors);
      App.camView = id;
      note(); pump(); preloadNeighbours();
    }
    let flying = false;
    const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canFly = () => !reduced() && App.view === 'config' && !App.building && Stage.root.children.length > 0 && !Stage.contextLost && !Stage.exporting && Stage.visible && !document.hidden;
    function endFly() { if (!flying) return; flying = false; ++modeTok; wrap.classList.remove('flying'); Stage.setMode('gallery'); note(); }
    function flyTo(id) {
      const tok = ++modeTok; flying = true;
      hint(false); note();
      wrap.classList.add('flying');
      Stage.setMode('fly');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (tok !== modeTok) return;
        hideImage();
        const dur = Stage.applyShot(id, { dur: 'auto' }) || 0;
        setTimeout(() => {
          if (tok !== modeTok) return;
          wrap.classList.remove('flying');
          if (entry[id]) showImage(entry[id].full);
          setTimeout(() => { if (tok !== modeTok) return; flying = false; Stage.setMode('gallery'); note(); }, entry[id] ? 800 : 450);
        }, dur + 40);
      }));
    }
    // Ausstattung rechts gewählt bzw. Abschnitt erreicht: passende feste Ansicht anfliegen (auch zurück aus freier Drehung).
    // Nicht, solange jemand gerade selbst im Modell dreht oder zoomt.
    const follower = createViewFollower({
      isActive: () => App.view === 'config',
      isReady: () => !App.building && !Stage.exporting && !Stage.contextLost && !Stage.controls.interacting && Stage.idleMs >= 700,
      show: (id, opts) => show(Stage.shots[id] ? id : 'hero', { ...opts, automatic: true }),
    });
    const suggest = (id, opts) => follower.suggest(id, opts);
    const takeControl = () => { const at = spy.current(); follower.manual(at && (at.feature || at.sec)); spy.manual(1200); hint(false); };
    Stage.controls.addEventListener('start', takeControl);
    Stage.controls.addEventListener('input', takeControl);
    $('#stage').addEventListener('wheel', takeControl, { capture: true, passive: true });
    const decoded = new Set();
    function preloadNeighbours() {
      const i = idx(), L = VL(); if (!L.length) return;
      for (const d of [1, -1, 2]) { const v = L[(i + d + L.length) % L.length], e = entry[v.id]; if (e && !decoded.has(e.full)) { decoded.add(e.full); const im = new Image(); im.src = e.full; im.decode().catch(() => {}); } }
    }
    const step = d => { const L = VL(), i = (idx() + d + L.length) % L.length; show(L[i].id, { dir: d }); };
    let hintT = null;
    const touch = () => window.matchMedia && matchMedia('(hover: none)').matches;
    const hint = on => {
      const h = $('#dragHint'); clearTimeout(hintT);
      if (!on) { h.classList.remove('on'); return; }
      const t = h.querySelector('.dh-t'), sm = h.querySelector('small');
      if (t) t.textContent = touch() ? 'Waagrecht ziehen zum Drehen' : 'Klicken und ziehen Sie zum Drehen';
      const gl = [...new Set(Stage.Doors.list.filter(d => d.anim.group).map(d => d.anim.groupLabel || 'Türen'))], what = gl.length === 1 ? gl[0] : 'Türen und Auszüge';
      const dots = gl.length ? (touch() ? ` · Punkte antippen: ${what} öffnen` : ` · Punkte oder ${what} anklicken: öffnen`) : '';
      if (sm) sm.textContent = (touch() ? 'Senkrecht wischen: Seite scrollen · zwei Finger: zoomen' : 'Mausrad: zoomen · rechte Maustaste: verschieben') + dots;
      const loaderUp = !$('#stageLoader').classList.contains('hide');
      hintT = setTimeout(() => { h.classList.add('on'); hintT = setTimeout(() => h.classList.remove('on'), 2800); }, loaderUp ? 750 : 0);
    };
    $('#stage').addEventListener('pointerdown', () => hint(false));
    let modeTok = 0;
    function setMode(m, { drag = false, animate = true } = {}) {
      if (m === mode) return;
      const wasFlying = flying; if (flying) { Stage.halt(); endFly(); }
      mode = m; wrap.classList.toggle('mode-3d', m === '3d');
      const b = $('#tMode'); if (b) b.setAttribute('aria-pressed', m === '3d');
      const tok = ++modeTok;
      markSelected(); counter();
      if (m === '3d') {
        wrap.classList.remove('opening', 'handoff');
        if (!wasFlying) Stage.applyShot(cur, { dur: 0 });
        Stage.setMode('3d');
        if (drag) {
          wrap.classList.add('handoff');
          requestAnimationFrame(() => requestAnimationFrame(() => { if (tok !== modeTok) return; hideImage(); setTimeout(() => { if (tok === modeTok) wrap.classList.remove('handoff'); }, 450); }));
        } else {
          wrap.classList.add('opening'); hint(true);
          setTimeout(() => { if (tok === modeTok) { hideImage(); wrap.classList.remove('opening'); } }, 380);
        }
      } else {
        hint(false); wrap.classList.remove('opening', 'handoff');
        const fly = animate && !reduced() ? Stage.applyShot(cur, { dur: 'auto' }) : (Stage.applyShot(cur, { dur: 0 }), 0);
        setTimeout(() => {
          if (tok !== modeTok) return;
          if (entry[cur]) showImage(entry[cur].full);
          setTimeout(() => { if (tok === modeTok) Stage.setMode('gallery'); }, entry[cur] ? 700 : 0);
        }, fly ? fly + 20 : 0);
      }
      note(); pump();
    }
    function note() {
      const el = $('#stageNote'); if (!el) return;
      let t = '', cls = '';
      if (mode === '3d' || flying) t = '';
      else if (!entry[cur]) { t = Stage.contextLost ? 'Ansicht vorübergehend nicht verfügbar' : 'Ansicht wird aktualisiert'; cls = Stage.contextLost ? '' : 'busy'; }
      el.className = 'stage-note ' + cls; el.innerHTML = t ? `<i></i>${esc(t)}` : '';
    }
    const idle = () => !App.entering && App.view === 'config' && performance.now() - (App.lastInput || 0) > 700 && performance.now() > (App.motionUntil || 0) && !Stage.cameraMoving && !Stage.exporting && !Stage.contextLost;
    async function gate() { while (!idle()) await new Promise(r => setTimeout(r, 180)); }
    let pumpT = null;
    function pump() { clearTimeout(pumpT); pumpT = setTimeout(run, 400); }
    function run(want) {
      if (!key || document.hidden) return;
      if (Stage.contextLost || Stage.exporting) { pump(); return; }
      if (App.building || !Stage.root.children.length) { pump(); return; }
      const missing = VL().map(v => v.id).filter(id => !entry[id]);
      if (missing.length && !rasterBusy) { runRaster(missing, want); note(); }
    }
    function thumbOf(cv, w, h) {
      const tc = document.createElement('canvas'); tc.width = 276; tc.height = 156;
      const sc = Math.max(tc.width / w, tc.height / h), tx = tc.getContext('2d'); tx.imageSmoothingQuality = 'high';
      tx.drawImage(cv, (tc.width - w * sc) / 2, (tc.height - h * sc) / 2, w * sc, h * sc);
      return tc.toDataURL('image/webp', 0.86);
    }
    async function runRaster(missing, want) {
      if (!idle()) { pump(); return; }
      const id = want && missing.includes(want) ? want : missing.includes(cur) ? cur : missing[0];
      rasterBusy = true; const k = key, tok = token, ep = Stage.contextEpoch;
      try {
        const [w0, h0] = Stage.size, pr = Stage.pixelRatio;
        const h = Math.max(240, Math.min(440, Math.round(h0 * Math.min(pr, 1)))), w = Math.round(h * w0 / Math.max(1, h0) / 2) * 2;
        const cv = await Stage.renderShot(id, w, h, { samples: rasterSamples(), chunk: 1, gate, alive: () => tok === token && key === k && !App.building });
        if (!cv || tok !== token || App.building || ep !== Stage.contextEpoch) return;
        const blob = await new Promise(r => cv.toBlob(r, 'image/webp', 0.93));
        if (!blob || tok !== token || entry[id]) return;
        const full = await dataUrlOf(blob); if (tok !== token || entry[id]) return;
        entry[id] = { full, thumb: thumbOf(cv, w, h), blob };
        updateThumb(id); persist(k); if (id === 'hero') renderInlineSummary();
        if (id === cur && mode === 'gallery') showImage(entry[id].full);
      } catch (e) { console.warn('Ansicht', id, e); }
      finally { rasterBusy = false; note(); clearTimeout(pumpT); pumpT = setTimeout(run, 900); }
    }
    async function persist(k) {
      const e = mem.get(k); if (!e) return;
      const shots = {}; for (const [id, v] of Object.entries(e)) if (v.blob) shots[id] = { blob: v.blob, thumb: v.thumb };
      try {
        await ShotStore.put('sv:' + k, { t: Date.now(), shots });
        const ix = ((await ShotStore.get('sv:index')) || []).filter(x => x !== k); ix.unshift(k);
        for (const old of ix.splice(24)) await ShotStore.del('sv:' + old);
        await ShotStore.put('sv:index', ix);
      } catch (err) {}
    }
    strip.addEventListener('click', e => { const b = e.target.closest('.vw'); if (b) show(b.dataset.view); });
    $('#gPrev').addEventListener('click', () => step(-1));
    $('#gNext').addEventListener('click', () => step(1));
    photo.addEventListener('pointerdown', e => {
      if (mode !== 'gallery' || App.building || !Stage.root.children.length) return;
      setMode('3d', { drag: true });
      const cv = $('#stage canvas'); cv.dispatchEvent(new PointerEvent('pointerdown', e));
    });
    document.addEventListener('keydown', e => {
      if (mode !== 'gallery' || App.view !== 'config' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || $('.modal.on, .drawer.on, .sheet.on')) return;
      if (e.key === 'ArrowRight') { step(1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
    });
    const vsNav = () => { const p = $('#vsPrev'), n = $('#vsNext'); p.classList.toggle('on', strip.scrollLeft > 4); n.classList.toggle('on', strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 4); };
    strip.addEventListener('scroll', vsNav, { passive: true }); new ResizeObserver(vsNav).observe(strip);
    $('#vsPrev').addEventListener('click', () => strip.scrollBy({ left: -strip.clientWidth * 0.8, behavior: 'smooth' }));
    $('#vsNext').addEventListener('click', () => strip.scrollBy({ left: strip.clientWidth * 0.8, behavior: 'smooth' }));
    setTimeout(vsNav, 0);
    Stage.onContext(st => {
      if (st === 'restored') { if (mode === 'gallery' && !entry[cur]) Stage.renderOnce(); note(); pump(); }
      else if (st === 'failed' && mode === '3d') setMode('gallery');
      else note();
    });
    return {
      show, suggest, step, setMode, refreshKey,
      resetGuidance() { follower.reset(); }, get userControlled() { return follower.userControlled; },
      dismissHint() { hint(false); },
      enter3D() { if (mode === '3d') hint(true); else setMode('3d'); }, hidePhoto: hideImage, note, get list() { return VL(); }, keyFor: viewKey, version: SHOT_VERSION, presetDir: null,
      get current() { return cur; }, get photoOn() { return photoOn; }, get mode() { return mode; },
      thumbFull: id => (entry[id] ? entry[id].full : null),
      available: id => VL().some(v => v.id === id),
      thumb: id => (entry[id] ? entry[id].thumb : null),
      ready: () => VL().every(v => entry[v.id]),
      invalidateKey() { key = null; refreshKey(); },
      // Produkt ohne 3D-Darstellung: Produktfoto statt Bühne
      noModel() { const u = (DEF.images || [])[0]; if (u) { renderStrip(); imgs[0].src = u; imgs[0].classList.add('on'); photoOn = true; } $('#stageLoader').classList.add('hide'); },
      // gezielt diese Ansicht rechnen; pump() je Durchlauf hätte den Zeitgeber immer wieder verschoben und nie gerechnet
      async ensure(id) { for (let i = 0; i < 360 && !entry[id]; i++) { if (!rasterBusy) run(id); await new Promise(r => setTimeout(r, 250)); } return entry[id] ? entry[id].full : null; },
    };
  })();

  $('#pillTools').addEventListener('pointerdown', () => views.dismissHint());

  /* ---------- Hotspots (in dieser Fassung ohne Punkte – die Kategorien steuern die Ansichten) ---------- */
  const hotspots = { hide() {}, place() {}, refresh() {} };

  /* ---------- Ausstattungssuche ---------- */
  const search = (() => {
    const inp = $('#optQ'), out = $('#searchRes'), wrap = $('#qsearch');
    let idx = null, idxFor = '';
    const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
    function buildIndex() {
      // Gesucht wird, was Kunden sehen: Anordnung des Produkts (eigene Namen, Ausgeblendetes) eingeschlossen
      const k = JSON.stringify([App.state, P.id, DEF && DEF.anordnung, Bearbeiten.zeigtAlles()]); if (idx && idxFor === k) return idx;
      idx = []; idxFor = k;
      const tmp = document.createElement('div');
      for (const st of ACC) {
        try { tmp.innerHTML = Anordnung.anwenden(st.id, renderSection(st.id)); } catch (e) { continue; }
        tmp.querySelectorAll('[data-set]').forEach(b => {
          if (b.matches('.ib, [data-info]')) return;
          const secEl = b.closest('.grp'), secT = secEl ? ((secEl.querySelector('.gt') || {}).textContent || '') : '';
          const tEl = b.querySelector('.tl-t, .rw-t, .t') || [...b.querySelectorAll('span')].find(el => el.textContent.trim()), dEl = b.querySelector('.tl-d, .rw-d, small');
          const title = (b.dataset.label || (tEl ? tEl.textContent : b.textContent)).replace(/\s+/g, ' ').trim(); if (!title) return;
          idx.push({ sec: st.id, title: secT && !norm(title).startsWith(norm(secT)) ? `${secT.trim()} · ${title}` : title, label: b.dataset.label || title, d: dEl ? dEl.textContent.trim() : '', text: norm(`${title} ${b.textContent} ${secT} ${SEC_TITLE[st.id]} ${b.dataset.label || ''}`), attrs: [...b.attributes].filter(a => a.name.startsWith('data-')).map(a => [a.name, a.value]), checked: b.getAttribute('aria-checked') === 'true' || b.getAttribute('aria-pressed') === 'true' || b.classList.contains('on'), feas: b.dataset.feas || 'ok' });
        });
      }
      return idx;
    }
    const mark = (t, q) => { const i = norm(t).indexOf(q); return i < 0 || q.length < 2 ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length)); };
    function run() {
      const q = norm(inp.value); wrap.classList.toggle('has', !!q);
      if (q.length < 2 || !App.state) { out.innerHTML = ''; return; }
      const words = q.split(' ');
      const hits = buildIndex().filter(it => words.every(w => it.text.includes(w)));
      const bySec = new Map(); hits.forEach(h => { if (!bySec.has(h.sec)) bySec.set(h.sec, []); bySec.get(h.sec).push(h); });
      let html = '';
      for (const [sec, list] of bySec) html += `<div class="sr-h">${esc(SEC_TITLE[sec])}</div>` + list.slice(0, 8).map(h => `<button class="sr-i" ${h.attrs.map(([n, v]) => `${n}="${esc(v)}"`).join(' ')} aria-checked="${h.checked}"><span style="min-width:0"><span class="t">${mark(h.title, q.split(' ')[0])}</span>${h.d ? `<span class="d">${esc(h.d.slice(0, 110))}</span>` : ''}</span><span class="r">${h.checked ? icon('check', 's') : h.feas === 'conflict' ? 'erfordert Änderungen' : 'Wählen'}</span></button>`).join('');
      out.innerHTML = html || `<div class="sr-empty">Keine Ausstattung zu „${esc(inp.value.trim())}“ gefunden.</div>`;
    }
    let t = null;
    inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 110); });
    inp.addEventListener('keydown', e => { if (e.key === 'Escape') { inp.value = ''; run(); } });
    return { run, clear() { inp.value = ''; run(); }, refresh() { if (inp.value.trim().length >= 2) run(); } };
  })();

  /* ---------- Empfehlungen: geprüfte Vorlagen des Produkts ---------- */
  function presetState(p) { return normalize(p.values || {}, Object.keys(p.values || {})); }
  function presetPrice(p) { try { const b = bom(presetState(p)); return b.complete ? b.netAfter : null; } catch (e) { return null; } }
  function presetDetails(p) {
    const values = normalize(p.values || {}, Object.keys(p.values || {}));
    const chars = visibleChars(values);
    const rawChoices = chars.filter(c => c.type === 'choice' && c.display !== 'swatches').map(c => String(nameOfV(c, values[c.id]) || '').trim()).filter(Boolean);
    const shortFact = s => s.replace(/^Untergestell mit\s+/i, '').replace(/^Mit\s+/i, '').replace(/\s*\(H\s*\d+\s*mm\)/i, '').replace(/^Sicherheits-/i, '').replace(/^Drehriegel\s+für\s+Vorhängeschloss$/i, 'Drehriegel').trim();
    const choices = rawChoices.map(shortFact);
    const swatches = chars.filter(c => c.display === 'swatches').slice(0, 2).map(c => ({ name: c.name, val: nameOfV(c, values[c.id]), bg: swatchBg(c, values[c.id]) }));
    const dims = nominalDims(values);
    return { values, rawChoices, choices, line1: choices.slice(0, 2).join(' · '), line2: choices.slice(2, 4).join(' · '), swatches, dims };
  }
  const presetCard = (p, cur) => {
    const pr = presetPrice(p), d = presetDetails(p), k = Previews.keyFor(d.values, '@preset');
    const sw = d.swatches.map(s => `<i style="background:${s.bg}" title="${esc(`${s.name}: ${s.val}`)}"></i>`).join('');
    return `<button class="rc preset-option" data-act="presetClose" data-arg="${esc(p.id)}" aria-label="Vorlage ${esc(p.name)} übernehmen" aria-pressed="${cur === p.id}">
      <span class="ri">${sw ? `<span class="ri-top"><span class="ri-sw" aria-hidden="true">${sw}</span></span>` : ''}<span class="preset-check" aria-hidden="true">${icon('check', 's')}</span><span class="ri-pv" data-pv-trim data-pv="${esc(k)}"></span></span>
      <span class="rb"><span class="rt">${esc(p.name)}</span><span class="rd">${esc([d.line1, d.line2, d.dims && fmtDims(d.dims)].filter(Boolean).join(' · '))}</span><span class="rp"><b class="num">${pr != null ? fmtPrice(pr * priceFactor()) : '<span class="rq">Auf Anfrage</span>'}</b><span class="preset-arrow" aria-hidden="true">${icon('right', 's')}</span></span></span></button>`;
  };
  function openRecos() {
    const list = DEF.presets || [];
    $('#modal').innerHTML = `<div class="dh"><div><span class="reco-eyebrow">${esc(DEF.name)}</span><h2>Vorlagen</h2></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
      <div class="db"><h3 class="rgrp">${esc(DEF.name)}</h3><div class="recos">${list.map(p => presetCard(p, App.preset)).join('') || '<p class="hint">Für dieses Produkt gibt es noch keine Vorlagen.</p>'}</div></div>`;
    openModal(true); Previews.observe($('#modal'));
  }
  function refreshRecoSelection() {
    const buttons = $$('#recoImgs .reco-card'), list = DEF.presets || [];
    const selected = list.find(p => eq(App.state, presetState(p)));
    App.preset = selected?.id || null;
    buttons.forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.arg === App.preset));
      const p = (DEF.presets || []).find(x => x.id === button.dataset.arg);
      const prEl = button.querySelector('[data-reco-price]');
      if (p && prEl) { const pr = presetPrice(p); prEl.textContent = pr != null ? fmtPrice(pr * priceFactor()) : 'Auf Anfrage'; }
    });
  }
  function renderRecoCard() {
    const list = DEF.presets || [], box = $('.reco');
    box.hidden = !list.length;
    $('#recoImgs').innerHTML = list.slice(0, 3).map(p => {
      const d = presetDetails(p), pr = presetPrice(p);
      return `<button class="reco-card" data-act="presetClose" data-arg="${esc(p.id)}" aria-pressed="${App.preset === p.id}" aria-label="Vorlage ${esc(p.name)} übernehmen" aria-description="${esc(p.description || '')}">
        <span class="preset-check" aria-hidden="true">${icon('check', 's')}</span>
        <span class="reco-product" data-pv-trim data-pv="${esc(Previews.keyFor(d.values, '@preset'))}"></span><span class="reco-product alt" aria-hidden="true" data-pv-trim data-pv="${esc(Previews.keyFor(d.values, '@preset-alt'))}"></span>
        <span class="reco-copy">
          <span class="reco-name">${esc(p.name)}</span>
          <span class="reco-foot"><b class="reco-price num" data-reco-price="${esc(p.id)}">${pr != null ? fmtPrice(pr * priceFactor()) : 'Auf Anfrage'}</b><span class="preset-arrow" aria-hidden="true">${icon('right', 's')}</span></span>
        </span>
      </button>`;
    }).join('');
    Previews.observe(box); refreshRecoSelection();
  }

  /* ---------- Produkt wechseln ---------- */
  /* ---------- Technische Daten und Serienausstattung ---------- */
  function openSpecs() {
    const s = App.state, st = articleStatus(s);
    $('#prodDrawer').innerHTML = `<div class="dh"><div><h2>Technische Daten</h2><p>${esc(configTitle(s))}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
      <div class="db">${DEF.description ? `<p style="margin:14px 0 0;color:var(--ink-2)">${esc(DEF.description)}</p>` : ''}<dl class="kv" style="margin-top:12px">${techRows(s).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${modelEquipment().length ? `<h3 style="font-size:15px;margin:26px 0 8px">Serienausstattung</h3><div class="opts">${modelEquipment().map(t => `<div class="citem ok" style="grid-template-columns:22px minmax(0,1fr)"><span class="lv ok">${icon('check', 's')}</span><div class="t" style="font-weight:600;font-size:14px">${esc(t)}</div></div>`).join('')}</div>` : ''}
      <p class="hint" style="margin-top:16px">Quelle: ${esc(st.src)}${(DEF.sources || []).filter(x => x.url).slice(0, 2).map(x => ` · <a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>`).join('')}</p></div>
      <div class="df"><button class="btn ghost" data-act="export" data-arg="pdf">${icon('print', 's')} Datenblatt (PDF)</button><button class="btn primary" data-act="summary">Zusammenfassung</button></div>`;
    openDrawer('#prodDrawer');
  }

  /* ---------- Vergleich ---------- */
  const cmp = { b: null };
  async function openCompare() {
    let saved = [];
    if (isCustomer()) try { saved = ((await API.call('/api/meine/konfigurationen')).items || []).filter(c => c.productId === P.id); } catch (e) {}
    const opts = [...(DEF.presets || []).map(p => ({ v: 'preset:' + p.id, t: `Vorlage: ${p.name}` })), ...(App.hist.length ? [{ v: 'prev', t: 'Vorherige Version dieser Konfiguration' }] : []), ...saved.map(c => ({ v: 'cfg:' + c.id, t: `Gespeichert: ${c.title || c.id}` })), { v: 'default', t: 'Standardausführung' }];
    if (!cmp.b || !opts.some(o => o.v === cmp.b)) cmp.b = App.hist.length ? 'prev' : opts[0].v;
    const resolve = v => {
      if (v.startsWith('preset:')) { const p = (DEF.presets || []).find(x => x.id === v.slice(7)); return { s: normalize(p.values || {}, Object.keys(p.values || {})), name: p.name }; }
      if (v === 'prev') return { s: App.hist[App.hist.length - 1], name: 'Vorherige Version' };
      if (v.startsWith('cfg:')) { const c = saved.find(x => x.id === v.slice(4)); return { s: normalize(c.values || {}), name: c.title || c.id, img: c.thumb, cover: true }; }
      return { s: normalize({}), name: 'Standardausführung' };
    };
    const aHero = views.thumbFull('hero');
    const A = { s: App.state, img: summaryCutout() || aHero, cover: !summaryCutout() && !!aHero, name: 'Aktuelle Konfiguration' }, B = resolve(cmp.b);
    const ra = techRows(A.s), rb = new Map(techRows(B.s)), keys = [...new Set([...ra.map(r => r[0]), ...rb.keys()])];
    const ma = new Map(ra), ba = bom(A.s), bb = bom(B.s);
    const bk = Previews.keyFor(B.s);
    $('#modal').innerHTML = `<div class="dh"><div><h2>Vergleichen</h2><p>Unterschiede sind blau hervorgehoben.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
      <div class="cmpv"><table><thead><tr><th></th><td><div class="ci${A.cover ? ' cover' : ''}">${A.img ? `<img src="${A.img}" alt="">` : ''}</div><b>${esc(A.name)}</b></td><td><div class="ci${B.cover ? ' cover' : ''}" ${B.img ? '' : `data-pv="${esc(bk)}"`}>${B.img ? `<img src="${B.img}" alt="">` : ''}</div><select id="cmpSel" aria-label="Vergleich mit">${opts.map(o => `<option value="${esc(o.v)}" ${o.v === cmp.b ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select></td></tr></thead>
      <tbody><tr><th>Preis netto</th><td>${ba.complete ? fmtPrice(ba.netAfter) : 'auf Anfrage'}</td><td class="${(ba.complete ? ba.netAfter : null) !== (bb.complete ? bb.netAfter : null) ? 'diff' : ''}">${bb.complete ? fmtPrice(bb.netAfter) : 'auf Anfrage'}${ba.complete && bb.complete && ba.netAfter !== bb.netAfter ? ` <small style="font-weight:400;color:var(--ink-3)">(${fmtDelta(bb.netAfter - ba.netAfter)})</small>` : ''}</td></tr>
      ${keys.map(k => { const a = ma.get(k) || '–', b = rb.get(k) || '–'; return `<tr><th>${esc(k)}</th><td>${esc(a)}</td><td class="${a !== b ? 'diff' : ''}">${esc(b)}</td></tr>`; }).join('')}</tbody></table></div>
      <div class="df"><button class="btn ghost" data-act="close">Schließen</button><button class="btn primary" data-act="cmpTake">Diese Variante übernehmen</button></div>`;
    cmp.state = B.s;
    openModal(true); Previews.observe($('#modal'));
    $('#cmpSel').addEventListener('change', e => { cmp.b = e.target.value; openCompare(); });
  }

  /* ---------- Konfigurationscode: Endproduktnummer + Link ---------- */
  async function openCode() {
    const s = App.state, a = articleStatus(s), code = a.art, packed = await packState(s);
    const link = `${location.origin}/konfigurator?p=${encodeURIComponent(P.id)}#cfg=${packed}`;
    API.call('/api/nummer', { method: 'POST', body: { productId: P.id, values: s } }).catch(() => {});   // Nummer registrieren → später auch per Nummer abrufbar
    const ev = evalState(s);
    $('#modal').innerHTML = `<div class="dh"><div><h2>Konfigurationscode</h2><p>Die Endproduktnummer steht für genau diese Zusammenstellung. Mit Nummer oder Link öffnen Sie sie auf jedem Gerät wieder.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
      <div class="db"><div class="codebox"><b class="num">${esc(code)}</b></div>
      ${typeKeyBlock(sapParts(DEF, ev.values, Engine.typeKeyParts(DEF, ev.values, ev.state)))}
      <div class="linkrow"><input id="cfgLink" value="${esc(link)}" readonly aria-label="Link zur Konfiguration"><button class="btn primary sm" data-act="copyLink">${icon('copy', 's')} Link kopieren</button></div>
      <h3 style="font-size:14px;margin:26px 0 8px">Nummer oder Link öffnen</h3>
      <div class="linkrow"><input id="codeIn" placeholder="z. B. FS-0R53YMAW-9 oder Link" aria-label="Nummer oder Link"><button class="btn ghost sm" data-act="openCode">Öffnen</button></div>
      <p class="hint">Der Link enthält die vollständige Auswahl (komprimiert, ohne personenbezogene Daten).</p></div>`;
    openModal();
  }
  async function openCodeInput() {
    const v = ($('#codeIn').value || '').trim(); if (!v) return;
    try {
      const m = v.match(/#cfg=([\w-]+)/);
      if (m) { const o = await unpackState(m[1]); if (o.p !== P.id) { location.href = `/konfigurator?p=${encodeURIComponent(o.p)}#cfg=${m[1]}`; return; } closeOverlays(); set(() => normalize(o.v), { quiet: true }); toast('Konfiguration geöffnet', { undo: true }); return; }
      const r = await API.call(`/api/nummer/${encodeURIComponent(v.toUpperCase())}`);
      if (r.productId !== P.id) { location.href = `/konfigurator?p=${encodeURIComponent(r.productId)}&nr=${encodeURIComponent(v.toUpperCase())}`; return; }
      closeOverlays(); set(() => normalize(r.values), { quiet: true }); toast(`Konfiguration ${v.toUpperCase()} geöffnet`, { undo: true });
    } catch (e) { toast(e.status === 404 ? 'Nummer nicht gefunden – bitte den Link verwenden' : 'Code konnte nicht gelesen werden', { kind: 'err' }); }
  }
  async function openFromHash() {
    const m = location.hash.match(/#cfg=([\w-]+)/); if (!m) return false;
    try { const o = await unpackState(m[1]); if (o.p === P.id) { applyState(normalize(o.v), { fit: true }); history.replaceState(null, '', location.pathname + location.search); toast('Geteilte Konfiguration geöffnet'); return true; } }
    catch (e) { toast('Link konnte nicht gelesen werden', { kind: 'err' }); }
    return false;
  }

  /* ---------- Szene anpassen: die Pille klappt nach oben auf (wie Porsche) ---------- */
  const SCENES = [
    { k: 'studio', t: 'Studio', bg: 'radial-gradient(circle at 50% 70%, #FAFBFC, #E2E5E8)' },
    { k: 'umkleide', t: 'Umkleide', bg: 'linear-gradient(180deg, transparent 0 58%, #5F6567 58% 100%), repeating-linear-gradient(0deg, #F2F4F3 0 6px, #CDD2D1 6px 7px)' },
    { k: 'werkstatt', t: 'Werkhalle', bg: 'linear-gradient(180deg, #D9DCDA 0 34%, #B5BAB8 34% 58%, #A7ACAB 58% 74%, #E3B126 74% 77%, #A7ACAB 77% 100%)' },
    { k: 'buero', t: 'Personalraum', bg: 'linear-gradient(180deg, #F1EEE8 0 58%, #C6A57E 58% 100%)' },
    { k: 'beton', t: 'Sichtbeton', bg: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,.35), transparent 40%), linear-gradient(180deg, #B9BAB7 0 58%, #9FA19E 58% 100%)' },
  ];
  const scenePanel = (() => {
    const pill = $('#pillTools'), inner = $('#scenePanelIn'), btn = $('#tScene');
    inner.inert = true;
    const seg2 = (act, items, cur) => `<div class="sp-seg${items.length === 3 ? ' n3' : ''}" role="group" style="--selected:${Math.max(0, items.findIndex(([v]) => cur === v))}"><i class="sp-thumb" aria-hidden="true"></i>${items.map(([v, t]) => `<button data-act="${act}" data-arg="${v}" aria-pressed="${cur === v}">${t}</button>`).join('')}</div>`;
    let desiredOpen = false, panelAnimation = null;
    const isOpen = () => desiredOpen;
    function render() {
      // einzeln klickbare Türen einer Gruppe als eine Zeile („Türen: Zu / Offen“), Zustand „Offen“ sobald eine offen ist
      const u = App.ui, anims = [], seen = new Set();
      for (const d of Stage.Doors.list) {
        if (d.anim.menu === false) continue;
        const gid = d.anim.group; if (!gid) { anims.push(d); continue; } if (seen.has(gid)) continue; seen.add(gid);
        const all = Stage.Doors.list.filter(x => x.anim.group === gid);
        anims.push({ id: '@' + gid, label: d.anim.groupLabel || 'Türen', door: true, target: all.some(x => x.target > 0.5) ? 1 : 0 });
      }
      const animationRow = d => `<div><div class="sp-l">${esc(d.label)}</div>${seg2('spAnim', [[`${esc(d.id)}|0`, d.door ? 'Zu' : (d.range ? d.range[0] + ' mm' : 'Anfang')], [`${esc(d.id)}|1`, d.door ? 'Offen' : (d.range ? d.range[1] + ' mm' : 'Ende')]], `${esc(d.id)}|${d.door ? (d.target > 0.5 ? 1 : 0) : (d.target < .001 ? 0 : d.target > .999 ? 1 : 'zwischen')}`)}</div>`;
      const sections = animationSections(anims);
      const expanded = new Set([...inner.querySelectorAll('details[data-assembly][open]')].map(el => el.dataset.assembly));
      patchHTML(inner, `<div class="sp-grid">
        <div><div class="sp-l">Hintergrund</div><div class="sp-bgs">${SCENES.map(sc => `<button class="sp-bg" data-act="spScene" data-arg="${sc.k}" aria-pressed="${u.env === sc.k}" title="${sc.t}" aria-label="${sc.t}"><i style="background:${sc.bg}"></i><span>${sc.t}</span></button>`).join('')}</div></div>
        ${sections.map(s => s.id ? `<details class="sp-assembly" data-assembly="${esc(s.id)}" ${expanded.has(s.id) ? 'open' : ''}><summary>${esc(s.label)} <small>${s.items.length} Funktion(en)</small></summary><div>${s.items.map(animationRow).join('')}</div></details>` : s.items.map(animationRow).join('')).join('')}
        <div><div class="sp-l">Maße</div>${seg2('spDims', [[0, 'Aus'], [1, 'An']], u.dims ? 1 : 0)}</div>
        <div class="sp-wide"><div class="sp-l">Darstellungsqualität</div>${seg2('spQual', Object.entries(QUAL), GFX.quality.level)}</div>
        ${hasExampleContent(DEF, App.state) ? `<div><div class="sp-l">Beispielinhalt</div>${seg2('spExample', [[0, 'Aus'], [1, 'An']], u.example !== false ? 1 : 0)}</div>` : ''}</div>`);
    }
    function toggle(on = !isOpen()) {
      const wasOpen = desiredOpen, previousClip = panelAnimation ? getComputedStyle(pill).clipPath : null;
      desiredOpen = on; panelAnimation?.cancel(); panelAnimation = null;
      App.motionUntil = performance.now() + 340; inner.inert = !on;
      btn.setAttribute('aria-expanded', on);
      if (on) { views.dismissHint(); spy.manual(1000); render(); }
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { pill.classList.toggle('open', on); return; }
      // Nur die Sichtblende animieren: die Glasfläche wird einmal im Zielmaß
      // angelegt; kein Layout und kein großer Blur-Neuaufbau für jedes Bild.
      pill.classList.add('open');
      const style = getComputedStyle(pill), padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom), radius = style.borderTopLeftRadius;
      const hidden = Math.max(0, pill.offsetHeight - pill.querySelector('.pt-row').offsetHeight - padding);
      const closed = `inset(${hidden}px 0 0 0 round ${radius})`, opened = `inset(0px 0 0 0 round ${radius})`;
      const anim = pill.animate([{ clipPath: previousClip || (wasOpen ? opened : closed) }, { clipPath: on ? opened : closed }], { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' });
      panelAnimation = anim;
      if (on) inner.animate([{ opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
      anim.onfinish = () => { if (panelAnimation !== anim) return; panelAnimation = null; pill.classList.toggle('open', desiredOpen); };
    }
    btn.addEventListener('click', () => toggle());
    document.addEventListener('pointerdown', e => { if (isOpen() && !pill.contains(e.target) && !$('#stageWrap').contains(e.target)) toggle(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) toggle(false); });
    return { toggle, refresh() { if (isOpen()) render(); } };
  })();
  function setScene(k) {
    const changed = App.ui.env !== k; App.ui.env = k; Stage.setEnvironment(k);
    applyToggles(); views.refreshKey();
    if (changed && Stage.root.children.length && App.view === 'config') views.show('hero');
    LS.set('skp-scene', k);
  }

  /* ---------- Zusammenfassung (Vollbild-Blatt) ---------- */
  const summary = (() => {
    const el = $('#sumSheet');
    let heroTok = 0;
    // Stückliste und Summen aus offerData() – exakt dieselben Zahlen wie in der Angebotsunterlage (PDF) und beim Speichern
    const bomTable = o => `<table class="spec bom"><thead><tr><th>Pos.</th><th>Artikel-Nr.</th><th>Bezeichnung</th><th class="r">Menge</th><th class="r">Einzel netto</th><th class="r">Gesamt netto</th></tr></thead><tbody>${o.lines.map(l => `<tr><td class="num">${l.position}</td><td class="num">${esc(l.artikel || '–')}${l.sap && l.shop ? `<br><small>Shop ${esc(l.shop)}</small>` : ''}</td><td><b>${esc(l.name)}</b>${l.detail ? `<br><small>${esc(l.detail)}</small>` : ''}${o.menge > 1 && l.qtyPerUnit !== 1 ? `<br><small>${fmtNum(l.qtyPerUnit)} je Stück</small>` : ''}</td><td class="r num">${fmtNum(l.qty)}</td><td class="r num">${l.unit != null ? fmtPrice(l.unit) : 'auf Anfrage'}${o.rabattProzent && l.listUnit != null ? `<br><small><s>${fmtPrice(l.listUnit)}</s></small>` : ''}</td><td class="r num">${l.total != null ? fmtPrice(l.total) : '–'}</td></tr>`).join('')}</tbody></table>`;
    const qtyBox = o => `<div class="sum-qty"><label for="sumQty">Stückzahl</label><div class="stepper"><button type="button" data-act="sumQty" data-arg="-1" aria-label="Eins weniger" ${o.menge <= 1 ? 'disabled' : ''}>−</button><input id="sumQty" type="number" inputmode="numeric" min="1" max="9999" value="${o.menge}" aria-label="Stückzahl"><button type="button" data-act="sumQty" data-arg="1" aria-label="Eins mehr">+</button></div></div>`;
    function render() {
      const s = App.state, b = App.bom, r = App.report, st = articleStatus(s), dl = delivery(s), o = offerData();
      const hero = views.thumbFull('hero');
      const gal = ['front', 'open', 'side', 'top'].filter(id => views.available(id)).slice(0, 4);
      patchHTML(el, `<div class="sum-in">
        <div class="sum-back"><button class="lnk" data-act="closeSummary">${icon('left', 's')} Zurück zur Konfiguration</button></div>
        <div class="sum-top">
          <div><figure class="sum-hero" id="sumHero" style="margin:0">${hero ? `<img src="${hero}" alt="Rendering der Konfiguration">` : '<div class="wait"></div>'}</figure>
            <div class="sum-gal">${gal.map(id => { const u = views.thumbFull(id); return `<span class="sg" data-v="${id}">${u ? `<img src="${u}" alt="">` : '<i class="wait"></i>'}</span>`; }).join('')}</div></div>
          <div class="sum-side">
            <div class="p-eyebrow">${esc(FAMILIES[DEF.family] || 'SCHÄFER')} · Endproduktnummer <span class="num">${esc(st.art)}</span></div>
            <h1>${esc(configTitleShort(s))}</h1>
            <div class="p-sub">${esc(dl.label)} · ${esc(dl.days)}</div>
            ${qtyBox(o)}
            <div class="sum-price">${o.vollstaendig ? `
              ${o.rabattProzent ? `<div class="row2"><span>Listenpreise netto</span><span class="num">${fmtPrice(o.summen.listenpreis)}</span></div><div class="row2"><span>Ihr Rabatt ${fmtPct(o.rabattProzent / 100)}</span><span class="num">– ${fmtPrice(o.summen.rabatt)}</span></div>` : ''}
              <div class="row2"><span>Summe netto${o.menge > 1 ? ` (${fmtNum(o.menge)} Stück)` : ''}</span><span class="num">${fmtPrice(o.summen.netto)}</span></div>
              <div class="row2"><span>zzgl. MwSt. ${Math.round(o.mwstSatz * 100)} %</span><span class="num">${fmtPrice(o.summen.mwst)}</span></div>
              <div class="big"><span>Gesamt brutto</span><b class="num">${fmtPrice(o.summen.brutto)}</b></div>` : `
              <div class="big"><span>Gesamtpreis</span><b class="num">Auf Anfrage</b></div>
              <p class="p-legal" style="margin:6px 0 0">Ihr persönliches Angebot mit Preis und Lieferzeit erstellt unser Vertrieb.</p>`}
            </div>
            <button class="chipbtn ${r.errs ? 'err' : ''}" data-act="checks"><span class="ic">${icon(r.errs ? 'alert' : 'check', 's')}</span>${r.errs ? `${plural(r.errs, 'Fehler', 'Fehler')} im Prüfbericht` : 'Geprüft: lieferbare Kombination'}</button>
            <button class="btn primary" data-act="request">${esc($('#reqBtn').getAttribute('aria-label') || $('#reqBtn').textContent)}</button>
            <div class="grid2"><button class="btn grey" data-act="export" data-arg="pdf">${icon('print', 's')} PDF</button><button class="btn grey" data-act="code">${icon('link', 's')} Code</button></div>
            <p class="p-legal" style="margin:0">${esc(priceLegal(b))}. Verbindliches Angebot durch SCHÄFER.</p>
          </div>
        </div>
        <div class="sum-grid">
          <section><h2>Technische Daten</h2><dl class="kv">${techRows(s).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>
          <section><h2>Stückliste${o.menge > 1 ? ` für ${fmtNum(o.menge)} Stück` : ''}</h2><div class="tscroll">${bomTable(o)}</div></section>
          <section><h2>Technische Zeichnung</h2><div class="drawing">${drawingSVG()}</div></section>
          <section><h2>Export</h2><div class="exports">${[...EXPORTS, ...SAVED_EXPORTS.filter(x => !x.staff || isStaff())].map(e => `<button class="exp" data-act="export" data-arg="${e.k}"><span class="ext">${e.ext}</span><span><span class="t">${e.t}</span><br><span class="d">${e.d}</span></span></button>`).join('')}</div></section>
        </div></div>`);
      hydrateIcons(el);
      const qi = $('#sumQty'); if (qi) qi.onchange = () => setQty(qi.value);
      const tok = ++heroTok;
      if (!hero) views.ensure('hero').then(u => { if (!u || tok !== heroTok || !el.classList.contains('on')) return; const h = $('#sumHero'); if (h) h.innerHTML = `<img src="${u}" alt="Rendering der Konfiguration">`; });
      (async () => { for (const id of gal) { if (views.thumbFull(id)) continue; const u = await views.ensure(id); if (tok !== heroTok || !el.classList.contains('on')) return; const g = el.querySelector(`.sg[data-v="${id}"]`); if (u && g) g.innerHTML = `<img src="${u}" alt="">`; } })();
    }
    return {
      open() { closeOverlays(); render(); el.scrollTop = 0; el.classList.add('on'); $('#sumBtn').setAttribute('aria-pressed', 'true'); },
      close() { el.classList.remove('on'); $('#sumBtn').setAttribute('aria-pressed', 'false'); },
      toggle() { el.classList.contains('on') ? this.close() : this.open(); },
      get isOpen() { return el.classList.contains('on'); },
      refresh() { if (el.classList.contains('on')) render(); },
    };
  })();

  /* ---------- Scroll-Spy: feste Positionen folgen der Kategorie im Blick ---------- */
  const spy = observeViewSections({
    root: () => $('#pbody'),
    // Schwebt die 3D-Ansicht oben, liegt der Lesefokus unter ihr
    focus: () => Math.max($('#cbar').getBoundingClientRect().bottom + 32 + (parseFloat(document.documentElement.style.getPropertyValue('--float-top')) || 0), innerHeight * .3),
    active: () => App.view === 'config',
    blocked: () => !!$('.modal.on, .drawer.on, .isheet.on') || $('#pillTools').classList.contains('open'),
    select(sec, feature) {
      const ch = charById(feature); const view = featureView(ch, Stage.shots, SEC_VIEW[sec]);
      App.step = ACC.findIndex(a => a.id === sec);
      progress.update();
      views.suggest(view, { section: feature || sec });
    },
  });
  /* ---------- Fortschrittslinie über den Abschnitten (public/assets/js/section-progress.js) ----------
     Zeigt beim Scrollen, in welchem Abschnitt man ist; ein Klick auf ein Segment springt dorthin. */
  const progress = createSectionProgress({
    mount: el => ($('#panel .reco') || $('#pbody')).before(el),
    sections: () => ACC.filter(a => !$(`#pbody [data-sec="${a.id}"]`)?.hidden).map(a => ({ id: a.id, title: SEC_TITLE[a.id] || a.id })),
    current: () => ACC[App.step]?.id || null,
    flags: () => stepFlags(),
    go: id => goStep(id),
    top: () => $('#cbar').offsetHeight,
  });
  /* ---------- Konfigurationsleiste: Schatten beim Haften, Such-Knopf sobald das Suchfeld aus dem Blick ist ---------- */
  (() => {
    const bar = $('#cbar'), q = $('#qsearch');
    let raf = 0;
    const upd = () => { raf = 0; bar.classList.toggle('stuck', bar.getBoundingClientRect().top <= 0 && scrollY > 8); const r = q.getBoundingClientRect(); bar.classList.toggle('find', App.view === 'config' && r.bottom < bar.offsetHeight); };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    $('#cbSearch').addEventListener('click', () => { spy.hold(900); q.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => $('#optQ').focus({ preventScroll: true }), 450); });
    upd();
  })();
  /* ---------- Produktwelt (früher Hauptmenü und Produktübersicht) ----------
     „Produkte“ oben links blendet alle Produkte von links ein – mit echten SCHÄFER-Fotos, beim Überfahren
     zweite Perspektive. Konto steht nur im Kontomenü rechts, Rechtliches unten in der Einblendung. */
  const drawer = createProductDrawer({
    eyebrow: 'SCHÄFER Betriebseinrichtungen', title: 'Unsere Produkte',
    hero: { src: '/assets/img/fotos/welt-betrieb.webp', title: 'Ihre Einrichtung in 3D planen', text: 'Produkt wählen – Ausstattung, Maße und Farben stellen Sie im Konfigurator ein.' },
    // nur Produkte dieses Bereichs (Betriebseinrichtung) – die Rack-Kachel des Katalogs gehört in den Rack-Konfigurator
    items: () => { const seen = {}; return catalogSorted().filter(p => !p.external).map(p => {
      const photos = productPhotos(p, seen);
      return { id: p.id, name: p.name, category: p.category || '', photos, image: p.image || '', external: !!p.external, href: p.external || `/konfigurator?p=${encodeURIComponent(p.id)}`, current: p.id === P.id && !!DEF, draft: !p.live,
        price: p.priceFrom != null ? `ab ${fmtPrice(p.priceFrom * priceFactor())} netto` : p.external ? 'Eigener Konfigurator' : 'Preis auf Anfrage' }; }); },
    phone: BRAND.phone, onRequest: () => ACTIONS.request(),
    onPick: p => { document.documentElement.classList.add('leaving'); location.href = p.href; },
    legal: [{ label: 'Impressum', href: CONFIG.url('imprint') }, { label: 'Datenschutz', href: CONFIG.url('privacy') }, { label: 'Kontakt', href: CONFIG.url('contact') }],
  });
  $('#mainMenu').addEventListener('click', () => { closeOverlays(); drawer.open(); });
  initSnapSliders();

  /* ---------- Aktionen ---------- */
  const registerActions = () => Object.assign(ACTIONS, {
    // Produkt wechseln = Produktwelt von links (ein Ort für alle Produkte)
    changeModel: () => (P.def ? drawer.open() : showView('catalog')),
    recos: () => openRecos(),
    presetClose: id => { closeOverlays(); ACTIONS.preset(id); },
    specs: () => openSpecs(),
    code: () => openCode(),
    copyLink: async () => { const i = $('#cfgLink'); try { await navigator.clipboard.writeText(i.value); toast('Link kopiert'); } catch (e) { i.select(); document.execCommand('copy'); toast('Link kopiert'); } },
    openCode: () => openCodeInput(),
    cmpTake: () => { const st = cmp.state; closeOverlays(); if (st) { set(() => clone(st), { quiet: true }); toast('Variante übernommen', { undo: true }); } },
    summary: () => summary.open(),
    closeSummary: () => summary.close(),
    clearSearch: () => search.clear(),
    spScene: k => { setScene(k); scenePanel.refresh(); },
    spAnim: arg => { const [id, v] = arg.split('|'); const animation = Stage.Doors.list.find(d => d.id === id);
      if (id === 'hoehe' && animation?.range && DEF.model?.builder === 'workbench') { const match = /^\{([a-z0-9_-]+)\}$/.exec(DEF.model.params?.workHeight || ''); if (match) { set({[match[1]]:animation.range[Number(v) > .5 ? 1 : 0]}); scenePanel.refresh(); return; } }
       if (views.mode !== '3d') views.setMode('3d');
       if (id[0] === '@') Stage.Doors.list.filter(d => d.anim.group === id.slice(1)).forEach(d => Stage.Doors.set(d.id, Number(v))); else Stage.Doors.set(id, Number(v));
       Stage.invalidate(true); App.ui.doors = Stage.Doors.list.some(d => d.door && d.target > 0.5); $('#tDoors').setAttribute('aria-pressed', App.ui.doors); scenePanel.refresh(); },
    // Beispielinhalt (Werkzeug, Ordner, Kästen) nur in der Anzeige – Auswahl, Stückliste und Preis bleiben gleich
    spQual: q => { setQuality(q); scenePanel.refresh(); },
    spExample: v => { App.ui.example = v === '1'; LS.set('skp-beispiel', v); scheduleBuild(false); scenePanel.refresh(); },
    spDims: v => { App.motionUntil = performance.now() + 340; App.ui.dims = v === '1'; if (App.ui.dims && views.mode !== '3d') views.setMode('3d'); applyToggles(); },
  });

  // Nach jedem Neuaufbau: Ansicht beibehalten, Standbilder aktualisieren
  let firstBuild = true;
  function onBuild(fit) {
    const v = views.current, first = firstBuild; firstBuild = false;
    if (views.mode === 'gallery') { Stage.applyShot(Stage.shots[v] ? v : 'hero', { dur: 0 }); if (!views.photoOn) Stage.renderOnce(); }
    else if (fit && !views.userControlled && !App.focusFeature && !App.focusView) Stage.reframe(700);
    if (App.focusView) { const nextView = App.focusView; App.focusView = null; views.suggest(nextView); }
    // Hat die Person die Kamera selbst bewegt (gedreht, hineingezoomt), bleibt sie bei Änderungen stehen – erst das
    // Weiterscrollen zu einem anderen Ausstattungsmerkmal führt die Ansicht wieder (Lesefokus, observeViewSections)
    if (App.focusFeature) { const ch = charById(App.focusFeature); App.focusFeature = null; if (!views.userControlled) views.suggest(featureView(ch, Stage.shots, SEC_VIEW[ch?.group]), { section: ch?.id }); }
    views.refreshKey();
    summary.refresh();
    setTimeout(() => { const r = $('#pSum').getBoundingClientRect(); if (r.top < innerHeight + 300 && r.bottom > -300) renderSummaryCutout(); }, 600);
    views.note();
    if (first && views.mode !== '3d') views.setMode('3d');
  }
  Stage.setMode('gallery');
  return { views, hotspots, search, summary, spy, progress, drawer, onBuild, setScene, openCompare, openFromHash, registerActions, scenePanel, renderRecoCard, refreshRecoSelection, presetState };
})();
