/* Flüssigkeitskühlung, Kaltwassersätze und Filterlüfter als Produkte: gewählte Werte → Baugruppe */
import { Bau } from './kern.js';
import { schrank } from './is1.js';
import { mass } from './masse.js';
import { inRackDlc, manifold, protecta } from './fluessig.js';
import { kaltwassersatz, filterluefter } from './kaltwasser.js';
import { aussengeraet } from './kuehler.js';
const M = n => mass('kuehl', n);
export function dlcBauen(w) {
  const b = new Bau('InRack DLC'), ex = w.art === 'extreme', [, HD, TD] = M('dlc'); let hoehe = HD, breite = 482.6, tiefe = TD;
  if (w.ansicht === 'rack') { const H = 2200, T = 1400, r = b.gruppe('IS-1 Rack', [0, 0, 0]), s = schrank(b, { B: 800, H, T, farbe: '9005', seiten: false, vorn: 'ohne', hinten: 'ohne', rahmenVorn: M('dlcVorn') }, 0, r), e = s.ebenen[0], yd = s.y0 + s.p + 2, d = inRackDlc(b, b.wurzel, { art: w.art, y: yd, z: e.zv }); hoehe = H; breite = 800; tiefe = T;
    if (w.manifold !== 'ohne') [-1, 1].forEach((q, i) => { const typ = +w.manifold, y0 = yd + HD + 40, m = manifold(b, r, { typ, uqd: w.uqd, x: q * (s.D / 2 - 62), y: y0, z: -s.F / 2 + 175, kreis: i ? 'rueck' : 'vor' }), a = d.L.filter(p => p.name.startsWith('Sekundär'))[ex ? 1 - i : i], [mx, my, mz] = m.anschluss; b.rohr(`Verbindungsschlauch ${a.name}`, 'gummi', 44, [[a.x, a.y, a.z], [a.x, a.y, a.z - 60], [mx, my - 60, mz - 20], [mx, my, mz - 20], [mx, my, mz + 10]], { ecke: 50, in: r }); }); }
  else inRackDlc(b, b.wurzel, { art: w.art, y: 0, z: TD / 2 - 110 });
  b.masse = { breite, hoehe, tiefe }; const yr = w.ansicht === 'rack' ? 220 : 134; b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.25, -1.3] }, { id: 'anschluss', name: 'Anschlüsse', richtung: [-0.4, 0.25, -1], ziel: [0, yr, -tiefe / 2 + 150], groesse: 620 }, { id: 'front', name: 'Bedienfeld', richtung: [0.3, 0.25, 1], ziel: [0, yr, tiefe / 2], groesse: 620 }]; return b;
}
export function manifoldBauen(w) {
  const b = new Bau('Manifold'), typ = +w.laenge, L = M('manifoldH')[typ], g = b.gruppe('Lage', [0, 40, 0]); (w.anzahl === '2' ? [-110, 110] : [0]).forEach((x, i) => manifold(b, g, { typ, uqd: w.uqd, x, y: 0, z: 0, kreis: i ? 'rueck' : 'vor', anschluss: w.anschluss }));
  b.masse = { breite: w.anzahl === '2' ? 330 : 85, hoehe: L + 76, tiefe: 119 }; b.ansichten = [{ id: 'kupplung', name: 'Kupplungen', richtung: [0.7, 0.2, 1], ziel: [0, 40 + L * 0.6, 0], groesse: 300 }, { id: 'unten', name: 'Anschluss', richtung: [-0.7, 0.2, -1], ziel: [0, w.anschluss === 'unten' ? 110 : L - 20, 0], groesse: 320 }]; return b;
}
export function protectaBauen(w) {
  const b = new Bau('ProtectaCool Rack'), H = 2000, T = 1000, s = schrank(b, { B: 800, H, T, farbe: w.farbe, vorn: w.tueren === 'mit' ? 'glas' : 'ohne', hinten: 'zu', seiten: w.tueren === 'mit' ? true : 'rechts', dachZu: true, ebenen: false, bodenblech: true }); protecta(b, s.g, { D: s.D, G: s.G, y: s.y0 + s.p, h: s.BH });
  b.masse = { breite: 800, hoehe: H, tiefe: T }; b.ansichten = [{ id: 'seite', name: 'Innenansicht', richtung: [-1.3, 0.2, 0.45], offen: true }, { id: 'rohr', name: 'Verrohrung', richtung: [-1, 0.25, 0.4], ziel: [120, H * 0.55, -180], groesse: 800, offen: true }]; return b;
}
export function kwsBauen(w) {
  const b = new Bau('Kaltwassersatz'); if (w.art === 'inverter') { const [L, B, H] = M('inv')[w.kwi]; aussengeraet(b, b.wurzel, [L, B, H], 'Kaltwassersatz Inverter'); b.masse = { breite: L, hoehe: H, tiefe: B }; } else { const [L, B, H] = M('kws')[w.kw]; kaltwassersatz(b, b.wurzel, { kw: +w.kw, master: w.version === 'master' }); b.masse = { breite: B, hoehe: H, tiefe: L }; }
  const m = b.masse; b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-1, 0.25, -1.2] }, { id: 'oben', name: 'Ventilatoren', richtung: [0.6, 1, 0.8], ziel: [0, m.hoehe, 0], groesse: m.tiefe }]; return b;
}
export function filterBauen(w) {
  const b = new Bau('Filterlüfter'), T = filterluefter(b, b.gruppe('Lage', [0, 0, 0]), { groesse: w.groesse, art: w.art }), a = M('filter')[w.groesse][0]; b.masse = { breite: a, hoehe: a, tiefe: w.art === 'luefter' ? T : 30 }; b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.8, 0.3, -1] }]; return b;
}
