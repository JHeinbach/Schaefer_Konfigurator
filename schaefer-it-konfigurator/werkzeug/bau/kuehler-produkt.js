/* Kühler als einzelne Produkte: gewählte Werte → Baugruppe.
   grob = Fernansicht für Raum und Planer, tueren = 0 zu bis 1 auf, null = ohne Türen */
import { Bau } from './kern.js';
import { schrank } from './is1.js';
import { sideCooler, aussengeraet, backCooler, slotIn } from './kuehler.js';
import { mass } from './masse.js';

const M = n => mass('kuehl', n);
const neu = (name, { grob = false, tueren = 0 }) => {
  const b = new Bau(name);
  b.fern = grob;
  b.tuerStand = tueren || 0;
  return b;
};

/** Außenmaße ohne Aufbau, auch für den Planer */
export const sideMasse = w => ({ breite: M('side'), hoehe: +(w.hoehe || 2200) + (+w.sockel || 0), tiefe: +(w.tiefe || 1200) });
export const backMasse = w => (w.ansicht === 'rack' ? { breite: +w.breite, hoehe: +w.hoehe, tiefe: 1200 + M('back') } : { breite: +w.breite, hoehe: +w.hoehe, tiefe: M('back') + (w.ivu === 'ja' ? M('ivuT') : 0) });
export const slotMasse = w => (w.ansicht === 'rack' ? { breite: 800, hoehe: +w.hoehe, tiefe: +w.tiefe } : { breite: M('slot')[0], hoehe: 20 + M('slot')[1], tiefe: M('slotT')[w.tiefe] });

export function sideBauen(w, art, wie = {}) {
  const b = neu('SideCooler', wie);
  const H = +(w.hoehe || 2200);
  const T = +(w.tiefe || 1200);
  const technik = w.ansicht === 'technik';
  sideCooler(b, { art, H, T, kw: w.kw, farbe: w.farbe, bauform: w.bauform, module: +(w.module || 5), anschluss: w.anschluss, sockel: +w.sockel || 0, pumpe: w.pumpe === 'ja', zaehler: w.zaehler === 'ja', technik, ohneTueren: wie.tueren === null });
  if (art === 'dx' && w.aussen === 'ja') {
    const g = b.gruppe('Außengerät', [900, 0, 0]);
    g.beiwerk = true;
    aussengeraet(b, g, M('dxAussen')[w.kw]);
  }
  b.masse = sideMasse(w);
  b.ansichten = [
    { id: 'hinten', name: 'Rückseite', richtung: [-0.8, 0.22, -1.2] },
    { id: 'offen', name: 'Ventilatoren', richtung: [0.45, 0.1, 1], ziel: [0, H * 0.7, T / 2], groesse: 700, offen: true },
    { id: 'hintenoffen', name: 'Wärmeübertrager', richtung: [-0.4, 0.15, -1], ziel: [0, H * 0.5, -T / 2], groesse: 900, offen: true },
    technik ? { id: 'seite', name: 'Technik', richtung: [-1.3, 0.12, 0.5] } : { id: 'seite', name: 'Seite', richtung: [1.3, 0.2, 0.3] },
  ];
  return b;
}

export function backBauen(w, wie = {}) {
  const b = neu('BackCooler', wie);
  const B = +w.breite;
  const H = +w.hoehe;
  const T = 1200;
  const amRack = w.ansicht === 'rack';
  const o = { B, H, farbe: w.farbe, anschlag: w.anschlag, oben: w.anschluss === 'oben', ivu: w.ivu === 'ja' };
  if (amRack) {
    const r = b.gruppe('IS-1 Rack (nur Ansicht)', [0, 0, 0]);
    const s = schrank(b, { B, H, T, farbe: w.farbe, vorn: wie.tueren === null ? 'ohne' : 'loch', hinten: 'ohne', seiten: true, griff: 'standard' }, 0, r);
    const q = b.gruppe('Rückseite', [0, 0, -s.F / 2 - 6], { dreh: [0, 180, 0] });
    backCooler(b, q, o, s.y0 + 2);
  } else {
    // Mit IVU ist das Gerät tiefer, die Mitte bleibt auf dem Nullpunkt
    const q = b.gruppe('Lage', [0, 0, -M('back') / 2 + (o.ivu ? M('ivuT') / 2 : 0)]);
    backCooler(b, q, o, 40);
  }
  b.masse = backMasse(w);
  const v = amRack ? -1 : 1;
  const z = amRack ? -T / 2 - 100 : 0;
  b.ansichten = [
    { id: 'aussen', name: 'Kühler außen', richtung: [0.5 * v, 0.2, v] },
    { id: 'innen', name: 'Kühler innen', richtung: amRack ? [0.9, 0.2, -1] : [-0.5, 0.2, -1], offen: amRack },
    { id: 'anschluss', name: 'Anschluss', richtung: [0.5 * v, o.oben ? 0.7 : 0.2, v], ziel: [0, o.oben ? H : 120, z], groesse: 700 },
  ];
  return b;
}

export function slotBauen(w, wie = {}) {
  const b = neu('Slot-InCooler', wie);
  const H = +w.hoehe;
  const T = +w.tiefe;
  const o = { T, seite: w.seite, oben: w.anschluss === 'oben' };
  if (w.ansicht === 'rack') {
    const r = b.gruppe('IS-1 Rahmen (nur Ansicht)', [0, 0, 0]);
    const s = schrank(b, { B: 800, H, T, farbe: '7035', seiten: false, dach: false }, 0, r);
    slotIn(b, b.wurzel, { ...o, x0: s.D / 2, y: s.y0 + 106 }); // über den unteren Einbauwinkeln der 19-Zoll-Ebenen
  } else slotIn(b, b.wurzel, { ...o, x0: M('slot')[0] / 2, y: 20 });
  b.masse = slotMasse(w);
  const s = w.seite === 'rechts' ? -1 : 1;
  b.ansichten = [
    { id: 'hinten', name: 'Rückseite', richtung: [-0.7, 0.2, -1.2] },
    { id: 'innen', name: 'Innenseite', richtung: [s * 1.2, 0.2, 0.5] },
    { id: 'anschluss', name: 'Anschluss', richtung: [s * 0.9, o.oben ? 0.5 : 0.15, 1], ziel: [0, o.oben ? H - 160 : 160, T / 2 - 200], groesse: 700 },
  ];
  return b;
}
