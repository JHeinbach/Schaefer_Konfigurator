/* =====================================================================
   SCHÄFER Konfigurator Live – 3D-Bausatz für den Kleiderspind KL26 (früher BA26) erzeugen
   ---------------------------------------------------------------------
   Aus dem CAD-Export „KL 3-300 S-Loch Sitzbank BA26“ (3 Abteile à 300 mm, durchgehende Türen, Sitzbank)
   entsteht ein Bausatz, aus dem die Seite /kleiderspind jede Ausführung zusammensetzt:
   2, 3 oder 4 Abteile, 300 oder 400 mm Abteilbreite, durchgehende oder halbe Fachhöhe,
   bodenstehend, mit Füßen, Sockel oder Sitzbank.
   Abgeleitet wird nur aus echten CAD-Teilen, maßhaltig und ohne Verzerrung:
     • Boden, Deckel und Rückwand werden an den Mittelwänden in Abteilstücke geschnitten (links, Mitte, rechts)
     • 400er-Türen erhalten sechs zusätzliche Lochreihen (Lochabstand 15 mm) und 10 mm glatten Rand
     • halbe Türen werden im glatten Mittelfeld gekürzt, Lochfelder und Schloss bleiben unverändert
     • Füße aus Fußrohr und Verstellgleiter der Sitzbank
   Verbreitert wird nur an Ebenen ohne Eckpunkte (dort ist die Fläche eben) – Löcher, Kanten und Biegungen
   behalten ihre Form. Die Laufzeit (betriebseinrichtung/seite/js/bausatz.js) dehnt an den mitgelieferten Ebenen.
   Inhalt
     1. Aufruf  2. Geometrie-Helfer (Einbrennen, Schneiden, Verschieben, Lücken)  3. Teile sammeln
     4. Ableitungen (Abteilstücke, Türen, Füße)  5. Ausgabe als GLB (Y oben, Vorderseite +Z, Meter)
   Aufruf: node tools/ba26-bausatz.mjs [quelle.glb] [ziel.glb]
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, weld, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

/* ---------- 1. Aufruf ---------- */
const QUELLE = process.argv[2] || 'data/cad/ba26/KL 3-300 S-Loch Sitzbank BA26.glb';
const ZIEL = process.argv[3] || 'public/assets/modelle/ba26-bausatz.glb';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const src = await io.read(QUELLE);
const nodes = src.getRoot().listNodes();

/* ---------- 2. Geometrie-Helfer ----------
   Eine Geometrie ist { mat, pos: number[], nrm: number[], uv: number[] | null, idx: number[] } in Metern,
   Achsen wie three.js: x nach rechts, y nach oben, z zum Betrachter. Ursprung: Mitte des Korpus, Unterkante Boden,
   Mitte der Tiefe. CAD: z oben, Vorderseite −y, Ursprung beliebig. */
const MITTE_X = 0.95, BODEN_Z = 0.005, MITTE_Y = -0.25;
const conv = (x, y, z) => [x - MITTE_X, z - BODEN_Z, -y + MITTE_Y];
const convN = (x, y, z) => [x, z, -y];

/** Weltmatrix eines Knotens (Spaltenform wie glTF) */
function world(n) {
  let m = n.getMatrix();
  for (let p = n.getParentNode(); p; p = p.getParentNode()) m = mul(p.getMatrix(), m);
  return m;
}
function mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
const apply = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
const applyN = (m, x, y, z) => { const v = [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]; const l = Math.hypot(...v) || 1; return v.map(c => c / l); };

