/* =====================================================================
   Schranknahe Kühler: SideCooler (Enterprise, HPC, DX), BackCooler mit Inside Ventilation-Unit, Slot-InCooler, Außengeräte
   ---------------------------------------------------------------------
   Maße: masse.js (Gruppe kuehl). Rahmen, Türen und Sockel des SideCoolers sind die Teile aus is1.js mit Breite 300.
   Aussehen nach den Produktfotos im Cooling-Katalog S. 34 bis 56 und den Bedienungsanleitungen (Schnitt SideCooler S. 19).
   In der Fernansicht (b.fern) bleiben Rohre, Bögen, Schilder und verdeckte Teile weg.
   Inhalt
     1. Bauteile: tauscher, ventilatormodul, axialluefter, pyramide, bedieneinheit
     2. sideCooler, anschlussLage   3. aussengeraet, invertergehaeuse   4. backCooler, ivu   5. slotIn
   ===================================================================== */
import { X, Y, Z, NX, NZ, rechteck, feldMitte, kreis, langloch, reihe, vieleck } from './kern.js';
import { mass, N } from './masse.js';
import { masse, rahmen, tuer, sockel, fuesse, griff, tuerLage } from './is1.js';

const M = n => mass('kuehl', n);
const I = n => mass('is1', n);
/** Lack der Einbauten im SideCooler (Foto Katalog S. 38: dunkelgrau, unabhängig von der Schrankfarbe) */
const EINBAU = 'lack:7016';
/** Lamellen und Kernrohre: blau (SideCooler, Slot-InCooler), schwarz (DX), alu (BackCooler, Kaltwassersatz) */
const LAMELLEN = { blau: ['#5582C6', '#7CC2F2'], schwarz: ['#2A2D31', '#3F444A'], alu: ['#A9B1B7', '#C2C8CC'] };

/* ---------- 1. Bauteile ---------- */
/** Lamellen-Wärmeübertrager: steht im Raum b (Richtung u), h (nach oben), t (Richtung w = Dicke).
    linien = Kernrohre als helle Streifen zeigen (Teilung 25), boegen = Rohrbögen an der Seite mit x = b */
export function tauscher(b, ziel, { b: br, h, t, farbe = 'alu', reihen = 2, linien = true, boegen = true, rand = true }) {
  const [lamelle, linie] = LAMELLEN[farbe] || LAMELLEN.alu;
  const p = 25;
  b.kasten('Lamellenpaket', `lamellen:${lamelle}`, 14, br - 14, 12, h - 12, 0, t, { in: ziel });
  if (rand) {
    for (const x of [0, br - 14]) b.kasten('Endblech', 'zink', x, x + 1.5, 1.3, h - 1.3, -0.7, t + 0.7, { in: ziel });
    for (const y of [0, h - 12]) b.kant('Randprofil', 'zink', { o: [y ? 0 : br, y ? h : 0, t + 2], u: y ? [0, -1, 0] : Y, v: NZ, laenge: br, punkte: [[14, 0], [0, 0], [0, t + 4], [14, t + 4]].reverse(), t: 1.2, r: 1, in: ziel });
  }
  const n = Math.floor((h - 36) / p);
  if (linien) for (let i = 0; i < n; i++) b.kasten('Kernrohr', `lamellen:${linie}`, 16, br - 16, 24 + i * p - 2.6, 24 + i * p + 2.6, -0.35, t + 0.35, { achse: 'z', in: ziel, still: true });
  if (boegen) {
    for (let r = 0; r < reihen; r++) {
      const z = t * (r + 0.5) / reihen;
      for (let i = 0; i + 1 < n; i += 2) {
        const y = 24 + i * p;
        b.rohr('Rohrbogen', 'kupfer', 9.5, [[br - 12.5, y, z], [br + 12, y, z], [br + 12, y + p, z], [br - 12.5, y + p, z]], { ecke: 11, seiten: 8, in: ziel, still: true });
      }
    }
  }
}

/** Achteck b × h mit Eckfase f um den Nullpunkt */
const achteck = (b, h, f) => vieleck([[-b / 2 + f, -h / 2], [b / 2 - f, -h / 2], [b / 2, -h / 2 + f], [b / 2, h / 2 - f], [b / 2 - f, h / 2], [-b / 2 + f, h / 2], [-b / 2, h / 2 - f], [-b / 2, -h / 2 + f]]);
/** Nierenförmige Öffnung zwischen den Radien r1 und r2, Mitte bei Winkel a, halbe Weite w */
const niere = (a, r1, r2, w) => {
  const P = (q, c) => [Math.cos(c) * q, Math.sin(c) * q];
  const bogen = Math.tan(2 * w / 4);
  return vieleck([[...P(r2, a - w), bogen], [...P(r2, a + w), 0], [...P(r1, a + w), -bogen], [...P(r1, a - w), 0]]);
};
/** Ventilatormodul des SideCoolers. Nullpunkt: Mitte der Vorderkante, bläst nach +z. EC-Radialventilator mit achteckiger Motorplatte, davor eine Blechhaube mit gefasten Ecken */
export function ventilatormodul(b, ziel, pos, { breite, hoehe, tiefe }) {
  const g = b.gruppe('Ventilatormodul', pos, { in: ziel });
  const fase = breite * 0.17;
  const platte = -tiefe * 0.42;
  const r = breite / 2;
  if (b.fern) {
    b.prisma('Motorplatte', 'kunststoff:#2B2E31', { o: [0, 0, platte], t: 3, kontur: achteck(breite, hoehe, fase), in: g });
    b.zylinder('EC-Motor', 'matt', r, 30, [0, 0, platte], 'z', { in: g });
    b.prisma('Haube', 'matt', { o: [0, 0, -tiefe], t: tiefe, kontur: achteck(breite, hoehe, fase), loecher: [achteck(breite - 14, hoehe - 14, fase - 4)], in: g });
    return g;
  }
  // Haube: umlaufende Wand und Front mit rechteckiger Öffnung
  b.prisma('Haube Wand', 'schwarz', { o: [0, 0, -tiefe], t: tiefe - 1.5, kontur: achteck(breite, hoehe, fase), loecher: [achteck(breite - 3, hoehe - 3, fase - 0.8)], in: g });
  b.prisma('Haube Front', 'schwarz', { o: [0, 0, -1.5], t: 1.5, kontur: achteck(breite, hoehe, fase), loecher: [achteck(breite - 44, hoehe - 40, fase - 14)], in: g });
  // Motorplatte mit vier Nieren, dahinter das Schutzgitter mit Wabenlochung
  const arme = [0, 1, 2, 3].map(i => i * Math.PI / 2);
  const ecken = [-1, 1].flatMap(p => [-1, 1].map(q => kreis(p * r * 0.7, q * r * 0.66, 5)));
  b.prisma('Motorplatte', 'matt', { o: [0, 0, platte - 4], t: 4, kontur: achteck(breite - 5, hoehe - 5, fase), loecher: [...arme.map(a => niere(a, r * 0.42, r * 0.8, 0.45)), ...ecken], in: g });
  b.prisma('Schutzgitter', 'schwarz', { o: [-r * 0.84, -r * 0.84, platte - 7], t: 2, kontur: rechteck(0, 0, r * 1.68, r * 1.68), feld: { form: 'sechseck', loch: 9, teilung: 11, x: r * 0.84, y: r * 0.84, b: r * 1.64, h: r * 1.64 }, in: g });
  b.dreh('EC-Motor', 'matt', [[r * 0.8, 6], [r * 0.74, 14], [r * 0.6, 6]], [0, 0, platte], 'z', { in: g, still: true });
  b.zylinder('Motorflansch', 'alu', r * 0.34, 2, [0, 0, platte + 26], 'z', { in: g, still: true });
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    b.zylinder('Schraube', 'stahl', 5.5, 2.5, [Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24, platte + 26], 'z', { in: g, still: true });
  }
  // Leitung seitlich aus dem Motor, vor der Platte zur Haubenwand
  b.rohr('Motorleitung', 'schwarz', 8, [[-r * 0.38, 0, platte + 13], [-r * 0.56, r * 0.04, platte + 13], [-r * 0.84, r * 0.4, platte + 5], [-r + 3, r * 0.4, platte + 5]], { ecke: 18, in: g, still: true });
  // Laufrad hinter der Platte: saugt axial durch die Einlaufdüse der Trennwand an
  const d = breite * 0.8;
  const z0 = -tiefe + 6;
  const l = platte - 12 - z0;
  const rad = 'kunststoff:#2B2E31';
  b.zylinder('Laufrad Tragscheibe', rad, d, 2, [0, 0, z0 + l], 'z', { in: g });
  b.zylinder('Laufrad Deckscheibe', rad, d, 2, [0, 0, z0], 'z', { innen: 160, in: g });
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * 2 * Math.PI;
    const c = Math.cos(a);
    const s = Math.sin(a);
    b.prisma('Schaufel', rad, { o: [c * d * 0.31, s * d * 0.31, z0 + 2], u: Z, v: [c * 0.55 - s * 0.835, s * 0.55 + c * 0.835, 0], t: 2, kontur: rechteck(0, 0, l - 2, d * 0.2), in: g, still: true });
  }
  return g;
}
/** Umriss eines Lüfterflügels ab dem Nabenrand: Der Fuß folgt der runden Nabe, die Spitze dem Gehäuse. kurz = Anteil der Flügelbreite in Drehrichtung (Anstellwinkel) */
export function fluegelForm(nabe, aussen, [f0, f1], [s0, s1], kurz = 0.88) {
  const x = (y, r) => Math.sqrt(r * r - (y * kurz) ** 2) - nabe;
  const n = nabe + 0.6;
  const pfeil = 2 * (0.6 - (x(f0, n) + x(f1, n)) / 2) / (f1 - f0);
  return vieleck([[x(f0, n), f0], [x(s0, aussen), s0], [x(s1, aussen), s1], [x(f1, n), f1, -pfeil]]);
}
/** Axialventilator mit Flügeln und Schutzgitter. Nullpunkt: Mitte der Vorderfläche, Blick auf +z */
export function axialluefter(b, ziel, pos, { d, dreh = [0, 0, 0], fluegel = 5, farbe = 'schwarz', ring = 'schwarz', gitter = 'schwarz', ringe = 9, tiefe = 60, name = 'Ventilator' }) {
  const g = b.gruppe(name, pos, { in: ziel, dreh });
  const nabe = d * 0.16;
  if (b.fern) {
    b.zylinder('Lüfterfläche', 'matt', d, 4, [0, 0, -14], 'z', { in: g });
    b.dreh('Lüfterring', ring, [[d + 16, 4, d - 4]], [0, 0, 0], 'z', { in: g });
    b.zylinder('Motor', farbe, nabe * 2, 10, [0, 0, -9], 'z', { in: g });
    return g;
  }
  b.dreh('Lüfterring', ring, [[d + 18, 4, d - 8]], [0, 0, 0], 'z', { in: g });
  b.dreh('Wandring', ring, [[d + 6, tiefe, d]], [0, 0, -tiefe], 'z', { in: g });
  b.zylinder('Motor', farbe, nabe * 2, tiefe - 6, [0, 0, -tiefe], 'z', { in: g });
  for (let k = 0; k < fluegel; k++) {
    const a = k * 2 * Math.PI / fluegel;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const l = d / 2 - nabe - 3;
    b.prisma('Flügel', farbe, { o: [c * nabe, s * nabe, -tiefe * 0.55], u: [c, s, 0], v: [-s * 0.88, c * 0.88, 0.47], t: 2.5, kontur: fluegelForm(nabe, d / 2 - 3, [-nabe * 0.62, nabe * 0.55], [-l * 0.5, l * 0.34]), in: g, still: true });
  }
  for (let q = 1; q <= ringe; q++) {
    const r = nabe * 0.6 + (d / 2 - nabe * 0.6) * q / ringe;
    b.rohr('Schutzgitter', gitter, 2.6, Array.from({ length: 41 }, (_, j) => [Math.cos(j / 20 * Math.PI) * r, Math.sin(j / 20 * Math.PI) * r, 7]), { ecke: 0.1, seiten: 5, in: g, still: true });
  }
  for (let q = 0; q < 4; q++) {
    const a = q * Math.PI / 2 + Math.PI / 4;
    b.rohr('Schutzgitter', gitter, 3.2, [[Math.cos(a) * nabe * 0.5, Math.sin(a) * nabe * 0.5, 9.7], [Math.cos(a) * d * 0.52, Math.sin(a) * d * 0.52, 9.7]], { in: g, still: true });
  }
  return g;
}
/** Pyramidenstumpf aus vier Blechen: Dichtkegel um die Rohre am Boden. unten und oben: [Breite, Tiefe] */
function pyramide(b, ziel, [x, y, z], { unten, oben, h, t = 1.2, stoff = 'zink', name = 'Dichtkegel' }) {
  for (const seite of ['z', 'x']) {
    for (const s of [1, -1]) {
      const [a, c] = seite === 'z' ? [0, 1] : [1, 0];
      const schraeg = (oben[c] - unten[c]) / 2;
      const l = Math.hypot(h, schraeg);
      const aus = [0, h / l, s * schraeg / l];
      const v = seite === 'z' ? aus : [aus[2], aus[1], 0];
      const u = seite === 'z' ? [s, 0, 0] : [0, 0, -s];
      const o = seite === 'z' ? [x, y, z + s * unten[1] / 2] : [x + s * unten[0] / 2, y, z];
      b.prisma(name, stoff, { o, u, v, t, kontur: vieleck([[-unten[a] / 2, 0], [unten[a] / 2, 0], [oben[a] / 2, l], [-oben[a] / 2, l]]), in: ziel });
    }
  }
}
/** Bedieneinheit in der Fronttür: außen Anzeige mit hellem Rahmen, innen der Regler mit drei Kabelverschraubungen (Fotos Katalog S. 38 und 40). z = Vorderseite der Tür */
function bedieneinheit(b, ziel, x, y, z, bild) {
  b.kasten('Bediengerät', 'kunststoff:#E4E7E8', x - 70, x + 70, y - 55, y + 55, z, z + 7, { r: 4, achse: 'z', in: ziel });
  b.schild('Anzeige', bild, { o: [x - 50, y - 36, z + 7.1], b: 100, h: 64, in: ziel });
  b.kasten('Halteblech', EINBAU, x - 73, x + 73, y - 58, y + 58, z - 6, z - 4.5, { achse: 'z', in: ziel });
  b.kasten('Regler', EINBAU, x - 56, x + 56, y - 46, y + 46, z - 46, z - 6, { r: 2, achse: 'z', in: ziel });
  for (const q of [-23, 0, 23]) b.dreh('Kabelverschraubung M16', 'schwarz', [[20, 5], [17, 8], [10, 5]], [x + q, y + 46, z - 26], 'y', { in: ziel, still: true });
  for (const q of [14, -20]) b.kasten('Buchse', 'schwarz', x + 22, x + 40, y + q - 8, y + q + 8, z - 46.6, z - 46, { achse: 'z', in: ziel, still: true });
}

