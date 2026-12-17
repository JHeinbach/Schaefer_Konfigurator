/* =====================================================================
   Konfigurator – 3D-Ansicht auf dem Telefon und in schmalen Fenstern
   ---------------------------------------------------------------------
   Die 3D-Ansicht steht fest oben unter der Kopfleiste (CSS, position: sticky), darunter scrollen die Seiten.
   Der Knopf „Vollbild“ zeigt sie groß über der ganzen Seite; „Zur Auswahl“ oder Zurück im Browser schließt sie wieder.
   Zustände: angedockt · gross. Der Platzhalter (.stage-slot) hält die Höhe, die Seite springt nicht.
   Inhalt
     1. Zustand wechseln  2. Großansicht und Verlauf
   ===================================================================== */
// Aufgerufen von: app/konfigurator/app.js (createFenster). Bewegungskurve des Übergangs (CSS cubic-bezier, schnell an, weich aus).
const EASE = 'cubic-bezier(.22,.8,.24,1)';

/**
 * @param {{ wrap: HTMLElement, spalte: HTMLElement, schliessen: HTMLElement, erlaubt: () => boolean, onWechsel?: (zustand: string) => void }} o
 */
export function createFenster({ wrap, spalte, schliessen, erlaubt, onWechsel = () => {} }) {
  // 759 px: gleiche Grenze wie @media (max-width: 759px) in konfigurator-mobil.css; bei Änderung beide anpassen
  const mq = matchMedia('(max-width: 759px)')   // ab Tablet stehen 3D-Ansicht und Auswahl nebeneinander
    , ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let zustand = 'angedockt';

  /* ---------- 1. Zustand wechseln ---------- */
  function setzen(neu) {
    if (neu === zustand) return;
    const vorher = wrap.getBoundingClientRect(), gross = neu === 'gross';
    if (gross) spalte.style.setProperty('--slot-h', wrap.offsetHeight + 'px');
    zustand = neu;
    spalte.classList.toggle('frei', gross);
    wrap.classList.toggle('stage-full', gross);
    document.documentElement.classList.toggle('stage-locked', gross);
    schliessen.hidden = !gross;
    onWechsel(neu);
    if (!ruhig()) {
      // weicher Übergang von der alten zur neuen Lage
      const n = wrap.getBoundingClientRect();
      // Übergang 300 ms (duration im animate()-Aufruf); bei „Bewegung reduzieren“ entfällt er
      if (n.width && vorher.width) wrap.animate([{ transformOrigin: '0 0', transform: `translate(${vorher.left - n.left}px, ${vorher.top - n.top}px) scale(${vorher.width / n.width}, ${vorher.height / n.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 300, easing: EASE });
    }
  }

  /* ---------- 2. Großansicht und Verlauf ---------- */
  function gross() { if (zustand === 'gross') return; setzen('gross'); try { history.pushState({ ...(history.state || {}), gross: true }, ''); } catch { /* ohne Verlauf */ } }
  // Großansicht schließen; vom Verlauf (Zurück im Browser) oder per Knopf (dann über history.back())
  function klein(vomVerlauf = false) { if (zustand !== 'gross') return; if (!vomVerlauf && history.state?.gross) { history.back(); return; } setzen('angedockt'); }
  schliessen.addEventListener('click', () => klein());
  addEventListener('popstate', () => klein(true));
  mq.addEventListener('change', () => { if (zustand === 'gross' && !mq.matches) klein(); });
  return {
    get state() { return zustand; }, get enabled() { return mq.matches; },
    toggleFull() { zustand === 'gross' ? klein() : gross(); },
    /** Höhe, die die 3D-Ansicht oben verdeckt (für Sprünge zu einem Schritt); nur wenn sie per CSS oben klebt */
    get hoehe() { return mq.matches && erlaubt() && getComputedStyle(spalte).position === 'sticky' ? spalte.offsetHeight : 0; },
  };
}