/** Alle Netze unter einem Knoten in Bausatz-Koordinaten einbrennen; matOf(quellMaterial, knotenName) → Bausatz-Material */
function bake(root, matOf) {
  /** @type {any[]} */ const out = [];
  const walk = n => {
    const mesh = n.getMesh();
    if (mesh) {
      const m = world(n);
      for (const prim of mesh.listPrimitives()) {
        const P = prim.getAttribute('POSITION').getArray(), N = prim.getAttribute('NORMAL')?.getArray(), T = prim.getAttribute('TEXCOORD_0')?.getArray();
        const g = { mat: matOf(prim.getMaterial()?.getName() || '', n), pos: [], nrm: [], uv: T ? [] : null, idx: [] };
        for (let i = 0; i < P.length / 3; i++) {
          g.pos.push(...conv(...apply(m, P[i * 3], P[i * 3 + 1], P[i * 3 + 2])));
          g.nrm.push(...(N ? convN(...applyN(m, N[i * 3], N[i * 3 + 1], N[i * 3 + 2])) : [0, 1, 0]));
          if (T) g.uv.push(T[i * 2], T[i * 2 + 1]);
        }
        const I = prim.getIndices()?.getArray();
        g.idx = I ? Array.from(I) : Array.from({ length: P.length / 3 }, (_, i) => i);
        out.push(g);
      }
    }
    n.listChildren().forEach(walk);
  };
  walk(root);
  return out;
}
const AX = { x: 0, y: 1, z: 2 };
const clone = g => ({ mat: g.mat, pos: [...g.pos], nrm: [...g.nrm], uv: g.uv ? [...g.uv] : null, idx: [...g.idx] });

/** Teil der Geometrie mit lo ≤ Koordinate ≤ hi; Dreiecke an den Ebenen werden geteilt (Kanten-Zwischenspeicher hält das Netz dicht) */
function clip(g, axis, lo, hi) {
  const a = AX[axis];
  let cur = g;
  for (const [plane, keepAbove] of [[lo, true], [hi, false]]) {
    if (!Number.isFinite(plane)) continue;
    const o = { mat: cur.mat, pos: [], nrm: [], uv: cur.uv ? [] : null, idx: [] };
    const map = new Map(), edge = new Map();
    const inside = i => keepAbove ? cur.pos[i * 3 + a] >= plane - 1e-9 : cur.pos[i * 3 + a] <= plane + 1e-9;
    const keep = i => {
      if (!map.has(i)) { map.set(i, o.pos.length / 3); o.pos.push(cur.pos[i * 3], cur.pos[i * 3 + 1], cur.pos[i * 3 + 2]); o.nrm.push(cur.nrm[i * 3], cur.nrm[i * 3 + 1], cur.nrm[i * 3 + 2]); if (o.uv) o.uv.push(cur.uv[i * 2], cur.uv[i * 2 + 1]); }
      return map.get(i);
    };
    const cut = (i, j) => {
      const k = i < j ? `${i}_${j}` : `${j}_${i}`;
      if (edge.has(k)) return edge.get(k);
      const di = cur.pos[i * 3 + a] - plane, dj = cur.pos[j * 3 + a] - plane, t = di / (di - dj);
      const lerp = (arr, s) => Array.from({ length: s }, (_, c) => arr[i * s + c] + (arr[j * s + c] - arr[i * s + c]) * t);
      const p = lerp(cur.pos, 3); p[a] = plane;
      const n = lerp(cur.nrm, 3), l = Math.hypot(...n) || 1;
      const v = o.pos.length / 3; o.pos.push(...p); o.nrm.push(...n.map(c => c / l)); if (o.uv) o.uv.push(...lerp(cur.uv, 2));
      edge.set(k, v); return v;
    };
    for (let t = 0; t < cur.idx.length; t += 3) {
      const tri = [cur.idx[t], cur.idx[t + 1], cur.idx[t + 2]], ins = tri.map(inside);
      if (ins.every(Boolean)) { o.idx.push(...tri.map(keep)); continue; }
      if (!ins.some(Boolean)) continue;
      const poly = [];
      for (let k = 0; k < 3; k++) {
        const i = tri[k], j = tri[(k + 1) % 3];
        if (ins[k]) poly.push(keep(i));
        if (ins[k] !== ins[(k + 1) % 3]) poly.push(cut(i, j));
      }
      for (let k = 1; k + 1 < poly.length; k++) o.idx.push(poly[0], poly[k], poly[k + 1]);
    }
    cur = o;
  }
  return cur;
}
/** Eckpunkte jenseits einer Ebene verschieben (dir = +1: Koordinate > Ebene, −1: < Ebene) */
function shift(g, axis, plane, delta, dir = 1) {
  const a = AX[axis];
  for (let i = a; i < g.pos.length; i += 3) if ((g.pos[i] - plane) * dir > 0) g.pos[i] += delta;
  return g;
}
const move = (g, dx = 0, dy = 0, dz = 0) => { for (let i = 0; i < g.pos.length; i += 3) { g.pos[i] += dx; g.pos[i + 1] += dy; g.pos[i + 2] += dz; } return g; };
function bounds(list) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const g of list) for (let i = 0; i < g.pos.length; i += 3) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], g.pos[i + c]); mx[c] = Math.max(mx[c], g.pos[i + c]); }
  return { min: mn, max: mx, mitte: mn.map((v, c) => (v + mx[c]) / 2), groesse: mn.map((v, c) => mx[c] - v) };
}
/** Größte Lücke ohne Eckpunkte entlang einer Achse im Bereich [lo, hi]; Ergebnis: Mitte der Lücke und Breite */
function gap(list, axis, lo, hi) {
  const a = AX[axis], vals = new Set();
  for (const g of list) for (let i = a; i < g.pos.length; i += 3) vals.add(Math.round(g.pos[i] * 1e5) / 1e5);
  const s = [lo, ...[...vals].filter(v => v > lo && v < hi).sort((p, q) => p - q), hi];
  let best = { ebene: NaN, breite: 0 };
  for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > best.breite) best = { ebene: (s[i] + s[i - 1]) / 2, breite: s[i] - s[i - 1] };
  return best;
}
const r4 = v => Math.round(v * 1e4) / 1e4;

