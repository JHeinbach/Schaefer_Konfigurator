/* =====================================================================
   SCHWEBENDE 3D-ANSICHT – Bild-in-Bild für Telefone und schmale Fenster
   ---------------------------------------------------------------------
   Inhalt
     1. Reine Geometrie: Fenstergröße, Grenzen, Einrasten (testbar ohne Browser)
     2. Zustände: angedockt · schwebend · am Rand geparkt · Großansicht
     3. Gesten am schwebenden Fenster: ziehen, schnippen, mit zwei Fingern skalieren, tippen
     4. Großansicht (ersetzt auf dem iPhone den fehlenden Vollbildmodus)
   Scrollt man auf dem Telefon in die Ausstattung, löst sich die 3D-Ansicht als
   kleines Fenster und bleibt sichtbar. Es lässt sich frei verschieben, rastet
   wie die Bild-in-Bild-Wiedergabe von iOS an einer Seite ein und verschwindet
   beim Wegschnippen an den Rand; eine Lasche mit Pfeil holt es zurück.
   Antippen öffnet die Großansicht mit voller Bedienung.
   ===================================================================== */

/* ---------- 1. Geometrie ---------- */
export const FLOAT_MARGIN = 12;

// Fenstergröße aus Ansichtsgröße, Seitenverhältnis der Bühne und Nutzerfaktor (zwei Finger)
export function floatSize({ vw, vh, aspect = 1, scale = 1 }) {
  const short = Math.min(vw, vh), landscape = vw > vh;
  const base = landscape ? Math.min(260, vw * .3) : Math.min(240, Math.max(136, vw * .42));
  const max = Math.max(120, Math.min(vw - 2 * FLOAT_MARGIN, (landscape ? vh * .62 : short * .82) * aspect, 420));
  const w = Math.round(Math.max(112, Math.min(max, base * scale)));
  return { w, h: Math.round(w / Math.max(.4, aspect)) };
}

// Erlaubter Bereich: unter der Kopfleiste, über dem unteren Rand, mit Abstand zu Kanten und Aussparungen
export function floatBounds({ vw, vh, top = 0, bottom = 0, left = 0, right = 0 }) {
  return { minX: left + FLOAT_MARGIN, maxX: vw - right - FLOAT_MARGIN, minY: top + FLOAT_MARGIN, maxY: vh - bottom - FLOAT_MARGIN };
}

// Wohin das Fenster nach dem Loslassen gleitet. Geschwindigkeit in px/ms; der Schwung wird
// kurz vorausberechnet, damit ein Schnippen an den Rand das Fenster parkt.
export function settleFloat({ x, y, w, h, vx = 0, vy = 0, bounds }) {
  const px = x + vx * 160, py = y + vy * 160;
  const outLeft = px < bounds.minX - w * .4, outRight = px + w > bounds.maxX + w * .4;
  const side = outLeft ? 'left' : outRight ? 'right' : px + w / 2 < (bounds.minX + bounds.maxX) / 2 ? 'left' : 'right';
  const top = Math.max(bounds.minY, Math.min(bounds.maxY - h, py));
  return { side, top, parked: outLeft || outRight };
}

// Bildschirmposition für einen Zustand
export function floatPosition({ side, top, parked, w, vw, bounds }) {
  if (parked) return { x: side === 'left' ? -w - 24 : vw + 24, y: top };
  return { x: side === 'left' ? bounds.minX : bounds.maxX - w, y: top };
}

/* ---------- 2. Zustände ---------- */
const KEY = 'skp-stage-float';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } };
const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const EASE = 'cubic-bezier(.22, 1, .36, 1)';

/**
 * @param {object} o
 * @param {HTMLElement} o.wrap   Bühne (#stageWrap)
 * @param {HTMLElement} o.col    Spalte der Bühne (bleibt im Seitenfluss, hält den Platz)
 * @param {HTMLElement} o.panel  Ausstattung; das Fenster schwebt nur, solange sie sichtbar ist
 * @param {HTMLElement} o.tab    Lasche am Rand (geparktes Fenster)
 * @param {HTMLElement} o.ctl    Gestenfläche über dem schwebenden Fenster
 * @param {HTMLElement} o.close  Schließen-Taste der Großansicht
 * @param {() => boolean} o.allowed  Konfigurator sichtbar, keine eigene Seite offen
 * @param {() => number} o.topInset  Unterkante der Kopfleiste
 * @param {(state: string) => void} o.onChange
 */
