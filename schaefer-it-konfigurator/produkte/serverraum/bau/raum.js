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
import { systemtraeger, kanal, kreuzung, auslass, endkappe, gitterrinne } from './trassen.js';
import { doppelboden } from './boden.js';
import { leitungen, netz, rohrFlaechen } from './rohre.js';
import { KABEL } from './verkabelung.js';
import { luftPfeile } from './luft.js';
import { kuehlerDaten } from './auslegung.js';
import { SAEULE, breiteVon, istRack, lesenObjekte, lesenRaum, masseReihe, imRahmen, imRaum, ecken, gaenge, rackWerte, typVon, zusatzGeraete } from './raumplan.js';
const I = n => mass('is1', n);

/* ---------- Raum ---------- */
/** Lichte Höhe der Raumtür: Racks müssen stehend hindurchpassen, 60 mm Luft für den Hubwagen, mindestens 2.075 mm */
export const tuerhoehe = w => Math.max(2075, Number(w.hoehe) + 60);
function huelle(b, w, plan, kalt, rohre) {
  const RB = +w.raumbreite, RT = +w.raumtiefe, RH = +w.raumhoehe, hb = +w.doppelboden, g = b.gruppe('Raum', [0, 0, 0]), x0 = -RB / 2, z0 = -RT / 2; g.beiwerk = true;
  doppelboden(b, g, w, { plan, gaenge: kalt, rohre: hb ? rohrFlaechen(rohre) : [], offen: w.bodenbild === 'auf' });
  const y = hb, h = RH, objekte = lesenObjekte(w.objekte).map(o => imRahmen(o, w));
  for (const o of objekte) if (o.art === 'S') { b.kasten('Säule', 'pulver:#D9DDE0', o.a * 100 - SAEULE / 2, o.a * 100 + SAEULE / 2, y, y + h, o.b * 100 - SAEULE / 2, o.b * 100 + SAEULE / 2, { r: 12, achse: 'y', in: g }); b.kasten('Säulensockel', 'pulver:#9AA2A9', o.a * 100 - SAEULE / 2 - 8, o.a * 100 + SAEULE / 2 + 8, y, y + 80, o.b * 100 - SAEULE / 2 - 8, o.b * 100 + SAEULE / 2 + 8, { r: 14, achse: 'y', in: g }); }
  if (w.waende === 'nein') return; // Wände zeigen nur nach innen: von außen sieht man hindurch
  for (const [n, o, u, br] of [['hinten', [x0, y, z0], X, RB], ['vorn', [-x0, y, -z0], NX, RB], ['links', [x0, y, -z0], NZ, RT], ['rechts', [-x0, y, z0], Z, RT]]) b.schild(`Wand ${n}`, `wand|${Math.round(br / 100)}|${Math.round(h / 100)}`, { o, u, v: Y, b: br, h, in: g });
  // Stahltüren: Nullpunkt Mitte der Öffnung auf der Wandfläche, z in den Raum
  for (const o of objekte) if (o.art === 'T') { const p = o.b * 100, [pos, dreh] = [[[p, y, z0 + 4], 0], [[-x0 - 4, y, p], -90], [[p, y, -z0 - 4], 180], [[x0 + 4, y, p], 90]][o.a], d = b.gruppe('Raumtür', pos, { dreh: [0, dreh, 0], in: g }), ht = tuerhoehe(w); b.prisma('Türzarge', 'lack:7035', { o: [0, 0, 0], t: 60, kontur: rechteck(-560, 0, 560, ht + 55), loecher: [rechteck(-505, 0.5, 505, ht)], in: d }); b.kasten('Türblatt', 'pulver:#7F8890', -503, 503, 6, ht - 2, 10, 48, { r: 1, in: d }); b.dreh('Türdrücker Rosette', 'edelstahl', [[52, 8]], [-430, 1050, 48], 'z', { in: d }); b.rohr('Türdrücker', 'edelstahl', 20, [[-430, 1050, 52], [-430, 1050, 104], [-300, 1050, 104]], { ecke: 14, in: d }); b.kasten('Leser', 'schwarz', -680, -620, 1080, 1200, 0, 22, { r: 6, achse: 'z', in: d }); b.schild('Schild', 'text|Rechenzentrum|#FFFFFF|#0077B3', { o: [-170, 1640, 48.2], b: 340, h: 64, in: d }); }
}

