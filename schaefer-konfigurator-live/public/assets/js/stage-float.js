/* =====================================================================
   SCHWEBENDE 3D-ANSICHT – Telefon und schmale Fenster
   ---------------------------------------------------------------------
   Inhalt
     1. Reine Geometrie: Fensterrahmen, Einrasten oben/unten, Parken am Rand (testbar ohne Browser)
     2. Zustände: angedockt · schwebend (oben/unten, geparkt) · Großansicht
     3. Griff: verschieben, nach oben/unten einrasten, zur Seite schnippen = parken
     4. Großansicht (ersetzt auf dem iPhone den fehlenden Vollbildmodus)
   Wie die schwebende Wiedergabe von iOS: Scrollt man in die Ausstattung, bleibt die
   3D-Ansicht in voller Kartenbreite, nur flacher, als schwebendes Fenster sichtbar.
   Darin lässt sich normal drehen, zoomen und Türen öffnen. Verschoben wird am Griff
   oben; zur Seite geschnippt verschwindet das Fenster, eine Lasche mit Pfeil holt es zurück.
   ===================================================================== */

/* ---------- 1. Geometrie ---------- */
export const FLOAT_GAP = 8;
// Höhe im Verhältnis zur Breite: flacher als die angedockte Bühne, das Produkt bleibt ganz im Bild
export const FLOAT_RATIO = .58;
// Federkurve und Dauer wie bei iOS-Übergängen (schnell los, weich ausrollend, ohne Nachwippen)
export const SPRING = 'cubic-bezier(.32, .72, 0, 1)';
export const SPRING_MS = 520, DOCK_MS = 420;

// Kamera-Zoom, damit das Bild der angedockten Bühne (skaliert auf Fensterbreite) ins flachere Band passt
export function floatZoom({ h, slotH, scale = 1 }) {
  return Math.min(1, h / Math.max(1, slotH * scale));
}

// Rahmen des Fensters: gleiche Breite und Lage wie die angedockte Bühne (Kartenbreite).
// Im Querformat schmaler und rechts, damit die Ausstattung lesbar bleibt.
export function floatFrame({ vw, vh, left, width, top = 0, bottom = 0 }) {
  const landscape = vw > vh;
  let w = width, x = left;
  let h = Math.round(w * FLOAT_RATIO);
  const maxH = Math.round((vh - top - bottom) * (landscape ? .5 : .36));
  if (h > maxH) { h = Math.max(120, maxH); if (landscape) { w = Math.min(width, Math.round(h / FLOAT_RATIO)); x = left + width - w; } }
  return { x, w, h };
}

// Senkrechte Ruhelagen: direkt unter der Kopfleiste oder über dem unteren Rand
export function floatStops({ vh, h, top = 0, bottom = 0 }) {
  return { top: top + FLOAT_GAP, bottom: vh - bottom - FLOAT_GAP - h };
}

// Loslassen am Griff: Schwung (px/ms) wird kurz vorausberechnet. Weit genug zur Seite
// gezogen oder geschnippt → geparkt; sonst rastet das Fenster oben oder unten ein.
export function settleFloat({ dx, y, vx = 0, vy = 0, w, stops }) {
  const px = dx + vx * 160, py = y + vy * 160;
  if (Math.abs(px) > w * .32 || (Math.abs(vx) > .6 && Math.abs(vx) > Math.abs(vy))) return { edge: null, parked: px < 0 ? 'left' : 'right' };
  return { edge: Math.abs(py - stops.top) <= Math.abs(py - stops.bottom) ? 'top' : 'bottom', parked: null };
}

/* ---------- 2. Zustände ---------- */
const KEY = 'skp-stage-float-2';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } };
const save = s => { try { localStorage.setItem(KEY, JSON.stringify({ edge: s.edge })); } catch (e) {} };
const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

/**
 * @param {object} o
 * @param {HTMLElement} o.wrap   Bühne (#stageWrap)
 * @param {HTMLElement} o.col    Spalte der Bühne (bleibt im Seitenfluss, hält den Platz)
 * @param {HTMLElement} o.panel  Ausstattung; das Fenster schwebt nur, solange sie sichtbar ist
 * @param {HTMLElement} o.tab    Lasche am Rand (geparktes Fenster)
 * @param {HTMLElement} o.ctl    Bedienelemente des Fensters (Griff, Parken, Großansicht)
 * @param {HTMLElement} o.close  Schließen-Taste der Großansicht
 * @param {() => boolean} o.allowed  Konfigurator sichtbar, keine eigene Seite offen
 * @param {() => number} o.topInset  Unterkante der Kopfleiste
 * @param {(state: string) => void} o.onChange
 */
