/* =====================================================================
   IT-Technik zum Planen: Server, Speicher, Switches, Patchfelder, USV … als neutrale Platzhalter (nicht von SCHÄFER, kein Lieferumfang)
   ---------------------------------------------------------------------
   TECHNIK[id] = { name, kurz, gruppe, he, tiefe (mm), kg, watt, bauen(b, g) }. kg und watt sind Richtwerte zum Planen (Annahme), keine Herstellerangaben.
   geraet(b, ziel, id, [x, y, z]) setzt ein Gerät ein: Nullpunkt Mitte des Einbaufelds, Unterkante der HE, Vorderfläche der Lochwinkel (z nach vorn).
   Rückgabe von bauen: Anschlüsse in Gerätelage { vorn: [[x, y, z] …], uplink, netz (hinten), strom (hinten), hinten (Rückseite Patchfeld) }
   ===================================================================== */
import { X, Y, Z, NX, rechteck, feldMitte, kreis, langloch } from './kern.js';
import { N } from './masse.js';
import { usvModul } from './geraete.js';
const HE = N.he, H = he => he * HE - 0.8, LB = N.lochbreite / 2;
const DUNKEL = 'pulver:#2C2F33', MITTEL = 'pulver:#4B4F55', HELL = 'pulver:#B4B9BE', TIEF = 'kunststoff:#101113', RAHMEN = 'kunststoff:#2A2C30', TASTE = 'kunststoff:#6C7177', PORT = 'edelstahl', GRUEN = 'led:#58E06C', BLAU = 'led:#3FA9F5';

