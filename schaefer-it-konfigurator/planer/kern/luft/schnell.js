/* =====================================================================
   Schnellrechnung: Eintrittstemperaturen ohne Strömung, unter 50 ms
   ---------------------------------------------------------------------
   schnellRechnen(a) → { dauer, stufe, racks, kuehler, raum, ausfall }   a aus aufgabe.js
   Zwei Luftmengen entscheiden: Was die Geräte ansaugen und was die Kühler liefern. Daraus folgt der Anteil warmer Abluft am Eintritt.
   Die Zahlen für offene Gänge sind an der Strömungssimulation abgeglichen (docs/SIMULATION.md), deshalb nur eine erste Schätzung.
   ausfallZeit(a, ausfall) rechnet den Anstieg mit drei Speichern (Kaltluft, Raumluft, Geräte) und liefert Sekunden bis 32 °C.
   ===================================================================== */
import { kuehler as kuehlerDaten, kuehlleistung } from '../../../werkzeug/bau/kuehldaten.js';
import { ANNAHME as A, EMPFOHLEN, KLASSEN, KRITISCH } from './annahmen.js';

const RHO_CP = 1.2 * 1006;
const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
const summe = (l, f) => l.reduce((s, q) => s + f(q), 0);
const daten = new Map();
const kenn = q => {
  const s = q.produkt + JSON.stringify(q.werte);
  if (!daten.has(s)) daten.set(s, kuehlerDaten(q.produkt, q.werte));
  return daten.get(s);
};
const tot = (ausfall, id) => ausfall?.art === 'strom' || (ausfall?.art === 'kuehler' && ausfall.ids.includes(id));

/** Zustand der Kühlung bei gegebener Rückluft */
function kuehlung(a, ausfall, vRacks, rein) {
  const l = [
    ...a.kuehler.map(q => ({ id: q.id, name: q.name, vMax: kenn(q).m3hLuft / 3600, kann: m3h => kuehlleistung(kenn(q), { wasserEin: a.fall.wasser, aussen: a.fall.aussen, luftEin: rein, m3hLuft: m3h, kw: 999 }).kw })),
    ...a.umluft.map(q => ({ id: q.id, name: q.name, vMax: q.v, kann: () => q.kw * klemme((rein - a.fall.wasser) / 16, 0, 1.5) })),
  ].filter(k => !tot(ausfall, k.id));
  const vMax = summe(l, k => k.vMax);
  const stufe = a.fall.luefter ? a.fall.luefter / 100 : klemme(A.zuschlag * vRacks / Math.max(1e-6, vMax), A.drehzahlMin, 1);
  const kwMax = ausfall?.art === 'wasser' ? 0 : summe(l, k => k.kann(k.vMax * stufe * 3600));
  return { l, v: vMax * stufe, vMax, kwMax, stufe };
}
/** Anteil warmer Abluft am Eintritt: 0 = nur Kaltluft */
function vermischung(a, vRacks, vKuehler) {
  if (!(vRacks > 0)) return 0;
  const bilanz = vRacks / Math.max(1e-6, vKuehler);
  const dicht = a.gaenge.length ? summe(a.racks.filter(q => a.gaenge.some(g => g.reihen.includes(q.reihe))), q => q.v) / vRacks : 0;
  const offen = klemme(0.05 + 0.5 * Math.max(0, bilanz - 0.5), 0.05, 0.75);
  const zu = klemme(0.007 + 0.5 * Math.max(0, bilanz - 0.96), 0, 0.9);
  // Offene Höheneinheiten und fehlende Schottung lassen Abluft nach vorn
  const spalt = summe(a.racks, q => q.v * ((q.schott ? 0 : 0.03) + 0.011 * q.offen)) / vRacks;
  return klemme(dicht * zu + (1 - dicht) * offen + spalt, 0, 0.8);
}

