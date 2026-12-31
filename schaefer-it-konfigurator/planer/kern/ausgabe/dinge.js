/* =====================================================================
   Alles, was in einem Raum steht, als einfache Liste mit Lage und Maßen: Grundlage für DXF und IFC
   ---------------------------------------------------------------------
   dinge(p, raum) → [Ding]
     Ding { id, art, nr, name, x, z (Mitte der Grundfläche), y (Unterkante über dem Rohboden), dreh (Grad gegen den Uhrzeigersinn),
            breite, tiefe, hoehe, reihe, produkt, schrank, daten (schrankDaten), fluegel: { vorn, hinten } Zahl der Türflügel }
     art: 'schrank' | 'kuehler' | 'umluft' | 'produkt' | 'saeule' | 'sperre'
     Maße in mm, Nullpunkt Raummitte auf dem Rohboden, x nach rechts, z nach vorn. Die Front zeigt bei dreh = 0 nach vorn (+z).
   dingSuche(liste) → (x, z) → Ding, dingName(d), vomDing(d, u, v)
   Plätze ohne Schrank (Lücken) und abgezogene Ecken fehlen: Ecken stecken schon im Umriss (raumform.js).
   ===================================================================== */
import { freieObjekte, schrankDaten } from '../bruecke.js';
import { hoeheVon } from '../bau.js';
import { platzMasse, punkt, reihenMasse } from '../geometrie.js';
import { UMLUFT } from '../luft/annahmen.js';
import { platzName, schrankVon } from '../modell.js';
import { formVon } from '../raumform.js';

/** Türflügel je Bauart der Tür: ohne Eintrag ein Flügel */
const FLUEGEL = { ohne: 0, wand: 0, loch2: 2, zu2: 2 };
const fluegelVon = v => ({ vorn: v.vorn === undefined ? 0 : FLUEGEL[v.vorn] ?? 1, hinten: v.hinten === undefined ? 0 : FLUEGEL[v.hinten] ?? 1 });

export function dinge(p, raum) {
  const aus = [];
  const T = Number(raum.w.tiefe);
  for (const reihe of raum.reihen) {
    const { orte } = reihenMasse(p, raum, reihe);
    reihe.plaetze.forEach((t, i) => {
      if (t.typ === 'L') return;
      const m = platzMasse(p, raum, t.typ);
      // Schränke stehen mit der Front in einer Flucht, flachere enden hinten früher
      const [x, z] = punkt(reihe, orte[i], T / 2 - m.tiefe / 2);
      const grund = { id: t.id, nr: platzName(raum, reihe, t), reihe, x, z, y: raum.doppelboden, dreh: reihe.r * 90, breite: m.breite, tiefe: m.tiefe, hoehe: m.hoehe };
      if (t.typ === 'K') {
        aus.push({ ...grund, art: 'kuehler', name: 'SideCooler', produkt: `sidecooler-${raum.w.kuehlerart}`, fluegel: { vorn: 0, hinten: 0 } });
        return;
      }
      const schrank = schrankVon(p, t.typ);
      if (!schrank) return;
      const daten = schrankDaten(p, schrank);
      aus.push({ ...grund, art: 'schrank', name: schrank.name, produkt: schrank.produkt, schrank, daten, fluegel: fluegelVon(daten.v) });
    });
  }
  for (const o of freieObjekte(p, raum)) {
    const [x, y, z] = hoeheVon(raum, o);
    aus.push({ id: o.objekt.id, art: o.schrank ? 'schrank' : 'produkt', nr: '', name: o.name, x, y, z, dreh: o.objekt.dreh || 0, breite: o.masse.breite, tiefe: o.masse.tiefe, hoehe: o.masse.hoehe, reihe: null, produkt: o.produkt, schrank: o.schrank, daten: o.daten, werte: o.werte, gruppe: o.eintrag.gruppe, fluegel: o.schrank ? fluegelVon(o.werte) : { vorn: 0, hinten: 0 } });
  }
  for (const g of raum.klima?.geraete || []) aus.push({ id: g.id, art: 'umluft', nr: '', name: g.name || 'Umluftgerät', x: g.x, y: raum.doppelboden, z: g.z, dreh: g.dreh || 0, ...UMLUFT, reihe: null, kw: g.kw, fluegel: { vorn: 0, hinten: 0 } });
  const { ecken } = formVon(raum);
  for (const o of raum.objekte) if (['saeule', 'block'].includes(o.art) && !ecken.has(o.id)) aus.push({ id: o.id, art: o.art === 'saeule' ? 'saeule' : 'sperre', nr: '', name: o.name || (o.art === 'saeule' ? 'Säule' : 'Gesperrte Fläche'), x: o.x, y: 0, z: o.z, dreh: o.dreh || 0, breite: o.breite, tiefe: o.tiefe, hoehe: Math.min(o.hoehe || raum.hoehe, raum.hoehe), reihe: null, fluegel: { vorn: 0, hinten: 0 } });
  return aus;
}
/** Punkt in den Koordinaten eines Dings (u nach rechts, v nach vorn) → Raum */
export function vomDing(d, u, v) {
  const w = d.dreh * Math.PI / 180;
  const [c, s] = [Math.cos(w), Math.sin(w)];
  return [d.x + u * c + v * s, d.z - u * s + v * c];
}
/** Zu welchem Schrank oder Gerät gehört ein Punkt (mm)? → suche(x, z) → Ding oder undefined. Säulen und Sperrflächen zählen nicht */
export function dingSuche(liste) {
  const l = liste.filter(d => !['saeule', 'sperre'].includes(d.art)).map(d => ({ d, c: Math.cos(d.dreh * Math.PI / 180), s: Math.sin(d.dreh * Math.PI / 180) }));
  return (x, z) => l.find(({ d, c, s }) => {
    const [dx, dz] = [x - d.x, z - d.z];
    // 1 mm nach innen: an der Fuge zweier Schränke. 150 mm nach vorn und hinten: Flachere Schränke stehen nicht mittig in der Reihe
    return Math.abs(dx * c - dz * s) <= d.breite / 2 - 1 && Math.abs(dx * s + dz * c) <= d.tiefe / 2 + 150;
  })?.d;
}
/** „A01 Serverrack“ */
export const dingName = d => [d.nr, d.name].filter(Boolean).join(' ');
