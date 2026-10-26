/* =====================================================================
   SCHWEBENDE 3D-ANSICHT – Telefon und schmale Fenster
   ---------------------------------------------------------------------
   Inhalt
     1. Reine Geometrie: Fensterrahmen, Ruhelagen, Einrasten, Ausschnitt-Zoom,
        scrollgekoppelter Übergang (testbar ohne Browser)
     2. Zustände: in der Seite (auch während des Übergangs) · schwebend · Großansicht
     3. Scrollkopplung: ein Bildtakt; bewusst geparkt bleibt geparkt bis zur vollständigen Bühne
     4. Feder: Fenster folgt einem bewegten Ziel (Verschieben, Parken, Rückweg, Querformat)
     5. Griff, Lasche, Tasten
     6. Großansicht (ersetzt auf dem iPhone den fehlenden Vollbildmodus)
   Grundsätze: Die 3D-Leinwand behält immer die Größe der angedockten Bühne (nie neue Puffer,
   nie Nachladen). Der Übergang in das Fenster ist keine Zeitanimation, sondern hängt direkt an
   der Scrollposition – wie die einklappenden Kopfzeilen in iOS-Apps. Nur wenn das Fenster nicht
   an seiner Grundposition liegt, gleitet es mit einer Feder, die dem bewegten Ziel jedes Bild folgt.
   ===================================================================== */

import { dampedStep } from './camera-framing.js';

/* ---------- 1. Geometrie ---------- */
export const FLOAT_GAP = 8;
// Höhe im Verhältnis zur Breite: flacher als die angedockte Bühne, das Produkt bleibt ganz im Bild
export const FLOAT_RATIO = .58;
// Eigenfrequenz der kritisch gedämpften Feder (1/s): weicher Start, ~0,45 s bis zur Ruhe, ohne Nachwippen
export const SPRING_W = 13;
const EASE = 'cubic-bezier(.32, .72, 0, 1)';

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
// Unveränderte CSS-Werte nicht erneut schreiben: insbesondere geerbte Variablen
// würden sonst bei jedem Scrollereignis die gesamte Ausstattung neu berechnen lassen.
const styleValues = new WeakMap();
const style = (el, key, value) => {
  let cache = styleValues.get(el);
  if (!cache) { cache = new Map(); styleValues.set(el, cache); }
  const current = el.style[key], previous = cache.get(key);
  // CSS normalisiert z. B. „16.0px“ zu „16px“ und „1.000“ zu „1“.
  // Deshalb auch die vom Browser gelesene Schreibweise merken; direkte
  // Änderungen anderer Übergänge werden über den Istwert weiterhin erkannt.
  if (previous?.value === value && previous.applied === current) return;
  if (current !== value) el.style[key] = value;
  cache.set(key, { value, applied: el.style[key] });
};
const cssVar = (el, key, value) => { if (el.style.getPropertyValue(key) !== value) el.style.setProperty(key, value); };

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
 * @param {(visible: boolean) => void} o.onVisibility  Verdeckte Ansicht darf mit dem Rendern pausieren
 */
