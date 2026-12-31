/* =====================================================================
   Serverraum: Raumhülle, Doppelboden, Rackreihen, Kaltgangeinhausung, SideCooler und Kabeltrassen aus einem Raumplan (raumplan.js)
   ---------------------------------------------------------------------
   Nullpunkt: Raummitte auf dem Rohboden; Technik steht auf y = Höhe des Doppelbodens. Racks und Kühler sind Bausteine in Fernansicht: je Racktyp entsteht
   die Geometrie einmal, egal wie viele Racks im Raum stehen. Türen der Racks: zu, auf oder ausgeblendet (Merkmal „ansicht“).
   ===================================================================== */
import { Bau, X, Y, Z, NX, NZ, rechteck, feldMitte } from './kern.js';
import { mass } from './masse.js';
import { masse, seitenwand, REIHE } from './is1.js';
import { rackIn, SCHACHTLAGE, schachtX } from './rack.js';
import { sideCooler } from './kuehler.js';
import { gangBauen } from './einhausung.js';
import { gestell } from './edge.js';
import { SCHACHT, systemtraeger, auslass, einlauf } from './trassen.js';
import { flurLage, kabelnetz, flurSeite, rinnenFlaechen, ueberWand, verbinden, vonOben } from './kabelwege.js';
import { doppelboden } from './boden.js';
import { leitungen, netz, rohrFlaechen } from './rohre.js';
import { DM, KABEL } from './verkabelung.js';
import { luftPfeile } from './luft.js';
import { kuehlerDaten } from './auslegung.js';
import { SAEULE, TUERBREITE, breiteVon, hatKuehler, inFlucht, istRack, lesenTypen, massVon, platzWerte, seiteFrei, lesenObjekte, lesenRaum, masseReihe, imRahmen, imRaum, ecken, gaenge, rackWerte, typVon, zusatzGeraete } from './raumplan.js';
const I = n => mass('is1', n);

/* ---------- Raum ---------- */
/** Lichte Höhe der Raumtür: Racks müssen stehend hindurchpassen, 60 mm Luft für den Hubwagen, mindestens 2.075 mm */
export const tuerhoehe = w => Math.max(2075, Number(w.hoehe) + 60);
function huelle(b, w, plan, kalt, rohre) {
  const RB = +w.raumbreite, RT = +w.raumtiefe, RH = +w.raumhoehe, hb = +w.doppelboden, g = b.gruppe('Raum', [0, 0, 0]), x0 = -RB / 2, z0 = -RT / 2; g.beiwerk = true;
  doppelboden(b, g, w, { plan, gaenge: kalt, rohre: hb ? [...rohrFlaechen(rohre), ...rinnenFlaechen(plan, w, rohre)] : [], offen: w.bodenbild === 'auf' });
  const y = hb, h = RH, objekte = lesenObjekte(w.objekte).map(o => imRahmen(o, w));
  for (const o of objekte) if (o.art === 'S' && !o.unsichtbar) { const sb = (o.breite || SAEULE) / 2, st = (o.tiefe || SAEULE) / 2, oh = Math.min(h, o.hoehe || h), x = o.a * 100, z = o.b * 100; b.kasten(o.name || 'Säule', 'pulver:#D9DDE0', x - sb, x + sb, y, y + oh, z - st, z + st, { r: Math.min(12, sb / 3, st / 3), achse: 'y', in: g }); b.kasten('Säulensockel', 'pulver:#9AA2A9', x - sb - 8, x + sb + 8, y, y + 80, z - st - 8, z + st + 8, { r: Math.min(14, sb / 3, st / 3), achse: 'y', in: g }); }
  if (w.waende === 'nein') return; // Wände zeigen nur nach innen: von außen sieht man hindurch
  for (const [n, o, u, br] of [['hinten', [x0, y, z0], X, RB], ['vorn', [-x0, y, -z0], NX, RB], ['links', [x0, y, -z0], NZ, RT], ['rechts', [-x0, y, z0], Z, RT]]) b.schild(`Wand ${n}`, `wand|${Math.round(br / 100)}|${Math.round(h / 100)}`, { o, u, v: Y, b: br, h, in: g });
  // Stahltüren: Nullpunkt Mitte der Öffnung auf der Wandfläche, z in den Raum
  for (const o of objekte) if (o.art === 'T') { const p = o.b * 100, [pos, dreh] = [[[p, y, z0 + 4], 0], [[-x0 - 4, y, p], -90], [[p, y, -z0 - 4], 180], [[x0 + 4, y, p], 90]][o.a], d = b.gruppe('Raumtür', pos, { dreh: [0, dreh, 0], in: g }), ht = tuerhoehe(w), tb = (o.weite || TUERBREITE) / 2; b.prisma('Türzarge', 'lack:7035', { o: [0, 0, 0], t: 60, kontur: rechteck(-tb - 55, 0, tb + 55, ht + 55), loecher: [rechteck(-tb, 0.5, tb, ht)], in: d }); b.kasten('Türblatt', 'pulver:#7F8890', -tb + 2, tb - 2, 6, ht - 2, 10, 48, { r: 1, in: d }); b.dreh('Türdrücker Rosette', 'edelstahl', [[52, 8]], [-tb + 75, 1050, 48], 'z', { in: d }); b.rohr('Türdrücker', 'edelstahl', 20, [[-tb + 75, 1050, 52], [-tb + 75, 1050, 104], [-tb + 205, 1050, 104]], { ecke: 14, in: d }); b.kasten('Leser', 'schwarz', -tb - 175, -tb - 115, 1080, 1200, 0, 22, { r: 6, achse: 'z', in: d }); b.schild('Schild', 'text|Rechenzentrum|#FFFFFF|#0077B3', { o: [-170, 1640, 48.2], b: 340, h: 64, in: d }); }
}