export function createStageFloat({ wrap, col, panel, tab, ctl, close, allowed, topInset, onChange = () => {} }) {
  const mq = matchMedia('(max-width: 920px)');
  const pref = Object.assign({ side: 'right', top: null, scale: 1 }, load());
  let state = 'docked', parked = false, size = { w: 0, h: 0 }, pos = { x: 0, y: 0 }, aspect = 1, raf = 0, scrollY0 = 0, fullFromFloat = false;

  const vp = () => { const v = window.visualViewport; return { vw: v ? v.width : innerWidth, vh: v ? v.height : innerHeight }; };
  // Sichere Ränder (Notch, Home-Leiste) über ein unsichtbares Messelement – env() ist in JS nicht direkt lesbar
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);
  const insets = () => {
    const cs = getComputedStyle(probe), n = p => parseFloat(cs[p]) || 0;
    return { top: Math.max(topInset(), n('paddingTop')), bottom: n('paddingBottom'), left: n('paddingLeft'), right: n('paddingRight') };
  };
  const bounds = () => floatBounds({ ...vp(), ...insets() });
  const place = (animate = false) => {
    wrap.style.setProperty('--fw', size.w + 'px'); wrap.style.setProperty('--fh', size.h + 'px');
    const to = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`;
    wrap.classList.toggle('settling', animate && !reduced());
    wrap.style.transform = to; wrap.dataset.side = pref.side;
    tab.hidden = !(state === 'float' && parked);
    if (!tab.hidden) { tab.dataset.side = pref.side; tab.style.top = Math.round(pos.y + size.h / 2 - 32) + 'px'; }
  };
  const resolve = (animate = false) => {
    const { vw, vh } = vp();
    size = floatSize({ vw, vh, aspect, scale: pref.scale });
    const b = bounds(), top = pref.top == null ? b.minY : Math.max(b.minY, Math.min(b.maxY - size.h, pref.top * vh));
    pos = floatPosition({ side: pref.side, top, parked, w: size.w, vw, bounds: b });
    place(animate);
  };

  // Seitenverhältnis der angedockten Bühne bleibt im Fenster erhalten: kein Neuausrichten der Kamera nötig
  function enterFloat() {
    if (state !== 'docked') return;
    const first = wrap.getBoundingClientRect();
    aspect = first.width / Math.max(1, first.height);
    col.style.setProperty('--slot-h', first.height + 'px');
    state = 'float'; parked = !!pref.parked;
    col.classList.add('is-floating'); wrap.classList.add('floating');
    resolve(false);
    if (!reduced() && !parked && first.bottom > 0 && first.top < innerHeight) {
      wrap.animate([
        { transform: `translate3d(${first.left}px, ${first.top}px, 0) scale(${first.width / size.w}, ${first.height / size.h})`, opacity: .4 },
        { transform: wrap.style.transform, opacity: 1 },
      ], { duration: 380, easing: EASE });
    }
    onChange(state);
  }
  function dock() {
    if (state !== 'float') return;
    const from = wrap.getBoundingClientRect();
    state = 'docked'; parked = false; tab.hidden = true;
    col.classList.remove('is-floating'); wrap.classList.remove('floating', 'settling', 'dragging');
    wrap.style.transform = '';
    const to = wrap.getBoundingClientRect();
    if (!reduced() && from.width && to.width && to.bottom > 0 && to.top < innerHeight) {
      wrap.animate([
        { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`, transformOrigin: '0 0' },
        { transform: 'none', transformOrigin: '0 0' },
      ], { duration: 340, easing: EASE });
    }
    onChange(state);
  }

  // Sichtbarer Anteil der Bühnenfläche entscheidet: unter 40 % schweben, ab 45 % andocken (keine Flatterei)
  function check() {
    raf = 0;
    if (state === 'full') return;
    const ok = mq.matches && allowed();
    if (!ok) { if (state === 'float') dock(); return; }
    const r = col.getBoundingClientRect(), h = state === 'float' ? parseFloat(col.style.getPropertyValue('--slot-h')) || r.height : wrap.offsetHeight;
    const top = topInset(), seen = Math.max(0, Math.min(r.top + h, innerHeight) - Math.max(r.top, top)), share = seen / Math.max(1, h);
    const p = panel.getBoundingClientRect(), panelOn = p.bottom > top + 120 && p.top < innerHeight;
    if (state === 'docked' && share < .4 && panelOn) enterFloat();
    else if (state === 'float' && (share > .45 || !panelOn)) dock();
  }
  // Scroll-Ereignisse kommen ohnehin höchstens einmal je Bild; die Prüfung ist billig und läuft sofort
  const schedule = () => { if (!raf) { raf = 1; queueMicrotask(check); } };
  addEventListener('scroll', schedule, { passive: true });
  // Drehen des Telefons: angedockte Größe ändert sich – kurz ohne Animation andocken und neu messen,
  // damit Platzhalter und Seitenverhältnis stimmen und die Seite beim späteren Andocken nicht springt
  let lastW = innerWidth;
  addEventListener('resize', () => {
    if (state === 'float' && innerWidth !== lastW) {
      col.classList.remove('is-floating'); wrap.classList.remove('floating', 'settling', 'dragging'); wrap.style.transform = ''; tab.hidden = true; state = 'docked';
    } else if (state === 'float') resolve(false);
    lastW = innerWidth; schedule();
  });
  window.visualViewport?.addEventListener('resize', () => { if (state === 'float') resolve(false); });
  mq.addEventListener?.('change', schedule);

  /* ---------- 3. Gesten am schwebenden Fenster ---------- */
  const pts = new Map();
  let drag = null;
  ctl.addEventListener('pointerdown', e => {
    if (state !== 'float') return;
    e.preventDefault();
    try { ctl.setPointerCapture(e.pointerId); } catch (_) {}
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    wrap.classList.remove('settling');
    if (pts.size === 1) drag = { x0: e.clientX, y0: e.clientY, px: pos.x, py: pos.y, moved: false, hist: [[performance.now(), e.clientX, e.clientY]] };
    else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      drag = { pinch: Math.hypot(a.x - b.x, a.y - b.y), scale: pref.scale, moved: true, cx: pos.x + size.w / 2, cy: pos.y + size.h / 2, hist: [] };
    }
  });
  ctl.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || !drag) return;
    p.x = e.clientX; p.y = e.clientY;
    if (drag.pinch && pts.size >= 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      pref.scale = Math.max(.7, Math.min(2.2, drag.scale * d / Math.max(1, drag.pinch)));
      const { vw, vh } = vp(); size = floatSize({ vw, vh, aspect, scale: pref.scale });
      pos = { x: drag.cx - size.w / 2, y: drag.cy - size.h / 2 };
      wrap.classList.add('dragging'); place(false); return;
    }
    if (drag.pinch) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true; wrap.classList.add('dragging');
    pos = { x: drag.px + dx, y: drag.py + dy };
    drag.hist.push([performance.now(), e.clientX, e.clientY]); if (drag.hist.length > 6) drag.hist.shift();
    place(false);
  });
  function release(e) {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    try { ctl.releasePointerCapture(e.pointerId); } catch (_) {}
    if (pts.size) { if (drag && drag.pinch) drag = null; return; }
    const d = drag; drag = null; wrap.classList.remove('dragging');
    if (!d) return;
    if (!d.moved) { if (e.type === 'pointerup') openFull(true); return; }
    let vx = 0, vy = 0;
    if (d.hist.length > 1) { const a = d.hist[0], b = d.hist[d.hist.length - 1], dt = Math.max(16, b[0] - a[0]); if (performance.now() - b[0] < 90) { vx = (b[1] - a[1]) / dt; vy = (b[2] - a[2]) / dt; } }
    settle(vx, vy);
  }
  function settle(vx = 0, vy = 0) {
    const { vw, vh } = vp(), b = bounds();
    size = floatSize({ vw, vh, aspect, scale: pref.scale });
    const s = settleFloat({ x: pos.x, y: pos.y, w: size.w, h: size.h, vx, vy, bounds: b });
    pref.side = s.side; pref.top = s.top / vh; pref.parked = parked = s.parked; save(pref);
    pos = floatPosition({ ...s, w: size.w, vw, bounds: b });
    place(true);
  }
  ctl.addEventListener('pointerup', release);
  ctl.addEventListener('pointercancel', release);
  ctl.addEventListener('lostpointercapture', e => { if (pts.has(e.pointerId)) release(e); });
  ctl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFull(true); } });
  // Lasche: antippen holt das Fenster zurück, ziehen ebenfalls
  tab.addEventListener('click', () => { parked = false; pref.parked = false; save(pref); resolve(true); });
  ctl.querySelector('[data-float="park"]')?.addEventListener('pointerdown', e => e.stopPropagation());
  ctl.querySelector('[data-float="park"]')?.addEventListener('click', e => {
    e.stopPropagation(); parked = true; pref.parked = true; save(pref); resolve(true);
  });

  /* ---------- 4. Großansicht ---------- */
  function openFull(fromFloat = false) {
    if (state === 'full') return;
    const first = wrap.getBoundingClientRect();
    fullFromFloat = fromFloat || state === 'float';
    if (state === 'float') { col.classList.remove('is-floating'); wrap.classList.remove('floating', 'settling', 'dragging'); wrap.style.transform = ''; tab.hidden = true; }
    state = 'full'; scrollY0 = scrollY;
    document.documentElement.classList.add('stage-locked');
    wrap.classList.add('stage-full'); close.hidden = false;
    if (!(history.state && history.state.stageFull)) try { history.pushState({ ...(history.state || {}), stageFull: true }, ''); } catch (e) {}
    if (!reduced() && first.width) {
      wrap.animate([
        { transform: `translate(${first.left}px, ${first.top}px) scale(${first.width / innerWidth}, ${first.height / innerHeight})`, transformOrigin: '0 0', borderRadius: '18px' },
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
    document.documentElement.classList.remove('stage-locked');
    wrap.classList.remove('stage-full'); close.hidden = true;
    scrollTo({ top: scrollY0, behavior: 'instant' });
    onChange('docked');
    if (fullFromFloat) { check(); if (state === 'docked' && mq.matches && allowed()) enterFloat(); }
    else schedule();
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
    toggleFull() { state === 'full' ? closeFull() : openFull(false); },
  };
}