/* ---------- 3. Teile sammeln ---------- */
const byName = (re, all = false) => { const f = nodes.filter(n => re.test(n.getName())); if (!f.length) throw new Error('Teil fehlt: ' + re); return all ? f : f[0]; };
// Werkstoffe: Gehäuse und Tür folgen den gewählten Farben, alles andere ist fest
const STANDARD = { Snow: 'gehaeuse', SmoothIvory: 'tuer', RubberBlackVersion11: 'gummi', MetallStahl: 'zink', SmoothBlack: 'schwarz', M244244244: 'schloss-hell',
  M165173177: 'schloss', SEND: 'stahl', Stahl: 'stahl', SmoothOffWhite: 'buche', SmoothMediumGray: 'kunststoff', SemiPolished: 'stahl', Plate: 'stahl', Gray: 'kunststoff',
  SmoothDarkForestGreen: 'kunststoff', SmoothAsh: 'zink' };
const matStd = (m, n) => {
  const name = n.getName() + ' ' + (n.getParentNode()?.getName() || '');
  if (/Fachboden/.test(name)) return 'zink';                         // „vz“: verzinkt
  if (/Scharnier Montageplatte|Verstärkungsplatte|Einpressmutter/.test(name)) return 'zink';
  if (/Abdeckstopfen/.test(name)) return 'schwarz';
  if (!(m in STANDARD)) console.warn('Unbekannter Werkstoff', m, 'an', n.getName());
  return STANDARD[m] || 'stahl';
};
const part = re => bake(byName(re), matStd);
const parts = re => byName(re, true).map(n => bake(n, matStd));

const korpus = byName(/^KL Korpus/);
const kids = korpus.listChildren();
const kid = re => { const k = kids.find(n => re.test(n.getName())); if (!k) throw new Error('Korpusteil fehlt: ' + re); return bake(k, matStd); };
const boden = kid(/Grundboden/), deckel = kid(/Deckel/), rueckwand = kid(/Rückwand/);
const seiteL = kid(/Seitenwand links/), seiteR = kid(/Seitenwand rechts/);
const mittelwaende = parts(/^KL Mittelwand/);
const tueren = parts(/^KL Tür S-Lochung/), schloesser = parts(/^KL BA26 SPS Drehverschluss/);
const kabeltuellen = parts(/^Kabeltülle/);
const faecher = parts(/^KL Fachboden 300/), stangen = parts(/^Kleiderstange KS/), halter = parts(/^Kleiderstangenhalter/), haken = parts(/^Einhängehaken/);
const bank = part(/^KL Sitzbankgestell/);