/* ---------- Gemeinsame Teile ---------- */
const box = (b, g, n, s, x0, x1, y0, y1, z0, z1, r = 0) => b.kasten(n, s, x0, x1, y0, y1, z0, z1, { in: g, still: true, ...(r ? { r, achse: 'z' } : {}) });
function gehaeuse(b, g, he, T, stoff = 'zink', { ohren = DUNKEL, front = true } = {}) {
  const h = H(he); box(b, g, 'Gerätegehäuse', stoff, -217, 217, 0.6, h, -T, front ? -14 : -1); if (front) box(b, g, 'Frontrahmen', TIEF, -217, 217, 0.6, h, -14, -1);
  for (const s of [-1, 1]) { const x0 = s > 0 ? 217 : -N.front / 2, ys = he === 1 ? [HE / 2] : [N.loch1, he * HE - N.loch1]; b.prisma('Montagelasche', ohren, { o: [x0, 0.6, 0], t: 2, kontur: rechteck(0, 0, 24.3, h - 0.6, 1), loecher: ys.map(y => langloch(s * LB - x0, y - 0.6, 10, 6.6)), in: g, still: true });
    for (const y of ys) b.dreh('Geräteschraube', 'zink', [[11, 1.6], [8, 1.2]], [s * LB, y, 2], 'z', { in: g, still: true }); }
}
/** Rückseite: Gruppe mit Blick nach hinten; ab() rechnet Punkte in die Gerätelage zurück */
const rueck = (b, g, T) => { const q = b.gruppe('Rückseite', [0, 0, -T], { dreh: [0, 180, 0], in: g }); return [q, ([x, y, z]) => [-x, y, -T - z]]; };
const rj45 = (b, g, x, y, z = 0) => { box(b, g, 'RJ45-Buchse', PORT, x - 7.6, x + 7.6, y - 6.6, y + 6.6, z, z + 0.8); box(b, g, 'RJ45 innen', TIEF, x - 5.9, x + 5.9, y - 4.9, y + 4.6, z + 0.8, z + 0.9); };
const sfp = (b, g, x, y, z = 0, breit = 14) => { box(b, g, 'SFP-Käfig', PORT, x - breit / 2 - 0.8, x + breit / 2 + 0.8, y - 5.6, y + 5.6, z, z + 1); box(b, g, 'SFP innen', TIEF, x - breit / 2, x + breit / 2, y - 4.6, y + 4.6, z + 1, z + 1.1); };
/** Netzteil mit Kaltgerätestecker, Lüftergitter und Griff; Rückgabe: Mitte des Steckers */
function netzteil(b, g, x0, y0, w = 86, h = 40) {
  box(b, g, 'Netzteil', 'zink', x0, x0 + w, y0, y0 + h, 0, 3); box(b, g, 'C14-Stecker', TIEF, x0 + 6, x0 + 34, y0 + h / 2 - 11, y0 + h / 2 + 11, 3, 4.4); b.schild('Lüftergitter', 'luefter', { o: [x0 + w - 42, y0 + h / 2 - 17, 3.05], b: 34, h: 34, in: g });
  box(b, g, 'Griff', TASTE, x0 + w - 5, x0 + w - 1.5, y0 + 6, y0 + h - 6, 3, 13); box(b, g, 'Statusleuchte', GRUEN, x0 + 38, x0 + 41, y0 + h - 7, y0 + h - 4, 3, 3.4); return [x0 + 20, y0 + h / 2, 4.4];
}
/** Laufwerke: n je Reihe, hoch = stehende 2,5-Zoll-Schächte, sonst liegend */
function laufwerke(b, g, { x0, y0, nx, ny, dx, dy, hoch, stoff = RAHMEN, taste = TASTE }) {
  const w = dx - 1.4, h = dy - 1.6; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = x0 + i * dx, y = y0 + j * dy; box(b, g, 'Laufwerksrahmen', stoff, x, x + w, y, y + h, -1, 3.4);
    if (hoch) { box(b, g, 'Entriegelung', taste, x + 1.8, x + w - 1.8, y + h - 14, y + h - 2, 3.4, 5); for (let k = 0; k < 4; k++) box(b, g, 'Lüftungsschlitz', TIEF, x + 2.4, x + w - 2.4, y + 14 + k * 10, y + 20 + k * 10, 3.4, 3.45); }
    else { box(b, g, 'Entriegelung', taste, x + w - 13, x + w - 1.8, y + 1.6, y + h - 1.6, 3.4, 5); for (let k = 0; k < 4; k++) box(b, g, 'Lüftungsschlitz', TIEF, x + 5 + k * (w - 24) / 4, x + 5 + k * (w - 24) / 4 + (w - 24) / 4 - 3, y + 3, y + h - 3, 3.4, 3.45); } }
}
/** Metallrahmen um die Buchsen eines Felds: lochmitten [[x, y, b, h] …] */
const rahmen = (b, g, l, z, stoff = PORT) => { for (const [x, y, w, h] of l) b.prisma('Buchsenrahmen', stoff, { o: [0, 0, z], t: 0.5, kontur: feldMitte(x, y, w + 1.6, h + 1.6), loecher: [feldMitte(x, y, w, h)], in: g, still: true }); };
const leds = (b, g, art, x, y, w, h, z) => b.schild('Statusleuchten', `leds|${art}`, { o: [x, y, z], b: w, h, in: g });
/** Bedienteil rechts neben den Laufwerken: Ein-Taste, USB, Leuchten */
function bedienteil(b, g, x, h) { box(b, g, 'Bedienteil', RAHMEN, x - 8, x + 8, 2, h - 2, -1, 3); b.zylinder('Ein-Taste', BLAU, 8, 1, [x, h - 10, 3], 'z', { in: g, still: true }); b.zylinder('Ein-Taste', TASTE, 6, 1.6, [x, h - 10, 3], 'z', { in: g, still: true }); box(b, g, 'USB-Buchse', PORT, x - 3, x + 3, 6, 18, 3, 3.4); box(b, g, 'USB innen', TIEF, x - 2, x + 2, 7, 17, 3.4, 3.45); }
/** Anschlussfeld eines Servers: Netzteile rechts, Netzwerk in der Mitte, Erweiterungskarten links */
function serverRueck(b, g, he, T, { netzteile = 2, stehend = false } = {}) {
  const [r, ab] = rueck(b, g, T), h = H(he), strom = [], netz = []; box(b, r, 'Rückwand', 'zink', -217, 217, 0.6, h, 0, 1.2); const z = b.gruppe('Anschlüsse', [0, 0, 1.2], { in: r }), auf = ([x, y, d]) => ab([x, y, d + 1.2]);
  if (stehend) for (let i = 0; i < netzteile; i++) strom.push(auf(netzteil(b, z, -214 + i * 107, 3, 104, 40))); else if (he === 1) { strom.push(auf(netzteil(b, z, 36, 2, 86, 40)), auf(netzteil(b, z, 126, 2, 86, 40))); } else { strom.push(auf(netzteil(b, z, 126, 2, 86, 40)), auf(netzteil(b, z, 126, 45, 86, 40))); }
  const yn = stehend ? 56 : 12, xn = stehend ? -96 : -40; rj45(b, z, xn - 34, yn); for (const i of [0, 1]) { sfp(b, z, xn + i * 19, yn); netz.push(auf([xn + i * 19, yn, 1.1])); } box(b, z, 'VGA-Buchse', 'kunststoff:#2B4C8C', xn - 86, xn - 56, yn - 5, yn + 5, 0, 1.4); for (const i of [0, 1]) box(b, z, 'USB-Buchse', PORT, xn - 104, xn - 91, yn - 5 + i * 7, yn - 0.5 + i * 7, 0, 0.8);
  if (he > 1) for (let i = 0; i < (stehend ? 10 : 6); i++) { const x = (stehend ? -200 : -208) + i * (stehend ? 40 : 52), y0 = stehend ? h - 118 : 34; box(b, z, 'Slotblech', 'alu', x, x + (stehend ? 20 : 46), y0, y0 + (stehend ? 108 : 14), 0, 0.8); box(b, z, 'Slotblech Lüftung', TIEF, x + 5, x + (stehend ? 15 : 41), y0 + (stehend ? 10 : 5), y0 + (stehend ? 98 : 9), 0.8, 0.85); }
  else for (const x of [-208, -150]) { box(b, z, 'Slotblech', 'alu', x, x + 52, 24, 38, 0, 0.8); box(b, z, 'Slotblech Lüftung', TIEF, x + 5, x + 47, 29, 33, 0.8, 0.85); }
  return { strom, netz, mgmt: [auf([xn - 34, yn, 0.9])] };
}

