/* =====================================================================
   Kleingeräte: Zutrittskontrolle (e-lock), TITANUS RACK·SENS, Monitoring RMS mit Sensoren, 19-Zoll-USV
   Alles Zukaufteile; Außenmaße: masse.js (Gruppe sicher). Geräte stehen mit der Unterkante auf y = 0, Front bei z = 0
   ===================================================================== */
import { X, Y, rechteck, feldMitte, kreis, langloch, reihe, vieleck, NY } from './kern.js';
import { mass, N } from './masse.js';
import { griff } from './is1.js';
const M = n => mass('sicher', n);
const klemme = (b, g, x, y, n, z = 0, p = 3.81) => { b.kasten('Klemmenblock', 'kunststoff:#2E8B4A', x, x + n * p + 2, y, y + 8, z, z + 7, { r: 0.6, achse: 'z', in: g }); for (let i = 0; i < n; i++) b.zylinder('Klemme', 'schwarz', 2.4, 0.2, [x + 1 + (i + 0.5) * p, y + 4.6, z + 7], 'z', { in: g, still: true }); };
const rj = (b, g, x, y, z = 0, rahmen = 'grau') => { b.kasten('RJ-Buchse', rahmen, x - 7.8, x + 7.8, y - 6.8, y + 6.8, z, z + 0.8, { r: 0.6, achse: 'z', in: g }); b.kasten('RJ-Buchse Öffnung', 'schwarz', x - 5.9, x + 5.9, y - 3.6, y + 4.6, z + 0.8, z + 1, { r: 0.3, achse: 'z', in: g, still: true }); };
const text = (b, g, t, x, y, w, h, z = 0.06, farbe = '#E8E8E8') => b.schild('Beschriftung', `text|${t}|${farbe}`, { o: [x, y, z], b: w, h, in: g });

