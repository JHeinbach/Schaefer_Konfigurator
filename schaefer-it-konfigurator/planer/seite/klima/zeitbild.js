/* =====================================================================
   Zeitbild: Bild zu einem beliebigen Zeitpunkt des Ausfalls
   ---------------------------------------------------------------------
   bildBei(bilder, t) → { t, raster, linien, racks }
   Gerechnet ist alle 10 s ein Bild. Dazwischen werden Temperatur, Geschwindigkeit und Eintritte linear gemischt, die Strömungsbahnen
   bleiben die letzten gerechneten. Ohne DOM, damit es sich testen lässt.
   ===================================================================== */
const mischen = (a, b, f) => {
  const l = new Float32Array(a.length);
  for (let i = 0; i < l.length; i++) l[i] = a[i] + (b[i] - a[i]) * f;
  return l;
};

export function bildBei(bilder, t) {
  let i = 0;
  while (i < bilder.length - 1 && bilder[i + 1].t <= t) i++;
  let q = i;
  while (q > 0 && !bilder[q].linien) q--;
  const { linien } = bilder[q];
  const [a, b] = [bilder[i], bilder[i + 1]];
  const f = b ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
  if (f < 0.02) return { t: a.t, raster: a.raster, linien, racks: a.racks };
  return {
    t, linien,
    raster: { ...a.raster, T: mischen(a.raster.T, b.raster.T, f), tempo: mischen(a.raster.tempo, b.raster.tempo, f) },
    racks: a.racks.map((r, n) => ({ id: r.id, ein: r.ein + (b.racks[n].ein - r.ein) * f, max: r.max + (b.racks[n].max - r.max) * f })),
  };
}