/* ---------- Geräte ---------- */
function server1(b, g) { const T = 720; gehaeuse(b, g, 1, T); laufwerke(b, g, { x0: -196, y0: 2.6, nx: 5, ny: 2, dx: 75, dy: 19.6 }); leds(b, g, 'laufwerk|5|2', -196, 2.6, 375, 39.2, 5.05); bedienteil(b, g, 198, H(1)); box(b, g, 'Gerätefront', RAHMEN, -214, -199, 2, H(1) - 2, -1, 2.4); return serverRueck(b, g, 1, T); }
function server2(b, g) { const T = 760; gehaeuse(b, g, 2, T); laufwerke(b, g, { x0: -199, y0: 6, nx: 24, ny: 1, dx: 15.9, dy: 77, hoch: true }); leds(b, g, 'laufwerk|24|1', -199, 6, 381.6, 77, 5.05); bedienteil(b, g, 200, H(2)); box(b, g, 'Gerätefront', RAHMEN, -214, -201.5, 2, H(2) - 2, -1, 2.4); return serverRueck(b, g, 2, T); }
function speicher2(b, g) { const T = 640; gehaeuse(b, g, 2, T, 'zink', { ohren: HELL }); laufwerke(b, g, { x0: -205, y0: 3, nx: 4, ny: 3, dx: 102.6, dy: 27.8, stoff: 'kunststoff:#3A3D42', taste: 'kunststoff:#9AA0A6' }); leds(b, g, 'laufwerk|4|3', -205, 3, 410.4, 83.4, 5.05); return serverRueck(b, g, 2, T); }
function speicher4(b, g) { const T = 860, h = H(4); gehaeuse(b, g, 4, T, 'zink', { ohren: HELL }); b.prisma('Frontgitter', DUNKEL, { o: [-214, 3, 0], t: 1.2, kontur: rechteck(0, 0, 428, h - 6, 4), feld: { form: 'sechseck', loch: 5.5, teilung: 6.6, x: 214, y: (h - 6) / 2, b: 404, h: h - 34 }, in: g, still: true }); for (const s of [-1, 1]) b.rohr('Tragegriff', 'alu', 9, [[s * 150, 40, 1], [s * 150, 40, 34], [s * 150, h - 40, 34], [s * 150, h - 40, 1]], { ecke: 12, in: g, still: true }); leds(b, g, 'zeile|6', -60, h - 14, 60, 6, 1.3); return serverRueck(b, g, 4, T, { netzteile: 4, stehend: true }); }
function gpu(b, g) { const T = 880, h = H(4); gehaeuse(b, g, 4, T, 'zink', { ohren: 'pulver:#8C8371' }); b.prisma('Frontgitter', 'pulver:#8C8371', { o: [-214, 58, 0], t: 3, kontur: rechteck(0, 0, 428, h - 61, 5), feld: { form: 'sechseck', loch: 9, teilung: 10.4, x: 214, y: (h - 61) / 2, b: 404, h: h - 82 }, in: g, still: true });
  for (let i = 0; i < 4; i++) b.schild('Lüfter', 'luefter', { o: [-205 + i * 104, 66, -13], b: 98, h: 98, in: g }); laufwerke(b, g, { x0: -205, y0: 4, nx: 8, ny: 2, dx: 46, dy: 25 }); leds(b, g, 'laufwerk|8|2', -205, 4, 368, 50, 5.05); bedienteil(b, g, 190, 54); return serverRueck(b, g, 4, T, { netzteile: 4, stehend: true }); }