export function createStageFloat({ wrap, col, panel, tab, ctl, close, stage, allowed, topInset, setZoom = () => {}, onChange = () => {} }) {
  const mq = matchMedia('(max-width: 920px)');
  const pref = Object.assign({ edge: 'top' }, load());
  let state = 'docked', parked = null, frame = { x: 0, w: 0, h: 0 }, pos = { x: 0, y: 0 }, scrollY0 = 0, fullFromFloat = false, slotH = 0, dockW = 0, anims = [];
  const grip = ctl.querySelector('[data-float="grip"]');
  const root = document.documentElement;

  // Sichere Ränder (Notch, Home-Leiste) über ein unsichtbares Messelement – env() ist in JS nicht direkt lesbar
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);
  const insets = () => { const cs = getComputedStyle(probe); return { top: Math.max(topInset(), parseFloat(cs.paddingTop) || 0), bottom: parseFloat(cs.paddingBottom) || 0 }; };
  const stopAnims = () => { for (const a of anims) try { a.cancel(); } catch (_) {} anims = []; };
  const run = (el, frames, opts) => { const a = el.animate(frames, { duration: SPRING_MS, easing: SPRING, ...opts }); anims.push(a); return a; };
  const nextPaint = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

  // Lage der angedockten Bühne = Spalte (gleiche Breite wie die Karten der Ausstattung)
  function measure() {
    const r = col.getBoundingClientRect(), ins = insets();
    frame = floatFrame({ vw: innerWidth, vh: innerHeight, left: r.left, width: r.width, ...ins });
    return { stops: floatStops({ vh: innerHeight, h: frame.h, ...ins }), ins };
  }
  // Ausstattung rückt nicht unter das Fenster: Lesefokus und Sprungziele berücksichtigen es
  function occupy() {
    const onTop = state === 'float' && !parked && pref.edge === 'top';
    root.style.setProperty('--float-top', onTop ? (frame.h + FLOAT_GAP) + 'px' : '0px');
  }
  // Die Zeichenfläche behält immer die Größe der angedockten Bühne – sie wird nie neu angelegt.
  // Im Fenster ist sie nur skaliert und mittig ausgeschnitten; der Kamera-Zoom bringt das Produkt ins Band.
  function hostFit() {
    const sc = frame.w / Math.max(1, dockW), top = (frame.h - slotH * sc) / 2;
    return { transform: `translate3d(0, ${top.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`, zoom: floatZoom({ h: frame.h, slotH, scale: sc }) };
  }
  function place(animate = false) {
    const { stops } = measure();
    const y = pref.edge === 'bottom' ? stops.bottom : stops.top;
    pos = { x: parked === 'left' ? -frame.w - 24 : parked === 'right' ? innerWidth + 24 : frame.x, y };
    wrap.style.setProperty('--fw', frame.w + 'px'); wrap.style.setProperty('--fh', frame.h + 'px');
    wrap.classList.toggle('settling', animate && !reduced());
    wrap.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`;
    wrap.dataset.edge = pref.edge;
    const fit = hostFit(); stage.style.transform = fit.transform;
    tab.hidden = !(state === 'float' && parked);
    if (!tab.hidden) { tab.dataset.side = parked; tab.style.top = Math.round(y + frame.h / 2 - 32) + 'px'; }
    occupy();
    return fit;
  }
  function unfloatStyles() {
    col.classList.remove('is-floating'); wrap.classList.remove('floating', 'settling', 'dragging');
    wrap.style.transform = ''; stage.style.transform = ''; stage.style.width = ''; stage.style.height = ''; tab.hidden = true;
  }

  // Übergang wie die schwebende Wiedergabe von iOS: Die Bühne bleibt am Platz, wird flacher und gleitet
  // unter die Leiste; das Modell zoomt dabei weich ins Band. Nur Verschieben, Höhe und Kamera-Zoom –
  // keine neue Leinwand, kein Nachladen, kein Standbild.
  function enterFloat({ animate = true } = {}) {
    if (state !== 'docked') return;
    stopAnims();
    const first = wrap.getBoundingClientRect();
    slotH = wrap.offsetHeight; dockW = wrap.offsetWidth;
    col.style.setProperty('--slot-h', slotH + 'px');
    stage.style.width = dockW + 'px'; stage.style.height = slotH + 'px';
    state = 'float';
    col.classList.add('is-floating'); wrap.classList.add('floating');
    const fit = place(false);
    const smooth = animate && !reduced() && !parked && first.bottom > 0 && first.top < innerHeight;
    setZoom(fit.zoom, smooth ? SPRING_MS : 0);
    if (smooth) {
      run(wrap, [{ transform: `translate3d(${first.left}px, ${first.top}px, 0)`, width: first.width + 'px', height: first.height + 'px' }, { transform: wrap.style.transform, width: frame.w + 'px', height: frame.h + 'px' }]);
      run(stage, [{ transform: 'translate3d(0, 0, 0) scale(1)' }, { transform: fit.transform }]);
    }
    onChange(state);
  }
  function dock({ animate = true } = {}) {
    if (state !== 'float') return;
    stopAnims();
    const from = wrap.getBoundingClientRect(), slot = col.querySelector('.stage-slot').getBoundingClientRect();
    const smooth = animate && !reduced() && !parked && from.bottom > 0 && from.top < innerHeight && slot.bottom > 0 && slot.top < innerHeight;
    parked = null; occupy();
    setZoom(1, smooth ? DOCK_MS : 0);
    if (!smooth) { state = 'docked'; unfloatStyles(); onChange(state); return; }
    state = 'docking'; tab.hidden = true; wrap.classList.remove('settling');
    run(stage, [{ transform: stage.style.transform }, { transform: 'translate3d(0, 0, 0) scale(1)' }], { duration: DOCK_MS });
    const done = () => { if (state !== 'docking') return; state = 'docked'; stopAnims(); unfloatStyles(); onChange(state); schedule(); };
    run(wrap, [{ transform: wrap.style.transform, width: from.width + 'px', height: from.height + 'px' }, { transform: `translate3d(${slot.left}px, ${slot.top}px, 0)`, width: slot.width + 'px', height: slot.height + 'px' }], { duration: DOCK_MS, fill: 'forwards' })
      .finished.then(done, () => {});
    // Ruht die Seite (Hintergrund-Tab), meldet der Browser das Animationsende evtl. nicht – trotzdem sauber abschließen
    setTimeout(done, DOCK_MS + 200);
  }

  // Schweben, sobald von der angedockten Bühne nicht mehr als die Fensterhöhe zu sehen ist:
  // der Übergang wirkt, als bliebe die Bühne oben hängen und würde flacher.
  function check() {
    pending = false;
    if (state !== 'docked' && state !== 'float') return;   // Übergang läuft oder Großansicht offen
    if (!mq.matches || !allowed()) { if (state === 'float') dock({ animate: false }); return; }
    const r = col.getBoundingClientRect(), top = topInset();
    const h = state === 'float' ? slotH : wrap.offsetHeight;
    const seen = Math.min(r.top + h, innerHeight) - Math.max(r.top, top);
    const p = panel.getBoundingClientRect(), panelOn = p.bottom > top + 160 && p.top < innerHeight;
    measure();
    if (state === 'docked' && panelOn && seen < frame.h + FLOAT_GAP) enterFloat();
    else if (state === 'float' && (seen > frame.h + 48 || !panelOn)) dock();
  }
  // Scroll-Ereignisse kommen höchstens einmal je Bild; die Prüfung ist billig und läuft sofort
  let pending = false;
  const schedule = () => { if (!pending) { pending = true; queueMicrotask(check); } };
  addEventListener('scroll', schedule, { passive: true });
  // Drehen des Telefons: ohne Animation andocken und neu messen, damit Platzhalter und Breite stimmen
  let lastW = innerWidth;
  addEventListener('resize', () => {
    if (state === 'float' && innerWidth !== lastW) dock({ animate: false });
    else if (state === 'float') place(false);
    lastW = innerWidth; schedule();
  });
  mq.addEventListener?.('change', schedule);

  /* ---------- 3. Griff ---------- */
  let drag = null;
  grip.addEventListener('pointerdown', e => {
    if (state !== 'float' || drag) return;
    e.preventDefault(); e.stopPropagation();
    try { grip.setPointerCapture(e.pointerId); } catch (_) {}
    wrap.classList.remove('settling');
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, px: pos.x, py: pos.y, moved: false, hist: [[performance.now(), e.clientX, e.clientY]] };
  });
  grip.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true; wrap.classList.add('dragging');
    pos = { x: drag.px + dx, y: drag.py + dy };
    drag.hist.push([performance.now(), e.clientX, e.clientY]); if (drag.hist.length > 6) drag.hist.shift();
    wrap.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`;
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; wrap.classList.remove('dragging');
    try { grip.releasePointerCapture(e.pointerId); } catch (_) {}
    if (!d.moved) return;
    let vx = 0, vy = 0;
    if (d.hist.length > 1) { const a = d.hist[0], b = d.hist[d.hist.length - 1], dt = Math.max(16, b[0] - a[0]); if (performance.now() - b[0] < 90) { vx = (b[1] - a[1]) / dt; vy = (b[2] - a[2]) / dt; } }
    const { stops } = measure();
    const s = settleFloat({ dx: pos.x - frame.x, y: pos.y, vx, vy, w: frame.w, stops });
    if (s.parked) parked = s.parked; else { pref.edge = s.edge; save(pref); }
    place(true);
  }
  grip.addEventListener('pointerup', release);
  grip.addEventListener('pointercancel', release);
  grip.addEventListener('lostpointercapture', e => { if (drag && e.pointerId === drag.id) release(e); });
  // Lasche: antippen holt das Fenster zurück
  tab.addEventListener('click', () => { parked = null; place(true); });
  ctl.querySelector('[data-float="park"]')?.addEventListener('click', e => {
    e.stopPropagation(); parked = frame.x + frame.w / 2 < innerWidth / 2 ? 'left' : 'right'; place(true);
  });
  ctl.querySelector('[data-float="full"]')?.addEventListener('click', e => { e.stopPropagation(); openFull(); });

  /* ---------- 4. Großansicht ----------
     Die Leinwand bekommt hier wirklich eine neue Größe. Das passiert unsichtbar (Fenster kurz ausgeblendet),
     erst danach zoomt die fertige Ansicht wie eine iOS-App weich auf – so ist der Größenwechsel nie als Ruckeln sichtbar. */
  let fullTok = 0;
  async function openFull() {
    if (state === 'full' || state === 'closing') return;
    stopAnims();
    const tok = ++fullTok;
    fullFromFloat = state === 'float' || state === 'docking';
    state = 'full'; scrollY0 = scrollY; parked = null;
    wrap.style.opacity = '0';
    unfloatStyles(); occupy(); setZoom(1, 0);
    root.classList.add('stage-locked'); wrap.classList.add('stage-full'); close.hidden = false;
    if (!(history.state && history.state.stageFull)) try { history.pushState({ ...(history.state || {}), stageFull: true }, ''); } catch (e) {}
    onChange('full');   // Bühne misst neu und passt die Ansicht für das Hochformat ein
    await nextPaint(); if (tok !== fullTok) return;
    wrap.style.opacity = '';
    if (!reduced()) run(wrap, [{ opacity: 0, scale: '.94', borderRadius: '20px' }, { opacity: 1, scale: '1', borderRadius: '0px' }], { duration: 480 });
    close.focus({ preventScroll: true });
  }
  async function closeFull({ viaHistory = false } = {}) {
    if (state !== 'full') return;
    if (!viaHistory && history.state && history.state.stageFull) { history.back(); return; }   // popstate schließt
    stopAnims();
    const tok = ++fullTok;
    state = 'closing';
    if (!reduced()) await run(wrap, [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '.96' }], { duration: 220, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' }).finished.catch(() => {});
    if (tok !== fullTok) return;
    wrap.style.opacity = '0'; stopAnims();
    root.classList.remove('stage-locked'); wrap.classList.remove('stage-full'); close.hidden = true;
    scrollTo({ top: scrollY0, behavior: 'instant' });
    state = 'docked'; onChange('docked');
    if (fullFromFloat && mq.matches && allowed()) enterFloat({ animate: false }); else check();
    await nextPaint(); if (tok !== fullTok) return;
    wrap.style.opacity = '';
    if (!reduced()) run(wrap, [{ opacity: 0, scale: '.97' }, { opacity: 1, scale: '1' }], { duration: 380 });
  }
  addEventListener('popstate', () => { if (state === 'full') closeFull({ viaHistory: true }); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && state === 'full' && !document.querySelector('.modal.on, .drawer.on, .menu.on, .sheet.on, .isheet.on, .flyout.on')) closeFull(); });
  close.addEventListener('click', () => closeFull());

  schedule();
  return {
    get state() { return state; },
    get enabled() { return mq.matches; },
    check: schedule,
    openFull, closeFull,
    toggleFull() { state === 'full' ? closeFull() : openFull(); },
  };
}
