/* =====================================================================
   Konfigurator – schwebendes 3D-Fenster (Telefon und schmale Fenster)
   ---------------------------------------------------------------------
   Telefon: Die 3D-Ansicht steht fest oben unter der Kopfleiste (FEST_OBEN, CSS sticky), darunter scrollen die Seiten; Großansicht per Knopf.
   Mit FEST_OBEN = false scrollt die 3D-Ansicht aus dem Bild und löst sich dann als kleines Fenster mit leichtem Schatten
   (eingebaut, derzeit abgeschaltet). Links: Pfeil legt das Fenster an den linken Rand (Lasche holt es zurück).
   Rechts: groß anzeigen. Griff: verschieben.
   Zustände: angedockt · schwebt · geparkt · gross. Der Platzhalter hält die Höhe, die Seite springt nicht.
   Inhalt
     1. Maße  2. Zustände und Übergänge  3. Griff, Pfeil, Lasche, Großansicht  4. Scrollen und Größe
   ===================================================================== */
const ABSTAND = 10, EASE = 'cubic-bezier(.22,.8,.24,1)';
/** Auf dem Telefon bleibt die 3D-Ansicht fest oben (wie in einer App), statt beim Scrollen als Fenster zu schweben */
const FEST_OBEN = true;

/**
 * @param {{ wrap: HTMLElement, spalte: HTMLElement, slot: HTMLElement, kopf: HTMLElement, ctl: HTMLElement, lasche: HTMLElement, schliessen: HTMLElement,
 *   erlaubt: () => boolean, onWechsel?: (zustand: string) => void }} o
 */
