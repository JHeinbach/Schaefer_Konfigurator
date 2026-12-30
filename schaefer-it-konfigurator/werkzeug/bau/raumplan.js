/* =====================================================================
   Raumplan: Rackreihen im Serverraum als Kurztext, dazu alles, was sich daraus ergibt (Gänge, Stückzahlen, Kollisionen)
   ---------------------------------------------------------------------
   Plan „x.z.r.plätze_x.z.r.plätze“: x, z = Mitte der Reihe ab Raummitte in 100 mm (x nach rechts, z nach vorn), r = Vierteldrehungen (0 Front nach vorn,
   1 rechts, 2 hinten, 3 links), plätze = ein Zeichen je Platz von links nach rechts, von vorn auf die Reihe gesehen.
   Racktypen ändern oder neu anlegen: Merkmal „typen“ = „s:8sb.10sb~n==8~a=Datenbank=6:43pb“, also Kennung, dahinter auf Wunsch =Name=Breite (6 oder 8, leer = wie
   im Raum) und :Bestückung. Ohne Bestückung gilt die Vorlage aus belegung.js. Eigene Typen haben die Kennungen a, b, e bis j.
   Der Planer (planer/kern/bruecke.js) übergibt statt der Kurztexte fertige Listen: plan = [{ x, z, r, plaetze: ['s1', 'K', …] }], objekte = [{ art, a, b, breite, tiefe, fest … }],
   typen = { s1: { name, farbe, produkt, werte, auto, daten } } mit allen Merkmalen des Schranks in werte (daten(zusatz): liefert rackDaten des Schranks, z. B. mit eigenen Leistungsangaben; setzen(b, …): Schränke, die kein IS-1 sind).
   Inhalt: TYPEN, typVon, lesenTypen · lesenRaum, schreibenRaum · masseReihe, ecken · gaenge · pruefen · rackWerte, rackDaten · zaehlen, abgeleitet · RAUMVORLAGEN, raumVorlage
   ===================================================================== */
import { TECHNIK } from './technik.js';
import { belegung, lesen, schreiben, schubladeHe, summe, vorlage } from './belegung.js';
import { PDU_REIHEN, STICH, bedarf, kaltwassersaetze, kuehlerDaten, pduFuer, pduPruefen, rohrFuer, zutritt } from './auslegung.js';

