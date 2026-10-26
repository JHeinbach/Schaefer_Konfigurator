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
const EASE = 'cubic-bezier(.22, 1, .36, 1)';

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
export function createStageFloat({ wrap, col, panel, tab, ctl, close, allowed, topInset, onChange = () => {} }) {
  const mq = matchMedia('(max-width: 920px)');
  const pref = Object.assign({ edge: 'top' }, load());
  let state = 'docked', parked = null, frame = { x: 0, w: 0, h: 0 }, pos = { x: 0, y: 0 }, scrollY0 = 0, fullFromFloat = false, slotH = 0;
  const grip = ctl.querySelector('[data-float="grip"]');
  const root = document.documentElement;

  // Sichere Ränder (Notch, Home-Leiste) über ein unsichtbares Messelement – env() ist in JS nicht direkt lesbar
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);
  const insets = () => { const cs = getComputedStyle(probe); return { top: Math.max(topInset(), parseFloat(cs.paddingTop) || 0), bottom: parseFloat(cs.paddingBottom) || 0 }; };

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
  function place(animate = false) {
    const { stops } = measure();
    const y = pref.edge === 'bottom' ? stops.bottom : stops.top;
    pos = { x: parked === 'left' ? -frame.w - 24 : parked === 'right' ? innerWidth + 24 : frame.x, y };
    wrap.style.setProperty('--fw', frame.w + 'px'); wrap.style.setProperty('--fh', frame.h + 'px');
    wrap.classList.toggle('settling', animate && !reduced());
    wrap.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`;
    wrap.dataset.edge = pref.edge;
    tab.hidden = !(state === 'float' && parked);
    if (!tab.hidden) { tab.dataset.side = parked; tab.style.top = Math.round(y + frame.h / 2 - 32) + 'px'; }
    occupy();
  }

  function enterFloat() {
    if (state !== 'docked') return;
    const first = wrap.getBoundingClientRect();
    // Layouthöhe statt Bildschirmrechteck: eine noch laufende Übergangsanimation verfälscht sonst den Platzhalter
    slotH = wrap.offsetHeight; col.style.setProperty('--slot-h', slotH + 'px');
    state = 'float';
    col.classList.add('is-floating'); wrap.classList.add('floating');
    place(false);
    // Die Bühne zieht sich in das Fenster zusammen (gleiche Breite, flacher)
    if (!reduced() && !parked && first.bottom > 0 && first.top < innerHeight) {
      wrap.animate([
        { transform: `translate3d(${first.left}px, ${first.top}px, 0) scale(${first.width / frame.w}, ${first.height / frame.h})` },
        { transform: wrap.style.transform },
      ], { duration: 360, easing: EASE });
    }
    onChange(state);
  }
  function dock({ animate = true } = {}) {
    if (state !== 'float') return;
    const from = wrap.getBoundingClientRect();
    state = 'docked'; parked = null; tab.hidden = true;
    col.classList.remove('is-floating'); wrap.classList.remove('floating', 'settling', 'dragging');
    wrap.style.transform = ''; occupy();
    const to = wrap.getBoundingClientRect();
    if (animate && !reduced() && from.width && to.width && from.right > 0 && from.left < innerWidth && to.bottom > 0 && to.top < innerHeight) {
      wrap.animate([
        { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`, transformOrigin: '0 0' },
        { transform: 'none', transformOrigin: '0 0' },
      ], { duration: 320, easing: EASE });
    }
    onChange(state);
  }

  // Schweben, sobald von der angedockten Bühne nicht mehr als die Fensterhöhe zu sehen ist:
  // der Übergang wirkt, als bliebe die Bühne oben hängen und würde flacher.
  function check() {
    pending = false;
    if (state === 'full') return;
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

  /* ---------- 4. Großansicht ---------- */
  function openFull() {
    if (state === 'full') return;
    const first = wrap.getBoundingClientRect();
    fullFromFloat = state === 'float';
    if (state === 'float') { col.classList.remove('is-floating'); wrap.classList.remove('floating', 'settling', 'dragging'); wrap.style.transform = ''; tab.hidden = true; parked = null; }
    state = 'full'; scrollY0 = scrollY; occupy();
    root.classList.add('stage-locked');
    wrap.classList.add('stage-full'); close.hidden = false;
    if (!(history.state && history.state.stageFull)) try { history.pushState({ ...(history.state || {}), stageFull: true }, ''); } catch (e) {}
    if (!reduced() && first.width) {
      wrap.animate([
        { transform: `translate(${first.left}px, ${first.top}px) scale(${first.width / innerWidth}, ${first.height / innerHeight})`, transformOrigin: '0 0', borderRadius: '20px' },
        { transform: 'none', transformOrigin: '0 0', borderRadius: '0px' },
      ], { duration: 420, easing: EASE });
    }
    onChange(state);
    close.focus({ preventScroll: true });
  }
  function closeFull({ viaHistory = false } = {}) {
    if (state !== 'full') return;
    if (!viaHistory && history.state && history.state.stageFull) { history.back(); return; }   // popstate schließt
    state = 'docked';
    root.classList.remove('stage-locked');
    wrap.classList.remove('stage-full'); close.hidden = true;
    scrollTo({ top: scrollY0, behavior: 'instant' });
    onChange('docked');
    if (fullFromFloat && mq.matches && allowed()) enterFloat(); else schedule();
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