/* ---------- Reihen ---------- */
/** wege: { oben: Datentrasse über den Racks, strom: Stromtrasse über den Racks, flur: Kabelwege im Doppelboden, wasser: Lage der Leitungen aus netz() } */
function reihe(b, ziel, r, nr, w, wege) {
  const [cx, cz] = [r.x * 100, r.z * 100], g = b.gruppe(`Reihe ${String.fromCharCode(65 + nr)}`, [cx, 0, cz], { dreh: [0, r.r * 90, 0], in: ziel }), { orte } = masseReihe(r, w), hb = +w.doppelboden, m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), ohne = w.ansicht === 'ohne', luft = w.luft === 'ja', H0 = I('fuss'), k = kuehlerDaten(w), ansaug = w.brand === '1' ? ansaugLage(w) : null; let ir = 0;
  r.plaetze.forEach((p, i) => { const x = orte[i], vor = r.plaetze[i - 1] || 'L', nach = r.plaetze[i + 1] || 'L', B = p === 'K' ? 300 : breiteVon(p, w); if (p === 'L') return;
    if (hb) b.baustein(`gestell|${B}|${w.tiefe}|${hb}|${w.farbe}`, 'Sockelgestell', q => gestell(b, q, { B, T: +w.tiefe, hoehe: hb, farbe: w.farbe, blenden: false }), { pos: [x, -hb, 0], in: g, grob: true });
    if (p === 'K') { b.baustein(`kuehler|${w.kuehlerart}|${w.hoehe}|${w.tiefe}|${w.farbe}|${hb}`, 'SideCooler', q => sideCooler(b, { art: w.kuehlerart || 'enterprise', kw: 25, H: +w.hoehe, T: +w.tiefe, farbe: w.farbe, bauform: 'O', module: k.module, anschluss: !hb ? 'O' : w.kuehlerart !== 'dx' ? 'S' : 'U', sockel: 0 }, q), { pos: [x, 0, 0], in: g, grob: true }); if (luft) b.baustein(`luft|K|${w.hoehe}|${w.tiefe}`, 'Luftführung', q => luftPfeile(b, q, { T: +w.tiefe, y0: H0, H: m.A, kuehler: true }), { pos: [x, 0, 0], in: g }); return; }
    if (luft && p !== 'l') b.baustein(`luft|R|${w.hoehe}|${w.tiefe}|${B}`, 'Luftführung', q => luftPfeile(b, q, { T: +w.tiefe, y0: H0, H: m.A, breite: B }), { pos: [x, 0, 0], in: g });
    const v = rackWerte(p, w, zusatzGeraete(ir++, w)); if (ohne) { v.vorn = 'ohne'; v.hinten = 'ohne'; } const key = `rack|${wege.oben ? 'o' : 'u'}${wege.strom ? 's' : ''}${wege.flur ? hb : ''}|${w.trassenbreite}|${JSON.stringify(v)}`;
    b.baustein(key, typVon(p, w).name, q => { rackIn(b, q, v, { grob: true, ausgang: wege.oben ? s => ausgang(s, { ...w, breite: B }) : null, strom: wege.strom ? stromLage({ ...w, breite: B }) : null, flur: wege.flur, ansaug }); }, { pos: [x, 0, 0], in: g, grob: true });
    for (const [s, frei] of [[-1, vor === 'L'], [1, nach === 'L']]) if (frei) { const q0 = masse({ B, H: +w.hoehe, T: +w.tiefe }); b.baustein(`wand|${s}|${w.hoehe}|${w.tiefe}|${w.farbe}|${B}`, 'Seitenwand', q => seitenwand(b, q, s, { F: q0.F, A: q0.A, C: q0.C, y0: I('fuss'), blech: I('wandBlech'), teile: +w.tiefe >= I('wandTeilung') ? 2 : 1, stoff: 'lack:' + w.farbe }), { pos: [x, 0, 0], in: g, grob: true }); } });
  if (ansaug) ansaugrohre(b, g, r, w, orte, ansaug);
}
/** Ansaugrohr der Brandfrüherkennung auf den Dächern: läuft durch die Kabelöffnungen der Systemträger, 48 mm über dem Dach. Lage in Racklage */
function ansaugLage(w) { const m = masse({ B: 800, H: +w.hoehe, T: +w.tiefe }), oben = I('fuss') + m.A + I('dach') + 1.5, l = m.F - 2 * I('lochlinie'), [, , fuss, schraeg] = mass('trasse', 'traeger'), o = l / 2 - fuss - schraeg, n = l > 1000 ? 4 : 3; return { y: oben + 48, z: -o + o / n, dach: oben }; }
/** Je TITANUS ein Rohr über höchstens fünf Racks, je Rack zwei Ansaugöffnungen durchs Dach (10 Öffnungen für fünf Schränke, Gesamtkatalog S. 158) */
function ansaugrohre(b, g, r, w, orte, { y, z, dach }) {
  const racks = r.plaetze.map((p, i) => [p, orte[i]]).filter(([p]) => istRack(p)), rot = 'kunststoff:#C8372D'; for (let i = 0; i < racks.length; i += 5) { const teil = racks.slice(i, i + 5), x0 = teil[0][1] - 190, x1 = teil.at(-1)[1] + 190; b.rohr('Ansaugrohr', rot, 25, [[x0, y, z], [x1, y, z]], { in: g, still: true }); for (const x of [x0, x1]) b.zylinder('Rohrkappe', rot, 31, 18, [x - 9, y, z], 'x', { in: g, still: true }); for (const [, x] of teil) for (const s of [-150, 175]) { b.zylinder('T-Stück', rot, 32, 44, [x + s - 22, y, z], 'x', { in: g, still: true }); b.zylinder('Ansaugstutzen', rot, 14, y - dach + 60, [x + s, dach - 60, z], 'y', { in: g, still: true }); b.zylinder('Dachdurchführung', 'gummi', 30, 5, [x + s, dach, z], 'y', { in: g, still: true }); } }
}

