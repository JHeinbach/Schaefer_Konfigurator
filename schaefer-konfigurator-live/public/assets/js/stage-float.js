/* =====================================================================
   SCHWEBENDE 3D-ANSICHT – Telefon und schmale Fenster
   ---------------------------------------------------------------------
   Inhalt
     1. Reine Geometrie: Fensterhöhe, Haftlinie, Ruhelagen, Einrasten (testbar ohne Browser)
     2. Zustände: haftend (CSS sticky) · frei (verschoben, unten, geparkt) · Großansicht
     3. Schwellen: Haften beginnt/endet → kurze weiche Übergänge (Inhalt, Zoom, Bedienelemente)
     4. Feder: freies Fenster folgt seinem Ziel (Verschieben, Parken, Rückweg)
     5. Griff, Lasche, Tasten; Gestenverständnis im Fenster (verschieben oder drehen)
     6. Großansicht (ersetzt auf dem iPhone den fehlenden Vollbildmodus)
   Grundsätze
   • Beim Scrollen läuft kein JavaScript Bild für Bild: Die Bühne haftet per position: sticky unter der
     Leiste – das steuert der Browser selbst, auf dem iPhone synchron zum Finger. JavaScript schaltet nur
     an zwei Schwellen (Haften beginnt/endet) und startet dort kurze Übergänge.
   • Die 3D-Leinwand behält immer ihre Größe (nie neue Puffer). Im Fenster rückt nur der Inhalt in den
     sichtbaren Streifen und die Kamera zoomt weich heraus.
   • Geparkt bleibt geparkt: Die Bühne scrollt dann wie normaler Seiteninhalt und ist erst oben wieder da.
   ===================================================================== */
import { dampedStep } from './camera-framing.js';

/* ---------- 1. Geometrie ---------- */
export const FLOAT_GAP = 8;
// Höhe im Verhältnis zur Breite: flacher als die angedockte Bühne, das Produkt bleibt ganz im Bild
export const FLOAT_RATIO = .58;
// Eigenfrequenz der kritisch gedämpften Feder (1/s): weicher Start, ~0,45 s bis zur Ruhe, ohne Nachwippen
export const SPRING_W = 13;
// Haftende Bühne löst sich erst, wenn sie so weit (px) wieder nach unten gescrollt ist
export const UNSTICK_TOLERANCE = 28;
// Höhenänderungen darunter (Adressleiste von Safari/Chrome) vermessen nicht neu
export const RELAYOUT_HEIGHT = 160;
const EASE = 'cubic-bezier(.32, .72, 0, 1)';

// Kamera-Zoom, damit das Bild der Bühne in den flacheren Streifen passt
export function floatZoom({ h, slotH }) { return Math.min(1, h / Math.max(1, slotH)); }

// Fensterhöhe: volle Kartenbreite, flacher als die Bühne; nie mehr als gut ein Drittel (quer: die Hälfte) der Höhe
export function floatHeight({ vw, vh, width, top = 0, bottom = 0, slotH = Infinity }) {
  const maxH = Math.round((vh - top - bottom) * (vw > vh ? .5 : .36));
  return Math.max(96, Math.min(slotH, Math.round(width * FLOAT_RATIO), maxH));
}

// Haftlinie: Die Bühne haftet so, dass ihr unterer Streifen (Fensterhöhe h0) direkt unter der Leiste steht.
// shift = Versatz des Inhalts in die Mitte dieses Streifens, zoom = passender Kamera-Ausschnitt.
export function stickGeometry({ barBottom, slotH, h0 }) {
  const y0 = barBottom + FLOAT_GAP;
  return { y0, h0, stickTop: y0 - (slotH - h0), shift: (slotH - h0) / 2, zoom: floatZoom({ h: h0, slotH }) };
}

// Senkrechte Ruhelagen des freien Fensters: unter der Leiste oder über dem unteren Rand
export function floatStops({ vh, h, top = 0, bottom = 0 }) {
  return { top: top + FLOAT_GAP, bottom: vh - bottom - FLOAT_GAP - h };
}

