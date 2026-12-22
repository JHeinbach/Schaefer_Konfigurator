/* =====================================================================
   Serverraum: Raumhülle, Doppelboden, Rackreihen, Kaltgangeinhausung, SideCooler und Kabeltrassen aus einem Raumplan (raumplan.js)
   ---------------------------------------------------------------------
   Nullpunkt: Raummitte auf dem Rohboden; Technik steht auf y = Höhe des Doppelbodens. Racks und Kühler sind Bausteine in Fernansicht: je Racktyp entsteht
   die Geometrie einmal, egal wie viele Racks im Raum stehen. Türen der Racks: zu, auf oder ausgeblendet (Merkmal „ansicht“).
   ===================================================================== */
import { Bau, X, Y, Z, NX, NZ, rechteck, feldMitte } from './kern.js';
import { mass } from './masse.js';
import { masse, seitenwand } from './is1.js';
import { rackIn, trassenAusgang } from './rack.js';
import { sideCooler } from './kuehler.js';
import { gangBauen } from './einhausung.js';
import { gestell } from './edge.js';
import { systemtraeger, kanal, kreuzung, auslass, endkappe } from './trassen.js';
import { KABEL } from './verkabelung.js';
import { luftPfeile } from './luft.js';
import { SAEULE, TYPEN, istRack, lesenObjekte, lesenRaum, masseReihe, imRahmen, imRaum, ecken, gaenge, rackWerte, zusatzGeraete } from './raumplan.js';
const I = n => mass('is1', n), PLATTE = 600;

/* ---------- Raum ---------- */
function huelle(b, w, plan, kalt) {
  const RB = +w.raumbreite, RT = +w.raumtiefe, RH = +w.raumhoehe, hb = +w.doppelboden, g = b.gruppe('Raum', [0, 0, 0]), nx = Math.round(RB / PLATTE), nz = Math.round(RT / PLATTE), x0 = -RB / 2, z0 = -RT / 2; g.beiwerk = true;
  // Lochplatten im Kaltgang vor den Racks: nur mit Doppelboden
  const loch = []; if (hb) for (const q of kalt) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const cx = x0 + (i + 0.5) * PLATTE, cz = z0 + (j + 0.5) * PLATTE, [a, c] = q.laengs === 'x' ? [cx, cz] : [cz, cx]; if (a > q.von + 200 && a < q.bis - 200 && Math.abs(c - q.mitte) < 560) loch.push(`${i},${j}`); }
  b.schild('Bodenbelag', `boden|${nx}|${nz}|${hb ? 'd' : 'f'}|${loch.join(';')}`, { o: [x0, hb + 0.6, -z0], u: X, v: NZ, b: RB, h: RT, in: g });
  if (hb) { const t = 38; b.kasten('Doppelbodenplatten', 'kunststoff:#B9BDC1', x0, -x0, hb - t, hb, z0, -z0, { in: g, still: true });
    const stuetze = q => { b.kasten('Fußplatte', 'zink', -50, 50, 0, 3, -50, 50, { in: q }); b.zylinder('Doppelbodenstütze', 'zink', 28, hb - t - 6, [0, 3, 0], 'y', { in: q }); b.kasten('Kopfplatte', 'zink', -45, 45, hb - t - 3, hb - t, -45, 45, { in: q }); };
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) b.baustein(`stuetze|${hb}`, 'Doppelbodenstütze', stuetze, { pos: [x0 + i * PLATTE + (i ? (i === nx ? -50 : 0) : 50), 0, z0 + j * PLATTE + (j ? (j === nz ? -50 : 0) : 50)], in: g }); }
  const y = hb, h = RH, objekte = lesenObjekte(w.objekte).map(o => imRahmen(o, w));
  for (const o of objekte) if (o.art === 'S') { b.kasten('Säule', 'pulver:#D9DDE0', o.a * 100 - SAEULE / 2, o.a * 100 + SAEULE / 2, y, y + h, o.b * 100 - SAEULE / 2, o.b * 100 + SAEULE / 2, { r: 12, achse: 'y', in: g }); b.kasten('Säulensockel', 'pulver:#9AA2A9', o.a * 100 - SAEULE / 2 - 8, o.a * 100 + SAEULE / 2 + 8, y, y + 80, o.b * 100 - SAEULE / 2 - 8, o.b * 100 + SAEULE / 2 + 8, { r: 14, achse: 'y', in: g }); }
  if (w.waende === 'nein') return; // Wände zeigen nur nach innen: von außen sieht man hindurch
  for (const [n, o, u, br] of [['hinten', [x0, y, z0], X, RB], ['vorn', [-x0, y, -z0], NX, RB], ['links', [x0, y, -z0], NZ, RT], ['rechts', [-x0, y, z0], Z, RT]]) b.schild(`Wand ${n}`, `wand|${Math.round(br / 100)}|${Math.round(h / 100)}`, { o, u, v: Y, b: br, h, in: g });
  // Stahltüren: Nullpunkt Mitte der Öffnung auf der Wandfläche, z in den Raum
  for (const o of objekte) if (o.art === 'T') { const p = o.b * 100, [pos, dreh] = [[[p, y, z0 + 4], 0], [[-x0 - 4, y, p], -90], [[p, y, -z0 - 4], 180], [[x0 + 4, y, p], 90]][o.a], d = b.gruppe('Raumtür', pos, { dreh: [0, dreh, 0], in: g }); b.prisma('Türzarge', 'lack:7035', { o: [0, 0, 0], t: 60, kontur: rechteck(-560, 0, 560, 2130), loecher: [rechteck(-505, 0.5, 505, 2075)], in: d }); b.kasten('Türblatt', 'pulver:#7F8890', -503, 503, 6, 2073, 10, 48, { r: 1, in: d }); b.dreh('Türdrücker Rosette', 'edelstahl', [[52, 8]], [-430, 1050, 48], 'z', { in: d }); b.rohr('Türdrücker', 'edelstahl', 20, [[-430, 1050, 52], [-430, 1050, 104], [-300, 1050, 104]], { ecke: 14, in: d }); b.kasten('Leser', 'schwarz', -680, -620, 1080, 1200, 0, 22, { r: 6, achse: 'z', in: d }); b.schild('Schild', 'text|Rechenzentrum|#FFFFFF|#0077B3', { o: [-170, 1640, 48.2], b: 340, h: 64, in: d }); }
}