/* ---------- 4. Ableitungen ---------- */
const BREITE = 0.3, ABTEILE = 3, KORPUS = BREITE * ABTEILE;          // Quelle: 3 Abteile à 300 mm
const mitteAbteil = i => -KORPUS / 2 + BREITE * (i + 0.5);            // −0,3 / 0 / +0,3
const teil = {};                                                    // Name → { geo: [], extras }
const add = (name, geo, extras = {}) => { teil[name] = { geo: geo.filter(g => g.idx.length), extras }; };
const um = (list, dx = 0, dy = 0, dz = 0) => list.map(g => move(clone(g), dx, dy, dz));
const inAbteil = (list, i) => um(list, -mitteAbteil(i));
const dehnEbene = (list, lo, hi, name) => {
  const g = gap(list, 'x', lo, hi);
  if (!(g.breite > 0.004)) throw new Error(`${name}: keine ebene Stelle zum Verbreitern gefunden`);
  return r4(g.ebene);
};

// 4a Korpus: Abteilstücke (an den Mittelwänden geschnitten), Seitenwände, Mittelwand, Kabeltülle
for (const [name, list] of [['boden', boden], ['deckel', deckel], ['rueckwand', rueckwand]]) {
  [['links', 0], ['mitte', 1], ['rechts', 2]].forEach(([lage, i]) => {
    const lo = i === 0 ? -Infinity : mitteAbteil(i) - BREITE / 2, hi = i === 2 ? Infinity : mitteAbteil(i) + BREITE / 2;
    const stueck = inAbteil(list.map(g => clip(g, 'x', lo, hi)), i);
    // Verbreitern (400 mm) an einer ebenen Stelle zwischen den Mittelwand-Anschlüssen
    add(`${name}-${lage}`, stueck, { dehnung: dehnEbene(stueck, -0.11, 0.11, `${name}-${lage}`) });
  });
}
const sl = bounds(seiteL), sr = bounds(seiteR);
add('seite-links', um(seiteL, KORPUS / 2), {});                      // linke Außenkante bei x = 0
add('seite-rechts', um(seiteR, -KORPUS / 2), {});                    // rechte Außenkante bei x = 0
const mw = mittelwaende[0], mwx = bounds(mw).mitte[0];
add('mittelwand', um(mw, -mwx));
const kt = kabeltuellen[0]; add('kabeltuelle', um(kt, -bounds(kt).mitte[0]));

// 4b Innenleben je Abteil (Stücke des ersten Abteils, Ursprung Abteilmitte)
const abteilVon = list => list.findIndex(g => Math.abs(bounds(g).mitte[0] - mitteAbteil(0)) < BREITE / 2);
const ersteIm = list => list.filter(g => bounds(g).mitte[0] < mitteAbteil(0) + BREITE / 2);
const fach = inAbteil(faecher[abteilVon(faecher)], 0), stange = inAbteil(stangen[abteilVon(stangen)], 0);
add('fachboden', fach, { dehnung: dehnEbene(fach, -0.1, 0.1, 'fachboden') });
add('kleiderstange', stange, { dehnung: dehnEbene(stange, -0.1, 0.1, 'kleiderstange') });
const halterIm = ersteIm(halter).sort((p, q) => bounds(p).mitte[0] - bounds(q).mitte[0]);
add('stangenhalter-links', inAbteil(halterIm[0], 0)); add('stangenhalter-rechts', inAbteil(halterIm[halterIm.length - 1], 0));
const hakenIm = ersteIm(haken).sort((p, q) => bounds(p).mitte[0] - bounds(q).mitte[0]);
add('haken', um(inAbteil(hakenIm[1], 0), -bounds(inAbteil(hakenIm[1], 0)).mitte[0]), { abstaende: hakenIm.map(h => r4(bounds(h).mitte[0] - mitteAbteil(0))) });