// Gestenverständnis im Fenster: Ein Finger auf dem 3D-Bild verschiebt das Fenster, wenn die Absicht
// klar ist – Start in der oberen Hälfte (dort liegt auch der Griff) oder kräftiges Wischen. Ruhiges
// Wischen in der unteren Hälfte dreht das Modell. Entschieden wird nach wenigen Pixeln (GESTURE_SLOP),
// bevor sich etwas bewegt hat; zwei Finger zoomen immer.
export const MOVE_ZONE = .5;         // Anteil der Fensterhöhe von oben, in dem Ziehen verschiebt
export const FLICK_SPEED = 1.1;      // px/ms über die ersten Pixel: so schnell dreht niemand bewusst
export const GESTURE_SLOP = 9;       // px bis zur Entscheidung (angedockt bleibt es bei 5 px)
export function classifyGesture({ rel, dx, dy, dt }) {
  const speed = Math.hypot(dx, dy) / Math.max(1, dt);
  if (rel < MOVE_ZONE) return 'move';
  if (speed >= FLICK_SPEED) return 'move';
  return 'rotate';
}

// Loslassen am Griff: Schwung (px/ms) wird kurz vorausberechnet. Weit genug zur Seite
// gezogen oder geschnippt → geparkt; sonst rastet das Fenster oben oder unten ein.
export function settleFloat({ dx, y, vx = 0, vy = 0, w, stops }) {
  const px = dx + vx * 160, py = y + vy * 160;
  if (Math.abs(px) > w * .32 || (Math.abs(vx) > .6 && Math.abs(vx) > Math.abs(vy))) return { edge: null, parked: px < 0 ? 'left' : 'right' };
  return { edge: Math.abs(py - stops.top) <= Math.abs(py - stops.bottom) ? 'top' : 'bottom', parked: null };
}

/* ---------- 2. Zustände ---------- */
const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const KEYS = ['x', 'y', 'w', 'h', 'ht', 'z'];
const twoFrames = fn => requestAnimationFrame(() => requestAnimationFrame(fn));

/**
 * @param {object} o
 * @param {HTMLElement} o.wrap   Bühne (#stageWrap)
 * @param {HTMLElement} o.col    Spalte der Bühne (auf dem Telefon nur logische Hülle, display: contents)
 * @param {HTMLElement} o.stage  Leinwand-Halter (#stage); behält immer die Größe der Bühne
 * @param {HTMLElement} o.panel  Ausstattung
 * @param {HTMLElement} o.tab    Lasche am Rand (geparktes Fenster)
 * @param {HTMLElement} o.ctl    Bedienelemente des Fensters (Griff, Parken, Großansicht)
 * @param {HTMLElement} o.shadow Schatten des Fensters als eigene Ebene
 * @param {HTMLElement} o.close  Schließen-Taste der Großansicht
 * @param {() => boolean} o.allowed  Konfigurator sichtbar, keine eigene Seite offen
 * @param {() => number} o.topInset  Unterkante der Kopfleiste
 * @param {(z: number, ms?: number) => void} o.setZoom  Kamera-Ausschnitt der Bühne
 * @param {(state: string) => void} o.onChange
 */