/** Kleinbuchstabe = Rack, Großbuchstabe = anderes Element */
export const TYPEN = {
  s: { name: 'Serverrack', kurz: 'Server', vorlage: 'server', farbe: '#33475B' }, n: { name: 'Netzwerkrack', kurz: 'Netz', vorlage: 'netz', farbe: '#0F6E8C' }, c: { name: 'Core-Rack', kurz: 'Core', vorlage: 'core', farbe: '#0A5168' }, d: { name: 'Speicherrack', kurz: 'Speicher', vorlage: 'speicher', farbe: '#5A4E77' },
  k: { name: 'KI-Rack', kurz: 'KI', vorlage: 'ki', farbe: '#7A5C1E' }, m: { name: 'Gemischtes Rack', kurz: 'Gemischt', vorlage: 'misch', farbe: '#4C5A4A' }, u: { name: 'USV-Rack', kurz: 'USV', vorlage: '', farbe: '#8A5A1C' }, l: { name: 'Leeres Rack', kurz: 'Leer', vorlage: '', farbe: '#8D949B' },
  K: { name: 'SideCooler', kurz: 'Kühler', farbe: '#3FA3D9', breite: 300 }, L: { name: 'Lücke', kurz: 'Lücke', farbe: '#E3E6E8', breite: 600 },
};
/** Kennungen und Farben der selbst angelegten Racktypen */
export const EIGENE = { a: '#3F6B52', b: '#7A3E5B', e: '#4A5FA5', f: '#8C6A2F', g: '#2F6F73', h: '#6B4F3A', i: '#59636C', j: '#94473A' };
export const istRack = p => p >= 'a' && p <= 'z', GAENGE = [1000, 1200, 1800], MAX_REIHEN = 12, MAX_PLAETZE = 24;
/** Name ohne Zeichen, die der Kurztext selbst braucht */
export const schoenerName = t => String(t || '').replace(/[^\p{L}\p{N} .\-+/]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20);
let gelesen = ['', {}];
/** Geänderte und eigene Racktypen: { s: { plan: '8sb.10sb' }, a: { name: 'Datenbank', breite: '600', plan: '…' } } */
export function lesenTypen(t) { if (t && typeof t === 'object') return t; const q = String(t || ''); if (gelesen[0] !== q) gelesen = [q, Object.fromEntries(q.split('~').map(x => /^([a-z])(?:=([^=:~]{0,24})=([68]?))?(?::([0-9a-z.]*))?$/.exec(x)).filter(m => m && (TYPEN[m[1]] || EIGENE[m[1]])).map(m => [m[1], { ...(m[2] ? { name: schoenerName(m[2]) } : {}), ...(m[3] ? { breite: `${m[3]}00` } : {}), ...(m[4] !== undefined ? { plan: m[4] } : {}) }]))]; return gelesen[1]; }
export const schreibenTypen = o => Object.entries(o).filter(([, t]) => t && (t.name || t.breite || t.plan !== undefined)).map(([k, t]) => `${k}${t.name || t.breite ? `=${t.name || ''}=${t.breite ? t.breite[0] : ''}` : ''}${t.plan !== undefined ? `:${t.plan}` : ''}`).join('~');
/** Angaben zu einem Platz: feste Typen aus TYPEN, eigene mit dem vergebenen Namen */
export const typVon = (p, w) => { const e = lesenTypen(w?.typen)[p]; if (TYPEN[p] && !e?.werte) return TYPEN[p]; const n = e?.name || 'Eigenes Rack'; return { name: n, kurz: n, vorlage: '', farbe: e?.farbe || EIGENE[p] || '#59636C', eigen: true }; };
export const breiteVon = (p, w) => { const e = lesenTypen(w.typen)[p]; return (!e?.werte && TYPEN[p]?.breite) || Number(e?.werte?.breite || e?.breite || w.breite); };
/** Höhe und Tiefe eines Platzes; weichen sie vom Raum ab, steht der Schrank bündig mit der Vorderkante der Reihe */
export const massVon = (p, w) => { const e = lesenTypen(w.typen)[p]?.werte; return { hoehe: Number(e?.hoehe || w.hoehe), tiefe: Number(e?.tiefe || w.tiefe) }; };
/** Raumwerte für einen Platz: Breite und Kabelführung stehen am Schrank */
export const platzWerte = (p, w) => { const e = lesenTypen(w.typen)[p]?.werte; return { ...w, breite: breiteVon(p, w), ...(e?.kabel ? { fuehrung: e.kabel } : {}) }; };
/** Steht dieser Platz als normales IS-1 Rack in der Flucht der Reihe? Nur dann trägt sein Dach Trassen */
export const inFlucht = (p, w) => { const e = lesenTypen(w.typen)[p], m = massVon(p, w); return istRack(p) && (!e?.produkt || e.produkt === 'is1-rack') && m.hoehe === Number(w.hoehe) && m.tiefe === Number(w.tiefe); };
/** Braucht der Platz links (-1) oder rechts (1) eine Seitenwand? Am Ende, neben einer Lücke und neben einem niedrigeren oder flacheren Schrank */
export const seiteFrei = (r, i, s, w) => { const n = r.plaetze[i + s] || 'L'; if (n === 'L') return true; if (n === 'K' || typeof w.typen === 'string' || !w.typen) return false; const a = massVon(r.plaetze[i], w), b = massVon(n, w); return b.hoehe < a.hoehe || b.tiefe < a.tiefe; };
export const hatKuehler = w => (typeof w.plan === 'string' ? w.plan.includes('K') : (w.plan || []).some(r => r.plaetze.includes('K')));
export const lesenRaum = t => Array.isArray(t) ? t : String(t || '').split('_').map(r => /^(-?\d{1,3})\.(-?\d{1,3})\.([0-3])\.([a-zA-Z]{1,24})$/.exec(r)).filter(Boolean).slice(0, MAX_REIHEN).map(m => ({ x: +m[1], z: +m[2], r: +m[3], plaetze: [...m[4]].filter(p => TYPEN[p] || EIGENE[p]) })).filter(r => r.plaetze.length);
export const schreibenRaum = l => l.map(r => `${Math.round(r.x)}.${Math.round(r.z)}.${((r.r % 4) + 4) % 4}.${r.plaetze.join('')}`).join('_');
/** Länge und Lage der Plätze: orte[i] = Mitte in mm ab Reihenmitte, von links nach rechts */
export function masseReihe(r, w) { const b = r.plaetze.map(p => breiteVon(p, w)), len = b.reduce((a, x) => a + x, 0); let x = -len / 2; return { len, breiten: b, orte: b.map(v => (x += v) - v / 2) }; }
/** Objekte im Raum „S.x.z_T.w.p“: S = Säule 400 × 400 (Mitte in 100 mm), T = Raumtür (w = Wand 0 hinten, 1 rechts, 2 vorn, 3 links; p = Lage ab Wandmitte in 100 mm) */
export const SAEULE = 400, TUERBREITE = 1010, MAX_OBJEKTE = 12;
export const lesenObjekte = t => Array.isArray(t) ? t : String(t || '').split('_').map(o => /^([ST])\.(-?\d{1,3})\.(-?\d{1,3})$/.exec(o)).filter(m => m && (m[1] === 'S' || (+m[2] >= 0 && +m[2] < 4))).slice(0, MAX_OBJEKTE).map(m => ({ art: m[1], a: +m[2], b: +m[3] }));
export const schreibenObjekte = l => l.map(o => `${o.art}.${Math.round(o.a)}.${Math.round(o.b)}`).join('_');
/** Fläche, die frei bleiben muss: Säule selbst, Tür mit 1.000 mm davor */
export function flaecheObjekt(o, w) { const B = Number(w.raumbreite) / 2, T = Number(w.raumtiefe) / 2, h = (o.weite || TUERBREITE) / 2, sb = (o.breite || SAEULE) / 2, st = (o.tiefe || SAEULE) / 2; if (o.art === 'S') return { x0: o.a * 100 - sb, x1: o.a * 100 + sb, z0: o.b * 100 - st, z1: o.b * 100 + st }; const p = o.b * 100; return [{ x0: p - h, x1: p + h, z0: -T, z1: -T + 1000 }, { x0: B - 1000, x1: B, z0: p - h, z1: p + h }, { x0: p - h, x1: p + h, z0: T - 1000, z1: T }, { x0: -B, x1: -B + 1000, z0: p - h, z1: p + h }][o.a]; }
/** Lage in die Grenzen des Raums holen */
export function imRahmen(o, w) { if (o.fest) return o; const B = Number(w.raumbreite) / 200, T = Number(w.raumtiefe) / 200, k = (v, g) => Math.max(-g, Math.min(g, v)); return o.art === 'S' ? { ...o, a: k(o.a, B - 2), b: k(o.b, T - 2) } : { ...o, b: k(o.b, (o.a % 2 ? T : B) - 6) }; }
/** Punkt der Reihe (längs, nach vorn) in Raumkoordinaten (mm) */
export const imRaum = (r, a, v) => { const [cx, cz] = [r.x * 100, r.z * 100]; return [[cx + a, cz + v], [cx + v, cz - a], [cx - a, cz - v], [cx - v, cz + a]][r.r]; };
/** Grundfläche in mm: { x0, x1, z0, z1 } */
export function ecken(r, w) { const { len } = masseReihe(r, w), T = Number(w.tiefe), p = [imRaum(r, -len / 2, -T / 2), imRaum(r, len / 2, T / 2)]; return { x0: Math.min(p[0][0], p[1][0]), x1: Math.max(p[0][0], p[1][0]), z0: Math.min(p[0][1], p[1][1]), z1: Math.max(p[0][1], p[1][1]) }; }
/** Lage der Fugen zwischen den Plätzen in Raumkoordinaten längs der Reihe (mm), aufsteigend */
export const fugen = (r, w) => { const { len, breiten } = masseReihe(r, w); let a = -len / 2; return [a, ...breiten.map(v => (a += v))].map(q => Math.round(imRaum(r, q, 0)[r.r % 2])).sort((p, q) => p - q); };
/** Kaltgänge: zwei Reihen, deren Fronten sich gegenüberstehen. passt = gleich lang, auf gleicher Höhe, Abstand 1.000, 1.200 oder 1.800. laengs: 'x' | 'z'. teilung = die Racks beider Seiten stehen sich Fuge auf Fuge gegenüber */
export function gaenge(l, w) {
  const aus = []; l.forEach((a, i) => l.forEach((b, j) => { if (!(a.r === 0 && b.r === 2) && !(a.r === 1 && b.r === 3)) return; const p = ecken(a, w), q = ecken(b, w), x = a.r === 0, ab = Math.round(x ? q.z0 - p.z1 : q.x0 - p.x1); if (ab < 600 || ab > 2400) return; const [a0, a1, b0, b1] = x ? [p.x0, p.x1, q.x0, q.x1] : [p.z0, p.z1, q.z0, q.z1]; if (Math.min(a1, b1) - Math.max(a0, b0) < 600) return;
    aus.push({ a: i, b: j, laengs: x ? 'x' : 'z', gang: ab, mitte: x ? (p.z1 + q.z0) / 2 : (p.x1 + q.x0) / 2, von: Math.max(a0, b0), bis: Math.min(a1, b1), passt: Math.abs(a0 - b0) < 1 && Math.abs(a1 - b1) < 1 && GAENGE.includes(ab), teilung: String(fugen(a, w)) === String(fugen(b, w)) }); })); return aus;
}
/** Freier Platz in mm vor (vorn: true) oder hinter einer Reihe bis zur nächsten Reihe, Säule oder Wand. was: 'Wand' | 'Säule' | Nummer der Reihe */
export function platzVor(l, i, w, vorn) {
  const B = Number(w.raumbreite) / 2, T = Number(w.raumtiefe) / 2, e = ecken(l[i], w), [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][(l[i].r + (vorn ? 0 : 2)) % 4], ab = q => (dz > 0 ? q.z0 - e.z1 : dz < 0 ? e.z0 - q.z1 : dx > 0 ? q.x0 - e.x1 : e.x0 - q.x1), quer = q => (dz ? q.x0 < e.x1 - 1 && q.x1 > e.x0 + 1 : q.z0 < e.z1 - 1 && q.z1 > e.z0 + 1);
  let aus = { mm: dz > 0 ? T - e.z1 : dz < 0 ? e.z0 + T : dx > 0 ? B - e.x1 : e.x0 + B, was: 'Wand' }; const neu = (q, was) => { const d = ab(q); if (quer(q) && d > -1 && d < aus.mm) aus = { mm: d, was }; };
  l.forEach((r, j) => { if (j !== i) neu(ecken(r, w), j); }); for (const o of lesenObjekte(w.objekte)) if (o.art === 'S') neu(flaecheObjekt(imRahmen(o, w), w), o.name || 'Säule'); return aus;
}
/** Platz vor und hinter den Racks: vorn 1.000 mm, damit ein Server herausgezogen werden kann (kleinste Gangbreite der Einhausung), hinten 900 mm (Fluchtweg bis 5 Personen, ASR A2.3) */
export const PLATZ = { vorn: 1000, hinten: 900 };
/** Hinweise in Klartext: [{ reihe, text }] */
export function pruefen(l, w) {
  const aus = [], B = Number(w.raumbreite) / 2, T = Number(w.raumtiefe) / 2, e = l.map(r => ecken(r, w)), nr = i => `Reihe ${String.fromCharCode(65 + i)}`, kreuzt = new Set();
  e.forEach((p, i) => { if (p.x0 < -B - 1 || p.x1 > B + 1 || p.z0 < -T - 1 || p.z1 > T + 1) { aus.push({ reihe: i, text: `${nr(i)} ragt aus dem Raum.` }); kreuzt.add(i); } e.forEach((q, j) => { if (j > i && p.x0 < q.x1 - 1 && p.x1 > q.x0 + 1 && p.z0 < q.z1 - 1 && p.z1 > q.z0 + 1) { aus.push({ reihe: j, text: `${nr(i)} und ${nr(j)} überschneiden sich.` }); kreuzt.add(i).add(j); } }); });
  for (const o of lesenObjekte(w.objekte)) { const q = flaecheObjekt(imRahmen(o, w), w); e.forEach((p, i) => { if (p.x0 < q.x1 - 1 && p.x1 > q.x0 + 1 && p.z0 < q.z1 - 1 && p.z1 > q.z0 + 1) { aus.push({ reihe: i, text: o.art === 'S' ? (o.name ? `${nr(i)} und ${o.name} überschneiden sich.` : `${nr(i)} steht in einer Säule.`) : `${nr(i)} versperrt die Raumtür.` }); kreuzt.add(i); } }); }
  const paar = new Set(); l.forEach((_, i) => { if (kreuzt.has(i)) return; for (const [vorn, soll] of [[true, PLATZ.vorn], [false, PLATZ.hinten]]) { const { mm, was } = platzVor(l, i, w, vorn); if (mm >= soll - 1 || kreuzt.has(was)) continue; const andere = typeof was === 'number', k = andere ? [i, was].sort().join() : ''; if (andere && paar.has(k)) continue; paar.add(k); aus.push({ reihe: i, text: `${nr(i)}: ${vorn ? 'vorn' : 'hinten'} nur ${Math.round(mm).toLocaleString('de-DE')} mm bis ${andere ? `zu ${nr(was)}` : was === 'Wand' || was === 'Säule' ? `zur ${was}` : `zu ${was}`}, nötig sind ${soll.toLocaleString('de-DE')}.` }); } });
  if (w.einhausung === 'kalt' && l.length) { const g = gaenge(l, w), gut = g.filter(x => x.passt); if (!gut.length) { const x = g[0], len = x && [x.a, x.b].map(i => masseReihe(l[i], w).len), de = v => Math.round(v).toLocaleString('de-DE'); aus.push({ reihe: -1, text: !x ? 'Für die Einhausung stehen sich zwei gleich lange Reihen im Abstand von 1.000, 1.200 oder 1.800 mm gegenüber.' : Math.abs(len[0] - len[1]) > 1 ? `Für die Einhausung müssen ${nr(x.a)} (${de(len[0])} mm) und ${nr(x.b)} (${de(len[1])} mm) gleich lang sein.` : !GAENGE.includes(x.gang) ? `Der Kaltgang ist ${de(x.gang)} mm breit, die Einhausung gibt es für 1.000, 1.200 und 1.800 mm.` : `Für die Einhausung müssen ${nr(x.a)} und ${nr(x.b)} genau gegenüberstehen.` }); } for (const x of gut) { if (!x.teilung) aus.push({ reihe: x.a, text: `${nr(x.a)} und ${nr(x.b)}: Racks und Kühler müssen sich gleich breit gegenüberstehen, sonst passen die Dachelemente nicht.` }); for (const i of [x.a, x.b]) if (l[i].plaetze.includes('L')) aus.push({ reihe: i, text: `${nr(i)} hat eine Lücke, dort strömt kalte Luft aus dem Kaltgang. Ein leeres Rack schließt sie.` }); } }
  return aus;
}
/** Brauchen die Racks Schottsets und Blindblenden? Bei Einhausung und SideCoolern verlangt sie der Rack-Katalog (S. 30) */
export const brauchtSchott = (l, w) => w.einhausung === 'kalt' || l.some(r => r.plaetze.includes('K'));
/** Merkmale eines Racks im Raum, wie sie rackIn() und belegung() erwarten. Die PDU richtet sich nach der Last, freie HE bekommen Blindblenden */
export function rackWerte(typ, w, zusatz = {}) {
  const e = lesenTypen(w.typen)[typ]; if (e?.werte) return schrankWerte(e, { ...(w.verkabelung ? { verkabelung: w.verkabelung } : {}), ...zusatz });
  const t = lesenTypen(w.typen)[typ] || {}, breite = String(breiteVon(typ, w)), weit = Number(breite) >= 800, dicht = w.schottung !== 'nein', eigen = t.plan, n = id => lesen(eigen).filter(x => x.id === id).length;
  const g = { art: 'server', breite, hoehe: w.hoehe, tiefe: w.tiefe, farbe: w.farbe, vorn: 'loch', hinten: weit ? 'loch2' : 'loch', seiten: 'nein', schloss: w.schloss || 'griff', dach: 'zwei', luefter: '0', boden: 'ohne', sockel: '0', stand: 'fuesse', schottung: dicht ? 'ja' : 'nein', kabel: weit ? w.fuehrung || 'ohne' : 'ohne', pdus: ['l', 'u'].includes(typ) ? '0' : '2', rangier: 0, rangierart: 'kunststoff', buerstenblenden: 0, fachboeden: 0, auszugboeden: 0, schublade: 'ohne', blenden: 0, leuchte: 'nein', trasse: 'ohne', brand: 'ohne', monitoring: 'nein', verkabelung: w.verkabelung };
  const v = eigen !== undefined ? { bestueckung: eigen, rangier: n('xr'), buerstenblenden: n('xb'), auszugboeden: n('xa'), fachboeden: n('xf'), schublade: n('xs') ? String(schubladeHe(g)) : 'ohne', leuchte: n('xl') ? 'ja' : 'nein' } : typ === 'u' ? { bestueckung: usvPlan(g, w), rangier: 0 } : TYPEN[typ]?.vorlage ? vorlage(TYPEN[typ].vorlage, g) : { bestueckung: '', rangier: 0 }, x = { ...g, ...v, ...zusatz }, b = belegung(x), p = pduFuer(w.pduart, bedarf(b.plaetze)); if (typ === 'u' && p.watt) x.pdus = '2';
  return { ...x, pduart: p.nr, blenden: dicht ? b.frei : 0 };
}
/** Baureihe (auslegung.js) zu einer PDU-Nummer */
export const pduReihe = nr => Object.keys(PDU_REIHEN).find(k => PDU_REIHEN[k].includes(String(nr))) || (PDU_REIHEN[nr] ? nr : null);
/** Schrank aus dem Planer: Merkmale stehen schon fest; auf Wunsch richtet sich die PDU nach der Last und freie HE bekommen Blindblenden */
export function schrankWerte(e, zusatz = {}) {
  const x = { ...e.werte, ...zusatz }; if (e.produkt && e.produkt !== 'is1-rack') return x; const reihe = pduReihe(x.pduart), b = belegung({ ...x, blenden: 0 });
  return { ...x, ...(e.auto?.pdu !== false && reihe && x.pdus !== '0' ? { pduart: pduFuer(reihe, bedarf(b.plaetze, { wege: String(x.pdus) === '1' ? 1 : 2 })).nr } : {}), ...(e.auto?.blenden ? { blenden: b.frei } : {}) };
}
/** Alles, was die Prüfung und die Stückliste über einen Racktyp wissen müssen */
export function rackDaten(typ, w, zusatz = {}) { const e = lesenTypen(w.typen)[typ]; if (e?.daten) return e.daten(zusatz); const v = rackWerte(typ, w, zusatz), b = belegung(v), s = summe(b.plaetze), d = bedarf(b.plaetze, { wege: String(v.pdus) === '1' ? 1 : 2 }); return { v, b, s, pdu: e?.werte ? pduPruefen(v.pduart, d) : pduFuer(w.pduart, d), frei: b.frei + b.plaetze.filter(p => p.id === 'x0').length, blenden: b.plaetze.filter(p => p.id === 'x0').length }; }
/** Steckdosenleisten im Schrank? OCP Racks haben Powershelves, andere Bauarten nur eine PDU, wenn das Merkmal gesetzt ist */
export const hatPdu = d => d.v.pdus !== '0' && !(d.eintrag && (d.eintrag.bilanz || d.v.pdus === undefined));
/** Zusatzgeräte des i-ten Racks einer Reihe: ein TITANUS überwacht bis zu fünf Schränke (Gesamtkatalog S. 158), ein RMS steht je Reihe */
export const zusatzGeraete = (i, w) => ({ ...(w.brand === '1' && i % 5 === 0 ? { brand: '1' } : {}), ...(w.monitoring === 'ja' && i === 0 ? { monitoring: 'ja' } : {}) });
/** Last aller Racks ohne USV-Racks in kW: danach richtet sich die Zahl der Leistungsmodule */
const lastOhneUsv = w => { let l = 0, u = 0; const je = {}; for (const r of lesenRaum(w.plan)) for (const p of r.plaetze) { if (p === 'u') u++; if (!istRack(p) || p === 'u' || p === 'l') continue; je[p] ??= bedarf(belegung({ ...rackGrund(p, w) }).plaetze).watt; l += je[p] / 1000; } return [l, Math.max(1, u)]; };
const rackGrund = (typ, w) => { const eigen = lesenTypen(w.typen)[typ]?.plan, g = { art: 'server', breite: String(breiteVon(typ, w)), hoehe: w.hoehe, tiefe: w.tiefe }; return { ...g, ...(eigen !== undefined ? { bestueckung: eigen } : TYPEN[typ]?.vorlage ? vorlage(TYPEN[typ].vorlage, g) : {}) }; };
/** USV-Rack: unten Batterien, darüber Leistungsmodule zu 25 kW (eines mehr als nötig, höchstens fünf), oben das Schaltfeld */
const usvPlan = (g, w) => { const n = { 2000: 43, 2200: 47 }[g.hoehe] || 43, [last, racks] = lastOhneUsv(w), m = Math.min(5, Math.max(2, Math.ceil(last / racks / 25) + 1)), platz = Math.floor((n - 8 - 3 * m) / 3), b = Math.min(platz, Math.max(4, Math.ceil(last / racks / 8))), l = []; let he = 1; for (let i = 0; i < b; i++, he += 3) l.push({ he, id: 'ub' }); for (let i = 0; i < m; i++, he += 3) l.push({ he, id: 'uv' }); l.push({ he, id: 'ug' }); return schreiben(l); };
/** Stückzahlen für die Artikel und Summen für die Anzeige */
export function zaehlen(l, w) {
  const z = { racks: 0, r6: 0, r8: 0, kuehler: 0, enden: 0, fugen: 0, gaenge: 0, dach6: 0, dach8: 0, dach3: 0, traeger: 0, trasse: 0, brand: 0, rms: 0, leck: 0, pdu16: 0, pdu32: 0, fuehrung: 0, blenden: 0, einbau: { xr: 0, xb: 0, xa: 0, xf: 0, xs: 0, xl: 0 }, he: 0, heFrei: 0, geraete: 0, kg: 0, watt: 0, usv: 0, it: 0 }, g = gaenge(l, w).filter(x => x.passt), typ = {}, merk = {};
  for (const r of l) { const { len } = masseReihe(r, w); let k = 0; r.plaetze.forEach((p, i) => { const nach = r.plaetze[i + 1] || 'L'; if (p === 'K') z.kuehler++; if (p !== 'L' && nach !== 'L') z.fugen++; if (istRack(p)) { const zu = zusatzGeraete(k++, w), d = merk[p + JSON.stringify(zu)] ??= rackDaten(p, w, zu), weit = d.v.breite === '800'; z.racks++; typ[p] = (typ[p] || 0) + 1; z[weit ? 'r8' : 'r6']++; if (seiteFrei(r, i, -1, w)) z.enden++; if (seiteFrei(r, i, 1, w)) z.enden++; if (inFlucht(p, w)) z.traeger += inFlucht(nach, w) ? 1 : 2;
      for (const q of d.b.plaetze) if (q.id in z.einbau) z.einbau[q.id]++; z.he += d.b.n; z.heFrei += d.frei; z.blenden += d.blenden; z.geraete += d.s.geraete; z.kg += d.s.kg; z.watt += d.s.watt; z.usv += d.s.usv; z.it += d.pdu.watt; if (d.v.kabel !== 'ohne') z.fuehrung++; if (hatPdu(d)) z[d.pdu.ampere > 16 ? 'pdu32' : 'pdu16'] += Number(d.v.pdus) || 2; } }); const n = r.plaetze.filter(istRack).length; if (n) { z.trasse += Math.ceil((len + 400) / 2000); z.brand += Math.ceil(n / 5); z.rms++; } if (r.plaetze.includes('K') && w.kuehlerart !== 'dx') z.leck++; }
  // Quertrasse zwischen den äußeren Reihen gleicher Richtung
  for (const k of [0, 1]) { const q = l.filter(r => r.r % 2 === k && r.plaetze.some(istRack)).map(r => (k ? r.x : r.z) * 100); if (q.length > 1) z.trasse += Math.ceil((Math.max(...q) - Math.min(...q)) / 2000); }
  z.gaenge = g.length; for (const x of g) for (const p of l[x.a].plaetze) if (p === 'K') z.dach3++; else z[breiteVon(p, w) >= 800 ? 'dach8' : 'dach6']++; const nasser = z.kuehler && w.kuehlerart !== 'dx', q = kuehlerDaten(w); return { ...z, typ, gang: g[0]?.gang || 1200, kuehlung: z.kuehler * q.kwPlan, kuehlungNenn: z.kuehler * q.kw, luefter: z.kuehler * q.watt, wasser: nasser ? z.kuehler * q.m3h : 0, kws: kaltwassersaetze(nasser ? z.watt / 1000 + z.kuehler * q.watt / 1000 : 0) };
}
/** Merkmale, die sich aus dem Plan ergeben (unsichtbar, bestimmen die Artikelmengen) */
export function abgeleitet(l, w) {
  const z = zaehlen(l, w), acht = z.r8 > z.r6 || (z.r8 === z.r6 && String(w.breite) === '800');
  const steuer = zutritt(w.schloss, Array(z.racks).fill(2));   // je Rack ein Griff vorn und einer hinten
  return { hauptbreite: acht ? '800' : '600', nebenbreite: acht ? '600' : '800', n_racks: z.racks, n_haupt: acht ? z.r8 : z.r6, n_neben: acht ? z.r6 : z.r8, n_r6: z.r6, n_r8: z.r8, n_kuehler: z.kuehler, n_enden: Math.ceil(z.enden / 2), n_fugen: z.fugen, n_gaenge: z.gaenge, n_dach6: z.dach6, n_dach8: z.dach8, n_dach3: z.dach3, n_traeger: z.traeger, n_trasse: z.trasse, n_pdu16: z.pdu16, n_pdu32: z.pdu32, n_fuehrung: z.fuehrung, n_blende: Math.ceil(z.blenden / 10), n_rangier: z.einbau.xr, n_buerste: Math.ceil(z.einbau.xb / 2), n_auszug: z.einbau.xa, n_fach: z.einbau.xf, n_schub: z.einbau.xs, n_leuchte: z.einbau.xl, n_brand: z.brand, n_rms: z.rms, n_leck: z.leck, n_access: steuer.access, n_funk: steuer.funk, n_locking: steuer.locking, n_control: steuer.control, n_netzteil: steuer.netzteil, kwsart: String(z.kws.art), n_kwsm: z.kws.master, n_kwss: z.kws.slave, gang: String(GAENGE.includes(z.gang) ? z.gang : 1200) };
}

