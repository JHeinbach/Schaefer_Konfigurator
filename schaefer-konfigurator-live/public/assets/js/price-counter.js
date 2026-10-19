/* =====================================================================
   Preiszähler – kurze, unterbrechbare Bewegung der reinen Anzeige
   Inhalt
     1. Ganze Cent als Anzeigeziel; vorhandene Preisberechnung bleibt unberührt
     2. Schnelle Folgeänderungen setzen beim gerade sichtbaren Betrag an
     3. Reduzierte Bewegung, fehlende Preise und versteckte Seiten sofort beenden
   ===================================================================== */
export function createPriceCounter({ render, announce = () => {}, reduced = () => false, now = () => performance.now(), requestFrame = fn => requestAnimationFrame(fn), cancelFrame = id => cancelAnimationFrame(id) }) {
  let value = null, target, painted = false, frame = null, from = 0, started = 0, duration = 0;
  function cancel() { if (frame !== null) cancelFrame(frame); frame = null; }
  function paint(next) { if (!painted || value !== next) { painted = true; value = next; render(next); } }
  function finish() { cancel(); paint(target); }
  function tick(time) {
    frame = null;
    if (reduced()) { finish(); return; }
    const t = Math.max(0, Math.min(1, (time - started) / duration));
    paint(t === 1 ? target : Math.round(from + (target - from) * (1 - Math.pow(1 - t, 3))));
    if (t < 1) frame = requestFrame(tick);
  }
  return {
    set(next) {
      next = Number.isSafeInteger(next) && next >= 0 ? next : null;
      if (next === target) return;
      cancel(); target = next; announce(next, value);
      if (next === null || reduced()) { paint(next); return; }
      from = value ?? 0; started = now();
      duration = value === null ? 720 : Math.min(620, 420 + Math.abs(next - from) / 600);
      if (from === next) { paint(next); return; }
      paint(from); frame = requestFrame(tick);
    },
    finish,
    get value() { return value; },
    get target() { return target; },
  };
}