/** Switch 1 HE: 48 × RJ45 und 6 Uplinks oder 32 große Käfige */
function switchFront(b, g, art, y0 = 0) {
  const h = H(1), vorn = [], uplink = [], lo = [], xb = i => -207 + i * 14 + Math.floor(i / 6) * 4; if (art === 'rj') { for (let i = 0; i < 24; i++) for (const j of [1, 0]) { const x = xb(i) + 7, y = 11.5 + j * 17.5; lo.push(feldMitte(x + 214, y - 1, 11.8, 10.4)); vorn.push([x, y0 + y, 2]); } for (let i = 0; i < 3; i++) for (const j of [1, 0]) { const x = 156 + i * 21, y = 11.5 + j * 17.5; lo.push(feldMitte(x + 214, y - 1, 17.6, 9.4)); uplink.push([x, y0 + y, 2]); } }
  else for (let i = 0; i < 16; i++) for (const j of [1, 0]) { const x = -194 + i * 23.6 + Math.floor(i / 4) * 3, y = 11.5 + j * 17.5; lo.push(feldMitte(x + 214, y - 1, 19.4, 10)); (j === 1 && i > 13 ? uplink : vorn).push([x, y0 + y, 2]); }
  b.prisma('Portfeld', DUNKEL, { o: [-214, y0 + 1, 0], t: 2, kontur: rechteck(0, 0, 428, h - 1.4, 1), loecher: lo, in: g, still: true }); rahmen(b, g, [...vorn, ...uplink].map(([x, y], i) => [x, y - 1, art === 'rj' ? (i < 48 ? 11.8 : 17.6) : 19.4, art === 'rj' ? (i < 48 ? 10.4 : 9.4) : 10]), 2); leds(b, g, art === 'rj' ? 'ports|24' : 'ports|16', art === 'rj' ? -207 : -204, y0 + 18.4, art === 'rj' ? 348 : 392, 3.2, 2.05); return { vorn, uplink };
}
function switchRueck(b, g, T) { const [r, ab] = rueck(b, g, T), strom = []; box(b, r, 'Rückwand', 'zink', -217, 217, 0.6, H(1), 0, 1); const z = b.gruppe('Anschlüsse', [0, 0, 1], { in: r }); for (const x of [-212, 126]) strom.push(ab((([x2, y2, z2]) => [x2, y2, z2 + 1])(netzteil(b, z, x, 2, 86, 40)))); for (let i = 0; i < 4; i++) { box(b, z, 'Lüftermodul', DUNKEL, -120 + i * 60, -64 + i * 60, 3, 41, 0, 2); b.schild('Lüftergitter', 'luefter', { o: [-109 + i * 60, 5, 2.05], b: 34, h: 34, in: z }); } return strom; }
function switch48(b, g) { const T = 420; gehaeuse(b, g, 1, T, MITTEL); const p = switchFront(b, g, 'rj'); return { ...p, strom: switchRueck(b, g, T) }; }
function switch32(b, g) { const T = 520; gehaeuse(b, g, 1, T, MITTEL); const p = switchFront(b, g, 'qsfp'); return { ...p, strom: switchRueck(b, g, T) }; }
/** Modularer Switch 8 HE: 5 Linienkarten, Steuerung, 4 Netzteile */
function core(b, g) { const T = 620, h = H(8); gehaeuse(b, g, 8, T, MITTEL); const vorn = [], uplink = []; for (let i = 0; i < 5; i++) { const y = 3 * HE + i * HE, p = switchFront(b, g, i < 3 ? 'qsfp' : 'rj', y); vorn.push(...p.vorn); uplink.push(...p.uplink); for (const s of [-1, 1]) box(b, g, 'Kartenhebel', TASTE, s * 211 - 3, s * 211 + 3, y + 8, y + 36, 2, 9); }
  box(b, g, 'Steuerkarte', DUNKEL, -214, 214, 2 * HE + 1, 3 * HE - 1, 0, 2); leds(b, g, 'zeile|8', -200, 2 * HE + 18, 90, 6, 2.05); for (const x of [-60, -42]) rj45(b, g, x, 2.5 * HE, 2); for (let i = 0; i < 4; i++) { const x = -213 + i * 107; box(b, g, 'Netzteil', DUNKEL, x, x + 105, 3, 2 * HE - 2, 0, 3); b.schild('Lüftergitter', 'luefter', { o: [x + 14, 10, 3.05], b: 66, h: 66, in: g }); box(b, g, 'Netzteilgriff', TASTE, x + 92, x + 99, 18, 70, 3, 16); }
  const [r, ab] = rueck(b, g, T), strom = []; box(b, r, 'Rückwand', 'zink', -217, 217, 0.6, h, 0, 1); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { box(b, r, 'Lüftereinschub', DUNKEL, -210 + i * 141, -72 + i * 141, 96 + j * 126, 218 + j * 126, 1, 4); b.schild('Lüftergitter', 'luefter', { o: [-198 + i * 141, 100 + j * 126, 4.05], b: 114, h: 114, in: r }); }
  for (let i = 0; i < 4; i++) { const x = -160 + i * 107; box(b, r, 'C20-Stecker', TIEF, x - 16, x + 16, 30, 56, 1, 3); strom.push(ab([x, 43, 3])); } return { vorn, uplink, strom }; }
