/* =====================================================================
   Komplettlösungen auf Basis IS-1: Sockelgestell, Filialschrank, Micro DC und Mini DC
   ---------------------------------------------------------------------
   Maße: masse.js (Gruppe edge). Aufbau der Micro und Mini DC nach Bedienungsanleitung Edge Rack/Row (21.12.2023, S. 13–23),
   den Produktseiten (freie Höheneinheiten je Leistungsstufe) und den Produktfotos.
   Inhalt
     1. Sockelgestell: gestell (auch raum.js), gestellBauen
     2. Gemeinsame Teile: Lüfterhaube, Austrittsgitter, Tür mit kurzem Fenster, PDUs, Einbauten
     3. Filialschrank: filialPlan (Rechnung ohne 3D), filialeBauen
     4. Micro und Mini DC: STUFEN, edgePlan (Rechnung ohne 3D), edgeBauen, Stromschienen auf dem Dach
   ===================================================================== */
import { Bau, X, Y, Z, rechteck, feldMitte, kreis, langloch, vieleck, kreuz, lageVon, anwenden } from './kern.js';
import { mass, N } from './masse.js';
import { schrank, seitenwand, fuesse, luefter, masse, HE_ZAHL, REIHE } from './is1.js';
import { sideCooler, slotIn } from './kuehler.js';
import { inRackDlc } from './fluessig.js';
import { kaltwassersatz } from './kaltwasser.js';
import { usvModul, meldefeld, verteilfeld, rms } from './geraete.js';
import { pduSenkrecht } from './einbau.js';
import { PDU_ARTEN } from './pdu-arten.js';
import { belegung, nameVon } from './belegung.js';
import { TECHNIK } from './technik.js';
import { einsetzen } from './rack.js';

const M = n => mass('edge', n), I = n => mass('is1', n), HE = N.he;

/* ---------- 1. Sockelgestell ---------- */
/** Aufbauhöhe → Stufen von unten (Factsheet: 200 und 300, kombinierbar bis 600) */
export const GESTELL = { 200: [200], 300: [300], 400: [200, 200], 500: [300, 200], 600: [300, 300] };

/** U-Profil aus Blech, Öffnung nach unten: aussen = Mitte der Oberkante an der Außenseite, ein = Richtung nach innen */
function randprofil(b, name, stoff, { aussen, ein, l, w, h, h2 = h, t = 2, in: ziel }) {
  const ab = [0, -1, 0], lang = kreuz(ein, ab), o = aussen.map((v, i) => v - lang[i] * l / 2);
  b.kant(name, stoff, { o, u: ein, v: ab, laenge: l, punkte: [[0, h], [0, 0], [w, 0], [w, h2]], t, r: 2, in: ziel });
}
/** Gekanteter Eckpfosten mit Lochgruppen 2 × 2 und Langlöchern; sx, sz = Ecke, a = Schenkel, t = Blech */
function eckpfosten(b, stoff, { x, z, sx, sz, y, l, a, t, in: ziel }) {
  const ex = [-sx, 0, 0], ez = [0, 0, -sz], [u, v] = sx * sz < 0 ? [ex, ez] : [ez, ex], loch = d => {
    if (b.fern) return [];
    const aus = [];
    for (let q = 32; q < l - 24; q += 50) {
      if ((q - 32) % 100 === 0) for (const i of [-10, 10]) for (const j of [-10, 10]) aus.push(kreis(q + i, d + j, 7));
      else aus.push(langloch(q, d, 22, 8));
    }
    return aus;
  };
  b.kant('Eckpfosten', stoff, { o: [x, y, z], u, v, laenge: l, punkte: [[0, a], [0, 0], [a, 0]], t, r: 2, loecher: [loch(a / 2 - 3), loch(a / 2 + 3)], in: ziel });
}
/** Gestell unter ein Rack oder einen SideCooler. enden: seitliche Blenden links und rechts. Rückgabe: Höhe der Oberkante */
export function gestell(b, ziel, { B, T, hoehe, x = 0, farbe, enden = [true, true], blenden: mitBlenden = true }) {
  const { C, F } = masse({ B, H: 2000, T }), g = b.gruppe('Sockelgestell', [x, 0, 0], { in: ziel }), st = 'lack:' + farbe, fu = 25;
  const ax = C / 2 - 1.5, az = F / 2 - 1.5, [pf0, t] = M('gestellPfosten'), pf = mitBlenden ? pf0 : 40, [rb, rh] = M('gestellRahmen'), kn = Math.min(M('gestellKnoten'), ax - 6), stufen = GESTELL[hoehe];
  // Fußteller Ø 60: am schmalen Pfosten rücken sie nach innen, damit zwei Gestelle nebeneinander passen
  const fx = Math.max(pf / 2, I('fussD') / 2 - 2);
  fuesse(b, g, [-ax + fx, ax - fx], [-az + pf / 2, az - pf / 2], fu);
  let y = fu;   // Ohne Blenden (Serverraum) sind die Pfosten 40 mm breit: dort laufen die Stammkabel im Doppelboden dicht vorbei
  stufen.forEach((h0, i) => {
    const h = i ? h0 : h0 - fu, oben = i === stufen.length - 1, stufe = b.gruppe(`Stufe ${h0}`, [0, 0, 0], { in: g });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) eckpfosten(b, st, { x: sx * ax, z: sz * az, sx, sz, y, l: h - (oben ? t : 0.5), a: pf, t, in: stufe });
    // Umlaufender Rahmen oben; an der Fuge zwischen zwei Stufen nur seitlich und hinten, vorn bleibt der Zugang frei
    const yo = y + h - (oben ? t : 1), name = oben ? 'Rahmen' : 'Strebe', w = oben ? rb : 20;
    for (const s of oben ? [-1, 1] : [-1]) randprofil(b, `${name} quer`, st, { aussen: [0, yo, s * az], ein: [0, 0, -s], l: 2 * (ax - pf - 1), w, h: rh, h2: oben ? 14 : rh, t, in: stufe });
    for (const s of [-1, 1]) randprofil(b, `${name} längs`, st, { aussen: [s * ax, yo, 0], ein: [-s, 0, 0], l: 2 * (az - pf - 1), w, h: rh, h2: oben ? 14 : rh, t, in: stufe });
    if (oben) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const u = [-sx, 0, 0], v = [0, 0, -sz], [p, q] = kreuz(u, v)[1] > 0 ? [u, v] : [v, u];
      b.prisma('Knotenblech', st, { o: [sx * ax, y + h - t, sz * az], u: p, v: q, t, kontur: vieleck([[0, 0], [kn, 0], [kn, rb - 8], [rb - 8, kn], [0, kn]]), loecher: [kreis(20, 20, 13), kreis(kn - 16, 16, 9), kreis(16, kn - 16, 9)], blech: true, in: stufe });
    }
    if (mitBlenden) gestellBlenden(b, stufe, { C, F, y, h, st, enden });
    y += h;
  });
  return y;
}
/** Abnehmbare Blenden einer Stufe: je zwei Schrauben auf halber Höhe */
function gestellBlenden(b, ziel, { C, F, y, h, st, enden }) {
  const rand = M('gestellSchraube'), eine = (name, pos, dreh, l) => {
    const m = b.gruppe('Blende', pos, { dreh: [0, dreh, 0], in: ziel });
    b.wanne(name, st, { b: l, h: h - 3, t: 1.5, r: 1.5, loecher: [rand, l - rand].map(a => kreis(a, (h - 3) / 2, 7)), in: m });
    for (const a of [rand, l - rand]) b.schraube([a, (h - 3) / 2, 0], 'z', { d: 12, kopf: 2.4, in: m });
  };
  for (const s of [1, -1]) eine('Blende vorn/hinten', [-s * C / 2, y + 1.5, s * (F / 2 + 1.5)], s > 0 ? 0 : 180, C);
  [-1, 1].forEach((s, i) => { if (enden[i]) eine('Blende seitlich', [s * (C / 2 + 1.5), y + 1.5, s * F / 2], s > 0 ? 90 : -90, F); });
}
export function gestellBauen(w) {
  const b = new Bau('IS-1 Sockelgestell'), n = +w.anzahl, B = +w.breite, T = +w.tiefe, h = +w.hoehe, H = 2000, mitRack = w.ansicht === 'rack';
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * B, links = i === 0, rechts = i === n - 1;
    gestell(b, b.wurzel, { B, T, hoehe: h, x, farbe: w.farbe, enden: [links, rechts] });
    if (!mitRack) continue;
    const g = b.gruppe(B === 300 ? 'SideCooler (nur Ansicht)' : 'IS-1 Rack (nur Ansicht)', [0, h, 0]);
    if (B === 300) sideCooler(b, { art: 'enterprise', H, T, farbe: w.farbe, bauform: 'O', module: 5, anschluss: 'S', sockel: 0, gestell: true }, g, x, `k${i}`);
    else schrank(b, { B, H, T, farbe: w.farbe, vorn: 'loch', hinten: 'loch', seiten: n === 1 ? true : links ? 'links' : rechts ? 'rechts' : false, griff: 'standard', gestell: true, id: `r${i}` }, x, g);
  }
  b.masse = { breite: B * n, hoehe: h + (mitRack ? H : 0), tiefe: T };
  b.ansichten = [{ id: 'unten', name: 'Gestell', richtung: [0.6, 0.45, 1], ziel: [0, h / 2, 0], groesse: Math.max(B * n, T) * 1.1 }, { id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.25, -1.3] }];
  return b;
}

