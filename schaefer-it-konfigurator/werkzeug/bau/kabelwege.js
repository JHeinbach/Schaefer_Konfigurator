/* =====================================================================
   Kabelwege im Serverraum: wer mit wem verbunden ist, Trassen und Rinnen, eine eigene Spur je Kabel
   ---------------------------------------------------------------------
   Glasfaser: jedes Rack mit Uplinks bekommt zwei Stammkabel, wenn möglich zu zwei verschiedenen Netzwerkracks; Netzwerkracks sind untereinander doppelt verbunden.
   Ohne Netzwerkrack im Raum laufen sie zur Wand. Kupfer der Patchfelder in den Netzwerkracks und alle Zuleitungen laufen zur Wand: dort sitzen die Unterverteilungen
   A (hinter der USV) und B und die Gebäudeverkabelung.
   Trassen: je Reihe eine, am Kopf eine Quertrasse für die anderen Reihen. Kabel längs der Reihe liegen unten, Kabel quer dazu eine Lage höher, so stößt nichts zusammen.
   verbinden(plan, w) → { stamm(i, j), liste } · flurLage(w) · kabelnetz(b, ziel, plan, w, o)
   ===================================================================== */
import { mass } from './masse.js';
import { masse } from './is1.js';
import { belegung } from './belegung.js';
import { DM, KABEL, stammPlatz, stammZahl } from './verkabelung.js';
import { endkappe, einlauf, gitterrinne, kanal, kreuzung } from './trassen.js';
import { imRaum, inFlucht, istRack, masseReihe, rackWerte } from './raumplan.js';
const LUFT = 0.6, max = l => Math.max(...l), min = l => Math.min(...l), summe = l => l.reduce((a, x) => a + x, 0);

