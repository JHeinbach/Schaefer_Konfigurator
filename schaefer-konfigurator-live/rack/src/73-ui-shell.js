/* =====================================================================
   UI – Hülle: Ansichten (vorberechnete Standbilder mit Überblendung), Hotspots,
   Ausstattungssuche, Empfehlungen, Vergleich, Konfigurationscode, Szene,
   Modellwechsel, technische Daten und Zusammenfassung
   ---------------------------------------------------------------------
   Inhalt (Hilfen placeMenu, dataUrlOf; danach das Modul Shell)
     1. Galerie: Ansichten als Standbilder mit Überblendung
     2. Hotspots in der 3D-Ansicht
     3. Ausstattungssuche
     4. Empfehlungen (Vorlagen je Grundmodell), Grundmodell wechseln
     5. Technische Daten und Serienausstattung, Vergleich
     6. Konfigurationscode
     7. Szene anpassen (Umgebung, Innenansicht, Maße, Darstellungsqualität)
     8. Zusammenfassung (Vollbild-Blatt)
     9. Scroll-Spy, Fortschrittslinie, haftende Konfigurationsleiste
     10. Produktwelt, Aktionen (werden beim Start registriert)
   ===================================================================== */
function placeMenu(m, r) {
  // Menü auf der Seite öffnen, auf der es Platz hat; die Höhe nie über den sichtbaren Bereich hinaus (sonst wären Einträge unerreichbar)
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

const Shell = (() => {
  /* ---------- Galerie: Ansichten wie beim Porsche-Konfigurator ----------
     Porsche rechnet nichts auf dem Rechner des Nutzers: Bilder kommen fertig vom Renderdienst,
     die 360°-Ansicht als Videostream. Entsprechend hier:
     • Vorlagen: fotorealistische, vorab per Pathtracing berechnete Bilder (assets/views) – null GPU-Last.
     • Eigene Konfigurationen: je Ansicht einmalig ein geglättetes Echtzeitbild (wenige Durchläufe, nur im
       Leerlauf, eine Ansicht nach der anderen mit Pause), danach im Browser gespeichert.
     • Kein Pathtracing im Browser, keine Dauerberechnung im Hintergrund. */
  const VIEW_LIST = [
    { id: 'hero', label: 'Perspektive' }, { id: 'front', label: 'Front' }, { id: 'open', label: 'Innenraum' },
    { id: 'handle', label: 'Griff & Schloss' }, { id: 'perf', label: 'Türlochung' }, { id: 'macro', label: '19"-Befestigung' },
    { id: 'base', label: 'Sockel & Füße' }, { id: 'top', label: 'Dach' }, { id: 'rear', label: 'Rückseite' },
    { id: 'rearOpen', label: 'Stromverteilung' }, { id: 'side', label: 'Seite' },
  ];
  const SHOT_VERSION = 'sv8';   // sv8: Kaltgang Cold Section, Sockel, Füße, Rollen, Griffe nach Katalog (27.10.2026)
  let MANIFEST = null;
  fetch('/rack/assets/views/manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(m => { MANIFEST = m; if (App.state) views.invalidateKey(); }).catch(() => {});

  const views = (() => {
    const mem = new Map();                 // Schlüssel → { Ansicht → { full, thumb, blob, hq } }
    let cur = 'hero', key = null, entry = {}, token = 0, rasterBusy = false, photoOn = false, flip = 0, mode = 'gallery';
    const strip = $('#views'), photo = $('#photo'), imgs = [...photo.querySelectorAll('img')], wrap = $('#stageWrap');
    const aspectBucket = () => { const [w, h] = Stage.size; return Math.round(Math.min(1.5, w / Math.max(1, h)) * 10) / 10; };
    const viewKey = (a = aspectBucket()) => fnv(JSON.stringify({ v: SHOT_VERSION, s: canonicalState(App.state), e: App.ui.env, sd: App.ui.sides, ex: App.ui.example, a, q: GFX.quality.level === 'standard' ? 's' : 'h' }));
    const rasterSamples = () => ({ standard: 8, high: 16, ultra: 32 }[GFX.quality.level] || 16);
    const hqEnabled = () => false;   // Pathtracing nur im Werkzeug (tools/generate-assets.js), nie beim Nutzer
    let presetDir = null;
    // sichtbare Ansichten: ohne Rücktür keine Ansicht „Stromverteilung (Rückseite offen)“
    const VL = () => VIEW_LIST.filter(v => !(v.id === 'rearOpen' && App.state && (App.state.series === 'nt' || ['none', 'backwall'].includes(App.state.doorRear)))
      && !(App.state && App.state.series === 'nt' && App.state.ntVariant === 'slim' && ['handle', 'perf', 'macro', 'base', 'rear'].includes(v.id)));   // Slimline: Wandbox ohne Rückansicht, Sockel und Türlochung
    const idx = () => Math.max(0, VL().findIndex(v => v.id === cur));
    // Bezeichnung passend zur Ausstattung (Türlochung nur bei perforierter Tür)
    const lbl = v => v.id === 'base' && App.state ? (App.state.base === 'wall' ? 'Wandbefestigung' : /castors/.test(App.state.base) ? 'Rollen' : /plinth/.test(App.state.base) ? 'Sockel' : 'Stellfüße') : v.id === 'perf' ? ({ glass: 'Sichttür', steel: 'Stahltür', perf: 'Türlochung' }[App.state && App.state.doorFront] || 'Fronttür') : v.label;

    let prevEntry = {};
    function renderStrip() {
      patchHTML(strip, VL().map((v, i) => { const e = entry[v.id] || prevEntry[v.id]; return `<button class="vw${entry[v.id] ? '' : ' wait'}${e && e.hq ? ' hq' : ''}" style="--vi:${i}" role="tab" data-view="${v.id}" aria-selected="${mode === 'gallery' && v.id === cur}" title="${esc(lbl(v))}"><img src="${e ? e.thumb : ''}" alt="" draggable="false"><span class="vl">${esc(lbl(v))}</span><i class="vp"></i></button>`; }).join(''));
    }
    function updateThumb(id) {
      const b = strip.querySelector(`[data-view="${id}"]`); if (!b) return renderStrip();
      const e = entry[id] || prevEntry[id]; b.classList.toggle('wait', !entry[id]); b.classList.toggle('hq', !!(e && e.hq));
      const im = b.querySelector('img'); if (e && im.getAttribute('src') !== e.thumb) im.src = e.thumb;
    }
    // In der freien 3D-Ansicht ist keine feste Position gewählt – die Bildleiste zeigt dann keine Auswahl
    function markSelected() { strip.querySelectorAll('.vw').forEach(b => b.setAttribute('aria-selected', mode === 'gallery' && b.dataset.view === cur)); const b = strip.querySelector('[aria-selected="true"]'); b && b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
    function counter() { const c = $('#gCount'); if (c) c.textContent = `${idx() + 1} / ${VL().length}`; const l = $('#gLabel'); if (l) l.textContent = lbl(VL()[idx()]); }

    // Bildwechsel: Überblendung, bei Blättern mit leichter Bewegung in Blätterrichtung
    async function showImage(url, dir = 0) {
      const next = imgs[flip ^ 1], prev = imgs[flip];
      next.style.transition = 'none'; next.classList.remove('on');
      next.style.transform = dir ? `translateX(${dir * 3}%) scale(1.01)` : 'scale(1.012)';
      if (next.getAttribute('src') !== url) { next.src = url; try { await next.decode(); } catch (e) { return; } }
      if (mode !== 'gallery') return;
      void next.offsetWidth; next.style.transition = ''; next.style.transform = '';
      next.classList.add('on'); prev.classList.remove('on'); prev.style.transform = dir ? `translateX(${-dir * 3}%) scale(1.01)` : '';
      flip ^= 1; photoOn = true; note(); hotspots.refresh();
      $('#stageLoader').classList.add('hide');   // Bild steht → Lader ausblenden, auch wenn das 3D-Modell noch entsteht
    }
    function hideImage() { imgs.forEach(i => i.classList.remove('on')); photoOn = false; note(); }

    async function refreshKey() {
      if (!App.state) return;   // Bilder brauchen nur den Zustand – kein fertiges 3D-Modell
      const k = viewKey(); if (k === key) return;
      key = k; const tok = ++token;
      if (Object.keys(entry).length) prevEntry = entry;
      entry = mem.get(k) || {};
      const m = MANIFEST && MANIFEST.entries && (MANIFEST.entries[k] || MANIFEST.entries[viewKey(1.5)]);   // Vorlagen-Bilder (2,4:1) passen für jede Bühnenbreite
      presetDir = m ? m.dir : null;
      if (m && !Object.keys(entry).length) for (const v of VIEW_LIST) entry[v.id] = { full: `/rack/assets/views/${m.dir}/${v.id}.webp`, thumb: `/rack/assets/views/${m.dir}/${v.id}-t.webp`, hq: !!MANIFEST.hq };
      mem.set(k, entry); if (mem.size > 10) mem.delete(mem.keys().next().value);
      if (!VL().some(v => v.id === cur)) cur = 'rear';
      renderStrip(); counter();
      if (!m) {
        try {
          const rec = await Projects.meta('sv:' + k);
          if (tok !== token) return;
          if (rec && rec.shots) for (const [id, v] of Object.entries(rec.shots)) if (v.blob && (!entry[id] || (v.hq && !entry[id].hq))) { const full = await dataUrlOf(v.blob).catch(() => null); if (tok !== token) return; if (full) { entry[id] = { full, thumb: v.thumb, blob: v.blob, hq: !!v.hq }; updateThumb(id); } }
        } catch (e) {}
      }
      if (tok !== token) return;
      if (mode === 'gallery') { if (entry[cur]) showImage(entry[cur].full); else { Stage.applyShot(cur, { dur: 0 }); Stage.renderOnce(); hideImage(); } }
      pump();
    }
    /* Feste Position (Bildleiste, Pfeile, Tasten 1–9) – wie im Kundenkonfigurator: Die Bühne ist immer live und frei
       drehbar, feste Ansichten sind Kamerafahrten (Türen öffnen/schließen dabei), keine Bildwechsel. */
    function show(id, { animate = true, automatic = false } = {}) {
      if (!Stage.shots[id]) return;
      if (!VL().some(v => v.id === id)) id = 'rear';
      follower.cancel(); if (!automatic) { follower.manual(); spy.manual(950); }
      if (mode !== '3d') setMode('3d', { quiet: true });
      cur = id;
      const sh = Stage.shots[id];
      App.ui.doors = !!sh.doors && sh.doors !== 'closed';
      Stage.applyShot(id, { dur: animate && canFly() ? 'auto' : 0 });
      hideImage();
      markSelected(); counter();
      $('#tDoors').setAttribute('aria-pressed', App.ui.doors);
      App.camView = id === 'hero' ? 'iso' : id;
      hotspots.refresh(); note(); pump(); preloadNeighbours();
    }
    let flying = false;
    const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canFly = () => !reduced() && App.view === 'config' && !App.building && Stage.root.children.length > 0 && !Stage.contextLost && !Stage.exporting && !document.hidden;
    // Flug abbrechen (nur noch für die Bildergalerie nach dauerhaft verlorenem Grafikkontext)
    function endFly() { if (!flying) return; flying = false; ++modeTok; wrap.classList.remove('flying'); Stage.setMode('gallery'); note(); }
    // Ausstattung gewählt bzw. Abschnitt erreicht: passende Ansicht anfliegen – nie, solange jemand selbst dreht oder zoomt
    const follower = createViewFollower({
      isActive: () => App.view === 'config',
      isReady: () => !App.building && !Stage.exporting && !Stage.contextLost && Stage.idleMs >= 700,
      show: (id, opts) => show(Stage.shots[id] ? id : 'hero', { ...opts, automatic: true }),
    });
    const suggest = (id, opts) => follower.suggest(id, opts);
    const takeControl = () => { const at = spy.current(); follower.manual(at && rackSectionKey(at.feature, at.sec)); spy.manual(1200); hint(false); };
    Stage.controls.addEventListener('start', takeControl);
    Stage.controls.addEventListener('input', takeControl);
    $('#stage').addEventListener('wheel', takeControl, { capture: true, passive: true });
    // Nachbarbilder vorab dekodieren → Blättern ohne Verzögerung
    const decoded = new Set();
    function preloadNeighbours() {
      const i = idx();
      for (const d of [1, -1, 2]) { const L = VL(), v = L[(i + d + L.length) % L.length], e = entry[v.id]; if (e && !decoded.has(e.full)) { decoded.add(e.full); const im = new Image(); im.src = e.full; im.decode().catch(() => {}); } }
    }
    const step = d => { const L = VL(), i = (idx() + d + L.length) % L.length; show(L[i].id, { dir: d }); };
    let hintT = null;
    // Bedienhinweis erst zeigen, wenn der Ladehinweis verschwunden ist (sonst überlagern sich beide Texte in der Bildmitte)
    const touch = () => window.matchMedia && matchMedia('(hover: none)').matches;
    const hint = on => {
      const h = $('#dragHint'); clearTimeout(hintT);
      if (!on) { h.classList.remove('on'); return; }
      const t = h.querySelector('.dh-t'), sm = h.querySelector('small');
      if (t) t.textContent = touch() ? 'Ziehen Sie zum Drehen' : 'Klicken und ziehen Sie zum Drehen';
      if (sm) sm.textContent = touch() ? 'Zwei Finger: zoomen und verschieben' : 'Rechte Maustaste: verschieben · Mausrad: zoomen';
      const loaderUp = !$('#stageLoader').classList.contains('hide');
      hintT = setTimeout(() => { h.classList.add('on'); hintT = setTimeout(() => h.classList.remove('on'), 2800); }, loaderUp ? 750 : 0);
    };
    $('#stage').addEventListener('pointerdown', () => hint(false));
    let modeTok = 0;
    function setMode(m, { drag = false, animate = true, quiet = false } = {}) {
      if (m === mode) return;
      const wasFlying = flying; if (flying) { Stage.halt(); endFly(); }
      mode = m; wrap.classList.toggle('mode-3d', m === '3d');
      const b = $('#tMode'); if (b) b.setAttribute('aria-pressed', m === '3d');
      const tok = ++modeTok;
      markSelected(); counter();
      if (m === '3d') {
        // Live-Bühne erst jetzt starten; Standbild unscharf halten, bis das erste Bild steht
        wrap.classList.remove('opening', 'handoff');
        // während einer Kamerafahrt: dort anhalten, wo die Kamera gerade ist (kein Sprung)
        if (!wasFlying) Stage.applyShot(cur, { dur: 0 });
        Stage.setMode('3d');
        if (drag) {
          // Ziehen auf dem Bild: Live-Szene steht exakt an derselben Stelle – nach dem ersten Live-Bild nahtlos überblenden
          wrap.classList.add('handoff');
          requestAnimationFrame(() => requestAnimationFrame(() => { if (tok !== modeTok) return; hideImage(); setTimeout(() => { if (tok === modeTok) wrap.classList.remove('handoff'); }, 450); }));
        } else {
          wrap.classList.add('opening'); if (!quiet) hint(true);   // Kamera bleibt exakt an der festen Position – kein Einschwenken, kein Zoom
          setTimeout(() => { if (tok === modeTok) { hideImage(); wrap.classList.remove('opening'); } }, 380);
        }
      } else {
        // zur festen Position: Kamera fliegt live dorthin, dann übernimmt das Standbild und die GPU ruht
        hint(false); hotspots.hide(); wrap.classList.remove('opening', 'handoff');
        const fly = animate && !reduced() ? Stage.applyShot(cur, { dur: 'auto' }) : (Stage.applyShot(cur, { dur: 0 }), 0);
        setTimeout(() => {
          if (tok !== modeTok) return;
          if (entry[cur]) showImage(entry[cur].full);
          setTimeout(() => { if (tok === modeTok) Stage.setMode('gallery'); }, entry[cur] ? 700 : 0);
        }, fly ? fly + 20 : 0);
      }
      hotspots.refresh(); note(); pump();
    }
    // Zustand unten rechts: Qualitätsstufe des sichtbaren Bildes bzw. Fortschritt des Pathtracings
    function note() {
      const el = $('#stageNote'); if (!el) return;
      let t = '', cls = '', p = null;
      if (mode === '3d' || flying) { t = ''; }   // Bedienhinweis erscheint nur einmal beim Öffnen (wie Porsche) – danach freie Sicht
      else if (!entry[cur]) { t = Stage.contextLost ? 'Ansicht vorübergehend nicht verfügbar' : 'Ansicht wird aktualisiert'; cls = Stage.contextLost ? '' : 'busy'; }
      el.className = 'stage-note ' + cls; el.style.setProperty('--p', p == null ? 0 : Math.round(p * 100));
      el.innerHTML = t ? `<i></i>${esc(t)}` : '';
    }
    // Leerlauf: erst Vorschaubilder aller Ansichten, dann fotorealistisch (aktuelle Ansicht zuerst)
    const idle = () => App.view === 'config' && performance.now() - (App.lastInput || 0) > 700 && !Stage.cameraMoving && !Stage.exporting && !Stage.contextLost;
    async function gate() { while (!idle()) await new Promise(r => setTimeout(r, 180)); }
    let pumpT = null;
    function pump() { clearTimeout(pumpT); pumpT = setTimeout(run, 400); }
    function run(want) {
      if (!key || window.__noBackground || document.hidden) return;
      if (Stage.contextLost || Stage.exporting) { pump(); return; }
      if (App.building || !Stage.root.children.length) { pump(); return; }   // erst rechnen, wenn das 3D-Modell zum Zustand passt   // Asset-Erzeugung / verdeckter Tab: keine Hintergrundjobs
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
        const h = Math.max(480, Math.min(900, Math.round(h0 * Math.min(pr, 1.5)))), w = Math.round(h * w0 / Math.max(1, h0) / 2) * 2;
        const cv = await Stage.renderShot(id, w, h, { samples: rasterSamples(), chunk: 2, gate, alive: () => tok === token && key === k && !App.building });
        if (!cv || tok !== token || App.building || ep !== Stage.contextEpoch) return;   // nie ein Bild aus einem verlorenen Grafikkontext speichern
        const blob = await new Promise(r => cv.toBlob(r, 'image/webp', 0.93));
        if (!blob || tok !== token || entry[id]) return;
        const full = await dataUrlOf(blob); if (tok !== token || entry[id]) return;
        entry[id] = { full, thumb: thumbOf(cv, w, h), blob, hq: false };
        updateThumb(id); persist(k); if (id === 'hero') renderInlineSummary();
        if (id === cur && mode === 'gallery') showImage(entry[id].full);
      } catch (e) { console.warn('Ansicht', id, e); }
      finally { rasterBusy = false; note(); clearTimeout(pumpT); pumpT = setTimeout(run, 900); }
    }
    async function persist(k) {
      const e = mem.get(k); if (!e) return;
      const shots = {}; for (const [id, v] of Object.entries(e)) if (v.blob) shots[id] = { blob: v.blob, thumb: v.thumb, hq: !!v.hq };
      try {
        await Projects.meta('sv:' + k, { t: Date.now(), shots });
        const ix = ((await Projects.meta('sv:index')) || []).filter(x => x !== k); ix.unshift(k);
        for (const old of ix.splice(16)) await Projects.meta('sv:' + old, null);
        await Projects.meta('sv:index', ix);
      } catch (err) {}
    }
    // Blättern: Pfeile, Tastatur, Wischen/Ziehen auf dem Bild
    strip.addEventListener('click', e => { const b = e.target.closest('.vw'); if (b) show(b.dataset.view); });
    $('#gPrev').addEventListener('click', () => step(-1));
    $('#gNext').addEventListener('click', () => step(1));
    // Wie bei jedem guten Konfigurator: auf dem Bild ziehen dreht sofort das Objekt. Der Zeiger wird an die
    // 3D-Bühne weitergereicht, die an exakt derselben Kameraposition wartet – ohne Umweg über eine Schaltfläche.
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
    renderStrip(); counter(); setTimeout(vsNav, 0);
    // Grafikkontext: nach der Wiederherstellung weiterrechnen; ist er dauerhaft verloren, zeigt die Bühne die Bildergalerie
    Stage.onContext(st => {
      if (st === 'restored') { if (mode === 'gallery' && !entry[cur]) Stage.renderOnce(); note(); pump(); }
      else if (st === 'failed' && mode === '3d') setMode('gallery');
      else note();
    });
    return {
      show, suggest, step, setMode, refreshKey,
      resetGuidance() { follower.reset(); }, get userControlled() { return follower.userControlled; },
      enter3D() { if (mode === '3d') hint(true); else setMode('3d'); }, hidePhoto: hideImage, note, list: VIEW_LIST, keyFor: viewKey, version: SHOT_VERSION, get presetDir() { return presetDir; },
      get current() { return cur; }, get photoOn() { return photoOn; }, get mode() { return mode; },
      thumbFull: id => (entry[id] ? entry[id].full : null),
      available: id => VL().some(v => v.id === id),
      thumb: id => (entry[id] ? entry[id].thumb : null),
      isHQ: id => !!(entry[id] && entry[id].hq),
      ready: () => VL().every(v => entry[v.id]),
      invalidateKey() { key = null; refreshKey(); },
      // wartet höchstens ~90 s auf ein Standbild (z. B. bei nicht verfügbarer Grafik) – danach null statt endloser Schleife
      async ensure(id) { for (let i = 0; i < 360 && !entry[id]; i++) { if (!rasterBusy) run(id); await new Promise(r => setTimeout(r, 250)); } return entry[id] ? entry[id].full : null; },
    };
  })();

  /* ---------- Hotspots ---------- */
  const hotspots = (() => {
    const box = $('#hotspots');
    let items = [];
    const roofName = s => ['roof2', 'roof4', 'roof6'].includes(s.cooling) ? COOLING[s.cooling].name : ({ entry: 'Dach zweiteilig mit Kabeleinführung', closed: 'Dach geschlossen', closedRaised: 'Dach geschlossen, erhöht' }[s.roof] || 'Dach');
    const DEF = {
      doors: { sec: 'doors', t: s => s.series === 'nt' ? (s.doorFront === 'perf' ? 'Stahltür perforiert' : 'Glastür ESG 4 mm') : DOORS[s.doorFront].name, d: 'Türen & Dach' },
      lock: { sec: 'security', t: s => LOCKS[s.lock].name, d: 'Schließsystem' },
      roof: { sec: s => ['roof2', 'roof4', 'roof6'].includes(s.cooling) ? 'climate' : 'doors', t: roofName, d: s => ['roof2', 'roof4', 'roof6'].includes(s.cooling) ? 'Klimatisierung' : 'Dach' },
      base: { sec: 'setup', t: s => BASES[s.base].name, d: 'Aufstellung' },
      sides: { sec: 'setup', t: s => `Seitenwände ${{ closed: 'beidseitig', bay: 'angereiht', none: 'ohne' }[s.sides] || ''}`, d: 'Aufstellung', when: s => s.series !== 'nt' },
      power: { sec: 'power', t: s => { const pp = pduProduct(s); return pp ? `${s.pdu.count} × ${pp.name}` : 'Stromverteilung'; }, d: 'Stromverteilung' },
      fit: { sec: 'fit', t: s => `${plural(s.devices.filter(d => !DEVICES[d.type].system).length, 'Gerät', 'Geräte')} · ${metrics(s).usedU} HE belegt`, d: 'Bestückung', when: s => App.ui.doors || s.doorFront === 'glass' },
      climate: { sec: 'climate', t: s => COOLING[s.cooling].name, d: 'Klimatisierung' },
    };
    const val = (v, s) => (typeof v === 'function' ? v(s) : v);
    function hide() { box.classList.remove('on'); }
    function enabled() { return App.ui.hotspots && !App.ui.dims && App.view === 'config' && views.mode === '3d'; }   // Punkte nur in der 3D-Ansicht
    function place() {
      if (!enabled() || !App.state) { hide(); return; }
      const s = App.state;
      const list = Stage.project(Stage.anchors().filter(a => DEF[a.id] && (!DEF[a.id].when || DEF[a.id].when(s))));
      const hint = id => ({ doors: 'Tippen: Türen öffnen/schließen', lock: 'Tippen: Tür öffnen', fit: 'Tippen: Innenraum ansehen', power: 'Tippen: Rücktür öffnen', roof: 'Tippen: zum Dach', base: 'Tippen: zum Sockel', sides: 'Tippen: zur Seite' }[id] || val(DEF[id].d, s));
      box.innerHTML = list.map(a => { const d = DEF[a.id]; return `<button class="hs${a.visible ? ' v' : ''}" data-hs="${a.id}" style="left:${a.x.toFixed(1)}px;top:${a.y.toFixed(1)}px" aria-label="${esc(val(d.t, s))} – ${esc(hint(a.id))}" tabindex="${a.visible ? 0 : -1}"><span class="hl">${esc(val(d.t, s))}<small>${esc(hint(a.id))}</small></span></button>`; }).join('');
      items = list;
      requestAnimationFrame(() => box.classList.add('on'));
    }
    let restT = null;
    Stage.onCamera(st => { clearTimeout(restT); if (st === 'move') hide(); else restT = setTimeout(place, 120); });
    const ACT = {
      doors: () => toggleDoors('front'), lock: () => toggleDoors('front'), fit: () => toggleDoors('front', true),
      power: () => toggleDoors('rear'),
      roof: () => Stage.applyShot('top', { dur: 800 }), base: () => Stage.applyShot('base', { dur: 800 }), sides: () => Stage.applyShot('side', { dur: 800 }), climate: null,
    };
    function toggleDoors(side, forceOpen = false) {
      const list = Stage.Doors.list.filter(d => d.side === side), open = forceOpen || !list.some(d => d.target > 0.01);
      Stage.doors(side, open); if (side === 'front') Stage.setAisle(open);
      App.ui.doors = Stage.Doors.list.some(d => d.target > 0.01); $('#tDoors').setAttribute('aria-pressed', App.ui.doors);
    }
    box.addEventListener('click', e => { const b = e.target.closest('.hs'); if (!b) return; const id = b.dataset.hs, d = DEF[id]; hide(); if (ACT[id]) ACT[id](); goStep(val(d.sec, App.state), { view: false }); });
    window.addEventListener('resize', () => { hide(); clearTimeout(restT); restT = setTimeout(place, 300); });
    return { hide, place, refresh() { clearTimeout(restT); if (Stage.cameraMoving) return; restT = setTimeout(place, 160); } };
  })();

  /* ---------- Ausstattungssuche ---------- */
  const search = (() => {
    const inp = $('#optQ'), out = $('#searchRes'), wrap = $('#qsearch');
    let idx = null, idxFor = '';
    const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
    // Index aus den Abschnitten: jede Auswahl-Schaltfläche mit ihrer Aktion
    function buildIndex() {
      const k = JSON.stringify(App.state) + App.ui.doors; if (idx && idxFor === k) return idx;
      idx = []; idxFor = k;
      const tmp = document.createElement('div');
      for (const st of ACC) {
        if (st.id === 'acc') continue;
        try { tmp.innerHTML = STEP_RENDER[st.id](); } catch (e) { continue; }
        tmp.querySelectorAll('[data-set], [data-act], [data-add]').forEach(b => {
          const act = b.dataset.act; if (act && !['series', 'preset', 'optimize'].includes(act)) return;
          if (b.matches('.ib, [data-info]')) return;
          const secEl = b.closest('.grp, .sec'), secT = secEl ? ((secEl.querySelector('.gt, h3') || {}).textContent || '') : '';
          const pick = sels => { for (const q of sels) { const e = b.querySelector(q); if (e) return e; } return null; };
          const tEl = pick(['.tl-t', '.rw-t', '.t', '.vt', '.mt', '.tt']), dEl = pick(['.tl-d', '.rw-d', '.d', '.vd', '.md', 'small']);
          const title = (tEl ? tEl.textContent : [...b.childNodes].filter(n => n.nodeType === 3 || (n.tagName !== 'SMALL' && n.tagName !== 'I')).map(n => n.textContent).join(' ')).replace(/\s+/g, ' ').trim();
          let text = b.textContent.replace(/\s+/g, ' ').trim(); if (!title) return;
          try { const ps = b.dataset.set ? JSON.parse(b.dataset.set) : {}; for (const [k, v] of Object.entries(ps)) if (typeof v !== 'object') text += ' ' + (DESC[`${k}:${v}`] || ''); } catch (e) {}
          idx.push({ sec: st.id, secT: secT || SEC_TITLE[st.id], title: secT && !norm(title).startsWith(norm(secT)) ? `${secT.trim()} · ${title}` : title, label: b.dataset.label || title, d: dEl ? dEl.textContent.trim() : '', text: norm(`${title} ${text} ${secT} ${SEC_TITLE[st.id]}`), attrs: [...b.attributes].filter(a => a.name.startsWith('data-') || a.name === 'disabled').map(a => [a.name, a.value]), checked: b.getAttribute('aria-checked') === 'true' || b.getAttribute('aria-pressed') === 'true' || b.classList.contains('on'), feas: b.dataset.feas || 'ok', why: b.title || (b.querySelector('.why') || {}).textContent || '' });
        });
      }
      return idx;
    }
    const mark = (t, q) => { const i = norm(t).indexOf(q); return i < 0 || q.length < 2 ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length)); };
    function run() {
      const q = norm(inp.value); wrap.classList.toggle('has', !!q);
      if (q.length < 2) { out.innerHTML = ''; return; }
      const words = q.split(' ');
      const hits = buildIndex().filter(it => words.every(w => it.text.includes(w)));
      const s = App.state;
      const prods = productsFor(s).filter(p => { const t = norm(`${p.name} ${p.id} ${p.sub || ''} ${Object.values(p.specs || {}).join(' ')}`); return words.every(w => t.includes(w)); }).slice(0, 8);
      const bySec = new Map(); hits.forEach(h => { if (!bySec.has(h.sec)) bySec.set(h.sec, []); bySec.get(h.sec).push(h); });
      let html = '';
      for (const [sec, list] of bySec) {
        html += `<div class="sr-h">${esc(SEC_TITLE[sec])}</div>` + list.slice(0, 6).map(h => `<button class="sr-i" ${h.attrs.map(([n, v]) => `${n}="${esc(v)}"`).join(' ')} aria-checked="${h.checked}" title="${esc(h.why)}"><span style="min-width:0"><span class="t">${mark(h.title, q.split(' ')[0])}</span>${h.d ? `<span class="d">${esc(h.d.slice(0, 110))}</span>` : ''}</span><span class="r">${h.checked ? icon('check', 's') : h.feas === 'conflict' ? 'erfordert Änderungen' : 'Wählen'}</span></button>`).join('');
      }
      if (prods.length) html += `<div class="sr-h">Zubehör</div>` + prods.map(p => { const st = accessoryStatus(p, s), q2 = s.accessories[p.id] || 0; return `<button class="sr-i" data-act="acc" data-arg="acc.${esc(p.id)}|1" ${st.ok ? '' : 'disabled'} title="${esc(st.ok ? '' : st.reason)}"><span style="min-width:0"><span class="t">${mark(p.name, q.split(' ')[0])}</span><span class="d"><span class="num">${esc(p.id)}</span>${st.ok ? '' : ' · ' + esc(st.reason)}</span></span><span class="r">${q2 ? `${q2} × ${icon('check', 's')}` : st.ok ? `${icon('plus', 's')} Hinzufügen` : 'nicht kombinierbar'}</span></button>`; }).join('');
      out.innerHTML = html || `<div class="sr-empty">Keine Ausstattung zu „${esc(inp.value.trim())}“ gefunden.</div>`;
    }
    let t = null;
    inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 110); });
    inp.addEventListener('keydown', e => { if (e.key === 'Escape') { inp.value = ''; run(); } });
    return { run, clear() { inp.value = ''; run(); }, refresh() { if (inp.value.trim().length >= 2) run(); } };
  })();

  /* ---------- Empfehlungen: je Grundmodell 3–5 geprüfte Vorlagen ---------- */
  function presetPrice(k) { try { const b = bom(normalize(presetState(k))); return b.complete ? b.netAfter : null; } catch (e) { return null; } }
  const presetCard = (k, p, cur) => { const pr = presetPrice(k); return `<button class="rc" data-act="presetClose" data-arg="${k}" aria-pressed="${cur === k}"><span class="ri"><img src="/rack/assets/thumbs/cut-preset-${k}.webp?v=${THUMB_V}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><img class="alt" src="/rack/assets/views/${esc(k)}/open.webp" alt="" loading="lazy" onerror="this.remove()"></span><span class="rb"><span class="rt">${esc(p.name)}</span><span class="rd">${esc(p.text)}</span><span class="rp">${pr != null ? fmtPrice(pr * priceFactor()) : '<span class="rq">Preis auf Anfrage</span>'}<span>${cur === k ? 'Ausgewählt' : 'Übernehmen'} ›</span></span></span></button>`; };
  function openRecos() {
    const s = App.state, cur = productOf(s), order = [cur, ...productList().filter(p => p !== cur)].filter(Boolean).map(p => p.id);
    $('#modal').innerHTML = `<div class="dh"><div><h2>Konfigurationsempfehlungen</h2><p>Geprüfte Vorlagen je Grundmodell – als Ausgangspunkt übernehmen und anpassen. Alle Schränke sind Katalogausführungen.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
      <div class="db">${order.filter(id => presetsFor(id).length).map(id => `<h3 class="rgrp">${esc(rackProductById(id).name)}</h3><div class="recos">${presetsFor(id).map(([k, p]) => presetCard(k, p, s.preset)).join('')}</div>`).join('')}</div>`;
    openModal(true);
  }
  function renderRecoCard() {
    const s = App.state, list = presetsFor(s ? (s.product || s.model) : 'is1server');
    $('.reco').hidden = !list.length;
    // Vorlagen-Karten wie im Kundenkonfigurator (Bild, Name, Preis, Pfeil); „Alle ansehen“ öffnet alle Grundmodelle
    $('#recoImgs').innerHTML = list.slice(0, 3).map(([k, p]) => { const pr = presetPrice(k); return `<button class="reco-card" data-act="presetClose" data-arg="${k}" aria-pressed="${!!s && s.preset === k}" aria-label="Vorlage ${esc(p.name)} übernehmen" title="${esc(p.text)}">
        <span class="preset-check" aria-hidden="true">${icon('check', 's')}</span>
        <span class="reco-product"><img src="/rack/assets/thumbs/cut-preset-${k}.webp?v=${THUMB_V}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><img class="alt" src="/rack/assets/views/${esc(k)}/open.webp" alt="" loading="lazy" onerror="this.remove()"></span>
        <span class="reco-copy"><span class="reco-name">${esc(p.name)}</span><span class="reco-foot"><b class="reco-price num">${pr != null ? fmtPrice(pr * priceFactor()) : 'Auf Anfrage'}</b><span class="preset-arrow" aria-hidden="true">${icon('right', 's')}</span></span></span>
      </button>`; }).join('');
  }

  /* ---------- Grundmodell wechseln ---------- */
  function openModels() {
    const s = App.state;
    $('#modal').innerHTML = `<div class="dh"><div><h2>Grundmodell wechseln</h2><p>Übernimmt die Standardausführung des Grundmodells; Bestückung und Infrastruktur bleiben innerhalb derselben Baureihe erhalten.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
      <div class="recos">${productList().map(P => { const id = P.id, M = { name: P.name, line: P.line }, on = s.product === id, pv = modelValues(P.model), pr = modelFromPrice(id); return `<button class="rc" data-act="modelClose" data-arg="${esc(id)}" aria-pressed="${on}"><span class="ri"><img src="${esc(P.image || modelImg(P.model))}" alt="" onerror="this.style.visibility='hidden'"></span><span class="rb"><span class="rt">${esc(M.name)}</span><span class="rd">${esc(M.line)}</span><span class="rd">${esc(pv.hes)}</span><span class="rp">${pr != null ? `<span style="color:var(--ink);font-weight:700">ab ${fmtPrice(pr * priceFactor())}</span>` : '<span class="rq">Preis auf Anfrage</span>'}<span>${on ? 'Aktuelles Modell' : 'Wählen'} ›</span></span></span></button>`; }).join('')}</div>`;
    openModal(true);
  }

  /* ---------- Technische Daten und Serienausstattung ---------- */
  function openSpecs() {
    const s = App.state, st = articleStatus(s), M = MODELS[s.model];
    $('#prodDrawer').innerHTML = `<div class="dh"><div><h2>Technische Daten</h2><p>${esc(configTitle(s))}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
      <div class="db"><dl class="kv" style="margin-top:12px">${techRows(s).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <h3 style="font-size:15px;margin:26px 0 8px">Serienausstattung</h3><div class="opts">${modelEquipment(s).map(t => `<div class="citem ok" style="grid-template-columns:22px minmax(0,1fr)"><span class="lv ok">${icon('check', 's')}</span><div class="t" style="font-weight:600;font-size:14px">${esc(t)}</div></div>`).join('')}</div>
      <p class="hint" style="margin-top:16px">Quelle: ${esc(st.src)} · <a href="${esc(M.url)}" target="_blank" rel="noopener">Produktseite auf schaefer-it-systems.de</a></p></div>
      <div class="df"><button class="btn ghost" data-act="export" data-arg="pdf">${icon('print', 's')} Datenblatt (PDF)</button><button class="btn primary" data-act="summary">Zusammenfassung</button></div>`;
    openDrawer('#prodDrawer');
  }

  /* ---------- Vergleich ---------- */
  const cmp = { b: null };
  async function openCompare() {
    const list = await Projects.list().catch(() => []);
    const opts = [...Object.entries(PRESETS).map(([k, p]) => ({ v: 'preset:' + k, t: `Vorlage: ${p.name}` })), ...(App.hist.length ? [{ v: 'prev', t: 'Vorherige Version dieser Konfiguration' }] : []), ...list.filter(p => !App.project || p.id !== App.project.id).map(p => ({ v: 'proj:' + p.id, t: `Projekt: ${p.name}` }))];
    if (!cmp.b || !opts.some(o => o.v === cmp.b)) cmp.b = App.hist.length ? 'prev' : opts[0].v;
    const resolve = async v => {
      if (v.startsWith('preset:')) { const k = v.slice(7); return { s: normalize({ ...clone(DEFAULT_STATE), ...clone(PRESETS[k].state) }), img: `/rack/assets/thumbs/cut-preset-${k}.webp?v=${THUMB_V}`, name: PRESETS[k].name }; }
      if (v === 'prev') return { s: App.hist[App.hist.length - 1], img: null, name: 'Vorherige Version' };
      const p = await Projects.get(v.slice(5)); return { s: normalize(p.state), img: p.thumb, cover: !!p.thumb, name: p.name };
    };
    const aCut = summaryCutout(), aHero = views.thumbFull('hero');
    const A = { s: App.state, img: aCut || aHero || modelImg(App.state.model), cover: !aCut && !!aHero, name: 'Aktuelle Konfiguration' }, B = await resolve(cmp.b);
    const ra = techRows(A.s), rb = new Map(techRows(B.s)), keys = [...new Set([...ra.map(r => r[0]), ...rb.keys()])];
    const ma = new Map(ra);
    const ba = bom(A.s), bb = bom(B.s);
    $('#modal').innerHTML = `<div class="dh"><div><h2>Vergleichen</h2><p>Unterschiede sind blau hervorgehoben.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
      <div class="cmpv"><table><thead><tr><th></th><td><div class="ci${A.cover ? ' cover' : ''}">${A.img ? `<img src="${A.img}" alt="">` : ''}</div><b>${esc(A.name)}</b></td><td><div class="ci${B.cover ? ' cover' : ''}">${B.img ? `<img src="${B.img}" alt="">` : icon('rack', 'l')}</div><select id="cmpSel" aria-label="Vergleich mit">${opts.map(o => `<option value="${esc(o.v)}" ${o.v === cmp.b ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select></td></tr></thead>
      <tbody><tr><th>Preis netto</th><td>${ba.complete ? fmtPrice(ba.netAfter) : 'auf Anfrage'}</td><td class="${(ba.complete ? ba.netAfter : null) !== (bb.complete ? bb.netAfter : null) ? 'diff' : ''}">${bb.complete ? fmtPrice(bb.netAfter) : 'auf Anfrage'}${ba.complete && bb.complete && ba.netAfter !== bb.netAfter ? ` <small style="font-weight:400;color:var(--ink-3)">(${fmtDelta(bb.netAfter - ba.netAfter)})</small>` : ''}</td></tr>
      ${keys.map(k => { const a = ma.get(k) || '–', b = rb.get(k) || '–'; return `<tr><th>${esc(k)}</th><td>${esc(a)}</td><td class="${a !== b ? 'diff' : ''}">${esc(b)}</td></tr>`; }).join('')}</tbody></table></div>
      <div class="df"><button class="btn ghost" data-act="close">Schließen</button><button class="btn primary" data-act="cmpTake">Diese Variante übernehmen</button></div>`;
    cmp.state = B.s;
    openModal(true);
    $('#cmpSel').addEventListener('change', e => { cmp.b = e.target.value; openCompare(); });
  }

  /* ---------- Konfigurationscode ---------- */
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = str => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function packState(s) {
    const o = canonicalState(s); o.devices = s.devices.map(d => [d.type, d.u]);
    const data = new TextEncoder().encode(JSON.stringify(o));
    if (!window.CompressionStream) return 'j' + b64u(data);
    const cs = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return 'z' + b64u(await new Response(cs).arrayBuffer());
  }
  async function unpackState(str) {
    let bytes = unb64u(str.slice(1));
    if (str[0] === 'z') bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    const o = JSON.parse(new TextDecoder().decode(bytes));
    o.devices = (o.devices || []).map(([type, u]) => ({ id: uid(), type, u }));
    return normalize({ ...clone(DEFAULT_STATE), ...o });
  }
  const codeOf = s => { const h = fnv(JSON.stringify(canonicalState(s))).toUpperCase().padStart(7, '0'); return ('S' + h).slice(0, 8); };
  async function openCode() {
    const s = App.state, code = codeOf(s), packed = await packState(s);
    const link = `${location.origin}${location.pathname}#cfg=${packed}`;
    Projects.meta('code:' + code, { state: s, t: Date.now() }).catch(() => {});
    $('#modal').innerHTML = `<div class="dh"><div><h2>Konfigurationscode</h2><p>Mit dem Code finden Sie diese Konfiguration wieder; der Link öffnet sie auf jedem Gerät.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
      <div class="db"><div class="codebox"><b class="num">${code}</b></div>
      ${typeKeyBlock(rackSapParts(s), { note: articleNumber(s) ? `Bestellnummer Schrank ${articleNumber(s)}` : '' })}
      <div class="linkrow"><input id="cfgLink" value="${esc(link)}" readonly aria-label="Link zur Konfiguration"><button class="btn primary sm" data-act="copyLink">${icon('copy', 's')} Link kopieren</button></div>
      <h3 style="font-size:14px;margin:26px 0 8px">Code oder Link öffnen</h3>
      <div class="linkrow"><input id="codeIn" placeholder="z. B. S1A2B3C4 oder Link" aria-label="Code oder Link"><button class="btn ghost sm" data-act="openCode">Öffnen</button></div>
      <p class="hint">Der Link enthält die vollständige Konfiguration (komprimiert, ohne personenbezogene Daten). Codes sind in diesem Browser gespeichert.</p></div>`;
    openModal();
  }
  async function openCodeInput() {
    const v = ($('#codeIn').value || '').trim(); if (!v) return;
    try {
      let st = null;
      const m = v.match(/#cfg=([\w-]+)/) || (v.length > 20 && /^[jz][\w-]+$/.test(v) ? [0, v] : null);
      if (m) st = await unpackState(m[1]);
      else { const rec = await Projects.meta('code:' + v.toUpperCase()); st = rec && rec.state; }
      if (!st) { toast('Code nicht gefunden – bitte den Link verwenden', { kind: 'err' }); return; }
      closeOverlays(); set(() => normalize(st), { fit: true, quiet: true }); toast('Konfiguration geöffnet', { undo: true });
    } catch (e) { toast('Code konnte nicht gelesen werden', { kind: 'err' }); }
  }
  async function openFromHash() {
    const m = location.hash.match(/#cfg=([\w-]+)/); if (!m) return false;
    try {
      const st = await unpackState(m[1]);
      await Projects.flush();
      const p = Projects.newProject(st, 'Geteilte Konfiguration'); await Projects.put(p); loadProject(p);
      history.replaceState(null, '', location.pathname);
      toast('Geteilte Konfiguration als neues Projekt geöffnet');
      return true;
    } catch (e) { toast('Link konnte nicht gelesen werden', { kind: 'err' }); return false; }
  }

  /* ---------- Szene anpassen ---------- */
  const SCENES = [
    { k: 'studio', t: 'Studio', bg: 'radial-gradient(circle at 50% 70%, #FAFBFC, #E4E6E9)' },
    { k: 'room', t: 'Serverraum', bg: 'linear-gradient(180deg, #E6E8EA 0 55%, #B9BEC4 55% 100%)' },
    { k: 'dc', t: 'Rechenzentrum', bg: 'linear-gradient(180deg, #0B1017 0 50%, #1B222C 50% 100%)' },
  ];
  function openScene(anchor) {
    const u = App.ui, tog = (act, t, d, on) => `<button class="tog" role="menuitemcheckbox" aria-checked="${on}" data-act="${act}"><span><span class="t">${t}</span><br><span class="d">${d}</span></span><span class="switch"></span></button>`;
    const m = $('#menu');
    m.innerHTML = `<div class="lbl">Umgebung</div><div class="scenes">${SCENES.map(sc => `<button class="scn" role="menuitemradio" aria-checked="${u.env === sc.k}" data-act="scene" data-arg="${sc.k}"><i style="background:${sc.bg}"></i>${sc.t}</button>`).join('')}</div><hr>
      ${tog('togSides', 'Innenansicht', 'Seitenwände ausblenden (S)', u.sides)}${tog('togDims', 'Maße & Schwenkbereiche', 'Außenmaße, HE und Türradien (M)', u.dims)}${tog('togExample', 'Beispielbestückung', 'Server, Switches und USV als Platzhalter (B)', u.example)}${tog('togHot', 'Hotspots', 'Punkte zu Ausstattungsbereichen', u.hotspots)}<hr>
      <div class="lbl">Darstellungsqualität</div>${Object.keys(QUAL).map(q => `<button role="menuitemradio" aria-checked="${GFX.quality.level === q}" data-act="qual" data-arg="${q}">${GFX.quality.level === q ? icon('check', 's') : '<span></span>'}<span><span class="t">${QUAL[q]}</span></span></button>`).join('')}`;
    m.style.minWidth = '340px';
    placeMenu(m, anchor.getBoundingClientRect());
  }
  /* ---------- Szene anpassen: die Pille klappt nach oben auf (wie Porsche „Hintergrund · Verdeck“) ---------- */
  const scenePanel = (() => {
    const pill = $('#pillTools'), inner = $('#scenePanelIn'), btn = $('#tScene');
    // gleicher Umschalter wie im Betriebs-Konfigurator: weiße Auswahlfläche gleitet zur gewählten Option
    const seg = (act, items, cur) => `<div class="sp-seg${items.length === 3 ? ' n3' : ''}" role="group" style="--selected:${Math.max(0, items.findIndex(([v]) => cur === v))}"><i class="sp-thumb" aria-hidden="true"></i>${items.map(([v, t]) => `<button data-act="${act}" data-arg="${v}" aria-pressed="${cur === v}">${t}</button>`).join('')}</div>`;
    const isOpen = () => pill.classList.contains('open');
    function render() {
      const u = App.ui;
      // gezielt aktualisieren statt neu aufbauen: so gleitet die weiße Auswahlfläche zur neuen Option
      patchHTML(inner, `<div class="sp-grid">
        <div><div class="sp-l">Hintergrund</div><div class="sp-bgs">${SCENES.map(sc => `<button class="sp-bg" data-act="spScene" data-arg="${sc.k}" aria-pressed="${u.env === sc.k}" aria-label="${sc.t}"><i style="background:${sc.bg}"></i><span>${sc.t}</span></button>`).join('')}</div></div>
        <div><div class="sp-l">Türen</div>${seg('spDoors', [[0, 'Zu'], [1, 'Offen']], u.doors ? 1 : 0)}</div>
        <div><div class="sp-l">Seitenwände</div>${seg('spSides', [[0, 'An'], [1, 'Aus']], u.sides ? 1 : 0)}</div>
        <div><div class="sp-l">Maße</div>${seg('spDims', [[0, 'Aus'], [1, 'An']], u.dims ? 1 : 0)}</div>
        <div><div class="sp-l">Beispielbestückung</div>${seg('spExample', [[0, 'Aus'], [1, 'An']], u.example ? 1 : 0)}</div>
        <div class="sp-wide"><div class="sp-l">Darstellungsqualität</div>${seg('spQual', Object.entries(QUAL), GFX.quality.level)}</div></div>`);
    }
    function toggle(on = !isOpen()) { if (on) render(); pill.classList.toggle('open', on); btn.setAttribute('aria-expanded', on); }
    btn.addEventListener('click', () => toggle());
    // schließt bei Klick außerhalb der Bühne (Drehen der 3D-Ansicht lässt es offen) und mit Esc
    document.addEventListener('pointerdown', e => { if (isOpen() && !pill.contains(e.target) && !$('#stageWrap').contains(e.target)) toggle(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) toggle(false); });
    return { toggle, refresh() { if (isOpen()) render(); } };
  })();
  // Beispielbestückung ein-/ausblenden: nur Anzeige – Stückliste, Prüfungen und Angebot bleiben unverändert
  function setExample(on) {
    if (App.ui.example === on) return;
    App.ui.example = on; build3D(false); scenePanel.refresh();
    try { localStorage.setItem('rk-beispiel', on ? '1' : '0'); } catch (e) {}
    toast(on ? 'Beispielbestückung wird angezeigt' : 'Beispielbestückung ausgeblendet – Stückliste und Angebot bleiben unverändert');
  }
  function setScene(k) {
    App.ui.env = k; Stage.setEnvironment(k);
    const w = $('#stageWrap'); w.classList.toggle('dc', k === 'dc'); w.classList.toggle('room', k === 'room');
    applyToggles(); views.refreshKey();
    try { localStorage.setItem('rk-scene', k); } catch (e) {}
  }

  /* ---------- Zusammenfassung (Vollbild-Blatt) ---------- */
  const summary = (() => {
    const el = $('#sumSheet');
    let heroTok = 0;
    function render() {
      const s = App.state, b = App.bom, r = App.report, st = articleStatus(s), dl = delivery(s);
      const hero = views.thumbFull('hero');
      // Galerie nur mit Ansichten, die es für diese Ausführung gibt (z. B. Slimline ohne Rückansicht)
      const gal = ['front', 'open', 'rear', 'handle', 'side', 'top'].filter(id => views.available(id)).slice(0, 4);
      el.innerHTML = `<div class="sum-in">
        <div class="sum-back"><button class="lnk" data-act="closeSummary">${icon('left', 's')} Zurück zur Konfiguration</button></div>
        <div class="sum-top">
          <div><figure class="sum-hero" id="sumHero" style="margin:0">${hero ? `<img src="${hero}" alt="Rendering der Konfiguration">` : '<div class="wait"></div>'}</figure>
            <div class="sum-gal">${gal.map(id => { const u = views.thumbFull(id); return `<span class="sg" data-v="${id}">${u ? `<img src="${u}" alt="">` : '<i class="wait"></i>'}</span>`; }).join('')}</div></div>
          <div class="sum-side">
            <div class="p-eyebrow">${esc(MODELS[s.model].name)} · Bestell-Nr. <span class="num">${esc(st.art)}</span></div>
            <h1>${esc(configTitleShort(s))}</h1>
            <div class="p-sub">${esc(dl.label)} · ${esc(dl.days)}</div>
            <div class="sum-price">${b.complete ? `
              <div class="row2"><span>Summe netto</span><span class="num">${fmtPrice(b.net)}</span></div>
              <div class="row2"><span>zzgl. MwSt. ${Math.round(BRAND.vat * 100)} %</span><span class="num">${fmtPrice(b.vat)}</span></div>
              <div class="big"><span>Gesamt brutto</span><b class="num">${fmtPrice(b.gross)}</b></div>` : `
              <div class="big"><span>Gesamtpreis</span><b class="num">Auf Anfrage</b></div>
              <p class="p-legal" style="margin:6px 0 0">Ihr persönliches Angebot mit Preis und Lieferzeit erstellt unser Vertrieb.</p>`}
            </div>
            <button class="chipbtn ${r.errs ? 'err' : r.warns ? 'warn' : ''}" data-act="checks"><span class="ic">${icon(r.errs ? 'alert' : r.warns ? 'warn' : 'check', 's')}</span>${r.errs || r.warns ? `${r.errs ? plural(r.errs, 'Fehler', 'Fehler') : ''}${r.errs && r.warns ? ' · ' : ''}${r.warns ? plural(r.warns, 'Hinweis', 'Hinweise') : ''} im Prüfbericht` : 'Geprüft: Statik, Einbau, Strom, Klima, Zutritt'}</button>
            <button class="btn primary" data-act="request">Unverbindlich anfragen</button>
            <div class="grid2"><button class="btn grey" data-act="export" data-arg="pdf">${icon('print', 's')} PDF</button><button class="btn grey" data-act="code">${icon('link', 's')} Code</button></div>
            <p class="p-legal" style="margin:0">${esc(priceLegal(b))}. Verbindliches Angebot durch SCHÄFER IT-Systems.</p>
          </div>
        </div>
        <div class="sum-grid">
          <section><h2>Technische Daten</h2><dl class="kv">${techRows(s).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>
          <section><h2>Stückliste</h2>${bomTable(b)}</section>
          <section><h2>Technische Zeichnung</h2><div class="drawing">${drawingSVG(s)}</div></section>
          <section><h2>Export</h2><div class="exports">${EXPORTS.map(e => `<button class="exp" data-act="export" data-arg="${e.k}"><span class="ext">${e.ext}</span><span><span class="t">${e.t}</span><br><span class="d">${e.d}</span></span></button>`).join('')}</div></section>
        </div></div>`;
      hydrateIcons(el);
      const tok = ++heroTok;
      if (!hero) views.ensure('hero').then(u => { if (!u || tok !== heroTok || !el.classList.contains('on')) return; const h = $('#sumHero'); if (h) h.innerHTML = `<img src="${u}" alt="Rendering der Konfiguration">`; });
      // fehlende Galeriebilder nacheinander nachladen, statt leere Bildrahmen zu zeigen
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

  /* ---------- Scroll-Spy: die Bühne zeigt passend zur Kategorie im Blick die passende Ansicht (wie Räder → Radansicht) ---------- */
  const spy = observeViewSections({
    root: () => $('#pbody'),
    // Schwebt die 3D-Ansicht oben, liegt der Lesefokus unter ihr
    focus: () => Math.max($('#cbar').getBoundingClientRect().bottom + 32 + (parseFloat(document.documentElement.style.getPropertyValue('--float-top')) || 0), innerHeight * .3),
    active: () => App.view === 'config' && document.documentElement.dataset.design !== 'schaefer',
    blocked: () => !!$('.modal.on, .drawer.on, .isheet.on') || $('#pillTools').classList.contains('open'),
    select(sec, feature) {
      const key = rackSectionKey(feature, sec); const view = customFeatureView(key, SEC_VIEW[sec]);
      App.step = ACC.findIndex(a => a.id === sec);
      progress.update();
      views.suggest(view, { section: key });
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
  /* ---------- Produktwelt (früher Hauptmenü, Modellwechsel-Dialog und Produktübersicht) ----------
     „Produkte“ oben links blendet alle Rack-Modelle von links ein – echte Fotos, beim Überfahren geöffnet.
     Projekte stehen hinter dem Ordner-Symbol, Konto im Kontomenü rechts, Rechtliches unten in der Einblendung. */
  const drawer = createProductDrawer({
    eyebrow: 'SCHÄFER IT-Systems', title: 'Unsere Racks',
    hero: { src: '/assets/img/fotos/welt-it.webp', title: 'IT-Infrastruktur, die mitwächst', text: 'Modell wählen – Höhe, Breite, Tiefe, Bestückung und Kühlung stellen Sie im Konfigurator ein.' },
    // nur Produkte dieses Bereichs (IT-Systems) – keine Verweise in die Betriebseinrichtung
    items: () => productList().map(P => { const pr = modelFromPrice(P.id); return { id: P.id, name: P.name, category: SERIES[MODELS[P.model].series].family, photos: productPhotos({ rackModel: P.model }), image: P.image || modelImg(P.model), current: App.state.product === P.id && App.view === 'config', draft: P.draft,
      price: pr != null ? `ab ${fmtPrice(pr * priceFactor())} netto` : 'Preis auf Anfrage' }; }),
    note: 'Beim Wechsel innerhalb einer Baureihe bleiben Bestückung und Infrastruktur erhalten.',
    phone: BRAND.phone, onRequest: () => ACTIONS.request(),
    onPick: P => { if (App.view !== 'config') showView('config'); ACTIONS.model(P.id); },
    legal: [{ label: 'Impressum', href: CONFIG.url('imprint') }, { label: 'Datenschutz', href: CONFIG.url('privacy') }, { label: 'Kontakt', href: CONFIG.url('contact') }],
  });
  $('#mainMenu').addEventListener('click', () => { closeOverlays(); drawer.open(); });
  initSnapSliders();

  /* ---------- Aktionen (werden beim Start registriert) ---------- */
  const registerActions = () => Object.assign(ACTIONS, {
    changeModel: () => drawer.open(),
    modelClose: id => { closeOverlays(); ACTIONS.model(id); },
    seriesClose: id => { closeOverlays(); ACTIONS.series(id); },
    recos: () => openRecos(),
    presetClose: k => { closeOverlays(); ACTIONS.preset(k); },
    specs: () => openSpecs(),
    code: () => openCode(),
    copyLink: async () => { const i = $('#cfgLink'); try { await navigator.clipboard.writeText(i.value); toast('Link kopiert'); } catch (e) { i.select(); document.execCommand('copy'); toast('Link kopiert'); } },
    openCode: () => openCodeInput(),
    cmpTake: () => { const st = cmp.state; closeOverlays(); if (st) { set(() => clone(st), { fit: true, quiet: true }); toast('Variante übernommen', { undo: true }); } },
    summary: () => summary.open(),
    closeSummary: () => summary.close(),
    hideBanner: () => {},
    clearSearch: () => search.clear(),
    saveNow: async () => { await Projects.flush(); toast(Projects.folder.linked ? `Gespeichert – auch im Ordner „${Projects.folder.name}“` : 'Gespeichert – alle Änderungen werden automatisch gesichert'); },
    scene: k => { setScene(k); openScene($('#tScene')); },
    spScene: k => { setScene(k); scenePanel.refresh(); },
    spDoors: v => { const on = v === '1'; if (views.mode !== '3d') views.setMode('3d'); App.ui.doors = on; Stage.Doors.setAll('all', on); Stage.setAisle(on); $('#tDoors').setAttribute('aria-pressed', on); applyToggles(); },
    spSides: v => { App.ui.sides = v === '1'; applyToggles(); views.refreshKey(); },
    spDims: v => { App.ui.dims = v === '1'; if (App.ui.dims && views.mode !== '3d') views.setMode('3d'); applyToggles(); },
    togSides: () => { App.ui.sides = !App.ui.sides; applyToggles(); views.refreshKey(); openScene($('#tScene')); },
    togDims: () => { App.ui.dims = !App.ui.dims; if (App.ui.dims && views.mode !== '3d') views.setMode('3d'); applyToggles(); openScene($('#tScene')); },
    spExample: v => setExample(v === '1'),
    spQual: q => { setQuality(q); scenePanel.refresh(); },
    togExample: () => { setExample(!App.ui.example); openScene($('#tScene')); },
    togHot: () => { App.ui.hotspots = !App.ui.hotspots; hotspots.refresh(); try { localStorage.setItem('rk-hot', App.ui.hotspots ? '1' : '0'); } catch (e) {} openScene($('#tScene')); },
  });

  // Nach jedem Neuaufbau: Ansicht beibehalten, Standbilder und Hotspots aktualisieren
  let firstBuild = true;
  function onBuild(fit) {
    const v = views.current, first = firstBuild; firstBuild = false;
    if (views.mode === 'gallery') { Stage.applyShot(v, { dur: 0 }); if (!views.photoOn) Stage.renderOnce(); }
    else if (fit && !views.userControlled && !App.focusFeature) Stage.reframe(700);   // freie 3D-Ansicht: neu einpassen, die eigene Blickrichtung bleibt
    // Selbst gezoomt oder gedreht (z. B. ins Schloss oder in den Innenraum): Änderungen lassen die Kamera stehen –
    // erst das Weiterscrollen zu einem anderen Ausstattungsmerkmal führt die Ansicht wieder
    if (App.focusFeature === '@modell') { App.focusFeature = null; views.suggest('hero', { section: '@modell', force: true }); }
    if (App.focusFeature) { const feature = App.focusFeature; App.focusFeature = null; if (!views.userControlled) views.suggest(customFeatureView(feature, SEC_VIEW[ACC[App.step]?.id]), { section: feature }); }
    views.refreshKey();
    hotspots.refresh();
    summary.refresh();
    renderRecoCard();   // Vorlagen folgen Grundmodell, gewählter Vorlage und Preisanzeige
    setTimeout(() => { const r = $('#pSum').getBoundingClientRect(); if (r.top < innerHeight + 300 && r.bottom > -300) renderSummaryCutout(); }, 600);
    views.note();
    // Die Bühne ist immer live und frei drehbar – sobald das Modell steht, übernimmt die 3D-Szene (schwenkt sanft ein)
    if (first && views.mode !== '3d') views.setMode('3d');
  }
  Stage.setMode('gallery');
  renderRecoCard();
  try { if (localStorage.getItem('rk-hot') === '1') App.ui.hotspots = true; } catch (e) {}   // Hotspots nur auf Wunsch (Szene anpassen)
  try { if (localStorage.getItem('rk-beispiel') === '0') App.ui.example = false; } catch (e) {}
  return { views, hotspots, search, summary, spy, progress, drawer, onBuild, openScene, setScene, setExample, openCompare, openFromHash, codeOf, registerActions, scenePanel };
})();