/* ---------- Zutritt ---------- */
export function elockGriff(b, ziel, art, [x, y, z] = [0, 0, 0]) { // x, y = Mitte des Lochbilds; dahinter Stangenschloss mit kurzen Stangenstücken wie in der EMKA-Darstellung
  const g = b.gruppe('e-lock Griff', [x, y, z], { in: ziel }), basic = art === '1150', stueck = (xs, y0, y1) => b.kasten('Schließstange 14 × 3', 'zink', xs - 1.5, xs + 1.5, y0, y1, -21, -7, { in: g }); griff(b, g, 0, 0, basic ? 'basic' : art); b.zukauf('stangenschloss', { o: [0, 50, -1.5], u: X, v: NY, in: g, still: true }); stueck(10.2, 32, 128); stueck(-10.2, basic ? -8 : -20, 68);
  if (art === 'kabel') b.rohr('Anschlusskabel', 'schwarz', 4.5, [[0, -68, -1], [0, -92, -5], [3, -170, -8], [12, -255, -8]], { ecke: 14, in: g }); return g;
}
const EINHEIT = { hid: 'Access Unit HID', funk2: 'Access Wireless EU', control: 'Control Unit', locking: 'Locking Unit 1150' };
export function elockEinheit(b, ziel, art, x = 0) {
  const [B, H, T] = M('einheiten')[art], g = b.gruppe(EINHEIT[art], [x, 0, 0], { in: ziel }), s = 'kunststoff:#D4D7D8';
  b.wanne('Gehäusedeckel', s, { o: [-B / 2, 0, 0], b: B, h: H, t: 1.5, r: 1.5, kanten: { links: [T], rechts: [T], oben: [T], unten: [T] }, in: g }); b.kasten('Rückplatte', s, -B / 2 + 1.6, B / 2 - 1.6, 1.6, H - 1.6, -T, -T + 1.5, { in: g });
  text(b, g, `iQdata ${EINHEIT[art]}`, -B / 2 + 6, H - 12, 58, 6.5, 0.06, '#2B2F33'); for (let i = 0; i < (art === 'locking' ? 8 : 4); i++) b.zylinder('Status-LED', i === 0 ? 'led:#5BE04B' : 'grau', 3.2, 0.8, [B / 2 - 8 - i * 6.6, H - 9, 0], 'z', { in: g, still: true });
  if (art === 'control') { b.kasten('RS 232', 'schwarz', -B / 2 + 14, -B / 2 + 45, 5, 17, 0, 5, { r: 2, achse: 'z', in: g }); b.kasten('Einschubkarte', 'schwarz', 4, 30, 6, 9, 0, 0.4, { in: g, still: true }); } if (art === 'locking') klemme(b, g, -B / 2 + 10, 4, 24); if (art === 'funk2') b.dreh('Antenne', 'schwarz', [[9, 12], [7, 78]], [B / 2 - 18, H, -T + 18], 'y', { in: g });
  const r = b.gruppe('Rückseite', [0, 0, -T], { dreh: [0, 180, 0], in: g }); for (let i = 0; i < 2; i++) rj(b, r, -B / 2 + 16 + i * 18, 14); if (art === 'hid') { rj(b, r, 0, 14); rj(b, r, 18, 14); } if (art === 'control') rj(b, r, 10, 14, 0, 'zink'); klemme(b, r, 34, 9, 6); b.dreh('Spannungsanschluss', 'schwarz', [[11, 2, 6]], [B / 2 - 10 - (art === 'locking' ? 0 : 0), 26, 0], 'z', { in: r });
  for (const q of [-1, 1]) { b.kasten('Montagewinkel', 'zink', q > 0 ? B / 2 : -B / 2 - 16, q > 0 ? B / 2 + 16 : -B / 2, 0, 1.5, -T / 2 - 12, -T / 2 + 12, { r: 2, in: g, loecher: [] }); } return B;
}
export function elockTastatur(b, ziel, [x, y, z]) { const [B, H, T] = M('tastatur'), g = b.gruppe('CAN Tastatur', [x, y, z], { in: ziel }); b.kasten('Tastaturkorpus', 'schwarz', -B / 2, B / 2, -H / 2, H / 2, 0, T - 2, { r: 6, achse: 'z', in: g }); b.kasten('Tastenfeld', 'weiss', -B / 2 + 6, B / 2 - 6, -H / 2 + 8, H / 2 - 22, T - 2, T - 1.2, { r: 3, achse: 'z', in: g }); '123456789C0E'.split('').forEach((c, i) => { const px = -16 + (i % 3) * 16, py = 22 - (i / 3 | 0) * 17; b.kasten('Taste', 'grau', px - 6.5, px + 6.5, py - 6.5, py + 6.5, T - 1.2, T, { r: 2, achse: 'z', in: g }); b.schild('Ziffer', `text|${c}|#1E2226`, { o: [px - 9, py - 2, T + 0.05], b: 18, h: 4, in: g }); }); for (const [i, f] of [[0, '#5BE04B'], [1, '#D8231F']]) b.zylinder('LED', `led:${f}`, 4, 0.8, [-8 + i * 16, H / 2 - 11, T - 2], 'z', { in: g, still: true }); return g; }