/* ---------- Reihen ---------- */
function reihe(b, ziel, r, nr, w, kabelOben, stromOben) {
  const [cx, cz] = [r.x * 100, r.z * 100], g = b.gruppe(`Reihe ${String.fromCharCode(65 + nr)}`, [cx, 0, cz], { dreh: [0, r.r * 90, 0], in: ziel }), { orte } = masseReihe(r, w), hb = +w.doppelboden, m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), ohne = w.ansicht === 'ohne', luft = w.luft === 'ja', H0 = I('fuss'); let ir = 0;
  r.plaetze.forEach((p, i) => { const x = orte[i], vor = r.plaetze[i - 1] || 'L', nach = r.plaetze[i + 1] || 'L'; if (p === 'L') return;
    if (hb && p !== 'L') b.baustein(`gestell|${p === 'K' ? 300 : w.breite}|${w.tiefe}|${hb}|${w.farbe}`, 'Sockelgestell', q => gestell(b, q, { B: p === 'K' ? 300 : +w.breite, T: +w.tiefe, hoehe: hb, farbe: w.farbe }), { pos: [x, -hb, 0], in: g, grob: true });
    if (p === 'K') { b.baustein(`kuehler|${w.kuehlerart}|${w.hoehe}|${w.tiefe}|${w.farbe}|${hb}`, 'SideCooler', q => sideCooler(b, { art: w.kuehlerart || 'enterprise', kw: 25, H: +w.hoehe, T: +w.tiefe, farbe: w.farbe, bauform: 'O', module: 5, anschluss: hb && w.kuehlerart !== 'dx' ? 'S' : 'U', sockel: 0 }, q), { pos: [x, 0, 0], in: g, grob: true }); if (luft) b.baustein(`luft|K|${w.hoehe}|${w.tiefe}`, 'Luftführung', q => luftPfeile(b, q, { T: +w.tiefe, y0: H0, H: m.A, kuehler: true }), { pos: [x, 0, 0], in: g }); return; }
    if (luft && p !== 'l') b.baustein(`luft|R|${w.hoehe}|${w.tiefe}|${w.breite}`, 'Luftführung', q => luftPfeile(b, q, { T: +w.tiefe, y0: H0, H: m.A, breite: +w.breite }), { pos: [x, 0, 0], in: g });
    const v = rackWerte(p, w, zusatzGeraete(ir++, w)); if (ohne) { v.vorn = 'ohne'; v.hinten = 'ohne'; } const key = `rack|${kabelOben ? 'o' : 'u'}${stromOben ? 's' : ''}|${w.trassenbreite}|${JSON.stringify(v)}`;
    b.baustein(key, TYPEN[p].name, q => { rackIn(b, q, v, { grob: true, ausgang: kabelOben ? s => ausgang(s, w) : null, strom: stromOben ? stromLage(w) : null }); }, { pos: [x, 0, 0], in: g, grob: true });
    for (const [s, frei] of [[-1, vor === 'L'], [1, nach === 'L']]) if (frei) b.baustein(`wand|${s}|${w.hoehe}|${w.tiefe}|${w.farbe}|${w.breite}`, 'Seitenwand', q => seitenwand(b, q, s, { F: m.F, A: m.A, C: m.C, y0: I('fuss'), blech: I('wandBlech'), teile: +w.tiefe >= I('wandTeilung') ? 2 : 1, stoff: 'lack:' + w.farbe }), { pos: [x, 0, 0], in: g, grob: true }); });
}

