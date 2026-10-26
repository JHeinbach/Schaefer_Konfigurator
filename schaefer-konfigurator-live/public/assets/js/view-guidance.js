/* =====================================================================
   ANSICHTSFÜHRUNG – passende Details und sichtbare Abschnitte
   Inhalt: Merkmalsansicht, stabile Wahl am Lesefokus, Rückfall je Baukasten.
   ===================================================================== */
export function featureView(ch, shots = {}, fallback = 'hero') {
  const text = `${ch?.id || ''} ${ch?.name || ''}`;
  const detail = pattern => Object.keys(shots).find(id => pattern.test(`${id} ${shots[id].label || ''}`));
  if (/verschluss|schloss|lock|riegel/i.test(text)) return detail(/verschluss|schloss|griff|lock|v-detail/i) || 'front';
  if (/bank|unterbau|fuß|fuss|sockel|base/i.test(text)) return detail(/sitzbank|v-bank/i) || 'side';
  if (/innen|boden|böden|stange|haken|fach|schubl/i.test(text)) return shots.open ? 'open' : fallback;
  if (/tür|tuer|front|lüft|lueft/i.test(text)) return 'front';
  if (/farb|color|abteil|breite|höhe|hoehe|maß|mass/i.test(text)) return 'hero';
  return shots[fallback] ? fallback : 'hero';
}
export function focusSection(rects, focus) {
  const visible = rects.filter(r => r.bottom > focus && r.top < focus + 160);
  return visible.find(r => r.top <= focus) || visible[0] || null;
}

// Ein Bereich führt einmal. Eigene Drehung/Zoom bleiben bis zum nächsten Bereich bestehen.
export function createViewFollower({ isReady, isActive, show, defer = setTimeout, clear = clearTimeout }) {
  let timer = null, generation = 0, section = null, userControlled = false;
  function cancel() { clear(timer); timer = null; ++generation; }
  return {
    cancel,
    manual(context) { cancel(); if (context) section = context; userControlled = true; },
    reset() { cancel(); section = null; userControlled = false; },
    get userControlled() { return userControlled; },
    get section() { return section; },
    suggest(id, opts = {}) {
      const next = opts.section || id;
      if (next === section && !opts.force) return;
      cancel(); section = next; userControlled = false;
      const token = generation;
      function attempt() {
        if (token !== generation || !isActive()) return;
        if (!isReady()) { timer = defer(attempt, 100); return; }
        timer = null; show(id, opts);
      }
      attempt();
    },
  };
}

// Derselbe Lesefokus für beide Produktwelten; keine Kamerafahrt durch Formular-Neuzeichnen.
export function observeViewSections({ root, focus, active, select, blocked = () => false, win = window }) {
  let raf = 0, timer = null, holdUntil = 0, last = null;
  const rect = el => { const r = el.getBoundingClientRect(); return { el, top: r.top, bottom: r.bottom }; };
  function update() {
    raf = 0;
    if (!active() || blocked()) return;
    if (performance.now() < holdUntil) { clearTimeout(timer); timer = setTimeout(schedule, Math.max(16, holdUntil - performance.now())); return; }
    const context = current(); if (!context) return;
    const { sec, feature } = context, key = feature || sec;
    if (key === last) return;
    last = key; select(sec, feature);
  }
  function current() {
    const host = root(); if (!host) return null;
    const y = focus(), category = focusSection([...host.querySelectorAll('.cat')].filter(el => !el.hidden).map(rect), y);
    if (!category) return null;
    const group = focusSection([...category.el.querySelectorAll('.grp')].filter(el => el.getBoundingClientRect().height > 0).map(rect), y);
    return { sec: category.el.dataset.sec, feature: group?.el.dataset.grp || '' };
  }
  function schedule() { if (!raf) raf = win.requestAnimationFrame(update); }
  const scroll = e => { if (e.target instanceof Element && e.target.closest('#stageWrap, #views, .modal, .flyout, .isheet')) return; schedule(); };
  win.addEventListener('scroll', scroll, { passive: true, capture: true });
  win.addEventListener('resize', schedule, { passive: true });
  return {
    current, observe() {},
    reset() { last = null; },
    hold(ms) { holdUntil = performance.now() + ms; clearTimeout(timer); timer = setTimeout(schedule, ms + 20); },
    manual(ms) { holdUntil = performance.now() + ms; },
    dispose() { clearTimeout(timer); win.cancelAnimationFrame(raf); win.removeEventListener('scroll', scroll, true); win.removeEventListener('resize', schedule); },
  };
}

// Technische Rack-Merkmale verwenden dieselbe Ansichtsführung mit ihren eigenen Ansichten.
export function rackFeatureView(feature, fallback = 'hero', state = {}) {
  if (/lock|zutritt/.test(feature)) return 'handle';
  if (/roof|dach/.test(feature)) return 'top';
  if (/doorRear/.test(feature)) return 'rear';
  if (/door|colo/.test(feature)) return 'front';
  if (/base/.test(feature)) return 'base';
  if (/pdu|power/.test(feature)) return 'rearOpen';
  if (/cool|Cool|climate|backCoolerIVU/.test(feature)) return state.cooling === 'backCooler' ? 'rear' : /^roof/.test(state.cooling) ? 'top' : 'side';
  if (/rms|sensors|fire/.test(feature)) return 'open';
  if (/frontSpace|planes/.test(feature)) return 'macro';
  if (/sides/.test(feature)) return 'side';
  if (/device|fit|accessor|rail|cable/.test(feature)) return 'open';
  return fallback;
}

// Anzeigenamen der Rack-Gruppen und Auswahlfelder bezeichnen denselben Arbeitsbereich.
export function rackSectionKey(feature, fallback = '') {
  return ({ Produkt: 'product', Ausführung: 'ntVariant', Breite: 'width', Höhe: 'he', Höheneinheiten: 'he', Tiefe: 'depth', Farbe: 'color', '19"-Ebene': 'frontSpace', '19"-Ebenen': 'planes', Schließsystem: 'lock', Monitoring: 'rms', Sensoren: 'sensors', Brandschutz: 'fire', Dach: 'roof', Türen: 'doorFront', Fronttür: 'doorFront', Rücktür: 'doorStyle', Türteilung: 'doorStyle', Abteile: 'compartments', Unterbau: 'base', Aufstellung: 'base', Seitenwände: 'sides', Belüftung: 'cooling', 'Sockel / Füße': 'base', Kühlkonzept: 'cooling', Klimatisierung: 'cooling', 'SideCooler-Modell': 'sideCooler', 'Inside Ventilation-Unit': 'backCoolerIVU', 'PDU-Klasse': 'pdu', Einspeisung: 'pdu', Modell: 'pdu', Gangeinhausung: 'containment', Gangtüren: 'aisleDoor', 'Anzahl und Anordnung': 'racksPerRow' })[feature] || feature || fallback;
}
