/* IS-1 Rack: gewählte Werte → Schrank mit Unterbau, Kabelführung, Einbauten. Türen, Wände, Dach und Sockel sind frei kombiniert,
   die Schrankart (art) legt fest, was dazugehört: Bodenblech, Schutzart, Lüfter, Abteile */
import { Bau, lageVon, anwenden } from './kern.js';
import { schrank } from './is1.js';
import { mass, N } from './masse.js';
import { TECHNIK, geraet } from './technik.js';
import { belegung, einbauAngaben, nameVon, HE_JE_FACH } from './belegung.js';
import { verkabeln, DM, KABEL } from './verkabelung.js';
import { systemtraeger, kanal, auslass, einlauf } from './trassen.js';
import { titanus, rms } from './geraete.js';
import { luftPfeile } from './luft.js';
import { TEILE as EINBAUTEILE, kabelrinne, kabelmanager, schottung, schottBlech, bodenmodul, pduSenkrecht } from './einbau.js';
import { PDU_ARTEN } from './pdu-arten.js';
import { ceePaar, CEE_LAENGE } from './pdu.js';

const TEILE = { ...EINBAUTEILE, titanus: (b, g, { he }) => titanus(b, g, { he }), rms: (b, g) => { rms(b, g, '842'); return 1; } };
/** Türwert (Ziffer der Artikelnummer) → Bauart und Flügelzahl */
const TUER = { loch: ['loch', 0], glas: ['glas', 0], zu: ['zu', 0], loch2: ['loch', 1], glas2: ['glas', 1], zu2: ['zu', 1], wand: ['wand', 0], ohne: ['ohne', 0] };
export { HE_JE_FACH };
/** Rack in eine Gruppe bauen. grob: vereinfachte Kabel für die Fernansicht · imRaum: Teil eines Raums, Trassen und Bodenöffnung kommen von dort · oben: Lage der Datentrasse über dem Rack (trassenLage) · strom: Trasse über dem Rack · flur: Kabelwege im Doppelboden (flurLage)
    stamm: Zahl der Glasfaser-Stammkabel, die der Raum an diesem Rack braucht · ansaug: Rohr der Brandfrüherkennung { y, z }. Rückgabe: Maße und Ebenen aus schrank(), dazu ausgaenge: Kabelenden, an denen der Raum weiterverlegt */
