/* =====================================================================
   Fläche: Wo im Raum ist Platz für Reihen?
   ---------------------------------------------------------------------
   Gerechnet wird in zwei Achsen: a längs der Reihen, q quer dazu (mm ab Raummitte). achse 'x' = Reihen laufen von links nach rechts.
   hindernisse(angaben, achse)       → { A, Q, fest: [Kasten], tueren: [Kasten] }   Kasten = { a0, a1, q0, q1 }
   abschnitte(feld, q, halb, hinten) freie Stücke einer Gasse [[von, bis], …]: Racks und Gang frei von allem, dahinter 900 mm frei von Säulen
   gassen(feld, masse, zahl)         beste Lage für so viele Gassen: [{ q, stuecke: [[von, bis], …] }]
   ===================================================================== */

/** Rand am Ende der Reihen bis zur Wand: Tür mit 1.000 mm Platz davor passt immer */
export const RAND = 1000;
/** Abstand der Reihenenden zu einer Säule. Damit bleibt auch dort ein Weg von 900 mm. In engen Räumen nur 100 mm, dann führt der Weg um das andere Ende */
const RAND_SAEULE = 900;
const RAND_ENG = 100;
export const HINTEN = 1000;
const HINTEN_MIN = 900;
const SCHRITT = 100;

const kasten = o => {
  const w = (o.dreh || 0) * Math.PI / 180;
  const [c, s] = [Math.abs(Math.cos(w)), Math.abs(Math.sin(w))];
  const [b, t] = [(o.breite * c + o.tiefe * s) / 2, (o.breite * s + o.tiefe * c) / 2];
  return { x0: o.x - b, x1: o.x + b, z0: o.z - t, z1: o.z + t };
};
const gedreht = (k, achse) => (achse === 'x' ? { a0: k.x0, a1: k.x1, q0: k.z0, q1: k.z1 } : { a0: k.z0, a1: k.z1, q0: k.x0, q1: k.x1 });

/** Fläche vor einer Raumtür, 1.000 mm tief */
export function vorTuer(t, breite, tiefe) {
  const [b, d, h] = [breite / 2, tiefe / 2, t.breite / 2];
  return [
    { x0: t.pos - h, x1: t.pos + h, z0: -d, z1: -d + 1000 },
    { x0: b - 1000, x1: b, z0: t.pos - h, z1: t.pos + h },
    { x0: t.pos - h, x1: t.pos + h, z0: d - 1000, z1: d },
    { x0: -b, x1: -b + 1000, z0: t.pos - h, z1: t.pos + h },
  ][t.wand];
}

export function hindernisse({ breite, tiefe, saeulen, sperren, tueren }, achse, eng = false) {
  return {
    eng,
    A: (achse === 'x' ? breite : tiefe) / 2,
    Q: (achse === 'x' ? tiefe : breite) / 2,
    fest: [...saeulen, ...sperren].map(o => gedreht(kasten(o), achse)),
    tueren: tueren.map(t => gedreht(vorTuer(t, breite, tiefe), achse)),
  };
}

export function abschnitte(feld, von, bis, { vorn = 0, hinten = 0, anfang = RAND, ende = RAND } = {}) {
  // von, bis = Racks samt Gang quer; vorn und hinten = Streifen, in dem nur nichts Festes stehen darf
  if (von - vorn < -feld.Q - 1 || bis + hinten > feld.Q + 1) return [];
  const saeule = feld.eng ? RAND_ENG : RAND_SAEULE;
  const zu = [];
  for (const k of feld.fest) if (k.q0 < bis + hinten - 1 && k.q1 > von - vorn + 1) zu.push([k.a0 - saeule, k.a1 + saeule]);
  for (const k of feld.tueren) if (k.q0 < bis - 1 && k.q1 > von + 1) zu.push([k.a0, k.a1]);
  zu.sort((a, b) => a[0] - b[0]);
  const aus = [];
  let a = -feld.A + anfang;
  for (const [x0, x1] of zu) {
    if (x0 > a) aus.push([a, Math.min(x0, feld.A - ende)]);
    a = Math.max(a, x1);
  }
  if (a < feld.A - ende) aus.push([a, feld.A - ende]);
  return aus.map(([x, y]) => [Math.ceil(x / 50) * 50, Math.floor(y / 50) * 50]).filter(([x, y]) => y - x >= 800);
}

const laenge = l => l.reduce((s, [x, y]) => s + y - x, 0);