/* ---------- 2. SideCooler ---------- */
/** Außendurchmesser von Flüssigkeits- und Gasleitung in mm (Cooling-Katalog S. 49) */
const DX_LEITUNG = { 4.5: [10, 16], 8: [10, 16], 10: [10, 16], 15: [10, 16], 20: [10, 22], 25: [12, 28] };
/** Wo Vorlauf und Rücklauf den Kühler verlassen, in Produkt-Koordinaten: [{ name, d, pos, richtung }].
    Wasser: Rohrbaugruppe nach Anleitung S. 20, Vorlauf und Rücklauf liegen in einer Achse (Rohr in Rohr), oben zwei Abgänge nach hinten.
    raum = Anschlusspunkte, an die der Serverraum (rohre.js) seine Leitungen legt */
/** Lage der Rohrbaugruppe: der HPC hat größere Rohre und andere Maße als der Enterprise */
const rohrMasse = art => (art === 'hpc' ? { achse: M('hpcAchse'), stutzen: M('hpcStutzen'), dach: M('hpcDachRohr'), kondensat: M('hpcKondensat'), rohr: M('hpcRohr'), hoch: M('hpcHoehe'), gewinde: '1 1/2"' } : { achse: M('rohrAchse'), stutzen: M('rohrStutzen'), dach: M('dachRohr'), kondensat: M('kondensatAn'), rohr: M('rohrInRohr'), hoch: 60, gewinde: '1 1/4"' });
export function anschlussLage({ T = 1200, H = 2000, sockel: s = 0, anschluss = 'U', art = 'enterprise', kw = 25, raum = false }) {
  const { A, F } = masse({ B: M('side'), H, T });
  const oben = anschluss === 'O';
  const dach = I('fuss') + s + A + I('dach');
  const dx = art === 'dx';
  const namen = dx ? ['Flüssigkeitsleitung', 'Gasleitung'] : ['Vorlauf', 'Rücklauf'];
  const d = dx ? DX_LEITUNG[kw] || DX_LEITUNG[10] : [M('wasser'), M('wasser')];
  if (raum || (dx && oben)) return namen.map((name, i) => ({ name, d: d[i], pos: [i ? 48 : -48, oben ? dach + 62 : 14, -F / 2 + 150], richtung: [0, oben ? 1 : -1, 0] }));
  const R = rohrMasse(art);
  const z = F / 2 - R.achse;
  if (dx) return namen.map((name, i) => ({ name, d: d[i], pos: [i ? 20 : -20, 14, z], richtung: [0, -1, 0] }));
  const [weit, abstand] = R.stutzen;
  if (oben) return namen.map((name, i) => ({ name, d: art === 'hpc' ? R.rohr[1] : d[i], pos: [0, dach + R.hoch + (i ? 0 : abstand), z - weit], richtung: [0, 0, -1] }));
  return namen.map((name, i) => ({ name, d: i ? R.rohr[0] : R.rohr[1], pos: [0, 14, z], richtung: [0, -1, 0] }));
}

/** o: { art: 'enterprise' | 'hpc' | 'dx', kw, H, T, farbe, bauform: O | C | H | Y, module (0 bis 6), anschluss: O | U | S, sockel, pumpe, zaehler,
    gestell (steht auf dem Sockelgestell), raum (Aufruf aus dem Serverraum: Anschlüsse dort, wo rohre.js die Leitungen ansetzt), technik (linkes Seitenblech und linker Wärmeübertrager abgenommen wie im Foto Katalog S. 38), ohneTueren } */
export function sideCooler(b, o, wurzel = b.wurzel, versatz = 0, id = '') {
  const q = { B: M('side'), H: o.H, T: o.T };
  const m = masse(q);
  const g = b.gruppe('SideCooler', [versatz, 0, 0], { in: wurzel });
  const fuss = I('fuss');
  const y0 = fuss + (o.sockel || 0);
  const dx = o.art === 'dx';
  const plaetze = o.H <= 2000 ? 5 : 6;
  const modul = M('modul');
  const yE = y0 + m.A - m.p - M('elektro');
  const [vorn, hinten] = M('ventiLage');
  // Gemeinsame Lage für alle Teile: x halbe Innenbreite, z Ebenen von vorn nach hinten
  const k = {
    ...m,
    o,
    R: rohrMasse(o.art),
    g,
    dx,
    y0,
    stoff: 'lack:' + o.farbe,
    raum: !!o.raum,
    oben: o.anschluss === 'O',
    zv: m.F / 2 - vorn,
    zw: m.F / 2 - hinten,
    zt: m.F / 2 - M('tauscherVorn'),
    tiefe: hinten - vorn,
    lt: M('tauscher')[0] + o.T - 1000,
    yu: y0 + m.p,
    yE,
    innen: m.C / 2 - 3.5,
    ys: Array.from({ length: plaetze }, (_, i) => yE - 12 - modul / 2 - i * modul),
    n: Math.min(+o.module, plaetze),
  };
  const e = I('lochlinie');
  fuesse(b, g, [-m.C / 2 + e, m.C / 2 - e], [-m.F / 2 + e, m.F / 2 - e], fuss, { gestell: o.gestell });
  if (o.sockel) sockel(b, g, { C: m.C, F: m.F, y: fuss, h: o.sockel, stoff: k.stoff, belueftet: false });
  rahmen(b, q, y0, k.stoff, g);
  sideDach(b, k);
  if (!o.ohneTueren) sideTueren(b, k, id);
  sideWaende(b, k);
  sideElektronik(b, k);
  sideVentilatoren(b, k);
  sideRegister(b, k);
  if (dx) sideKaelte(b, k);
  else sideWasser(b, k);
  sideBoden(b, k);
  return { g, y0, A: m.A, C: m.C, F: m.F };
}