export function rackIn(b, ziel, w, { grob = false, imRaum = grob, oben = null, strom = null, flur = null, ansaug = null, stamm, oeffnungV, oeffnungH } = {}) {
  const B = +w.breite, T = +w.tiefe, H = +w.hoehe, sockel = (w.sockel || '0').split('-'), k = { colo2: 2, colo3: 3 }[w.art] || 1, ip = w.art === 'ip54', [vorn, gV] = TUER[w.vorn], [hinten, gH] = TUER[w.hinten];
  const o = { B, H, T, farbe: w.farbe, vorn, hinten, geteiltV: !!gV, geteiltH: !!gH, seiten: w.seiten !== 'nein', sockel: +sockel[0], sockelLuft: sockel[1] !== 'zu', luefter: w.dach === 'zu' ? 0 : (+w.luefter || 0) * 2 + (w.art === 'netzluft' ? 2 : 0), dachZu: w.dach === 'zu', wand54: ip, faecher: k, kanal: k > 1 ? KANAL(B) : null, heJeFach: k > 1 ? Array(k).fill(HE_JE_FACH[k][B][H]) : null, griff: !w.schloss || w.schloss === 'griff' ? 'standard' : w.schloss, rollen: w.stand === 'rollen' && w.sockel === '0', gestell: !!flur, traeger: !!(oben || strom || (!imRaum && w.trasse && w.trasse !== 'ohne' && w.dach === 'zwei')), bodenblech: ip || k > 1, rahmenVorn: w.kabel === 'manager' || (k > 1 && B === 600 && T === 1200) ? 162 : undefined, oeffnungV, oeffnungH, dachLoecher: ansaug ? ansaug.loecher : undefined /* Rangierraum vor der Ebene (Katalog S. 21 und 34) */ };
  const s = schrank(b, o, 0, ziel), { g, D, G, C, BH, p, y0, stoff } = s, F = s.F, e0 = s.ebenen[0], yi = y0 + p;
  // Neben einem Schottset ist das Bodenmodul 400 mm kürzer, vorn liegt der Schottboden (Katalog S. 27 und 30)
  const schott = w.schottung === 'ja', yb = yi - mass('ein', 'bodenLage'); if (w.boden && w.boden !== 'ohne' && !o.bodenblech) bodenmodul(b, g, { D, G: G - (schott ? 400 : 0), zh: -G / 2, oben: yb, mit: w.boden === 'kabel' });
  if (k > 1) coloAusbau(b, g, s, { B, T, k });
  if (schott) { const quer = B > 600; schottBlech(b, g, { D, x: e0.x, vorn: G / 2, oben: yb, yo: yi + BH, zf: e0.zv + (quer ? mass('is1', 'traverseVor') : 0), quer }); }
  if (schott) schottung(b, g, { D, y: yi, h: BH, z: e0.zv, zVorn: F / 2, x: e0.x, stoff, manager: w.kabel === 'manager' ? (B === 700 ? [-1] : [-1, 1]) : [] });
  if (w.kabel === 'manager') for (const q of B === 700 ? [-1] : [-1, 1]) kabelmanager(b, g, { x: q * (D / 2 - 48.5), y: yi, z: e0.zv, h: BH, he: { 1200: 25, 2000: 41, 2200: 45 }[H] || 41, stoff });
  if (w.kabel === 'rinne') for (const q of [-1, 1]) kabelrinne(b, g, { x: q * (D / 2 - 51), y: yi, z: -F / 2 + p + 4, h: BH, stoff });
  // Lange PDUs rücken von der Seite mit der Einspeisung weg, damit die Zuleitung Platz für ihren Bogen hat
  // Die PDU steht mit der Einspeisung dort, wo die Zuleitung den Schrank verlässt: unten am offenen Boden, sonst oben
  const offen = k === 1 && !ip && w.boden !== 'zu' && (!imRaum || !!flur), pdus = []; if (+w.pdus && k === 1) { const a = PDU_ARTEN[w.pduart], kopf = !strom && offen ? 'unten' : 'oben', eng = B < 800; for (let i = 0; i < +w.pdus; i++) { const q = i ? 1 : -1;
    const pg = pduSenkrecht(b, g, { x: q * (eng ? D / 2 - 36 : (D / 2 + 254) / 2), y: yi + (kopf === 'unten' ? Math.min(BH - a.L - 5, Math.max((BH - a.L) / 2, 190)) : strom ? Math.max(10, Math.min((BH - a.L) / 2, BH - a.L - 190)) : Math.max(10, (BH - a.L) / 2)), z: eng ? Math.min(e0.zh - 64, -F / 2 + 95) : e0.zh + 14, kopf, art: { ...a, farbe: w.pdufarbe || a.farbe, leitung: null } }), m = lageVon(pg); pdus.push({ dosen: pg.dosen.map(([x, art, gruppe, phase]) => Object.assign(anwenden(m, [x, 0, 1]), { art, gruppe, phase })), ende: anwenden(m, [a.L + 20, 0, -26]), kopf }); } }
  const plan = belegung(w, s.ebenen.map(e => e.n)); b.plan = plan; const trasse = imRaum ? null : trasseUeberRack(b, g, s, w), ausgaenge = einsetzen(b, g, s, w, plan, { pdus, trasse, grob, oben, strom, flur, ansaug, stamm, offen, gross: PDU_ARTEN[w.pduart]?.eingang.endsWith('gross') }) || []; return { ...s, vorn, gV, sockel: +sockel[0], ausgaenge };
}
export function rackBauen(w) {
  const b = new Bau('IS-1 Rack'), s = rackIn(b, b.wurzel, w), { C, F, y0, vorn, gV } = s, B = +w.breite, T = +w.tiefe, H = +w.hoehe, k = s.ebenen.length;
  b.masse = { breite: B, hoehe: H + s.sockel, tiefe: T };
  const gy = y0 + s.A / 2 + (k === 2 ? -s.A / 4 : 0), zu = vorn !== 'ohne' && vorn !== 'wand';
  b.ansichten = [{ id: 'hero', name: 'Perspektive', richtung: [-0.6, 0.2, 1.4] }, { id: 'offen', name: 'Innenraum', richtung: [-0.52, 0.2, 1.3], offen: true }, { id: 'hinten', name: 'Rückseite', richtung: [0.62, 0.22, -1.4] }, { id: 'hintenoffen', name: 'Rückseite offen', richtung: [0.5, 0.2, -1.4], offen: true }, ...(zu ? [{ id: 'griff', name: 'Griff', richtung: [-0.35, 0.12, 1], ziel: [(gV ? 24 : -C / 2 + 26), gy, F / 2], groesse: 260 }] : []), { id: 'ebene', name: '19-Zoll-Ebene', richtung: [-0.35, 0.2, 1], ziel: [B / 2 - 130, y0 + 170, F / 2 - 90], groesse: 330, offen: true }, { id: 'dach', name: 'Dach', richtung: [-0.5, 1.3, 1], ziel: [0, s.oben, 0], groesse: B * 1.1 }];
  return b;
}
/** Belegung in die Ebenen setzen: Technik als gemeinsame Bausteine, SCHÄFER-Einbauten als Bauteile; danach auf Wunsch verkabeln. grob: einfachere Kabel (Raumansicht). Rückgabe: Kabelenden für den Raum */
export function einsetzen(b, g, s, w, plan, { pdus = [], trasse = null, grob = false, oben = null, strom = null, flur = null, ansaug = null, stamm, offen = false, gross = false } = {}) {
  const HE = N.he, je = s.ebenen.map(() => ({ geraete: [], panels: [] }));
  plan.plaetze.forEach((p, i) => { const e = s.ebenen[p.feld], y = e.y + p.unten * HE; if (TECHNIK[p.id]) { je[p.feld].geraete.push(geraet(b, e.gruppe, p.id, [e.x, y, e.zv])); return; }
    const q = b.gruppe('Einbau', [e.x, y, e.zv], { in: e.gruppe }), t = einbauAngaben(p.id, w, e.zv - e.zh); TEILE[t.art](b, q, { stoff: s.stoff, abstand: e.zv - e.zh, id: `e${i}`, ...t, art: t.variante }); if (p.id === 'xr') je[p.feld].panels.push([y + p.hoehe * HE / 2, e.zv, { stahl1: 73, stahl2: 113, chrom75: 77, chrom110: 112 }[w.rangierart] || 58]); });
  for (const id of plan.kein) if (!TECHNIK[id] && (id !== 'x0' || !je.some(q => q.geraete.length))) b.hinweise.push(`${nameVon(id)}: kein Platz mehr`);
  if (w.luft === 'ja' && s.ebenen.length === 1) luftPfeile(b, g, { T: +w.tiefe, y0: s.y0, H: s.A });
  if (ansaug) for (const p of plan.plaetze) if (p.id === 'xt') { const e = s.ebenen[p.feld], y = e.y + (p.unten + 0.5) * HE; const zr = Math.min(ansaug.z, e.zv - 690); // hinter den Switches nach oben
    b.rohr('Ansaugrohr', 'kunststoff:#C8372D', 25, [[e.x, y, e.zv - mass('sicher', p.hoehe === 2 ? 'titanus2' : 'titanus')[2] - 2], [e.x, y, zr], [e.x, ansaug.y, zr], ...(zr < ansaug.z ? [[e.x, ansaug.y, ansaug.z]] : [])], { ecke: 30, in: g, still: true }); b.zylinder('Dachdurchführung', 'gummi', 42, 6, [e.x, ansaug.dach, zr], 'y', { in: g, still: true }); }
  if (w.verkabelung !== 'ja') return []; const { D, F, G } = s, einzeln = s.ebenen.length === 1, tief = flur?.tief || 0, zu = einzeln && offen, zk = -G / 2 + 70, lage = oben || trasse, dach = s.oben + mass('is1', 'dach') + 9, fein = grob ? 2 : 6, seiten = grob ? 6 : 10;
  const glas = lage && einzeln ? { art: 'oben', x: lage.x, z: lage.zk, y: dach } : zu ? { art: 'unten', x: -(D / 2 - 118), z: Math.min(zk + 30, -F / 2 + 130), y: tief ? 0 : 3 } : null, kupfer = zu ? { art: 'unten', y: tief ? 0 : 3 } : null, usv = einzeln ? (strom ? { y: dach + 20, z: strom.z } : zu ? { y: tief ? 0 : 3 } : null) : null, aus = [];
  s.ebenen.forEach((e, i) => { if (!je[i].geraete.length) return; const z = b.kabelzahl = verkabeln(b, e.gruppe, { ...je[i], ebene: e, D, F, dosen: pdus.map(p => p.dosen), hinten: -F / 2 + (w.kabel === 'rinne' ? 82 : 14), innenTuer: -F / 2 + 14, tor: w.boden === 'kabel' ? [zk - 32, Math.min(zk + 32, e.zh - 10)] : null, rinneInnen: w.kabel === 'rinne' ? D / 2 - 105 : undefined, grob, glas, kupfer, usv, stamm, rinne: flur ? flur.daten + flur.datenBreite / 2 - 20 : undefined }); aus.push(...z.ausgaenge); });
  // Kabeltrasse am einzelnen Rack: Stammkabel durch den Schacht in den Kanal bis zu seinem Ende
  if (trasse) { const l = aus.filter(a => a.art === 'glas').sort((a, c) => c.spalte - a.spalte || a.reihe - c.reihe), T = DM.stammGlas + 0.8, je = Math.max(1, Math.floor((trasse.breite - 30) / T)), lagen = Math.ceil(l.length / je), y0 = trasse.y + 2.5 + DM.stammGlas / 2; l.forEach((p, i) => { const v = trasse.zw + 21 + (i % je) * T, y = y0 + Math.floor(i / je) * T; b.kabel('Stammkabel', p.stoff, p.d, [p.p, ...einlauf({ x: p.p[0], z: p.p[2], reihe: p.reihe, d: p.d }, { zw: trasse.zw, y: trasse.y, lage: v, yv: y0 + lagen * T + 5 }), [p.p[0], y, v], [trasse.bis, y, v]], { ecke: 30, fein, seiten, in: g }); }); }
  const klein = je[0].geraete.find(q => q.id === 'ua'), kabel = (n, i, d, p, ecke = 42) => b.kabel(n, KABEL[i ? 'b' : 'a'], d, p, { ecke, fein, seiten, in: g }), eng = D < 600;
  // Dachausbruch mit Tülle für Leitungen, die nicht durch die Bürstenleiste laufen
  const tuelle = (x, z, d) => b.dreh('Dachdurchführung', 'gummi', [[d + 24, 3], [d + 12, 5]], [x, dach - 8, z], 'y', { in: g, still: true }); for (const a of aus) if (a.art === 'usv' && strom) tuelle(a.p[0], a.p[2], a.d);
  /** Zuleitung A oder B ab der PDU (oder der kleinen USV) nach draußen: hoch in die CEE-Kupplung an der Stromtrasse, sonst nach unten zur Kupplung im Doppelboden (Anschlussleitung 3 m, Power-Katalog S. 22) */
  const nachDraussen = (i, weg) => { const q = i ? 1 : -1, d = gross && weg.length < 3 ? 17 : 13, [x, y, z] = weg.at(-1), melden = p => aus.push({ art: 'strom', feed: i, p, d, stoff: KABEL[i ? 'b' : 'a'], q });
    if (strom) { const xd = q * (s.C < 690 ? 70 : s.C / 2 - 112), yk = strom.y + 154 - CEE_LAENGE, p = [xd, yk, strom.z]; kabel('PDU-Zuleitung', i, d, [...weg, [x, Math.max(s.oben - 190, y + 24), z], [xd, Math.max(s.oben - 90, y + 52), strom.z], p]); tuelle(xd, strom.z, d); melden(ceePaar(b, g, { gross: d > 13, p })); return; }
    if (!zu) return; const xd = q * (w.boden === 'kabel' ? D / 2 - 66 : D / 2 - 9 - d / 2), zd = w.boden === 'kabel' ? zk : s.ebenen[0].zh + (D < 700 ? -26 : 52); if (!tief) { kabel('PDU-Zuleitung', i, d, [...weg, [x, y - 40, z], [xd, y - 100, zd], [xd, 3, zd]]); return; }
    const yb = 46 - tief + (eng && i ? 82 : 0), p = [xd - q * 46, yb, flur.kupplung]; kabel('PDU-Zuleitung', i, d, [...weg, [x, y - 40, z], [xd, y - 100, zd], [xd, 8, zd], [xd, -32, flur.kupplung], [xd, yb, flur.kupplung], p]); melden(ceePaar(b, g, { gross: d > 13, p, achse: q > 0 ? '-x' : 'x' })); };
  pdus.forEach((p, i) => { if (p.fest) return; /* Zuleitung liegt schon: Micro und Mini DC, Filialschrank */ if (i || !klein) { nachDraussen(i, [p.ende]); return; } // Kleine USV im Rack: PDU A hängt am USV-Ausgang, die Netzleitung der USV geht nach draußen
    const [x, y, z] = p.ende, [ux, uy, uz] = klein.aus[0], [ex, ey, ez] = klein.ein[0], zz = Math.min(z, uz, s.ebenen[0].zh + 22, ...aus.filter(a => a.art === 'kupfer' && Math.abs(a.p[0]) < 60).map(a => a.hinten + 14)) - 34, r = p.kopf === 'unten' ? -1 : 1, xs = -(D / 2 - 16); kabel('USV-Ausgang', 0, 13, /* neben der PDU, nicht durch sie hindurch */ [[x, y, z], [x, y + r * 46, z], [xs, y + r * 46, z - 40], [xs, uy, z - 40], [xs, uy, zz], [ux, uy, zz], [ux, uy, uz]], 26);
    nachDraussen(0, [[ex, ey, ez], [ex, ey, zz - 14.5], [-(D / 2 - 60), ey, zz - 14.5]].concat(strom ? [[-(D / 2 - 60), ey + 60, zz - 14.5]] : [])); }); return aus;
}
/** Kabeltrasse quer über dem Rack auf zwei Systemträgern, mit Seitenauslass über der Kabeleinführung im Dach. Rückgabe: Lage der Trasse */
function trasseUeberRack(b, g, s, w) {
  if (!w.trasse || w.trasse === 'ohne' || w.dach !== 'zwei') return null; const breite = +w.trassenbreite || 220, farbe = w.trasse, I = n => mass('is1', n), yd = s.oben + I('dach'), l = s.F - 2 * I('lochlinie'), ex = s.C / 2 - I('lochlinie'), ziel = b.gruppe('Kabeltrasse', [0, 0, 0], { in: g }); ziel.beiwerk = true;
  let y = 0; for (const x of [-ex, ex]) y = systemtraeger(b, ziel, { x, y: yd, l }); const zb = -(s.F / 2 + I('tuerVor')) + 94.75, zw = zb + SCHACHTLAGE, a = -s.C / 2 - 110, bis = s.C / 2 + 110; kanal(b, ziel, { a, e: bis, m: zw + breite / 2, y, breite, farbe });
  const x = schachtX(s.C, w.kabel === 'rinne'); auslass(b, ziel, { x, zw, y, s: -1, farbe, yu: yd + 10 }); return { x, y, yd, zb, zw, zk: zw - 9, breite, bis };
}
/** Abstand der Trassenwand von der Mitte der Kabeleinführung im Dach: der Schacht steht genau über der Öffnung */
export const SCHACHTLAGE = 47;
/** Mitte des Schachts: über der linken Hälfte der Öffnung, in schmalen Schränken und mit Kabelrinnen rechts, weil links das Kabelbündel liegt */
export const schachtX = (C, rinne = false) => (C < 690 || rinne ? 106 : C < 790 ? 148 : -(C / 2 - 168));
const KANAL = B => [B >= 800 ? 96 : 60, 58];   // Breite und Tiefe eines Kabelkanals
/** Colocation: seitliche Luftschottung je Abteil (ab Breite 800) und getrennte Kabelkanäle mit Trennsteg von unten in jedes höhere Abteil */
function coloAusbau(b, g, s, { B, k }) {
  const { D, F, p, y0, BH, teilung } = s, grenzen = s.ebenen.map((e, i) => [i ? y0 + teilung.trenn[i - 1] + teilung.schicht / 2 + 1 : y0 + p + 1, i < k - 1 ? y0 + teilung.trenn[i] - teilung.schicht / 2 - 1 : y0 + p + BH - 1]);
  if (B >= 800) s.ebenen.forEach((e, i) => { const [a, c] = grenzen[i]; for (const q of [-1, 1]) { const x0 = q > 0 ? 254 : -D / 2 + 1; b.wanne('Luftschottung', 'zink', { o: [x0, a, e.zv - 0.9], b: D / 2 - 255, h: c - a, t: 1, r: 1, kanten: { [q > 0 ? 'rechts' : 'links']: [18] }, in: g }); } });
  const [bk, tk] = KANAL(B), z1 = -F / 2 + p + 10; for (let i = 1; i < k; i++) { const q = i === 1 ? -1 : 1, h = teilung.trenn[i - 1] - p + teilung.schicht / 2 - 2, x0 = q > 0 ? D / 2 - bk - 10 : -D / 2 + 10, k2 = b.gruppe('Kabelkanal', [x0, y0 + p + 1, z1 + tk], { in: g });
    b.wanne('Kabelkanal', 'zink', { b: bk, h, t: 1, r: 1, kanten: { links: [tk], rechts: [tk] }, in: k2 }); b.kasten('Trennsteg', 'zink', bk * 0.45, bk * 0.45 + 1, 0, h, -tk, -1.1, { in: k2 }); }
}