/** Kabelrinnen im Doppelboden: Daten hinten unter den Kabelausgängen, Strom davor (bei flachen Racks vor der mittleren Stütze des Sockelgestells), dazwischen die CEE-Kupplungen. Ohne Trasse über den Racks liegt auch die Glasfaser im Boden, dann ist die Rinne breiter. z in Racklage, y über dem Rohboden */
export function flurLage(w) {
  const { F } = masse({ B: +w.breite, H: +w.hoehe, T: +w.tiefe }), hinten = -F / 2 + 48, datenBreite = w.trasse && w.trasse !== 'ohne' ? 200 : 300, daten = hinten + datenBreite / 2, kupplung = hinten + datenBreite + 50, vorn = kupplung + 54, hintenFrei = -24 - vorn, stromBreite = hintenFrei >= 100 ? Math.min(150, hintenFrei) : 150, vor = hintenFrei >= 100 ? vorn : 30;
  return { tief: +w.doppelboden, daten, datenBreite, kupplung, strom: vor + stromBreite / 2, stromBreite, y: 71 }; // die Querdrähte liegen auf den unteren Riegeln des Sockelgestells auf (65 mm)
}
/** Geräte je Racktyp */
const geraeteVon = (typ, w) => belegung(rackWerte(typ, w)).plaetze.map(p => p.id);
/** Verbindungen der Glasfaser: liste = [{ von: [i, j], nach: [i, j] | null (Wand) }]; stamm(i, j) = Zahl der Stammkabel am Rack */
export function verbinden(plan, w) {
  const merk = {}, racks = plan.flatMap((r, i) => { const { orte } = masseReihe(r, w); return r.plaetze.flatMap((p, j) => { if (!istRack(p) || p === 'l' || p === 'u' || !inFlucht(p, w)) return []; const ids = merk[p] ??= geraeteVon(p, w), n = stammZahl(ids); return n ? [{ i, j, u: orte[j], n, netz: !ids.some(x => /^(s|d)/.test(x)), platz: stammPlatz(ids), belegt: 0 }] : []; }); });
  const netze = racks.filter(r => r.netz), kopf = plan.map(r => masseReihe(r, w).len / 2), weg = (a, c) => (a.i === c.i ? Math.abs(a.u - c.u) : kopf[a.i] - a.u + kopf[c.i] - c.u + 2000 * Math.abs(a.i - c.i)), liste = [];
  // Netzwerkracks untereinander: jedes mit dem nächsten in der Reihenfolge des Plans, zwei Kabel
  for (let k = 1; k < netze.length; k++) for (let n = 0; n < 2; n++) if (netze[k].belegt < netze[k].platz && netze[k - 1].belegt < netze[k - 1].platz) { netze[k].belegt++; netze[k - 1].belegt++; liste.push({ von: netze[k - 1], nach: netze[k] }); }
  for (const r of racks) { if (r.netz) continue; let zuletzt = null; for (let n = 0; n < r.n; n++) { const l = netze.filter(x => x.belegt < x.platz).sort((a, c) => (a === zuletzt) - (c === zuletzt) || weg(r, a) - weg(r, c)); if (netze.length && !l.length) break; const z = l[0] || null; if (z) z.belegt++; r.belegt++; zuletzt = z; liste.push({ von: r, nach: z }); } }
  if (!racks.some(r => !r.netz) || netze.length === 1) for (const r of netze) if (!r.belegt) { r.belegt = 2; liste.push({ von: r, nach: null }, { von: r, nach: null }); }
  const zahl = new Map(racks.map(r => [`${r.i}.${r.j}`, r.belegt])); return { liste, netze: netze.length, stamm: (i, j) => zahl.get(`${i}.${j}`) || 0 };
}
/** Freie Spuren eines Kanals: je Kabel ein Platz quer (von … bis) und eine Lage, über die ganze Strecke a … e frei. Über einem Kabelende liegt nichts, dort geht es nach oben hinaus */
class Spuren {
  constructor(von, bis, lagen) { Object.assign(this, { von, bis, lagen, l: [] }); }
  strecke(a, e, wand = false) { return { a: Math.min(a, e) - 34, e: Math.max(a, e) + 34, hoch: wand ? [a] : [a, e] }; }
  /** Ist Platz v in dieser Lage frei? hoch = Kabelenden, die nach oben hinausgehen (vonUnten: hereinkommen) */
  frei(ich, v, d, lage, vonUnten) { const drueber = (unten, oben) => unten.hoch.some(u => u > oben.a && u < oben.e); return this.l.every(x => Math.abs(x.v - v) >= (x.d + d) / 2 + LUFT || (x.lage === lage ? x.a >= ich.e || x.e <= ich.a : !((x.lage < lage) !== vonUnten ? drueber(x, ich) : drueber(ich, x)))); }
  /** mit = [Spuren, a, e]: derselbe Platz muss auch in einem zweiten Kanal frei sein (Kabel über Eck). Rückgabe: Platz, mit „mit“ [Platz, Platz] */
  nimm(a, e, d, { fern = false, wand = false, vonUnten = false, zone = [0, 1], mit = null } = {}) {
    const ich = this.strecke(a, e, wand), weit = this.bis - this.von, v0 = this.von + zone[0] * weit + d / 2, v1 = this.von + zone[1] * weit - d / 2, zwei = mit && mit[0].strecke(mit[1], mit[2]), lege = (v, lage, voll) => { const x = { ...ich, v, d, lage, voll }; this.l.push(x); if (!mit) return x; const y = { ...zwei, v, d, lage, voll }; mit[0].l.push(y); return [x, y]; };
    for (let lage = 0; lage < this.lagen; lage++) for (let k = 0; k <= v1 - v0; k += 0.5) { const v = fern ? v1 - k : v0 + k; if (this.frei(ich, v, d, lage, vonUnten) && (!mit || mit[0].frei(zwei, v, d, lage, vonUnten))) return lege(v, lage, false); } return lege((v0 + v1) / 2, this.lagen, true); }
}
/** Trassennetz bauen und Kabel hineinlegen.
    o: { farbe | gitter, breite, mitte (Racklage), y (Unterkante), seite (bevorzugtes Ende ±1), nurSeite, wand (Kanäle bis zur Wand), kabel: [{ d, stoff, name, von: Ende, nach: Ende | null }] }
    Ende: { i (Reihe), u (Lage in der Reihe), einstieg(lage, yv, reihe) → Punkte in Racklage vom Rack bis zur Spur, wahl(kabel) } */