export function createStageFloat({ wrap, col, stage, panel, tab, ctl, shadow, close, allowed, topInset, setZoom = () => {}, onChange = () => {} }) {
  const mq = matchMedia('(max-width: 920px)');
  const root = document.documentElement;
  const bar = document.getElementById('cbar');
  const slot = col.querySelector('.stage-slot');
  const grip = ctl.querySelector('[data-float="grip"]');
  let mode = 'sticky', stuck = false, parked = null, edge = 'top', reported = 'docked';
  let geo = null, slotH = 0, dockW = 0;
  const cur = { x: 0, y: 0, w: 0, h: 0, ht: 0, z: 1 };

  // Sichere Ränder (Notch, Home-Leiste) über ein unsichtbares Messelement – env() ist in JS nicht direkt lesbar
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);

  let lastZoom = 1;
  const zoom = (z, ms = 0) => { if (Math.abs(z - lastZoom) > 1e-4) { lastZoom = z; setZoom(z, ms); } };
  const report = st => { if (st !== reported) { reported = st; onChange(st); } };
  const enabled = () => mq.matches && !root.classList.contains('editor-preview') && !root.classList.contains('embed');
  // Übergänge für einen Moment abschalten (Zustandswechsel ohne sichtbare Änderung)
  const instantFor2 = () => { root.classList.add('float-instant'); twoFrames(() => root.classList.remove('float-instant')); };

  /* ---------- Maße: nur bei Größenänderung, nie beim Scrollen ---------- */
  function layout() {
    const cs = getComputedStyle(probe);
    const safeTop = parseFloat(cs.paddingTop) || 0, bottom = parseFloat(cs.paddingBottom) || 0;
    // Die Leiste haftet oben (top: 0); ihre Unterkante ist beim Haften der Bühne immer gleich
    const barBottom = Math.max(safeTop, bar && bar.offsetParent ? bar.offsetHeight : topInset());
    if (mode === 'sticky') { slotH = wrap.offsetHeight; dockW = wrap.offsetWidth; }
    const h0 = floatHeight({ vw: innerWidth, vh: innerHeight, width: dockW, top: barBottom, bottom, slotH });
    geo = { ...stickGeometry({ barBottom, slotH, h0 }), stops: floatStops({ vh: innerHeight, h: h0, top: barBottom, bottom }) };
    root.style.setProperty('--stick-top', geo.stickTop.toFixed(1) + 'px');
    root.style.setProperty('--stick-shift', geo.shift.toFixed(1) + 'px');
    root.style.setProperty('--h0', h0 + 'px');
    root.style.setProperty('--slot-h', slotH + 'px');
    return geo;
  }
  const flowEl = () => (mode === 'free' ? slot : wrap);
  const colLeft = () => flowEl().getBoundingClientRect().left;
  // Oberkante der Bühne im Seitenfluss (bei freiem Fenster: Platzhalter)
  const flowTop = () => flowEl().getBoundingClientRect().top;
  const sticking = () => flowTop() <= geo.stickTop + .5;

  /* ---------- 3. Schwellen ---------- */
  function setStuck(on, instant = false, force = false) {
    if (on === stuck && !force) return;
    stuck = on;
    if (instant || reduced()) instantFor2();
    root.classList.toggle('float-stuck', on);
    wrap.classList.toggle('stuck', on);
    // Inhalt rückt per CSS-Übergang in den Streifen, die Kamera zoomt im selben Takt
    zoom(on ? geo.zoom : 1, instant || reduced() ? 0 : 450);
    root.style.setProperty('--float-top', on ? (geo.h0 + FLOAT_GAP) + 'px' : '0px');
    report(on ? 'float' : 'docked');
  }
  const panelVisible = () => { const p = panel.getBoundingClientRect(); return p.bottom > geo.y0 + 120 && p.top < innerHeight; };
  // Freies Fenster unterhalb der Ausstattung (Zusammenfassung, Fußzeile): tritt weich zurück statt darüber zu schweben
  function setAway(on) { if (wrap.classList.contains('away') !== on) { wrap.classList.toggle('away', on); shadow.classList.toggle('away', on); } }
  // Läuft im Scroll-Ereignis: liest eine Position und schaltet höchstens Klassen um
  function sync() {
    if (mode === 'full' || mode === 'closing') return;
    if (!enabled() || !allowed()) {
      if (mode === 'free') toSticky();
      if (parked) { parked = null; setParkedFlow(false); }
      showTab(false); if (stuck) setStuck(false, true);
      root.classList.remove('float-stuck'); root.style.setProperty('--float-top', '0px');
      return;
    }
    if (!geo) layout();
    if (mode === 'sticky') {
      if (parked) {
        // Geparkt ist eine Nutzerentscheidung: Die Bühne scrollt als normaler Inhalt – auch nach der Rückkehr
        // nach oben und erneutem Hinunterscrollen. Nur die Lasche (oder ein neues Laden der Seite) holt sie zurück.
        showTab(flowTop() + slotH < geo.y0 + 24 && panelVisible());
        return;
      }
      // Toleranz beim Lösen: kleines Zurückwippen (Gummiband, Adressleiste, zitternder Finger) schaltet nicht hin und her
      setStuck(stuck ? flowTop() <= geo.stickTop + UNSTICK_TOLERANCE : sticking());
    } else if (!drag) {
      setAway(!panelVisible());
      // Freies Fenster (unten): kehrt erst zurück, wenn die Bühne im Seitenfluss wieder unter der Leiste auftaucht
      if (!flyTo && !parked && !sticking()) fly('page');
      else if (flyTo === 'page' && sticking()) fly('rest');   // Richtungswechsel während des Rückwegs
    }
  }
  addEventListener('scroll', sync, { passive: true });
  // Safari blendet beim Scrollen die Adressleiste aus und ein: Das ändert nur die Höhe und darf weder
  // neu vermessen (Haftlinie springt) noch ein verschobenes Fenster zurückholen. Neu vermessen wird nur
  // bei anderer Breite (Drehen, Fenstergröße) oder deutlich anderer Höhe (z. B. geteilter Bildschirm).
  let seenW = innerWidth, seenH = innerHeight;
  addEventListener('resize', () => {
    if (mode === 'full' || mode === 'closing') return;
    const heightOnly = innerWidth === seenW && Math.abs(innerHeight - seenH) < RELAYOUT_HEIGHT;
    if (heightOnly && geo) { sync(); return; }
    seenW = innerWidth; seenH = innerHeight;
    if (mode === 'free') toSticky();
    geo = null;
    if (enabled()) { layout(); setStuck(!parked && sticking(), true, true); }
    sync();
  });
  mq.addEventListener?.('change', () => { geo = null; sync(); });

  /* ---------- Freies Fenster (fest positioniert) ---------- */
  function applyFixed(st) {
    const tr = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, 0)`;
    wrap.style.transform = tr;
    wrap.style.setProperty('--fw', st.w.toFixed(1) + 'px'); wrap.style.setProperty('--fh', st.h.toFixed(1) + 'px');
    stage.style.transform = `translate3d(0, ${st.ht.toFixed(1)}px, 0)`;
    shadow.style.transform = `${tr} scale(${(st.w / Math.max(1, dockW)).toFixed(4)}, ${(st.h / Math.max(1, geo.h0)).toFixed(4)})`;
    zoom(st.z);
    // Deckender Streifen und Eckmasken an der Leiste nur, solange das Fenster dort anliegt
    const atBar = Math.abs(st.y - geo.y0) < 1.5 && st.x > -st.w / 2 && st.x < innerWidth - st.w / 2;
    root.classList.toggle('float-stuck', atBar);
    root.style.setProperty('--float-top', atBar ? (geo.h0 + FLOAT_GAP) + 'px' : '0px');
  }
  // Fensterzustand, der exakt dem haftenden Bild entspricht (nahtloser Wechsel in beide Richtungen)
  const bandState = (x = colLeft()) => ({ x, y: geo.y0, w: dockW, h: geo.h0, ht: -geo.shift, z: geo.zoom });
  function restTarget() {
    const y = edge === 'bottom' ? geo.stops.bottom : geo.stops.top;
    const x = parked === 'left' ? -dockW - 24 : parked === 'right' ? innerWidth + 24 : colLeft();
    return { ...bandState(x), y };
  }
  // Rückweg in die Seite: dorthin, wo die Bühne im Seitenfluss gerade steht (haftend oder schon darunter)
  function pageTarget() {
    if (sticking()) return bandState();
    const top = flowTop(), visTop = Math.max(top, geo.y0), clip = visTop - top;
    return { x: colLeft(), y: visTop, w: dockW, h: slotH - clip, ht: -clip, z: 1 };
  }
  function toFree(from) {
    mode = 'free';
    instantFor2();
    col.classList.add('is-floating'); wrap.classList.add('floating'); shadow.classList.add('fixed');
    shadow.style.width = dockW + 'px'; shadow.style.height = geo.h0 + 'px';
    Object.assign(cur, from); applyFixed(cur);
    report('float');
  }
  // Zurück in den Seitenfluss; haftet die Bühne dort, ist das Bild identisch mit dem Fenster an der Haftlinie
  function toSticky() {
    stopFly();
    mode = 'sticky';
    instantFor2();
    col.classList.remove('is-floating'); wrap.classList.remove('floating', 'dragging', 'away'); shadow.classList.remove('fixed', 'lift', 'away');
    wrap.style.transform = ''; stage.style.transform = ''; shadow.style.transform = ''; shadow.style.width = ''; shadow.style.height = '';
    setStuck(!parked && sticking(), true, true);
  }
  function setParkedFlow(on) { wrap.classList.toggle('parked-flow', on); shadow.classList.toggle('parked-flow', on); }
  function showTab(on) {
    if (on && parked) tab.dataset.side = parked;
    tab.classList.toggle('on', on);
  }

  /* ---------- 4. Feder ---------- */
  let flyTo = null, flyRaf = 0, lastT = 0;
  const vel = Object.fromEntries(KEYS.map(k => [k, 0]));
  function fly(to) {
    flyTo = to; showTab(false);
    if (reduced()) { step(performance.now(), true); return; }
    if (!flyRaf) { lastT = performance.now(); flyRaf = requestAnimationFrame(t => step(t)); }
  }
  function stopFly() { if (flyRaf) cancelAnimationFrame(flyRaf); flyRaf = 0; flyTo = null; for (const k of KEYS) vel[k] = 0; }
  function step(now, snap = false) {
    flyRaf = 0;
    if (mode !== 'free' || !flyTo) { flyTo = null; return; }
    const t = flyTo === 'page' ? pageTarget() : restTarget();
    const dt = Math.min(1 / 30, Math.max(0, (now - lastT) / 1000)); lastT = now;
    let done = true;
    for (const key of KEYS) {
      if (snap) { cur[key] = t[key]; vel[key] = 0; continue; }
      const r = dampedStep(cur[key], vel[key], t[key], dt, SPRING_W);
      cur[key] = r.position; vel[key] = r.velocity;
      const fine = key === 'z';
      if (Math.abs(t[key] - cur[key]) > (fine ? .003 : .6) || Math.abs(vel[key]) > (fine ? .05 : 24)) done = false;
    }
    if (done) { Object.assign(cur, t); for (const k of KEYS) vel[k] = 0; }
    applyFixed(cur);
    if (!done) { flyRaf = requestAnimationFrame(t2 => step(t2)); return; }
    const to = flyTo; flyTo = null;
    if (to === 'page') { toSticky(); return; }
    if (parked) {
      // Geparkt: Fenster ist aus dem Bild – die Bühne kehrt unsichtbar in den Seitenfluss zurück und haftet nicht
      setParkedFlow(true); toSticky(); zoom(1); sync(); return;
    }
    // Oben eingerastet, während die Bühne dort haftet: zurück in den Seitenfluss (identisches Bild)
    if (edge === 'top' && sticking()) toSticky();
  }

  /* ---------- 5. Griff, Lasche, Tasten ---------- */
  let drag = null;
  function startFree() {
    if (mode === 'free') return true;
    if (mode !== 'sticky' || !stuck) return false;
    toFree(bandState());
    return true;
  }
  const inWindow = () => mode === 'free' || (mode === 'sticky' && stuck);
  // Ein Zug beginnt am Griff oder – nach erkannter Absicht – auf dem 3D-Bild. Die weiteren Ereignisse
  // kommen gebündelt über das Fenster (Griff und Leinwand liegen darin), egal wo der Finger gerade ist.
  function beginDrag(el, id, x0, y0, t0) {
    try { el.setPointerCapture(id); } catch (_) {}
    drag = { id, el, x0, y0, moved: false, hist: [[t0, x0, y0]] };
  }
  function dragMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 4 || !startFree()) return;
      stopFly(); drag.moved = true; drag.px = cur.x; drag.py = cur.y;
      wrap.classList.add('dragging'); shadow.classList.add('lift');
    }
    cur.x = drag.px + dx; cur.y = drag.py + dy;
    drag.hist.push([performance.now(), e.clientX, e.clientY]); if (drag.hist.length > 6) drag.hist.shift();
    applyFixed(cur);
  }
  grip.addEventListener('pointerdown', e => {
    if (drag || !inWindow()) return;
    e.preventDefault(); e.stopPropagation();
    beginDrag(grip, e.pointerId, e.clientX, e.clientY, performance.now());
  });
  /**
   * Von der 3D-Steuerung gefragt, sobald sich ein einzelner Finger auf dem Bild GESTURE_SLOP px bewegt hat.
   * „claim“ = das Fenster übernimmt den Zug (die Steuerung lässt den Finger los, das Modell hat sich nicht gedreht).
   */
  function touchGate({ pointerId, startX, startY, x, y, dt }) {
    if (drag || !inWindow() || !geo) return null;
    const top = mode === 'free' ? cur.y : geo.y0, h = mode === 'free' ? cur.h : geo.h0;
    if (classifyGesture({ rel: (startY - top) / Math.max(1, h), dx: x - startX, dy: y - startY, dt }) !== 'move') return null;
    beginDrag(wrap, pointerId, startX, startY, performance.now() - dt);
    dragMove({ pointerId, clientX: x, clientY: y });
    return 'claim';
  }
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; wrap.classList.remove('dragging'); shadow.classList.remove('lift');
    try { d.el.releasePointerCapture(e.pointerId); } catch (_) {}
    if (!d.moved) return;
    let vx = 0, vy = 0;
    if (d.hist.length > 1) { const a = d.hist[0], b = d.hist[d.hist.length - 1], dt = Math.max(16, b[0] - a[0]); if (performance.now() - b[0] < 90) { vx = (b[1] - a[1]) / dt; vy = (b[2] - a[2]) / dt; } }
    const st = settleFloat({ dx: cur.x - colLeft(), y: cur.y, vx, vy, w: dockW, stops: geo.stops });
    if (st.parked) parked = st.parked; else { parked = null; edge = st.edge; }
    // Schwung des Fingers geht in die Feder über (px/ms → px/s)
    vel.x = vx * 1000; vel.y = vy * 1000;
    fly('rest');
  }
  wrap.addEventListener('pointermove', dragMove);
  wrap.addEventListener('pointerup', release);
  wrap.addEventListener('pointercancel', release);
  wrap.addEventListener('lostpointercapture', e => { if (drag && e.pointerId === drag.id) release(e); });
  ctl.querySelector('[data-float="park"]')?.addEventListener('click', e => {
    e.stopPropagation();
    if (!startFree()) return;
    parked = cur.x + cur.w / 2 < innerWidth / 2 ? 'left' : 'right'; fly('rest');
  });
  // Lasche: Fenster gleitet aus dem Rand herein und haftet danach wieder unter der Leiste
  tab.addEventListener('click', () => {
    if (!parked || mode !== 'sticky') return;
    const side = parked; parked = null; edge = 'top';
    setParkedFlow(false); showTab(false);
    toFree(bandState(side === 'left' ? -dockW - 24 : innerWidth + 24));
    fly('rest');
  });
  ctl.querySelector('[data-float="full"]')?.addEventListener('click', e => { e.stopPropagation(); openFull(); });

  /* ---------- 6. Großansicht ----------
     Die Leinwand bekommt hier wirklich eine neue Größe. Das passiert unsichtbar, danach wächst die fertige
     Ansicht als Karte aus der Stelle, an der sie gerade sichtbar war – und schrumpft beim Schließen dorthin zurück. */
  let fullTok = 0, scrollY0 = 0, anim = null, back = null;
  const nextPaint = () => new Promise(r => twoFrames(r));
  const play = (el, frames, opts) => el.animate(frames, { easing: EASE, ...opts });
  const insetOf = (r, rad) => `inset(${r.top.toFixed(1)}px ${(innerWidth - r.right).toFixed(1)}px ${(innerHeight - r.bottom).toFixed(1)}px ${r.left.toFixed(1)}px round ${rad}px)`;
  async function openFull() {
    if (mode === 'full' || mode === 'closing') return;
    const tok = ++fullTok;
    stopFly(); drag = null;
    const r = wrap.getBoundingClientRect(), visTop = geo && mode === 'sticky' ? Math.max(r.top, geo.y0) : r.top;
    back = { top: visTop, left: r.left, right: r.right, bottom: Math.min(r.bottom, innerHeight), rad: 20 };
    if (!reduced()) { anim?.cancel(); anim = play(wrap, [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '1.015' }], { duration: 130, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' }); await anim.finished.catch(() => {}); if (tok !== fullTok) return; }
    wrap.style.opacity = '0'; anim?.cancel(); anim = null;
    if (mode === 'free') toSticky();
    // Großansicht liegt über allem; die Parkentscheidung bleibt für danach erhalten
    if (parked) setParkedFlow(false);
    showTab(false); if (geo) setStuck(false, true); zoom(1);
    root.classList.add('float-instant');
    mode = 'full'; scrollY0 = scrollY;
    root.classList.add('stage-locked'); wrap.classList.add('stage-full'); close.hidden = false;
    if (!(history.state && history.state.stageFull)) try { history.pushState({ ...(history.state || {}), stageFull: true }, ''); } catch (e) {}
    reported = 'full'; onChange('full');
    await nextPaint(); if (tok !== fullTok) return;
    wrap.style.opacity = '';
    if (!reduced()) anim = play(wrap, [{ clipPath: insetOf(back, back.rad), opacity: 0 }, { clipPath: insetOf(back, back.rad), opacity: 1, offset: .12 }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }], { duration: 560 });
    close.focus({ preventScroll: true });
  }
  async function closeFull({ viaHistory = false } = {}) {
    if (mode !== 'full') return;
    if (!viaHistory && history.state && history.state.stageFull) { history.back(); return; }   // popstate schließt
    const tok = ++fullTok;
    mode = 'closing';
    if (!reduced() && back) {
      anim?.cancel();
      anim = play(wrap, [{ clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }, { opacity: 1, offset: .6 }, { clipPath: insetOf(back, back.rad), opacity: 0 }], { duration: 420, fill: 'forwards' });
      await anim.finished.catch(() => {}); if (tok !== fullTok) return;
    }
    wrap.style.opacity = '0'; anim?.cancel(); anim = null;
    root.classList.remove('stage-locked'); wrap.classList.remove('stage-full'); close.hidden = true;
    scrollTo({ top: scrollY0, behavior: 'instant' });
    mode = 'sticky'; reported = 'docked'; onChange('docked');
    root.classList.add('float-instant');
    geo = null;
    if (parked) setParkedFlow(true);
    if (enabled()) { layout(); setStuck(!parked && sticking(), true, true); sync(); }
    await nextPaint(); if (tok !== fullTok) return;
    root.classList.remove('float-instant');
    wrap.style.opacity = '';
    if (!reduced()) play(wrap, [{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
  }
  addEventListener('popstate', () => { if (mode === 'full') closeFull({ viaHistory: true }); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && mode === 'full' && !document.querySelector('.modal.on, .drawer.on, .menu.on, .sheet.on, .isheet.on, .flyout.on')) closeFull(); });
  close.addEventListener('click', () => closeFull());

  if (enabled()) { layout(); sync(); }
  return {
    get state() { return mode === 'sticky' ? (stuck ? 'float' : 'docked') : mode; },
    get enabled() { return enabled(); },
    check() { if (mode === 'sticky' && enabled()) { geo = null; layout(); } sync(); },
    openFull, closeFull, touchGate,
    toggleFull() { mode === 'full' ? closeFull() : openFull(); },
  };
}
