/* =====================================================================
   Raumplan: Rackreihen im Serverraum als Kurztext, dazu alles, was sich daraus ergibt (Gänge, Stückzahlen, Kollisionen)
   ---------------------------------------------------------------------
   Plan „x.z.r.plätze_x.z.r.plätze“: x, z = Mitte der Reihe ab Raummitte in 100 mm (x nach rechts, z nach vorn), r = Vierteldrehungen (0 Front nach vorn,
   1 rechts, 2 hinten, 3 links), plätze = ein Zeichen je Platz von links nach rechts, von vorn auf die Reihe gesehen.
   Eigene Bestückung eines Racktyps: Merkmal „typen“ = „s:8sb.10sb~n:43pl“; sonst gilt die Vorlage aus belegung.js.
   Inhalt: TYPEN · lesenRaum, schreibenRaum · masseReihe, ecken · gaenge · pruefen · zaehlen · rackWerte · RAUMVORLAGEN, raumVorlage
   ===================================================================== */
import { TECHNIK } from './technik.js';
import { belegung, lesen, summe, vorlage } from './belegung.js';

/** Kleinbuchstabe = Rack, Großbuchstabe = anderes Element */
export const TYPEN = {
  s: { name: 'Serverrack', kurz: 'Server', vorlage: 'server', farbe: '#33475B' }, n: { name: 'Netzwerkrack', kurz: 'Netz', vorlage: 'netz', farbe: '#0F6E8C' }, c: { name: 'Core-Rack', kurz: 'Core', vorlage: 'core', farbe: '#0A5168' }, d: { name: 'Speicherrack', kurz: 'Speicher', vorlage: 'speicher', farbe: '#5A4E77' },
  k: { name: 'KI-Rack', kurz: 'KI', vorlage: 'ki', farbe: '#7A5C1E' }, m: { name: 'Gemischtes Rack', kurz: 'Gemischt', vorlage: 'misch', farbe: '#4C5A4A' }, u: { name: 'USV-Rack', kurz: 'USV', vorlage: '', farbe: '#8A5A1C' }, l: { name: 'Leeres Rack', kurz: 'Leer', vorlage: '', farbe: '#8D949B' },
  K: { name: 'SideCooler', kurz: 'Kühler', farbe: '#3FA3D9', breite: 300 }, L: { name: 'Lücke', kurz: 'Lücke', farbe: '#E3E6E8', breite: 600 },
};
export const istRack = p => p >= 'a' && p <= 'z', GAENGE = [1000, 1200, 1800], MAX_REIHEN = 12, MAX_PLAETZE = 24;
export const breiteVon = (p, w) => TYPEN[p].breite || Number(w.breite);
export const lesenRaum = t => String(t || '').split('_').map(r => /^(-?\d{1,3})\.(-?\d{1,3})\.([0-3])\.([a-zA-Z]{1,24})$/.exec(r)).filter(Boolean).slice(0, MAX_REIHEN).map(m => ({ x: +m[1], z: +m[2], r: +m[3], plaetze: [...m[4]].filter(p => TYPEN[p]) })).filter(r => r.plaetze.length);
export const schreibenRaum = l => l.map(r => `${Math.round(r.x)}.${Math.round(r.z)}.${((r.r % 4) + 4) % 4}.${r.plaetze.join('')}`).join('_');
/** Länge und Lage der Plätze: orte[i] = Mitte in mm ab Reihenmitte, von links nach rechts */
export function masseReihe(r, w) { const b = r.plaetze.map(p => breiteVon(p, w)), len = b.reduce((a, x) => a + x, 0); let x = -len / 2; return { len, breiten: b, orte: b.map(v => (x += v) - v / 2) }; }
/** Objekte im Raum „S.x.z_T.w.p“: S = Säule 400 × 400 (Mitte in 100 mm), T = Raumtür (w = Wand 0 hinten, 1 rechts, 2 vorn, 3 links; p = Lage ab Wandmitte in 100 mm) */
export const SAEULE = 400, TUERBREITE = 1010, MAX_OBJEKTE = 12;
export const lesenObjekte = t => String(t || '').split('_').map(o => /^([ST])\.(-?\d{1,3})\.(-?\d{1,3})$/.exec(o)).filter(m => m && (m[1] === 'S' || (+m[2] >= 0 && +m[2] < 4))).slice(0, MAX_OBJEKTE).map(m => ({ art: m[1], a: +m[2], b: +m[3] }));
export const schreibenObjekte = l => l.map(o => `${o.art}.${Math.round(o.a)}.${Math.round(o.b)}`).join('_');
/** Fläche, die frei bleiben muss: Säule selbst, Tür mit 1.000 mm davor */
export function flaecheObjekt(o, w) { const B = Number(w.raumbreite) / 2, T = Number(w.raumtiefe) / 2, h = TUERBREITE / 2; if (o.art === 'S') return { x0: o.a * 100 - SAEULE / 2, x1: o.a * 100 + SAEULE / 2, z0: o.b * 100 - SAEULE / 2, z1: o.b * 100 + SAEULE / 2 }; const p = o.b * 100; return [{ x0: p - h, x1: p + h, z0: -T, z1: -T + 1000 }, { x0: B - 1000, x1: B, z0: p - h, z1: p + h }, { x0: p - h, x1: p + h, z0: T - 1000, z1: T }, { x0: -B, x1: -B + 1000, z0: p - h, z1: p + h }][o.a]; }
/** Lage in die Grenzen des Raums holen */
export function imRahmen(o, w) { const B = Number(w.raumbreite) / 200, T = Number(w.raumtiefe) / 200, k = (v, g) => Math.max(-g, Math.min(g, v)); return o.art === 'S' ? { ...o, a: k(o.a, B - 2), b: k(o.b, T - 2) } : { ...o, b: k(o.b, (o.a % 2 ? T : B) - 6) }; }
/** Punkt der Reihe (längs, nach vorn) in Raumkoordinaten (mm) */
export const imRaum = (r, a, v) => { const [cx, cz] = [r.x * 100, r.z * 100]; return [[cx + a, cz + v], [cx + v, cz - a], [cx - a, cz - v], [cx - v, cz + a]][r.r]; };
/** Grundfläche in mm: { x0, x1, z0, z1 } */
export function ecken(r, w) { const { len } = masseReihe(r, w), T = Number(w.tiefe), p = [imRaum(r, -len / 2, -T / 2), imRaum(r, len / 2, T / 2)]; return { x0: Math.min(p[0][0], p[1][0]), x1: Math.max(p[0][0], p[1][0]), z0: Math.min(p[0][1], p[1][1]), z1: Math.max(p[0][1], p[1][1]) }; }
/** Kaltgänge: zwei Reihen, deren Fronten sich gegenüberstehen. passt = gleich lang, auf gleicher Höhe, Abstand 1.000, 1.200 oder 1.800. laengs: 'x' | 'z' */
export function gaenge(l, w) {
  const aus = []; l.forEach((a, i) => l.forEach((b, j) => { if (!(a.r === 0 && b.r === 2) && !(a.r === 1 && b.r === 3)) return; const p = ecken(a, w), q = ecken(b, w), x = a.r === 0, ab = x ? q.z0 - p.z1 : q.x0 - p.x1; if (ab < 600 || ab > 2400) return; const [a0, a1, b0, b1] = x ? [p.x0, p.x1, q.x0, q.x1] : [p.z0, p.z1, q.z0, q.z1]; if (Math.min(a1, b1) - Math.max(a0, b0) < 600) return;
    aus.push({ a: i, b: j, laengs: x ? 'x' : 'z', gang: ab, mitte: x ? (p.z1 + q.z0) / 2 : (p.x1 + q.x0) / 2, von: Math.max(a0, b0), bis: Math.min(a1, b1), passt: Math.abs(a0 - b0) < 1 && Math.abs(a1 - b1) < 1 && GAENGE.includes(ab) }); })); return aus;
}
/** Hinweise in Klartext: [{ reihe, text }] */
export function pruefen(l, w) {
  const aus = [], B = Number(w.raumbreite) / 2, T = Number(w.raumtiefe) / 2, e = l.map(r => ecken(r, w)), nr = i => `Reihe ${String.fromCharCode(65 + i)}`;
  e.forEach((p, i) => { if (p.x0 < -B - 1 || p.x1 > B + 1 || p.z0 < -T - 1 || p.z1 > T + 1) aus.push({ reihe: i, text: `${nr(i)} ragt aus dem Raum.` }); e.forEach((q, j) => { if (j > i && p.x0 < q.x1 - 1 && p.x1 > q.x0 + 1 && p.z0 < q.z1 - 1 && p.z1 > q.z0 + 1) aus.push({ reihe: j, text: `${nr(i)} und ${nr(j)} überschneiden sich.` }); }); });
  // Türen brauchen vorn und hinten Platz: 800 mm Fluchtweg
  e.forEach((p, i) => { const vorn = [T - p.z1, B - p.x1, p.z0 + T, p.x0 + B][l[i].r], hinten = [p.z0 + T, p.x0 + B, T - p.z1, B - p.x1][l[i].r]; if (vorn >= 0 && vorn < 800) aus.push({ reihe: i, text: `${nr(i)}: vorn sind nur ${Math.round(vorn)} mm Platz bis zur Wand.` }); if (hinten >= 0 && hinten < 800) aus.push({ reihe: i, text: `${nr(i)}: hinten sind nur ${Math.round(hinten)} mm Platz bis zur Wand.` }); });
  for (const o of lesenObjekte(w.objekte)) { const q = flaecheObjekt(imRahmen(o, w), w), i = e.findIndex(p => p.x0 < q.x1 - 1 && p.x1 > q.x0 + 1 && p.z0 < q.z1 - 1 && p.z1 > q.z0 + 1); if (i >= 0) aus.push({ reihe: i, text: o.art === 'S' ? `${nr(i)} steht in einer Säule.` : `${nr(i)} versperrt die Raumtür.` }); }
  if (w.einhausung === 'kalt') { const g = gaenge(l, w); if (!g.some(x => x.passt)) aus.push({ reihe: -1, text: 'Für die Einhausung stehen sich zwei gleich lange Reihen im Abstand von 1.000, 1.200 oder 1.800 mm gegenüber.' }); } return aus;
}
/** Eigene Bestückungen: { s: '8sb.10sb', … } */
export const lesenTypen = t => Object.fromEntries(String(t || '').split('~').map(x => /^([a-z]):([0-9a-z.]*)$/.exec(x)).filter(m => m && TYPEN[m[1]]).map(m => [m[1], m[2]]));
export const schreibenTypen = o => Object.entries(o).map(([k, v]) => `${k}:${v}`).join('~');
/** Merkmale eines Racks im Raum, wie sie rackIn() und belegung() erwarten */
export function rackWerte(typ, w, zusatz = {}) {
  const g = { art: 'server', breite: w.breite, hoehe: w.hoehe, tiefe: w.tiefe, farbe: w.farbe, vorn: 'loch', hinten: Number(w.breite) >= 800 ? 'loch2' : 'loch', seiten: 'nein', schloss: w.schloss || 'griff', dach: 'zwei', luefter: '0', boden: 'ohne', sockel: '0', stand: 'fuesse', schottung: 'nein', kabel: Number(w.breite) >= 800 ? w.fuehrung || 'ohne' : 'ohne', pdus: typ === 'l' ? '0' : '2', pduart: w.pduart || '7860206', rangier: 0, rangierart: 'kunststoff', buerstenblenden: 0, fachboeden: 0, auszugboeden: 0, schublade: 'ohne', blenden: 0, leuchte: 'nein', trasse: 'ohne', brand: 'ohne', monitoring: 'nein', verkabelung: w.verkabelung };
  const eigen = lesenTypen(w.typen)[typ], n = id => lesen(eigen).filter(x => x.id === id).length, v = eigen !== undefined ? { bestueckung: eigen, rangier: n('xr'), buerstenblenden: n('xb'), auszugboeden: n('xa'), fachboeden: n('xf'), schublade: n('xs') ? '1' : 'ohne', leuchte: n('xl') ? 'ja' : 'nein' } : typ === 'u' ? { bestueckung: usvPlan(g), rangier: 0 } : TYPEN[typ].vorlage ? vorlage(TYPEN[typ].vorlage, g) : { bestueckung: '', rangier: 0 }; return { ...g, ...v, ...zusatz };
}
/** Zusatzgeräte des i-ten Racks einer Reihe: ein TITANUS überwacht bis zu fünf Schränke (Gesamtkatalog S. 158), ein RMS steht je Reihe */
export const zusatzGeraete = (i, w) => ({ ...(w.brand === '1' && i % 5 === 0 ? { brand: '1' } : {}), ...(w.monitoring === 'ja' && i === 0 ? { monitoring: 'ja' } : {}) });
const usvPlan = w => { const n = { 2000: 43, 2200: 47 }[w.hoehe] || 43, l = ['ua', 'ub', 'ub', 'ub', 'ua', 'ub', 'ub', 'ub'].map((id, i) => `${1 + i * 3}${id}`); return [...l, `${n - 3}pa`, `${n - 5}na`].join('.'); };
/** Stückzahlen für die Artikel und Summen für die Anzeige */
export function zaehlen(l, w) {
  const z = { racks: 0, kuehler: 0, enden: 0, fugen: 0, gaenge: 0, dach: 0, dach3: 0, traeger: 0, trasse: 0, brand: 0, rms: 0, einbau: { xr: 0, xb: 0, xa: 0, xf: 0, xs: 0, xl: 0 }, he: 0, heFrei: 0, geraete: 0, kg: 0, watt: 0 }, g = gaenge(l, w).filter(x => x.passt), typ = {};
  for (const r of l) { const { len } = masseReihe(r, w); let vor = 'L'; r.plaetze.forEach((p, i) => { const nach = r.plaetze[i + 1] || 'L'; if (istRack(p)) { z.racks++; typ[p] = (typ[p] || 0) + 1; if (vor === 'L') z.enden++; if (nach === 'L') z.enden++; z.traeger += istRack(nach) ? 1 : 2; } if (p === 'K') z.kuehler++; if (p !== 'L' && nach !== 'L') z.fugen++; vor = p; }); const n = r.plaetze.filter(istRack).length; if (n) { z.trasse += Math.ceil((len + 400) / 2000); z.brand += Math.ceil(n / 5); z.rms++; } }
  for (const [p, n] of Object.entries(typ)) { const v = rackWerte(p, w), b = belegung(v), s = summe(b.plaetze); for (const q of b.plaetze) if (q.id in z.einbau) z.einbau[q.id] += n; z.he += n * b.n; z.heFrei += n * b.frei; z.geraete += n * s.geraete; z.kg += n * s.kg; z.watt += n * s.watt; }
  z.gaenge = g.length; for (const x of g) for (const p of l[x.a].plaetze) if (p === 'K') z.dach3++; else z.dach++; return { ...z, typ, gang: g[0]?.gang || 1200 };
}
/** Merkmale, die sich aus dem Plan ergeben (unsichtbar, bestimmen die Artikelmengen) */
export function abgeleitet(l, w) { const z = zaehlen(l, w); return { n_racks: z.racks, n_kuehler: z.kuehler, n_enden: Math.ceil(z.enden / 2), n_fugen: z.fugen, n_gaenge: z.gaenge, n_dach: z.dach, n_dach3: z.dach3, n_traeger: z.traeger, n_trasse: z.trasse, n_rangier: z.einbau.xr, n_buerste: Math.ceil(z.einbau.xb / 2), n_auszug: z.einbau.xa, n_fach: z.einbau.xf, n_schub: z.einbau.xs, n_leuchte: z.einbau.xl, n_brand: z.brand, n_rms: z.rms, gang: String(GAENGE.includes(z.gang) ? z.gang : 1200) }; }

