/* =====================================================================
   Lage: was in einem Raum steht, für alle Prüfregeln einmal zusammengetragen
   ---------------------------------------------------------------------
   lageVon(p, raum) → {
     w, plan       Werte für werkzeug/bau (raumWerte)
     typen         Schranktypen im Raum: [{ schrank, daten, name, zahl, orte: [{ art: 'platz' | 'objekt', id, name }], inReihe }]
     kuehler       Zahl der Kühlerplätze in den Reihen
     dinge         alles, was auf dem Boden steht: [{ id, art: 'reihe' | 'objekt', name, kasten, objekt?, eintrag?, werte?, r? }]
     tueren        Raumtüren { objekt, x, z, wand } (Mitte an der Wandinnenseite)
     raum          Kasten des Raums
   }
   abstand(kasten, r, dinge, rand)     freier Platz in mm in Richtung r (0 vorn +z, 1 rechts +x, 2 hinten −z, 3 links −x): { mm, zu: Ding | null }
   schneiden(a, b, spiel)              überschneiden sich zwei Kästen { x0, x1, z0, z1 } in mm?
   stelleVon(p, raum, ziel)            Kasten für den Bildausschnitt: Platz, Reihe, Objekt oder alle Exemplare eines Schranks
   ===================================================================== */
import { freieObjekte, grundflaeche, raumWerte, schrankDaten } from '../bruecke.js';
import { eckenReihe, platzMasse, platzMitte } from '../geometrie.js';
import { merken } from '../merken.js';
import { UMLUFT } from '../luft/annahmen.js';
import { buchstabe, platzName } from '../modell.js';

export const schneiden = (a, b, spiel = 1) => a.x0 < b.x1 - spiel && a.x1 > b.x0 + spiel && a.z0 < b.z1 - spiel && a.z1 > b.z0 + spiel;
const huelle = l => ({ x0: Math.min(...l.map(k => k.x0)), x1: Math.max(...l.map(k => k.x1)), z0: Math.min(...l.map(k => k.z0)), z1: Math.max(...l.map(k => k.z1)) });

function tuerenVon(raum) {
  const b = raum.breite / 2;
  const t = raum.tiefe / 2;
  return raum.objekte.filter(o => o.art === 'tuer').map(o => {
    const [x, z] = [[o.pos, -t], [b, o.pos], [o.pos, t], [-b, o.pos]][o.wand];
    return { objekt: o, x, z, wand: o.wand };
  });
}

export const lageVon = (p, raum) => gemerkt(raum, p.schraenke, p.geraete, p);
const gemerkt = merken((raum, schraenke, geraete, p) => {
  const w = raumWerte(p, raum);
  const typen = new Map();
  const dazu = (schrank, ort, inReihe) => {
    if (!typen.has(schrank.id)) typen.set(schrank.id, { schrank, daten: schrankDaten(p, schrank), name: schrank.name, zahl: 0, orte: [], inReihe: false });
    const t = typen.get(schrank.id);
    t.zahl++;
    t.orte.push(ort);
    t.inReihe ||= inReihe;
  };
  const dinge = [];
  let kuehler = 0;
  raum.reihen.forEach((q, nr) => {
    dinge.push({ id: q.id, art: 'reihe', name: `Reihe ${buchstabe(nr)}`, kasten: eckenReihe(p, raum, q), r: q.r, reihe: q });
    for (const t of q.plaetze) {
      if (t.typ === 'K') kuehler++;
      const schrank = schraenke.find(s => s.id === t.typ);
      if (schrank) dazu(schrank, { art: 'platz', id: t.id, name: platzName(raum, q, t) }, true);
    }
  });
  for (const o of raum.objekte) if (o.art === 'saeule' || o.art === 'block') dinge.push({ id: o.id, art: 'objekt', name: o.name || (o.art === 'saeule' ? 'Säule' : 'Gesperrte Fläche'), kasten: grundflaeche(o, o), objekt: o, bau: true });
  for (const g of raum.klima?.geraete || []) dinge.push({ id: g.id, art: 'umluft', name: g.name || 'Umluftgerät', kasten: grundflaeche(g, UMLUFT), objekt: g, bau: true });
  for (const o of freieObjekte(p, raum)) {
    if (o.schrank) dazu(o.schrank, { art: 'objekt', id: o.objekt.id, name: o.name }, false);
    if (o.eintrag.gruppe === 'einhausung' || o.objekt.y > 1800) continue;
    dinge.push({ id: o.objekt.id, art: 'objekt', name: o.name, kasten: grundflaeche(o.objekt, o.masse), objekt: o.objekt, eintrag: o.eintrag, werte: o.werte, masse: o.masse, schrank: o.schrank, daten: o.daten, r: ((Math.round((o.objekt.dreh || 0) / 90) % 4) + 4) % 4, gerade: Math.abs((o.objekt.dreh || 0) % 90) < 0.5 });
  }
  return { w, plan: w.plan, typen: [...typen.values()], kuehler, dinge, tueren: tuerenVon(raum), raum: { x0: -raum.breite / 2, x1: raum.breite / 2, z0: -raum.tiefe / 2, z1: raum.tiefe / 2 } };
}, 2);

