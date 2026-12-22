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
import { TYPEN, istRack, lesenRaum, masseReihe, imRaum, ecken, gaenge, rackWerte } from './raumplan.js';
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
  if (w.waende === 'nein') return; const y = hb, h = RH; // Wände zeigen nur nach innen: von außen sieht man hindurch
  for (const [n, o, u, br] of [['hinten', [x0, y, z0], X, RB], ['vorn', [-x0, y, -z0], NX, RB], ['links', [x0, y, -z0], NZ, RT], ['rechts', [-x0, y, z0], Z, RT]]) b.schild(`Wand ${n}`, `wand|${Math.round(br / 100)}|${Math.round(h / 100)}`, { o, u, v: Y, b: br, h, in: g });
  // Stahltür in der rechten Wand, vorn
  const tz = -z0 - 1500, d = b.gruppe('Raumtür', [-x0 - 4, y, tz], { dreh: [0, -90, 0], in: g }), zarge = 'lack:7035'; b.prisma('Türzarge', zarge, { o: [0, 0, 0], t: 60, kontur: rechteck(-560, 0, 560, 2130), loecher: [rechteck(-505, 0.5, 505, 2075)], in: d }); b.kasten('Türblatt', 'pulver:#7F8890', -503, 503, 6, 2073, 10, 48, { r: 1, in: d }); b.dreh('Türdrücker Rosette', 'edelstahl', [[52, 8]], [-430, 1050, 48], 'z', { in: d }); b.rohr('Türdrücker', 'edelstahl', 20, [[-430, 1050, 52], [-430, 1050, 104], [-300, 1050, 104]], { ecke: 14, in: d }); b.kasten('Leser', 'schwarz', -680, -620, 1080, 1200, 0, 22, { r: 6, achse: 'z', in: d }); b.schild('Schild', 'text|Rechenzentrum|#FFFFFF|#0077B3', { o: [-170, 1640, 48.2], b: 340, h: 64, in: d });
}

/* ---------- Reihen ---------- */
function reihe(b, ziel, r, nr, w, kabelOben) {
  const [cx, cz] = [r.x * 100, r.z * 100], g = b.gruppe(`Reihe ${String.fromCharCode(65 + nr)}`, [cx, 0, cz], { dreh: [0, r.r * 90, 0], in: ziel }), { orte } = masseReihe(r, w), hb = +w.doppelboden, m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), ohne = w.ansicht === 'ohne';
  r.plaetze.forEach((p, i) => { const x = orte[i], vor = r.plaetze[i - 1] || 'L', nach = r.plaetze[i + 1] || 'L'; if (p === 'L') return;
    if (hb && p !== 'L') b.baustein(`gestell|${p === 'K' ? 300 : w.breite}|${w.tiefe}|${hb}|${w.farbe}`, 'Sockelgestell', q => gestell(b, q, { B: p === 'K' ? 300 : +w.breite, T: +w.tiefe, hoehe: hb, farbe: w.farbe }), { pos: [x, -hb, 0], in: g, grob: true });
    if (p === 'K') { b.baustein(`kuehler|${w.kuehlerart}|${w.hoehe}|${w.tiefe}|${w.farbe}|${hb}`, 'SideCooler', q => sideCooler(b, { art: w.kuehlerart || 'enterprise', kw: 25, H: +w.hoehe, T: +w.tiefe, farbe: w.farbe, bauform: 'O', module: 5, anschluss: hb && w.kuehlerart !== 'dx' ? 'S' : 'U', sockel: 0 }, q), { pos: [x, 0, 0], in: g, grob: true }); return; }
    const v = rackWerte(p, w); if (ohne) { v.vorn = 'ohne'; v.hinten = 'ohne'; } const key = `rack|${kabelOben ? 'o' : 'u'}|${JSON.stringify(v)}`;
    b.baustein(key, TYPEN[p].name, q => { rackIn(b, q, v, { grob: true, ausgang: kabelOben ? s => ausgang(s, w) : null }); }, { pos: [x, 0, 0], in: g, grob: true });
    for (const [s, frei] of [[-1, vor === 'L'], [1, nach === 'L']]) if (frei) b.baustein(`wand|${s}|${w.hoehe}|${w.tiefe}|${w.farbe}|${w.breite}`, 'Seitenwand', q => seitenwand(b, q, s, { F: m.F, A: m.A, C: m.C, y0: I('fuss'), blech: I('wandBlech'), teile: +w.tiefe >= I('wandTeilung') ? 2 : 1, stoff: 'lack:' + w.farbe }), { pos: [x, 0, 0], in: g, grob: true }); });
}