/** Patchfelder: kat 24, kat 48, LWL 24 × LC-Duplex */
function patch(b, g, art) {
  const h = H(1), vorn = [], hinten = [], lo = []; gehaeuse(b, g, 1, 34, 'zink', { front: false }); const zwei = art === 'kat48', n = 24, dx = zwei || art === 'lwl' ? 16.6 : 17.4, x0 = -(n - 1) / 2 * dx - (zwei ? 0 : 0);
  for (let i = 0; i < n; i++) for (const j of zwei ? [1, 0] : [0]) { const x = x0 + i * dx + Math.floor(i / 6) * 2 - 3, y = zwei ? 11.5 + j * 19.5 : art === 'lwl' ? 20 : 17.5; lo.push(feldMitte(x + 214, y - 1, art === 'lwl' ? 13.4 : 14.8, art === 'lwl' ? 10 : 14.4)); vorn.push([x, y, 2.4]); hinten.push([x, y, -36]);
    if (art === 'lwl') { box(b, g, 'LC-Kupplung', 'kunststoff:#1FA3B4', x - 6.6, x + 6.6, y - 4.9, y + 4.9, -10, 2.4); for (const q of [-3.1, 3.1]) box(b, g, 'LC-Öffnung', TIEF, x + q - 2.2, x + q + 2.2, y - 2.8, y + 2.8, 2.4, 2.45); } else { box(b, g, 'Keystone-Modul', 'kunststoff:#7D8288', x - 7.3, x + 7.3, y - 7.1, y + 7.1, -12, 2.4); box(b, g, 'RJ45 innen', TIEF, x - 5.9, x + 5.9, y - 4.9, y + 4.4, 2.4, 2.45); } }
  b.prisma('Patchfeld Front', DUNKEL, { o: [-214, 1, 0], t: 2, kontur: rechteck(0, 0, 428, h - 1.4, 1), loecher: lo, in: g, still: true }); b.schild('Beschriftungsstreifen', `nummern|24|${zwei ? 'k' : 'n'}`, { o: [x0 - dx / 2 - 3, zwei ? 19.6 : 32, 2.05], b: n * dx + 6, h: zwei ? 3.4 : 7, in: g }); box(b, g, 'Kabelabfangschiene', 'zink', -210, 210, 4, 7, -110, -34); return { vorn, hinten };
}
function firewall(b, g) { const T = 380, h = H(1), vorn = [], lo = []; gehaeuse(b, g, 1, T, HELL, { ohren: HELL }); for (let i = 0; i < 8; i++) for (const j of [1, 0]) { const x = 30 + i * 15, y = 11.5 + j * 17.5; lo.push(feldMitte(x + 214, y - 1, 11.8, 10.4)); vorn.push([x, y, 2]); } for (let i = 0; i < 3; i++) for (const j of [1, 0]) lo.push(feldMitte(163 + i * 18 + 214, 10.5 + j * 17.5, 14.4, 9.4)); rahmen(b, g, vorn.map(([x, y]) => [x, y - 1, 11.8, 10.4]), 2, MITTEL); b.prisma('Gerätefront', HELL, { o: [-214, 1, 0], t: 2, kontur: rechteck(0, 0, 428, h - 1.4, 1), loecher: lo, in: g, still: true });
  box(b, g, 'Anzeigerahmen', TIEF, -190, -120, 8, 36, 2, 3, 2); b.schild('Anzeige', 'text|Firewall|#BFE6FF|#0D2C44', { o: [-187, 11, 3.05], b: 64, h: 22, in: g }); leds(b, g, 'zeile|6', -104, 19, 60, 6, 2.05); return { vorn, uplink: [[163, 29, 2]], strom: switchRueck(b, g, T) }; }