/* ---------- 2. Gemeinsame Teile ---------- */
/** Lamellengitter b × h, Mitte im Nullpunkt, Blick +z; Rahmen steht 5 mm vor */
function lamellengitter(b, g, br, h, { n = Math.round(h / 12), farbe = '#9BA1A5', rahmen = null } = {}) {
  const st = `kunststoff:${farbe}`, ib = br - 20, ih = h - 20;
  b.prisma('Gitterrahmen', rahmen || st, { o: [-br / 2, -h / 2, 0], t: 5, kontur: rechteck(0, 0, br, h, 3), loecher: [rechteck(10, 10, br - 10, h - 10, 1)], in: g });
  for (let i = 0; i < n; i++) b.prisma('Lamelle', st, { o: [-ib / 2, -ih / 2 + 1 + i * (ih - 9) / (n - 1), 2.6], u: X, v: [0, 0.83, -0.56], t: 1.5, kontur: rechteck(0, 0, ib, 12), in: g, still: i > 0 });
  b.kasten('Filtermatte', 'schaum', -ib / 2, ib / 2, -ih / 2, ih / 2, -11, -8, { in: g, still: true });
}
/** Lüfterhaube auf der Fronttür: Blechkasten mit Lamellengitter, dahinter ein großer oder zwei kleine Lüfter. Rückgabe wie vorsatz in tuer() */
function haube(w, stoff, art, zwei) {
  const [hb, hh, ht] = M(art), [lage, y0] = M('haubeLage'), cx = w * lage, cy = y0 + hh / 2, ob = hb - 50, oh = hh - 50;
  return { loch: feldMitte(cx, cy, ob, oh, 3), bauen: (b, tg, lx, f) => {
    const g = b.gruppe('Lüfterhaube', [lx + cx, cy, f + ht], { in: tg }), kante = [ht - 0.5], gb = hb - 24, gh = hh - 24;
    g.beiwerk = true; // Anbauteil vor der Tür, zählt nicht zur Schranktiefe aus dem Datenblatt
    b.wanne('Lüfterhaube', stoff, { o: [-hb / 2, -hh / 2, 0], b: hb, h: hh, t: 1.5, r: 2, kanten: { links: kante, rechts: kante, oben: kante, unten: kante }, loecher: [feldMitte(hb / 2, hh / 2, gb - 14, gh - 14, 2)], in: g });
    lamellengitter(b, b.gruppe('Gitter', [0, 0, 0], { in: g }), gb, gh, { n: zwei ? 24 : 22 });
    for (const x of [-1, 1]) for (const y of [-1, 1]) b.schraube([x * (hb / 2 - 7), y * (hh / 2 - 7), 0], 'z', { d: 7, kopf: 2, stoff: 'schwarz', in: g });
    b.prisma('Lüfterplatte', 'zink', { o: [-ob / 2 - 8, -oh / 2 - 8, -ht + 2], t: 1.5, kontur: rechteck(0, 0, ob + 16, oh + 16, 3), loecher: zwei ? [-1, 1].map(s => kreis(ob / 2 + 8, oh / 2 + 8 + s * 66, 114)) : [kreis(ob / 2 + 8, oh / 2 + 8, 164)], in: g });
    if (zwei) for (const s of [-1, 1]) luefter(b, g, [0, s * 66, -ht + 42], 'z');
    else luefter(b, g, [0, 0, -ht + 55], 'z', 172, 51);
  } };
}
/** Austrittsgitter mit Lochausschnitt für Seitenwand oder Rücktür: Mitte „oben“ unter der Oberkante */
const austritt = ([a, oben], stoff) => ({
  loecher: (br, h) => [feldMitte(br / 2, h - oben, a - 18, a - 18, 3)],
  bauen: (b, g, br, h, x0 = 0, z = 0) => lamellengitter(b, b.gruppe('Austrittsfilter', [x0 + br / 2, h - oben, z], { in: g }), a, a, { n: 18, rahmen: stoff }),
});
/** Breite und Höhe der Tür eines Schranks */
const tuerMass = (B, H) => { const m = masse({ B, H, T: 1000 }); return [m.C - 2 * I('tuerLuft'), m.A - 2 * I('tuerRand')]; };
/** Kurzes Fenster über der Lüfterhaube (Micro DC 2) */
function kurzesFenster(w, h) {
  const br = I('scheibe'), x = (w - br) / 2, y0 = h * M('fensterKurz'), y1 = h - I('scheibeRand'), u = I('glasRand');
  return { loch: rechteck(x, y0, x + br, y1, 2), bauen: (b, g, lx, f) => { const z = f - I('tuerBlech') - 0.5; b.kasten('Sichtscheibe ESG', 'glas', lx + x - u, lx + x + br + u, y0 - u, y1 + u, z - I('glas'), z, { r: 3, in: g }); } };
}
/** Licht im Innenraum für einen einzelnen Schrank, der nicht auf dem Boden steht (sonst macht das schrank() selbst) */
const LICHT = { glas: 0.85, zu: 0, zu2: 0, ohne: 1 };
function innenraum(b, s, { y = 0, vorn, hinten }) {
  const auf = Object.fromEntries([['v0', 'vorn', vorn], ['h0', 'hinten', hinten], ['h0l', 'hinten', hinten], ['h0r', 'hinten', hinten]].filter(q => q[2] !== 'ohne').map(([k, a]) => [s.id + k, a]));
  b.innen = { b: s.C / 2 + 3, t: s.F / 2 + 4, y0: y + s.y0, y1: y + s.oben + 2, vorn: vorn === 'kurz' ? 0.5 : LICHT[vorn] ?? 1, hinten: LICHT[hinten] ?? 1, seiten: 0, boden: 0, tueren: auf };
}
/** PDU der Auswahl. Ältere Planungen und Links ohne dieses Merkmal bekommen die Vorgabe, in 1.200 mm Höhe die kurze Bauart */
/* 3 × 63 A (63e Messung am Eingang, 63s schaltbar) nennt der Power-Katalog nur auf Anfrage, ohne Länge und Dosen: gezeichnet ist die größte Bauform mit 3 × 32 A */
const PDU_63 = { '63e': '7860208', '63s': '7860218' };
const pduArt = w => PDU_ARTEN[PDU_63[w.pdu] || w.pdu] || PDU_ARTEN[+w.hoehe === 1200 ? '7860100' : '7860206'];
/** Lage der senkrechten PDUs hinter der hinteren Ebene: Abstand von der Mitte und Tiefe. eng: Abstand der PDU-Mitte von der Seite, wenn neben den Geräten kein Platz ist (600 mm breites Rack, Slot-InCooler), D = lichte Breite dort */
function pduOrt({ B, H, T, vorn = I('vorn') }, { eng, D }) {
  const m = masse({ B, H, T }), zh = m.F / 2 - vorn - I('ebene')[T];
  return { x: eng ? (D ?? m.D) / 2 - eng : (m.D / 2 + 254) / 2, z: eng ? Math.min(zh - 69, -m.F / 2 + 95) : zh + 14 };
}
/** Die Zuleitung verlässt die PDU 26 mm vor ihrer Rückseite; dort sitzen auch die Verschraubungen im Dach. Im Bodenblech rücken sie um boden nach vorn, frei vom hinteren Querträger */
const pduAusgaenge = (ort, zahl, d, boden = 0) => [-1, 1].slice(0, zahl).map(q => [q * ort.x, ort.z + 26 + boden, d + 9]);
const BODEN_VOR = 9;
/** Bis zu zwei PDUs, links Feed A, rechts Feed B. Rückgabe wie in rack.js: Dosen, Ende der Zuleitung, Kopf; fest = die Zuleitung verlegt diese Datei */
function pduPaar(b, s, art, ort, { kopf, zahl = 2 }) {
  const yi = s.y0 + s.p, L = art.L, frei = s.BH - L, y = kopf === 'unten' ? Math.min(frei - 5, Math.max(frei / 2, 190)) : Math.max(10, Math.min(frei / 2, frei - 100));
  return [-1, 1].slice(0, zahl).map(q => {
    const pg = pduSenkrecht(b, s.g, { x: q * ort.x, y: yi + y, z: ort.z, kopf, art: { ...art, leitung: null } }), m = lageVon(pg);
    return { dosen: pg.dosen.map(([x, a, gruppe, phase]) => Object.assign(anwenden(m, [x, 0, 1]), { art: a, gruppe, phase })), ende: anwenden(m, [L + 20, 0, -26]), kopf, fest: true };
  });
}
const fest = (b, name, d, punkte, ziel, ecke = d * 2.4) => { if (!b.fern) b.kabel(name, 'kabel:#17181A', d, punkte, { ecke, in: ziel }); };
/** Kabelverschraubung auf Dach oder Bodenblech, Öffnung im Blech: dachLoecher und bodenLoecher in schrank() */
const verschraubung = (b, ziel, [x, y, z], d, achse = 'y') => b.dreh(`Verschraubung für ${d} mm`, 'schwarz', [[d + 14, 5], [d + 11, 12], [d + 5, 8]], [x, y, z], achse, { in: ziel });
/** Gerät einer festen Belegung einbauen; platz = Gruppe mit Unterkante bei y = 0 und Front der 19-Zoll-Ebene bei z = 0 */
const FESTE = {
  usv: (b, g, q) => usvModul(b, g, { he: q.hoehe, art: q.art, T: q.tiefe || 680 }),
  powerbox: (b, g, q) => verteilfeld(b, g, { he: q.hoehe, T: M('powerboxT') }),
  brand: (b, g, q) => meldefeld(b, g, undefined, { he: q.hoehe }),
  rms: (b, g) => rms(b, g, '842'),
  dlc: () => 0,
};
const festeGeraete = (b, s, liste) => { const e = s.ebenen[0]; for (const q of liste) FESTE[q.was](b, b.gruppe(q.name, [e.x, e.y + q.unten * HE, e.zv], { in: e.gruppe }), q); };
/** Bestückung eines Abteils: Teilplan herausziehen und mit den Bauteilen des IS-1 Racks einsetzen (rack.js) */
function bestuecken(b, s, w, plan, feld, { pdus, D = s.D }) {
  const teil = { ...plan, kein: [], plaetze: plan.plaetze.filter(p => p.feld === feld).map(p => ({ ...p, feld: 0 })) };
  einsetzen(b, s.g, { ...s, D }, { ...w, boden: 'zu', kabel: 'ohne', luft: 'nein' }, teil, { pdus, grob: !!b.fern });
}
const planVon = (w, felder, vorbelegt, tiefe) => belegung({ ...w, monitoring: 'nein', brand: 'ohne', tiefe }, felder, vorbelegt);
const planHinweise = (b, plan) => { b.plan = plan; for (const id of plan.kein) if (!TECHNIK[id]) b.hinweise.push(`${nameVon(id)}: kein Platz mehr`); };
/** Feste Belegung [{ feld, unten … }] → [{ he, hoehe, name }], Höheneinheiten über alle Abteile durchgezählt */
const alsVorbelegt = (liste, felder) => liste.map(q => ({ he: felder.slice(0, q.feld).reduce((a, x) => a + x, 0) + q.unten + 1, hoehe: q.hoehe, name: q.name })).sort((a, c) => a.he - c.he);