/** Dach mit Ausschnitt 220 × 110 für die Rohrbaugruppe (Anleitung S. 20); ohne Rohre liegt eine Platte darüber */
function sideDach(b, k) {
  const { g, C, F, A, y0, stoff } = k;
  const vor = I('tuerVor');
  const f = F + 2 * vor - 1;
  const hd = I('dach');
  const y = y0 + A + hd;
  const [ab, laenge, breite] = k.R.dach;
  const mitte = F / 2 + vor - ab - laenge / 2;
  const raumrohre = (k.raum || k.dx) && k.oben ? anschlussLage({ ...k.o, sockel: k.o.sockel, raum: true }) : [];
  const loecher = [feldMitte(mitte + f / 2, C / 2, laenge, breite, 3), ...raumrohre.map(r => kreis(r.pos[2] + f / 2, C / 2 + r.pos[0], r.d + 20))];
  b.wanne('Dach', stoff, { o: [-C / 2, y, -f / 2], u: Z, v: X, b: f, h: C, t: I('dachBlech'), r: 1.5, kanten: { links: [hd + 12], rechts: [hd + 12] }, loecher, in: g });
  const durch = k.oben && !k.raum && !k.dx;
  const achse = F / 2 - k.R.achse;
  const rand = [laenge / 2 + 16, breite / 2 + 16];
  b.kasten('Abdeckplatte', stoff, -rand[1], rand[1], y, y + 1.5, mitte - rand[0], mitte + rand[0], { r: 3, achse: 'y', loecher: durch ? [kreis(achse - mitte + rand[0], rand[1], k.R.rohr[0] + 6)] : [], in: g });
  if (b.fern) return;
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.schraube([x * (rand[1] - 8), y + 1.5, mitte + z * (rand[0] - 8)], 'y', { d: 9, kopf: 2, in: g });
}

/** Türen: offen = Lochblech, geschlossen = Vollblech */
function sideTueren(b, k, id) {
  const { g, C, F, A, y0, stoff, o } = k;
  const l0 = I('tuerLuft');
  const lage = tuerLage(A);
  const w = C - 2 * l0;
  const gemeinsam = { x0: -C / 2 + l0, w, y0: y0 + lage.u, h: lage.h, z: F / 2 + I('tuerVor'), griffY: lage.griffY, scharnierY: lage.scharnierY, schliessY: lage.schliessY, oeffnung: o.oeffnung };
  const vorn = 'OH'.includes(o.bauform) ? 'loch' : 'zu';
  const hinten = 'OY'.includes(o.bauform) ? 'loch' : 'zu';
  const yb = lage.h * 0.72;
  const vorsatz = { loecher: [feldMitte(w / 2, yb, 90, 58, 2)], bauen: (b2, tg, lx, fz) => bedieneinheit(b2, tg, lx + w / 2, yb, fz, 'bildschirm|SideCooler|Zuluft 24,0 °C|Vorlauf 18,0 °C') };
  tuer(b, { g, lack: stoff }, { id: id + 'v', name: 'Fronttür', art: vorn, ...gemeinsam, vorsatz });
  const rueck = b.gruppe('Rückseite', [0, 0, 0], { dreh: [0, 180, 0], in: g });
  tuer(b, { g: rueck, lack: stoff }, { id: id + 'h', name: 'Rücktür', art: hinten, ...gemeinsam });
}

/** Seitenbleche: Ausblasfenster vorn, Ansaugöffnung hinten, je nach Bauform. Sie liegen in der Stufe des Rahmens.
    o.wand = Seite mit angesetzter Seitenwand (1 rechts): Dort ist das Blech in der Mitte geteilt und lässt Platz für die Fuge der zweiteiligen Seitenwand und ihre Verschlüsse */
function sideWaende(b, k) {
  const { g, C, G, BH, F, p, y0, stoff, o, ys } = k;
  const bl = G - 2;
  const hS = BH - 2;
  const [fb, fh] = M('fenster');
  const schlitz = M('schlitz');
  for (const s of [1, -1]) {
    if (o.technik && s < 0) continue;
    const w = b.gruppe('Seitenblech', [s * (C / 2 - 2), y0 + p + 1, s > 0 ? G / 2 - 1 : -G / 2 + 1], { dreh: [0, s > 0 ? 90 : -90, 0], in: g });
    const x = a => (s > 0 ? a : bl - a);
    if (o.wand === s) {
      const fuge = 44;
      for (const a of [0, (bl + fuge) / 2]) b.wanne('Seitenblech', stoff, { o: [a, 0, 0], b: (bl - fuge) / 2, h: hS, t: 1, r: 1, kanten: { links: [15], rechts: [15], oben: [15], unten: [15] }, in: w });
      continue;
    }
    const loecher = [];
    if ('CY'.includes(o.bauform)) for (const y of ys) loecher.push(feldMitte(x(fb / 2 + 26), y - y0 - p - 1, fb, fh, 8));
    if ('CH'.includes(o.bauform)) loecher.push(feldMitte(x(bl - 26 - schlitz / 2), hS / 2, schlitz, hS - 260, 8));
    b.wanne('Seitenblech', stoff, { b: bl, h: hS, t: 1, r: 1, kanten: { links: [15], rechts: [15], oben: [15], unten: [15] }, loecher, in: w });
  }
  // Einbaupfosten zwischen Ventilatoren und Wärmeübertrager, Abschluss hinten zwischen den Enden des V
  const z = F / 2 - M('tauscherVorn');
  for (const s of [1, -1]) b.kasten('Einbaupfosten', EINBAU, s > 0 ? k.innen - 24 : -k.innen, s > 0 ? k.innen : -k.innen + 24, k.yu + 2, k.yE - 2, z + 2, k.zw - 2, { achse: 'y', in: g });
}

/** Elektronikeinheit: langer Kasten unter dem Dach, vorn Schutzschalter, Kabelverschraubung und Netzanschluss (Fotos Katalog S. 38 und 40) */
function sideElektronik(b, k) {
  const { g, D, F, G, p, yE, o } = k;
  const h = M('elektro') - 8;
  const w = D - 6;
  const zf = F / 2 - p - 14;
  const zr = -G / 2 + 6;
  const e = b.gruppe('Elektronikeinheit', [0, yE, zf], { in: g });
  const l = zf - zr;
  // Bei Anschluss oben gehen die Rohre durch den Kasten nach oben
  const durch = k.oben && !k.dx && !k.raum ? [kreis(F / 2 - k.R.achse - zr, w / 2, k.R.rohr[0] + 8)] : [];
  b.kant('Elektronikgehäuse', EINBAU, { o: [-w / 2, 0, -l], laenge: l - 18.5, punkte: [[0, h], [0, 0], [w, 0], [w, h]], t: 1.5, loecher: [null, durch], in: e });
  const schlitze = [0, 1, 2].flatMap(i => [0, 1, 2].map(j => langloch(42 + i * 28, h - 26 - j * 11, 22, 4)));
  b.wanne('Gerätefront', 'lack:9007', { o: [-w / 2, 0, 0], b: w, h, t: 1.5, r: 1.5, kanten: { links: [18], rechts: [18], oben: [18], unten: [18] }, loecher: [...schlitze, kreis(w - 38, h - 38, 34), feldMitte(74, 104, 96, 48, 1), feldMitte(w - 34, 96, 31, 89, 2.5)], in: e });
  // Fünf Schutzschalter, daneben drei Steckverbinder
  for (let i = 0; i < 5; i++) {
    const x = -w / 2 + 28 + i * 18;
    b.kasten('Leitungsschutzschalter', 'weiss', x, x + 17.5, 82, 126, -8, 5, { r: 1, achse: 'z', in: e });
    b.kasten('Schaltknebel', 'schwarz', x + 4, x + 13.5, 99, 109, 5, 13, { r: 1, achse: 'z', in: e, still: true });
  }
  for (const y of [82, 104, 126]) b.dreh('Steckverbinder', 'schwarz', [[17, 3], [12, 5]], [w / 2 - 68, y, 0], 'z', { in: e, still: true });
  b.dreh('Kabelverschraubung M32', 'schwarz', [[42, 5], [38, 10], [22, 6]], [w / 2 - 38, h - 38, 0], 'z', { in: e });
  b.kasten('Netzanschluss', 'schwarz', w / 2 - 49, w / 2 - 19, 52, 140, -20, 3, { r: 2, achse: 'z', in: e });
  b.schild('Typenschild', `text|SideCooler ${{ enterprise: 'Enterprise', hpc: 'HPC', dx: 'DX' }[o.art]}|#333|#e8e8e8`, { o: [-w / 2 + 26, 22, 0.06], b: 104, h: 19, in: e });
  // Seitlich zwei Kabeldurchführungen und das weiße Etikett
  for (const s of [1, -1]) for (const y of [92, 142]) b.zylinder('Kabeldurchführung', 'schwarz', 34, 3, [s * w / 2, y, -l + 150], s > 0 ? 'x' : '-x', { in: e, still: true });
  b.kasten('Etikett', 'weiss', -w / 2 - 0.4, -w / 2, 26, 62, -l + 250, -l + 266, { in: e, still: true });
  if (!o.technik) return;
  // Kabelschläuche in weißer Spirale, vorn und hinten schräg am Gehäuse
  for (const [z0, z1] of [[-20, -92], [-l + 20, -l + 92]]) {
    const n = 11;
    const punkte = Array.from({ length: n * 8 + 1 }, (_, i) => {
      const a = i / 8 * 2 * Math.PI;
      const f = i / (n * 8);
      return [-w / 2 - 13 + Math.cos(a) * 9, 40 + f * 130 + Math.sin(a) * 4, z0 + f * (z1 - z0) + Math.sin(a) * 8];
    });
    b.rohr('Spiralschlauch', 'weiss', 6, punkte, { ecke: 0.1, seiten: 6, in: e, still: true });
  }
}

