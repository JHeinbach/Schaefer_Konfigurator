/* =====================================================================
   Einhausung: Gangdach, Dacherhöhung, Schiebe- und Flügeltüren, Gangabschluss, LED
   Der Gang läuft in x; die Racks stehen mit der Front zum Gang (z = 0 ist die Gangmitte). Maße: masse.js (Gruppe kuehl)
   ===================================================================== */
import { Bau, X, Y, Z, NX, NZ, rechteck, feldMitte, kreis } from './kern.js';
import { mass } from './masse.js';
import { schrank, masse, REIHE } from './is1.js';
const M = n => mass('kuehl', n), I = n => mass('is1', n);
/** Höhe der Vorreiber im Steg über dem Flansch des T-Profils (Lage angenommen) */
const VORREIBER = 26;

/** Sandwichplatte: Stahlblechschale 1 mm mit Füllung, Mitte der Dicke bei x = 0; Fläche y/z, mit Fensterausschnitt */
function sandwich(b, g, name, stoff, { y0, y1, z0, z1, dicke, fenster }) {
  for (const s of [1, -1]) { const q = b.gruppe(name, [s * dicke / 2, y0, s > 0 ? z1 : z0], { dreh: [0, s > 0 ? 90 : -90, 0], in: g }), w = z1 - z0, f = fenster && (s > 0 ? rechteck(z1 - fenster[3], fenster[0] - y0, z1 - fenster[2], fenster[1] - y0, 8) : rechteck(fenster[2] - z0, fenster[0] - y0, fenster[3] - z0, fenster[1] - y0, 8)); b.wanne(`${name} Schale`, stoff, { b: w, h: y1 - y0, t: 1, r: 1, kanten: s > 0 ? { links: [dicke - 1.2], rechts: [dicke - 1.2], oben: [dicke - 1.2], unten: [dicke - 1.2] } : {}, loecher: f ? [f] : [], in: q }); }
  if (fenster) { b.kasten('Sichtfenster ESG 3 mm', 'glas', -1.5, 1.5, fenster[0] - 12, fenster[1] + 12, fenster[2] - 12, fenster[3] + 12, { in: g }); const [a, c, d, e] = fenster, h = dicke / 2 - 1.1; for (const [y2, y3, z2, z3] of [[a - 3, a, d, e], [c, c + 3, d, e], [a, c, d - 3, d], [a, c, e, e + 3]]) b.kasten('Fensterrahmen', 'schwarz', -h, h, y2, y3, z2, z3, { in: g, still: true }); }
}
/** Zweiflügelige oder einflügelige Schiebetür. g: Nullpunkt Gangmitte am Boden vor den Racks, x nach außen */
function schiebetuer(b, g, { gang, hoehe, stoff, elektrisch, ein, id, unten, richt = 1 }) {
  const d = M('tuerblatt'), H = hoehe + 40, x = 34, w = ein ? gang + 60 : gang / 2 + 40, yl = 8, yh = H - 12, L = ein ? gang * 2 + 74 : gang * 2 + 80, z0 = ein ? (richt > 0 ? -gang / 2 - 39 : -gang * 1.5 - 35) : -L / 2;
  for (const s of ein ? [richt] : [1, -1]) { const f = b.gruppe('Türblatt', [x, 0, 0], { dreh: [0, s > 0 ? 0 : 180, 0], in: g }), q = b.gruppe('Türblatt', [0, 0, 0], { in: f, bewegung: { art: 'auszug', id: `${id}${s > 0 ? 'a' : 'b'}`, name: 'Schiebetür', weg: ein ? gang : gang / 2 - 60 } }), za = ein ? -gang / 2 - 30 : 0.75, ze = za + w, fb = Math.min(ein ? 520 : 300, w - 220), zm = (za + (ein ? ze : gang / 2)) / 2;
    sandwich(b, q, 'Türblatt', stoff, { y0: yl + (unten ? 0 : 0), y1: yh, z0: za, z1: ze, dicke: d, fenster: [420, H - 260, zm - fb / 2, zm + fb / 2] });
    for (const t of [1, -1]) { const zg = za + (ein ? 90 : 48), m = b.gruppe('Muschelgriff', [t * d / 2, 1060, zg], { dreh: [0, t * 90, 0], in: q }); b.prisma('Muschelgriff', 'edelstahl', { o: [0, 0, 0], t: 2, kontur: feldMitte(0, 0, 46, 160, 22), loecher: [feldMitte(0, 0, 32, 146, 15)], in: m }); b.prisma('Muschel', 'schwarz', { o: [0, 0, -11], t: 1, kontur: feldMitte(0, 0, 33, 147, 15), in: m, still: true }); }
    b.kasten('Dichtprofil', 'gummi', -d / 2 + 4, d / 2 - 4, yl, yh, za - (ein ? 6 : 0.5), za, { in: q }); for (const z of [za + 80, ze - 80]) { b.kasten('Laufwagen', 'zink', -3, 3, yh, yh + 34, z - 40, z + 40, { r: 4, achse: 'x', in: q }); for (const o of [-26, 26]) b.zylinder('Laufrolle', 'weiss', 24, 9, [3, yh + 24, z + o], 'x', { in: q }); } }
  b.kant('Laufschiene', 'alu', { o: [x - 20, H + 2, z0 + 2], u: X, v: Y, laenge: L - 4, punkte: [[0, 12], [0, 46], [40, 46], [40, 12]].reverse(), t: 3, r: 2, in: g });
  const hb = elektrisch ? 150 : 110; b.wanne('Abdeckung Schienenträger', stoff, { o: [x + 60, H - 14, z0 + L], u: NZ, v: Y, b: L, h: hb, t: 1.5, r: 1.5, kanten: { oben: [90], links: [90], rechts: [90] }, in: g }); if (elektrisch) { b.kasten('Türantrieb', 'schwarz', x - 22, x + 40, H + 56, H + 124, -260, 260, { r: 4, in: g }); b.kasten('Sensorleiste', 'schwarz', x + 60, x + 64, H + 20, H + 50, -110, 110, { r: 6, achse: 'x', in: g }); } else for (const s of ein ? [1] : [1, -1]) b.zylinder('SmartStop Dämpfer', 'alu', 22, 180, [x - 14, H + 72, s * gang * 0.3 - 90], 'z', { in: g });
  for (const s of ein ? [richt] : [1, -1]) b.kasten('Bodenführung', 'edelstahl', x - 26, x + 26, 0, 6, s * (gang / 2 + 35) - 25, s * (gang / 2 + 35) + 25, { in: g });
}
/** Flügeltür zweiflügelig: Aluminiumrahmen 40 × 40, Füllung Alu-Verbund 3 mm, Fenster Polycarbonat 4 mm */
function fluegeltuer(b, g0, { gang, hoehe, stoff, id }) {
  const [p, sch] = M('fluegel'), H = hoehe - 20, g = b.gruppe('Flügeltür', [6, 10, 0], { dreh: [0, 90, 0], in: g0 }), w = gang / 2 - 3; // x läuft quer zum Gang, z nach außen
  for (const s of [1, -1]) { const t = b.gruppe('Türflügel', [s * gang / 2, 0, 0], { in: g, bewegung: { art: 'tuer', id: `${id}${s > 0 ? 'a' : 'b'}`, name: 'Flügeltür', winkel: s > 0 ? 120 : -120 } }), a = s > 0 ? -w : 0, e = a + w, ym = 760;
    for (const [x0, x1, y0, y1, n] of [[a, a + p, 0, H, 'senkrecht'], [e - p, e, 0, H, 'senkrecht'], [a + p, e - p, 0, p, 'quer'], [a + p, e - p, H - p, H, 'quer'], [a + p, e - p, ym, ym + p, 'quer']]) b.prisma(`Rahmenprofil 40 × 40 ${n}`, stoff, { ...(n === 'quer' ? { o: [x0, y0, 0], u: Y, v: Z, t: x1 - x0 } : { o: [x0, y0, 0], u: Z, v: X, t: y1 - y0 }), kontur: rechteck(0, 0, p, p, 1.5), loecher: [rechteck(2.5, 2.5, p - 2.5, p - 2.5)], in: t });
    b.kasten('Alu-Verbundplatte 3 mm', stoff, a + p, e - p, p, ym, 18, 21, { in: t }); b.kasten(`Sichtfenster Polycarbonat ${sch} mm`, 'glas', a + p, e - p, ym + p, H - p, 18, 18 + sch, { in: t });
    const xg = s > 0 ? a + 20 : e - 20; for (const q of [1, -1]) { const z = q > 0 ? p : 0; b.rohr('Bügelgriff', 'edelstahl', 22, [[xg, 900, z], [xg, 900, z + q * 48], [xg, 1200, z + q * 48], [xg, 1200, z]], { ecke: 16, in: t }); } for (const y of [160, H / 2, H - 160]) b.zylinder('Türband', 'schwarz', 18, 110, [0, y - 55, p + 4], 'y', { in: t }); b.kasten('Türschließer', 'alu', s > 0 ? -330 : 90, s > 0 ? -90 : 330, H - 110, H - 50, -46, 0, { r: 4, in: t }); }
  for (const s of [1, -1]) b.kasten('Abdeckung', stoff, s > 0 ? gang / 2 + 2 : -gang / 2 - 60, s > 0 ? gang / 2 + 60 : -gang / 2 - 2, -8, hoehe + 6, 0, 3, { in: g }); b.kasten('Abdeckung oben', stoff, -gang / 2 - 60, gang / 2 + 60, hoehe + 6, hoehe + 66, 0, 3, { in: g });
}
/** Gangdach, Dacherhöhung und Gangenden zwischen zwei Rackreihen. g: Nullpunkt Gangmitte am Boden, Gang läuft in x. o wie bei einhausung(), dazu felder: Breiten der Dachelemente von links nach rechts, yr: Oberkante der Rackdächer, id: Kennung für die Türen */
export function gangBauen(b, g, o) {
  const { gang, felder, farbe, yr } = o, stoff = 'lack:' + farbe, n = felder.length, len = felder.reduce((a, x) => a + x, 0), kz = gang / 2, xs = felder.reduce((l, x) => [...l, l.at(-1) + x], [-len / 2]);
  // Dacherhöhung: Sandwich 20 mm, L 2.400, auf F- und L-Profil
  const eh = +o.erhoehung || 0, ya = yr + 1, L0 = 2400; /* mit nur einer Reihe liegt das Dach gegenüber auf dem Wandauflagewinkel */ if (eh) for (const s of o.reihen === 1 ? [-1] : [1, -1]) for (let x = -len / 2; x < len / 2 - 1; x += L0) { const l = Math.min(L0, len / 2 - x), q = b.gruppe('Dacherhöhung', [x, ya, s * (kz + 11)], { in: g }); b.wanne('Sandwichelement Dacherhöhung', stoff, { o: [s > 0 ? l : 0, 0, s * 10], u: s > 0 ? NX : X, v: Y, ...(s > 0 ? { u: X, o: [0, 0, 10] } : { u: NX, o: [l, 0, -10] }), b: l - 1, h: eh, t: 1, r: 1, kanten: { links: [18.8], rechts: [18.8], oben: [18.8], unten: [18.8] }, in: q }); b.kasten('Sandwichelement Innenblech', stoff, 0.5, l - 1.5, 1, eh - 1, s > 0 ? -10 : 9, s > 0 ? -9 : 10, { in: q }); b.kasten('Aluminium-F-Profil', 'alu', 0, l - 1, 0, 40, s > 0 ? 10.2 : -12.2, s > 0 ? 12.2 : -10.2, { in: q }); b.kasten('Aluminium-L-Profil', 'alu', 0, l - 1, eh, eh + 2, s > 0 ? -12 : -38, s > 0 ? 38 : 12, { in: q }); }
  // Gangdach: Polycarbonat 6 mm auf T-Profilen 50 × 50 × 2, je Rackbreite ein Feld. Der Steg steht nach oben zwischen den Platten (Bild Cooling-Katalog S. 24), so öffnen die Racktüren darunter frei.
  // Auflage je Seite 25 mm (angenommen): innerhalb der Dachschrauben der Racks
  const [tb, th, tt] = M('tprofil'), yd = ya + eh + (eh ? 2 : 0), lz = gang + 50, pc = M('dachplatte'), dach = b.gruppe('Gangdach', [0, yd, 0], { in: g });
  for (let i = 0; i <= n; i++) { const x = xs[i]; b.prisma('Aluminium-T-Profil 50 × 50 × 2', 'alu', { o: [x, 0, -lz / 2], u: X, v: Y, t: lz, kontur: rechteck(-tb / 2, 0, tb / 2, tt), in: dach }); b.prisma('Aluminium-T-Profil 50 × 50 × 2', 'alu', { o: [x + tt / 2, tt, -lz / 2], u: Z, v: Y, t: tt, kontur: rechteck(0, 0, lz, th - tt), loecher: i ? [60, lz - 60].map(a => kreis(a, VORREIBER, 12)) : [], in: dach, still: true }); }
  const mitLed = o.led ? Math.floor((n - 1) / 2) : -1, platte = (x0, x1) => { b.kasten('Dachplatte Polycarbonat 6 mm', 'glas', x0 + 2, x1 - 2, tt + 1, tt + 1 + pc, -lz / 2, lz / 2, { in: dach }); for (const s of [1, -1]) { b.kasten('Dichtband', 'schaum', x0 + 28, x1 - 28, tt, tt + 1, s * (lz / 2 - 20) - 5, s * (lz / 2 - 20) + 5, { in: dach, still: true }); /* Vorreiber im Steg: Kopf auf der einen, Zunge auf der anderen Seite, sie hält die Platte */ const zv = s * (lz / 2 - 60), yv = tt + VORREIBER; b.dreh('Vorreiber', 'schwarz', [[20, 4], [16, 3]], [x1 + tt / 2, yv, zv], 'x', { in: dach }); b.zylinder('Vorreiberwelle', 'zink', 10, tt + 6, [x1 - tt / 2 - 6, yv, zv], 'x', { in: dach, still: true }); b.prisma('Vorreiberzunge', 'zink', { o: [x1 - tt / 2 - 3, tt + 1 + pc + 0.2, zv - 8], u: Y, v: Z, t: 2.5, kontur: rechteck(0, 0, yv - tt - 1 - pc + 6, 16, 2), loecher: [kreis(yv - tt - 1 - pc - 0.2, 8, 10)], in: dach, still: true }); } };
  for (let i = 0; i < n; i++) { const x0 = xs[i], x1 = xs[i + 1]; if (i !== mitLed) { platte(x0, x1); continue; } const xm = x0 + 300, [ll, lb, lh] = M('led'), a = xm - lb / 2 - 150; platte(xm, x1); b.prisma('Aluminium-T-Profil 50 × 50 × 2', 'alu', { o: [xm, 0, -lz / 2], u: X, v: Y, t: lz, kontur: rechteck(-tb / 2, 0, tb / 2, tt), in: dach }); b.kasten('LED-Panel Gehäuse', 'weiss', a, a + lb, tt + 3, tt + lh, -ll / 2, ll / 2, { r: 2, in: dach }); b.kasten('LED-Panel Abdeckung', 'led:#FFFFFF', a + 8, a + lb - 8, tt + 1, tt + 3, -ll / 2 + 8, ll / 2 - 8, { in: dach }); if (lz > ll + 60) for (const s of [1, -1]) b.kasten('Füllblech', stoff, a, a + lb, tt + 1, tt + 3, s > 0 ? ll / 2 : -lz / 2, s > 0 ? lz / 2 : -ll / 2, { in: dach }); b.kasten('LED-Treiber', 'weiss', a + 60, a + 240, tt + lh, tt + lh + 32, -60, 60, { r: 3, in: dach }); }
  // Enden: Türen oder fester Gangabschluss
  const ym = yr - 40; for (const s of [1, -1]) { const e = b.gruppe(s > 0 ? 'Gangende rechts' : 'Gangende links', [s * (len / 2 + I('wandVor') + 2), 0, 0], { dreh: [0, s > 0 ? 0 : 180, 0], in: g }), id = `${o.id || ''}${s > 0 ? 'er' : 'el'}`;
    if (s < 0 && o.enden === 'eins') { const br = gang + 80, d = 22, hh = 800; for (let i = 0; i < 3; i++) { const y0 = 6 + i * hh, y1 = Math.min(y0 + hh - 1, yd - 2); if (y1 - y0 < 20) continue; const q = b.gruppe('Gangabschluss', [20, 0, 0], { in: e }); sandwich(b, q, 'Sandwichelement', stoff, { y0, y1, z0: -br / 2, z1: br / 2, dicke: d }); } for (const t of [1, -1]) { b.kasten('Aluminium-F-Profil', 'alu', 6, 8.5, 2, yd, t > 0 ? br / 2 - 44 : -br / 2 - 0.3, t > 0 ? br / 2 + 0.3 : -br / 2 + 44, { in: e }); b.kasten('Aluminium-L-Profil', 'alu', 6, 33, 2, yd, t > 0 ? br / 2 + 0.5 : -br / 2 - 2.5, t > 0 ? br / 2 + 2.5 : -br / 2 - 0.5, { in: e }); } }
    else if (o.tuer === 'fluegel') fluegeltuer(b, e, { gang, hoehe: ym, stoff, id }); else schiebetuer(b, e, { gang, hoehe: ym, stoff, elektrisch: o.tuer === 'elek', ein: o.reihen === 1, id, unten: o.sockel, richt: -s }); 
    if (eh) b.kasten('Schiebetürabdeckung oben', stoff, 2, 3.5, ym + 40, yd, -kz - 20, kz + 20, { in: e }); }
  if (o.reihen === 1) b.kasten('Wandauflagewinkel', 'alu', -len / 2, len / 2, yd - 50, yd, lz / 2 - 2, lz / 2, { in: g });
  return { yd, ym, len };
}
/** Außenmaße ohne Aufbau, auch für den Planer. v = Merkmale des Produkts */
export function einhausungMasse(v) {
  const T = +v.tiefe;
  const gang = +v.gang;
  const yr = I('fuss') + (+v.sockel || 0) + masse({ B: +v.breite, H: +v.hoehe, T }).A + I('dach');
  const eh = +v.erhoehung || 0;
  const yd = yr + 1 + eh + (eh ? 2 : 0);
  const ende = s => (s < 0 && v.enden === 'eins' ? 36 : v.tuer === 'fluegel' ? 66 : 96);
  return { breite: +v.racks * +v.breite + ende(1) + ende(-1), hoehe: Math.max(yd + M('tprofil')[1], v.tuer === 'elek' ? yr - 40 + 176 : 0), tiefe: +v.reihen === 1 ? Math.max(T + gang, 2 * gang + 74) : 2 * T + gang };
}
/** Ganze Einhausung mit Racks. o: { gang, H, T, B, n, farbe, tuer: mech | elek | fluegel, enden: beide | eins, erhoehung, led, reihen: 1 | 2, sockel }.
    grob: Racks als Bausteine in Fernansicht, tueren: 0 zu bis 1 auf, null = ohne Racktüren */