/* ---------- Kabeltrassen ---------- */
/** Lage der Datentrasse in Racklage: Mitte (z), Außenwand zur Kabeleinführung, Höhe */
export function trassenLage(w) { const m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), oben = I('fuss') + m.A, yd = oben + I('dach') + 1.5, zb = -(m.F / 2 + I('tuerVor')) + 94.75, zw = zb + 66, breite = +w.trassenbreite || 300; return { yd, zb, zw, breite, mitte: zw + breite / 2, y: yd + 100, x: -(m.C / 2 - 168), l: m.F - 2 * I('lochlinie'), ex: m.C / 2 - I('lochlinie') }; }
const ausgang = (s, w) => { const t = trassenLage(w); return trassenAusgang({ x: t.x, yd: t.yd, zb: t.zb, zw: t.zw, m: t.mitte, y: t.y, breite: t.breite, bis: t.x + 420 }); };
function trassen(b, ziel, plan, w) {
  const farbe = w.trasse, t = trassenLage(w), g = b.gruppe('Kabeltrassen', [0, 0, 0], { in: ziel }), RB = +w.raumbreite / 2, RT = +w.raumtiefe / 2, linien = []; g.beiwerk = true; const d = +w.tiefe; void d;
  plan.forEach((r, i) => { if (!r.plaetze.some(istRack)) return; const { orte, len } = masseReihe(r, w), rg = b.gruppe('Trassenträger', [r.x * 100, 0, r.z * 100], { dreh: [0, r.r * 90, 0], in: g }), traeger = [];
    r.plaetze.forEach((p, j) => { if (!istRack(p)) return; traeger.push(orte[j] - t.ex); if (!istRack(r.plaetze[j + 1] || 'L')) traeger.push(orte[j] + t.ex); b.baustein(`auslass|${farbe}`, 'Seitenauslass', q => auslass(b, q, { x: 0, zw: 0, y: 0, s: -1, farbe, tief: 40 }), { pos: [orte[j] + t.x, t.y, t.zw], in: rg }); });
    for (const x of traeger) b.baustein(`traeger|${t.l}`, 'Systemträger', q => systemtraeger(b, q, { x: 0, y: 0, l: t.l }), { pos: [x, t.yd, 0], in: rg });
    const laengs = r.r % 2 ? 'z' : 'x', p0 = imRaum(r, -len / 2, t.mitte), p1 = imRaum(r, len / 2, t.mitte), k = laengs === 'x' ? 0 : 1; linien.push({ i, r, laengs, quer: p0[1 - k], a: Math.min(p0[k], p1[k]), e: Math.max(p0[k], p1[k]), ziele: r.plaetze.map((p, j) => [p, imRaum(r, orte[j] + t.x + 200, t.mitte)[k]]) }); });
  const y = t.y, br = t.breite, R = mass('trasse', 'bogen'), halb = br / 2 + R, wege = [];
  for (const L of ['x', 'z']) { const l = linien.filter(q => q.laengs === L).sort((p, q) => p.quer - q.quer); if (!l.length) continue; const grenze = L === 'x' ? RB : RT;
    // Quertrasse am Kopf der Reihen, auf der Seite mit Platz zur Wand
    const e = Math.max(...l.map(q => q.e)), a = Math.min(...l.map(q => q.a)), rechts = e + 260 + br < grenze, links = a - 260 - br > -grenze, q0 = l.length > 1 && (rechts || links) ? (rechts ? e + 260 + br / 2 : a - 260 - br / 2) : null, s = rechts ? 1 : -1;
    l.forEach((q, i) => { const [von, bis] = q0 === null ? [q.a - 150, q.e + 150] : s > 0 ? [q.a - 150, q0 - halb] : [q0 + halb, q.e + 150]; kanal(b, g, { r: L, a: von, e: bis, m: q.quer, y, breite: br, farbe }); for (const [c, f] of [[von, -1], [bis, 1]]) if (q0 === null || f !== s) endkappe(b, g, { r: L, a: c, m: q.quer, y, breite: br, farbe, s: f });
      if (q0 !== null) { const nachbar = [i > 0, i < l.length - 1], offen = L === 'x' ? [s > 0 ? 'x-' : 'x+', ...(nachbar[0] ? ['z-'] : []), ...(nachbar[1] ? ['z+'] : [])] : [s > 0 ? 'z-' : 'z+', ...(nachbar[0] ? ['x-'] : []), ...(nachbar[1] ? ['x+'] : [])]; kreuzung(b, g, { x: L === 'x' ? q0 : q.quer, z: L === 'x' ? q.quer : q0, y, bx: br, bz: br, offen, farbe }); if (i) kanal(b, g, { r: L === 'x' ? 'z' : 'x', a: l[i - 1].quer + halb, e: q.quer - halb, m: q0, y, breite: br, farbe }); } });
    // Kabelwege: jedes Rack zum nächsten Netzwerk- oder Core-Rack, bevorzugt in der eigenen Reihe
    const netze = l.flatMap((q, i) => q.ziele.filter(([p]) => p === 'n' || p === 'c').map(([, x]) => ({ i, x }))); l.forEach((q, i) => q.ziele.forEach(([p, x]) => { if (!istRack(p) || 'ncl'.includes(p)) return; const n = [...netze].filter(o => q0 !== null || o.i === i).sort((o, c) => Math.abs(o.i - i) * 1e5 + Math.abs(o.x - x) - Math.abs(c.i - i) * 1e5 - Math.abs(c.x - x))[0]; if (!n) return; const pkt = n.i === i ? [[x, q.quer], [n.x, q.quer]] : [[x, q.quer], [q0, q.quer], [q0, l[n.i].quer], [n.x, l[n.i].quer]]; if (Math.abs(x - n.x) > 80 || n.i !== i) wege.push(L === 'x' ? pkt : pkt.map(([c, f]) => [f, c])); })); 
    // Core-Verbindungen der Netzwerkracks untereinander
    for (let i = 1; i < netze.length; i++) { const [o, c] = [netze[i - 1], netze[i]]; if (o.i !== c.i && q0 === null) continue; const pkt = o.i === c.i ? [[o.x, l[o.i].quer], [c.x, l[c.i].quer]] : [[o.x, l[o.i].quer], [q0, l[o.i].quer], [q0, l[c.i].quer], [c.x, l[c.i].quer]]; wege.push(...[0, 1].map(() => (L === 'x' ? pkt : pkt.map(([p, f]) => [f, p])))); } }
  if (w.verkabelung === 'ja') kabelInTrasse(b, g, wege, y, br);
}
/** Stammkabel in den Kanälen: je Weg drei Kabel in festen Spuren, Ecken gerundet */
function kabelInTrasse(b, g, wege, y, breite) {
  const farben = [KABEL.glas, KABEL.spine, KABEL.stamm], d = 7.5, spuren = Math.floor((breite - 26) / (d + 1.2)); let nr = 0;
  for (const weg of wege) for (let k = 0; k < 3; k++) { const n = nr++, q = -breite / 2 + 15 + ((n * 7) % spuren) * (d + 1.2), h = y + 4 + d / 2 + Math.floor(n / spuren) * d, p = []; weg.forEach(([x, z], i) => { const vor = weg[i - 1], nach = weg[i + 1], xl = [vor, nach].some(o => o && Math.abs(o[1] - z) < 1), zl = [vor, nach].some(o => o && Math.abs(o[0] - x) < 1 && Math.abs(o[1] - z) > 1), P = [x + (zl ? q : 0), h, z + (xl ? q : 0)]; if (vor && nach) { const zu = (o, l) => { const L = Math.hypot(o[0] - x, o[1] - z), f = Math.min(1, l / L); return [P[0] + (o[0] - x) * f, h, P[2] + (o[1] - z) * f]; }; p.push(zu(vor, 170), zu(vor, 55).map((v, j) => (j === 1 ? h : v)), zu(nach, 55), zu(nach, 170)); } else p.push(P); });
    b.kabel('Stammkabel', farben[k], d, p, { fein: 3, seiten: 5, in: g }); }
}

