/* Flüssigkeitskühlung, Kaltwassersätze und Filterlüfter als Produkte: gewählte Werte → Baugruppe */
import { Bau } from './kern.js';
import { schrank } from './is1.js';
import { mass } from './masse.js';
import { inRackDlc, manifold, protecta, dlcVerteilung, MANIFOLD_UNTEN } from './fluessig.js';
import { kaltwassersatz, filterluefter } from './kaltwasser.js';
import { invertergehaeuse } from './kuehler.js';
const M = n => mass('kuehl', n);
/** InRack DLC im IS-1 Rack oder als einzelner Einschub; gehaeuse 'klar' zeigt das Innenleben. grob: Fernansicht */
export function dlcBauen(w, { grob = false } = {}) {
  const b = new Bau('InRack DLC'), [, HD, TD] = M('dlc'), klar = w.gehaeuse === 'klar', imRack = w.ansicht === 'rack';
  b.fern = grob;
  let masse = { breite: mass('norm', 'front'), hoehe: HD, tiefe: TD };
  if (imRack) {
    const H = 2200, T = 1400, r = b.gruppe('IS-1 Rack', [0, 0, 0]), s = schrank(b, { B: 800, H, T, farbe: '9005', seiten: false, vorn: 'ohne', hinten: 'ohne', rahmenVorn: M('dlcVorn') }, 0, r);
    const e = s.ebenen[0], y = s.y0 + s.p + 2, d = inRackDlc(b, b.wurzel, { art: w.art, y, z: e.zv, klar });
    if (w.manifold !== 'ohne') dlcVerteilung(b, r, s, d, { ...w, y });
    masse = { breite: 800, hoehe: H, tiefe: T };
  } else inRackDlc(b, b.wurzel, { art: w.art, y: 0, z: TD / 2 - 110, klar });
  const y = imRack ? 220 : 134, hinten = imRack ? -330 : -TD / 2;
  b.masse = masse;
  b.ansichten = [
    { id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.25, -1.3] },
    { id: 'anschluss', name: 'Anschlüsse', richtung: [0.35, 0.25, -1], ziel: [0, y, hinten], groesse: 620 },
    { id: 'front', name: 'Bedienfeld', richtung: [0.3, 0.25, 1], ziel: [0, y, masse.tiefe / 2 - (imRack ? 50 : 0)], groesse: 620 },
    { id: 'oben', name: 'Von oben', richtung: [0.3, 1, 0.5], ziel: [0, y, imRack ? 100 : 0], groesse: 1250 },
  ];
  return b;
}
/** Außenmaß eines Manifolds oder eines Paars mit zugewandten Kupplungen */
export function manifoldMasse(w) {
  const spitze = M('uqd')[w.uqd][1] * 0.78, h = M('manifold')[0] / 2, paar = String(w.anzahl) === '2';
  return { breite: Math.round(paar ? 2 * (110 + 33) : 33 + h + spitze), hoehe: M('manifoldH')[+w.laenge] + MANIFOLD_UNTEN, tiefe: M('manifold')[1] + 25 };
}
export function manifoldBauen(w, { grob = false } = {}) {
  const b = new Bau('Manifold'), typ = +w.laenge, L = M('manifoldH')[typ], paar = String(w.anzahl) === '2', m = manifoldMasse(w);
  b.fern = grob;
  const g = b.gruppe('Lage', [0, MANIFOLD_UNTEN, 0]), basis = { typ, uqd: w.uqd, y: 0, z: 0, anschluss: w.anschluss };
  if (paar) { manifold(b, g, { ...basis, x: -110, seite: 1, kreis: 'vor' }); manifold(b, g, { ...basis, x: 110, seite: -1, kreis: 'rueck' }); } else manifold(b, g, { ...basis, x: 33 - m.breite / 2, kreis: 'vor' });
  b.masse = m;
  b.ansichten = [
    { id: 'kupplung', name: 'Kupplungen', richtung: [0.5, 0.2, 1], ziel: [0, 40 + L * 0.6, 0], groesse: 330 },
    { id: 'unten', name: 'Wasseranschluss', richtung: [0.45, 0.2, 1], ziel: [0, w.anschluss === 'unten' ? 120 : L - 60, 0], groesse: 420 },
    { id: 'halter', name: 'Halter oben', richtung: [0.45, 0.25, 1], ziel: [0, L - 20, 0], groesse: 380 },
  ];
  return b;
}
/** ProtectaCool Rack: linke Wand und Rückwand geschlossen, wie im Produktbild; mit Türen und Wänden rundum geschlossen */
export function protectaBauen(w, { grob = false, tueren = 0 } = {}) {
  const b = new Bau('ProtectaCool Rack'), H = 2000, T = 1000, zu = w.tueren === 'mit' && tueren !== null;
  b.fern = grob; b.tuerStand = tueren || 0;
  const s = schrank(b, { B: 800, H, T, farbe: w.farbe, vorn: zu ? 'glas' : 'ohne', hinten: 'zu', seiten: zu ? true : 'links', dachZu: true, ebenen: false, bodenblech: true });
  protecta(b, s.g, { D: s.D, G: s.G, y: s.y0 + s.p, h: s.BH });
  b.masse = { breite: 800, hoehe: H, tiefe: T };
  b.ansichten = [
    { id: 'seite', name: 'Innenansicht', richtung: [1.3, 0.2, 0.45], offen: true },
    { id: 'rohr', name: 'Verrohrung', richtung: [1, 0.25, 0.5], ziel: [120, 1050, -330], groesse: 800, offen: true },
    { id: 'nachspeisung', name: 'Nachspeisung', richtung: [1, 0.3, 0.6], ziel: [200, 540, 200], groesse: 720, offen: true },
  ];
  return b;
}
/** Außenmaße ohne Aufbau, auch für den Planer: Kaltwassersatz mit Freikühlung (Schaltschrank vorn), Inverter (Lüfter vorn) */
export function kwsMasse(w) {
  const [laenge, breite, hoehe] = w.art === 'inverter' ? M('inv')[w.kwi] : M('kws')[w.kw];
  return w.art === 'inverter' ? { breite: laenge, hoehe, tiefe: breite } : { breite, hoehe, tiefe: laenge };
}
export function kwsBauen(w, { grob = false } = {}) {
  const b = new Bau('Kaltwassersatz');
  b.fern = grob;
  const m = kwsMasse(w);
  const technik = w.art !== 'inverter' && w.ansicht === 'technik';
  if (w.art === 'inverter') invertergehaeuse(b, b.wurzel, M('inv')[w.kwi]);
  else kaltwassersatz(b, b.wurzel, { kw: +w.kw, master: w.version === 'master', technik });
  b.masse = m;
  b.ansichten = [
    { id: 'hinten', name: 'Rückseite', richtung: [1, 0.25, -1.2] },
    { id: 'seite', name: technik ? 'Technik' : 'Anschlüsse', richtung: [-1.2, 0.15, 0.5] },
    { id: 'oben', name: 'Ventilatoren', richtung: [0.6, 1, 0.8], ziel: [0, m.hoehe, 0], groesse: m.tiefe },
  ];
  return b;
}
/** Außenmaße Filterlüfter und Austrittsfilter */
export const filterMasse = w => ({ breite: M('filter')[w.groesse][0], hoehe: M('filter')[w.groesse][1], tiefe: w.art === 'luefter' ? M('filter')[w.groesse][2] : 30 });
export function filterBauen(w, { grob = false } = {}) {
  const b = new Bau('Filterlüfter');
  b.fern = grob;
  filterluefter(b, b.gruppe('Lage', [0, 0, 0]), { groesse: w.groesse, art: w.art });
  b.masse = filterMasse(w);
  b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.8, 0.3, -1] }];
  return b;
}