/** Steht etwas im Freien? Solche Geräte haben keinen Platz im Raum */
export const draussen = d => d.eintrag?.aufstellung === 'aussen';

export function abstand(k, r, dinge, rand) {
  const senkrecht = r % 2 === 0;
  const ab = q => [q.z0 - k.z1, q.x0 - k.x1, k.z0 - q.z1, k.x0 - q.x1][r];
  const neben = q => (senkrecht ? Math.min(k.x1, q.x1) - Math.max(k.x0, q.x0) : Math.min(k.z1, q.z1) - Math.max(k.z0, q.z0)) > 1;
  let best = { mm: rand ? [rand.z1 - k.z1, rand.x1 - k.x1, k.z0 - rand.z0, k.x0 - rand.x0][r] : Infinity, zu: null };
  for (const d of dinge) {
    if (d.kasten === k || !neben(d.kasten)) continue;
    const mm = ab(d.kasten);
    if (mm > -1 && mm < best.mm) best = { mm, zu: d };
  }
  return best;
}

/** Kasten zu { art, id }, null = der ganze Raum */
export function stelleVon(p, raum, ziel) {
  if (!ziel) return null;
  const l = lageVon(p, raum);
  if (ziel.art === 'reihe') return l.dinge.find(d => d.id === ziel.id)?.kasten || null;
  if (ziel.art === 'objekt') {
    const tuer = l.tueren.find(t => t.objekt.id === ziel.id);
    if (tuer) {
      const h = tuer.objekt.breite / 2;
      return tuer.wand % 2 ? { x0: tuer.x - 500, x1: tuer.x + 500, z0: tuer.z - h, z1: tuer.z + h } : { x0: tuer.x - h, x1: tuer.x + h, z0: tuer.z - 500, z1: tuer.z + 500 };
    }
    return l.dinge.find(d => d.id === ziel.id)?.kasten || null;
  }
  const kastenPlatz = (q, i) => {
    const [x, z] = platzMitte(p, raum, q, i);
    return grundflaeche({ x, z, dreh: q.r * 90 }, platzMasse(p, raum, q.plaetze[i].typ));
  };
  const plaetze = raum.reihen.flatMap(q => q.plaetze.map((t, i) => ({ q, t, i })));
  if (ziel.art === 'platz') {
    const e = plaetze.find(x => x.t.id === ziel.id);
    return e ? kastenPlatz(e.q, e.i) : null;
  }
  if (ziel.art === 'schrank') {
    const k = [...plaetze.filter(x => x.t.typ === ziel.id).map(x => kastenPlatz(x.q, x.i)), ...l.dinge.filter(d => d.schrank?.id === ziel.id).map(d => d.kasten)];
    return k.length ? huelle(k) : null;
  }
  return null;
}