export function raumBauen(w) {
  const b = new Bau('Serverraum'), plan = lesenRaum(w.plan), hb = +w.doppelboden, alle = gaenge(plan, w), kalt = alle.filter(q => q.passt), g = b.gruppe('Technik', [0, hb, 0]), trasse = w.trasse && w.trasse !== 'ohne'; b.tuerStand = w.ansicht === 'auf' ? 1 : 0; b.plan = plan;
  huelle(b, w, plan, alle); plan.forEach((r, i) => reihe(b, g, r, i, w, trasse));
  const m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), yr = I('fuss') + m.A + I('dach');
  if (w.einhausung === 'kalt') kalt.forEach((q, i) => { const r = plan[q.a], felder = masseReihe(r, w).breiten, gg = b.gruppe('Kaltgangeinhausung', q.laengs === 'x' ? [(q.von + q.bis) / 2, 0, q.mitte] : [q.mitte, 0, (q.von + q.bis) / 2], { dreh: [0, q.laengs === 'x' ? 0 : 90, 0], in: g }); gangBauen(b, gg, { gang: q.gang, felder: q.laengs === 'x' ? felder : felder, yr, farbe: w.farbe, H: +w.hoehe, T: +w.tiefe, tuer: w.tuer, enden: 'beide', erhoehung: '0', led: false, reihen: 2, sockel: 0, id: `g${i}` });
    // Lichtleiste unter dem Gangdach, damit die Fronten im Gang zu sehen sind
    const L = q.bis - q.von; for (let x = -L / 2 + 700; x < L / 2 - 500; x += 1600) { b.kasten('Lichtleiste', 'weiss', x - 600, x + 600, yr - 26, yr - 6, -34, 34, { r: 4, in: gg, still: true }); b.kasten('Lichtleiste Abdeckung', 'led:#F4F9FF', x - 596, x + 596, yr - 29, yr - 26, -28, 28, { in: gg, still: true }); } });
  if (trasse) trassen(b, g, plan, w);
  b.masse = { breite: +w.raumbreite, hoehe: hb + (w.waende === 'nein' ? +w.hoehe : +w.raumhoehe), tiefe: +w.raumtiefe }; b.frei = b.raum = true;
  const e = plan.map(r => ecken(r, w)), c = e.length ? [(Math.min(...e.map(q => q.x0)) + Math.max(...e.map(q => q.x1))) / 2, (Math.min(...e.map(q => q.z0)) + Math.max(...e.map(q => q.z1))) / 2] : [0, 0], q = kalt[0] || alle[0], H = +w.hoehe;
  b.ansichten = [{ id: 'hero', name: 'Perspektive', richtung: [-0.75, 0.85, 1.25] }, { id: 'oben', name: 'Von oben', richtung: [0, 1, 0.02] }, ...(q ? [{ id: 'gang', name: 'Im Gang', richtung: q.laengs === 'x' ? [-1, 0.06, 0.02] : [0.02, 0.06, 1], ziel: q.laengs === 'x' ? [q.von + 900, hb + H * 0.5, q.mitte] : [q.mitte, hb + H * 0.5, q.bis - 900], groesse: 1500, offen: true }] : []), ...(trasse ? [{ id: 'trasse', name: 'Kabeltrassen', richtung: [-0.6, 0.55, -1], ziel: [c[0], hb + H + 100, c[1]], groesse: 3600 }] : []), { id: 'hinten', name: 'Rückseite', richtung: [0.8, 0.6, -1.2] }];
  return b;
}
void feldMitte;