/** Reihen rücken, damit der Abstand gegenüberstehender Fronten wieder stimmt: alt = Merkmale, zu denen der Plan passt; gang = gewünschte Gangbreite in mm */
export function angleichen(l, alt, neu, gang) { const g = gaenge(l, alt), aus = l.map(r => ({ ...r, plaetze: [...r.plaetze] })); for (const q of g) { const halb = (gang + Number(neu.tiefe)) / 200, k = q.laengs === 'x' ? 'z' : 'x', m = Math.round(q.mitte / 100); aus[q.a][k] = m - halb; aus[q.b][k] = m + halb; } return aus; }
/** Rohrweiten des Kaltwassers: Leitung je Reihe und Hauptleitung, auf den Nennvolumenstrom aller Kühler ausgelegt */
export function rohrnetzDaten(l, w) { const q = kuehlerDaten(w).m3h, je = l.map(r => r.plaetze.filter(p => p === 'K').length); return { reihen: je.map(n => (n ? rohrFuer(n * q) : null)), haupt: rohrFuer(je.reduce((a, n) => a + n, 0) * q) }; }
/** Höhe des Doppelbodens, die Hauptleitung und Abzweig übereinander brauchen, in 100 mm (rohre.js: zwei Ebenen, 60 mm unten, 20 mm dazwischen, 60 mm bis zur Platte) */
export function bodenFuerWasser(l, w) { if (!l.some(r => r.plaetze.includes('K'))) return 0; if (w.kuehlerart === 'dx') return 300; // Kältemittelleitungen über den Kabelrinnen
  const r = rohrnetzDaten(l, w); return Math.ceil((60 + r.haupt.aussen + 20 + Math.max(STICH.aussen, ...r.reihen.filter(Boolean).map(q => q.aussen)) + 60) / 100) * 100; }