/* ---------- Kabeltrassen ---------- */
/** Lage der Datentrasse in Racklage: Mitte (z), Außenwand zur Kabeleinführung, Höhe */
export function trassenLage(w) { const m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), oben = I('fuss') + m.A, yd = oben + I('dach') + 1.5, zb = -(m.F / 2 + I('tuerVor')) + 94.75, zw = zb + 66, breite = +w.trassenbreite || 300; return { yd, zb, zw, breite, mitte: zw + breite / 2, y: yd + 100, x: -(m.C / 2 - 168), l: m.F - 2 * I('lochlinie'), ex: m.C / 2 - I('lochlinie') }; }
const ausgang = (s, w) => { const t = trassenLage(w); return trassenAusgang({ x: t.x, yd: t.yd, zb: t.zb, zw: t.zw, m: t.mitte, y: t.y, breite: t.breite, bis: t.x + 420 }); };
/** Stromtrasse vor der Datentrasse: Mitte und Wand in Racklage, z = Dachausbruch, durch den die Zuleitungen kommen */
export const STROMBREITE = 220; const stromLage = w => { const t = trassenLage(w), wand = Math.max(t.mitte + t.breite / 2 + 60, -30); return { y: t.y, wand, mitte: wand + STROMBREITE / 2, z: wand - 44, r: 1 }; };
function traeger(b, ziel, plan, w) {
  const t = trassenLage(w), g = b.gruppe('Trassenträger', [0, 0, 0], { in: ziel }), daten = w.trasse && w.trasse !== 'ohne'; g.beiwerk = true;
  for (const r of plan) { const { orte } = masseReihe(r, w), rg = b.gruppe('Trassenträger', [r.x * 100, 0, r.z * 100], { dreh: [0, r.r * 90, 0], in: g }); r.plaetze.forEach((p, j) => { if (!istRack(p)) return; for (const x of istRack(r.plaetze[j + 1] || 'L') ? [orte[j] - t.ex] : [orte[j] - t.ex, orte[j] + t.ex]) b.baustein(`traeger|${t.l}`, 'Systemträger', q => systemtraeger(b, q, { x: 0, y: 0, l: t.l }), { pos: [x, t.yd, 0], in: rg }); if (daten) b.baustein(`auslass|${w.trasse}`, 'Seitenauslass', q => auslass(b, q, { x: 0, zw: 0, y: 0, s: -1, farbe: w.trasse, tief: 40 }), { pos: [orte[j] + t.x, t.y, t.zw], in: rg }); }); }
}
/** Trassennetz: je Reihe ein Kanal, am Kopf eine Quertrasse. o: { farbe, breite, mitte (Racklage), y, seite (bevorzugtes Ende ±1), quelle(p), ziel(p), dx (Lage des Anschlusses im Rack), kern: Ziele untereinander verbinden }.
    Rückgabe: Kabelwege als Punkte [x, z]; ohne Ziel im Netz führt der Weg zum freien Ende der Reihe (ende: true) */