/* ---------- Reihen ---------- */
/** wege: { oben: Datentrasse über den Racks, strom: Stromtrasse über den Racks, flur: Kabelwege im Doppelboden, netz: Verbindungen }. Rückgabe: Kabelenden je Rack [{ i, j, u, aus }] */
function reihe(b, ziel, r, nr, w, wege) {
  const enden = [];
  const [cx, cz] = [r.x * 100, r.z * 100], g = b.gruppe(`Reihe ${String.fromCharCode(65 + nr)}`, [cx, 0, cz], { dreh: [0, r.r * 90, 0], in: ziel }), { orte } = masseReihe(r, w), hb = +w.doppelboden, m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), ohne = w.ansicht === 'ohne', luft = w.luft === 'ja', H0 = I('fuss'), k = kuehlerDaten(w), ansaug = w.brand === '1' ? ansaugLage(w) : null; let ir = 0;
  // Geteilte Rücktüren stehen Band an Band: In dieser Reihe öffnen die Türen hinten nur so weit, dass alle zugleich offen sein können
  const eng = r.plaetze.some(p => istRack(p) && !lesenTypen(w.typen)[p]?.setzen && String(rackWerte(p, w, []).hinten).endsWith('2')), oeffnung = eng ? REIHE.hinten : undefined;
  r.plaetze.forEach((p, i) => { const x = orte[i], B = p === 'K' ? 300 : breiteVon(p, w); if (p === 'L') return; const e = lesenTypen(w.typen)[p], eigen = p === 'K' ? { hoehe: +w.hoehe, tiefe: +w.tiefe } : massVon(p, w), zv = (+w.tiefe - eigen.tiefe) / 2, flucht = p === 'K' || inFlucht(p, w);
    if (hb) b.baustein(`gestell|${B}|${eigen.tiefe}|${hb}|${w.farbe}`, 'Sockelgestell', (q, b) => gestell(b, q, { B, T: eigen.tiefe, hoehe: hb, farbe: w.farbe, blenden: false }), { pos: [x, -hb, zv], in: g, grob: true });
    if (p === 'K') { b.baustein(`kuehler|${w.kuehlerart}|${w.hoehe}|${w.tiefe}|${w.farbe}|${hb}|${eng}`, 'SideCooler', (q, b) => sideCooler(b, { art: w.kuehlerart || 'enterprise', kw: 25, H: +w.hoehe, T: +w.tiefe, farbe: w.farbe, bauform: 'O', module: k.module, anschluss: !hb ? 'O' : w.kuehlerart !== 'dx' ? 'S' : 'U', sockel: 0, gestell: hb > 0, raum: true, oeffnung }, q), { pos: [x, 0, 0], in: g, grob: true }); if (luft) b.baustein(`luft|K|${w.hoehe}|${w.tiefe}`, 'Luftführung', (q, b) => luftPfeile(b, q, { T: +w.tiefe, y0: H0, H: m.A, kuehler: true }), { pos: [x, 0, 0], in: g }); return; }
    if (luft && p !== 'l') b.baustein(`luft|R|${w.hoehe}|${w.tiefe}|${B}`, 'Luftführung', (q, b) => luftPfeile(b, q, { T: +w.tiefe, y0: H0, H: m.A, breite: B }), { pos: [x, 0, 0], in: g });
    if (e?.setzen) { ir++; e.setzen(b, { pos: [x, 0, zv], in: g, tueren: ohne ? null : b.tuerStand }); enden.push({ i: nr, j: i, u: x, B, aus: [] }); return; }
    const v = rackWerte(p, w, zusatzGeraete(ir++, w)), farbe = v.farbe; if (ohne) { v.vorn = 'ohne'; v.hinten = 'ohne'; } const stamm = flucht ? wege.netz.stamm(nr, i) : 0, key = `rack|${eng ? 'e' : ''}${flucht ? '' : 'x'}${wege.oben ? 'o' : 'u'}${wege.strom ? 's' : ''}${wege.flur ? hb : ''}|${stamm}|${w.trassenbreite}|${JSON.stringify(v)}`;
    const weit = platzWerte(p, w), wert = b.baustein(key, typVon(p, w).name, (q, b) => rackIn(b, q, v, { imRaum: true, grob: b.fern, oben: flucht && wege.oben ? trassenLage(weit) : null, strom: flucht && wege.strom ? stromLage(weit) : null, flur: flucht ? wege.flur : null, ansaug: flucht ? ansaug : null, stamm, oeffnungV: w.einhausung === 'kalt' ? REIHE.gang : undefined, oeffnungH: oeffnung }), { pos: [x, 0, zv], in: g, grob: true }); enden.push({ i: nr, j: i, u: x, B, aus: flucht ? wert.ausgaenge : [] });
    for (const s of [-1, 1]) if (seiteFrei(r, i, s, w)) { const H = eigen.hoehe, T = eigen.tiefe, q0 = masse({ B, H, T }); b.baustein(`wand|${s}|${H}|${T}|${farbe}|${B}`, 'Seitenwand', (q, b) => seitenwand(b, q, s, { F: q0.F, A: q0.A, C: q0.C, y0: I('fuss'), blech: I('wandBlech'), teile: T >= I('wandTeilung') ? 2 : 1, stoff: 'lack:' + farbe }), { pos: [x, 0, zv], in: g, grob: true }); } });
  if (ansaug) ansaugrohre(b, g, r, w, orte, ansaug); return enden;
}
/** Ansaugöffnungen je Rack: Abstand von der Rackmitte, zwischen den Lüfterfeldern und den seitlichen Feldern des Dachblechs (Lage angenommen) */
const ANSAUGLOCH = [-215, 215];
/** Ansaugrohr der Brandfrüherkennung auf den Dächern: läuft durch die Kabelöffnungen der Systemträger, 48 mm über dem Dach. Lage in Racklage */
function ansaugLage(w) { const m = masse({ B: 800, H: +w.hoehe, T: +w.tiefe }), oben = I('fuss') + m.A + I('dach'), l = m.F - 2 * I('lochlinie'), [, , fuss, schraeg] = mass('trasse', 'traeger'), o = l / 2 - fuss - schraeg, n = l > 1000 ? 4 : 3; const z = -o + o / n * (rohreOben(w) ? 5 : 1); return { y: oben + 48, z, dach: oben, loecher: ANSAUGLOCH.map(x => [x, z, 22]) }; }
/** Je TITANUS ein Rohr über höchstens fünf Racks, je Rack zwei Ansaugöffnungen durchs Dach (10 Öffnungen für fünf Schränke, Gesamtkatalog S. 158) */
function ansaugrohre(b, g, r, w, orte, { y, z, dach }) {
  const racks = r.plaetze.map((p, i) => [p, orte[i]]).filter(([p]) => istRack(p)), rot = 'kunststoff:#C8372D'; for (let i = 0; i < racks.length; i += 5) { const teil = racks.slice(i, i + 5), x0 = teil[0][1] - 270, x1 = teil.at(-1)[1] + 270; b.rohr('Ansaugrohr', rot, 25, [[x0, y, z], [x1, y, z]], { in: g, still: true }); for (const x of [x0, x1]) b.zylinder('Rohrkappe', rot, 31, 18, [x - 9, y, z], 'x', { in: g, still: true }); for (const [, x] of teil) for (const s of ANSAUGLOCH) { b.zylinder('T-Stück', rot, 32, 44, [x + s - 22, y, z], 'x', { in: g, still: true }); b.zylinder('Ansaugstutzen', rot, 14, y - dach + 26, [x + s, dach - 26, z], 'y', { in: g, still: true }); b.zylinder('Dachdurchführung', 'gummi', 30, 5, [x + s, dach, z], 'y', { in: g, still: true }); } }
}