/** Ventilatorwand: je Platz ein Modul vor der Trennwand, darunter ein Zwischenblech. Freie Plätze sind mit einem Blech geschlossen */
function sideVentilatoren(b, k) {
  const { g, zv, zw, ys, n, yu, yE, innen, tiefe } = k;
  const breite = M('venti');
  const modul = M('modul');
  const hoehe = modul - 14;
  const x = innen - 2;
  const rw = k.D / 2 - 3;                // halbe Breite der Kondensatwanne
  const wand = ys.slice(0, n).map(y => kreis(x, y - yu - 2, 152));
  b.prisma('Trennwand', EINBAU, { o: [-x, yu + 2, zw - 2], t: 1.5, kontur: b.fern ? rechteck(0, 0, 2 * x, yE - yu - 4) : vieleck([[0, 0], [x - rw - 1, 0], [x - rw - 1, 26], [x - rw + 2.5, 26], [x - rw + 2.5, 1.5], [x + rw - 2.5, 1.5], [x + rw - 2.5, 26], [x + rw + 1, 26], [x + rw + 1, 0], [2 * x, 0], [2 * x, yE - yu - 4], [0, yE - yu - 4]]), loecher: b.fern ? [] : wand, blech: true, in: g });
  ys.forEach((y, i) => {
    if (i < n) {
      ventilatormodul(b, g, [0, y, zv], { breite, hoehe, tiefe });
      if (!b.fern) b.dreh('Einlaufdüse', 'schwarz', [[176, 2, 150], [156, 5, 148]], [0, y, zw], 'z', { in: g });
    } else {
      b.wanne('Blindplatte', EINBAU, { o: [-breite / 2, y - modul / 2 + 3, zv - 60], b: breite, h: modul - 6, t: 1, r: 1, kanten: { links: [15], rechts: [15], oben: [15], unten: [15] }, in: g });
    }
    if (b.fern) return;
    b.kasten('Zwischenblech', EINBAU, -breite / 2, breite / 2, y - modul / 2 - 0.8, y - modul / 2 + 0.8, zw, zv + 26, { in: g });
    b.kasten('Modulhalter', 'schwarz', breite / 2 - 16, breite / 2 + 14, y - modul / 2 + 8, y - modul / 2 + 24, zv - 14, zv - 2, { in: g, still: true });
  });
}

/** Höhen der Querrohre für Rücklauf und Vorlauf über dem Rahmen (bei Anschluss oben ab der Elektronik nach unten) und der hinteren Abgänge über dem Register */
const ROHRHOEHEN = [245, 395];
const hintenAn = h => [h * 0.1, h * 0.86];
/** Zwei Wärmeübertrager in V-Form: vorn an den Seitenwänden, hinten zusammen. Von außen nach innen: Spritzschutz, Lamellenpaket (Schnitt Anleitung S. 19) */
function sideRegister(b, k) {
  const { g, zt, lt, yu, yE, innen, dx, o } = k;
  const [, dicke] = M('tauscher');
  const schutz = M('spritzschutz');
  const rand = M('tauscherRand');
  const winkel = M('spreiz');
  const h = yE - yu - 46;
  const halb = (h - 24) / 2;
  const farbe = dx ? 'schwarz' : 'blau';
  const innenHinten = innen - 1 - (schutz + dicke) - Math.sin(winkel * Math.PI / 180) * lt;
  b.kasten('Abschlussblech hinten', EINBAU, -innenHinten, innenHinten, yu + 30, yE - 12, zt - lt - 1.5, zt - lt, { in: g });
  for (const s of [1, -1]) {
    if (o.technik && s < 0) continue;
    const t = b.gruppe('Wärmeübertrager', [s * (innen - 1), yu + 30, zt], { dreh: [0, s > 0 ? 90 + winkel : 90 - winkel, 0], in: g });
    const lage = (a, c) => (s > 0 ? [-c, -a] : [a, c]);
    const [s0, s1] = lage(0, schutz);
    const [c0, c1] = lage(schutz, schutz + dicke);
    for (const y of [0, halb + 24]) {
      // Spritzschutz: gerahmtes Drahtgewebe vor dem Paket
      b.prisma('Spritzschutz Rahmen', 'zink', { o: [0, y, s0 + 2], t: schutz - 4, kontur: rechteck(0, 0, lt, halb), loecher: [rechteck(8, 8, lt - 8, halb - 8)], in: t });
      b.prisma('Spritzschutz Gewebe', dx ? `lamellen:${LAMELLEN.blau[0]}` : 'kunststoff:#33507E', { o: [8, y + 8, (s0 + s1) / 2 - 0.5], t: 1, kontur: rechteck(0, 0, lt - 16, halb - 16), feld: { form: 'sechseck', loch: 5, teilung: 6.5, x: (lt - 16) / 2, y: (halb - 16) / 2, b: lt - 20, h: halb - 20 }, in: t });
      const paket = b.gruppe('Lamellenpaket', [rand, y, c0], { in: t });
      tauscher(b, paket, { b: lt - 2 * rand, h: halb, t: dicke, farbe, reihen: 2, linien: !!o.technik, boegen: !!o.technik });
      for (const [x0, x1] of [[0, rand - 1], [lt - rand + 1, lt]]) b.kasten('Randblech', EINBAU, x0, x1, y, y + halb, s > 0 ? c1 - 1.5 : c0, s > 0 ? c1 : c0 + 1.5, { achse: 'z', in: t }); // zur Wand hin, der Sammler steht davor
    }
    // Sammler vorn und hinten. Die Abgänge treffen vorn die Querrohre der Rohrbaugruppe, hinten treffen sich beide Seiten in der Mitte
    const zm = (c0 + c1) / 2;
    const d = dx ? 16 : 24;
    const rad = winkel * Math.PI / 180;
    const mitte = x => (innen - 1 - Math.sin(rad) * x) / Math.cos(rad) - Math.abs(zm);
    for (const x of [36, lt - 36]) {
      b.rohr('Sammler', 'kupfer', d, [[x, 24, zm], [x, h - 24, zm]], { in: t });
      for (const y of x < 40 && !dx ? ROHRHOEHEN.map(v => (k.oben ? yE - v : yu + v) - yu - 30) : hintenAn(h)) b.rohr('Abgang', 'kupfer', d * 0.85, [[x, y, zm], [x, y, zm - s * (x < 40 ? 44 : mitte(x))]], { in: t, still: true });
    }
  }
}