export function schnellRechnen(a) {
  const { ausfall } = a.fall;
  const mitTuer = a.racks.filter(q => q.rueck && !tot(ausfall, q.rueck.id));
  const imRaum = a.racks.filter(q => !mitTuer.includes(q));
  const vRacks = summe(a.racks, q => q.v);
  const waerme = summe(a.racks, q => q.waerme) / 1000;
  const waermeRaum = summe(imRaum, q => q.waerme) / 1000;
  const luft = RHO_CP * Math.max(1e-6, vRacks) / 1000;
  let zu = a.zuluft;
  let rein = zu + waerme / luft;
  let k = kuehlung(a, ausfall, summe(imRaum, q => q.v), rein);
  let geht = true;
  // Reicht die Leistung bei der gewünschten Zuluft nicht, wird es im Raum so lange wärmer, bis sie reicht
  for (let i = 0; i < 40; i++) {
    const c = RHO_CP * Math.max(1e-6, k.v) / 1000;
    rein = zu + waermeRaum / c;
    k = kuehlung(a, ausfall, summe(imRaum, q => q.v), rein);
    const fehlt = waermeRaum - k.kwMax;
    if (fehlt <= 0.01 * waermeRaum || !waermeRaum) break;
    zu += klemme(fehlt / c * 0.7, 0.05, 6);
    if (zu > 60 || !k.v) {
      geht = false;
      break;
    }
  }
  if (!k.v && waermeRaum > 0.2) geht = false;
  const mix = geht ? vermischung(a, vRacks, k.v || vRacks) : 1;
  const hub = vRacks > 0 ? waerme / luft : 0;
  const erlaubt = KLASSEN[a.klasse] || KLASSEN.A1;
  const rang = imRaum.map(q => {
    const dicht = a.gaenge.some(g => g.reihen.includes(q.reihe));
    const ab = Math.min(3, ...a.kuehler.filter(x => !tot(ausfall, x.id)).map(x => Math.hypot(x.x - q.x, x.z - q.z)));
    return { id: q.id, dicht, gewicht: 0.5 + 0.45 * ab + (q.links && q.rechts ? 0 : 0.15) };
  });
  const mittelGewicht = summe(rang, r => r.gewicht) / (rang.length || 1);
  const racks = a.racks.map(q => {
    const r = rang.find(x => x.id === q.id);
    const eigen = q.v > 0 ? q.waerme / (RHO_CP * q.v) : 0;
    const anteil = r ? klemme(mix * r.gewicht / mittelGewicht, 0, 0.8) : 0;
    const warm = zu + hub / Math.max(0.2, 1 - mix);
    const ein = zu + anteil * (warm - zu);
    const max = zu + klemme((r?.dicht ? 5.5 : 3.3) * anteil, 0, 0.85) * (warm - zu);
    return { id: q.id, name: q.name, ein, max, aus: ein + eigen, watt: q.waerme, v: q.v * 3600, stufe: !geht || max > erlaubt[1] ? 'fehler' : max > EMPFOHLEN[1] ? 'warnung' : 'ok' };
  });
  const warm = [...racks].sort((x, y) => y.max - x.max)[0];
  const kwJe = k.kwMax > 0 ? waermeRaum / k.kwMax : 0;
  return {
    art: 'schnell', dauer: geht, fehler: a.fehler || null, racks,
    kuehler: k.l.map(q => ({ id: q.id, name: q.name, auslastung: klemme(kwJe, 0, 1), v: q.vMax * k.stufe * 3600, drehzahl: k.stufe })),
    raum: { zuluft: zu, max: warm?.max ?? null, maxRack: warm?.id ?? null, mittel: vRacks > 0 ? zu + mix * hub / Math.max(0.2, 1 - mix) : null, waerme, kuehlungMax: k.kwMax + summe(mitTuer, q => q.waerme / 1000), luftbilanz: k.v > 0 ? vRacks / k.v : null, vermischung: mix },
    /** Anstieg ohne Kühlung in K je Minute */
    anstieg: anstieg(a),
  };
}
const speicher = a => {
  const { raum } = a;
  const luft = (raum.x1 - raum.x0) * (raum.z1 - raum.z0) * raum.h * RHO_CP * 0.85;
  return { luft, geraete: summe(a.racks, q => q.kg) * A.speicherGeraet, blech: summe(a.racks, q => q.kgBlech) * A.speicherBlech };
};
function anstieg(a) {
  const s = speicher(a);
  return summe(a.racks, q => q.waerme) / Math.max(1, s.luft + s.geraete + 0.5 * s.blech) * 60;
}

/** Sekunden bis der wärmste Eintritt 32 °C erreicht, null = nicht innerhalb von dauer */
export function ausfallZeit(a, ausfall, { dauer = 1800, grenze = KRITISCH } = {}) {
  const normal = schnellRechnen({ ...a, fall: { ...a.fall, ausfall: null } });
  if (!normal.dauer) return 0;
  const danach = schnellRechnen({ ...a, fall: { ...a.fall, ausfall } });
  if (normal.raum.max >= grenze) return 0;
  if (danach.dauer && danach.raum.max < grenze) return null;
  const s = speicher(a);
  const v = Math.max(1e-6, summe(a.racks, q => q.v));
  const watt = summe(a.racks, q => q.waerme);
  const gang = summe(a.gaenge, g => (g.x1 - g.x0) * (g.z1 - g.z0) * g.h);
  const cKalt = (gang || s.luft / RHO_CP * 0.4) * RHO_CP;
  const cWarm = Math.max(1, s.luft - cKalt) + 0.5 * s.blech;
  const luft = RHO_CP * v;
  let kalt = normal.raum.mittel;
  let warm = kalt + watt / luft;
  let geraet = kalt + watt / (luft * A.grad);
  const auf0 = normal.raum.max - normal.raum.mittel;
  const auf1 = danach.dauer ? danach.raum.max - danach.raum.mittel : auf0;
  const kw = danach.dauer ? Math.min(danach.raum.kuehlungMax * 1000, watt) : danach.raum.kuehlungMax * 1000;
  const vK = ausfall.art === 'strom' ? 0 : Math.min(v, kuehlung(a, ausfall, v, warm).v);
  for (let t = 0; t < dauer; t++) {
    if (kalt + auf0 + (auf1 - auf0) * (1 - Math.exp(-t / 30)) >= grenze) return t;
    const ab = luft * A.grad * (geraet - kalt);
    geraet += (watt - ab) / Math.max(1, s.geraete);
    const zuKalt = vK * RHO_CP * (Math.max(a.zuluft, warm - (vK > 0 ? kw / (vK * RHO_CP) : 0)) - kalt) + (v - vK) * RHO_CP * (warm - kalt);
    warm += (luft * kalt + ab - luft * warm) / cWarm;
    kalt += zuKalt / Math.max(cKalt, luft * 1.01);
  }
  return null;
}