/* ---------- 3. Filialschrank ---------- */
/** Rechnung ohne 3D: Außenmaß, Höheneinheiten, feste Belegung */
export function filialPlan(w) {
  const B = +w.breite, H = +w.hoehe, T = +w.tiefe, pal = w.palette === 'ja', [ph, seite, vor] = M('palette'), [rt, , rs] = M('rammschutz'), felder = [HE_ZAHL[H] || 43], liste = [];
  if (w.usv === 'ja') liste.push({ was: 'usv', feld: 0, unten: 0, hoehe: 3, name: 'USV', art: 'haupt', tiefe: Math.min(600, T - 260) });
  if (w.monitoring === 'ja') liste.push({ was: 'rms', feld: 0, unten: felder[0] - 1, hoehe: 1, name: 'iQdata RMS 842+' });
  return { felder, liste, vorbelegt: alsVorbelegt(liste, felder), einbautiefe: T, vor: pal ? vor + rt : 0, masse: { breite: B + (pal ? 2 * (seite + rs) : 0), hoehe: H + (pal ? ph : 0), tiefe: T + (pal ? vor + rt : 0) } };
}
export function filialeBauen(w, { grob = false, tueren = 0 } = {}) {
  const b = new Bau('Filialschrank'), P = filialPlan(w), B = +w.breite, H = +w.hoehe, T = +w.tiefe, pal = w.palette === 'ja', stoff = 'lack:' + w.farbe, yp = pal ? M('palette')[0] : 0, r = b.gruppe('Lage', [0, yp, 0]), offen = tueren === null;
  b.fern = grob;
  b.tuerStand = tueren || 0;
  const zahl = +w.pdus || 0, matten = w.daemmung === 'ja', { D, C } = masse({ B, H, T }), ort = pduOrt({ B, H, T }, { eng: B < 800 ? 36 : 0, D });
  const [tw, th] = tuerMass(B, H), aktiv = w.tuer !== 'glas', h = haube(tw, stoff, 'haubeKlein', false), aus = austritt(M('filialAustritt'), stoff);
  const s = schrank(b, { B, H, T, farbe: w.farbe, vorn: offen ? 'ohne' : w.tuer === 'glas' ? 'glas' : 'zu', hinten: offen ? 'ohne' : 'zu', seiten: true, dachZu: true, wand54: w.schutzart === '54', bodenblech: true, bodenLoecher: pduAusgaenge(ort, zahl, 13, B < 800 ? 0 : BODEN_VOR), griff: griffArt(w), vorsatz: aktiv ? { loecher: [h.loch], bauen: h.bauen } : null, wandVorsatz: aktiv ? aus : null,
    vorsatzH: matten ? { bauen: (b2, g, lx, f) => b.kasten('Akustikmatte 20 mm', 'schaum', lx + 75, lx + tw - 75, 104, th - 104, f - I('tuerBlech') - 20.5, f - I('tuerBlech') - 0.5, { r: 4, in: g }) } : null }, 0, r), yi = s.y0 + s.p;
  innenraum(b, { ...s, id: '' }, { y: yp, vorn: offen ? 'ohne' : aktiv ? 'zu' : 'glas', hinten: offen ? 'ohne' : 'zu' });
  // Matten 20 mm innen an den Seitenwänden, zwischen den Pfosten und der Mittelstrebe (Dicke und Lage angenommen)
  const felderZ = T >= I('wandTeilung') ? [[-s.G / 2 + 8, -24], [24, s.G / 2 - 8]] : [[-s.G / 2 + 8, s.G / 2 - 8]];
  if (matten) for (const k of [-1, 1]) for (const [z0, z1] of felderZ) b.kasten('Akustikmatte 20 mm', 'schaum', ...[k * (C / 2 - 21.5), k * (C / 2 - 1.5)].sort((p, q) => p - q), yi + 10, yi + s.BH - 420, z0, z1, { in: s.g });
  festeGeraete(b, s, P.liste);
  const pdus = pduPaar(b, s, pduArt(w), ort, { kopf: 'unten', zahl });
  for (const p of pdus) bodenZuleitung(b, s, p, B < 800 ? 0 : BODEN_VOR);
  const plan = planVon(w, P.felder, P.vorbelegt, P.einbautiefe);
  planHinweise(b, plan);
  bestuecken(b, s, w, plan, 0, { pdus, D });
  if (pal) rammschutzpalette(b, s);
  b.masse = P.masse;
  b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.25, -1.3] }, { id: 'unten', name: pal ? 'Rammschutz' : 'Lüfterhaube', richtung: [0.6, 0.4, 1], ziel: [0, 240, T / 2], groesse: 900 }, { id: 'innen', name: 'Innenraum', richtung: [0.3, 0.15, 1], offen: true }];
  return b;
}
/** Netzleitung einer PDU mit Einspeisung unten: Bogen nach unten durch das Bodenblech */
function bodenZuleitung(b, s, p, vor) {
  const [x, y, z] = p.ende, yb = s.y0 + 12;
  if (b.fern) return;
  fest(b, 'PDU-Zuleitung', 13, vor ? [[x, y, z], [x, y - 30, z], [x, y - 80, z + vor], [x, 3, z + vor]] : [[x, y, z], [x, 3, z]], s.g);
  verschraubung(b, s.g, [x, yb, z + vor], 13);
}
/** Stahlpalette mit Einfahröffnungen, verzinkten Seitenschienen und abnehmbarem Rammschutz vorn */
function rammschutzpalette(b, { C, F }) {
  const gelb = 'lack:1023', p = b.gruppe('Rammschutzpalette', [0, 0, 0]), [ph, seite, vor] = M('palette'), [rt, rh, rs] = M('rammschutz'), xa = C / 2 + 1.5 + seite, z0 = -F / 2 - 1.5, z1 = F / 2 + 1.5 + vor, schiene = 3, xi = xa - schiene;
  b.wanne('Palettenplatte', gelb, { o: [-xi + 0.5, ph, z0], u: Z, v: X, b: z1 - z0, h: 2 * xi - 1, t: 3, r: 3, kanten: { links: [26], rechts: [26], oben: [26], unten: [26] }, in: p });
  // Drei Reihen Füße mit durchgehenden Kufen: von vorn zwei Einfahröffnungen für den Hubwagen
  for (const x of [-xi + 52, 0, xi - 52]) {
    b.wanne('Kufe', gelb, { o: [x - 50, 5, z0 + 4], u: Z, v: X, b: z1 - z0 - 8, h: 100, t: 5, r: 3, in: p });
    for (const z of [z0 + 64, (z0 + z1) / 2, z1 - 64]) b.kasten('Palettenfuß', gelb, x - 42, x + 42, 5.2, ph - 3.2, z - 55, z + 55, { r: 4, achse: 'y', in: p });
  }
  for (const k of [-1, 1]) {
    // Seitenschiene: C-Profil über die ganze Höhe, oben auf die Platte gekantet
    const ein = [-k, 0, 0], ab = [0, -1, 0], lang = kreuz(ein, ab), o = [k * xa, ph + 3.4, lang[2] > 0 ? z0 : z1];
    b.kant('Seitenschiene', 'zink', { o, u: ein, v: ab, laenge: z1 - z0, punkte: [[0, ph - 2], [0, 0], [44, 0]], t: schiene, r: 3, in: p });
    for (const y of [ph - 28, 32]) for (const z of [z0 + 40, z1 - 24]) b.schraube([k * xa, y, z], k > 0 ? 'x' : '-x', { d: 13, kopf: 5, in: p });
  }
  // Rammschutz: gekanteter Kasten, seitlich nach unten zurückgeschrägt, mit zwei Schrauben je Seite und zwei von oben
  const xr = xa + rs, zv = z1 + rt, r = b.gruppe('Rammschutz', [0, 0, 0], { in: p }), wange = vieleck([[-8, rh - 1], [-1, rh - 8], [-1, 19], [-8, 12], [-20, 12], [-rt + 4, rh * 0.62], [-rt + 4, rh - 1]]);
  b.kant('Rammschutz', 'zink', { o: [-xr, 8, zv], u: Y, v: Z, laenge: 2 * xr, punkte: [[rh - 6, -rt], [rh - 6, 0], [0, 0], [0, -20]], t: 3, r: 4, loecher: [], in: r });
  for (const k of [-1, 1]) {
    b.prisma('Rammschutz Wange', 'zink', { o: [k > 0 ? xr : -xr + 3, 0, zv - 3], u: Z, v: Y, t: 3, kontur: wange, blech: true, in: r });
    for (const y of [32, rh - 34]) b.schraube([k * (xr - 26), y, zv], 'z', { d: 11, kopf: 3, stoff: 'schwarz', in: r });
    b.schraube([k * (xr - 90), rh + 2, zv - rt / 2], 'y', { d: 15, kopf: 3, stoff: 'schwarz', in: r });
  }
}
const griffArt = w => (!w.schloss || w.schloss === 'griff' ? 'standard' : w.schloss);