export function createFenster({ wrap, spalte, slot, kopf, ctl, lasche, schliessen, erlaubt, onWechsel = () => {} }) {
  const mq = matchMedia('(max-width: 759px)')   // ab Tablet stehen 3D-Ansicht und Auswahl nebeneinander
    , ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let zustand = 'angedockt', kante = 'oben', vorGross = 'angedockt';

  /* ---------- 1. Maße ---------- */
  const oben = () => kopf.getBoundingClientRect().bottom;
  function mass() {
    const rand = parseFloat(getComputedStyle(spalte.parentElement).paddingLeft) || 16, platz = innerWidth - 2 * rand;
    const flach = innerHeight < 500, w = flach ? Math.min(260, platz * 0.4) : platz, h = flach ? Math.min(170, innerHeight * 0.48) : Math.round(Math.max(150, Math.min(300, w * 0.56, innerHeight * 0.3)));
    const y = kante === 'oben' ? oben() + ABSTAND : innerHeight - h - 84;
    return { w: Math.round(w), h: Math.round(h), x: Math.round(innerWidth - rand - w), y: Math.round(y) };
  }
  function legen() { const m = mass(); wrap.style.setProperty('--fw', m.w + 'px'); wrap.style.setProperty('--fh', m.h + 'px'); wrap.style.setProperty('--fx', m.x + 'px'); wrap.style.setProperty('--fy', m.y + 'px'); document.documentElement.style.setProperty('--fenster', (zustand === 'schwebt' && kante === 'oben' ? m.h + ABSTAND : 0) + 'px'); }

  /* ---------- 2. Zustände ---------- */
  function setzen(neu, { animiert = true } = {}) {
    if (neu === zustand) return;
    const vorher = wrap.getBoundingClientRect(), alt = zustand;
    if (alt === 'angedockt') spalte.style.setProperty('--slot-h', wrap.offsetHeight + 'px');
    zustand = neu;
    const frei = neu !== 'angedockt';
    spalte.classList.toggle('schwebt', frei);
    wrap.classList.toggle('schwebt', neu === 'schwebt' || neu === 'geparkt');
    wrap.classList.toggle('geparkt', neu === 'geparkt');
    wrap.classList.toggle('stage-full', neu === 'gross');
    document.documentElement.classList.toggle('stage-locked', neu === 'gross');
    schliessen.hidden = neu !== 'gross';
    lasche.classList.toggle('an', neu === 'geparkt');
    legen();
    onWechsel(neu);
    if (animiert && !ruhig() && neu !== 'geparkt' && alt !== 'geparkt') {
      // weicher Übergang von der alten zur neuen Lage
      const n = wrap.getBoundingClientRect();
      if (n.width && vorher.width) wrap.animate([{ transformOrigin: '0 0', transform: `translate(${vorher.left - n.left}px, ${vorher.top - n.top}px) scale(${vorher.width / n.width}, ${vorher.height / n.height})`, opacity: neu === 'schwebt' ? 0.4 : 1 }, { transformOrigin: '0 0', transform: 'none', opacity: 1 }], { duration: 300, easing: EASE });
    }
  }
  function pruefen() {
    if (zustand === 'gross') return;
    // Telefon: die 3D-Ansicht steht fest oben (CSS, position: sticky) – sie löst sich nicht mehr als kleines Fenster
    if (!mq.matches || !erlaubt() || FEST_OBEN) { if (zustand !== 'angedockt') setzen('angedockt', { animiert: false }); wrap.classList.remove('weg'); return; }
    const r = (zustand === 'angedockt' ? wrap : slot).getBoundingClientRect(), o = oben();
    if (zustand === 'angedockt' && r.bottom < o + r.height * 0.34) setzen('schwebt');
    // Am Ende der Auswahl (Fußzeile) tritt das Fenster zurück
    const ende = spalte.parentElement.getBoundingClientRect().bottom;
    wrap.classList.toggle('weg', zustand === 'schwebt' && ende < (kante === 'oben' ? mass().y + mass().h + 20 : innerHeight - 60));
    if (zustand === 'angedockt') return;
    if (r.bottom > o + r.height * 0.56) { kante = 'oben'; setzen('angedockt'); }
  }

  /* ---------- 3. Bedienung ---------- */
  ctl.querySelector('[data-fenster="parken"]').addEventListener('click', e => { e.stopPropagation(); setzen('geparkt'); });
  ctl.querySelector('[data-fenster="gross"]').addEventListener('click', e => { e.stopPropagation(); gross(); });
  lasche.addEventListener('click', () => setzen('schwebt'));
  function gross() { if (zustand === 'gross') return; vorGross = zustand === 'geparkt' ? 'schwebt' : zustand; setzen('gross'); try { history.pushState({ ...(history.state || {}), gross: true }, ''); } catch { /* ohne Verlauf */ } }
  function klein(vomVerlauf = false) { if (zustand !== 'gross') return; if (!vomVerlauf && history.state?.gross) { history.back(); return; } setzen(vorGross); pruefen(); }
  schliessen.addEventListener('click', () => klein());
  addEventListener('popstate', () => klein(true));
  const griff = ctl.querySelector('[data-fenster="griff"]');
  let zug = null;
  griff.addEventListener('pointerdown', e => { zug = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; griff.setPointerCapture(e.pointerId); wrap.classList.add('zieht'); });
  griff.addEventListener('pointermove', e => { if (!zug) return; zug.dx = e.clientX - zug.x; zug.dy = e.clientY - zug.y; wrap.style.translate = `${zug.dx}px ${zug.dy}px`; });
  const los = () => {
    if (!zug) return;
    const { dx, dy } = zug, r = wrap.getBoundingClientRect(); zug = null; wrap.classList.remove('zieht');
    const altM = mass();
    if (dx < -Math.min(110, r.width * 0.3)) { wrap.style.translate = ''; setzen('geparkt'); return; }
    kante = r.top + r.height / 2 < innerHeight / 2 ? 'oben' : 'unten';
    legen(); wrap.style.translate = '';
    const m = mass();
    if (!ruhig()) wrap.animate([{ translate: `${dx}px ${dy + altM.y - m.y}px` }, { translate: '0 0' }], { duration: 280, easing: EASE });
  };
  griff.addEventListener('pointerup', los); griff.addEventListener('pointercancel', los);

  /* ---------- 4. Scrollen und Größe ---------- */
  let wartet = false;
  addEventListener('scroll', () => { if (wartet) return; wartet = true; requestAnimationFrame(() => { wartet = false; pruefen(); }); }, { passive: true });
  addEventListener('resize', () => { if (zustand === 'schwebt') legen(); pruefen(); }, { passive: true });
  mq.addEventListener('change', () => { if (zustand === 'gross' && !mq.matches) klein(); pruefen(); });
  return {
    get state() { return zustand; }, get enabled() { return mq.matches; }, check: pruefen,
    toggleFull() { zustand === 'gross' ? klein() : gross(); },
    /** Höhe, die das Fenster oben verdecken wird (für Sprünge zu einem Schritt) */
    get hoehe() { if (!mq.matches || !erlaubt()) return 0; return FEST_OBEN ? (getComputedStyle(spalte).position === 'sticky' ? spalte.offsetHeight : 0) : zustand !== 'geparkt' && kante === 'oben' ? mass().h + ABSTAND : 0; },
  };
}