export function kabelnetz(b, ziel, plan, w, o) {
  const { farbe, y, breite: br, gitter, hub = 0 } = o, RB = +w.raumbreite / 2, RT = +w.raumtiefe / 2, g = b.gruppe(gitter ? 'Kabelwege im Doppelboden' : 'Kabeltrassen', [0, 0, 0], { in: ziel }), halb = gitter ? br / 2 : br / 2 + mass('trasse', 'bogen'), kabel = o.kabel, benutzt = new Set(kabel.flatMap(k => [k.von.i, ...(k.nach ? [k.nach.i] : [])])), seiten = {}; g.beiwerk = true;
  const rinne = q => { if (q.e - q.a > 30) (gitter ? gitterrinne(b, g, { y, ...q, breite: br }) : kanal(b, g, { ...q, y, breite: br, farbe })); }, reihen = plan.map((r, i) => { if (!r.plaetze.some(istRack) || (gitter && !benutzt.has(i))) return null; const { len } = masseReihe(r, w), L = r.r % 2 ? 'z' : 'x', k = L === 'x' ? 0 : 1, p0 = imRaum(r, -len / 2, o.mitte), p1 = imRaum(r, len / 2, o.mitte), plus = Math.sign(p1[k] - p0[k]) || 1; return { i, r, L, k, quer: p0[1 - k], a: Math.min(p0[k], p1[k]), e: Math.max(p0[k], p1[k]), plus, laengs: u => imRaum(r, u, 0)[k], queren: z => imRaum(r, 0, z)[1 - k], spuren: new Spuren(gitter ? 5 : 13.6, br - 3.4, gitter ? 4 : 6) }; });
  for (const L of ['x', 'z']) { const l = reihen.filter(q => q?.L === L).sort((p, q) => p.quer - q.quer); if (!l.length) continue; const grenze = L === 'x' ? RB : RT, e = max(l.map(q => q.e)), a = min(l.map(q => q.a)), platz = { 1: e + 260 + br < grenze, '-1': a - 260 - br > -grenze }, mehrere = kabel.some(k => k.nach && k.nach.i !== k.von.i && reihen[k.von.i]?.L === L), zurWand = i => o.wand || kabel.some(k => !k.nach && k.von.i === i);
    // Quertrasse am Kopf der Reihen, wenn Kabel in eine andere Reihe müssen und dort Platz bis zur Wand ist
    const s = platz[o.seite] ? o.seite : platz[-o.seite] && !o.nurSeite ? -o.seite : 0, q0 = l.length > 1 && s && (mehrere || !gitter) && !o.wand ? (s > 0 ? e + 260 + br / 2 : a - 260 - br / 2) : null, s1 = s || o.seite, quer = new Spuren(5, br - 5, 6); seiten[L] = { s: s1, q0, quer }; const enden = l.map(q => q.quer);
    l.forEach((q, i) => { const rand = s1 * (grenze - 2), wand = zurWand(q.i); q.wand = rand; const nah = gitter ? kabel.filter(k => [k.von, k.nach].some(x => x?.i === q.i)).flatMap(k => [k.von, k.nach].filter(x => x?.i === q.i).map(x => q.laengs(x.u))) : [], fern = s1 > 0 ? (gitter ? min(nah) - 90 : q.a - 150) : gitter ? max(nah) + 90 : q.e + 150;
      let von, bis; if (q0 === null) [von, bis] = wand ? (s1 > 0 ? [fern, rand] : [rand, fern]) : gitter ? [min(nah) - 90, max(nah) + 90] : [q.a - 150, q.e + 150]; else [von, bis] = s > 0 ? [fern, q0 - halb] : [q0 + halb, fern]; rinne({ r: L, a: von, e: bis, m: q.quer });
      if (!gitter) for (const [c, f] of [[von, -1], [bis, 1]]) if (!(wand && f === s1) && !(q0 !== null && f === s)) endkappe(b, g, { r: L, a: c, m: q.quer, y, breite: br, farbe, s: f });
      if (wand) wandschott(b, g, { L, a: rand, quer: q.quer, y: y + (gitter ? 30 : 50), breite: br + 60, h: (gitter ? 60 : 100) + 60, s: s1 });
      if (q0 === null) return; if (wand) rinne({ r: L, a: Math.min(q0 + s * halb, rand), e: Math.max(q0 + s * halb, rand), m: q.quer });
      if (!gitter) { const nachbar = [i > 0, i < l.length - 1], [h, v] = L === 'x' ? ['x', 'z'] : ['z', 'x'], offen = [h + (s > 0 ? '-' : '+'), ...(wand ? [h + (s > 0 ? '+' : '-')] : []), ...(nachbar[0] ? [v + '-'] : []), ...(nachbar[1] ? [v + '+'] : [])]; kreuzung(b, g, { x: L === 'x' ? q0 : q.quer, z: L === 'x' ? q.quer : q0, y, bx: br, bz: br, offen, farbe }); }
      if (i) rinne({ r: L === 'x' ? 'z' : 'x', a: enden[i - 1] + (gitter ? -halb : halb), e: q.quer + (gitter ? halb : -halb), m: q0, ...(gitter ? { y: y + hub } : {}) }); }); }
  const zSpur = v => o.mitte + v - br / 2;
  // Spuren verteilen: kurze Wege nah an der Seite der Racks; bei gemeinsamem Ziel an der Wand oder vollem Kanal die weitesten zuerst nach außen und nach unten
  const boden = gitter ? 4 : 2.5, weite = k => { const q = reihen[k.von.i], { s, q0 } = seiten[q.L], a = q.laengs(k.von.u); if (!k.nach) return Math.abs(q.wand - a); const z = reihen[k.nach.i], c = z.laengs(k.nach.u); return z === q ? Math.abs(a - c) : Math.abs(q0 - a) + Math.abs(q.quer - z.quer) + Math.abs(q0 - c); }, gut = kabel.filter(k => { const q = reihen[k.von.i], z = k.nach && reihen[k.nach.i]; return q && (!k.nach || (z && z.L === q.L && (z === q || seiten[q.L].q0 !== null))); });
  const anWand = gut.every(k => !k.nach) || summe(gut.map(k => k.d + LUFT)) > br - 24; gut.sort((a, c) => (anWand ? weite(c) - weite(a) : weite(a) - weite(c)));
  // Liegen dicke Kupferkabel und Glasfaser in derselben Rinne, bekommt jede Art ihren Bereich
  const arten = i => [k => k.d > 8, k => k.d <= 8].every(f => gut.some(k => f(k) && [k.von.i, k.nach?.i].includes(i))), zone = (k, i = k.von.i) => (arten(i) ? (k.d > 8 ? [0, 0.6] : [0.6, 1]) : [0, 1]);
  for (const k of gut) { const q = reihen[k.von.i], { s, q0 } = seiten[q.L], a = q.laengs(k.von.u); if (!k.nach) { k.s1 = q.spuren.nimm(a, q.wand, k.d, { wand: true, fern: anWand, zone: zone(k) }); k.richtung = Math.sign(q.wand - a) * q.plus; continue; } const z = reihen[k.nach.i], c = z.laengs(k.nach.u); if (z === q) { k.s1 = k.s2 = q.spuren.nimm(a, c, k.d, { fern: anWand, zone: zone(k) }); k.richtung = Math.sign(c - a) * q.plus; k.richtung2 = -k.richtung; continue; }
    const zo = zone(k), zp = zone(k, k.nach.i), gleich = zo[0] === zp[0]; if (gleich) [k.s1, k.s2] = q.spuren.nimm(a, q0 + s * br / 2, k.d, { fern: anWand, zone: zo, mit: [z.spuren, c, q0 + s * br / 2] }); else { k.s1 = q.spuren.nimm(a, q0 + s * br / 2, k.d, { fern: anWand, zone: zo }); k.s2 = z.spuren.nimm(c, q0 + s * br / 2, k.d, { fern: anWand, zone: zp }); } k.richtung = s * q.plus; k.richtung2 = s * z.plus; }
  const dicke = max([0, ...gut.map(k => k.d)]), hoch = l => y + boden + dicke / 2 + l.lage * (dicke + LUFT), lagen = max([0, ...gut.flatMap(k => [k.s1.lage, k.s2?.lage || 0])]) + 1, yq = y + boden + dicke / 2 + lagen * (dicke + LUFT) + 7;
  // Quertrasse: Kabel kommen von unten hinein, deshalb die kurzen Strecken unten
  // Bei zwei Reihen liegen die Kabel in den Ecken wie Schalen ineinander: innen in der Reihe heißt innen in der Quertrasse. Bei mehr Reihen wechseln sie die Richtung in einer eigenen Lage
  const zweiReihen = L => reihen.filter(q => q?.L === L).length === 2, spanne = k => Math.abs(reihen[k.von.i].quer - reihen[k.nach.i].quer);
  for (const k of gut.filter(k => k.nach && k.nach.i !== k.von.i).sort((a, c) => (zweiReihen(reihen[a.von.i].L) ? c.s1.v - a.s1.v : spanne(a) - spanne(c)))) { const q = reihen[k.von.i], z = reihen[k.nach.i], zwei = zweiReihen(q.L); k.sq = seiten[q.L].quer.nimm(q.queren(zSpur(k.s1.v)), z.queren(zSpur(k.s2.v)), k.d, { vonUnten: true, fern: zwei && seiten[q.L].s < 0 }); }
  // Feste Ausgänge übereinander (gleiches x): das vordere Kabel bekommt die vordere Spur
  const saeulen = new Map(); for (const k of gut) if (k.von.fest) { const key = k.von.i + '|' + Math.round(k.von.u); if (!saeulen.has(key)) saeulen.set(key, []); saeulen.get(key).push(k); } for (const l of saeulen.values()) { const sp = l.map(k => k.s1).sort((a, c) => c.v - a.v || c.lage - a.lage); l.sort((a, c) => c.von.fest.p[2] - a.von.fest.p[2]).forEach((k, i) => (k.s1 = sp[i])); }
  // Jedem Kabel ein Ende am Rack geben: nach Richtung und Spur sortiert, damit sich im Schacht nichts kreuzt
  const amRack = new Map(); for (const k of gut) for (const [e, r, sp] of [[k.von, k.richtung, k.s1], ...(k.nach ? [[k.nach, k.richtung2, k.s2]] : [])]) { if (!amRack.has(e.rack)) amRack.set(e.rack, []); amRack.get(e.rack).push({ k, r, v: sp.v, e }); }
  for (const [rack, l0] of amRack) { l0.sort((a, c) => a.r - c.r || a.v - c.v); const frei = [...rack], l = []; for (let i = 0; i < l0.length;) { const n = Math.max(1, rack.filter(x => x.spalte !== undefined && x.spalte === rack[i]?.spalte).length); l.push(...l0.slice(i, i + n).sort((a, c) => (a.e.einstieg === vonOben ? c.v - a.v : a.v - c.v))); i += n; } for (const x of l) { const i = x.e.fest ? frei.indexOf(x.e.fest) : 0; x.k[x.e === x.k.von ? 'ausgang' : 'eingang'] = frei.splice(Math.max(0, i), 1)[0]; } }
  let zahl = 0; for (const k of gut) { const q = reihen[k.von.i], { q0 } = seiten[q.L], P = (R, a, c, h) => (R.L === 'x' ? [a, h, c] : [c, h, a]), halbweg = (R, e, aus, sp, r) => { const l = e.einstieg(aus, { lage: zSpur(sp.v), yv: yq }).map(([u, h, z]) => { const [X, Z] = imRaum(R.r, e.mitte + u, z); return [X, h, Z]; }), u = R.laengs(e.mitte + aus.p[0]), c = R.queren(zSpur(sp.v)); return [...l, P(R, u, c, hoch(sp)), P(R, u + r * R.plus * 40, c, hoch(sp))]; };
    if (!k.ausgang || (k.nach && !k.eingang)) continue; zahl++; const eins = halbweg(q, k.von, k.ausgang, k.s1, k.richtung), c1 = q.queren(zSpur(k.s1.v)); let p; if (!k.nach) p = [...eins, P(q, q.wand, c1, hoch(k.s1))]; else { const z = reihen[k.nach.i], zwei = halbweg(z, k.nach, k.eingang, k.s2, k.richtung2).reverse(); if (z === q) p = [...eins, ...zwei]; else { const c2 = z.queren(zSpur(k.s2.v)), aq = q0 - br / 2 + k.sq.v, hq = yq + hub + k.sq.lage * (dicke + LUFT + 2), r = Math.sign(c2 - c1), ecke = (c, h, d) => (zweiReihen(q.L) && !hub ? [P(q, aq, c, h), P(q, aq, c + d * 130, h), P(q, aq, c + d * 185, hq)] : [P(q, aq, c, h), P(q, aq, c, hq)]); p = [...eins, ...ecke(c1, hoch(k.s1), r), ...ecke(c2, hoch(k.s2), -r).reverse(), ...zwei]; } }
    b.kabel(k.name, k.stoff, k.d, p, { ecke: zweiReihen(q.L) ? Math.max(60, k.d * 4) : Math.max(26, k.d * 3), fein: 3, seiten: 6, in: g }); }
  return { g, zahl, seite: seiten.x?.s || seiten.z?.s || o.seite, offen: kabel.length - zahl };
}
/** Ende der Reihen, an dem die Rinnen im Boden zur Wand laufen: gegenüber der Hauptleitung des Kaltwassers */
export const flurSeite = rohre => -(rohre?.kreuz[0]?.s || -1);
/** Grundflächen der Rinnen im Doppelboden zwischen Reihe und Wand, damit die Stützen ausweichen: [x0, x1, z0, z1] */
export function rinnenFlaechen(plan, w, rohre) {
  if (w.verkabelung !== 'ja') return []; const f = flurLage(w), s = flurSeite(rohre), RB = +w.raumbreite / 2, RT = +w.raumtiefe / 2, aus = [], ohne = !w.trasse || w.trasse === 'ohne', kopf = {};
  for (const r of plan) { if (!r.plaetze.some(istRack)) continue; const L = r.r % 2 ? 'z' : 'x', k = L === 'x' ? 0 : 1, { len } = masseReihe(r, w), e = [imRaum(r, -len / 2, 0)[k], imRaum(r, len / 2, 0)[k]], a = s > 0 ? max(e) : min(e), wand = s * (k ? RT : RB); (kopf[L] ||= []).push([a, imRaum(r, 0, f.daten)[1 - k]]);
    for (const [m, br] of [...(w.stromtrasse === 'ja' ? [] : [[f.strom, f.stromBreite]]), [f.daten, f.datenBreite]]) { const c = imRaum(r, 0, m)[1 - k], q = [Math.min(a, wand), Math.max(a, wand), c - br / 2, c + br / 2]; aus.push(L === 'x' ? q : [q[2], q[3], q[0], q[1]]); } }
  if (ohne) for (const [L, l] of Object.entries(kopf)) { if (l.length < 2) continue; const c = s > 0 ? max(l.map(q => q[0])) + 260 + f.datenBreite / 2 : min(l.map(q => q[0])) - 260 - f.datenBreite / 2, q = [c - f.datenBreite / 2, c + f.datenBreite / 2, min(l.map(x => x[1])), max(l.map(x => x[1]))]; aus.push(L === 'x' ? q : [q[2], q[3], q[0], q[1]]); } return aus;
}
/** Brandschott in der Wand rund um eine Trasse */
function wandschott(b, g, { L, a, quer, y, breite, h, s }) { const [a0, a1] = [a - s * 14, a + s * 1].sort((p, q) => p - q), o = { r: 6, achse: L, in: g, still: true }; if (L === 'x') b.kasten('Brandschott', 'pulver:#C9BFA8', a0, a1, y - h / 2, y + h / 2, quer - breite / 2, quer + breite / 2, o); else b.kasten('Brandschott', 'pulver:#C9BFA8', quer - breite / 2, quer + breite / 2, y - h / 2, y + h / 2, a0, a1, o); }
/** Kabel aus dem Rack von oben in eine Rinne im Boden: über die Seitenwand der Rinne hinweg, dann nach unten in die Spur. aus.p = Kabelende am Rack. Von hintereinander liegenden Kabeln bleibt das unten, das die anderen kreuzt */
export const vonOben = (aus, { lage, yv }) => { const [x, y0, z] = aus.p, r = lage > z ? aus.zeilen - 1 - aus.reihe : aus.reihe, h = yv + r * (aus.d + 0.6); return [[x, y0, z], [x, h, z], [x, h, lage]]; };
/** Kabel von einer CEE-Kupplung über die Seitenwand in die Rinne oder Trasse. wand = z der Seitenwand, hoch = ihre Oberkante, s = Richtung ins Innere */
export const ueberWand = (aus, { lage, yv }, { wand, hoch, s = 1, quer = 0 }) => { const [x, y0, z] = aus.p, d = aus.d, xk = x + quer, innen = Math.abs(lage - wand) > 34 ? wand + s * 30 : lage, ho = hoch + 3 + d / 2; return [[x, y0, z], ...(quer ? [[xk, y0, z]] : []), [xk, ho, z], [xk, ho, innen], [xk, yv, innen], ...(Math.abs(lage - innen) > 1 ? [[xk, yv, lage]] : [])]; };
export { DM, KABEL, einlauf };