/* ---------- Vorlagen für ganze Räume ---------- */
const doppelt = (oben, unten, z, w, gang = 1200) => { const v = (gang + Number(w.tiefe)) / 200; return [{ x: 0, z: z - v, r: 0, plaetze: [...oben] }, { x: 0, z: z + v, r: 2, plaetze: [...unten].reverse() }]; };
export const RAUMVORLAGEN = [['klein', 'Kleiner Technikraum', '4 Racks an der Wand'], ['reihe', 'Eine Reihe', '6 Racks, 3 Kühler'], ['kaltgang', 'Kaltgang', '12 Racks, eingehaust'], ['gross', 'Zwei Kaltgänge', '36 Racks'], ['ki', 'KI-Raum', '8 KI-Racks, eng gekühlt']];
/** Vorlage → Merkmale (Plan, Raumgröße, Einhausung …) */
export function raumVorlage(id, w0) {
  const w = { ...w0, tiefe: id === 'ki' ? '1200' : w0.tiefe }, T = Number(w.tiefe), auf6 = v => Math.ceil(v / 600) * 600; let l, frei = [1500, 1200], einhausung = 'kalt';
  if (id === 'klein') { l = [{ x: 0, z: 0, r: 0, plaetze: [...'nKsuKs'] }]; einhausung = 'ohne'; frei = [1200, 0]; } else if (id === 'reihe') { l = [{ x: 0, z: 0, r: 0, plaetze: [...'nsKsuKsKd'] }]; einhausung = 'ohne'; frei = [1500, 0]; }
  else if (id === 'kaltgang') l = doppelt('ssKnsKdu', 'ssKcsKsd', 0, w); else if (id === 'gross') { const v = (1200 + T * 2 + 1200) / 200; l = [...doppelt('ssKssKnsKsdu', 'ssKssKcsKsss', -v, w), ...doppelt('ssKssKnsKsss', 'ddKssKssKsmu', v, w)]; } else l = doppelt('kKkKkKkKn', 'kKkKkKkKs', 0, w);
  const e = l.map(r => ecken(r, w)), len = Math.max(...e.map(p => p.x1)) * 2; let raumtiefe = auf6((Math.max(...e.map(p => p.z1)) - Math.min(...e.map(p => p.z0))) + 2 * frei[1]); if (l.length === 1) { raumtiefe = auf6(T + 900 + 1500); l[0].z = Math.round((-raumtiefe / 2 + 900 + T / 2) / 100); }
  return { plan: schreibenRaum(l), raumbreite: Math.min(24000, auf6(len + 2 * frei[0])), raumtiefe: Math.min(18000, raumtiefe), objekte: `T.1.${Math.round(raumtiefe / 200) - 15}`, einhausung, tiefe: w.tiefe, ...(Number(w.doppelboden) ? { doppelboden: String(Math.min(600, Math.max(Number(w.doppelboden), bodenFuerWasser(l, w)))) } : {}) };
}
void TECHNIK;
