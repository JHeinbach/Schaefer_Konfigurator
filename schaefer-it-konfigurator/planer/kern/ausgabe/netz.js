/* =====================================================================
   Dreiecksnetze für GLB und USDZ kleiner machen, ohne Maße zu ändern
   ---------------------------------------------------------------------
   netzSparen({ position, normal, uv, index }, { klein })  → { position, normal, uv, index }
     Gleiche Punkte werden zusammengelegt. klein (m): zusammenhängende Teile, die in jeder Richtung kleiner sind, entfallen (Schrauben, Käfigmuttern).
     Bleibt nichts übrig: null
   lochkachel({ form, loch, teilung })  kleinste Kachel eines versetzten Lochbilds in mm: { breite, hoehe, loecher: [[x, y]], form, loch }
   ===================================================================== */

/** Gleiche Zeilen finden: werte je Punkt als ganze Zahlen (schritt breit) → [Nummer je Punkt, Anzahl] */
function gleiche(werte, schritt) {
  const n = werte.length / schritt;
  const nummer = new Uint32Array(n);
  let platz = 16;
  while (platz < n * 2) platz *= 2;
  const tafel = new Int32Array(platz).fill(-1);
  const erster = new Uint32Array(n);
  let zahl = 0;
  for (let i = 0; i < n; i++) {
    let h = 0;
    for (let j = 0; j < schritt; j++) h = Math.imul(h ^ werte[i * schritt + j], 0x9E3779B1) ^ (h >>> 15);
    let k = (h ^ (h >>> 13)) & (platz - 1);
    for (;;) {
      const da = tafel[k];
      if (da < 0) {
        tafel[k] = zahl;
        erster[zahl] = i;
        nummer[i] = zahl++;
        break;
      }
      const a = erster[da] * schritt;
      let gleich = true;
      for (let j = 0; j < schritt; j++) if (werte[a + j] !== werte[i * schritt + j]) { gleich = false; break; }
      if (gleich) { nummer[i] = da; break; }
      k = (k + 1) & (platz - 1);
    }
  }
  return [nummer, erster.subarray(0, zahl)];
}

/** Dreiecke behalten, deren zusammenhängendes Teil in einer Richtung mindestens klein misst */
function grosseTeile(position, index, klein) {
  const lage = new Int32Array(position.length);
  for (let i = 0; i < lage.length; i++) lage[i] = Math.round(position[i] * 1e5);
  const [punkt, erster] = gleiche(lage, 3);
  const eltern = Uint32Array.from({ length: erster.length }, (_, i) => i);
  const wurzel = i => {
    while (eltern[i] !== i) i = eltern[i] = eltern[eltern[i]];
    return i;
  };
  for (let i = 0; i < index.length; i += 3) {
    const a = wurzel(punkt[index[i]]);
    eltern[wurzel(punkt[index[i + 1]])] = a;
    eltern[wurzel(punkt[index[i + 2]])] = a;
  }
  const kasten = new Float32Array(erster.length * 6);
  for (let i = 0; i < kasten.length; i++) kasten[i] = i % 6 < 3 ? Infinity : -Infinity;
  erster.forEach((e, i) => {
    const w = wurzel(i) * 6;
    for (let j = 0; j < 3; j++) {
      const v = position[e * 3 + j];
      if (v < kasten[w + j]) kasten[w + j] = v;
      if (v > kasten[w + 3 + j]) kasten[w + 3 + j] = v;
    }
  });
  const gross = i => {
    const w = wurzel(punkt[i]) * 6;
    return Math.max(kasten[w + 3] - kasten[w], kasten[w + 4] - kasten[w + 1], kasten[w + 5] - kasten[w + 2]) >= klein;
  };
  const aus = [];
  for (let i = 0; i < index.length; i += 3) if (gross(index[i])) aus.push(index[i], index[i + 1], index[i + 2]);
  return aus.length === index.length ? index : Uint32Array.from(aus);
}

export function netzSparen({ position, normal, uv, index }, { klein = 0 } = {}) {
  let I = index || Uint32Array.from({ length: position.length / 3 }, (_, i) => i);
  if (klein > 0) I = grosseTeile(position, I, klein);
  if (!I.length) return null;
  // Lage auf 1/100 mm, Normalen auf 1/500, Bildlage auf 1/10000 gleich
  const n = position.length / 3;
  const schritt = 6 + (uv ? 2 : 0);
  const werte = new Int32Array(n * schritt);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) {
      werte[i * schritt + j] = Math.round(position[i * 3 + j] * 1e5);
      werte[i * schritt + 3 + j] = Math.round(normal[i * 3 + j] * 500);
    }
    if (uv) for (let j = 0; j < 2; j++) werte[i * schritt + 6 + j] = Math.round(uv[i * 2 + j] * 1e4);
  }
  const [punkt, erster] = gleiche(werte, schritt);
  const neu = new Int32Array(erster.length).fill(-1);
  const gebraucht = [];
  const J = new Uint32Array(I.length);
  let k = 0;
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [punkt[I[i]], punkt[I[i + 1]], punkt[I[i + 2]]];
    if (a === b || b === c || a === c) continue;
    for (const q of [a, b, c]) {
      if (neu[q] < 0) { neu[q] = gebraucht.length; gebraucht.push(erster[q]); }
      J[k++] = neu[q];
    }
  }
  if (!k) return null;
  const holen = (quelle, breit) => {
    const aus = new Float32Array(gebraucht.length * breit);
    gebraucht.forEach((q, i) => { for (let j = 0; j < breit; j++) aus[i * breit + j] = quelle[q * breit + j]; });
    return aus;
  };
  return { position: holen(position, 3), normal: holen(normal, 3), uv: uv ? holen(uv, 2) : null, index: J.slice(0, k) };
}

export function lochkachel({ form = 'sechseck', loch, teilung }) {
  const breite = teilung * Math.sqrt(3);
  // Ein Loch in der Mitte, ein Viertel an jeder Ecke: so geht das Bild an allen Rändern weiter
  return { breite, hoehe: teilung, form, loch, loecher: [[0, 0], [-breite / 2, -teilung / 2], [breite / 2, -teilung / 2], [-breite / 2, teilung / 2], [breite / 2, teilung / 2]] };
}