function trassennetz(b, ziel, plan, w, o) {
  const { farbe, y } = o, br = o.breite, RB = +w.raumbreite / 2, RT = +w.raumtiefe / 2, g = b.gruppe('Kabeltrassen', [0, 0, 0], { in: ziel }), linien = [], wege = [], halb = br / 2 + mass('trasse', 'bogen'); g.beiwerk = true;
  plan.forEach(r => { if (!r.plaetze.some(istRack)) return; const { orte, len } = masseReihe(r, w), laengs = r.r % 2 ? 'z' : 'x', k = laengs === 'x' ? 0 : 1, p0 = imRaum(r, -len / 2, o.mitte), p1 = imRaum(r, len / 2, o.mitte); linien.push({ laengs, quer: p0[1 - k], a: Math.min(p0[k], p1[k]), e: Math.max(p0[k], p1[k]), ziele: r.plaetze.map((p, j) => [p, imRaum(r, orte[j] + o.dx, o.mitte)[k]]) }); });
  for (const L of ['x', 'z']) { const l = linien.filter(q => q.laengs === L).sort((p, q) => p.quer - q.quer); if (!l.length) continue; const grenze = L === 'x' ? RB : RT, um = p => (L === 'x' ? p : p.map(([c, f]) => [f, c]));
    // Quertrasse am Kopf der Reihen, wenn dort Platz bis zur Wand ist
    const e = Math.max(...l.map(q => q.e)), a = Math.min(...l.map(q => q.a)), platz = { 1: e + 260 + br < grenze, '-1': a - 260 - br > -grenze }, s = platz[o.seite] ? o.seite : platz[-o.seite] && !o.nurSeite ? -o.seite : 0, q0 = l.length > 1 && s ? (s > 0 ? e + 260 + br / 2 : a - 260 - br / 2) : null;
    l.forEach((q, i) => { [q.von, q.bis] = q0 === null ? [q.a - 150, q.e + 150] : s > 0 ? [q.a - 150, q0 - halb] : [q0 + halb, q.e + 150]; kanal(b, g, { r: L, a: q.von, e: q.bis, m: q.quer, y, breite: br, farbe }); for (const [c, f] of [[q.von, -1], [q.bis, 1]]) if (q0 === null || f !== s) endkappe(b, g, { r: L, a: c, m: q.quer, y, breite: br, farbe, s: f });
      if (q0 !== null) { const nachbar = [i > 0, i < l.length - 1], offen = L === 'x' ? [s > 0 ? 'x-' : 'x+', ...(nachbar[0] ? ['z-'] : []), ...(nachbar[1] ? ['z+'] : [])] : [s > 0 ? 'z-' : 'z+', ...(nachbar[0] ? ['x-'] : []), ...(nachbar[1] ? ['x+'] : [])]; kreuzung(b, g, { x: L === 'x' ? q0 : q.quer, z: L === 'x' ? q.quer : q0, y, bx: br, bz: br, offen, farbe }); if (i) kanal(b, g, { r: L === 'x' ? 'z' : 'x', a: l[i - 1].quer + halb, e: q.quer - halb, m: q0, y, breite: br, farbe }); } });
    // Kabelwege: jede Quelle zum nächsten Ziel, bevorzugt in der eigenen Reihe
    const netze = l.flatMap((q, i) => q.ziele.filter(([p]) => o.ziel(p)).map(([, x]) => ({ i, x }))), weg = (i, x, n) => um(n.i === i ? [[x, l[i].quer], [n.x, l[i].quer]] : [[x, l[i].quer], [q0, l[i].quer], [q0, l[n.i].quer], [n.x, l[n.i].quer]]);
    l.forEach((q, i) => q.ziele.forEach(([p, x]) => { if (!istRack(p) || !o.quelle(p)) return; const n = netze.filter(c => q0 !== null || c.i === i).sort((c, d) => Math.abs(c.i - i) * 1e5 + Math.abs(c.x - x) - Math.abs(d.i - i) * 1e5 - Math.abs(d.x - x))[0]; if (!n) { if (o.ende) { const xe = s > 0 || q0 === null ? q.von + 60 : q.bis - 60; wege.push({ p: um([[x, q.quer], [xe, q.quer]]), ende: true }); } return; } if (Math.abs(x - n.x) > 80 || n.i !== i) wege.push({ p: weg(i, x, n) }); }));
    if (o.kern) for (let i = 1; i < netze.length; i++) { const [c, n] = [netze[i - 1], netze[i]]; if (c.i !== n.i && q0 === null) continue; wege.push({ p: weg(c.i, c.x, n) }, { p: weg(c.i, c.x, n) }); } }
  return { g, wege };
}
function trassen(b, ziel, plan, w) {
  const t = trassenLage(w), daten = w.trasse && w.trasse !== 'ohne', strom = w.stromtrasse === 'ja', kabel = w.verkabelung === 'ja'; traeger(b, ziel, plan, w);
  if (daten) { const { g, wege } = trassennetz(b, ziel, plan, w, { farbe: w.trasse, breite: t.breite, mitte: t.mitte, y: t.y, seite: 1, quelle: p => !'ncl'.includes(p), ziel: p => p === 'n' || p === 'c', dx: t.x + 200, kern: true }); if (kabel) kabelInTrasse(b, g, wege, t.y, t.breite, { farben: [KABEL.glas, KABEL.spine, KABEL.stamm], d: 7.5, name: 'Stammkabel' }); }
  if (strom) { const s = stromLage(w), { g, wege } = trassennetz(b, ziel, plan, w, { farbe: 'schwarz', breite: STROMBREITE, mitte: s.mitte, y: s.y, seite: -1, nurSeite: daten, quelle: p => p !== 'l' && p !== 'u', ziel: p => p === 'u', dx: 0, ende: true }); if (kabel) kabelInTrasse(b, g, wege, s.y, STROMBREITE, { farben: [KABEL.a, KABEL.b], d: 13, name: 'Zuleitung' }); }
}
/** Kabel in den Kanälen: je Weg ein Kabel je Farbe in festen Spuren, Ecken gerundet; ende = am Reihenende nach unten in den Boden */
function kabelInTrasse(b, g, wege, y, breite, { farben, d, name }) {
  const spuren = Math.max(1, Math.floor((breite - 26) / (d + 1.2))); let nr = 0;
  for (const { p: weg, ende } of wege) for (const farbe of farben) { const n = nr++, q = -breite / 2 + 13 + d / 2 + ((n * 7) % spuren) * (d + 1.2), h = y + 4 + d / 2 + Math.floor(n / spuren) * d, p = []; weg.forEach(([x, z], i) => { const vor = weg[i - 1], nach = weg[i + 1], xl = [vor, nach].some(o => o && Math.abs(o[1] - z) < 1), zl = [vor, nach].some(o => o && Math.abs(o[0] - x) < 1 && Math.abs(o[1] - z) > 1), P = [x + (zl ? q : 0), h, z + (xl ? q : 0)]; if (vor && nach) { const zu = (o, l) => { const L = Math.hypot(o[0] - x, o[1] - z), f = Math.min(1, l / L); return [P[0] + (o[0] - x) * f, h, P[2] + (o[1] - z) * f]; }; p.push(zu(vor, 170), zu(vor, 55), zu(nach, 55), zu(nach, 170)); } else p.push(P); });
    if (ende) { const [x, , z] = p.at(-1), v = p.at(-2), l = Math.hypot(x - v[0], z - v[2]) || 1, e = [(x - v[0]) / l, (z - v[2]) / l]; p.pop(); p.push([x - e[0] * 160, h, z - e[1] * 160], [x + e[0] * 40, y + 122, z + e[1] * 40], [x + e[0] * 130, y + 40, z + e[1] * 130], [x + e[0] * 140, y * 0.5, z + e[1] * 140], [x + e[0] * 140, 4, z + e[1] * 140]); }
    b.kabel(name, farbe, d, p, { fein: 3, seiten: 5, in: g }); }
}

