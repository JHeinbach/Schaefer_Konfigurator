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

// Bewusste Eingaben werden kurz abgewartet; ein Kamerawunsch geht dabei nicht verloren.
export function createViewFollower({ isReady, isActive, show, defer = setTimeout, clear = clearTimeout }) {
  let timer = null, generation = 0;
  function cancel() { clear(timer); timer = null; ++generation; }
  return {
    cancel,
    suggest(id, opts) {
      cancel(); const token = generation;
      function attempt() {
        if (token !== generation || !isActive()) return;
        if (!isReady()) { timer = defer(attempt, 100); return; }
        timer = null; show(id, opts);
      }
      attempt();
    },
  };
}
