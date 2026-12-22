/* IS-1 Rack: gewählte Werte → Schrank mit Unterbau, Kabelführung, Einbauten. Türen, Wände, Dach und Sockel sind frei kombiniert,
   die Schrankart (art) legt fest, was dazugehört: Bodenblech, Schutzart, Lüfter, Abteile */
import { Bau, lageVon, anwenden } from './kern.js';
import { schrank } from './is1.js';
import { mass, N } from './masse.js';
import { TECHNIK, geraet } from './technik.js';
import { belegung, einbauAngaben, nameVon, HE_JE_FACH } from './belegung.js';
import { verkabeln, KABEL } from './verkabelung.js';
import { systemtraeger, kanal, auslass, endkappe } from './trassen.js';
import { titanus, rms } from './geraete.js';
import { luftPfeile } from './luft.js';
import { TEILE as EINBAUTEILE, kabelrinne, kabelmanager, schottung, bodenmodul, pduSenkrecht } from './einbau.js';
import { PDU_ARTEN } from './pdu-arten.js';
import { ceePaar, CEE_LAENGE } from './pdu.js';

const TEILE = { ...EINBAUTEILE, titanus: (b, g, { he }) => titanus(b, g, { he }), rms: (b, g) => { rms(b, g, '842'); return 1; } };
/** Türwert (Ziffer der Artikelnummer) → Bauart und Flügelzahl */
const TUER = { loch: ['loch', 0], glas: ['glas', 0], zu: ['zu', 0], loch2: ['loch', 1], glas2: ['glas', 1], zu2: ['zu', 1], wand: ['wand', 0], ohne: ['ohne', 0] };
export { HE_JE_FACH };
/** Rack in eine Gruppe bauen. grob: vereinfachte Kabel für die Raumansicht, ausgang: Weg der Stammkabel nach draußen, strom: Trasse über dem Rack, flur: Kabelwege im Doppelboden { tief, strom, daten }, ansaug: Rohr der Brandfrüherkennung { y, z }. Rückgabe: Maße und Ebenen aus schrank() */
export function rackIn(b, ziel, w, { grob = false, ausgang = null, strom = null, flur = null, ansaug = null } = {}) {
  const B = +w.breite, T = +w.tiefe, H = +w.hoehe, sockel = (w.sockel || '0').split('-'), k = { colo2: 2, colo3: 3 }[w.art] || 1, ip = w.art === 'ip54', [vorn, gV] = TUER[w.vorn], [hinten, gH] = TUER[w.hinten];
  const o = { B, H, T, farbe: w.farbe, vorn, hinten, geteiltV: !!gV, geteiltH: !!gH, seiten: w.seiten !== 'nein', sockel: +sockel[0], sockelLuft: sockel[1] !== 'zu', luefter: w.dach === 'zu' ? 0 : (+w.luefter || 0) * 2 + (w.art === 'netzluft' ? 2 : 0), dachZu: w.dach === 'zu', wand54: ip, faecher: k, kanal: k > 1 ? KANAL(B) : null, heJeFach: k > 1 ? Array(k).fill(HE_JE_FACH[k][B][H]) : null, griff: !w.schloss || w.schloss === 'griff' ? 'standard' : w.schloss, rollen: w.stand === 'rollen' && w.sockel === '0', bodenblech: ip || k > 1, rahmenVorn: k > 1 && B === 600 && T === 1200 ? 162 : undefined };
  const s = schrank(b, o, 0, ziel), { g, D, G, C, BH, p, y0, stoff } = s, F = s.F, e0 = s.ebenen[0], yi = y0 + p;
  if (w.boden && w.boden !== 'ohne' && !o.bodenblech) bodenmodul(b, g, { D, G, y: yi - 14, mit: w.boden === 'kabel' });
  if (k > 1) coloAusbau(b, g, s, { B, T, k });
  if (w.schottung === 'ja') schottung(b, g, { D, y: yi, h: BH, z: e0.zv, zVorn: F / 2, x: e0.x, stoff, manager: w.kabel === 'manager' ? (B === 700 ? [-1] : [-1, 1]) : [] });
  if (w.kabel === 'manager') for (const q of B === 700 ? [-1] : [-1, 1]) kabelmanager(b, g, { x: q * (D / 2 - 47), y: yi, z: e0.zv, h: BH, he: { 1200: 25, 2000: 41, 2200: 45 }[H] || 41, stoff });
  if (w.kabel === 'rinne') for (const q of [-1, 1]) kabelrinne(b, g, { x: q * (D / 2 - 51), y: yi, z: -F / 2 + p + 4, h: BH, stoff });
  const pdus = []; if (+w.pdus && k === 1) { const a = PDU_ARTEN[w.pduart]; for (let i = 0; i < +w.pdus; i++) { const q = i ? 1 : -1, eng = B < 800; const pg = pduSenkrecht(b, g, { x: q * (eng ? D / 2 - 36 : (D / 2 + 254) / 2), y: yi + Math.max(10, (BH - a.L) / 2), z: eng ? e0.zh - 64 : e0.zh + 14, art: { ...a, farbe: w.pdufarbe || a.farbe, leitung: null } }), m = lageVon(pg); pdus.push({ dosen: pg.dosen.map(([x, art, gruppe, phase]) => Object.assign(anwenden(m, [x, 0, 1]), { art, gruppe, phase })), ende: anwenden(m, [a.L + 20, 0, -26]) }); } }
  const plan = belegung(w, s.ebenen.map(e => e.n)); b.plan = plan; const trasse = ausgang ? { aus: ausgang(s) } : trasseUeberRack(b, g, s, w); einsetzen(b, g, s, w, plan, { pdus, trasse, grob, strom, flur, ansaug, gross: PDU_ARTEN[w.pduart]?.eingang.endsWith('gross') }); return { ...s, vorn, gV, sockel: +sockel[0] };
}
export function rackBauen(w) {
  const b = new Bau('IS-1 Rack'), s = rackIn(b, b.wurzel, w), { C, F, y0, vorn, gV } = s, B = +w.breite, T = +w.tiefe, H = +w.hoehe, k = s.ebenen.length;
  b.masse = { breite: B, hoehe: H + s.sockel, tiefe: T };
  const gy = y0 + s.A / 2 + (k === 2 ? -s.A / 4 : 0), zu = vorn !== 'ohne' && vorn !== 'wand';
  b.ansichten = [{ id: 'hero', name: 'Perspektive', richtung: [-0.6, 0.2, 1.4] }, { id: 'offen', name: 'Innenraum', richtung: [-0.52, 0.2, 1.3], offen: true }, { id: 'hinten', name: 'Rückseite', richtung: [0.62, 0.22, -1.4] }, { id: 'hintenoffen', name: 'Rückseite offen', richtung: [0.5, 0.2, -1.4], offen: true }, ...(zu ? [{ id: 'griff', name: 'Griff', richtung: [-0.35, 0.12, 1], ziel: [(gV ? 24 : -C / 2 + 26), gy, F / 2], groesse: 260 }] : []), { id: 'ebene', name: '19-Zoll-Ebene', richtung: [-0.35, 0.2, 1], ziel: [B / 2 - 130, y0 + 170, F / 2 - 90], groesse: 330, offen: true }, { id: 'dach', name: 'Dach', richtung: [-0.5, 1.3, 1], ziel: [0, s.oben, 0], groesse: B * 1.1 }];
  return b;
}
/** Belegung in die Ebenen setzen: Technik als gemeinsame Bausteine, SCHÄFER-Einbauten als Bauteile; danach auf Wunsch verkabeln. grob: einfachere Kabel (Raumansicht) */
export function einsetzen(b, g, s, w, plan, { pdus = [], trasse = null, grob = false, strom = null, flur = null, ansaug = null, gross = false } = {}) {
  const HE = N.he, je = s.ebenen.map(() => ({ geraete: [], panels: [] }));
  plan.plaetze.forEach((p, i) => { const e = s.ebenen[p.feld], y = e.y + p.unten * HE; if (TECHNIK[p.id]) { je[p.feld].geraete.push(geraet(b, e.gruppe, p.id, [e.x, y, e.zv])); return; }
    const q = b.gruppe('Einbau', [e.x, y, e.zv], { in: e.gruppe }), t = einbauAngaben(p.id, w, e.zv - e.zh); TEILE[t.art](b, q, { stoff: s.stoff, abstand: e.zv - e.zh, id: `e${i}`, ...t, art: t.variante }); if (p.id === 'xr') je[p.feld].panels.push([y + p.hoehe * HE / 2, e.zv]); });
  for (const id of plan.kein) if (!TECHNIK[id] && (id !== 'x0' || !je.some(q => q.geraete.length))) b.hinweise.push(`${nameVon(id)}: kein Platz mehr`);
  if (w.luft === 'ja' && s.ebenen.length === 1) luftPfeile(b, g, { T: +w.tiefe, y0: s.y0, H: s.A });
  if (ansaug) for (const p of plan.plaetze) if (p.id === 'xt') { const e = s.ebenen[p.feld], y = e.y + (p.unten + 0.5) * HE; b.rohr('Ansaugrohr', 'kunststoff:#C8372D', 25, [[e.x + 150, y, e.zv - 302], [e.x + 150, y, ansaug.z], [e.x + 150, ansaug.y, ansaug.z]], { ecke: 30, in: g, still: true }); }
  if (w.verkabelung !== 'ja') return; const einzeln = s.ebenen.length === 1, { D, F, G, y0 } = s, unten = einzeln && w.boden !== 'zu' && w.art !== 'ip54' && (!grob || !!flur), tief = flur?.tief || 0, xk = -(D / 2 - 92), zk = -G / 2 + 70;
  const boden = unten ? { art: 'unten', x: xk, y: 3, z: zk } : null, aus = !einzeln ? null : trasse ? trasse.aus : boden, klein = je[0].geraete.find(q => q.id === 'ua'), feld = je[0].geraete.find(q => q.id === 'ug'), fein = grob ? 3 : 6, seiten = grob ? 5 : 9;
  // USV-Schaltfeld: dicke Leitungen in die Stromtrasse, sonst durch den offenen Schrankboden
  const ausUsv = !einzeln || !feld ? null : strom ? { art: 'oben', weg: (x, z, m, d) => [[x, s.oben - 200, z], [x - 30, s.oben - 40, strom.z - 30], [x - 30, strom.y + 70, strom.z - 10], [x - 30, strom.y + 124, strom.wand + 4], [x - 80, strom.y + 40, strom.wand + 60 + m * (d + 2)], [x - 220, strom.y + 5 + d / 2, strom.wand + 60 + m * (d + 2)]] } : unten ? { art: 'unten', weg: (x, z, m, d) => (tief ? [[x, 20, z], [x - 10, 40 - tief / 2, z + 40], [x - 20, d + 130 - tief, 0], [x - 60, d / 2 + 74 - tief, flur.strom - 40 + m * (d + 2)]] : [[x, 60, z], [x, 3, z]]) } : null;
  s.ebenen.forEach((e, i) => { if (je[i].geraete.length) b.kabelzahl = verkabeln(b, e.gruppe, { ...je[i], ebene: e, D, F, dosen: pdus.map(p => p.dosen), hinten: -F / 2 + 8, grob, aus, ausKupfer: grob && boden ? boden : null, ausUsv }); });
  if (tief && b.kabelzahl?.stamm && boden) for (let i = 0; i < 3; i++) b.kabel('Gebäudekabel im Boden', KABEL.stamm, 14, [[xk + i * 14, 6, zk], [xk + i * 14, 30 - tief / 2, zk + 10], [xk + i * 14, 175 - tief, zk + 160], [xk + i * 14, 165 - tief, flur.strom], [xk + i * 14 + 30, 82 - tief, flur.daten - 30 + i * 18], [xk + i * 14 + 150, 82 - tief, flur.daten - 30 + i * 18]], { fein, seiten, in: g });
  /** Zuleitung A oder B nach draußen: hoch in die CEE-Kupplung an der Stromtrasse, sonst an der Schrankseite nach unten zur Kupplung im Doppelboden (Anschlussleitung 3 m, Power-Katalog S. 24) */
  const nachDraussen = (i, [x, y, z], niedrig) => { const q = i ? 1 : -1, st = KABEL[i % 2 ? 'b' : 'a'], xs = q * (D / 2 - 14), d = gross && !niedrig ? 17 : 13, kabel = (n, p) => b.kabel(n, st, d, p, { fein, seiten, in: g });
    if (strom) { const eng = s.C < 690, xd = q * (eng ? 70 : s.C / 2 - 112), yk = strom.y + 154 - CEE_LAENGE, p = [xd, yk, strom.z]; kabel('PDU-Zuleitung', [[x, y, z], ...(niedrig ? [[x, y, z - 40], [(x + xs) / 2, y + 60, z - 50], [xs, y + 200, z - 40], [xs, s.oben - 420, z - 40]] : [[x, y + 60, z + 4]]), ...(eng ? [[xd, s.oben - 70, strom.zb], [xd, strom.y - 78, strom.zb + 6], [xd, strom.y - 62, (strom.zb + strom.z) / 2], [xd, yk - 46, strom.z - 6]] : [[(x + xd) / 2, s.oben - 90, (z + strom.z) / 2], [xd, s.oben - 24, strom.z]]), p]); const e = ceePaar(b, g, { gross: d > 13, p }); kabel('Abgang Stromtrasse', [e, [xd, e[1] + 14, strom.wand - 20], [xd + strom.r * 14, e[1] - 4, strom.wand + 30], [xd + strom.r * 70, strom.y + 34, strom.wand + 60 + i * 22], [xd + strom.r * 170, strom.y + 5 + d / 2, strom.wand + 66 + i * 22]]); return; }
    if (!unten) return; const zs = z - 16 - i * 4, ab = niedrig ? [[x, y, z], [x, y, z - 40], [(x + xs) / 2, y - 14, z - 48], [xs, y - 50, zs]] : [[x, y, z], [x, y + 40, z], [(x + xs) / 2, y + 66, z - 10], [xs, y + 30, zs], [xs, (y + y0) / 2, zs]]; if (!tief) { kabel('PDU-Zuleitung', [...ab, [xs, y0 + 60, zs], [xs - q * 14, 3, z - 24]]); return; }
    const xb = q * (D / 2 - 76), yb = 52 - tief, p = [xb, yb, -F / 2 + 215]; kabel('PDU-Zuleitung', [...ab, [xs, y0 + 40, zs], [xb + q * 20, -40, -F / 2 + 100], [xb, yb + 50, -F / 2 + 110], [xb, yb + 4, -F / 2 + 165], p]); const e = ceePaar(b, g, { gross: d > 13, p, achse: 'z' }); kabel('Abgang Kabelrinne', [e, [xb, yb + 4, e[2] + 30], [xb - 6, 128 - tief, flur.strom - 80], [xb - 40, 74 - tief + d / 2, flur.strom - 20 + i * 30], [xb - 160, 74 - tief + d / 2, flur.strom - 20 + i * 30]]); };
  pdus.forEach((p, i) => { if (i || !klein) { nachDraussen(i, p.ende); return; } // Kleine USV im Rack: PDU A hängt am USV-Ausgang, die Netzleitung der USV geht nach draußen
    const [x, y, z] = p.ende, [ux, uy, uz] = klein.aus[0], xs = -(D / 2 - 14); b.kabel('USV-Ausgang', KABEL.a, 13, [[x, y, z], [x, y + 40, z], [(x + xs) / 2, y + 66, z - 10], [xs, y + 30, z - 16], [xs, (y + uy) / 2, z - 16], [xs, uy + 90, z - 16], [(xs + ux) / 2, uy + 16, Math.min(z, uz) - 50], [ux, uy, uz - 44], [ux, uy, uz]], { fein, seiten, in: g }); nachDraussen(0, klein.ein[0], true); });
}
/** Kabeltrasse quer über dem Rack auf zwei Systemträgern, mit Seitenauslass über der Kabeleinführung im Dach. Rückgabe: Ausgang für die Stammkabel */
function trasseUeberRack(b, g, s, w) {
  if (!w.trasse || w.trasse === 'ohne' || w.dach !== 'zwei') return null; const breite = +w.trassenbreite || 220, farbe = w.trasse, I = n => mass('is1', n), yd = s.oben + I('dach') + 1.5, l = s.F - 2 * I('lochlinie'), ex = s.C / 2 - I('lochlinie'), ziel = b.gruppe('Kabeltrasse', [0, 0, 0], { in: g }); ziel.beiwerk = true;
  let y = 0; for (const x of [-ex, ex]) y = systemtraeger(b, ziel, { x, y: yd, l }); const zb = -(s.F / 2 + I('tuerVor')) + 94.75, zw = zb + 66, m = zw + breite / 2, a = -s.C / 2 - 110, e = s.C / 2 + 110; kanal(b, ziel, { a, e, m, y, breite, farbe }); void endkappe;
  const x = -(s.C / 2 - 98 - 70); auslass(b, ziel, { x, zw, y, s: -1, farbe, tief: 40 }); return { m, y, aus: trassenAusgang({ x, yd, zb, zw, m, y, breite, bis: e }) };
}
/** Weg der Stammkabel vom Dach über den Seitenauslass in die Trasse und dort bis x = bis */
export const trassenAusgang = ({ x, yd, zb, zw, m, y, breite, bis }) => ({ art: 'oben', x, y: yd + 6, z: zb, weiter: (i, d, ox, oz) => { const reihe = Math.max(1, Math.floor((breite - 24) / (d + 1))), q = i % reihe, h = Math.floor(i / reihe), zl = m - breite / 2 + 14 + q * (d + 1), yl = y + 4 + d / 2 + h * d, r = Math.sign(bis - x) || 1; return [[x + ox, y + 20, zw - 52 + oz * 0.6], [x + ox, y + 74 + oz * 0.3 + d, zw + 4], [x + ox + r * 10, y + 40 + h * d, Math.min(zl, zw + 60)], [x + ox + r * 90, yl + 2, zl], [x + ox + r * 200, yl, zl], [(x + bis) / 2 + r * 60, yl, zl], [bis, yl, zl]]; } });
const KANAL = B => [B >= 800 ? 96 : 60, 58];   // Breite und Tiefe eines Kabelkanals
/** Colocation: seitliche Luftschottung je Abteil (ab Breite 800) und getrennte Kabelkanäle mit Trennsteg von unten in jedes höhere Abteil */
function coloAusbau(b, g, s, { B, k }) {
  const { D, F, p, y0, BH, teilung } = s, grenzen = s.ebenen.map((e, i) => [i ? y0 + teilung.trenn[i - 1] + teilung.schicht / 2 + 1 : y0 + p + 1, i < k - 1 ? y0 + teilung.trenn[i] - teilung.schicht / 2 - 1 : y0 + p + BH - 1]);
  if (B >= 800) s.ebenen.forEach((e, i) => { const [a, c] = grenzen[i]; for (const q of [-1, 1]) { const x0 = q > 0 ? 254 : -D / 2 + 1; b.wanne('Luftschottung', 'zink', { o: [x0, a, e.zv - 4], b: D / 2 - 255, h: c - a, t: 1, r: 1, kanten: { [q > 0 ? 'rechts' : 'links']: [18] }, in: g }); } });
  const [bk, tk] = KANAL(B), z1 = -F / 2 + p + 10; for (let i = 1; i < k; i++) { const q = i === 1 ? -1 : 1, h = teilung.trenn[i - 1] - p + teilung.schicht / 2 - 2, x0 = q > 0 ? D / 2 - bk - 10 : -D / 2 + 10, k2 = b.gruppe('Kabelkanal', [x0, y0 + p + 1, z1 + tk], { in: g });
    b.wanne('Kabelkanal', 'zink', { b: bk, h, t: 1, r: 1, kanten: { links: [tk], rechts: [tk] }, in: k2 }); b.kasten('Trennsteg', 'zink', bk * 0.45, bk * 0.45 + 1, 0, h, -tk, -1.1, { in: k2 }); }
}