/* ---------- 4. Micro DC und Mini DC ---------- */
/** Leistungsstufen. teile: r = Rack, s = SideCooler, von links nach rechts (Produktfotos). usv: Module von unten [Bauart, HE].
    kva, minuten, cosphi: USV-Leistung und Überbrückung bei voller Last mit diesem Leistungsfaktor; phasen: Einspeisung des Systems (Produktseiten, Edge-Konfigurator) */
export const STUFEN = {
  micro: {
    2: { teile: 'r', kuehlung: 'luft', usv: [['lamellen', 2]], powerbox: false, kva: 3, minuten: 6, cosphi: 1, phasen: 1 },
    6: { teile: 'r', kuehlung: 'slot', usv: [['batterie', 3], ['mitte', 2]], powerbox: true, kva: 6, minuten: 12, cosphi: 0.7, phasen: 1 },
    10: { teile: 'rs', kuehlung: 'side', usv: [['batterie', 3], ['mitte', 3], ['anschluss', 3]], powerbox: true, kva: 10, minuten: 15, cosphi: 0.7, phasen: 3 },
    50: { teile: 'rs', kuehlung: 'dlc', usv: [], powerbox: false, kva: 50, minuten: 8, cosphi: 0.8, phasen: 3 },
  },
  mini: {
    10: { teile: 'rr', kuehlung: 'slot', module: 3, kva: 10, minuten: 15, cosphi: 0.7, phasen: 3 },
    15: { teile: 'rsr', kuehlung: 'side', module: 5, kva: 15, minuten: 19, cosphi: 0.8, phasen: 3 },
    20: { teile: 'rsrr', kuehlung: 'side', module: 5, kva: 20, minuten: 22, cosphi: 0.8, phasen: 3 },
    30: { teile: 'rrsrr', kuehlung: 'side', module: 7, kva: 30, minuten: 22, cosphi: 0.8, phasen: 3 },
  },
};
for (const q of Object.values(STUFEN.mini)) { q.powerbox = true; q.usv = Array.from({ length: q.module }, (_, i) => [i === q.module - 1 ? 'haupt' : 'modul', 3]); }
/** Kälteleistung → Kaltwassersatz der Außeneinheit in kW (Auslegung wie auslegung.js) */
export const AUSSEN = { 6: [11], 10: [11], 15: [27], 20: [27], 30: [47], 50: [27, 27] };
/** Höhe des Sockels: „100“, „200“ = Sockel, „g300“ = Sockelgestell */
const sockelVon = w => { const t = String(w.sockel || '0'); return t[0] === 'g' ? { gestell: +t.slice(1), sockel: 0 } : { gestell: 0, sockel: +t }; };