/* ---------- Kabeltrassen ---------- */
/** Ohne Doppelboden kommen die Rohre von oben: dann rückt die Datentrasse nach vorn, damit die Anschlüsse der Kühler frei bleiben */
const rohreOben = w => w.doppelboden === '0' && /K/.test(w.plan || '');
/** Lage der Datentrasse in Racklage: Mitte (z), Außenwand zur Kabeleinführung, Höhe */
export function trassenLage(w) { const m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), oben = I('fuss') + m.A, yd = oben + I('dach') + 1.5, zb = -(m.F / 2 + I('tuerVor')) + 94.75, zw = zb + (rohreOben(w) ? 165 : 66), breite = +w.trassenbreite || 300; return { yd, zb, zw, breite, mitte: zw + breite / 2, y: yd + 100, x: -(m.C / 2 - 168), l: m.F - 2 * I('lochlinie'), ex: m.C / 2 - I('lochlinie') }; }
const ausgang = (s, w) => { const t = trassenLage(w); return trassenAusgang({ x: t.x, yd: t.yd, zb: t.zb, zw: t.zw, m: t.mitte, y: t.y, breite: t.breite, bis: t.x + 420 }); };
/** Stromtrasse vor der Datentrasse: Mitte und Wand in Racklage, z = Dachausbruch, durch den die Zuleitungen kommen */
export const STROMBREITE = 220; const stromLage = w => { const t = trassenLage(w), wand = Math.max((w.trasse && w.trasse !== 'ohne' ? t.mitte + t.breite / 2 : -1e4) + 100, -30); return { y: t.y, wand, mitte: wand + STROMBREITE / 2, z: wand - 44, zb: t.zb, r: 1 }; };
/** Kabelrinnen im Doppelboden, unter den Racks zwischen den Stützen der Sockelgestelle: Strom hinten, Daten vorn, 110 mm Abstand. Lage in Racklage, y über dem Rohboden */
export const FLUR = { strom: 60, stromBreite: 150, daten: 340, datenBreite: 200, y: 66 };
function traeger(b, ziel, plan, w) {
  const g = b.gruppe('Trassenträger', [0, 0, 0], { in: ziel }), daten = w.trasse && w.trasse !== 'ohne'; g.beiwerk = true;
  for (const r of plan) { const { orte } = masseReihe(r, w), rg = b.gruppe('Trassenträger', [r.x * 100, 0, r.z * 100], { dreh: [0, r.r * 90, 0], in: g }); r.plaetze.forEach((p, j) => { if (!istRack(p)) return; const t = trassenLage({ ...w, breite: breiteVon(p, w) }); for (const x of istRack(r.plaetze[j + 1] || 'L') ? [orte[j] - t.ex] : [orte[j] - t.ex, orte[j] + t.ex]) b.baustein(`traeger|${t.l}`, 'Systemträger', q => systemtraeger(b, q, { x: 0, y: 0, l: t.l }), { pos: [x, t.yd, 0], in: rg }); if (daten) b.baustein(`auslass|${w.trasse}`, 'Seitenauslass', q => auslass(b, q, { x: 0, zw: 0, y: 0, s: -1, farbe: w.trasse, tief: 40 }), { pos: [orte[j] + t.x, t.y, t.zw], in: rg }); }); }
}
/** Trassennetz: je Reihe ein Kanal, am Kopf eine Quertrasse. o: { farbe oder gitter (Gitterrinne im Boden), breite, mitte (Racklage), y, seite (bevorzugtes Ende ±1), nurSeite, dx (Lage des Anschlusses im Rack), wand: Kanäle bis zur Wand führen }.
    Rückgabe: { g, wege({ quelle, ziel, ende, kern }) }: Kabelwege als Punkte [x, z] von jeder Quelle zum nächsten Ziel; ende: ohne Ziel im Netz bis zum freien Ende der Reihe */