/** Rohrbaugruppe mit Regelventil zwischen den Wärmeübertragern: Rohr in Rohr, außen Rücklauf, innen Vorlauf (Anleitung S. 19 und 20, Foto Katalog S. 38) */
function sideWasser(b, k) {
  const { g, F, A, y0, yu, yE, zt, lt, o, oben, raum, innen } = k;
  const dach = y0 + A + I('dach');
  if (raum) {
    raumStutzen(b, k);
    if (b.fern) return;
  }
  if (b.fern) return;
  const [d1, d2] = k.R.rohr;
  const zA = F / 2 - k.R.achse;
  const w = b.gruppe('Rohrbaugruppe', [0, 0, zA], { in: g });
  const cu = 'kupfer';
  // Bei Anschluss oben steht die Baugruppe auf dem Kopf
  const y = v => (oben ? yE - v : yu + v);
  const senkrecht = (name, d, v0, v1, innen = 0) => b.rohr(name, cu, d, [[0, y(v0), 0], [0, y(v1), 0]], { innen, in: w });
  const muffe = (d, v, l) => b.zylinder('Lötfitting', cu, d + 5, l, [0, Math.min(y(v - l / 2), y(v + l / 2)), 0], 'y', { in: w });
  const unten = raum ? 20 : oben ? 0 : 14 - yu;
  senkrecht('Rücklauf', d1, unten, 285, d1 - 4);
  if (!oben) senkrecht('Vorlauf', d2, unten - 6, unten + 2);
  senkrecht('Vorlauf', d2, 285, 720);
  muffe(d1, 245, 74);
  muffe(d1, 293, 21);
  muffe(d2, 395, 62);
  // Abgänge nach vorn zu den vorderen Sammlern
  const zv = zt - 36 - zA;
  const xs = innen - M('spritzschutz') - M('tauscher')[1] - 30;
  for (const [name, v, d] of [['Rücklauf', ROHRHOEHEN[0], Math.max(42.4, d2)], ['Vorlauf', ROHRHOEHEN[1], d2]]) {
    b.rohr(name, cu, d, [[0, y(v), 0], [0, y(v), zv]], { in: w });
    b.dreh('Verschraubung', 'messing', [[d + 14, 14], [d + 8, 12]], [0, y(v), 96], 'z', { in: w });
    b.rohr(name, cu, 28, [[-xs, y(v), zv], [xs, y(v), zv]], { in: w });
  }
  // Regelventil mit Antrieb im Rücklauf
  b.dreh('Regelventil', 'messing', [[58, 16], [70, 40], [58, 16]], [0, y(245), 136], 'z', { in: w });
  const va = y(245) - 0;
  b.kasten('Stellantrieb', 'kunststoff:#3A3D40', -42, 42, va + 38, va + 118, 104, 232, { r: 6, achse: 'x', in: w });
  b.zylinder('Ventilspindel', 'zink', 16, 3.2, [0, va + 34.6, 164], 'y', { in: w });
  // Absperrung und Entlüftung über dem Vorlauf, flexible Leitungen zu den hinteren Sammlern
  const zr = zt - lt + 36 - zA;
  for (const [i, v] of [[0, 560], [1, 645]]) {
    const s = i ? 1 : -1;
    b.dreh('Kugelhahn', 'messing', [[34, 14], [44, 24], [34, 12]], [0, y(v), 14], 'z', { in: w });
    // Neben dem Vorlauf nach hinten, dort in der Mitte zwischen den Registern zu den Abgängen
    const seit = s * (d2 / 2 + 12);
    const tief = y(v) + (oben ? 100 : -100);
    const ziel = yu + 30 + hintenAn(yE - yu - 46)[(i + (oben ? 1 : 0)) % 2];
    b.rohr('Anschlussschlauch', 'schwarz', 20, [[0, y(v), 64], [0, y(v), 84], [seit, y(v), 84], [seit, tief, 60], [seit, tief, -40], [0, tief, -110], [0, tief, zr + 45], [0, ziel, zr + 45], [0, ziel, zr + 8]], { ecke: 30, in: w, still: true });
  }
  b.dreh('Entlüftungsventil', 'messing', [[30, 14], [22, 20]], [0, y(720), 0], oben ? '-y' : 'y', { in: w });
  b.kasten('Hebel', 'schwarz', -5, 5, oben ? y(812) : y(754), oben ? y(754) : y(812), -7, 7, { r: 2, in: w, still: true });
  // Halter der Baugruppe
  for (const v of o.zaehler ? [690] : [150, 690]) b.kasten('Rohrhalter', EINBAU, -46, 46, y(v) - 10, y(v) + 10, -d1 / 2 - 8, d1 / 2 + 4, { r: 4, achse: 'y', loecher: [kreis(d1 / 2 + 8, 46, v < 285 ? d1 + 0.6 : d2 + 0.6)], in: w });
  if (o.zaehler) {
    const yz = Math.min(y(424), y(504));
    b.kasten('Wärmemengenzähler', 'weiss', -40, 40, yz, yz + 80, 100, 150, { r: 5, achse: 'z', in: w });
    b.schild('Zähleranzeige', 'text|0012.4 kWh|#222|#cfd8c8', { o: [-28, yz + 36, 150.1], b: 56, h: 14, in: w });
    b.zylinder('Durchflusssensor', 'messing', d1 + 14, 80, [0, Math.min(y(125), y(205)), 0], 'y', { in: w });
  }
  if (raum) return;
  if (!oben) {
    pyramide(b, w, [0, yu + 3, 0], { unten: [112, 170], oben: [d1 + 6, d1 + 6], h: 118 });
    return;
  }
  // Über dem Dach: zwei Abgänge nach hinten, oben die Entlüftung. Gehört nicht zum Schrankmaß
  const [weit, abstand] = k.R.stutzen;
  const hoch = k.R.hoch;
  const u = b.gruppe('Rohrbaugruppe über dem Dach', [0, dach + hoch, zA], { in: g });
  u.beiwerk = true;
  b.rohr('Rücklauf', cu, d1, [[0, -hoch - (dach - y0 - A) - 20, 0], [0, 58, 0]], { in: u });
  b.rohr('Rücklauf', cu, d1, [[0, yE - dach - hoch, 0], [0, -hoch - 10, 0]], { in: u });
  b.rohr('Vorlauf', cu, d2, [[0, 58, 0], [0, abstand + 60, 0]], { in: u });
  for (const [d, v, l] of [[d1, 0, 72], [d1, 50, 26], [d2, abstand, 62]]) b.zylinder('Lötfitting', cu, d + 5, l, [0, v - l / 2, 0], 'y', { in: u });
  for (const v of [0, abstand]) {
    b.rohr('Abgang', cu, d2, [[0, v, 0], [0, v, -weit + 34]], { in: u });
    b.dreh('Verschraubung', 'messing', [[d2 + 7, 34]], [0, v, -weit], 'z', { in: u });
  }
  b.dreh('Entlüftungsventil', 'messing', [[28, 16], [20, 18]], [0, abstand + 60, 0], 'y', { in: u });
}

/** Stutzen für den Serverraum: enden genau dort, wo rohre.js die Leitungen ansetzt */
function raumStutzen(b, k) {
  const { g, A, y0, yu, oben, dx, o } = k;
  const dach = y0 + A + I('dach');
  for (const r of anschlussLage({ ...o, raum: true })) {
    const [x, y, z] = r.pos;
    b.rohr(r.name, 'kupfer', r.d, [[x, oben ? dach - 60 : yu + 30, z], [x, y, z]], { in: g });
    if (b.fern) continue;
    if (!oben) b.zylinder('Dichthülse', 'edelstahl', r.d + 12, 28, [x, yu - 2, z], 'y', { innen: r.d + 1, in: g, still: true });
    if (!dx) b.zylinder(`Außengewinde ${k.R.gewinde}`, 'messing', r.d + 6, 24, [x, oben ? y - 24 : y, z], 'y', { in: g });
  }
}

/** Kältemittelleitungen des DX: Flüssigkeit und Gas gehen durch den Dichtkegel (Foto Katalog S. 48) */
function sideKaelte(b, k) {
  const { g, F, yu, zt, lt, oben, raum, o } = k;
  if (raum || oben) raumStutzen(b, k);
  if (b.fern) return;
  const zr = zt - lt + 36;
  const enden = anschlussLage({ ...o, raum });
  enden.forEach((r, i) => {
    const s = i ? 1 : -1;
    const [x, y, z] = r.pos;
    const ziel = yu + 30 + hintenAn(k.yE - yu - 46)[i];
    const zu = [[0, ziel, zr + 60 + i * 30], [0, ziel, zr + 8]];
    if (raum || oben) return;
    // Beide Leitungen laufen übereinander in der Mitte nach hinten, die Gasleitung steigt dort zum oberen Abgang
    const hoch = i ? yu + 330 : ziel;
    b.rohr(r.name, 'kupfer', r.d, [[x, y, z], [x, hoch, z], [0, hoch, z - 50], ...(i ? [[0, hoch, zr + 60 + i * 30]] : []), ...zu], { ecke: r.d * 1.5, in: g });
  });
  if (!raum && !oben) pyramide(b, g, [0, yu + 3, F / 2 - k.R.achse], { unten: [112, 170], oben: [74, 40], h: 118 });
  if (!raum && !oben) {
    const y = yu + 30 + hintenAn(k.yE - yu - 46)[0];
    b.dreh('Expansionsventil', 'messing', [[17, 10], [26, 22], [17, 10]], [0, y, zr + 100], 'z', { in: g });
    b.dreh('Ventilkopf', 'messing', [[14, 6], [30, 12]], [0, y + 13, zr + 121], 'y', { in: g });
  }
  b.kasten('Anschlusskasten', 'schwarz', -45, 45, k.yE - 190, k.yE - 40, zr + 180, zr + 330, { r: 3, in: g });
}

/** Bodenwanne für das Kondensat, vorn sichtbar unter den Ventilatoren; Ablauf Ø 16,5 (Anleitung S. 20) */
function sideBoden(b, k) {
  const { g, D, F, G, yu, zv, o, oben, raum } = k;
  const vorn = F / 2 - 50;
  const hinten = -G / 2 + 8;
  const w = D - 6;
  const [ab, d] = k.R.kondensat;
  const zk = F / 2 + I('tuerVor') - ab;
  const zA = F / 2 - k.R.achse;
  const loecher = [
    ...(b.fern ? [] : [kreis(zk - hinten, w / 2, d + 1)]),
    ...(raum && !oben ? anschlussLage({ ...o, raum: true }).map(r => kreis(r.pos[2] - hinten, w / 2 + r.pos[0], r.d + 12)) : []),
    ...(!b.fern && !raum && !oben ? [feldMitte(zA - hinten, w / 2, 120, 90, 8)] : []),
  ];
  b.wanne('Kondensatwanne', 'edelstahl', { o: [w / 2, yu + 2, hinten], u: Z, v: NX, b: vorn - hinten, h: w, t: 1, r: 1, kanten: b.fern ? {} : { links: [26], rechts: [26], oben: [26], unten: [26] }, loecher, in: g });
  if (b.fern) return;
  b.zylinder('Kondensatanschluss', 'kunststoff:#D9DDE0', d, yu - 6, [0, 8, zk], 'y', { in: g, still: true });
  if (!o.pumpe) return;
  // Pumpe vorn auf der Wanne, der Schlauch führt nach oben
  b.kasten('Kondensatpumpe', 'schwarz', -58, 30, yu + 5, yu + 62, zv - 60, zv + 24, { r: 6, achse: 'x', in: g });
  b.kasten('Pumpenmotor', 'kunststoff:#4A4E52', -44, 16, yu + 62, yu + 88, zv - 48, zv + 10, { r: 6, achse: 'y', in: g });
  b.rohr('Kondensatschlauch', 'kunststoff:#D9DDE0', 10, [[30, yu + 40, zv - 20], [k.innen - 14, yu + 40, zv - 20], [k.innen - 14, k.yE + 60, zv - 20]], { ecke: 25, in: g });
}