export function createStageFloat({ wrap, col, stage, panel, tab, ctl, shadow, close, allowed, topInset, setZoom = () => {}, onChange = () => {}, onVisibility = () => {} }) {
  const mq = matchMedia('(max-width: 920px)');
  const root = document.documentElement;
  const pref = Object.assign({ edge: 'top' }, load());
  let mode = 'page', parked = null, waitingForTop = false, away = false, reported = 'docked';
  let slotH = 0, dockW = 0, frame = { x: 0, w: 0, h: 0 }, geo = null;
  let viewportW = innerWidth, insets = null, cornerRadius = 20;
  const cur = { x: 0, y: 0, w: 0, h: 0, sc: 1, ht: 0, z: 1 };
  const grip = ctl.querySelector('[data-float="grip"]');
  const radius = () => cornerRadius;

  // Sichere Ränder (Notch, Home-Leiste) über ein unsichtbares Messelement – env() ist in JS nicht direkt lesbar
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);

  let lastZoom = 1;
  const zoom = z => { if (Math.abs(z - lastZoom) > 1e-4) { lastZoom = z; setZoom(z); } };
  const report = st => { if (st !== reported) { reported = st; onChange(st); } };
  let visible = true;
  const visibility = on => { if (visible !== on) { visible = on; onVisibility(on); } };
  const enabled = () => mq.matches && !root.classList.contains('editor-preview') && !root.classList.contains('embed');

  // Alle Maße eines Bilds auf einmal lesen (keine Layout-Wechsel zwischen Lesen und Schreiben)
  function measure() {
    if (!insets) {
      const cs = getComputedStyle(probe);
      insets = { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 };
      cornerRadius = parseFloat(getComputedStyle(wrap).borderTopLeftRadius) || 20;
    }
    const bar = topInset(), top = Math.max(bar, insets.top), bottom = insets.bottom;
    const r = col.getBoundingClientRect();
    if (mode === 'page') { slotH = wrap.offsetHeight; dockW = wrap.offsetWidth; }
    frame = floatFrame({ vw: innerWidth, vh: innerHeight, left: r.left, width: dockW, top, bottom });
    const sc = frame.w / Math.max(1, dockW);
    const p = panel.getBoundingClientRect();
    geo = { s: r.top, left: r.left, bar, y0: top + FLOAT_GAP, h0: Math.min(slotH, frame.h / sc), sc, stops: floatStops({ vh: innerHeight, h: frame.h, top, bottom }), panelOn: p.bottom > top + 120 && p.top < innerHeight - 40 };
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

  /* ---------- Darstellung ----------
     Ein einziger stufenloser Fortschritt (--mp, 0 = Bühne in der Seite, 1 = schwebendes Fenster) steuert
     Werkzeugleiste, Fenster-Tasten und Schatten – in der Seite, beim Schweben und auf jedem Federweg.
     So schaltet nie etwas hart um; alles blendet mit der Bewegung über. */
  function occupy(px) { cssVar(root, '--float-top', Math.max(0, Math.round(px)) + 'px'); }
  let shownMp = -1, shownClip = -1;
  function setMp(mp, clip = 0) {
    mp = Math.max(0, Math.min(1, mp));
    if (Math.abs(mp - shownMp) < 5e-4 && Math.abs(clip - shownClip) < .05) return;
    shownMp = mp; shownClip = clip;
    cssVar(wrap, '--mp', mp.toFixed(3)); cssVar(wrap, '--mclip', clip.toFixed(1) + 'px');
    wrap.classList.toggle('ctl-late', mp > .45);   // Werkzeugleiste nicht mehr bedienbar
    wrap.classList.toggle('ctl-on', mp > .7);      // Fenster-Tasten bedienbar
    style(shadow, 'opacity', mp.toFixed(3));   // Deckkraft direkt: nur Überblenden, kein Neumalen
  }
  // Fortschritt eines festen Zustands: Höhe in Bühnenmaß zwischen voller Bühne (0) und Fenster (1)
  const mpOf = st => slotH > geo.h0 ? (slotH - st.h / Math.max(.01, st.sc)) / (slotH - geo.h0) : 1;
  function clearPage() {
    style(wrap, 'clipPath', ''); wrap.classList.remove('morph');
    setMp(0); wrap.style.removeProperty('--mp'); wrap.style.removeProperty('--mclip');
  }
  // In der Seite: Bühne scrollt nativ mit (kein Nachlaufen), nur Ausschnitt, Inhalt und Zoom folgen der Scrollposition
  function applyPage(g) {
    visibility(true);
    const m = morphFrame({ s: g.s, slotH, y0: g.y0, h0: g.h0 });
    // Schatten in der Seite: feste Größe am unteren Ende der Bühne (dort, wo das Fenster entsteht) – ändert sich beim Scrollen nicht
    shadowBox(false, g.h0, slotH - g.h0, '');
    if (m.clip <= 0) { clearPage(); style(stage, 'transform', ''); zoom(1); occupy(0); return m; }
    wrap.classList.add('morph');
    style(wrap, 'clipPath', `inset(${m.clip.toFixed(1)}px 0 0 0 round ${radius()}px)`);
    setMp(m.p, m.clip);
    style(stage, 'transform', `translate3d(0, ${m.hostTop.toFixed(1)}px, 0)`);
    zoom(m.zoom);
    occupy(g.s + slotH - g.bar);
    return m;
  }
  // Schwebend: feste Lage, Leinwand nur verschoben und skaliert; Schatten als eigene Ebene mit derselben Lage
  function applyFixed(st) {
    const tr = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, 0)`;
    style(wrap, 'transform', tr);
    cssVar(wrap, '--fw', st.w.toFixed(1) + 'px'); cssVar(wrap, '--fh', st.h.toFixed(1) + 'px');
    style(stage, 'transform', `translate3d(0, ${st.ht.toFixed(1)}px, 0) scale(${st.sc.toFixed(4)})`);
    // Schatten im Fenster: Grundgröße = Fenster, Abweichungen (Federweg) nur über Skalierung – keine neue Malfläche
    shadowBox(true, frame.h, 0, frame.w);
    style(shadow, 'transform', `${tr} scale(${(st.w / Math.max(1, frame.w)).toFixed(4)}, ${(st.h / Math.max(1, frame.h)).toFixed(4)})`);
    setMp(mpOf(st));
    zoom(st.z);
    if (wrap.dataset.edge !== pref.edge) wrap.dataset.edge = pref.edge;
    showTab(!!parked && !flyTo && !away, st);
    occupy(!parked && !away && pref.edge === 'top' ? st.y + st.h - geo.bar : 0);
    visibility(!away && st.x + st.w > 0 && st.x < innerWidth && st.y + st.h > 0 && st.y < innerHeight);
  }
  // Größe der Schattenebene nur bei echter Änderung setzen (sonst malt der Browser den weichen Schatten jedes Bild neu)
  let shadowKey = '';
  function shadowBox(fixed, h, top, w) {
    const key = `${fixed}|${Math.round(h)}|${Math.round(top)}|${w === '' ? '' : Math.round(w)}`;
    if (key === shadowKey) return;
    shadowKey = key;
    shadow.classList.toggle('fixed', fixed);
    shadow.style.height = Math.round(h) + 'px'; shadow.style.top = fixed ? '0px' : Math.round(top) + 'px';
    shadow.style.width = w === '' ? '' : Math.round(w) + 'px';
    if (!fixed) shadow.style.transform = '';
  }
  // Lasche gleitet aus dem Rand herein bzw. hinaus (nie hartes Ein-/Ausblenden)
  function showTab(on, st = cur) {
    if (on) { if (tab.dataset.side !== parked) tab.dataset.side = parked; style(tab, 'top', Math.round(st.y + st.h / 2 - 32) + 'px'); }
    tab.classList.toggle('on', on);
  }
  function toFixed(from) {
    mode = 'float';
    if (parked) waitingForTop = true;
    wrap.style.clipPath = ''; wrap.classList.remove('morph');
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
    shadow.classList.remove('fixed', 'lift'); shadowKey = ''; shadowFade?.cancel(); shadowFade = null;
    wrap.style.transform = ''; stage.style.width = ''; stage.style.height = ''; stage.style.transform = '';
    // Parken ist eine Nutzerentscheidung, kein flüchtiger Animationszustand.
    // Auch Rotation, Großansicht und die Rückkehr nach oben dürfen sie nicht löschen.
    showTab(false); away = false;
    visibility(true);
    report('docked');
  }

  /* ---------- 3. Scrollkopplung ---------- */
  // Scrollen, Viewport und Feder teilen EINEN Bildtakt. Ereignisstürme auf iOS
  // lösen damit weder doppelte Layoutmessungen noch zusätzliche Kamera-Zooms aus.
  let raf = 0, needsSync = false, needsResize = false;
  const requestTick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  function schedule() { needsSync = true; requestTick(); }
  function tick(now) {
    raf = 0;
    if (needsResize) {
      needsResize = false; insets = null;
      // Safari blendet beim Scrollen seine Adressleiste aus/ein. Eine reine
      // Höhenänderung darf weder andocken noch den WebGL-Puffer neu anlegen.
      if (innerWidth !== viewportW) {
        viewportW = innerWidth;
        if (mode === 'float' || mode === 'drag') {
          drag = null; toPage();
          // Beim Drehen bleibt ein geparktes Fenster bis ganz oben am Rand.
          const g = measure();
          if (enabled() && allowed() && parked && g.s < g.y0) toFixed(restTarget());
        }
      }
    }
    if (needsSync) { needsSync = false; sync(); }
    else if (flyTo) measure();
    if (flyTo) step(now);
    if (flyTo) requestTick();
  }
  function sync() {
    if (mode === 'opening' || mode === 'full' || mode === 'closing' || mode === 'drag') return;
    if (!enabled() || !allowed()) { if (mode !== 'page') toPage(); clearPage(); stage.style.transform = ''; zoom(1); occupy(0); visibility(allowed()); return; }
    const g = measure();
    if (!slotH || !dockW) return;
    if (mode === 'page') {
      if (parked) {
        // Nach der Rückkehr oben bleibt die große Bühne normal im Seitenfluss.
        // Beim nächsten Hinunterscrollen entsteht kein unerwünschtes Popup.
        if (g.s >= g.y0) waitingForTop = false;
        if (!waitingForTop && g.s + slotH > g.y0) { clearPage(); style(stage, 'transform', ''); zoom(1); occupy(0); visibility(true); return; }
        toFixed(restTarget()); setAway(!g.panelOn); return;
      }
      if (g.s + slotH - g.y0 > g.h0) { applyPage(g); return; }
      // Unterkante erreicht das Fenstermaß: nahtlos in die feste Lage wechseln (gleiches Bild, gleicher Ort)
      toFixed(handoffTarget());
      setAway(!g.panelOn);
      if (!atRest()) fly('rest');
    } else {
      if (parked) {
        // Nie seitlich in eine teilweise sichtbare Bühne zurückfliegen.
        // Erst wenn die ursprüngliche Bühne vollständig unter der Leiste liegt,
        // erscheint sie wieder an ihrem Platz. Die Parkentscheidung bleibt bestehen.
        if (g.s >= g.y0) { waitingForTop = false; toPage(); clearPage(); style(stage, 'transform', ''); zoom(1); occupy(0); }
        else { setAway(!g.panelOn); if (!flyTo) { Object.assign(cur, restTarget()); applyFixed(cur); } }
        return;
      }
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
  // Unterhalb der Ausstattung: Fenster und Schatten treten gemeinsam weich zurück
  let shadowFade = null;
  function setAway(on) {
    if (on === away) return;
    away = on; wrap.classList.toggle('away', on);
    if (on) { occupy(0); visibility(false); }
    const so = parseFloat(shadow.style.opacity) || 0;
    shadowFade?.cancel();
    shadowFade = shadow.animate([{ opacity: on ? so : 0 }, { opacity: on ? 0 : so }], { duration: 280, easing: EASE, fill: on ? 'forwards' : 'none' });
    showTab(!on && !!parked && !flyTo);
  }
  addEventListener('scroll', schedule, { passive: true });
  const resized = () => { needsResize = true; schedule(); };
  addEventListener('resize', resized, { passive: true });
  window.visualViewport?.addEventListener('resize', resized, { passive: true });
  mq.addEventListener?.('change', schedule);

  /* ---------- 4. Feder ----------
     Kritisch gedämpfte Feder je Größe (Lage, Maße, Ausschnitt, Zoom): beginnt aus der Ruhe bzw. mit dem
     Schwung des Fingers, beschleunigt weich und rollt ohne Nachwippen aus. Das Ziel wird jedes Bild neu
     berechnet – scrollt man während der Bewegung weiter, folgt das Fenster, statt am Ende zu springen. */
  let flyTo = null, lastT = 0;
  const vel = Object.fromEntries(KEYS.map(k => [k, 0]));
  function fly(to) {
    if (!flyTo) lastT = performance.now();
    flyTo = to; showTab(false);
    if (reduced()) { measure(); step(performance.now(), true); return; }
    requestTick();
  }
  function stopFly() { flyTo = null; for (const k of KEYS) vel[k] = 0; }
  function step(now, snap = false) {
    if (mode !== 'float' || !flyTo) { flyTo = null; return; }
    const t = flyTo === 'page' ? pageTarget() : restTarget();
    // Die analytische Feder ist auch bei ausgelassenen Bildern stabil. Die
    // echte vergangene Zeit verhindert einen trägen Nachlauf auf langsamen Handys.
    const dt = Math.max(0, (now - lastT) / 1000); lastT = now;
    let done = true;
    for (const key of KEYS) {
      if (snap) { cur[key] = t[key]; vel[key] = 0; continue; }
      const r = dampedStep(cur[key], vel[key], t[key], dt, SPRING_W);
      cur[key] = r.position; vel[key] = r.velocity;
      const fine = key === 'sc' || key === 'z';
      if (Math.abs(t[key] - cur[key]) > (fine ? .003 : .6) || Math.abs(vel[key]) > (fine ? .05 : 24)) done = false;
    }
    if (done) { Object.assign(cur, t); for (const k of KEYS) vel[k] = 0; }
    applyFixed(cur);
    if (!done) return;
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
    stopFly(); mode = 'drag'; wrap.classList.add('dragging'); shadow.classList.add('lift');
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, px: cur.x, py: cur.y, moved: false, hist: [[performance.now(), e.clientX, e.clientY]] };
  });
  grip.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    cur.x = drag.px + dx; cur.y = drag.py + dy;
    drag.hist.push([performance.now(), e.clientX, e.clientY]); if (drag.hist.length > 6) drag.hist.shift();
    const tr = `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0)`;
    wrap.style.transform = tr; shadow.style.transform = `${tr} scale(${(cur.w / Math.max(1, frame.w)).toFixed(4)}, ${(cur.h / Math.max(1, frame.h)).toFixed(4)})`;
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; mode = 'float'; wrap.classList.remove('dragging'); shadow.classList.remove('lift');
    try { grip.releasePointerCapture(e.pointerId); } catch (_) {}
    if (!d.moved) { sync(); return; }
    let vx = 0, vy = 0;
    if (d.hist.length > 1) { const a = d.hist[0], b = d.hist[d.hist.length - 1], dt = Math.max(16, b[0] - a[0]); if (performance.now() - b[0] < 90) { vx = (b[1] - a[1]) / dt; vy = (b[2] - a[2]) / dt; } }
    const g = measure();
    const st = settleFloat({ dx: cur.x - frame.x, y: cur.y, vx, vy, w: frame.w, stops: g.stops });
    if (st.parked) { parked = st.parked; waitingForTop = true; } else { parked = null; pref.edge = st.edge; save(pref); }
    // Schwung des Fingers geht in die Feder über (px/ms → px/s)
    vel.x = vx * 1000; vel.y = vy * 1000;
    fly('rest');
  }
  grip.addEventListener('pointerup', release);
  grip.addEventListener('pointercancel', release);
  grip.addEventListener('lostpointercapture', e => { if (drag && e.pointerId === drag.id) release(e); });
  tab.addEventListener('click', () => { if (mode !== 'float') return; parked = null; fly('rest'); });
  ctl.querySelector('[data-float="park"]')?.addEventListener('click', e => {
    e.stopPropagation(); if (mode !== 'float') return;
    parked = cur.x + cur.w / 2 < innerWidth / 2 ? 'left' : 'right'; waitingForTop = true; fly('rest');
  });
  ctl.querySelector('[data-float="full"]')?.addEventListener('click', e => { e.stopPropagation(); openFull(); });

  /* ---------- 6. Großansicht ----------
     Die Leinwand bekommt hier wirklich eine neue Größe. Das passiert unsichtbar (kurz ausgeblendet),
     erst danach zoomt die fertige Ansicht weich auf – der Größenwechsel ist nie als Ruckeln sichtbar. */
  let fullTok = 0, scrollY0 = 0, anim = null, back = null;
  const nextPaint = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const play = (el, frames, opts) => el.animate(frames, { easing: EASE, ...opts });
  // Ausschnitt eines Bildschirmrechtecks innerhalb der Großansicht (die Karte wächst daraus bzw. schrumpft dorthin)
  const insetOf = (r, rad) => `inset(${r.top.toFixed(1)}px ${(innerWidth - r.right).toFixed(1)}px ${(innerHeight - r.bottom).toFixed(1)}px ${r.left.toFixed(1)}px round ${rad}px)`;
  async function openFull() {
    if (mode === 'opening' || mode === 'full' || mode === 'closing') return;
    const tok = ++fullTok;
    stopFly(); drag = null;
    // Stelle merken, an der die Ansicht gerade sichtbar ist (Fenster oder angeschnittene Bühne)
    const r = wrap.getBoundingClientRect(), clipTop = mode === 'page' ? parseFloat(wrap.style.getPropertyValue('--mclip')) || 0 : 0;
    back = { top: r.top + clipTop, left: r.left, right: r.right, bottom: r.bottom, rad: radius() };
    mode = 'opening';
    // 1. Fenster löst sich kurz weich auf
    if (!reduced()) { anim?.cancel(); anim = play(wrap, [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '1.015' }], { duration: 130, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' }); await anim.finished.catch(() => {}); if (tok !== fullTok) return; }
    // 2. Unsichtbar: neue Größe übernehmen, Ansicht fürs Hochformat einpassen
    wrap.style.opacity = '0'; anim?.cancel(); anim = null;
    if (mode !== 'page') toPage();
    clearPage(); stage.style.transform = ''; zoom(1); occupy(0); shadow.classList.remove('fixed');
    mode = 'full'; scrollY0 = scrollY;
    root.classList.add('stage-locked'); wrap.classList.add('stage-full'); close.hidden = false;
    if (!(history.state && history.state.stageFull)) try { history.pushState({ ...(history.state || {}), stageFull: true }, ''); } catch (e) {}
    reported = 'full'; onChange('full');
    await nextPaint(); if (tok !== fullTok) return;
    // 3. Die fertige Großansicht wächst als Karte aus genau dieser Stelle auf den ganzen Bildschirm
    wrap.style.opacity = '';
    if (!reduced()) anim = play(wrap, [{ clipPath: insetOf(back, back.rad), opacity: 0 }, { clipPath: insetOf(back, back.rad), opacity: 1, offset: .12 }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }], { duration: 560 });
    close.focus({ preventScroll: true });
  }
  async function closeFull({ viaHistory = false } = {}) {
    if (mode !== 'full') return;
    if (!viaHistory && history.state && history.state.stageFull) { history.back(); return; }   // popstate schließt
    const tok = ++fullTok;
    mode = 'closing';
    // 1. Karte schrumpft an ihren Platz zurück und löst sich zum Schluss weich auf
    if (!reduced() && back) {
      anim?.cancel();
      anim = play(wrap, [{ clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }, { opacity: 1, offset: .6 }, { clipPath: insetOf(back, back.rad), opacity: 0 }], { duration: 420, fill: 'forwards' });
      await anim.finished.catch(() => {}); if (tok !== fullTok) return;
    }
    // 2. Unsichtbar: zurück auf die Größe der Seite bzw. des Fensters
    wrap.style.opacity = '0'; anim?.cancel(); anim = null;
    root.classList.remove('stage-locked'); wrap.classList.remove('stage-full'); close.hidden = true;
    scrollTo({ top: scrollY0, behavior: 'instant' });
    mode = 'page'; reported = 'docked'; onChange('docked');
    sync();   // genau der Zustand, der zur Scrollposition gehört – ohne Zwischenschritt
    await nextPaint(); if (tok !== fullTok) return;
    // 3. Fenster bzw. Bühne erscheint weich an derselben Stelle, Schatten mit
    wrap.style.opacity = '';
    if (!reduced()) {
      anim = play(wrap, [{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
      const so = parseFloat(shadow.style.opacity) || 0;
      if (so > 0) play(shadow, [{ opacity: 0 }, { opacity: so }], { duration: 240 });
    }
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