/* ---------- TITANUS RACK·SENS ---------- */
export function titanus(b, g, { he = 1 } = {}) {
  const [B, H0, T] = M('titanus'), H = he === 1 ? H0 : 2 * N.he - 0.8, st = 'kunststoff:#2D3136';
  b.wanne('Frontplatte RAL 7021', st, { o: [-B / 2, 0, 2], b: B, h: H, t: 2, r: 2, loecher: [-1, 1].flatMap(s => (he === 1 ? [6, H - 6] : [6, H - 6]).map(y => langloch(B / 2 + s * N.lochbreite / 2, y, 10, 6.8))).concat([feldMitte(B / 2 + 120, H / 2, 84, 20, 2)]), in: g }); b.wanne('Gehäuse', 'zink', { o: [-219, 0.6, 0], b: 438, h: H - 1.2, t: 1, r: 1, kanten: { links: [T], rechts: [T], oben: [T], unten: [T] }, in: g }); b.kasten('Rückwand', 'zink', -217.5, 217.5, 2, H - 2, -T, -T + 1, { in: g });
  ['Betrieb', 'Service', 'Released', 'Voralarm', 'Alarm', 'Störung'].forEach((t, i) => { const x = -190 + i * 34; b.zylinder('Statusanzeige', i ? 'grau' : 'led:#5BE04B', 5, 1, [x, H0 / 2 + 5, 2], 'z', { in: g, still: true }); text(b, g, t, x - 16, H0 / 2 - 9, 32, 6, 2.06); }); text(b, g, 'TITANUS RACK·SENS', 32, H - 12, 74, 8, 2.06); for (let i = 0; i < 6; i++) b.kasten('Lufteinlass', 'schwarz', 80 + i * 13, 87 + i * 13, H / 2 - 8, H / 2 + 8, -2, 0.4, { r: 1, achse: 'z', in: g, still: true });
  if (he === 2) { b.dreh('Löschmittelbehälter', 'kunststoff:#B5221F', [[60, 14], [72, 20], [72, 190], [60, 14]], [110, H / 2, -T + 22], 'z', { in: g }); b.dreh('Löschdüse', 'messing', [[22, 6], [14, 8]], [180, H - 26, 2], 'z', { in: g }); b.dreh('Schlüsselschalter', 'chrom', [[20, 4], [14, 3]], [-150, H - 24, 2], 'z', { in: g }); b.dreh('Handauslösung', 'kunststoff:#F2C21A', [[26, 4], [18, 5]], [-100, H - 24, 2], 'z', { in: g }); }
  const r = b.gruppe('Rückseite', [0, 0, -T], { dreh: [0, 180, 0], in: g }); for (let i = 0; i < 5; i++) b.dreh('Ansaugstutzen', 'schwarz', [[26, 4, 19], [22, 14, 19]], [-190 + i * 30, H0 / 2, 0], 'z', { in: r }); klemme(b, r, 20, 10, 14, 0, 5); rj(b, r, 130, H0 / 2); return he;
}