/** tief = Racks und Gang einer Gasse quer, zusammen */
export function gassen(feld, tief, zahl, { einseitig = false } = {}) {
  const halb = tief / 2;
  const breit = 2 * feld.Q;
  const frei = breit - zahl * tief;
  const streifen = { vorn: HINTEN_MIN, hinten: HINTEN_MIN };
  if (frei < (zahl + 1) * HINTEN_MIN) return null;
  // Gleichmäßig: Gänge hinter den Reihen alle gleich breit. Bleibt viel übrig, rücken die Reihen zusammen, damit eine Seite für später frei ist
  const gang = Math.min(frei / (zahl + 1), einseitig || frei / (zahl + 1) > 2400 ? 1400 : 1e9);
  const rest = frei - (zahl + 1) * gang;
  const start = -feld.Q + (einseitig ? 0 : rest / 2) + gang + halb;
  const auf = v => Math.round(v / 50) * 50;
  const gleich = Array.from({ length: zahl }, (_, i) => auf(start + i * (tief + gang)));
  const lage = l => l.map(q => ({ q, stuecke: abschnitte(feld, q - halb, q + halb, streifen) }));
  const eben = lage(gleich);
  if (!feld.fest.length && eben.every(g => g.stuecke.length)) return eben;
  // Mit Säulen: beste Lage über alle Stellen im Raster suchen, möglichst nah an der gleichmäßigen Teilung
  const orte = [];
  for (let q = -feld.Q + HINTEN_MIN + halb; q <= feld.Q - HINTEN_MIN - halb + 1; q += SCHRITT) {
    const ort = Math.round(q / 50) * 50;
    const stuecke = abschnitte(feld, ort - halb, ort + halb, streifen);
    orte.push({ q: ort, stuecke, wert: laenge(stuecke) - 700 * (stuecke.length - 1) });
  }
  let stand = orte.map((o, i) => ({ wert: o.stuecke.length ? o.wert - Math.abs(o.q - gleich[0]) * 0.05 : -1e9, vor: null, i }));
  for (let k = 1; k < zahl; k++) {
    const neu = [];
    let best = null;
    let j = 0;
    for (let i = 0; i < orte.length; i++) {
      while (j < i && orte[j].q <= orte[i].q - tief - HINTEN + 1) {
        if (!best || stand[j].wert > best.wert) best = stand[j];
        j++;
      }
      neu.push({ wert: best && orte[i].stuecke.length ? best.wert + orte[i].wert - Math.abs(orte[i].q - gleich[k]) * 0.05 : -1e9, vor: best, i });
    }
    stand = neu;
  }
  let ende = stand.reduce((a, b) => (b.wert > a.wert ? b : a), { wert: -1e8 });
  if (ende.wert <= -1e8) return eben.some(g => g.stuecke.length) ? eben.filter(g => g.stuecke.length) : null;
  const aus = [];
  for (; ende; ende = ende.vor) aus.unshift({ q: orte[ende.i].q, stuecke: orte[ende.i].stuecke });
  return aus;
}

/** Lage einer einzelnen Reihe: Rücken zur Wand mit Gang dahinter, davor freier Platz. seite -1 = Rücken bei q0, 1 = Rücken bei q1 */
export function einzelreihe(feld, tiefe, vorn) {
  let best = null;
  for (const seite of [-1, 1]) {
    for (let q = -feld.Q + HINTEN_MIN + tiefe / 2; q <= feld.Q - vorn - tiefe / 2 + 1; q += SCHRITT) {
      const mitte = seite < 0 ? q : -q;
      const [von, bis] = [mitte - tiefe / 2, mitte + tiefe / 2];
      const quer = seite < 0 ? { vorn: HINTEN_MIN, hinten: vorn } : { vorn, hinten: HINTEN_MIN };
      // In engen Räumen darf die Reihe an einem Ende bis an die Wand reichen, der Weg nach hinten führt um das andere
      const raender = feld.eng ? [{ anfang: RAND_ENG }, { ende: RAND_ENG }, {}] : [{}];
      const stuecke = raender.flatMap(r => abschnitte(feld, von, bis, { ...quer, ...r }));
      const lang = stuecke.sort((a, b) => b[1] - b[0] - a[1] + a[0])[0];
      if (!lang) continue;
      const wert = lang[1] - lang[0] - 0.05 * Math.abs(q + feld.Q - HINTEN - tiefe / 2) - (seite > 0 ? 1 : 0);
      if (!best || wert > best.wert) best = { q: Math.round(mitte / 50) * 50, stueck: lang, seite, wert };
    }
  }
  return best;
}