/** Rechnung ohne 3D: Außenmaß, Höheneinheiten je Rack und feste Belegung. Mit allen Vorgaben bleiben genau die Höheneinheiten der Produktseiten frei */
export function edgePlan(w, art) {
  const S = STUFEN[art][w.leistung], H = +w.hoehe || 2200, n = HE_ZAHL[H], teile = [...S.teile], breiten = teile.map(t => (t === 'r' ? M('mdcMass')[0] : mass('kuehl', 'side'))), racks = teile.filter(t => t === 'r').length, felder = Array(racks).fill(n), liste = [], { gestell: gh, sockel } = sockelVon(w);
  let unten = 0, oben = n;
  const hoch = (was, hoehe, name, feld = 0) => { liste.push({ was, feld, unten: feld ? n - hoehe : (oben -= hoehe), hoehe, name }); }, tief = q => { liste.push({ feld: 0, unten, ...q }); unten += q.hoehe; };
  const loeschung = w.brand === '2';
  if (w.brand && w.brand !== 'ohne') hoch('brand', +w.brand, loeschung ? 'Brandfrüherkennung und Löschung' : 'Brandfrüherkennung');
  if (w.monitoring === 'ja') hoch('rms', 1, 'iQdata RMS 842+');
  // Ab drei Racks weitere Lösch- und Meldeeinheiten rechts vom SideCooler (Anleitung S. 23, Foto Mini DC 30). Zusammen 3 HE laut freier Höheneinheiten; Aufteilung 2 + 1 angenommen
  if (loeschung && racks > 2) { hoch('brand', 2, 'Löscheinheit', racks - 2); hoch('brand', 1, 'Brandfrüherkennung', racks - 1); }
  if (S.kuehlung === 'dlc') tief({ was: 'dlc', hoehe: Math.ceil(mass('kuehl', 'dlc')[1] / HE - 0.05), name: 'InRack DLC' });
  if (w.usv !== 'nein') for (const [bauart, hoehe] of S.usv) tief({ was: 'usv', art: bauart, hoehe, name: ['batterie', 'modul'].includes(bauart) ? 'USV, Batterien' : bauart === 'anschluss' ? 'USV, Anschlusseinheit' : `USV ${S.kva} kVA` });
  if (S.powerbox) tief({ was: 'powerbox', hoehe: M('powerbox'), name: 'Powerbox' });
  const breite = breiten.reduce((a, c) => a + c, 0), schienen = art === 'mini' ? M('schienenGestell')[2] + M('abgang')[1] + I('fuss') - I('abzugH') + I('dach') : 0;
  return { S, H, n, teile, breiten, racks, felder, liste, vorbelegt: alsVorbelegt(liste, felder), gestell: gh, sockel, einbautiefe: +w.tiefe - (S.kuehlung === 'dlc' ? mass('kuehl', 'dlcVorn') - I('vorn') : 0), masse: { breite, hoehe: H + gh + sockel + schienen, tiefe: +w.tiefe } };
}
export function edgeBauen(w, art, { grob = false, tueren = 0 } = {}) {
  const b = new Bau(art === 'mini' ? 'Mini DC' : 'Micro DC'), P = edgePlan(w, art), { S, H, teile, breiten, sockel } = P, T = +w.tiefe, B = M('mdcMass')[0], stoff = 'lack:' + w.farbe, offen = tueren === null, slot = S.kuehlung === 'slot', dlc = S.kuehlung === 'dlc', luft = S.kuehlung === 'luft', letzte = teile.length - 1;
  b.fern = grob;
  b.tuerStand = tueren || 0;
  const wurzel = b.gruppe('Lage', [0, P.gestell, 0]), racks = [], pdu = pduArt(w), plan = planVon(w, P.felder, P.vorbelegt, P.einbautiefe);
  planHinweise(b, plan);
  const oeffnung = teile.length > 1 ? { oeffnungV: REIHE.vorn, oeffnungH: w.hinten === 'zu2' ? REIHE.hinten : undefined } : {};
  let x = -P.masse.breite / 2;
  teile.forEach((t, i) => {
    const mitte = x + breiten[i] / 2;
    x += breiten[i];
    if (P.gestell) gestell(b, b.wurzel, { B: breiten[i], T, hoehe: P.gestell, x: mitte, farbe: w.farbe, enden: [i === 0, i === letzte] });
    if (t === 's') { seitenkuehler(b, wurzel, w, P, { mitte, ende: i === letzte, oeffnung: oeffnung.oeffnungH }); return; }
    const nr = racks.length, seiten = teile.length === 1 ? true : i === 0 ? 'links' : i === letzte ? 'rechts' : false, vorn = offen ? 'ohne' : luft ? 'zu' : w.vorn || 'glas', hinten = offen ? 'ohne' : 'zu', [tw, th] = tuerMass(B, H);
    // Slot-InCooler stehen außen: links am ersten, rechts am letzten Rack (Anleitung S. 20–21). PDUs und Kabel rücken dort nach innen hinter die Geräte
    const D = masse({ B, H, T }).D - (slot ? 2 * (mass('kuehl', 'slot')[0] + 1) : 0), ort = pduOrt({ B, H, T, vorn: dlc ? mass('kuehl', 'dlcVorn') : undefined }, { eng: slot ? 42 : 0, D }), vorBoden = slot ? 0 : BODEN_VOR, aus = pduAusgaenge(ort, 2, art === 'mini' ? 15 : 13, art === 'mini' ? 0 : vorBoden);
    const teileVorn = luft ? [haube(tw, stoff, 'haube', true), ...(w.vorn === 'zu' ? [] : [kurzesFenster(tw, th)])] : null, rueck = austritt(M('austrittRueck'), stoff);
    const s = schrank(b, { B, H, T, farbe: w.farbe, vorn, hinten, geteiltH: w.hinten === 'zu2', seiten, sockel, sockelLuft: false, gestell: P.gestell > 0, dachZu: true, bodenblech: true, griff: griffArt(w), id: `r${nr}`, dachLoecher: art === 'mini' ? [...aus, ...(nr ? [] : einspeiseLage(D, T, slot).map(q => [q.x, q.z, 31]))] : [], bodenLoecher: art === 'mini' || S.powerbox ? [] : aus, rahmenVorn: dlc ? mass('kuehl', 'dlcVorn') : undefined, ...oeffnung,
      vorsatz: teileVorn && { loecher: teileVorn.map(q => q.loch), bauen: (...a) => teileVorn.forEach(q => q.bauen(...a)) }, vorsatzH: luft ? { loecher: rueck.loecher(tw, th), bauen: (b2, g, lx, f) => rueck.bauen(b2, g, tw, th, lx, f) } : null }, mitte, wurzel), e = s.ebenen[0];
    if (teile.length === 1) innenraum(b, { ...s, id: `r${nr}` }, { y: P.gestell, vorn: luft && w.vorn !== 'zu' && !offen ? 'kurz' : vorn, hinten });
    if (slot) slotIn(b, s.g, { T, seite: nr ? 'rechts' : 'links', oben: false, x0: s.D / 2, y: s.y0 + 106 }); // über den unteren Einbauwinkeln der 19-Zoll-Ebenen
    if (dlc) inRackDlc(b, s.g, { art: 'standard', y: e.y, z: e.zv });
    const pdus = pduPaar(b, s, pdu, ort, { kopf: art === 'mini' ? 'oben' : 'unten' });
    festeGeraete(b, s, P.liste.filter(q => q.feld === nr));
    bestuecken(b, s, w, plan, nr, { pdus, D });
    racks.push({ s, e, mitte, pdus });
  });
  const box = P.liste.find(q => q.was === 'powerbox');
  if (art === 'mini') stromschienen(b, wurzel, racks, { T, box, slot });
  else for (const [i, p] of racks[0].pdus.entries()) box ? boxZuleitung(b, racks[0], p, box, i ? 1 : -1) : bodenZuleitung(b, racks[0].s, p, slot ? 0 : BODEN_VOR);
  if (!w.nurSystem) beiwerk(b, w, P);
  b.masse = P.masse;
  b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.25, -1.3] }, { id: 'innen', name: 'Innenraum', richtung: [0.25, 0.12, 1], ziel: [racks[0].mitte, P.gestell + H * 0.5, T / 2], groesse: H, offen: true }, { id: 'innenhinten', name: 'Rückseite offen', richtung: [0.3, 0.15, -1], ziel: [racks[0].mitte, P.gestell + H * 0.5, -T / 2], groesse: H, offen: true }, ...(art === 'mini' ? [{ id: 'dach', name: 'Stromschienen', richtung: [-0.4, 0.5, 1], ziel: [0, P.masse.hoehe - 150, 0], groesse: P.masse.breite * 0.8 }] : [])];
  return b;
}
function seitenkuehler(b, ziel, w, P, { mitte, ende, oeffnung }) {
  const k = sideCooler(b, { art: 'enterprise', H: P.H, T: +w.tiefe, farbe: w.farbe, bauform: 'C', module: P.H === 2200 ? 6 : 5, anschluss: P.gestell ? 'S' : 'U', sockel: P.sockel, gestell: P.gestell > 0, oeffnung, wand: ende ? 1 : 0 }, ziel, mitte, 'k');
  if (ende) seitenwand(b, k.g, 1, { F: k.F, A: k.A, C: k.C, y0: k.y0, teile: 2, stoff: 'lack:' + w.farbe });
}
/** Zuleitung einer PDU (Einspeisung unten) von hinten in die Powerbox */
function boxZuleitung(b, { s, e }, p, box, q) {
  if (b.fern) return;
  const [x, y, z] = p.ende, yb = e.y + (box.unten + box.hoehe / 2) * HE, xb = q * 150, zb = e.zv - M('powerboxT') - 28, zq = Math.min(z, e.zh - 70);
  fest(b, 'PDU-Zuleitung', 13, [[x, y, z], [x, y - 44, z], ...(zq < z ? [[x, y - 44, zq]] : []), [q * 190, y - 44, zq], [q * 190, yb, zq], [xb, yb, zq], [xb, yb, zb]], s.g, 26);
}
/** Neben dem System, nicht Teil der Außenmaße: Kaltwassersatz im Freien und USV als Standgerät (Micro DC 50) */
function beiwerk(b, w, P) {
  const rand = P.masse.breite / 2;
  if (w.aussen === 'ja' && AUSSEN[w.leistung]) {
    let x = rand + 700;
    AUSSEN[w.leistung].forEach((kw, i) => { const br = mass('kuehl', 'kws')[kw][1], g = b.gruppe('Außeneinheit', [x + br / 2, 0, 0]); g.beiwerk = true; kaltwassersatz(b, g, { kw, master: i === 0 }); x += br + 400; });
  }
  if (P.S.kuehlung === 'dlc' && w.usv !== 'nein') { const [br] = M('usvStand'), g = b.gruppe('USV 50 kVA', [-rand - 300 - br / 2, 0, 0]); g.beiwerk = true; usvStandgeraet(b, g); }
}
function usvStandgeraet(b, g) {
  const [B, H, T] = M('usvStand'), y0 = 30, z = T / 2, st = 'lack:9005';
  fuesse(b, g, [-B / 2 + 50, B / 2 - 50], [-z + 60, z - 60], y0);
  b.kasten('USV Gehäuse', st, -B / 2, B / 2, y0, H, -z, z - 24, { r: 4, achse: 'y', in: g });
  const t = b.gruppe('USV Tür', [-B / 2, y0 + 2, z], { in: g }), kante = [22];
  b.wanne('USV Tür', st, { b: B, h: H - y0 - 4, t: 1.5, r: 3, kanten: { links: kante, rechts: kante, oben: kante, unten: kante }, feld: { form: 'sechseck', loch: 6, teilung: 8, x: B / 2, y: H * 0.36, b: B - 110, h: H * 0.6 }, in: t });
  b.kasten('Bedienfeld Rahmen', 'alu', 60, B - 60, H - 380, H - 250, 0, 3, { r: 4, achse: 'z', in: t });
  b.kasten('Bedienfeld', 'schwarz', 120, B - 120, H - 370, H - 260, 3, 8, { r: 4, achse: 'z', in: t });
  b.schild('Anzeige', 'bildschirm|USV|Last 62 %|Batterie 100 %', { o: [140, H - 358, 8.1], b: B - 280, h: 86, in: t });
  b.kasten('Türgriff', 'schwarz', 28, 46, H * 0.42, H * 0.42 + 130, 0, 14, { r: 6, achse: 'z', in: t });
}