/* ---------- 3. Außengeräte ---------- */
/** Außengerät zum SideCooler DX: Gehäuse mit ein oder zwei Axialventilatoren (Zukaufteil, Bauart allgemein) */
export function aussengeraet(b, ziel, [B, T, H], name = 'Außengerät') {
  const g = b.gruppe(name, [0, 0, 0], { in: ziel });
  const n = H > 1100 ? 2 : 1;
  const d = Math.min(B * 0.52, (H - 100) / n - 60);
  const lack = 'lack:9016';
  const mitte = B * 0.38;
  const hoch = i => 30 + (i + 0.5) * (H - 30) / n;
  for (const x of [-B * 0.32, B * 0.32]) b.kasten('Fußschiene', 'zink', x - 25, x + 25, 0, 30, -T / 2 - 12, T / 2 + 12, { r: 2, in: g });
  const loecher = Array.from({ length: n }, (_, i) => kreis(mitte, hoch(i) - 30, d));
  b.wanne('Gehäusefront', lack, { o: [-B / 2, 30, T / 2], b: B, h: H - 30, t: 1, r: 3, kanten: { links: [T - 14], rechts: [T - 14], oben: [T], unten: [T] }, loecher, in: g });
  const register = b.gruppe('Verflüssiger', [B / 2 - 40, 44, -T / 2 + 4], { dreh: [0, 0, 0], in: g });
  tauscher(b, b.gruppe('Register', [-B + 54, 0, 0], { in: register }), { b: B - 54, h: H - 58, t: 36, farbe: 'alu', linien: false, boegen: false, rand: false });
  for (let i = 0; i < n; i++) axialluefter(b, g, [mitte - B / 2, hoch(i), T / 2], { d: d - 6, fluegel: 3, ring: lack, ringe: 8, tiefe: 80 });
  b.kasten('Wartungsdeckel', lack, B / 2, B / 2 + 1.2, 80, H * 0.62, -T / 2 + 50, T / 2 - 50, { in: g });
  if (b.fern) return g;
  b.kasten('Griffmulde', 'schwarz', B / 2 + 1.2, B / 2 + 2, H * 0.52, H * 0.52 + 30, -50, 50, { in: g, still: true });
  for (const [z, dd] of [[-40, 16], [0, 28]]) b.zylinder('Absperrventil', 'messing', dd + 8, 45, [B / 2 + 1.2, 110, z], 'x', { in: g });
  return g;
}
/** Kaltwassersatz Inverter (Foto Cooling-Katalog S. 70): weißes Gehäuse, waagerechte Lamellen vor den Ventilatoren, rechts glatte Tür, Verflüssiger links offen hinter einem Drahtgitter */
export function invertergehaeuse(b, ziel, [B, T, H], name = 'Kaltwassersatz Inverter') {
  const g = b.gruppe(name, [0, 0, 0], { in: ziel });
  const n = H > 1100 ? 2 : 1;
  const lack = 'lack:9016';
  const fuss = 45;
  const h = H - fuss;
  const xm = -B / 2 + B * 0.74;         // Grenze zwischen Lüfterfeld und Tür
  const feldB = xm + B / 2 - 40;
  const d = Math.min(feldB * 0.8, h / n - 80);
  const vorn = T / 2 - 14;
  for (const x of [-B * 0.34, B * 0.34]) b.kant('Standfuß', lack, { o: [x - 60, 0, -T / 2], laenge: T, punkte: [[0, 0], [30, 0], [44, fuss - 2], [84, fuss - 2], [98, 0], [128, 0]], t: 2, r: 3, in: g });
  b.kasten('Bodenblech', lack, -B / 2 + 4, B / 2 - 4, fuss, fuss + 18, -T / 2 + 8, vorn, { r: 6, achse: 'y', in: g });
  b.kasten('Haube', lack, -B / 2, B / 2, H - 26, H, -T / 2, T / 2, { r: 14, achse: 'z', in: g });
  // Vorderseite: Rahmen mit Lamellen, dahinter die Ventilatoren
  const y0 = fuss + 18;
  const y1 = H - 26;
  b.prisma('Frontrahmen', lack, { o: [-B / 2, y0, vorn - 22], t: 22, kontur: rechteck(0, 0, xm + B / 2, y1 - y0, 6), loecher: [rechteck(24, 14, xm + B / 2 - 8, y1 - y0 - 14, 6)], in: g });
  const lamellen = Math.round((y1 - y0 - 40) / (b.fern ? 60 : 21));
  const teilung = (y1 - y0 - 28) / lamellen;
  for (let i = 0; i < lamellen; i++) b.prisma('Lamelle', lack, { o: [-B / 2 + 24, y0 + 14 + (i + 0.72) * teilung, vorn - 18], u: X, v: [0, -0.5, 0.866], t: 2, kontur: rechteck(0, 0, xm + B / 2 - 32, 20), in: g });
  for (let i = 0; i < n; i++) axialluefter(b, g, [-B / 2 + 24 + feldB / 2, y0 + (i + 0.5) * (y1 - y0) / n, vorn - 44], { d, fluegel: 3, ringe: 5, tiefe: 90, farbe: 'schwarz' });
  b.kasten('Lüfterwand', 'kunststoff:#C9CCCD', -B / 2 + 56, xm - 1, y0, y1, vorn - 130, vorn - 128, { loecher: Array.from({ length: n }, (_, i) => kreis(feldB / 2 - 32, (i + 0.5) * (y1 - y0) / n, d + 7)), achse: 'z', in: g });
  // Rechts die glatte Tür, Rückseite und rechte Seite geschlossen
  b.wanne('Tür', lack, { o: [xm + 2, y0, vorn + 4], b: B / 2 - xm - 2, h: y1 - y0, t: 1.2, r: 4, kanten: { links: [18], rechts: [18], oben: [18], unten: [18] }, in: g });
  b.kasten('Seitenblech rechts', lack, B / 2 - 1.5, B / 2, y0, y1, -T / 2 + 6, vorn - 16, { in: g });
  b.kasten('Trennwand', 'zink', xm - 1, xm + 1, y0, y1, -T / 2 + 8, vorn - 24, { in: g });
  b.kasten('Rückwand Technik', lack, xm, B / 2 - 2, y0, y1, -T / 2 + 4, -T / 2 + 5.5, { in: g });
  // Verflüssiger: links und hinten, davor ein schwarzes Drahtgitter
  const reg = b.gruppe('Verflüssiger', [-B / 2 + 20, y0, vorn - 30], { dreh: [0, 90, 0], in: g });
  tauscher(b, reg, { b: T - 82, h: y1 - y0, t: 34, farbe: 'schwarz', linien: false, boegen: false, rand: false });
  tauscher(b, b.gruppe('Register hinten', [-B / 2 + 20, y0, -T / 2 + 14], { in: g }), { b: xm + B / 2 - 24, h: y1 - y0, t: 34, farbe: 'schwarz', linien: false, boegen: false, rand: false });
  for (const z of [-T / 2 + 8, vorn - 29.2]) b.kasten('Eckpfosten', lack, -B / 2, -B / 2 + 14, y0, y1, z - 7, z + 7, { r: 4, achse: 'y', in: g });
  if (b.fern) return g;
  const xg = -B / 2 + 5;
  for (let i = 1; i < Math.round((y1 - y0) / 50); i++) b.rohr('Schutzgitter', 'schwarz', 3, [[xg, y0 + i * 50, -T / 2 + 15], [xg, y0 + i * 50, vorn - 36.2]], { seiten: 5, in: g, still: true });
  for (let z = -T / 2 + 40; z < vorn - 40; z += 50) b.rohr('Schutzgitter', 'schwarz', 3, [[xg, y0, z], [xg, y1, z]], { seiten: 5, in: g, still: true });
  // Regler mit Klappe und Wasseranschlüsse
  b.kasten('Regler', 'kunststoff:#2C2E30', xm + 60, B / 2 - 60, H * 0.62, H * 0.62 + 62, vorn + 4, vorn + 8, { r: 5, achse: 'z', in: g });
  b.schild('Regler', 'text|18.0 °C|#CFE9FF|#17232C', { o: [xm + 70, H * 0.62 + 10, vorn + 8.1], b: Math.max(60, B / 2 - xm - 140), h: 42, in: g });
  for (const [i, y] of [[0, 150], [1, 230]]) b.dreh(i ? 'Rücklauf' : 'Vorlauf', 'messing', [[44, 8], [33.7, 30]], [B / 2 - 90, y, -T / 2 + 4], '-z', { in: g });
  return g;
}