export function raumBauen(w) {
  const b = new Bau('Serverraum'), plan = lesenRaum(w.plan), hb = +w.doppelboden, alle = gaenge(plan, w), kalt = alle.filter(q => q.passt), g = b.gruppe('Technik', [0, hb, 0]), trasse = w.trasse && w.trasse !== 'ohne', strom = w.stromtrasse === 'ja'; b.tuerStand = w.ansicht === 'auf' ? 1 : 0; b.plan = plan;
  huelle(b, w, plan, alle); plan.forEach((r, i) => reihe(b, g, r, i, w, trasse, strom));
  const m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), yr = I('fuss') + m.A + I('dach');
  if (w.einhausung === 'kalt') kalt.forEach((q, i) => { const r = plan[q.a], felder = masseReihe(r, w).breiten, gg = b.gruppe('Kaltgangeinhausung', q.laengs === 'x' ? [(q.von + q.bis) / 2, 0, q.mitte] : [q.mitte, 0, (q.von + q.bis) / 2], { dreh: [0, q.laengs === 'x' ? 0 : 90, 0], in: g }); gangBauen(b, gg, { gang: q.gang, felder: q.laengs === 'x' ? felder : felder, yr, farbe: w.farbe, H: +w.hoehe, T: +w.tiefe, tuer: w.tuer, enden: 'beide', erhoehung: '0', led: false, reihen: 2, sockel: 0, id: `g${i}` });
    // Lichtleiste unter dem Gangdach, damit die Fronten im Gang zu sehen sind
    const L = q.bis - q.von; for (let x = -L / 2 + 700; x < L / 2 - 500; x += 1600) { b.kasten('Lichtleiste', 'weiss', x - 600, x + 600, yr - 26, yr - 6, -34, 34, { r: 4, in: gg, still: true }); b.kasten('Lichtleiste Abdeckung', 'led:#F4F9FF', x - 596, x + 596, yr - 29, yr - 26, -28, 28, { in: gg, still: true }); } });
  if (trasse || strom) trassen(b, g, plan, w);
  b.masse = { breite: +w.raumbreite, hoehe: hb + (w.waende === 'nein' ? +w.hoehe : +w.raumhoehe), tiefe: +w.raumtiefe }; b.frei = b.raum = true;
  const e = plan.map(r => ecken(r, w)), c = e.length ? [(Math.min(...e.map(q => q.x0)) + Math.max(...e.map(q => q.x1))) / 2, (Math.min(...e.map(q => q.z0)) + Math.max(...e.map(q => q.z1))) / 2] : [0, 0], q = kalt[0] || alle[0], H = +w.hoehe;
  b.ansichten = [{ id: 'hero', name: 'Perspektive', richtung: [-0.75, 0.85, 1.25] }, ...(w.einhausung === 'kalt' && kalt.length ? [{ id: 'offen', name: 'Gang offen', richtung: [-1.3, 0.55, 0.75], offen: true }] : []), { id: 'oben', name: 'Von oben', richtung: [0, 1, 0.02] }, ...(q ? [{ id: 'gang', name: 'Im Gang', richtung: q.laengs === 'x' ? [-1, 0.06, 0.02] : [0.02, 0.06, 1], ziel: q.laengs === 'x' ? [q.von + 900, hb + H * 0.5, q.mitte] : [q.mitte, hb + H * 0.5, q.bis - 900], groesse: 1500, offen: true }] : []), ...(trasse ? [{ id: 'trasse', name: 'Kabeltrassen', richtung: [-0.6, 0.55, -1], ziel: [c[0], hb + H + 100, c[1]], groesse: 3600 }] : []), { id: 'hinten', name: 'Rückseite', richtung: [0.8, 0.6, -1.2] }];
  return b;
}
void feldMitte;