function trassennetz(b, ziel, plan, w, o) {
  const { farbe, y } = o, br = o.breite, RB = +w.raumbreite / 2, RT = +w.raumtiefe / 2, g = b.gruppe(o.gitter ? 'Kabelwege im Doppelboden' : 'Kabeltrassen', [0, 0, 0], { in: ziel }), linien = [], netze = [], halb = o.gitter ? br / 2 : br / 2 + mass('trasse', 'bogen'); g.beiwerk = true; const rinne = q => (o.gitter ? gitterrinne(b, g, { ...q, y, breite: br }) : kanal(b, g, { ...q, y, breite: br, farbe }));
  plan.forEach(r => { if (!r.plaetze.some(istRack)) return; const { orte, len } = masseReihe(r, w), laengs = r.r % 2 ? 'z' : 'x', k = laengs === 'x' ? 0 : 1, p0 = imRaum(r, -len / 2, o.mitte), p1 = imRaum(r, len / 2, o.mitte); linien.push({ laengs, quer: p0[1 - k], a: Math.min(p0[k], p1[k]), e: Math.max(p0[k], p1[k]), ziele: r.plaetze.map((p, j) => [p, imRaum(r, orte[j] + o.dx, o.mitte)[k]]) }); });
  for (const L of ['x', 'z']) { const l = linien.filter(q => q.laengs === L).sort((p, q) => p.quer - q.quer); if (!l.length) continue; const grenze = L === 'x' ? RB : RT, um = p => (L === 'x' ? p : p.map(([c, f]) => [f, c]));
    // Quertrasse am Kopf der Reihen, wenn dort Platz bis zur Wand ist
    const e = Math.max(...l.map(q => q.e)), a = Math.min(...l.map(q => q.a)), platz = { 1: e + 260 + br < grenze, '-1': a - 260 - br > -grenze }, s = platz[o.seite] ? o.seite : platz[-o.seite] && !o.nurSeite ? -o.seite : 0, q0 = l.length > 1 && s ? (s > 0 ? e + 260 + br / 2 : a - 260 - br / 2) : null, s1 = s || o.seite;
    l.forEach((q, i) => { const rand = s1 * (grenze - 2); [q.von, q.bis] = q0 === null ? [q.a - 150, q.e + 150] : s > 0 ? [q.a - 150, q0 - halb] : [q0 + halb, q.e + 150]; if (q0 === null && o.wand) s1 > 0 ? (q.bis = rand) : (q.von = rand); q.aus = q0 !== null || o.wand ? rand : s1 > 0 ? q.bis - 60 : q.von + 60; rinne({ r: L, a: q.von, e: q.bis, m: q.quer }); if (!o.gitter) for (const [c, f] of [[q.von, -1], [q.bis, 1]]) if ((q0 === null && !(o.wand && f === s1)) || (q0 !== null && f !== s)) endkappe(b, g, { r: L, a: c, m: q.quer, y, breite: br, farbe, s: f });
      if (q0 === null) return; if (!o.wand) q.aus = s > 0 ? q.von + 60 : q.bis - 60; else rinne({ r: L, a: Math.min(q0 + s * halb, rand), e: Math.max(q0 + s * halb, rand), m: q.quer });
      if (!o.gitter) { const nachbar = [i > 0, i < l.length - 1], [h, v] = L === 'x' ? ['x', 'z'] : ['z', 'x'], offen = [h + (s > 0 ? '-' : '+'), ...(o.wand ? [h + (s > 0 ? '+' : '-')] : []), ...(nachbar[0] ? [v + '-'] : []), ...(nachbar[1] ? [v + '+'] : [])]; kreuzung(b, g, { x: L === 'x' ? q0 : q.quer, z: L === 'x' ? q.quer : q0, y, bx: br, bz: br, offen, farbe }); }
      if (i) rinne({ r: L === 'x' ? 'z' : 'x', a: l[i - 1].quer + (o.gitter ? -halb : halb), e: q.quer + (o.gitter ? halb : -halb), m: q0 }); });
    netze.push({ l, q0, um }); }
  const wege = ({ quelle, ziel: zu, ende, kern }) => netze.flatMap(({ l, q0, um }) => {
    const aus = [], n = l.flatMap((q, i) => q.ziele.filter(([p]) => zu(p)).map(([, x]) => ({ i, x }))), weg = (i, x, c) => um(c.i === i ? [[x, l[i].quer], [c.x, l[i].quer]] : [[x, l[i].quer], [q0, l[i].quer], [q0, l[c.i].quer], [c.x, l[c.i].quer]]);
    l.forEach((q, i) => q.ziele.forEach(([p, x]) => { if (!istRack(p) || !quelle(p)) return; const c = n.filter(c => q0 !== null || c.i === i).sort((c, d) => Math.abs(c.i - i) * 1e5 + Math.abs(c.x - x) - Math.abs(d.i - i) * 1e5 - Math.abs(d.x - x))[0]; if (!c) { if (ende) aus.push({ p: um([[x, q.quer], [q.aus, q.quer]]), ende: true }); return; } if (Math.abs(x - c.x) > 80 || c.i !== i) aus.push({ p: weg(i, x, c) }); }));
    if (kern) for (let i = 1; i < n.length; i++) { const [c, d] = [n[i - 1], n[i]]; if (c.i !== d.i && q0 === null) continue; aus.push({ p: weg(c.i, c.x, d) }, { p: weg(c.i, c.x, d) }); } return aus; });
  return { g, wege };
}
const istNetz = p => p === 'n' || p === 'c', hatPdu = p => istRack(p) && p !== 'l' && p !== 'u';
/** Zuleitungen: A kommt von der USV, B direkt vom Netz (beide enden am freien Ende der Reihe, wenn kein USV-Rack im Raum steht); das USV-Rack selbst hängt am Netz */
function zuleitungen(b, { g, wege }, y, breite, boden) { const spur = { n: 0 }, k = (q, farbe, d) => kabelInTrasse(b, g, wege(q), y, breite, { farben: [farbe], d, name: 'Zuleitung', spur, boden }), nie = () => false; k({ quelle: hatPdu, ziel: p => p === 'u', ende: true }, KABEL.a, 13); k({ quelle: hatPdu, ziel: nie, ende: true }, KABEL.b, 13); k({ quelle: p => p === 'u', ziel: nie, ende: true }, KABEL.b, 28); }
function trassen(b, ziel, plan, w) {
  const t = trassenLage(w), daten = w.trasse && w.trasse !== 'ohne', strom = w.stromtrasse === 'ja', kabel = w.verkabelung === 'ja', hb = +w.doppelboden; traeger(b, ziel, plan, w);
  if (daten) { const n = trassennetz(b, ziel, plan, w, { farbe: w.trasse, breite: t.breite, mitte: t.mitte, y: t.y, seite: 1, dx: t.x + 200 }); if (kabel) kabelInTrasse(b, n.g, n.wege({ quelle: p => p !== 'l' && !istNetz(p), ziel: istNetz, kern: true }), t.y, t.breite, { farben: [KABEL.glas, KABEL.spine, KABEL.stamm], d: 7.5, name: 'Stammkabel' }); }
  if (strom) { const s = stromLage(w), n = trassennetz(b, ziel, plan, w, { farbe: 'schwarz', breite: STROMBREITE, mitte: s.mitte, y: s.y, seite: -1, nurSeite: daten, dx: 0, wand: !hb }); if (kabel) zuleitungen(b, n, s.y, STROMBREITE, hb > 0); }
}
/** Kabelwege im Doppelboden, nur sichtbar ohne Platten: Strom (wenn keine Stromtrasse über den Racks liegt) und Daten aus dem Gebäude */
function unterflur(b, ziel, plan, w, seite) {
  const hb = +w.doppelboden, y = FLUR.y - hb, kabel = w.verkabelung === 'ja'; if (w.stromtrasse !== 'ja') { const n = trassennetz(b, ziel, plan, w, { gitter: true, breite: FLUR.stromBreite, mitte: FLUR.strom, y, seite, dx: 0, wand: true }); if (kabel) zuleitungen(b, n, y, FLUR.stromBreite, false); }
  const n = trassennetz(b, ziel, plan, w, { gitter: true, breite: FLUR.datenBreite, mitte: FLUR.daten, y, seite: -seite, dx: 0, wand: true }); if (kabel) { const spur = { n: 0 }; kabelInTrasse(b, n.g, n.wege({ quelle: istNetz, ziel: () => false, ende: true }), y, FLUR.datenBreite, { farben: [KABEL.stamm, KABEL.stamm, KABEL.glas], d: 14, name: 'Gebäudekabel im Boden', spur }); if (!w.trasse || w.trasse === 'ohne') kabelInTrasse(b, n.g, n.wege({ quelle: p => p !== 'l' && !istNetz(p), ziel: istNetz, kern: true }), y, FLUR.datenBreite, { farben: [KABEL.glas, KABEL.spine, KABEL.stamm], d: 7.5, name: 'Stammkabel', spur }); }
}
/** Kabel in den Kanälen: je Weg ein Kabel je Farbe in festen Spuren, Ecken gerundet; boden = am Reihenende nach unten in den Boden, sonst bis zum Ende des Kanals */
function kabelInTrasse(b, g, wege, y, breite, { farben, d, name, spur = { n: 0 }, boden = false }) {
  const spuren = Math.max(1, Math.floor((breite - 26) / (d + 1.2)));
  for (const { p: weg, ende } of wege) for (const farbe of farben) { const n = spur.n++, q = -breite / 2 + 13 + d / 2 + ((n * 7) % spuren) * (d + 1.2), h = y + 4 + d / 2 + (Math.floor(n / spuren) % 5) * d, p = []; weg.forEach(([x, z], i) => { const vor = weg[i - 1], nach = weg[i + 1], xl = [vor, nach].some(o => o && Math.abs(o[1] - z) < 1), zl = [vor, nach].some(o => o && Math.abs(o[0] - x) < 1 && Math.abs(o[1] - z) > 1), P = [x + (zl ? q : 0), h, z + (xl ? q : 0)]; if (vor && nach) { const zu = (o, l) => { const L = Math.hypot(o[0] - x, o[1] - z), f = Math.min(1, l / L); return [P[0] + (o[0] - x) * f, h, P[2] + (o[1] - z) * f]; }; p.push(zu(vor, 170), zu(vor, 55), zu(nach, 55), zu(nach, 170)); } else p.push(P); });
    if (ende && boden) { const [x, , z] = p.at(-1), v = p.at(-2), l = Math.hypot(x - v[0], z - v[2]) || 1, e = [(x - v[0]) / l, (z - v[2]) / l]; p.pop(); p.push([x - e[0] * 160, h, z - e[1] * 160], [x + e[0] * 40, y + 122, z + e[1] * 40], [x + e[0] * 130, y + 40, z + e[1] * 130], [x + e[0] * 140, y * 0.5, z + e[1] * 140], [x + e[0] * 140, 4, z + e[1] * 140]); }
    b.kabel(name, farbe, d, p, { fein: 3, seiten: 5, in: g }); }
}

