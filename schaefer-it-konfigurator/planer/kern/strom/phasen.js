/* =====================================================================
   Phasen: Schieflast, Neutralleiter und Ausgleich auf L1, L2 und L3
   ---------------------------------------------------------------------
   gedreht(strom, d)                 Phasenströme nach Drehung der Phasenfolge um d (L1 → L2 → L3, Drehrichtung bleibt)
   schieflast([a, b, c])             (größter − Mittel) / Mittel in %
   neutralleiter([a, b, c])          A, gleiche Phasenlage aller Lasten
   phasenAusgleichen(verbraucher, jetzt) → { phasen, vorher, nachher, besser }
   ===================================================================== */
export const gedreht = (l, d = 0) => [l[(3 - d) % 3], l[(4 - d) % 3], l[(5 - d) % 3]];
export const schieflast = l => { const m = (l[0] + l[1] + l[2]) / 3; return m > 0.01 ? (Math.max(...l) - m) / m * 100 : 0; };
export const neutralleiter = ([a, b, c]) => Math.sqrt(Math.max(0, a * a + b * b + c * c - a * b - b * c - a * c));
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Güte: zuerst der größte Strom, dann die Streuung */
const guete = l => Math.max(...l) + 1e-3 * neutralleiter(l);

/** Größte Verbraucher zuerst setzen, danach einzeln und paarweise verbessern. Gruppen: IT und Kühlung getrennt, denn sie hängen an verschiedenen Verteilungen */
export function phasenAusgleichen(verbraucher, jetzt = {}) {
  const phasen = {};
  const gruppen = [verbraucher.filter(v => v.art === 'rack' || v.art === 'kuehler'), verbraucher.filter(v => v.art !== 'rack' && v.art !== 'kuehler')];
  const wert = wahl => { const s = gruppen[0].reduce((a, v) => plus(a, gedreht(v.strom, wahl[v.id] || 0)), [0, 0, 0]); return schieflast(s); };
  const vorher = wert(jetzt);
  for (const g of gruppen) {
    const l = g.filter(v => v.strom[0] !== v.strom[1] || v.strom[1] !== v.strom[2]).sort((a, b) => neutralleiter(b.strom) - neutralleiter(a.strom));
    let s = [0, 0, 0];
    for (const v of l) {
      const beste = [0, 1, 2].map(d => [guete(plus(s, gedreht(v.strom, d))), d]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][1];
      phasen[v.id] = beste;
      s = plus(s, gedreht(v.strom, beste));
    }
    for (let runde = 0; runde < 30; runde++) {
      let besser = false;
      for (const v of l) {
        const ohne = minus(s, gedreht(v.strom, phasen[v.id]));
        for (const d of [0, 1, 2]) {
          const neu = plus(ohne, gedreht(v.strom, d));
          if (guete(neu) < guete(s) - 1e-6) { s = neu; phasen[v.id] = d; besser = true; }
        }
      }
      for (let i = 0; i < l.length && l.length <= 80; i++) for (let j = i + 1; j < l.length; j++) {
        const [a, b] = [l[i], l[j]];
        const ohne = minus(minus(s, gedreht(a.strom, phasen[a.id])), gedreht(b.strom, phasen[b.id]));
        for (const d of [0, 1, 2]) for (const e of [0, 1, 2]) {
          const neu = plus(plus(ohne, gedreht(a.strom, d)), gedreht(b.strom, e));
          if (guete(neu) < guete(s) - 1e-6) { s = neu; phasen[a.id] = d; phasen[b.id] = e; besser = true; }
        }
      }
      if (!besser) break;
    }
  }
  const aus = Object.fromEntries(Object.entries(phasen).filter(([, d]) => d));
  const nachher = wert(aus);
  return { phasen: aus, vorher, nachher, besser: nachher < vorher - 0.5 };
}