// 4c Türen: Drehpunkt an der Bandseite (gegenüber dem Schloss), Unterkante wie im CAD
const tuer0 = tueren.find(t => Math.abs(bounds(t).mitte[0] - mitteAbteil(0)) < 0.1), tb = bounds(tuer0);
const schloss0 = schloesser.find(s => bounds(s).mitte[0] < mitteAbteil(0) + BREITE / 2);
const schlossLinks = bounds(schloss0).mitte[0] < tb.mitte[0];
// Drehachse des Schlosses: Mitte des Knaufs (Teil 1), senkrecht zur Tür – Knauf und Riegel drehen beim Öffnen gemeinsam
const schlossKnoten = byName(/^KL BA26 SPS Drehverschluss/, true).find(n => bounds(bake(n, matStd)).mitte[0] < mitteAbteil(0) + BREITE / 2);
const knauf = schlossKnoten.listChildren().find(c => /Teil 1/.test(c.getName()));
if (!knauf) throw new Error('Knauf des Schlosses (Teil 1) fehlt');
const achse = bounds(bake(knauf, matStd)).mitte;
const mitteY = tb.mitte[1];
function tuerVariante(breit, halb) {
  let t = [clone(tuer0[0])];
  const s = schloss0.map(clone);
  if (halb) {
    // halbe Höhe zuerst (das Mittelfeld ist im CAD frei von Eckpunkten): glattes Feld oben und unten kürzen,
    // Lochfelder und Schlossloch bleiben unverändert
    const hoehe = (tb.groesse[1] - SPALT_HALB) / 2, d = (tb.groesse[1] - hoehe) / 2;
    const oben = gap(t, 'y', mitteY + 0.05, tb.max[1] - 0.1), unten = gap(t, 'y', tb.min[1] + 0.1, mitteY - 0.05);
    if (oben.breite < d || unten.breite < d) throw new Error('Mittelfeld zu klein zum Kürzen');
    t.forEach(g => { shift(g, 'y', oben.ebene, -d, 1); shift(g, 'y', unten.ebene, d, -1); });
  }
  if (breit) {
    // sechs Lochreihen einsetzen: Ausschnitt zwischen zwei Lochspalten-Lücken nahe der Mitte kopieren
    const tb2 = bounds(t), xs = new Set();
    for (let i = 0; i < t[0].pos.length; i += 3) {
      const y = t[0].pos[i + 1];
      if (Math.abs(y - (tb2.min[1] + 0.06)) < 0.05 || Math.abs(y - (tb2.max[1] - 0.06)) < 0.05) xs.add(Math.round(t[0].pos[i] * 1e5) / 1e5);
    }
    const sx = [...xs].sort((p, q) => p - q), luecken = [];
    for (let i = 1; i < sx.length; i++) if (sx[i] - sx[i - 1] > 0.006) luecken.push((sx[i] + sx[i - 1]) / 2);
    const c1 = luecken.reduce((b, v) => Math.abs(v - tb2.mitte[0]) < Math.abs(b - tb2.mitte[0]) ? v : b), c0 = luecken.filter(v => v < c1).pop();
    const teilung = c1 - c0;
    if (!(Math.abs(teilung - 0.015) < 0.001)) throw new Error('Lochteilung unerwartet: ' + teilung);
    const reihen = 6, plus = reihen * teilung;
    const links = clip(t[0], 'x', -Infinity, c1), mitte = clip(t[0], 'x', c0, c1), rechts = move(clip(t[0], 'x', c1, Infinity), plus);
    const kopien = Array.from({ length: reihen }, (_, k) => move(clone(mitte), teilung * (k + 1)));
    t = [links, ...kopien, rechts];
    if (!schlossLinks) s.forEach(g => move(g, plus));
    // Rest bis 100 mm: glatter Streifen zwischen Schlossloch und Türkante; das Schloss bleibt an seinem Loch
    const b = bounds(t), rand = 0.1 - plus;
    const gl = gap(t, 'x', schlossLinks ? b.min[0] : b.max[0] - 0.035, schlossLinks ? b.min[0] + 0.035 : b.max[0]);
    if (!(gl.breite > 0.008)) throw new Error('Kein glatter Rand an der Schlossseite');
    t.forEach(g => shift(g, 'x', gl.ebene, schlossLinks ? -rand : rand, schlossLinks ? -1 : 1));
  }
  // Drehpunkt: Bandseite, Innenseite der Tür; y relativ zur Türmitte (Aufbau setzt die Höhe)
  const b = bounds(t), drehX = schlossLinks ? b.max[0] : b.min[0], drehZ = b.min[2];
  const dy = -b.mitte[1];
  // Schloss als eigenes Teil (siehe „schloss“): hier nur die Lage seiner Achse relativ zum Drehpunkt der Tür
  const sb = bounds(s), sx = achse[0] + (sb.mitte[0] - bounds(schloss0).mitte[0]);
  return { geo: um(t, -drehX, dy, -drehZ), breite: r4(b.groesse[0]), hoehe: r4(b.groesse[1]), mitteX: r4(b.mitte[0] - drehX), unterkante: r4(b.min[1]), z: r4(drehZ),
    schloss: [r4(sx - drehX), r4(achse[1] + dy), 0] };
}
const SPALT_HALB = 0.016;                                            // Fuge zwischen zwei halben Türen (Zwischenboden 25 mm dahinter)
for (const [name, breit, halb] of [['tuer-300', false, false], ['tuer-400', true, false], ['tuer-300-halb', false, true], ['tuer-400-halb', true, true]]) {
  const v = tuerVariante(breit, halb);
  add(name, v.geo, { breite: v.breite, hoehe: v.hoehe, mitteX: v.mitteX, unterkante: v.unterkante, z: v.z, band: schlossLinks ? 'rechts' : 'links', schloss: v.schloss });
}
// Schloss (Knauf, Gehäuse, Riegel) um seine Achse; z relativ zur Innenseite der Tür wie die Türen selbst
add('schloss', um(schloss0, -achse[0], -achse[1], -tb.min[2]), { achse: 'z' });