/* ---------- 4. BackCooler ---------- */
/** Blick von außen (+z); z = 0 ist die Schrankseite. o: { B, H, farbe, anschlag: links | rechts, oben, ivu } */
export function backCooler(b, ziel, o, y0 = 12) {
  const T = M('back');
  const w = o.B - 7;
  const h = o.H - 5;
  const stoff = 'lack:' + o.farbe;
  const rechts = o.anschlag === 'rechts';
  const g = b.gruppe('BackCooler', [rechts ? w / 2 : -w / 2, y0, 0], { in: ziel, bewegung: { art: 'tuer', id: 'back', name: 'BackCooler', winkel: rechts ? -120 : 120, hinter: undefined } });
  const x0 = rechts ? -w : 0;           // linke Kante, die Drehachse liegt bei x = 0
  const s = rechts ? -1 : 1;            // Richtung von der Drehachse zur Tür
  const rand = M('backRand');
  const rs = 74;
  const cb = w - 2 * rand;
  const ch = h - 2 * rand - 40;
  const cy = rand + (o.oben ? 0 : 40);
  const gx = rechts ? 34 : w - 34;
  const [ax, az, abstand] = M('backAn');
  const zs = [T - az - abstand, T - az];
  // Außen: Lochblech mit umlaufender Kante
  b.wanne('Kühltür außen', stoff, { o: [x0, 0, T], b: w, h, t: 1.5, r: 1.5, kanten: { links: [T - 8, 14], rechts: [T - 8, 14], oben: [T - 8, 14], unten: [T - 8, 14] }, feld: { form: 'sechseck', loch: N.sechs, teilung: N.teilung, x: w / 2, y: h / 2, b: w - 2 * rs, h: h - 2 * rs }, loecher: [feldMitte(gx, h / 2 + I('griffY'), ...I('griffLoch'), 0.5)], kantLoecher: { [o.oben ? 'oben' : 'unten']: [zs.map(z => kreis((s > 0) === !o.oben ? ax : w - ax, T - z, 37))] }, in: g });
  const c = b.gruppe('Wärmeübertrager 3R', [rechts ? x0 + rand : x0 + w - rand, cy, rechts ? 18 : 18 + M('backT')], { dreh: [0, rechts ? 0 : 180, 0], in: g });
  tauscher(b, c, { b: cb, h: ch, t: M('backT'), farbe: 'alu', reihen: 3, linien: false });
  // Innen: verzinktes Rahmenblech mit zwei weißen Filtermatten (Gleichrichter und Filter G3), dazwischen ein Aluminiumprofil (Foto Katalog S. 52)
  const mitte = cy + ch / 2;
  const matten = [[cy + 6, mitte - 14], [mitte + 14, cy + ch - 6]];
  b.prisma('Innenrahmen', 'zink', { o: [x0, 0, 6.4], t: 1.5, kontur: rechteck(1.7, 1.7, w - 1.7, h - 1.7), loecher: matten.map(([a, e]) => rechteck(rand + 6, a, w - rand - 6, e, 3)), blech: true, in: g });
  for (const [a, e] of matten) {
    b.prisma('Filterrahmen', 'alu', { o: [x0, 0, 4], t: 2.4, kontur: rechteck(rand, a - 6, w - rand, e + 6, 2), loecher: [rechteck(rand + 10, a + 4, w - rand - 10, e - 4, 2)], in: g });
    b.kasten('Filtermatte G3', 'weiss', x0 + rand + 7, x0 + w - rand - 7, a + 1, e - 1, 6.5, 16, { achse: 'z', in: g });
  }
  if (!b.fern) {
    b.kasten('Querprofil', 'alu', x0 + rand - 14, x0 + w - rand + 14, mitte - 8, mitte + 8, 1, 6.4, { r: 2, achse: 'z', in: g });
    for (const x of [x0 + rand - 6, x0 + w - rand + 6]) b.schraube([x, mitte, 1], '-z', { d: 9, kopf: 2, in: g });
    // Dichtung auf der Dichtkante des Schrankrahmens, 34 bis 46 ab Türkante
    b.prisma('Dichtung', 'schaum', { o: [x0, 0, -6], t: 12.4, kontur: rechteck(34, 34, w - 34, h - 34, 12), loecher: [rechteck(46, 46, w - 46, h - 46, 4)], in: g, still: true });
    // Schließstange neben dem Griff, eine Lasche verbindet sie mit der Schlosswelle (Lage angenommen)
    const xr = x0 + gx + (rechts ? 24 : -24), yg = h / 2 + I('griffAchse');
    b.kasten('Schließstange', 'zink', xr - 7, xr + 7, 60, h - 60, T - 27, T - 24, { in: g });
    b.kasten('Schließlasche', 'zink', Math.min(x0 + gx - 9, xr - 7), Math.max(x0 + gx + 9, xr + 7), yg - 9, yg + 9, T - 30.2, T - 27.2, { r: 3, achse: 'z', in: g });
    b.schraube([x0 + gx, yg, T - 30.2], '-z', { d: 13, kopf: 3, in: g });
  }
  griff(b, b.gruppe('Griff', [x0, 0, T], { in: g }), gx, h / 2 + I('griffY'));
  for (const y of [130, h / 2, h - 130]) {
    // im Spalt zwischen Rahmen und Tür, Achse = Drehachse der Tür
    const [u0, u1] = s > 0 ? [-3.4, 12.6] : [-12.6, 3.4];
    b.kasten('Scharnier', 'schwarz', u0, u1, y - 45, y + 45, -5.6, 6.2, { r: 3, achse: 'y', loecher: b.fern ? [] : [kreis(5.6, -u0, 5.4)], in: g });
    if (!b.fern) b.zylinder('Scharnierstift', 'edelstahl', 5, 104, [0, y - 52, 0], 'y', { in: g });
  }
  // Wasserführende Drehgelenke in einem Eckblock, Achsen nach Anleitung S. 17; Gewinde 1 1/4 Zoll nach außen, unten kurz, weil das Rack auf dem Boden steht
  const xs = s * ax;
  const yb = o.oben ? h : 0;
  const di = o.oben ? 1 : -1;
  b.prisma('Eckblock', 'alu', { o: [s > 0 ? 1 : -78, o.oben ? h : -6, T - 108], u: Z, v: X, t: 6, kontur: rechteck(0, 0, 106, 77, 8), loecher: zs.map(z => kreis(z - T + 108, s > 0 ? ax - 1 : 78 - ax, 36)), in: g });
  zs.forEach((z, i) => {
    b.dreh(i ? 'Rücklauf 1 1/4"' : 'Vorlauf 1 1/4"', 'messing', o.oben ? [[49, 3, 34], [46, 10, 34], [M('wasser'), 21, 34]] : [[49, 2, 34], [46, 4, 34], [M('wasser'), 9, 34]], [xs, yb + di * 6, z], di > 0 ? 'y' : '-y', { in: g });
    if (b.fern) return;
    b.rohr(i ? 'Rücklauf Sammler' : 'Vorlauf Sammler', 'kupfer', 35, [[xs, yb + di * 5, z], [xs, yb - di * (h - 90), z]], { in: g });
    for (let q = 0; q < 6; q++) {
      const y = cy + 61.5 + 50 * Math.round((160 + q * (h - 320) / 5 - cy - 61.5) / 50); // zwischen den Rohrbögen
      b.rohr('Verteilerrohr', 'kupfer', 12, [[xs, y, z], [s * (rand + 4), y, z]], { in: g, still: true });
    }
  });
  if (!b.fern) b.dreh('Entlüftungsventil', 'messing', [[16, 10], [10, 9]], [s * ax, o.oben ? h - 120 : h - 80, zs[1] - 12], '-z', { in: g });
  if (o.ivu) ivu(b, g, { B: o.B, H: o.H, x: x0 + w / 2, y: h / 2 });
  return g;
}
/** Inside Ventilation-Unit: schwarzes Gehäuse mit vier EC-Axialventilatoren auf der Innenseite des BackCoolers (Foto Katalog S. 56) */
export function ivu(b, ziel, { B, H, x, y }) {
  const w = M('ivuB')[B];
  const h = M('ivuH')[H];
  const T = M('ivuT');
  const g = b.gruppe('Inside Ventilation-Unit', [x, y - h / 2, 0], { dreh: [0, 180, 0], in: ziel });
  const lack = 'lack:9005';
  const d = Math.min(300, w - 90);
  const mitte = 190;                     // Höhe des mittleren Blechs mit dem Bedienfeld
  const feld = (h - mitte) / 2;
  const fase = 46;
  const ys = [feld * 0.25, feld * 0.75, h - feld * 0.75, h - feld * 0.25];
  // Haube mit gefasten Längskanten, vorn drei verschraubte Bleche
  const wf = w - 2 * fase;
  const breit = Math.max(wf, d + 30);
  const f = (w - breit) / 2;
  const oeffnungen = ys.map(v => kreis(v, f > 6 ? breit / 2 : w / 2, d + 1));
  b.kant('Gehäuse IVU', lack, { o: [w / 2, 0, 2], u: NX, v: Z, laenge: h, punkte: f > 6 ? [[0, 0], [0, T - 42], [f, T - 5.1], [w - f, T - 5.1], [w, T - 42], [w, 0]].reverse() : [[0, 0], [0, T - 5.1], [w, T - 5.1], [w, 0]].reverse(), t: 1.5, r: 2, loecher: f > 6 ? [null, null, oeffnungen] : [null, oeffnungen], in: g });
  for (const yy of [0, h - 1.5]) b.kasten('Stirnblech', lack, -w / 2 + 2, w / 2 - 2, yy, yy + 1.5, 2, T - 42, { in: g });
  const bleche = [[0, feld], [feld, feld + mitte], [feld + mitte, h]];
  bleche.forEach(([a, e], i) => {
    const loecher = i === 1 ? [] : ys.filter(v => v > a && v < e).map(v => kreis(breit / 2, v - a - 1, d + 1));
    b.prisma('Lüfterblech', lack, { o: [-breit / 2, a + 1, T - 3], t: 1.5, kontur: rechteck(0, 0, breit, e - a - 2, 2), loecher, blech: true, in: g });
    if (!b.fern) for (const px of [-1, 1]) for (const py of [a + 14, e - 14]) b.schraube([px * (breit / 2 - 10), py, T - 1.5], 'z', { d: 8, kopf: 2, stoff: 'schwarz', in: g });
  });
  for (const v of ys) axialluefter(b, g, [0, v, T - 1.5], { d: d - 6, fluegel: 7, ringe: 9, tiefe: 58, name: 'EC-Axialventilator' });
  // Bedienfeld unter durchsichtiger Klappe: Hauptschalter und Regler
  const my = h / 2 + mitte * 0.2;
  b.kasten('Bedienfeld', 'grau', -96, 96, my - 40, my + 40, T - 1.5, T + 1, { r: 4, achse: 'z', in: g });
  b.kasten('Hauptschalterplatte', 'kunststoff:#F2C21A', -86, -34, my - 26, my + 26, T + 1, T + 3, { r: 3, achse: 'z', in: g });
  b.dreh('Hauptschalter', 'kunststoff:#C3202A', [[36, 5], [26, 11]], [-60, my, T + 3], 'z', { in: g });
  if (b.fern) return;
  b.schild('Anzeige', 'bildschirm|IVU|1,5 m/s', { o: [-10, my - 24, T + 1.1], b: 90, h: 48, in: g });
  b.kasten('Klappe', 'klar', -100, 100, my - 44, my + 44, T + 20, T + 22, { r: 5, achse: 'z', in: g });
  // Seitlich Netzanschluss und zwei Sensorbuchsen auf einem Blech
  b.kasten('Anschlussblech', 'alu', -w / 2 - 1.5, -w / 2, h / 2 - 95, h / 2 + 45, 42, 84, { achse: 'x', in: g });
  b.kasten('Einbaustecker C14', 'schwarz', -w / 2 - 4, -w / 2 - 1.5, h / 2 - 5, h / 2 + 32, 48, 78, { r: 2, achse: 'x', in: g });
  for (const q of [-32, -66]) b.dreh('Sensorbuchse M12', 'schwarz', [[20, 3], [12, 8]], [-w / 2 - 1.5, h / 2 + q, 63], '-x', { in: g });
}