function kvm(b, g) { const T = 560; gehaeuse(b, g, 1, T, DUNKEL); box(b, g, 'Schubladenfront', RAHMEN, -214, 214, 1.4, H(1) - 1, 0, 14, 3); box(b, g, 'Griffmulde', TIEF, -52, 52, 10, 32, 14, 14.1); b.schild('Beschriftung', 'text|Konsole|#C9CED3', { o: [70, 16, 14.05], b: 60, h: 11, in: g }); for (const s of [-1, 1]) box(b, g, 'Verriegelung', TASTE, s * 188 - 11, s * 188 + 11, 14, 30, 14, 17); const [r, ab] = rueck(b, g, T); rj45(b, r, 60, 20); box(b, r, 'C14-Stecker', TIEF, -120, -92, 9, 31, 0, 1.6); return { strom: [ab([-106, 20, 1.6])], netz: [ab([60, 20, 0.9])] }; }
function band(b, g) { const T = 700, h = H(3); gehaeuse(b, g, 3, T, MITTEL); box(b, g, 'Bibliotheksfront', RAHMEN, -214, 214, 1.4, h - 1, 0, 8, 4); for (const s of [-1, 1]) { box(b, g, 'Magazin', TIEF, s * 130 - 72, s * 130 + 72, 14, 118, 8, 10); for (let i = 0; i < 4; i++) box(b, g, 'Magazinfach', MITTEL, s * 130 - 66, s * 130 + 66, 20 + i * 24, 40 + i * 24, 10, 11); } b.schild('Anzeige', 'bildschirm|Archiv', { o: [-44, 62, 8.05], b: 88, h: 56, in: g }); leds(b, g, 'zeile|4', -30, 40, 60, 6, 8.05); const [r, ab] = rueck(b, g, T); const strom = [ab(netzteil(b, r, 40, 4)), ab(netzteil(b, r, 128, 4))]; sfp(b, r, -120, 20); return { strom, netz: [ab([-120, 20, 1.1])] }; }
const usv = anzeige => (b, g) => { usvModul(b, g, { he: 3, anzeige, T: 640 }); const [r, ab] = rueck(b, g, 640); if (!anzeige) return {}; for (let i = 0; i < 2; i++) box(b, r, 'C19-Ausgang', TIEF, -60 + i * 44, -28 + i * 44, 40, 66, 0, 1); return { strom: [ab([-150, 40, 1])] }; };

