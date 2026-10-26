/* =====================================================================
   SCHWEBENDE 3D-ANSICHT – Telefon und schmale Fenster
   ---------------------------------------------------------------------
   Inhalt
     1. Reine Geometrie: Fensterrahmen, Ruhelagen, Einrasten, Ausschnitt-Zoom,
        scrollgekoppelter Übergang (testbar ohne Browser)
     2. Zustände: in der Seite (auch während des Übergangs) · schwebend · Großansicht
     3. Scrollkopplung: Bühne wird fingergenau flacher, Modell zoomt mit – vor und zurück identisch
     4. Feder: Fenster folgt einem bewegten Ziel (Verschieben, Parken, Rückweg, Querformat)
     5. Griff, Lasche, Tasten
     6. Großansicht (ersetzt auf dem iPhone den fehlenden Vollbildmodus)
   Grundsätze: Die 3D-Leinwand behält immer die Größe der angedockten Bühne (nie neue Puffer,
   nie Nachladen). Der Übergang in das Fenster ist keine Zeitanimation, sondern hängt direkt an
   der Scrollposition – wie die einklappenden Kopfzeilen in iOS-Apps. Nur wenn das Fenster nicht
   an seiner Grundposition liegt, gleitet es mit einer Feder, die dem bewegten Ziel jedes Bild folgt.
   ===================================================================== */

/* ---------- 1. Geometrie ---------- */
export const FLOAT_GAP = 8;
// Höhe im Verhältnis zur Breite: flacher als die angedockte Bühne, das Produkt bleibt ganz im Bild
export const FLOAT_RATIO = .58;
// Federstärke (1/s): ~95 % in 250 ms, ohne Nachwippen – wie iOS-Übergänge
export const SPRING_K = 13;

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

// Scrollgekoppelter Übergang. s = Oberkante der Bühne im Bildschirm, y0 = Linie unter der Kopfleiste,
// h0 = Fensterhöhe (in Bühnenbreite). Oberhalb von y0 wird die Bühne abgeschnitten (mit runden Ecken),
// das Modell bleibt mittig im sichtbaren Teil und zoomt so, dass es ganz zu sehen ist.
// Bei sichtbarer Höhe = h0 ist das Bild exakt das des schwebenden Fensters → nahtloser Wechsel.
export function morphFrame({ s, slotH, y0, h0 }) {
  const clip = Math.max(0, Math.min(slotH - h0, y0 - s));
  const h = slotH - clip;
  return { clip, h, p: slotH > h0 ? clip / (slotH - h0) : 1, hostTop: clip / 2, zoom: h / slotH, floating: s + slotH - y0 <= h0 };
}

/* ---------- 2. Zustände ---------- */
const KEY = 'skp-stage-float-2';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } };
const save = s => { try { localStorage.setItem(KEY, JSON.stringify({ edge: s.edge })); } catch (e) {} };
const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const KEYS = ['x', 'y', 'w', 'h', 'sc', 'ht', 'z'];

/**
 * @param {object} o
 * @param {HTMLElement} o.wrap   Bühne (#stageWrap)
 * @param {HTMLElement} o.col    Spalte der Bühne (bleibt im Seitenfluss, hält den Platz)
 * @param {HTMLElement} o.stage  Leinwand-Halter (#stage); behält immer die Größe der angedockten Bühne
 * @param {HTMLElement} o.panel  Ausstattung; das Fenster schwebt nur, solange sie sichtbar ist
 * @param {HTMLElement} o.tab    Lasche am Rand (geparktes Fenster)
 * @param {HTMLElement} o.ctl    Bedienelemente des Fensters (Griff, Parken, Großansicht)
 * @param {HTMLElement} o.shadow Schatten des Fensters während des Übergangs (der Ausschnitt schneidet eigene Schatten ab)
 * @param {HTMLElement} o.close  Schließen-Taste der Großansicht
 * @param {() => boolean} o.allowed  Konfigurator sichtbar, keine eigene Seite offen
 * @param {() => number} o.topInset  Unterkante der Kopfleiste
 * @param {(z: number, ms?: number) => void} o.setZoom  Kamera-Ausschnitt der Bühne
 * @param {(state: string) => void} o.onChange
 */