// 4d Sitzbank: als Ganzes; Verbreitern in der Mitte (Latten und Traversen sind dort eben)
{ const g = gap(bank, 'x', -0.45, 0.45);
  // 2 Abteile à 300 mm sind 300 mm schmaler als die Vorlage: so breit muss der ebene Bereich in der Mitte mindestens sein
  if (!(g.breite > 0.31)) throw new Error('Sitzbank lässt sich nicht auf 600 mm kürzen');
  add('sitzbank', bank, { dehnung: r4(g.ebene), spiel: r4(g.breite), hoehe: r4(-bounds(bank).min[1]) }); }

// 4e Füße: Fußrohr (gekürzt) und Verstellgleiter der Sitzbank, Gesamthöhe 150 mm
const FUSS = 0.15;
const wange = byName(/^KL-SB Seitenwange/);
const rohr = bake(wange.listChildren().find(n => /Fußrohr/.test(n.getName())), matStd);
const gleiter = bake(wange.listChildren().find(n => /Verstellgleiter/.test(n.getName())), matStd);
{
  const rb = bounds(rohr), gb = bounds(gleiter);
  // Achse des Rohrs und Gleiters auf den Ursprung, Oberkante Rohr bei y = 0
  const r = um(rohr, -rb.mitte[0], -rb.max[1], -rb.mitte[2]), g = um(gleiter, -gb.mitte[0], -rb.max[1], -gb.mitte[2]);
  const laengeAlt = rb.max[1] - gb.min[1], kuerzen = laengeAlt - FUSS;
  // ein Stück aus dem Rohr herausnehmen: Schnitte in zwei glatten Abschnitten (gleicher Querschnitt), unteres Ende samt Gleiter nachrücken
  const oben = gap(r, 'y', -rb.groesse[1] / 2, -0.03), schnittOben = oben.ebene, schnittUnten = schnittOben - kuerzen;
  const unten = gap(r, 'y', schnittUnten - 0.002, schnittUnten + 0.002);
  if (!(oben.breite > 0.01) || unten.breite < 0.004) throw new Error('Fußrohr lässt sich nicht kürzen');
  const teile = [...r.map(x => clip(x, 'y', schnittOben, Infinity)), ...r.map(x => move(clip(x, 'y', -Infinity, schnittUnten), 0, kuerzen)), ...g.map(x => move(x, 0, kuerzen))];
  r.length = 0; g.length = 0; r.push(...teile);
  add('fuss', [...r, ...g], { hoehe: FUSS });
}