const G = { server: 'Server', speicher: 'Speicher', netz: 'Netzwerk', patch: 'Verkabelung', strom: 'Strom und Bedienung' };
export const GRUPPEN = G;
export const TECHNIK = {
  sa: { name: 'Server 1 HE', kurz: 'Server', gruppe: 'server', he: 1, tiefe: 720, kg: 17, watt: 350, bauen: server1 }, sb: { name: 'Server 2 HE', kurz: 'Server', gruppe: 'server', he: 2, tiefe: 760, kg: 27, watt: 550, bauen: server2 }, sg: { name: 'GPU-Server 4 HE', kurz: 'GPU-Server', gruppe: 'server', he: 4, tiefe: 880, kg: 52, watt: 3000, bauen: gpu },
  da: { name: 'Speicher 2 HE', kurz: 'Speicher', gruppe: 'speicher', he: 2, tiefe: 640, kg: 29, watt: 300, bauen: speicher2 }, db: { name: 'Speicher 4 HE', kurz: 'Speicher', gruppe: 'speicher', he: 4, tiefe: 860, kg: 90, watt: 900, bauen: speicher4 }, dt: { name: 'Bandbibliothek 3 HE', kurz: 'Bandbibliothek', gruppe: 'speicher', he: 3, tiefe: 700, kg: 32, watt: 120, bauen: band },
  na: { name: 'Switch 48 Ports', kurz: 'Switch', gruppe: 'netz', he: 1, tiefe: 420, kg: 7, watt: 150, bauen: switch48 }, nb: { name: 'Spine-Switch 32 Ports', kurz: 'Spine-Switch', gruppe: 'netz', he: 1, tiefe: 520, kg: 11, watt: 450, bauen: switch32 }, nc: { name: 'Core-Switch 8 HE', kurz: 'Core-Switch', gruppe: 'netz', he: 8, tiefe: 620, kg: 95, watt: 2400, bauen: core }, nf: { name: 'Firewall', kurz: 'Firewall', gruppe: 'netz', he: 1, tiefe: 380, kg: 6, watt: 90, bauen: firewall },
  pa: { name: 'Patchfeld 24 × Kupfer', kurz: 'Patchfeld 24', gruppe: 'patch', he: 1, tiefe: 110, kg: 1.5, watt: 0, bauen: (b, g) => patch(b, g, 'kat24') }, pb: { name: 'Patchfeld 48 × Kupfer', kurz: 'Patchfeld 48', gruppe: 'patch', he: 1, tiefe: 110, kg: 2, watt: 0, bauen: (b, g) => patch(b, g, 'kat48') }, pl: { name: 'Patchfeld 24 × Glasfaser', kurz: 'Glasfaser', gruppe: 'patch', he: 1, tiefe: 110, kg: 2.5, watt: 0, bauen: (b, g) => patch(b, g, 'lwl') },
  ua: { name: 'USV 3 HE', kurz: 'USV', gruppe: 'strom', he: 3, tiefe: 640, kg: 38, watt: 0, bauen: usv(true) }, ub: { name: 'Batteriemodul 3 HE', kurz: 'Batterie', gruppe: 'strom', he: 3, tiefe: 640, kg: 62, watt: 0, bauen: usv(false) }, uk: { name: 'Bedienkonsole 1 HE', kurz: 'Konsole', gruppe: 'strom', he: 1, tiefe: 560, kg: 12, watt: 30, bauen: kvm },
};
/** Gerät als gemeinsamer Baustein einsetzen; Rückgabe: Anschlüsse in der Lage der Gruppe „ziel“ */
export function geraet(b, ziel, id, [x, y, z]) {
  const t = TECHNIK[id], q = b.baustein(`technik|${id}`, t.name, g => t.bauen(b, g) || {}, { pos: [x, y, z], in: ziel }), ab = l => (l || []).map(p => [p[0] + x, p[1] + y, p[2] + z]);
  return { id, gruppe: t.gruppe, x, y, z, he: t.he, vorn: ab(q.vorn), uplink: ab(q.uplink), netz: ab(q.netz), strom: ab(q.strom), hinten: ab(q.hinten), mgmt: ab(q.mgmt) };
}
void X; void Y; void Z; void NX; void kreis;