/** Reihen rücken, damit der Abstand gegenüberstehender Fronten wieder stimmt: alt = Merkmale, zu denen der Plan passt; gang = gewünschte Gangbreite in mm */
export function angleichen(l, alt, neu, gang) { const g = gaenge(l, alt), aus = l.map(r => ({ ...r, plaetze: [...r.plaetze] })); for (const q of g) { const halb = (gang + Number(neu.tiefe)) / 200, k = q.laengs === 'x' ? 'z' : 'x', m = Math.round(q.mitte / 100); aus[q.a][k] = m - halb; aus[q.b][k] = m + halb; } return aus; }
/** Kühlleistung je SideCooler laut Cooling-Katalog, höchste Ausführung (kW) */
export const KUEHLLEISTUNG = { enterprise: 40, hpc: 60, dx: 25 };

/* ---------- Vorlagen für ganze Räume ---------- */
const doppelt = (oben, unten, z, w, gang = 1200) => { const v = (gang + Number(w.tiefe)) / 200; return [{ x: 0, z: z - v, r: 0, plaetze: [...oben] }, { x: 0, z: z + v, r: 2, plaetze: [...unten].reverse() }]; };
export const RAUMVORLAGEN = [['klein', 'Kleiner Technikraum', '4 Racks an der Wand'], ['reihe', 'Eine Reihe', '6 Racks mit Kühlern'], ['kaltgang', 'Kaltgang', '12 Racks, eingehaust'], ['gross', 'Zwei Kaltgänge', '36 Racks'], ['ki', 'KI-Raum', '8 KI-Racks, eng gekühlt']];
/** Vorlage → Merkmale (Plan, Raumgröße, Einhausung …) */
export function raumVorlage(id, w0) {
  const w = { ...w0, tiefe: id === 'ki' ? '1200' : w0.tiefe }, T = Number(w.tiefe), auf6 = v => Math.ceil(v / 600) * 600; let l, frei = [1500, 1200], einhausung = 'kalt';
  if (id === 'klein') { l = [{ x: 0, z: 0, r: 0, plaetze: [...'nssm'] }]; einhausung = 'ohne'; frei = [1200, 0]; } else if (id === 'reihe') { l = [{ x: 0, z: 0, r: 0, plaetze: [...'nsKssKsd'] }]; einhausung = 'ohne'; frei = [1500, 0]; }
  else if (id === 'kaltgang') l = doppelt('ssKnsKdu', 'ssKcsKsd', 0, w); else if (id === 'gross') { const v = (1200 + T * 2 + 1200) / 200; l = [...doppelt('ssKssnKssdu', 'ssKsscKssss', -v, w), ...doppelt('ssKssnKssss', 'ddKsssKssmu', v, w)]; } else l = doppelt('kKkKkKkKn', 'kKkKkKkKs', 0, w);
  const e = l.map(r => ecken(r, w)), len = Math.max(...e.map(p => p.x1)) * 2; let raumtiefe = auf6((Math.max(...e.map(p => p.z1)) - Math.min(...e.map(p => p.z0))) + 2 * frei[1]); if (l.length === 1) { raumtiefe = auf6(T + 900 + 1500); l[0].z = Math.round((-raumtiefe / 2 + 900 + T / 2) / 100); }
  return { plan: schreibenRaum(l), raumbreite: Math.min(24000, auf6(len + 2 * frei[0])), raumtiefe: Math.min(18000, raumtiefe), objekte: `T.1.${Math.round(raumtiefe / 200) - 15}`, einhausung, tiefe: w.tiefe };
}
void TECHNIK;