/** Stromschienen der Mini DC: vorn Hausnetz (Feed B), dahinter USV-Netz (Feed A), je Rack ein Traggestell und je Schiene ein Abgangskasten mit Drehschalter; links die Einspeisekästen */
function stromschienen(b, ziel, racks, { T, box, slot }) {
  const s = racks[0].s, dach = s.oben + I('dach'), [gb, gt, gh] = M('schienenGestell'), [kb, kh, kt] = M('abgang'), [st, sh] = M('schiene'), g = b.gruppe('Stromschienensystem', [0, dach, 0], { in: ziel });
  const halb = M('mdcMass')[0] / 2, x0 = racks[0].mitte - halb + 22, x1 = racks.at(-1).mitte + halb * 0.55, zv = T / 2 - kt - 20, zh = zv - gt;
  for (const r of racks) traggestell(b, b.gruppe('Traggestell', [r.mitte - halb + 22, 0, zv], { in: g }), { gb, gt, gh });
  for (const [feed, z, dreh] of [['B', zv, 0], ['A', zh, 180]]) {
    const k = b.gruppe(`Stromschiene ${feed}`, [0, gh, z], { in: g }), q = dreh ? -1 : 1, a = x0 + kb, tief = q > 0 ? [-st, 0] : [0, st];
    b.kasten('Schienenprofil', 'kunststoff:#A3A7A9', a, x1, 4, sh - 4, tief[0] + 5, tief[1] - 5, { in: k });
    for (const y of [0, sh - 4]) b.kasten('Schienenflansch', 'alu', a, x1, y, y + 4, ...tief, { in: k });
    b.kasten('Schienenende', 'weiss', x1, x1 + 36, 0, sh, ...tief, { r: 2, achse: 'x', in: k });
    for (const y of [14, sh - 14]) b.schraube([x1 + 18, y, 0], q > 0 ? 'z' : '-z', { d: 8, kopf: 2, in: k });
    // Der Einspeisekasten sitzt auf dem Schienenanfang, steht oben über und schließt unten mit der Schiene ab
    const ek = b.gruppe('Einspeisekasten', [x0 + kb / 2, 0, 0], { dreh: [0, dreh, 0], in: k });
    schienenkasten(b, ek, { kb, kh, kt, y: 0, hinten: st, name: 'Einspeisekasten' });
    for (const sx of [-1, 1]) for (const y of [16, kh - 16]) b.schraube([sx * (kb / 2 - 14), y < 40 ? 34 : kh - 34, kt], 'z', { d: 9, kopf: 2, stoff: 'schwarz', in: ek });
    racks.forEach((r, i) => {
      const xk = abgangX(i), ak = b.gruppe('Abgangskasten', [r.mitte + xk, 0, 0], { dreh: [0, dreh, 0], in: k }), yk = sh / 2 - kh / 2, [pl, kn] = M('abgangSchalter'), xs = -kb / 2 + 74, ys = yk + kh * 0.52;
      schienenkasten(b, ak, { kb, kh, kt, y: yk, hinten: 0, name: 'Abgangskasten' });
      b.kasten('Schalterplatte', 'kunststoff:#D8201C', xs - pl / 2, xs + pl / 2, ys - pl / 2, ys + pl / 2, kt, kt + 4, { r: 3, achse: 'z', in: ak });
      b.dreh('Drehschalter', 'kunststoff:#D8201C', [[kn, 12], [kn - 4, 26], [kn - 10, 4]], [xs + 8, ys + 6, kt + 4], 'z', { in: ak });
      b.kasten('Schaltergriff', 'kunststoff:#B81A17', xs + 4, xs + 12, ys + 6 - kn * 0.4, ys + 6 + kn * 0.4, kt + 46, kt + 52, { r: 3, achse: 'z', in: ak });
      if (!b.fern) abgangsleitung(b, r, { x: xk, y: dach + gh + yk, z: z + q * kt / 2, dach, p: r.pdus[feed === 'A' ? 0 : 1], q });
    });
  }
  if (!b.fern && box) einspeisung(b, racks[0], { box, dach, gh, T, slot, x: -halb + 22 + kb / 2, zv: zv + kt / 2, zh: zh - kt / 2 });
}
/** Lage des Abgangskastens ab Rackmitte: am ersten Rack rechts neben dem Einspeisekasten, sonst über der Mitte (Foto Mini DC 30) */
const abgangX = i => (i ? -60 : 225);
/** Graues Gehäuse mit Schrägen oben und unten; Rückseite bei z = −hinten, Front bei z = kt */
function schienenkasten(b, g, { kb, kh, kt, y, hinten, name }) {
  const f = 24, k = vieleck([[-hinten, y], [kt - f, y], [kt, y + f], [kt, y + kh - f], [kt - f, y + kh], [-hinten, y + kh]]);
  b.prisma(name, 'kunststoff:#74787B', { o: [kb / 2, 0, 0], u: Z, v: Y, t: kb, kontur: k, in: g });
}
/** Schwarzes Traggestell: vorn, hinten und seitlich gelaserte Platten mit V-Streben, unten auf das Dach geschraubt. Nullpunkt vorne links */
function traggestell(b, g, { gb, gt, gh }) {
  const t = 2, st = 'lack:9005', dreieck = (a, c) => { const m = (a + c) / 2, r = 14, o = gh - 26, u = 26; return [vieleck([[a + r + 8, o], [m, u + 22], [c - r - 8, o]].reverse()), vieleck([[a, o - 22], [a, u], [m - r - 10, u]]), vieleck([[c, o - 22], [m + r + 10, u], [c, u]].reverse())]; };
  const front = [rechteck(36, 26, 226, gh - 38, 2), ...dreieck(256, gb - 34)], seite = [...dreieck(34, gt / 2 - 16), ...dreieck(gt / 2 + 16, gt - 34)];
  for (const z of [0, -gt + t]) b.prisma('Traggestell Querplatte', st, { o: [0, 0, z - t], t, kontur: rechteck(0, 0, gb, gh, 1), loecher: front, blech: true, in: g });
  for (const x of [0, gb - t]) b.prisma('Traggestell Längsplatte', st, { o: [x + t, 0, -gt + t], u: Z, v: Y, t, kontur: rechteck(0.2, 0, gt - 2 * t - 0.2, gh, 1), loecher: seite, blech: true, in: g });
}
/** Leitung vom Abgangskasten über das Dach und durch die Verschraubung zur PDU; die vordere läuft rechts am Traggestell vorbei nach hinten */
function abgangsleitung(b, r, { x, y, z, dach, p, q }) {
  const [px, py, pz] = p.ende, ziel = r.s.g, h = dach + (q > 0 ? 68 : 46), xq = x > 0 ? x - 45 : 130;   // zwischen Traggestell und hinterem Abgangskasten hindurch
  fest(b, 'Abgangsleitung', 15, [[x, y + 6, z], [x, h, z], ...(q > 0 ? [[xq, h, z], [xq, h, pz]] : [[px, h, z]]), [px, h, pz], [px, py, pz]], ziel, 34);
  verschraubung(b, ziel, [px, dach, pz], 15);
}
/** Lage der beiden Zuleitungen im ersten Rack: rechts hinten an der Wand, mit Slot-InCooler vor den PDUs. Zuerst Feed A (hinterer Einspeisekasten), dann Feed B */
const einspeiseLage = (D, T, slot) => { const m = masse({ B: 800, H: 2200, T }), z = slot ? -390 : -m.G / 2 + 34; return [{ x: m.D / 2 - 22, z, xb: 0, dx: -20 }, { x: m.D / 2 - 58, z: z + 30, xb: 75, dx: 40 }]; };
/** Zuleitungen von der Powerbox im ersten Rack nach oben und über das Dach in die beiden Einspeisekästen */
function einspeisung(b, { s, e }, { box, dach, gh, x, zv, zh, T, slot }) {
  const yb = e.y + (box.unten + box.hoehe / 2) * HE, zb = e.zv - M('powerboxT') - 28, h = dach + 94;
  einspeiseLage(s.D, T, slot).forEach((q, i) => {
    const zk = i ? zv : zh, xk = x + q.dx;
    fest(b, 'Zuleitung Stromschiene', 22, [[q.xb, yb, zb], [q.xb, yb, q.z], [q.x, yb, q.z], [q.x, h, q.z], [xk, h, q.z], [xk, h, zk], [xk, dach + gh + 6, zk]], s.g, 46);
    verschraubung(b, s.g, [q.x, dach, q.z], 22);
  });
}
