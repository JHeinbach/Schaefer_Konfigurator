/* =====================================================================
   SCHWEBENDE ANSICHT – Regression von Bedienung und Ereignisfolgen
   Inhalt: echter Controller mit kontrollierter DOM-Geometrie und Bildtakt;
   Parkentscheidung, Hochscrollen, Adressleiste, Rotation, schnelle Wechsel,
   unnötige Layout-/CSS-Arbeit und Rückkehr aus der Großansicht.
   Keine Aussage über die Bildrate eines echten Telefons.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStageFloat } from '../public/assets/js/stage-float.js';

function fixture(t, { reduced = false } = {}) {
  let now = 0, nextId = 0, reads = 0, writes = 0, zooms = 0, allowed = true;
  const queue = new Map(), states = [], visibility = [], win = new EventTarget();
  const emit = (el, type, data = {}) => el.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), data));
  class Element extends EventTarget {
    constructor() {
      super();
      const values = {}, classes = new Set();
      this.style = new Proxy({
        getPropertyValue: key => values[key] || '',
        setProperty: (key, value) => { writes++; values[key] = value; },
        removeProperty: key => { if (key in values) { writes++; delete values[key]; } },
      }, { get: (obj, key) => obj[key] ?? values[key] ?? '', set: (_, key, value) => {
        writes++;
        // Ein Browser normalisiert CSS-Zahlen. Der Controller darf dadurch
        // nicht bei jedem Scrollen identische Transformationen erneut setzen.
        values[key] = key === 'opacity' && value !== '' ? String(Number(value)) : String(value).replace(/(-?\d+)\.0+(?=px|[,\)])/g, '$1');
        return true;
      } });
      this.classList = { contains: key => classes.has(key), add: (...keys) => keys.forEach(k => classes.add(k)), remove: (...keys) => keys.forEach(k => classes.delete(k)), toggle: (key, on = !classes.has(key)) => { on ? classes.add(key) : classes.delete(key); return on; } };
      this.dataset = {}; this.hidden = false;
    }
    appendChild() {} focus() {} setPointerCapture() {} releasePointerCapture() {}
    animate() { return { cancel() {}, finished: Promise.resolve() }; }
    get offsetWidth() { return innerWidth - 32; }
    get offsetHeight() { return (innerWidth - 32) * (innerWidth <= 640 ? 1 : .625); }
    getBoundingClientRect() {
      reads++;
      const p = this.style.transform.match(/translate3d\(([-\d.]+)px, ([-\d.]+)px/);
      const left = p ? Number(p[1]) : 16, top = p ? Number(p[2]) : 126 - scrollY;
      const width = this.classList.contains('floating') ? parseFloat(this.style.getPropertyValue('--fw')) : this.offsetWidth;
      const height = this.classList.contains('floating') ? parseFloat(this.style.getPropertyValue('--fh')) : this.offsetHeight;
      return { left, top, width, height, right: left + width, bottom: top + height };
    }
  }
  const root = new Element(), wrap = new Element(), col = new Element(), stage = new Element();
  const panel = new Element(), tab = new Element(), ctl = new Element(), shadow = new Element(), close = new Element();
  const grip = new Element(), park = new Element(), full = new Element();
  ctl.querySelector = selector => ({ '[data-float="grip"]': grip, '[data-float="park"]': park, '[data-float="full"]': full })[selector];
  panel.getBoundingClientRect = () => ({ top: 560 - scrollY, bottom: 3600 - scrollY });
  const mq = new EventTarget(); Object.defineProperty(mq, 'matches', { get: () => innerWidth <= 920 });
  const values = {
    window: win, document: { documentElement: root, body: new Element(), createElement: () => new Element(), querySelector: () => null },
    innerWidth: 390, innerHeight: 844, scrollY: 0,
    performance: { now: () => now },
    matchMedia: query => query.includes('reduced-motion') ? { matches: reduced } : mq,
    localStorage: { getItem: () => null, setItem() {} },
    getComputedStyle: () => ({ paddingTop: '0', paddingBottom: '0', borderTopLeftRadius: '20px' }),
    addEventListener: win.addEventListener.bind(win),
    requestAnimationFrame: fn => { const id = ++nextId; queue.set(id, fn); return id; },
    cancelAnimationFrame: id => queue.delete(id),
    scrollTo: ({ top }) => { globalThis.scrollY = top; emit(win, 'scroll'); },
    history: { state: null, pushState(s) { this.state = s; }, back() { this.state = null; emit(win, 'popstate'); } },
  };
  win.matchMedia = values.matchMedia; win.visualViewport = new EventTarget();
  const saved = Object.fromEntries(Object.keys(values).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [key, value] of Object.entries(values)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  t.after(() => { for (const [key, desc] of Object.entries(saved)) { if (desc) Object.defineProperty(globalThis, key, desc); else delete globalThis[key]; } });
  const api = createStageFloat({ wrap, col, stage, panel, tab, ctl, shadow, close, allowed: () => allowed, topInset: () => 58, setZoom: () => { zooms++; }, onChange: s => states.push(s), onVisibility: v => visibility.push(v) });
  function frame(ms = 1000 / 60) { now += ms; const jobs = [...queue.values()]; queue.clear(); jobs.forEach(fn => fn(now)); }
  function settle() { let i = 0; while (queue.size && i++ < 180) frame(); assert.equal(queue.size, 0, 'Animation kommt zur Ruhe'); }
  return {
    api, wrap, stage, root, tab, shadow, states, visibility, grip, frame, settle,
    get pending() { return queue.size; },
    get counts() { return { reads, writes, zooms }; },
    resetCounts() { reads = writes = zooms = 0; },
    scroll(y) { globalThis.scrollY = y; emit(win, 'scroll'); },
    resize(w, h) { globalThis.innerWidth = w; globalThis.innerHeight = h; emit(win, 'resize'); emit(win.visualViewport, 'resize'); },
    allowed(on) { allowed = on; api.check(); },
    park() { emit(park, 'click'); },
    open() { emit(tab, 'click'); },
    pointer(type, x, y) { emit(grip, type, { pointerId: 1, clientX: x, clientY: y }); },
    x() { return wrap.getBoundingClientRect().left; },
  };
}

test('Bewusst geparkt bleibt beim Hochscrollen am Rand; erst die ganze Bühne oben erscheint wieder', t => {
  const f = fixture(t); f.scroll(900); f.settle(); f.park(); f.settle();
  assert.ok(f.tab.classList.contains('on')); assert.ok(f.x() >= 390);
  for (const y of [400, 250, 180, 90, 61]) {
    f.scroll(y); f.settle();
    assert.equal(f.api.state, 'float'); assert.ok(f.x() >= 390, `Bei scrollY=${y} bleibt die Ansicht am Rand`);
    assert.ok(f.tab.classList.contains('on'));
  }
  f.scroll(0); f.settle();
  assert.equal(f.api.state, 'docked'); assert.equal(f.wrap.style.transform, '');
  assert.equal(f.tab.classList.contains('on'), false);
  // Die Bühne darf oben sichtbar sein, ohne die Entscheidung für das Popup zu vergessen.
  f.scroll(900); f.settle(); assert.ok(f.x() >= 390); assert.ok(f.tab.classList.contains('on'));
  f.open(); f.settle(); assert.equal(f.x(), 16); assert.equal(f.tab.classList.contains('on'), false);
});

test('Hochscrollen während des Wegklappens kehrt die Bewegung nicht um', t => {
  const f = fixture(t); f.scroll(900); f.settle(); f.park(); f.frame(); f.frame();
  const x = f.x(); f.scroll(180); f.frame(); assert.ok(f.x() >= x);
  f.settle(); assert.ok(f.x() >= 390);
  f.open(); f.frame(); f.park(); f.settle(); assert.ok(f.x() >= 390);
  f.scroll(0); f.settle(); assert.equal(f.api.state, 'docked');
});

test('Adressleistenhöhe und Drehung erhalten Parkentscheidung und Lasche', t => {
  const f = fixture(t); f.scroll(900); f.settle(); f.park(); f.settle();
  const w = f.stage.style.width, h = f.stage.style.height; f.states.length = 0;
  for (const height of [780, 720, 680, 780, 844]) {
    f.resize(390, height); f.settle();
    assert.equal(f.api.state, 'float'); assert.ok(f.x() >= 390);
    assert.equal(f.stage.style.width, w); assert.equal(f.stage.style.height, h);
  }
  assert.deepEqual(f.states, [], 'Höhenänderung darf weder andocken noch WebGL-Größe wechseln');
  f.resize(844, 390); f.settle(); assert.ok(f.x() >= 844); assert.ok(f.tab.classList.contains('on'));
  f.resize(390, 844); f.settle(); assert.ok(f.x() >= 390);
  f.open(); f.settle(); assert.equal(f.x(), 16);
});

test('Scrollereignisse und laufende Feder teilen einen Bildtakt; ruhendes Fenster schreibt keine CSS-Werte', t => {
  const f = fixture(t); f.scroll(900); f.settle(); f.resetCounts();
  for (let i = 0; i < 40; i++) f.scroll(900 + i);
  assert.equal(f.pending, 1); assert.deepEqual(f.counts, { reads: 0, writes: 0, zooms: 0 });
  f.frame(); assert.deepEqual(f.counts, { reads: 1, writes: 0, zooms: 0 });
  f.park(); for (let i = 0; i < 20; i++) f.scroll(1000 + i);
  assert.equal(f.pending, 1); f.resetCounts(); f.frame(); assert.equal(f.counts.reads, 1);
  f.settle();
});

test('Normaler Übergang setzt den Ausschnitt der Tasten beim Schweben zurück und dockt stetig wieder an', t => {
  const f = fixture(t); f.scroll(200); f.settle();
  assert.equal(f.api.state, 'docked'); assert.ok(parseFloat(f.wrap.style.getPropertyValue('--mclip')) > 0);
  f.scroll(300); f.settle(); assert.equal(f.api.state, 'float');
  assert.equal(f.wrap.style.getPropertyValue('--mclip'), '0.0px');
  f.scroll(200); f.settle(); assert.equal(f.api.state, 'docked');
  f.scroll(0); f.settle(); assert.equal(f.wrap.style.clipPath, '');
});

test('Sprung unter die Ausstattung versteckt das Fenster bereits im ersten Bild', t => {
  const f = fixture(t); f.scroll(4200); f.settle();
  assert.ok(f.wrap.classList.contains('away')); assert.equal(f.root.style.getPropertyValue('--float-top'), '0px');
  f.scroll(900); f.settle(); assert.equal(f.wrap.classList.contains('away'), false);
  f.park(); f.settle(); f.scroll(4200); f.settle(); assert.equal(f.tab.classList.contains('on'), false);
  f.scroll(900); f.settle(); assert.ok(f.tab.classList.contains('on')); assert.ok(f.x() >= 390);
});

test('Abgebrochene Griffgeste und reduzierte Bewegung hinterlassen keine laufende Animation', t => {
  const f = fixture(t, { reduced: true }); f.scroll(900); f.settle();
  f.pointer('pointerdown', 190, 80); f.pointer('pointermove', 20, 82); f.pointer('pointercancel', 20, 82); f.settle();
  assert.equal(f.api.state, 'float'); assert.ok(f.x() < 0); assert.ok(f.tab.classList.contains('on'));
  f.open(); f.settle(); assert.equal(f.x(), 16);
  f.park(); f.settle(); f.allowed(false); assert.equal(f.api.state, 'docked');
  f.allowed(true); f.settle(); assert.ok(f.x() >= 390);
});

test('Großansicht und Rückkehr behalten Scrollposition und Parkentscheidung', async t => {
  const f = fixture(t, { reduced: true }); f.scroll(900); f.settle(); f.park(); f.settle();
  const opening = f.api.openFull(); f.frame(); f.frame(); await opening;
  assert.equal(f.api.state, 'full'); assert.ok(f.root.classList.contains('stage-locked'));
  const closing = f.api.closeFull({ viaHistory: true }); f.frame(); f.frame(); await closing;
  assert.equal(scrollY, 900); assert.equal(f.api.state, 'float'); assert.ok(f.x() >= 390);
  assert.equal(f.root.classList.contains('stage-locked'), false); assert.ok(f.tab.classList.contains('on'));
});

test('Rendern ruht bei geparktem und verdecktem Fenster; Öffnen und Rückkehr zur Bühne aktivieren es', t => {
  const f = fixture(t); f.scroll(900); f.settle(); f.park(); f.settle();
  assert.equal(f.visibility.at(-1), false);
  f.scroll(180); f.settle(); assert.deepEqual(f.visibility, [false]);
  f.open(); f.settle(); assert.equal(f.visibility.at(-1), true);
  f.scroll(4200); f.settle(); assert.equal(f.visibility.at(-1), false);
  f.scroll(900); f.settle(); assert.equal(f.visibility.at(-1), true);
  f.park(); f.settle(); f.scroll(0); f.settle(); assert.equal(f.visibility.at(-1), true);
});

test('Fenster bewegt sich bei 15, 30, 60 und 120 Bildern/s nach derselben verstrichenen Zeit gleich weit', t => {
  const f = fixture(t); f.scroll(900); f.settle(); const positions = [];
  for (const fps of [15, 30, 60, 120]) {
    f.open(); f.settle(); f.park();
    for (let i = 0; i < fps * .4; i++) f.frame(1000 / fps);
    positions.push(f.x()); f.settle();
  }
  assert.ok(Math.max(...positions) - Math.min(...positions) < .2, positions.join(', '));
});

test('Zwischenansicht hebt das Parken auch bei teilweise sichtbarem Bühnenplatz nicht auf', t => {
  const f = fixture(t); f.scroll(900); f.settle(); f.park(); f.settle(); f.scroll(180); f.settle();
  f.allowed(false); f.allowed(true); f.settle();
  assert.equal(f.api.state, 'float'); assert.ok(f.x() >= 390); assert.equal(f.visibility.at(-1), false);
  f.scroll(0); f.settle(); f.allowed(false); f.allowed(true); f.settle();
  assert.equal(f.api.state, 'docked'); assert.equal(f.visibility.at(-1), true);
  f.scroll(180); f.settle(); assert.equal(f.api.state, 'docked');
  f.scroll(900); f.settle(); assert.ok(f.x() >= 390);
});
