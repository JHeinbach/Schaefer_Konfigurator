/* =====================================================================
   Merken: Ergebnisse behalten, solange die Eingaben dieselben Objekte sind
   ---------------------------------------------------------------------
   Befehle lassen unveränderte Teile des Projekts unangetastet (teilen() in befehle.js). Deshalb genügt der Vergleich mit ===.
   merken(fn, n)         je erstem Argument (Objekt) das letzte Ergebnis. Von den übrigen Argumenten werden die ersten n mitverglichen (ohne n alle);
                         was danach kommt, wird nur durchgereicht (z. B. das Projekt, das sich mit jedem Befehl ändert)
   merkenLetztes(fn)     nur der letzte Aufruf, für beliebige Argumente
   ===================================================================== */
const gleich = (a, b) => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));

export function merken(fn, n = Infinity) {
  const speicher = new WeakMap();
  return (erstes, ...rest) => {
    const alt = speicher.get(erstes);
    const vergleich = rest.slice(0, n);
    if (alt && gleich(alt.rest, vergleich)) return alt.wert;
    const wert = fn(erstes, ...rest);
    speicher.set(erstes, { rest: vergleich, wert });
    return wert;
  };
}

export function merkenLetztes(fn) {
  let alt = null;
  return (...args) => {
    if (alt && gleich(alt.args, args)) return alt.wert;
    alt = { args, wert: fn(...args) };
    return alt.wert;
  };
}