/* ---------- Monitoring ---------- */
const RMS = { 222: 'RMS 222', 442: 'RMS 442', '442lte': 'RMS 442', 842: 'RMS 842+', '842lte': 'RMS 842+', ext: 'RMS extension unit', di: 'RMS 64DI unit' };
export function rms(b, ziel, art, { winkel = true } = {}) {
  const [B, H, T] = M('rms')[art], g = b.gruppe(`iQdata ${RMS[art]}`, [0, 0, 0], { in: ziel }), st = 'lack:9005', gross = art.startsWith('842'), lte = art.endsWith('lte');
  b.wanne('Gehäuse 1 mm', st, { o: [-B / 2, 0, 0], b: B, h: H, t: 1, r: 1, kanten: { links: [T], rechts: [T], oben: [T], unten: [T] }, in: g }); b.kasten('Rückwand', st, -B / 2 + 1.1, B / 2 - 1.1, 1.1, H - 1.1, -T, -T + 1, { in: g });
  if (gross && winkel) for (const s of [-1, 1]) { b.prisma('19-Zoll-Winkel', st, { o: [s > 0 ? B / 2 : -B / 2 - 21.3, 0.4, -1.5], t: 1.5, kontur: rechteck(0, 0, 21.3, 43.6, 1.5), loecher: [6, 37.8].map(y => langloch(s > 0 ? N.lochbreite / 2 - B / 2 : 21.3 - (N.lochbreite / 2 - B / 2), y, 10, 6.8)), blech: true, in: g }); b.kasten('19-Zoll-Winkel', st, s > 0 ? B / 2 : -B / 2 - 1.5, s > 0 ? B / 2 + 1.5 : -B / 2, 0.4, 44, -40, -1.5, { in: g }); }
  if (art === 'di') { for (const y of [6, 22]) { klemme(b, g, -B / 2 + 12, y, 16, 0, 5.4); klemme(b, g, 8, y, 16, 0, 5.4); } } else if (art === 'ext') { for (let i = 0; i < 8; i++) rj(b, g, -B / 2 + 20 + (i % 4) * 16, 12 + (i / 4 | 0) * 15); for (const y of [12, 27]) rj(b, g, B / 2 - 16, y, 0, 'zink'); } else {
    const x0 = gross ? -B / 2 + 150 : -B / 2 + 14 + (art === '222' ? 36 : 52), n = gross ? 8 : art === '222' ? 2 : 4, zw = gross ? 2 : 1; for (let i = 0; i < n; i++) { const c = Math.floor(i / zw), y = zw === 2 ? 15 + (i % 2) * 15 : H / 2; rj(b, g, x0 + c * 16, y); b.schild('Port', `text|A${i + 1}|#E8E8E8`, { o: [x0 + c * 16 - 8, zw === 2 ? (i % 2 ? 38 : 3) : H - 7, 0.06], b: 16, h: 3.4, in: g }); }
    rj(b, g, -B / 2 + 30, H / 2 - 2, 0, 'zink'); text(b, g, 'LAN', -B / 2 + 18, H - 9, 24, 4); if (art !== '222') { rj(b, g, -B / 2 + (gross ? 66 : 48), H / 2 - 2, 0, 'zink'); text(b, g, 'CAN', -B / 2 + (gross ? 54 : 36), H - 9, 24, 4); }
    b.zylinder('Betriebs-LED', 'led:#5BE04B', 3, 0.8, [B / 2 - 14, H - 10, 0], 'z', { in: g, still: true }); text(b, g, `iQdata ${RMS[art]}`, B / 2 - (gross ? 120 : 62), H - 13, gross ? 92 : 44, 7); if (gross) { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) b.zylinder('Lüftungsloch', 'schwarz', 2.6, 0.1, [20 + i * 6, 14 + j * 6, 0], 'z', { in: g, still: true }); b.kasten('1-Wire', 'grau', -8, 4, 14, 26, 0, 1, { r: 1, achse: 'z', in: g }); } }
  if (lte) { const xa = gross ? -B / 2 + 108 : B / 2 - 24; b.dreh('LTE-Antenne', 'schwarz', [[9, 10], [8, 6]], [xa, H / 2, 0], 'z', { in: g }); b.dreh('LTE-Antenne', 'schwarz', [[9, 14], [8, 60], [6, 34]], [xa, H / 2 - 4, 12], 'y', { in: g }); }
  const r = b.gruppe('Rückseite', [0, 0, -T], { dreh: [0, 180, 0], in: g }); if (gross) { b.kasten('Einbaustecker C14', 'schwarz', -B / 2 + 22, -B / 2 + 50, 11, 35, 0, 2.5, { r: 2, achse: 'z', in: r }); b.kasten('C14 Öffnung', 'matt', -B / 2 + 25, -B / 2 + 47, 14, 30, 2.5, 2.6, { r: 2, achse: 'z', in: r, still: true }); b.dreh('Erdungsbolzen', 'messing', [[10, 1.5], [5, 9]], [-60, H / 2, 0], 'z', { in: r }); klemme(b, r, -30, 8, 2); klemme(b, r, -8, 8, 6); klemme(b, r, 34, 8, 8); klemme(b, r, 140, 20, 6); klemme(b, r, 176, 20, 4); text(b, r, 'RELAY PORTS', -10, 20, 40, 5); text(b, r, 'DRY CONTACTS', 32, 20, 44, 5); } else { b.dreh('Netzteilbuchse', 'schwarz', [[11, 2, 6]], [-B / 2 + 14, H / 2, 0], 'z', { in: r }); klemme(b, r, -B / 2 + 26, 7, art === '222' ? 6 : 10); if (art !== 'di') klemme(b, r, 24, 7, 6); }
  for (const x of [-1, 1]) for (const z of [-14, -T + 14]) if (!(gross && winkel)) b.zylinder('Gummipuffer', 'gummi', 9, 2, [x * (B / 2 - 14), -2, z], 'y', { in: g }); return B;
}
/** Sensoren: temp | feuchte | tuer | leck | leckkabel | vibration | rauch | ir | relais; liegt mit der Unterseite auf y = 0 */
export function sensor(b, ziel, art, [x, y, z]) {
  const g = b.gruppe(`RMS Sensor ${art}`, [x, y, z], { in: ziel }), w = 'kunststoff:#EFEDE4', [B, H, T] = M('sensor');
  if (art === 'rauch') { const [d, h] = M('rauch'); b.dreh('Rauchmelder Sockel', 'weiss', [[d, 12], [d - 6, 5]], [0, 0, 0], 'y', { in: g }); b.zylinder('Messkammer', 'schwarz', d - 22, 10, [0, 17, 0], 'y', { in: g }); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; b.zylinder('Steg', 'weiss', 4, 10, [Math.cos(a) * (d / 2 - 10), 17, Math.sin(a) * (d / 2 - 10)], 'y', { in: g, still: true }); } b.dreh('Rauchmelder Haube', 'weiss', [[d - 14, 6], [d - 26, 7], [d - 52, h - 40]], [0, 27, 0], 'y', { in: g }); b.zylinder('Alarm-LED', 'led:#D8231F', 5, 1, [d / 2 - 10, 14, 12], 'y', { in: g, still: true }); return; }
  if (art === 'ir') { const [bi, hi, ti] = M('ir'); b.kasten('Bewegungsmelder', 'weiss', -bi / 2, bi / 2, 0, hi, -ti, -8, { r: 6, achse: 'z', in: g }); b.kasten('Fresnellinse', 'kunststoff:#F7F7F4', -bi / 2 + 7, bi / 2 - 7, 14, 58, -8, 0, { r: 8, achse: 'y', in: g }); b.zylinder('Status-LED', 'led:#D8231F', 3, 0.5, [0, hi - 14, -8], 'z', { in: g, still: true }); return; }
  b.kasten('Sensorgehäuse', w, -B / 2, B / 2, 0, H, -T, 0, { r: 2.5, achse: 'z', in: g }); b.kasten('RJ11-Buchse', 'schwarz', -5, 5, 5, 13, 0, 0.3, { in: g, still: true }); b.zylinder('Status-LED', 'led:#5BE04B', 2.5, 0.4, [0, H, -12], 'y', { in: g, still: true }); text(b, g, { temp: 'TEMP', feuchte: 'HUMIDITY', tuer: 'DOOR', leck: 'LEAK', leckkabel: 'LEAK CABLE', vibration: 'VIBRATION', relais: 'DRY OUT' }[art] || art, -8.6, H - 4.6, 17, 2.8, 0.06, '#444');
  if (art === 'leck') for (const q of [-4, 4]) b.zylinder('Metallfinger', 'chrom', 3, 14, [q, H / 2, -T - 14], 'z', { in: g }); if (art === 'leckkabel') { klemme(b, g, -5, 4, 2, 0.4); b.rohr('Leckagekabel', 'kabel:#D9D2BE', 3, [[0, 6, 7], [0, 6, 24], [36, 2, 60], [-30, 2, 90], [60, 2, 110]], { ecke: 22, in: g }); } if (art === 'relais') klemme(b, g, -5, 4, 2, 0.4); if (art === 'tuer') { b.kasten('Magnet', w, B / 2 + 3, B / 2 + 15, 2, 14, -48, -12, { r: 2, achse: 'z', in: g }); b.kasten('Montagewinkel', 'zink', -B / 2, B / 2, -1.2, 0, -T - 14, 0, { in: g }); } if (['temp', 'feuchte'].includes(art)) for (let i = 0; i < 4; i++) b.kasten('Lüftungsschlitz', 'schwarz', -6, 6, H, H + 0.1, -44 + i * 5, -42 + i * 5, { in: g, still: true });
}