/* ---------- 5. Ausgabe ---------- */
const doc = new Document(), buf = doc.createBuffer();
const FARBE = { gehaeuse: [0.8, 0.8, 0.8], tuer: [0.8, 0.8, 0.8], zink: [0.78, 0.79, 0.8], schwarz: [0.03, 0.03, 0.03], gummi: [0.02, 0.02, 0.02], 'schloss-hell': [0.86, 0.86, 0.86],
  schloss: [0.38, 0.42, 0.44], stahl: [0.62, 0.62, 0.6], buche: [0.78, 0.6, 0.42], kunststoff: [0.12, 0.12, 0.12] };
const mats = {};
const matDoc = name => mats[name] ||= doc.createMaterial(name).setBaseColorFactor([...(FARBE[name] || [0.7, 0.7, 0.7]), 1]).setRoughnessFactor(0.6).setMetallicFactor(0);
const sceneDoc = doc.createScene('BA26-Bausatz');
const bericht = {};
for (const [name, t] of Object.entries(teil)) {
  const mesh = doc.createMesh(name), byMat = new Map();
  for (const g of t.geo) { if (!byMat.has(g.mat)) byMat.set(g.mat, []); byMat.get(g.mat).push(g); }
  let verts = 0;
  for (const [mat, list] of byMat) {
    const pos = [], nrm = [], uv = [], idx = []; let hasUv = list.every(g => g.uv);
    for (const g of list) { const base = pos.length / 3; pos.push(...g.pos); nrm.push(...g.nrm); if (hasUv) uv.push(...g.uv); idx.push(...g.idx.map(i => i + base)); }
    const prim = doc.createPrimitive().setMaterial(matDoc(mat))
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buf))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(nrm)).setBuffer(buf))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx)).setBuffer(buf));
    if (hasUv) prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(uv)).setBuffer(buf));
    mesh.addPrimitive(prim); verts += pos.length / 3;
  }
  const b = bounds(t.geo);
  const extras = { ...t.extras, min: b.min.map(r4), max: b.max.map(r4) };
  sceneDoc.addChild(doc.createNode(name).setMesh(mesh).setExtras(extras));
  bericht[name] = { ecken: verts, groesseMm: b.groesse.map(v => Math.round(v * 1000)), ...t.extras };
}
// Quellmaße als Bezug für den Aufbau
sceneDoc.setExtras({ quelle: path.basename(QUELLE), abteilbreite: BREITE, korpusHoehe: r4(bounds([...deckel, ...seiteL]).max[1]), seiteDicke: r4(sl.groesse[0]), seiteRechtsDicke: r4(sr.groesse[0]), mittelwandX: r4(mwx) });
// Verlustfrei verdichten wie beim Upload (meshopt ohne Quantisierung: Koordinaten bleiben exakt, die Laufzeit dehnt sie)
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
await doc.transform(dedup({ keepUniqueNames: true }), weld(), reorder({ encoder: MeshoptEncoder, target: 'performance' }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
fs.mkdirSync(path.dirname(ZIEL), { recursive: true });
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).write(ZIEL, doc);
for (const [k, v] of Object.entries(bericht)) console.log(k.padEnd(22), JSON.stringify(v));
console.log('Bausatz geschrieben:', ZIEL, (fs.statSync(ZIEL).size / 1048576).toFixed(2), 'MB', JSON.stringify(sceneDoc.getExtras()));