export function createStageFloat({ wrap, col, stage, panel, tab, ctl, shadow, close, allowed, topInset, setZoom = () => {}, onChange = () => {} }) {
  const mq = matchMedia('(max-width: 920px)');
  const root = document.documentElement;
  const pref = Object.assign({ edge: 'top' }, load());
  let mode = 'page', parked = null, away = false, reported = 'docked';
  let slotH = 0, dockW = 0, frame = { x: 0, w: 0, h: 0 }, geo = null;
  const cur = { x: 0, y: 0, w: 0, h: 0, sc: 1, ht: 0, z: 1 };
  const grip = ctl.querySelector('[data-float="grip"]');
  const radius = () => parseFloat(getComputedStyle(wrap).borderTopLeftRadius) || 20;

  // Sichere Ränder (Notch, Home-Leiste) über ein unsichtbares Messelement – env() ist in JS nicht direkt lesbar
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);

  let lastZoom = 1;
  const zoom = z => { if (Math.abs(z - lastZoom) > 1e-4) { lastZoom = z; setZoom(z); } };
  const report = st => { if (st !== reported) { reported = st; onChange(st); } };
  const enabled = () => mq.matches && !root.classList.contains('editor-preview') && !root.classList.contains('embed');

  // Alle Maße eines Bilds auf einmal lesen (keine Layout-Wechsel zwischen Lesen und Schreiben)
  function measure() {
    const cs = getComputedStyle(probe), top = Math.max(topInset(), parseFloat(cs.paddingTop) || 0), bottom = parseFloat(cs.paddingBottom) || 0;
    const r = col.getBoundingClientRect();
    if (mode === 'page') { slotH = wrap.offsetHeight; dockW = wrap.offsetWidth; }
    frame = floatFrame({ vw: innerWidth, vh: innerHeight, left: r.left, width: dockW, top, bottom });
    const sc = frame.w / Math.max(1, dockW);
    const p = panel.getBoundingClientRect();
    geo = { s: r.top, left: r.left, y0: top + FLOAT_GAP, h0: Math.min(slotH, frame.h / sc), sc, stops: floatStops({ vh: innerHeight, h: frame.h, top, bottom }), panelOn: p.bottom > top + 120 && p.top < innerHeight - 40 };
    return geo;
  }
  // Grundposition des schwebenden Fensters (oder geparkt / unten)
  function restTarget() {
    const g = geo, y = pref.edge === 'bottom' ? g.stops.bottom : g.stops.top;
    const x = parked === 'left' ? -frame.w - 24 : parked === 'right' ? innerWidth + 24 : frame.x;
    return { x, y, w: frame.w, h: frame.h, sc: g.sc, ht: (frame.h - slotH * g.sc) / 2, z: floatZoom({ h: frame.h, slotH, scale: g.sc }) };
  }
  // Übergabepunkt an die Seite: exakt das Bild, das die Bühne an der aktuellen Scrollposition zeigt
  function pageTarget() {
    const g = geo, m = morphFrame({ s: g.s, slotH, y0: g.y0, h0: g.h0 });
    return { x: g.left, y: g.s + m.clip, w: dockW, h: m.h, sc: 1, ht: -m.clip / 2, z: m.zoom };
  }
  // Wechselpunkt in die feste Lage: Unterkante der Bühne erreicht das Fenstermaß. Auch bei schnellem Wischen
  // (Bühne schon weiter oben) steht das Fenster genau an der Linie – wie eine haftende Kopfzeile.
  function handoffTarget() {
    const g = geo, clip = slotH - g.h0;
    return { x: g.left, y: g.y0, w: dockW, h: g.h0, sc: 1, ht: -clip / 2, z: g.h0 / Math.max(1, slotH) };
  }
  const atRest = () => !parked && pref.edge === 'top' && Math.abs(frame.w - dockW) < .5;

  /* ---------- Darstellung ---------- */
  function occupy(px) { root.style.setProperty('--float-top', Math.max(0, Math.round(px)) + 'px'); }
  function clearPage() {
    wrap.style.clipPath = ''; wrap.style.removeProperty('--mp'); wrap.style.removeProperty('--mclip');
    wrap.classList.remove('morph', 'morph-late'); shadow.style.opacity = '0';
  }
  // In der Seite: Bühne scrollt nativ mit (kein Nachlaufen), nur Ausschnitt, Inhalt und Zoom folgen der Scrollposition
  function applyPage(g) {
    const m = morphFrame({ s: g.s, slotH, y0: g.y0, h0: g.h0 });
    if (m.clip <= 0) { clearPage(); stage.style.transform = ''; zoom(1); occupy(0); return m; }
    wrap.classList.add('morph'); wrap.classList.toggle('morph-late', m.p > .45);
    wrap.style.clipPath = `inset(${m.clip.toFixed(1)}px 0 0 0 round ${radius()}px)`;
    wrap.style.setProperty('--mp', m.p.toFixed(3)); wrap.style.setProperty('--mclip', m.clip.toFixed(1) + 'px');
    stage.style.transform = `translate3d(0, ${m.hostTop.toFixed(1)}px, 0)`;
    shadow.style.transform = `translate3d(0, ${m.clip.toFixed(1)}px, 0)`; shadow.style.height = m.h + 'px'; shadow.style.opacity = m.p.toFixed(3);
    zoom(m.zoom);
    occupy(g.s + slotH - topInset());
    return m;
  }
  // Schwebend: feste Lage, Leinwand nur verschoben und skaliert
  function applyFixed(st) {
    wrap.style.transform = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, 0)`;
    wrap.style.setProperty('--fw', st.w.toFixed(1) + 'px'); wrap.style.setProperty('--fh', st.h.toFixed(1) + 'px');
    stage.style.transform = `translate3d(0, ${st.ht.toFixed(1)}px, 0) scale(${st.sc.toFixed(4)})`;
    zoom(st.z);
    wrap.dataset.edge = pref.edge;
    const showTab = !!parked && !flyTo;
    tab.hidden = !showTab;
    if (showTab) { tab.dataset.side = parked; tab.style.top = Math.round(st.y + st.h / 2 - 32) + 'px'; }
    occupy(!parked && pref.edge === 'top' ? st.y + st.h - topInset() : 0);
  }
  function toFixed(from) {
    mode = 'float';
    clearPage();
    col.style.setProperty('--slot-h', slotH + 'px');
    stage.style.width = dockW + 'px'; stage.style.height = slotH + 'px';
    col.classList.add('is-floating'); wrap.classList.add('floating');
    Object.assign(cur, from); applyFixed(cur);
    report('float');
  }
  function toPage() {
    stopFly();
    mode = 'page';
    col.classList.remove('is-floating'); wrap.classList.remove('floating', 'dragging', 'away');
    wrap.style.transform = ''; stage.style.width = ''; stage.style.height = ''; stage.style.transform = '';
    tab.hidden = true; parked = null; away = false;
    report('docked');
  }

  /* ---------- 3. Scrollkopplung ---------- */
  // Läuft synchron im Scroll-Ereignis: Änderungen erscheinen im selben Bild wie die Scrollbewegung
  function sync() {
    if (mode === 'full' || mode === 'closing' || mode === 'drag') return;
    if (!enabled() || !allowed()) { if (mode !== 'page') toPage(); clearPage(); stage.style.transform = ''; zoom(1); occupy(0); return; }
    const g = measure();
    if (mode === 'page') {
      if (g.s + slotH - g.y0 > g.h0) { applyPage(g); return; }
      // Unterkante erreicht das Fenstermaß: nahtlos in die feste Lage wechseln (gleiches Bild, gleicher Ort)
      toFixed(handoffTarget());
      if (!atRest()) fly('rest');
    } else {
      setAway(!g.panelOn);
      const back = g.s + slotH - g.y0 > g.h0;
      if (back) {
        // Grundposition: Übergabe ist exakt deckungsgleich → sofort zurück in die Seite
        if (atRest() && !flyTo && Math.abs(cur.y - g.stops.top) < .5) { toPage(); applyPage(g); }
        else fly('page');
      } else if (flyTo === 'page') fly('rest');   // Richtungswechsel während des Rückwegs
      else if (!flyTo) { Object.assign(cur, restTarget()); applyFixed(cur); }
    }
  }
  function setAway(on) {
    if (on === away) return;
    away = on; wrap.classList.toggle('away', on);
    if (on) tab.hidden = true; else if (parked) applyFixed(cur);
  }
  addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', () => { if (mode === 'float' || mode === 'drag') { stopFly(); toPage(); } sync(); });
  window.visualViewport?.addEventListener('resize', () => { if (mode === 'float') sync(); });
  mq.addEventListener?.('change', sync);

  /* ---------- 4. Feder ---------- */
  let flyTo = null, flyRaf = 0, lastT = 0;
  function fly(to) {
    flyTo = to; tab.hidden = true;
    if (reduced()) { step(performance.now(), true); return; }
    if (!flyRaf) { lastT = performance.now(); flyRaf = requestAnimationFrame(t => step(t)); }
  }
  function stopFly() { if (flyRaf) cancelAnimationFrame(flyRaf); flyRaf = 0; flyTo = null; }
  function step(now, snap = false) {
    flyRaf = 0;
    if (mode !== 'float' || !flyTo) { flyTo = null; return; }
    measure();
    const t = flyTo === 'page' ? pageTarget() : restTarget();
    const dt = Math.min(.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
    const k = snap ? 1 : 1 - Math.exp(-dt * SPRING_K);
    let done = true;
    for (const key of KEYS) {
      cur[key] += (t[key] - cur[key]) * k;
      if (Math.abs(t[key] - cur[key]) > (key === 'sc' || key === 'z' ? .002 : .5)) done = false;
    }
    if (done) Object.assign(cur, t);
    applyFixed(cur);
    if (!done) { flyRaf = requestAnimationFrame(t2 => step(t2)); return; }
    const to = flyTo; flyTo = null;
    if (to === 'page') { toPage(); applyPage(measure()); }
    else applyFixed(cur);
  }

  /* ---------- 5. Griff, Lasche, Tasten ---------- */
  let drag = null;
  grip.addEventListener('pointerdown', e => {
    if (mode !== 'float' || drag) return;
    e.preventDefault(); e.stopPropagation();
    try { grip.setPointerCapture(e.pointerId); } catch (_) {}
    stopFly(); mode = 'drag'; wrap.classList.add('dragging');
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, px: cur.x, py: cur.y, moved: false, hist: [[performance.now(), e.clientX, e.clientY]] };
  });
  grip.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    cur.x = drag.px + dx; cur.y = drag.py + dy;
    drag.hist.push([performance.now(), e.clientX, e.clientY]); if (drag.hist.length > 6) drag.hist.shift();
    wrap.style.transform = `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0)`;
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; mode = 'float'; wrap.classList.remove('dragging');
    try { grip.releasePointerCapture(e.pointerId); } catch (_) {}
    if (!d.moved) { sync(); return; }
    let vx = 0, vy = 0;
    if (d.hist.length > 1) { const a = d.hist[0], b = d.hist[d.hist.length - 1], dt = Math.max(16, b[0] - a[0]); if (performance.now() - b[0] < 90) { vx = (b[1] - a[1]) / dt; vy = (b[2] - a[2]) / dt; } }
    const g = measure();
    const st = settleFloat({ dx: cur.x - frame.x, y: cur.y, vx, vy, w: frame.w, stops: g.stops });
    if (st.parked) parked = st.parked; else { parked = null; pref.edge = st.edge; save(pref); }
    fly('rest');
  }
  grip.addEventListener('pointerup', release);
  grip.addEventListener('pointercancel', release);
  grip.addEventListener('lostpointercapture', e => { if (drag && e.pointerId === drag.id) release(e); });
  tab.addEventListener('click', () => { if (mode !== 'float') return; parked = null; fly('rest'); });
  ctl.querySelector('[data-float="park"]')?.addEventListener('click', e => {
    e.stopPropagation(); if (mode !== 'float') return;
    parked = cur.x + cur.w / 2 < innerWidth / 2 ? 'left' : 'right'; fly('rest');
  });
  ctl.querySelector('[data-float="full"]')?.addEventListener('click', e => { e.stopPropagation(); openFull(); });

  /* ---------- 6. Großansicht ----------
     Die Leinwand bekommt hier wirklich eine neue Größe. Das passiert unsichtbar (kurz ausgeblendet),
     erst danach zoomt die fertige Ansicht weich auf – der Größenwechsel ist nie als Ruckeln sichtbar. */
  let fullTok = 0, scrollY0 = 0, anim = null;
  const nextPaint = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const fade = (frames, opts) => { anim?.cancel(); anim = wrap.animate(frames, { easing: 'cubic-bezier(.32, .72, 0, 1)', ...opts }); return anim; };
  async function openFull() {
    if (mode === 'full' || mode === 'closing') return;
    const tok = ++fullTok;
    stopFly(); drag = null;
    wrap.style.opacity = '0';
    if (mode !== 'page') toPage();
    clearPage(); stage.style.transform = ''; zoom(1); occupy(0);
    mode = 'full'; scrollY0 = scrollY;
    root.classList.add('stage-locked'); wrap.classList.add('stage-full'); close.hidden = false;
    if (!(history.state && history.state.stageFull)) try { history.pushState({ ...(history.state || {}), stageFull: true }, ''); } catch (e) {}
    reported = 'full'; onChange('full');   // Bühne misst neu und passt die Ansicht fürs Hochformat ein
    await nextPaint(); if (tok !== fullTok) return;
    wrap.style.opacity = '';
    if (!reduced()) fade([{ opacity: 0, scale: '.94', borderRadius: '20px' }, { opacity: 1, scale: '1', borderRadius: '0px' }], { duration: 480 });
    close.focus({ preventScroll: true });
  }
  async function closeFull({ viaHistory = false } = {}) {
    if (mode !== 'full') return;
    if (!viaHistory && history.state && history.state.stageFull) { history.back(); return; }   // popstate schließt
    const tok = ++fullTok;
    mode = 'closing';
    if (!reduced()) await fade([{ opacity: 1, scale: '1' }, { opacity: 0, scale: '.96' }], { duration: 200, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' }).finished.catch(() => {});
    if (tok !== fullTok) return;
    wrap.style.opacity = '0'; anim?.cancel(); anim = null;
    root.classList.remove('stage-locked'); wrap.classList.remove('stage-full'); close.hidden = true;
    scrollTo({ top: scrollY0, behavior: 'instant' });
    mode = 'page'; reported = 'docked'; onChange('docked');
    sync();   // genau der Zustand, der zur Scrollposition gehört – ohne Zwischenschritt
    await nextPaint(); if (tok !== fullTok) return;
    wrap.style.opacity = '';
    if (!reduced()) fade([{ opacity: 0, scale: '.97' }, { opacity: 1, scale: '1' }], { duration: 360 });
  }
  addEventListener('popstate', () => { if (mode === 'full') closeFull({ viaHistory: true }); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && mode === 'full' && !document.querySelector('.modal.on, .drawer.on, .menu.on, .sheet.on, .isheet.on, .flyout.on')) closeFull(); });
  close.addEventListener('click', () => closeFull());

  sync();
  return {
    get state() { return mode === 'page' ? 'docked' : mode; },
    get enabled() { return enabled(); },
    check: sync,
    openFull, closeFull,
    toggleFull() { mode === 'full' ? closeFull() : openFull(); },
  };
}