/* ---------- 19-Zoll-USV (Zukaufteil): Modul 3 HE oder 2 HE mit Wabengitter ---------- */
/** art: ohne = neutrales Modul der IT-Technik; in den Edge-Schränken wie auf den Produktfotos:
    'haupt' (Wabengitter links, glatte Platte mit Anzeige), 'modul' (dasselbe ohne Anzeige), 'lamellen' (2 HE, Micro DC 2), 'mitte' (Anzeige zwischen zwei Gittern),
    'anschluss' (Anschluss- und Bypass-Einheit mit Schaltern), 'batterie' (Gitter über die ganze Breite) */
export function usvModul(b, g, { he = 3, anzeige = false, T = 680, art = '' }) {
  if (art) return usvEdge(b, g, { he, T, art });
  const H = he * N.he - 0.8, st = 'matt'; b.kasten('USV-Gehäuse', 'schwarz', -219, 219, 1, H - 1, -T, -1, { in: g }); b.wanne('USV-Front', st, { o: [-241.3, 0, 26], b: 482.6, h: H, t: 2, r: 3, kanten: { links: [24], rechts: [24], oben: [24], unten: [24] }, feld: { form: 'sechseck', loch: 8, teilung: 9.5, x: anzeige ? 170 : 241.3, y: H / 2, b: anzeige ? 280 : 420, h: H - 26 }, in: g });
  if (anzeige) { b.kasten('Anzeigefeld', 'schwarz', 92, 214, 12, H - 12, 26, 28, { r: 4, achse: 'z', in: g }); b.schild('Anzeige', 'text|100 %|#D9ECFF|#1B4FA8', { o: [112, H / 2 - 6, 28.1], b: 56, h: 30, in: g }); b.zylinder('Taster', 'led:#5BE04B', 9, 1.5, [190, H / 2 + 8, 28], 'z', { in: g }); } else for (const s of [-1, 1]) b.kasten('Griff', 'matt', s * 226 - 6, s * 226 + 6, H / 2 - 34, H / 2 + 34, 26, 44, { r: 5, achse: 'y', in: g });
  for (const s of [-1, 1]) for (const y of [8, H - 8]) b.schraube([s * 233, y, 26], 'z', { d: 10, kopf: 3, in: g }); return he;
}
const waben = (x, y, b, h) => ({ form: 'sechseck', loch: 7, teilung: 8.6, x, y, b, h });
const usvAnzeige = (b, g, x, y, z, br, h, rahmen) => {
  b.kasten('Anzeigerahmen', rahmen, x - br / 2 - 7, x + br / 2 + 7, y - h / 2 - 7, y + h / 2 + 7, z, z + 2, { r: 4, achse: 'z', in: g });
  b.schild('Anzeige', 'text|100 %|#D9ECFF|#1B4FA8', { o: [x - br / 2, y - h / 2, z + 2.1], b: br, h, in: g });
};
/** Bügelgriff an der Frontplatte, senkrecht */
const buegel = (b, g, x, y0, y1, z) => b.rohr('Bügelgriff', 'schwarz', 8, [[x, y0, z], [x, y0, z + 30], [x, y1, z + 30], [x, y1, z]], { ecke: 11, in: g });
function usvEdge(b, g, { he, T, art }) {
  const H = he * N.he - 0.8, B = N.front, L = -B / 2, zf = 26, waben2 = ['haupt', 'modul'].includes(art);
  b.kasten('USV-Gehäuse', 'schwarz', -218, 218, 1, H - 1, -T, 0, { in: g });
  const kante = { links: [24], rechts: [24], oben: [24], unten: [24] };
  const front = (rest = {}, st = 'matt') => b.wanne('USV-Front', st, { o: [L, 0, zf], b: B, h: H, t: 1.5, r: 2, kanten: kante, in: g, ...rest });
  if (waben2) {
    // Linke Hälfte Gitter mit drei geschwungenen Stegen, rechte Hälfte glatte Platte mit zwei Griffmulden
    front({ feld: waben(B / 4 + 2, H / 2, B / 2 - 20, H - 16) }, 'kunststoff:#3B3F43');
    for (const q of [0, 1, 2]) b.rohr('Ziersteg', 'kunststoff:#6A6F73', 3.4, Array.from({ length: 9 }, (_, i) => [-188 + q * 62 + 16 * Math.sin(i / 8 * Math.PI), 8 + i * (H - 16) / 8, zf + 1.2]), { ecke: 6, in: g, still: true });
    const m = (H - 10) / 2, q = B / 2 - 16, mulde = [[0, 0], [q, 0], [q, m - 17, -1], [q, m + 17], [q, H - 10], [0, H - 10], [0, m + 17, -1], [0, m - 17]];
    b.prisma('Frontplatte glatt', 'matt', { o: [8, 5, zf], t: 5, kontur: vieleck(mulde), in: g });
    if (art === 'haupt') {
      usvAnzeige(b, g, 88, H - 42, zf + 5, 44, 40, 'schwarz');
      for (const [i, f] of ['#5BE04B', '#5B9BE0'].entries()) b.zylinder('Status-LED', `led:${f}`, 4, 0.8, [150 + i * 16, H - 34, zf + 5], 'z', { in: g, still: true });
      // Rotes Übersichtsschema: Netz, Wandler, Last
      for (const [x0, x1, y0, y1] of [[40, 66, 38, 40], [66, 98, 31, 33], [66, 98, 45, 47], [66, 68, 33, 45], [96, 98, 33, 45], [98, 124, 38, 40]]) b.kasten('Schema', 'kunststoff:#D8231F', x0, x1, y0, y1, zf + 5, zf + 5.3, { in: g, still: true });
    }
  } else if (art === 'lamellen') {
    front({ loecher: reihe(9, B * 0.38, 12, 0, (H - 24) / 8, (x, y) => langloch(x, y, B * 0.62, 3.6)) });
    b.kasten('Anzeigefeld', 'schwarz', 104, 210, 6, H - 6, zf, zf + 4, { r: 4, achse: 'z', in: g });
    usvAnzeige(b, g, 157, H / 2 + 6, zf + 4, 62, 40, 'alu');
    for (let i = 0; i < 5; i++) b.kasten('Taste', 'grau', 122 + i * 15, 133 + i * 15, 10, 15, zf + 4, zf + 5, { r: 1, achse: 'z', in: g, still: true });
  } else if (art === 'anschluss') {
    front();
    let x = -122;
    for (const n of [3, 1, 2]) {
      for (let i = 0; i < n; i++, x += 17.8) leitungsschutz(b, g, x, H / 2 - 4, zf);
      x += 34;
    }
    b.kasten('Abdeckung Wartungsschalter', 'schwarz', 26, 74, H / 2 - 14, H / 2 + 34, zf, zf + 14, { r: 3, achse: 'z', in: g });
  } else {
    front({ feld: waben(B / 2, H / 2, B - 96, H - 18) }, 'kunststoff:#34383C');
    if (art === 'mitte') { b.kasten('Anzeigefeld', 'alu', -46, 46, 9, H - 9, zf, zf + 5, { r: 6, achse: 'z', in: g }); usvAnzeige(b, g, -8, H / 2, zf + 5, 48, 38, 'schwarz'); }
  }
  if (!waben2 && art !== 'lamellen') for (const s of [-1, 1]) buegel(b, g, s * 214, H / 2 - 32, H / 2 + 32, zf);
  for (const s of [-1, 1]) for (const y of [8, H - 8]) b.schraube([s * 233, y, zf], 'z', { d: 10, kopf: 3, in: g });
  return he;
}
/** Leitungsschutzschalter auf Hutschiene, Mitte unten bei x, y; Front bei z */
function leitungsschutz(b, g, x, y, z) {
  b.kasten('Leitungsschutzschalter', 'weiss', x - 8.6, x + 8.6, y - 22, y + 22, z - 4, z + 4, { r: 1, achse: 'z', in: g });
  b.kasten('Schaltknebel', 'schwarz', x - 4, x + 4, y - 4, y + 7, z + 4, z + 12, { r: 1, achse: 'z', in: g, still: true });
}
/** Brandfrüherkennung und -löschung im Edge-Schrank, 2 HE (nur Früherkennung: 1 HE): links Alarmleuchte, rechts zwei Taster und der Schlüsselschalter mit Leuchtring.
    farben: Farbe der drei Leuchtringe */