export function raumBauen(w) {
  const b = new Bau('Serverraum'), plan = lesenRaum(w.plan), hb = +w.doppelboden, alle = gaenge(plan, w), kalt = alle.filter(q => q.passt), g = b.gruppe('Technik', [0, hb, 0]), trasse = w.trasse && w.trasse !== 'ohne', strom = w.stromtrasse === 'ja', rohre = netz(plan, w), offen = hb > 0 && w.bodenbild === 'auf', seite = -(rohre?.kreuz[0]?.s || -1); b.tuerStand = w.ansicht === 'auf' ? 1 : 0; b.plan = plan;
  huelle(b, w, plan, alle, rohre); const wege = { oben: trasse, strom, flur: hb ? { tief: hb, strom: FLUR.strom, daten: FLUR.daten } : null }; plan.forEach((r, i) => reihe(b, g, r, i, w, wege)); if (rohre && (offen || !hb)) leitungen(b, g, plan, w, rohre); if (offen) unterflur(b, g, plan, w, seite);
  const m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), yr = I('fuss') + m.A + I('dach');
  if (w.einhausung === 'kalt') kalt.forEach((q, i) => { const r = plan[q.a], felder = masseReihe(r, w).breiten, gg = b.gruppe('Kaltgangeinhausung', q.laengs === 'x' ? [(q.von + q.bis) / 2, 0, q.mitte] : [q.mitte, 0, (q.von + q.bis) / 2], { dreh: [0, q.laengs === 'x' ? 0 : 90, 0], in: g }); gangBauen(b, gg, { gang: q.gang, felder: q.laengs === 'x' ? felder : felder, yr, farbe: w.farbe, H: +w.hoehe, T: +w.tiefe, tuer: w.tuer, enden: 'beide', erhoehung: '0', led: false, reihen: 2, sockel: 0, id: `g${i}` });
    // Lichtleiste unter dem Gangdach, damit die Fronten im Gang zu sehen sind
    const L = q.bis - q.von; for (let x = -L / 2 + 700; x < L / 2 - 500; x += 1600) { b.kasten('Lichtleiste', 'weiss', x - 600, x + 600, yr - 26, yr - 6, -34, 34, { r: 4, in: gg, still: true }); b.kasten('Lichtleiste Abdeckung', 'led:#F4F9FF', x - 596, x + 596, yr - 29, yr - 26, -28, 28, { in: gg, still: true }); } });
  if (trasse || strom) trassen(b, g, plan, w);
  b.masse = { breite: +w.raumbreite, hoehe: hb + (w.waende === 'nein' ? +w.hoehe : +w.raumhoehe), tiefe: +w.raumtiefe }; b.frei = b.raum = true;
  const e = plan.map(r => ecken(r, w)), c = e.length ? [(Math.min(...e.map(q => q.x0)) + Math.max(...e.map(q => q.x1))) / 2, (Math.min(...e.map(q => q.z0)) + Math.max(...e.map(q => q.z1))) / 2] : [0, 0], q = kalt[0] || alle[0], H = +w.hoehe;
  b.ansichten = [{ id: 'hero', name: 'Perspektive', richtung: [-0.75, 0.85, 1.25] }, ...(w.einhausung === 'kalt' && kalt.length ? [{ id: 'offen', name: 'Gang offen', richtung: [-1.3, 0.55, 0.75], offen: true }] : []), { id: 'oben', name: 'Von oben', richtung: [0, 1, 0.02] }, ...(q ? [{ id: 'gang', name: 'Im Gang', richtung: q.laengs === 'x' ? [-1, 0.06, 0.02] : [0.02, 0.06, 1], ziel: q.laengs === 'x' ? [q.von + 900, hb + H * 0.5, q.mitte] : [q.mitte, hb + H * 0.5, q.bis - 900], groesse: 1500, offen: true }] : []), ...(offen ? [{ id: 'boden', name: 'Unter dem Boden', richtung: [-0.7, 0.42, -1], ziel: [c[0], hb * 0.4, c[1]], groesse: 4200 }] : []), ...(trasse ? [{ id: 'trasse', name: 'Kabeltrassen', richtung: [-0.6, 0.55, -1], ziel: [c[0], hb + H + 100, c[1]], groesse: 3600 }] : []), { id: 'hinten', name: 'Rückseite', richtung: [0.8, 0.6, -1.2] }];
  return b;
}
void feldMitte;