export function einhausung(o, { grob = false, tueren = 0 } = {}) {
  const b = new Bau('Einhausung');
  b.fern = grob;
  b.tuerStand = tueren || 0;
  const { gang, H, T, B, n, farbe } = o;
  const len = n * B;
  const g = b.gruppe('Einhausung', [0, 0, 0]);
  const racks = b.gruppe('IS-1 Racks (nur Ansicht)', [0, 0, 0]);
  const yr = I('fuss') + (o.sockel || 0) + masse({ B, H, T }).A + I('dach');
  const tuer = tueren === null ? 'ohne' : 'loch';
  for (const s of o.reihen === 1 ? [-1] : [-1, 1]) {
    const r = b.gruppe('Rackreihe', [0, 0, s * (gang / 2 + T / 2)], { dreh: [0, s > 0 ? 180 : 0, 0], in: racks });
    for (let i = 0; i < n; i++) {
      const seiten = n === 1 ? true : i === 0 ? 'links' : i === n - 1 ? 'rechts' : false;
      const rack = { B, H, T, farbe, vorn: tuer, hinten: tuer, geteiltH: B >= 800, seiten, sockel: o.sockel, sockelLuft: true, griff: 'standard', oeffnungV: REIHE.gang, oeffnungH: B >= 800 && n > 1 ? REIHE.hinten : undefined };
      const x = -len / 2 + (i + 0.5) * B;
      if (grob) b.baustein(`einhausung|${tuer}|${JSON.stringify(rack)}`, 'IS-1 Rack', (q, b) => { schrank(b, { ...rack, ebenen: false }, 0, q); }, { pos: [x, 0, 0], in: r, grob: true });
      else schrank(b, { ...rack, id: `r${s > 0 ? 'a' : 'b'}${i}` }, x, r);
    }
  }
  gangBauen(b, g, { ...o, felder: Array(n).fill(B), yr });
  b.masse = einhausungMasse({ tiefe: T, gang, sockel: o.sockel, breite: B, hoehe: H, racks: n, erhoehung: o.erhoehung, enden: o.enden, tuer: o.tuer, reihen: o.reihen });
  b.frei = true;
  b.ansichten = [
    { id: 'oben', name: 'Von oben', richtung: [-0.7, 1.3, 1] },
    { id: 'tuer', name: 'Tür', richtung: [1, 0.12, 0.25], ziel: [len / 2, H / 2, 0], groesse: 2600 },
    { id: 'gang', name: 'Im Gang', richtung: [1, 0.05, 0.02], ziel: [len / 2 - 300, H * 0.55, 0], groesse: 1900, offen: true },
  ];
  return b;
}