export function meldefeld(b, g, farben = ['#5BE04B', '#5BE04B', '#5BE04B'], { he = 2, T = 420 } = {}) {
  const H = he * N.he - 0.8, st = 'kunststoff:#2D3136', y = H / 2, loecher = [-1, 1].flatMap(s => [6.35, H - 6.35].map(v => langloch(N.front / 2 + s * N.lochbreite / 2, v, 10, 6.8)));
  b.wanne('Meldefeld Frontplatte RAL 7021', st, { o: [-N.front / 2, 0, 2], b: N.front, h: H, t: 2, r: 1, loecher, in: g });
  b.wanne('Meldefeld Gehäuse', 'zink', { o: [-219, 0.6, 0], b: 438, h: H - 1.2, t: 1, r: 1, kanten: { links: [T], rechts: [T], oben: [T], unten: [T] }, in: g });
  b.kasten('Rückwand', 'zink', -217.5, 217.5, 2, H - 2, -T, -T + 1, { in: g });
  b.dreh('Alarmleuchte', 'kunststoff:#C3202A', [[24, 2], [20, 5], [14, 2]], [-130, y, 2], 'z', { in: g });
  farben.forEach((f, i) => {
    const x = 60 + i * 40;
    b.dreh('Leuchtring', `led:${f}`, [[26, 1.6, 20]], [x, y, 2], 'z', { in: g });
    b.dreh(i === 2 ? 'Schlüsselschalter' : 'Taster', i === 2 ? 'chrom' : 'schwarz', [[19, 3], [16, 2]], [x, y, 2], 'z', { in: g });
    if (i === 2) b.kasten('Schlüsselschlitz', 'schwarz', x - 1, x + 1, y - 5, y + 5, 7, 7.1, { in: g, still: true });
  });
  for (let i = 0; i < 6; i++) b.zylinder('Statusanzeige', i ? 'grau' : 'led:#5BE04B', 3.4, 0.6, [-76 + i * 16, y, 2], 'z', { in: g, still: true });
  if (he > 1) for (const s of [-1, 1]) buegel(b, g, s * 212, y - 26, y + 26, 2);
  return he;
}
/** Powerbox (Unterverteilung mit Festanschluss und Umgehungsschalter): schwarze Front, in der Mitte ein versenktes Band mit Leitungsschutzschaltern, rechts der gelb-rote Hauptschalter */
export function verteilfeld(b, g, { he = 5, T = 300 } = {}) {
  const H = he * N.he - 0.8, B = N.front, ym = H * 0.5, band = 58, x0 = 24, x1 = 372;
  b.wanne('Powerbox Front', 'matt', { o: [-B / 2, 0, 4], b: B, h: H, t: 2, r: 2, kanten: { oben: [12], unten: [12] }, loecher: [rechteck(x0, ym - band / 2, x1, ym + band / 2, 2), ...[-1, 1].flatMap(s => [8, H - 8].map(v => langloch(B / 2 + s * N.lochbreite / 2, v, 10, 6.8)))], in: g });
  b.kasten('Powerbox Gehäuse', 'zink', -215, 215, 2, H - 2, -T, -36, { in: g });
  b.kant('Bandeinfassung', 'schwarz', { o: [x0 - B / 2, ym, 1.8], u: [0, 1, 0], v: [0, 0, 1], laenge: x1 - x0, punkte: [[-band / 2 - 8, 0], [-band / 2, 0], [-band / 2, -34], [band / 2, -34], [band / 2, 0], [band / 2 + 8, 0]].map(([p, q]) => [-p, q]), t: 1, r: 1, in: g });
  b.kasten('Hutschiene', 'zink', x0 - B / 2 + 4, x1 - B / 2 - 4, ym - 17.5, ym + 17.5, -32, -26, { in: g });
  const n = Math.floor((x1 - x0 - 12) / 17.8);
  for (let i = 0; i < n; i++) leitungsschutz(b, g, x0 - B / 2 + 14 + i * 17.8, ym, -20);
  b.kasten('Schalterplatte', 'kunststoff:#F2B21A', 142, 206, ym - 32, ym + 32, 4, 7, { r: 4, achse: 'z', in: g });
  b.dreh('Hauptschalter', 'kunststoff:#D8301F', [[44, 6], [30, 14]], [174, ym, 7], 'z', { in: g });
  b.kasten('Schaltergriff', 'kunststoff:#D8301F', 154, 194, ym - 6, ym + 6, 27, 37, { r: 5, achse: 'z', in: g });
  const r = b.gruppe('Rückseite', [0, 0, -T], { dreh: [0, 180, 0], in: g });
  for (const x of [-150, -75, 0, 75, 150]) b.dreh('Kabelverschraubung', 'schwarz', [[34, 6], [30, 14], [22, 8]], [x, H * 0.5, 0], 'z', { in: r });
  return he;
}
void X; void Y;