/* ---------- Kabeltrassen ---------- */
/** Ohne Doppelboden kommen die Rohre von oben: dann rückt die Datentrasse nach vorn, damit die Anschlüsse der Kühler frei bleiben */
const rohreOben = w => String(w.doppelboden) === '0' && hatKuehler(w);
/** Lage der Datentrasse in Racklage: Mitte (z), Außenwand zur Kabeleinführung, Höhe */
export function trassenLage(w) { const m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), oben = I('fuss') + m.A, yd = oben + I('dach'), zb = -(m.F / 2 + I('tuerVor')) + 94.75, zw = zb + (rohreOben(w) ? 165 : SCHACHTLAGE), breite = +w.trassenbreite || 300; return { yd, zb, zw, zk: rohreOben(w) ? zb + 30 : zw - 9, breite, mitte: zw + breite / 2, y: yd + 100, x: schachtX(m.C, w.fuehrung === 'rinne' && +w.breite >= 800), l: m.F - 2 * I('lochlinie'), ex: m.C / 2 - I('lochlinie') }; }
/** Stromtrasse vor der Datentrasse: Mitte und Wand in Racklage, z = Dachausbruch, durch den die Zuleitungen kommen */
export const STROMBREITE = 220; const stromLage = w => { const t = trassenLage(w), wand = Math.max((w.trasse && w.trasse !== 'ohne' ? t.mitte + t.breite / 2 : -1e4) + 100, -30); return { y: t.y, wand, mitte: wand + STROMBREITE / 2, z: wand - 44, zb: t.zb, r: 1 }; };
function traeger(b, ziel, plan, w, enden) {
  const g = b.gruppe('Trassenträger', [0, 0, 0], { in: ziel }), daten = w.trasse && w.trasse !== 'ohne'; g.beiwerk = true;
  // Breite des Schachts nach den Stammkabeln des Racks
  const schacht = new Map(enden.map(e => { const l = e.aus.filter(a => a.art === 'glas').map(a => Math.abs(a.p[0] - trassenLage(platzWerte(plan[e.i].plaetze[e.j], w)).x) + a.d); return [`${e.i}.${e.j}`, SCHACHT.breiten.find(v => l.every(x => x < v / 2 - 4)) || SCHACHT.breiten.at(-1)]; }));
  for (const [i, r] of plan.entries()) { const { orte } = masseReihe(r, w), rg = b.gruppe('Trassenträger', [r.x * 100, 0, r.z * 100], { dreh: [0, r.r * 90, 0], in: g }); r.plaetze.forEach((p, j) => { if (!inFlucht(p, w)) return; const t = trassenLage(platzWerte(p, w)); for (const x of inFlucht(r.plaetze[j + 1] || 'L', w) ? [orte[j] - t.ex] : [orte[j] - t.ex, orte[j] + t.ex]) b.baustein(`traeger|${t.l}`, 'Systemträger', (q, b) => systemtraeger(b, q, { x: 0, y: 0, l: t.l }), { pos: [x, t.yd, 0], in: rg }); const br = schacht.get(`${i}.${j}`); if (daten) b.baustein(`auslass|${w.trasse}|${rohreOben(w)}|${br}`, 'Seitenauslass', (q, b) => auslass(b, q, { x: 0, zw: 0, y: 0, s: -1, breite: br, farbe: w.trasse, yu: rohreOben(w) ? -8 : -90 }), { pos: [orte[j] + t.x, t.y, t.zw], in: rg }); }); }
}
/** Kabel über den Racks: Glasfaser in der Datentrasse, auf Wunsch die Zuleitungen in der Stromtrasse davor */
function trassen(b, ziel, plan, w, enden, netz) {
  const t = trassenLage(w), daten = w.trasse && w.trasse !== 'ohne', strom = w.stromtrasse === 'ja', kabel = w.verkabelung === 'ja'; let seite = 1; traeger(b, ziel, plan, w, enden);
  if (daten) { const einstieg = (aus, { lage, yv }) => [aus.p, ...einlauf({ x: aus.p[0], z: aus.p[2], reihe: aus.reihe, d: aus.d }, { zw: t.zw, y: t.y, lage, yv })]; seite = kabelnetz(b, ziel, plan, w, { farbe: w.trasse, breite: t.breite, mitte: t.mitte, y: t.y, seite: 1, kabel: kabel ? glasfaser(enden, netz, einstieg) : [] }).seite; }
  if (strom) { const s = stromLage(w); kabelnetz(b, ziel, plan, w, { farbe: 'schwarz', breite: STROMBREITE, mitte: s.mitte, y: s.y, seite: -seite, wand: true, kabel: kabel ? zuleitungen(enden, (aus, l) => ueberWand(aus, l, { wand: s.wand, hoch: s.y + 100, quer: 0 })) : [] }); }
}
/** Ein Kabel je Verbindung; die Enden sind die Stammkabel, die aus den Racks kommen */
function glasfaser(enden, netz, einstieg) { const rack = new Map(enden.map(e => [`${e.i}.${e.j}`, e])), ende = r => { const e = r && rack.get(`${r.i}.${r.j}`); if (!e) return null; e.glas ||= e.aus.filter(a => a.art === 'glas').sort((a, c) => a.spalte - c.spalte || a.reihe - c.reihe); return { i: e.i, u: e.u, mitte: e.u, rack: e.glas, einstieg }; }; return netz.liste.flatMap(v => { const von = ende(v.von), nach = ende(v.nach); return !von || (v.nach && !nach) ? [] : [{ d: DM.stammGlas, stoff: KABEL.glas, name: 'Stammkabel', von, nach }]; }); }
/** Zuleitungen aller Racks zur Wand: dort sitzen die Unterverteilungen A und B; auch Netz und Ausgang der USV laufen dorthin */
function zuleitungen(enden, einstieg) { return enden.flatMap(e => { const l = e.aus.filter(a => a.art === 'strom' || a.art === 'usv'); return l.map(a => ({ d: a.d, stoff: a.stoff, name: a.art === 'usv' ? 'USV-Zuleitung' : 'Zuleitung', von: { i: e.i, u: e.u + a.p[0], mitte: e.u, rack: l, fest: a, einstieg }, nach: null })); }); }
/** Kabelwege im Doppelboden, nur sichtbar ohne Platten: Strom (wenn keine Stromtrasse über den Racks liegt), Kupfer der Netzwerkracks und Glasfaser (wenn keine Datentrasse über den Racks liegt) */
function unterflur(b, ziel, plan, w, seite, enden, netz) {
  if (w.verkabelung !== 'ja') return; const f = flurLage(w), y = f.y - f.tief;
  if (w.stromtrasse !== 'ja') { const wand = f.strom - f.stromBreite / 2; kabelnetz(b, ziel, plan, w, { gitter: true, breite: f.stromBreite, mitte: f.strom, y, seite, wand: true, kabel: zuleitungen(enden, (aus, l) => ueberWand(aus, l, { wand, hoch: y + 60, quer: aus.art === 'strom' ? -aus.q * 30 : 0 })) }); }
  const kupfer = enden.flatMap(e => { const l = e.aus.filter(a => a.art === 'kupfer'); return l.map(a => ({ d: a.d, stoff: a.stoff, name: 'Kupfer-Stammkabel im Boden', von: { i: e.i, u: e.u + a.p[0], mitte: e.u, rack: l, fest: a, einstieg: vonOben }, nach: null })); }), glas = w.trasse && w.trasse !== 'ohne' ? [] : glasfaser(enden, netz, vonOben), l = [...kupfer, ...glas];
  if (l.length) kabelnetz(b, ziel, plan, w, { gitter: true, breite: f.datenBreite, mitte: f.daten, y, seite, kabel: l, hub: f.tief >= 300 ? 90 : 0 });
}
/** w.vorrat (Map): Bausteine aus früheren Aufrufen weiterverwenden, damit Umbauten im IT-Planer schnell sind. Wer eigene Geräte ändert, muss sie leeren */
export function raumBauen(w) {
  const b = Object.assign(new Bau('Serverraum'), w.vorrat ? { bausteine: w.vorrat } : {}), plan = lesenRaum(w.plan), hb = +w.doppelboden, alle = gaenge(plan, w), kalt = alle.filter(q => q.passt), g = b.gruppe('Technik', [0, hb, 0]), trasse = w.trasse && w.trasse !== 'ohne', strom = w.stromtrasse === 'ja', rohre = netz(plan, w), offen = hb > 0 && w.bodenbild === 'auf', seite = flurSeite(rohre); b.tuerStand = w.ansicht === 'auf' ? 1 : 0; b.plan = plan;
  huelle(b, w, plan, alle, rohre); const verbund = verbinden(plan, w), wege = { oben: trasse, strom, flur: hb ? flurLage(w) : null, netz: verbund }, enden = plan.flatMap((r, i) => reihe(b, g, r, i, w, wege)); if (rohre && (offen || !hb)) leitungen(b, g, plan, w, rohre); if (offen) unterflur(b, g, plan, w, seite, enden, verbund);
  const m = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), yr = I('fuss') + m.A + I('dach');
  if (w.einhausung === 'kalt') kalt.forEach((q, i) => { const r = plan[q.a], felder = masseReihe(r, w).breiten, gg = b.gruppe('Kaltgangeinhausung', q.laengs === 'x' ? [(q.von + q.bis) / 2, 0, q.mitte] : [q.mitte, 0, (q.von + q.bis) / 2], { dreh: [0, q.laengs === 'x' ? 0 : 90, 0], in: g }); gangBauen(b, gg, { gang: q.gang, felder: q.laengs === 'x' ? felder : felder, yr, farbe: w.farbe, H: +w.hoehe, T: +w.tiefe, tuer: w.tuer, enden: 'beide', erhoehung: '0', led: false, reihen: 2, sockel: 0, id: `g${i}` });
    // Lichtleiste unter dem Gangdach, damit die Fronten im Gang zu sehen sind
    const L = q.bis - q.von; for (let x = -L / 2 + 700; x < L / 2 - 500; x += 1600) { b.kasten('Lichtleiste', 'weiss', x - 600, x + 600, yr - 11, yr + 0.5, -34, 34, { r: 4, in: gg, still: true }); b.kasten('Lichtleiste Abdeckung', 'led:#F4F9FF', x - 596, x + 596, yr - 14, yr - 11, -28, 28, { in: gg, still: true }); } });
  if (trasse || strom) trassen(b, g, plan, w, enden, verbund);
  b.masse = { breite: +w.raumbreite, hoehe: hb + (w.waende === 'nein' ? +w.hoehe : +w.raumhoehe), tiefe: +w.raumtiefe }; b.frei = b.raum = true;
  const e = plan.map(r => ecken(r, w)), c = e.length ? [(Math.min(...e.map(q => q.x0)) + Math.max(...e.map(q => q.x1))) / 2, (Math.min(...e.map(q => q.z0)) + Math.max(...e.map(q => q.z1))) / 2] : [0, 0], q = kalt[0] || alle[0], H = +w.hoehe;
  b.ansichten = [{ id: 'hero', name: 'Perspektive', richtung: [-0.75, 0.85, 1.25] }, ...(w.einhausung === 'kalt' && kalt.length ? [{ id: 'offen', name: 'Gang offen', richtung: [-1.3, 0.55, 0.75], offen: true }] : []), { id: 'oben', name: 'Von oben', richtung: [0, 1, 0.02] }, ...(q ? [{ id: 'gang', name: 'Im Gang', richtung: q.laengs === 'x' ? [-1, 0.06, 0.02] : [0.02, 0.06, 1], ziel: q.laengs === 'x' ? [q.von + 900, hb + H * 0.5, q.mitte] : [q.mitte, hb + H * 0.5, q.bis - 900], groesse: 1500, offen: true }] : []), ...(offen ? [{ id: 'boden', name: 'Unter dem Boden', richtung: [-0.7, 0.42, -1], ziel: [c[0], hb * 0.4, c[1]], groesse: 4200 }] : []), ...(trasse ? [{ id: 'trasse', name: 'Kabeltrassen', richtung: [-0.6, 0.55, -1], ziel: [c[0], hb + H + 100, c[1]], groesse: 3600 }] : []), { id: 'hinten', name: 'Rückseite', richtung: [0.8, 0.6, -1.2] }];
  return b;
}
void feldMitte;