/* ---------- 5. Slot-InCooler ---------- */
/** Lage der Leitungen quer (Vorlauf, Rücklauf, Kondensat) und hinter dem Wärmeübertrager */
const SLOT_X = [-20, 20];
const SLOT_ABLAUF = 28;
const slotRohrZ = (zg, lc, i) => zg - 26 - lc - 30 - i * 34;
/** seite: links | rechts (im Schrank, von vorn). y = Unterkante, Mitte der Tiefe bei z = 0, x0 = Innenkante Schrankrahmen */
export function slotIn(b, ziel, { T, seite, oben, x0, y }) {
  const [B, H] = M('slot');
  const L = M('slotT')[T];
  const s = seite === 'rechts' ? 1 : -1;
  const g = b.gruppe('Slot-InCooler', [s * (x0 - B / 2), y, 0], { in: ziel });
  const zv = L / 2;
  const d = M('slotLuft');
  const hk = 190;                       // Elektroeinheit oben
  const rohrH = 120;                    // Platz für die Anschlussbaugruppe
  const ya = oben ? 0 : rohrH;
  const yb = oben ? H - hk - rohrH : H - hk;
  const tg = 58;                        // Tiefe der Ausblasgitter
  const zg = zv - tg;
  const ys = [0, 1, 2, 3].map(i => ya + (yb - ya) * (i + 0.5) / 4);
  // Gehäuse 1 mm: zwei Seitenbleche, das innere hat hinten vier Ansaugöffnungen
  for (const q of [1, -1]) {
    const innen = q === -s;
    const l = zg + zv;
    const m = b.gruppe('Seitenblech', [q * B / 2, ya, q > 0 ? zg : -zv], { dreh: [0, q > 0 ? 90 : -90, 0], in: g });
    const loecher = innen ? ys.map(v => kreis(q > 0 ? l - 130 : 130, v - ya, d - 14)) : [];
    // Durchgänge in Boden und Deckel für die Anschlussbaugruppe und den Kondensatablauf
    const durch = (liste, deckel) => [liste.filter(([x]) => x * q > 0).map(([x, z, dr]) => {
      const a = q > 0 ? zg - z : z + zv;
      return kreis(deckel ? l - a : a, B / 2 - q * x, dr + 3);
    })];
    const rohre = SLOT_X.map((x, i) => [x, slotRohrZ(zg, L - 370, i), 28]);
    const ablauf = [SLOT_ABLAUF, zg - 60, M('kondensat') - 5];
    b.wanne(innen ? 'Seitenblech innen' : 'Seitenblech außen', 'zink', { b: l, h: yb - ya, t: 1, r: 1, kanten: { oben: [B / 2 - 2], unten: [B / 2 - 2] }, kantLoecher: { oben: durch(oben ? rohre : [], true), unten: durch(oben ? [ablauf] : [...rohre, ablauf], false) }, loecher, in: m });
  }
  b.kasten('Rückblech', 'zink', -B / 2 + 1.2, B / 2 - 1.2, ya + 2.2, yb - 2.2, -zv, -zv + 1, { in: g });
  for (const v of ys) axialluefter(b, g, [-s * (B / 2 - 13), v, -zv + 130], { d: d - 20, dreh: [0, -s * 90, 0], fluegel: 7, ringe: 6, tiefe: 56, ring: 'zink', name: 'Ventilator' });
  // Wärmeübertrager hinter den Gittern, blau beschichtet
  const lc = L - 370;
  const c = b.gruppe('Wärmeübertrager', [-32, ya + 10, zg - 26], { dreh: [0, 90, 0], in: g });
  tauscher(b, c, { b: lc, h: yb - ya - 20, t: 64, farbe: 'blau', reihen: 3, boegen: false });
  if (!b.fern) b.kasten('Leitblech', 'zink', -B / 2 + 2, B / 2 - 2, ya + 6, yb - 6, zg - 26 - lc - 4, zg - 26 - lc - 2.8, { in: g });
  // Ausblasgitter vorn und zur Rackmitte hin, zweiteilig, dazwischen das Mittelteil mit der Kabeldurchführung (Foto Katalog S. 34)
  const ym = (ya + yb) / 2;
  const gitter = (u0, u1) => {
    const h = u1 - u0;
    const loch = br => ({ form: 'rund', loch: 4, teilung: 6, x: br / 2, y: h / 2, b: br - 8, h: h - 12 });
    b.prisma('Ausblasgitter', 'lack:9005', { o: [-B / 2 + 1, u0, zv - 1], t: 1, kontur: rechteck(0, 0, B - 2, h), feld: loch(B - 2), blech: true, in: g });
    b.prisma('Ausblasgitter', 'lack:9005', { o: [-s * B / 2 + (s > 0 ? 0 : -1), u0, zg], u: Y, v: Z, t: 1, kontur: rechteck(0, 0, h, tg), feld: { form: 'rund', loch: 4, teilung: 6, x: h / 2, y: tg / 2, b: h - 12, h: tg - 8 }, blech: true, in: g });
    b.kasten('Seitenblech vorn', 'zink', s > 0 ? B / 2 - 1 : -B / 2, s > 0 ? B / 2 : -B / 2 + 1, u0, u1, zg, zv - 1, { in: g });
  };
  gitter(ya + 60, ym - 55);
  gitter(ym + 55, yb - 60);
  const blech = (name, u0, u1, loecher = []) => b.wanne(name, 'zink', { o: [-B / 2, u0, zv], b: B, h: u1 - u0, t: 1, r: 1, kanten: { links: [tg], rechts: [tg] }, loecher, in: g });
  blech('Fußblech', ya + 1, ya + 59);
  blech('Mittelteil', ym - 54, ym + 54, [feldMitte(B / 2 - s * 18, 54, 46, 78, 4)]);
  blech('Kopfblech', yb - 59, yb - 1, [kreis(B / 2, 30, 7)]);
  if (!b.fern) {
    b.kasten('Bürstenrahmen', 'zink', -s * 18 - 27, -s * 18 + 27, ym - 43, ym + 43, zv - 16, zv - 2, { achse: 'z', loecher: [feldMitte(27, 43, 40, 72, 3)], in: g });
    b.dreh('Tülle', 'gummi', [[42, 6, 26], [34, 18, 26]], [-s * 18, ym, zv - 22], 'z', { in: g });
  }
  // Elektroeinheit oben: Hauptschalter, Lüftung, Anzeige, Netzanschluss
  const y1 = H - hk;
  const he = b.fern ? [] : [kreis(B / 2, 146, 22), ...reihe(5, B / 2 + 10, 78, 0, 8, (a, v) => langloch(a + 12, v, 28, 4)), feldMitte(B / 2 - 18, 72, 40, 50, 2), feldMitte(B / 2, 30, 48, 28, 2)];
  b.wanne('Elektroeinheit', 'zink', { o: [-B / 2, y1, zv - 8], b: B, h: hk - 2, t: 1, r: 1, kanten: { links: [240], rechts: [240], oben: [240], unten: [240] }, loecher: he, in: g });
  b.kasten('Hauptschalterplatte', 'schwarz', -26, 26, y1 + 120, y1 + 172, zv - 8, zv - 6, { r: 4, achse: 'z', in: g });
  b.dreh('Hauptschalter', 'kunststoff:#C3202A', [[32, 5], [24, 18]], [0, y1 + 146, zv - 6], 'z', { in: g });
  if (!b.fern) {
    b.kasten('Anzeige', 'schwarz', -38, 2, y1 + 47, y1 + 97, zv - 12, zv - 7.6, { r: 2, achse: 'z', in: g });
    b.schild('Anzeige', 'text|18.0|#bfffd0|#12301a', { o: [-35, y1 + 62, zv - 7.5], b: 34, h: 20, in: g });
    b.kasten('Einbaustecker C14', 'schwarz', -24, 24, y1 + 16, y1 + 44, zv - 26, zv - 6, { r: 2, achse: 'z', in: g });
  }
  if (b.fern) return g;
  slotRohre(b, g, { zv, zg, lc, ya, yb, oben });
  return g;
}
/** Anschlussbaugruppe 1 Zoll: beide Leitungen kommen hinter dem Wärmeübertrager an und laufen nach vorn; dazu der Kondensatablauf */
function slotRohre(b, g, { zv, zg, lc, ya, yb, oben }) {
  const di = oben ? 1 : -1;
  const kante = oben ? yb : ya;
  const d1 = M('wasser1');
  [[SLOT_X[0], 34, 'Vorlauf 1"'], [SLOT_X[1], 80, 'Rücklauf 1"']].forEach(([x, ab, name], i) => {
    const y = kante + di * ab;
    const zr = slotRohrZ(zg, lc, i);
    b.rohr(name, 'kupfer', 28, [[x, kante - di * 90, zr], [x, y, zr], [x, y, zv - 46]], { ecke: 34, in: g });
    b.dreh('Überwurfmutter', 'messing', [[d1 + 10, 22], [d1, 18]], [x, y, zv - 48], 'z', { in: g });
    b.zylinder('Lötfitting', 'kupfer', 32, 26, [x, y, zv - 150], 'z', { in: g });
  });
  b.rohr('Kondensatanschluss 1/2"', 'kupfer', M('kondensat') - 5, [[SLOT_ABLAUF, ya + 4, zg - 60], [SLOT_ABLAUF, Math.max(6, ya - 26), zg - 60]], { in: g });
}
