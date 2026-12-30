/* =====================================================================
   21-Zoll-Technik für das OCP Rack: Server, GPU-Träger, Switch, Powershelf, Batterien … als neutrale Geräte (kein Lieferumfang)
   ---------------------------------------------------------------------
   OCP_TECHNIK[id]   { name, kurz, gruppe, he (in OU zu 48 mm), tiefe (mm ab Rastkante), kg, watt, wattMax, fluessig (Anteil der Wärme im Wasser, 0–1),
                       luft: { richtung, m3h }, liefert (kW an die Stromschiene), puffer (kW, 4 Minuten), quelle, bauen(b, g) }
                     Gleicher Aufbau wie TECHNIK in technik.js, dazu einheit: 48 und weite: 21. Richtwerte zum Planen, keine Herstellerangaben.
   geraet21(b, ziel, id, [x, y, z])   setzt ein Gerät ein: Nullpunkt Mitte des Einbaufelds, Auflagefläche der Schiene, Rastkante (Datum A), z nach vorn
   lesenOcp, schreibenOcp             Kurztext „7o4.11o4“ (unterste OU und Kennung), wie in belegung.js
   belegungOcp(w)                     Plan aus Bestückung, Anzahl der Powershelves und Batterien, auf Wunsch mit Beispielgeräten
   bilanz(plaetze)                    Leistung, Wärme in Wasser und Luft, Gewicht, Leistung der Powershelves

   Quellen der Richtwerte
     Breite, Höhe, Tiefe     Open Compute Project, ORV3 IT Gear Design Guide Rev 02 und ORV3 Power Shelf Rev 1.0.1 (masse.js, Gruppe ocp)
     o4, o8                  Systemhandbücher von 8-GPU-Systemen: 14,3 bis 15 kW, Ausführung für die Stromschiene 123 kg; o4: 4 OU mit Kupplung UQD06
     o3                      Datenblatt 2 OU mit drei Knoten: bis 1.600 W je Knoten
     on                      Messberichte zu Switches mit 51,2 Tbit/s: typisch 1.500 W, 20 bis 25 kg
     op                      ORV3 Power Shelf: 6 Netzteile zu 3 kW, 15 kW bei N+1, Wirkungsgrad 96,5 % und mehr, 100 CFM Luft
     ob                      ORV3-Batterieeinschub: 6 Module zu 3 kW (5+1), 15 kW für 4 Minuten
     fluessig                NREL-Messung an direkt gekühlten Servern: 93 bis 98 %; üblich sind 50 bis 80 %, für GPU-Träger 85 bis 90 % angesetzt
     Übrige Werte            Annahme (o1, o2: Leistung und Gewicht; op, ob, o0: Gewicht)
   ===================================================================== */
import { X, Y, Z, NZ, rechteck, feldMitte, kreis, langloch } from './kern.js';
import { mass } from './masse.js';

const M = n => mass('ocp', n), OU = M('ou'), G = M('geraet'), B = G.b / 2, T0 = G.tiefe;
/** Höhe eines Geräts über n OpenU */
export const hoehe21 = n => n * OU - (n <= 4 ? G.bis4 : n <= 7 ? G.bis7 : G.bis10);
const DUNKEL = 'pulver:#2B2E32', SCHIEFER = 'pulver:#5C6167', SILBER = 'pulver:#A7ACB1', BLECH = 'zink', TIEF = 'kunststoff:#0F1012', RAHMEN = 'kunststoff:#24272B', LASCHE = 'kunststoff:#5FA93B', BLAU = 'kunststoff:#4E86B8', PORT = 'edelstahl', GRUEN = 'led:#5BE04B', PAPIER = 'kunststoff:#E4E7E9';

/* ---------- Gemeinsame Teile ---------- */
const box = (b, g, name, stoff, x0, x1, y0, y1, z0, z1, r = 0) => b.kasten(name, stoff, x0, x1, y0, y1, z0, z1, { in: g, still: true, ...(r ? { r, achse: 'z' } : {}) });
/** Gitterblech mit Sechseckfeld, in der Fernansicht nur eine dunkle Fläche */
function gitter(b, g, x0, x1, y0, y1, z, { loch = 6, stoff = DUNKEL, schacht = true } = {}) {
  if (b.fern) { box(b, g, 'Lüftungsgitter', TIEF, x0, x1, y0, y1, z - 1, z + 0.2); return; }
  const w = x1 - x0, h = y1 - y0;
  if (schacht) box(b, g, 'Schacht', TIEF, x0, x1, y0, y1, z - 8, z - 7);
  b.prisma('Lüftungsgitter', stoff, { o: [x0, y0, z - 1.2], t: 1.2, kontur: rechteck(0, 0, w, h, 1), feld: { form: 'sechseck', loch, teilung: loch * 1.17, x: w / 2, y: h / 2, b: w - 8, h: h - 6 }, in: g, still: true });
}
/** Bügelgriff aus Rundstahl, x fest, senkrecht oder waagerecht */
const buegel = (b, g, a, c, tiefe = 40, d = 7, stoff = PORT) => b.fern || b.rohr('Bügelgriff', stoff, d, [a, [a[0], a[1], a[2] + tiefe], [c[0], c[1], c[2] + tiefe], c], { ecke: 9, in: g, still: true });
/** Grüne Entriegelung an einem Einschub: senkrechte Lasche mit Griffkante */
function entriegelung(b, g, x, y0, y1, z) {
  box(b, g, 'Entriegelung', LASCHE, x - 3.5, x + 3.5, y0, y1, z, z + 5, 1);
  if (!b.fern) for (const y of [y0 + 3, y1 - 8]) box(b, g, 'Entriegelung', LASCHE, x - 3.5, x + 9, y, y + 5, z + 5, z + 13, 1);
}
/** Rasthebel mit blauer Greiffläche, liegt vor der Front */
function rasthebel(b, g, x0, x1, y, z) {
  box(b, g, 'Rasthebel', SILBER, x0, x1, y - 5, y + 5, z, z + 5, 2);
  box(b, g, 'Greiffläche', BLAU, x1 - 24, x1, y - 6, y + 6, z + 5, z + 9, 2);
}
const lampen = (b, g, n, x, y, z, dx = 9) => { if (!b.fern) for (let i = 0; i < n; i++) b.zylinder('Statusleuchte', GRUEN, 3, 0.6, [x + i * dx, y, z], 'z', { in: g, still: true }); };
/** Buchse mit dunkler Öffnung */
function buchse(b, g, x, y, w, h, z) {
  if (b.fern) { box(b, g, 'Buchse', TIEF, x - w / 2, x + w / 2, y - h / 2, y + h / 2, z, z + 0.4); return; }
  b.prisma('Buchse', PORT, { o: [0, 0, z], t: 1, kontur: feldMitte(x, y, w + 2, h + 2), loecher: [feldMitte(x, y, w, h)], in: g, still: true });
  box(b, g, 'Buchse innen', TIEF, x - w / 2, x + w / 2, y - h / 2, y + h / 2, z, z + 0.15);
}
const rj45 = (b, g, x, y, z) => buchse(b, g, x, y, 12, 9.5, z);

/** Gehäuse über n OpenU: Wanne und Deckel aus verzinktem Blech, Front dunkel, Kontakt zur Stromschiene hinten, Kupplungen für Vor- und Rücklauf.
    Rückgabe: Anschlüsse in Gerätelage */
function gehaeuse21(b, g, n, { stoff = BLECH, front = DUNKEL, wasser = false, tiefe = T0, kontakt = true } = {}) {
  const h = hoehe21(n), aus = { vorn: [], netz: [], wasser: [] };
  box(b, g, 'Gerätegehäuse', stoff, -B, B, 0, h, -tiefe, -12);
  box(b, g, 'Frontrahmen', front, -B, B, 0, h, -12, 0);
  if (!b.fern) {
    box(b, g, 'Deckelkante', SCHIEFER, -B + 1, B - 1, h, h + 0.3, -46, -14);
    if (kontakt) {
      // Der Stecker greift von vorn zwischen die Erdungsschenkel der Stromschiene (Spalt 20)
      const y = 6, k = Math.min(36, h - 10);
      box(b, g, 'Steckerplatte', DUNKEL, -40, 40, y - 2, y + k + 2, -tiefe - 3, -tiefe);
      for (const s of [-1, 1]) box(b, g, 'Kontakt 48 V', 'kunststoff:#1B1D20', s > 0 ? 3.6 : -8.6, s > 0 ? 8.6 : -3.6, y, y + k, -tiefe - 28, -tiefe - 3, 1);
    }
    for (const x of [-190, 190]) gitterHinten(b, g, x, h, tiefe);
  }
  if (wasser) for (const [s, farbe, name] of [[-1, '#2F7FD0', 'Vorlauf'], [1, '#C8372D', 'Rücklauf']]) {
    const x = s * 95, y = n < 4 ? 24 : 94;
    if (!b.fern) {
      b.dreh(`Kupplung ${name}`, PORT, [[22, 5], [17, 9]], [x, y, -tiefe], '-z', { in: g, still: true });
      b.zylinder('Kennring', `kunststoff:${farbe}`, 19, 2.5, [x, y, -tiefe - 5], '-z', { in: g, still: true });
    }
    aus.wasser.push([x, y, -tiefe - 14]);
  }
  return aus;
}
/** Luftaustritt auf der Rückseite */
function gitterHinten(b, g, x, h, tiefe) {
  const w = 110, hh = h - 12;
  b.prisma('Luftaustritt', DUNKEL, { o: [x + w / 2, 6, -tiefe], u: [-1, 0, 0], v: Y, t: 1, kontur: rechteck(0, 0, w, hh, 1), loecher: Array.from({ length: Math.max(1, Math.floor((hh - 6) / 11)) }, (_, i) => langloch(w / 2, 9 + i * 11, w - 14, 6)), in: g, still: true });
}

/* ---------- Geräte ---------- */
/** 1 OU: vier Laufwerke links, Lüftungsfeld, Netzwerkkarte rechts */
function server1(b, g) {
  const h = hoehe21(1), aus = gehaeuse21(b, g, 1, { wasser: true });
  for (let i = 0; i < 4; i++) {
    const x = -232 + i * 47;
    box(b, g, 'Laufwerk', SILBER, x, x + 44, 6, h - 6, 0, 4, 1);
    if (!b.fern) { box(b, g, 'Schlitz', TIEF, x + 5, x + 30, 11, 34, 4, 4.2); box(b, g, 'Entriegelung', LASCHE, x + 35, x + 41, 9, 36, 4, 7, 1); }
  }
  gitter(b, g, -34, 92, 5, h - 5, 0.6);
  box(b, g, 'Netzwerkkarte', SCHIEFER, 100, 238, 5, h - 5, 0, 2);
  for (const x of [122, 152]) { buchse(b, g, x, 24, 20, 12, 2); aus.netz.push([x, 24, 3]); }
  rj45(b, g, 182, 24, 2); aus.mgmt = [[182, 24, 3]];
  lampen(b, g, 3, 204, 33, 2);
  entriegelung(b, g, 226, 8, h - 8, 2);
  for (const s of [-1, 1]) buegel(b, g, [s * 255, 9, 0], [s * 255, h - 9, 0], 34);
  return aus;
}
/** 2 OU, luftgekühlt: zwei Schlitten übereinander mit Hebel und Schildfeld, dazwischen Leiste mit Leuchten */
function server2(b, g) {
  const h = hoehe21(2), aus = gehaeuse21(b, g, 2);
  box(b, g, 'Leuchtenleiste', TIEF, -B + 2, B - 2, h - 17, h - 3, 0, 1);
  lampen(b, g, 7, -246, h - 10, 1, 8);
  for (const [i, y] of [[0, 4], [1, 41]]) {
    box(b, g, 'Schlitten', SILBER, -246, B - 6, y, y + 33, 0, 6, 2);
    if (!b.fern) {
      box(b, g, 'Sicke', SCHIEFER, -238, 150, y + 6, y + 13, 6, 6.3);
      b.rohr('Rasthebel', PORT, 6, [[-190, y + 25, 6], [-186, y + 25, 26], [-120, y + 14, 30], [-40, y + 25, 26], [-36, y + 25, 6]], { ecke: 12, in: g, still: true });
      for (const q of [0, 1]) box(b, g, 'Schildfeld', PAPIER, 176, 246, y + 5 + q * 13, y + 16 + q * 13, 6, 6.4);
    }
    rj45(b, g, 164, y + 24, 6); aus.netz.push([164, y + 24, 7]); if (!i) aus.mgmt = [[164, y + 24, 7]];
  }
  if (!b.fern) box(b, g, 'Greiffläche', BLAU, -70, -36, h - 16, h - 4, 1, 9, 2);
  box(b, g, 'Seitenlasche', SCHIEFER, -B, -249, 10, h - 14, 0, 14, 1);
  return aus;
}
/** 2 OU: Trägerblech mit drei Knoten nebeneinander, jeder einzeln ziehbar */
function traeger3(b, g) {
  const h = hoehe21(2), aus = gehaeuse21(b, g, 2, { wasser: true }), w = (G.b - 12) / 3;
  for (let i = 0; i < 3; i++) {
    const x = -B + 6 + i * w, silber = i === 1;
    box(b, g, 'Knoten', silber ? SILBER : SCHIEFER, x + 1.5, x + w - 1.5, 4, h - 4, 0, 5, 2);
    if (silber) { if (!b.fern) for (const y of [16, 30, 44, 58, 72]) box(b, g, 'Sicke', DUNKEL, x + 14, x + w - 34, y, y + 4, 5, 5.2); } else gitter(b, g, x + 10, x + w - 52, 8, h - 34, 6.4, { stoff: SCHIEFER });
    box(b, g, 'Kennstreifen', LASCHE, x + 12, x + 74, h - 24, h - 16, 5, 6.2, 1);
    lampen(b, g, 4, x + 86, h - 20, 5, 8);
    entriegelung(b, g, x + w - 14, 14, h - 18, 5);
    rj45(b, g, x + w - 34, 24, 5); aus.netz.push([x + w - 34, 24, 6]);
  }
  aus.mgmt = [aus.netz[0]];
  box(b, g, 'Seitenlasche', SCHIEFER, -B, -B + 5, 12, h - 12, 0, 20, 1);
  return aus;
}
/** Rechenteil eines GPU-Trägers: Leiste mit Buchsen, Griffe, drei grüne Entriegelungen */
function rechenteil(b, g, y, h, aus) {
  box(b, g, 'Rechenteil', SCHIEFER, -B + 3, B - 3, y, y + h, 0, 6, 1);
  box(b, g, 'Anschlussleiste', SILBER, -218, B - 6, y + h - 17, y + h - 2, 6, 8, 1);
  for (const x of [-150, -124, -72, -46, 150, 212]) { buchse(b, g, x, y + h - 9.5, 12, 9, 8); aus.netz.push([x, y + h - 9.5, 9]); }
  if (!b.fern) { box(b, g, 'Schlitz', TIEF, -206, 236, y + 7, y + 12, 6, 6.2); box(b, g, 'Schlitz', TIEF, -206, 236, y + 16, y + 21, 6, 6.2); }
  for (const x of [-134, -8, 118]) entriegelung(b, g, x, y + 4, y + h - 19, 6);
  box(b, g, 'Griffplatte', SILBER, -B + 3, -222, y + 2, y + h - 2, 6, 10, 2);
  buegel(b, g, [-244, y + 7, 10], [-244, y + h - 7, 10], 38);
  if (!b.fern) box(b, g, 'Greiffläche', BLAU, 206, 236, y + 5, y + 14, 6, 13, 2);
}
/** GPU-Teil: Gitter links, Rippe, geschlossene Frontplatte, Rasthebel quer */
function gpuTeil(b, g, y, h) {
  box(b, g, 'GPU-Teil', SCHIEFER, -B + 3, B - 3, y, y + h, 0, 4, 1);
  gitter(b, g, -236, -128, y + 5, y + h - 5, 6, { loch: 8 });
  box(b, g, 'Rippe', SILBER, -124, -88, y + 3, y + h - 3, 4, 14, 2);
  box(b, g, 'Frontplatte', 'pulver:#6B7076', -86, B - 8, y + 4, y + h - 4, 4, 7, 2);
  if (!b.fern) box(b, g, 'Sicke', DUNKEL, -76, B - 18, y + h - 26, y + h - 22, 7, 7.2);
  buegel(b, g, [-251, y + 8, 4], [-251, Math.min(y + h - 8, y + 120), 4], 40);
  if (!b.fern) rasthebel(b, g, -230, -60, y + h - 12, 14);
}
/** 4 OU: acht GPUs, direkt mit Wasser gekühlt */
function gpu4(b, g) { const h = hoehe21(4), aus = gehaeuse21(b, g, 4, { wasser: true }); gpuTeil(b, g, 3, h - 54); rechenteil(b, g, h - 49, 46, aus); aus.mgmt = [aus.netz[5]]; return aus; }
/** 8 OU: zwei Rechenteile über dem GPU-Teil */
function gpu8(b, g) {
  const h = hoehe21(8), aus = gehaeuse21(b, g, 8, { wasser: true });
  const hg = (h - 58) / 2;
  gpuTeil(b, g, 3, hg - 2); gpuTeil(b, g, 3 + hg, hg - 2);
  rechenteil(b, g, h - 52, 49, aus); aus.mgmt = [aus.netz[5]]; return aus;
}
/** 1 OU: Switch mit 64 Buchsen in zwei Reihen */
function switch1(b, g) {
  const h = hoehe21(1), aus = gehaeuse21(b, g, 1, { front: 'pulver:#1B1D20', stoff: DUNKEL }), lo = [];
  for (let i = 0; i < 32; i++) for (const j of [0, 1]) { const x = -236 + i * 14.1 + Math.floor(i / 8) * 4, y = 13 + j * 18; lo.push(feldMitte(x + B, y, 12, 13)); aus.vorn.push([x, y, 2]); }
  if (b.fern) box(b, g, 'Portfeld', TIEF, -244, 220, 6, 38, 0, 1);
  else {
    b.prisma('Portblende', 'pulver:#33363B', { o: [-B, 0, 0.4], t: 1.4, kontur: rechteck(0, 1, G.b, h - 1, 1), loecher: lo, in: g, still: true });
    box(b, g, 'Buchsen innen', TIEF, -B + 2, B - 2, 2, h - 2, 0, 0.4);
    b.schild('Portleuchten', 'leds|zeile|32', { o: [-243, 21, 1.85], b: 462, h: 2.4, in: g });
  }
  rj45(b, g, 236, 13, 1.8); aus.mgmt = [[236, 13, 3]]; aus.netz = aus.vorn; aus.uplink = aus.vorn.slice(-8);
  lampen(b, g, 3, 228, 34, 1.8, 8);
  return aus;
}
/** Netzteil oder Batteriemodul im Einschub */
function modul(b, g, x, w, h, z, { batterie = false } = {}) {
  const q = b.gruppe(batterie ? 'Batteriemodul' : 'Netzteil', [x, 2.5, z], { in: g }), sch = still => ({ in: q, still });
  b.kasten(batterie ? 'Batteriemodul' : 'Netzteilgehäuse', 'zink', 0, w, 0, h, -520, -2, sch(true));
  box(b, q, 'Modulfront', batterie ? DUNKEL : SCHIEFER, 0, w, 0, h, -2, 0);
  if (!b.fern) gitter(b, q, 15, w - 16, 3, h - 3, 1.4, { loch: 5, stoff: batterie ? DUNKEL : SILBER, schacht: false });
  entriegelung(b, q, 7, 3, h - 3, 0);
  if (!b.fern) {
    b.rohr('Modulgriff', LASCHE, 6, [[w - 9, 5, 0], [w - 9, 5, 24], [w - 9, h - 5, 24], [w - 9, h - 5, 0]], { ecke: 6, in: q, still: true });
    b.zylinder('Statusleuchte', GRUEN, 3, 0.6, [w - 16, h - 5, 1.4], 'z', { in: q, still: true });
  }
  return q;
}
/** Einschub 1 OU für sechs Module: Wanne, Deckel mit Sicken, Überwachung links, Bügelgriffe. gezogen: Weg des dritten Moduls nach vorn */
export function einschub(b, g, { batterie = false, gezogen = 0 } = {}) {
  const [bs, hs, , tg] = M('shelf'), [nb, nh] = M('netzteil'), aus = { vorn: [], netz: [], wasser: [] };
  if (b.fern) box(b, g, 'Einschubgehäuse', BLECH, -bs / 2, bs / 2, 0, hs, -tg, -4);
  else {
    b.wanne('Einschubwanne', BLECH, { o: [-bs / 2, 0, -tg], u: X, v: Z, b: bs, h: tg - 2, t: 1.2, r: 1.2, kanten: { links: [hs - 1], rechts: [hs - 1] }, in: g, still: true });
    b.prisma('Einschubdeckel', BLECH, { o: [-bs / 2 + 0.2, hs - 1, -2], u: X, v: NZ, t: 1, kontur: rechteck(0, 0, bs - 0.4, tg - 2, 2), in: g, still: true });
    for (const x of [-90, 90]) b.prisma('Sicke', BLECH, { o: [x, hs, -40], u: X, v: NZ, t: 1.2, kontur: langloch(0, 260, 460, 26, true), in: g, still: true });
    box(b, g, 'Rückwand', BLECH, -bs / 2 + 1.4, bs / 2 - 1.4, 1.4, hs - 1.2, -tg, -tg + 1.2);
    for (const s of [-1, 1]) box(b, g, 'Kontakt 48 V', 'kunststoff:#1B1D20', s > 0 ? 3.6 : -8.6, s > 0 ? 8.6 : -3.6, 6, 40, -tg - 88, -tg, 1);
    for (const s of [-1, 1]) { b.dreh('Netzanschluss', 'schwarz', [[36, 6], [30, 20]], [s * 200, hs / 2, -tg], '-z', { in: g, still: true }); }
  }
  aus.strom = [-1, 1].map(s => [s * 200, hs / 2, -tg - 26]);
  const x0 = -bs / 2 + 74;
  for (let i = 0; i < 6; i++) modul(b, g, x0 + i * (nb + 1), nb, nh, i === 2 ? gezogen : 0, { batterie });
  box(b, g, 'Überwachungsmodul', RAHMEN, -bs / 2 + 22, x0 - 2, 2.5, hs - 3, -240, 0, 1);
  rj45(b, g, -bs / 2 + 36, 15, 0); rj45(b, g, -bs / 2 + 54, 15, 0); aus.mgmt = [[-bs / 2 + 36, 15, 1]];
  lampen(b, g, 4, -bs / 2 + 32, 34, 0);
  for (const s of [-1, 1]) buegel(b, g, [s * (bs / 2 - 8), 5, -2], [s * (bs / 2 - 8), hs - 5, -2], 42, 5);
  return aus;
}
/** Blindblende 1 OU mit zwei Schnellverschlüssen */
function blende(b, g) {
  const h = hoehe21(1);
  b.wanne('Blindblende 21 Zoll', DUNKEL, { o: [-B, 0, 0], b: G.b, h, t: 1.5, r: 1.5, kanten: { oben: [14], unten: [14], links: [14], rechts: [14] }, loecher: b.fern ? [] : [-1, 1].map(s => kreis(B + s * 250, h / 2, 8)), in: g, still: true });
  if (!b.fern) for (const s of [-1, 1]) b.dreh('Schnellverschluss', 'schwarz', [[15, 2], [11, 3]], [s * 250, h / 2, 0], 'z', { in: g, still: true });
  return { vorn: [], netz: [], wasser: [] };
}

/* ---------- Daten ---------- */
/** Luftmenge für die Wärme, die nicht ins Wasser geht: V = P / (ρ · cp · ΔT), ρ = 1,2 kg/m³, cp = 1005 J/(kg K) */
const luftFuer = (watt, fluessig, dT) => Math.round(3600 * watt * (1 - fluessig) / (1.2 * 1005 * dT) / 5) * 5;
const wirkungsgrad = 0.965;
const eintrag = (t, dT = 15) => ({ einheit: OU, weite: 21, tiefe: 850, wattMax: t.watt, fluessig: 0, netzteile: 0, versorgung: 'schiene', suchworte: ['ocp', 'open rack', '21 zoll'], ...t, luft: { richtung: t.id0 ? 'ohne' : 'vh', m3h: t.m3h ?? luftFuer(t.watt, t.fluessig || 0, dT) } });
export const OCP_TECHNIK = {
  o1: eintrag({ name: 'Server 1 OU, flüssiggekühlt', kurz: 'Server', gruppe: 'server', he: 1, kg: 18, watt: 1200, fluessig: 0.7, quelle: 'Annahme', bauen: server1 }),
  o2: eintrag({ name: 'Server 2 OU, luftgekühlt', kurz: 'Server', gruppe: 'server', he: 2, kg: 35, watt: 1000, quelle: 'Annahme', bauen: server2 }, 12),
  o3: eintrag({ name: 'Trägerblech 2 OU, 3 Knoten', kurz: '3 Knoten', gruppe: 'server', he: 2, kg: 45, watt: 3300, wattMax: 4800, fluessig: 0.7, quelle: 'Höchstwert: Datenblatt 2 OU mit drei Knoten, bis 1.600 W je Knoten; übrige Werte Annahme', bauen: traeger3 }),
  o4: eintrag({ name: 'GPU-Träger 4 OU, flüssiggekühlt', kurz: 'GPU 4 OU', gruppe: 'ki', he: 4, kg: 100, watt: 10200, wattMax: 14500, fluessig: 0.9, quelle: 'Höchstwert: Systemhandbücher 8-GPU, 14,3 bis 15 kW; typische Last 70 % und Gewicht Annahme', bauen: gpu4 }),
  o8: eintrag({ name: 'GPU-Träger 8 OU, flüssiggekühlt', kurz: 'GPU 8 OU', gruppe: 'ki', he: 8, kg: 123, watt: 10500, wattMax: 15000, fluessig: 0.85, quelle: 'Systemhandbuch 8-GPU für Stromschiene: 123 kg, bis 15 kW; typische Last 70 % Annahme', bauen: gpu8 }),
  on: eintrag({ name: 'Switch 1 OU, 64 Ports', kurz: 'Switch', gruppe: 'netz', he: 1, tiefe: 700, kg: 22, watt: 1500, wattMax: 2200, quelle: 'Messberichte 51,2 Tbit/s: typisch 1.500 W, 20 bis 25 kg', bauen: switch1 }, 12),
  op: eintrag({ name: 'Powershelf 1 OU, 15 kW', kurz: 'Powershelf', gruppe: 'strom', he: 1, tiefe: 789, kg: 32, watt: Math.round(15000 / wirkungsgrad - 15000), m3h: 170, liefert: 15, kwMax: 18, wirkungsgrad, versorgung: 'netz', phasen: 3, eingaenge: 2, quelle: 'ORV3 Power Shelf Rev 1.0.1: 6 × 3 kW, 15 kW bei N+1; 96,5 % bei 30 bis 100 % Last; Gewicht Annahme', bauen: einschub }),
  ob: eintrag({ name: 'Batterieeinschub 1 OU, 15 kW', kurz: 'Batterien', gruppe: 'strom', he: 1, tiefe: 789, kg: 54, watt: 60, puffer: 15, minuten: 4, quelle: 'ORV3 BBU: 6 Module zu 3 kW (5+1), 15 kW für 4 Minuten; Eigenverbrauch und Gewicht Annahme', bauen: (b, g) => einschub(b, g, { batterie: true }) }),
  o0: eintrag({ id0: true, name: 'Blindblende 1 OU', kurz: 'Blindblende', gruppe: 'sonst', he: 1, tiefe: 15, kg: 0.5, watt: 0, quelle: 'Gewicht aus der Blechfläche', bauen: blende }),
};
export const OCP_GERAETE = Object.keys(OCP_TECHNIK);

/** Gerät als gemeinsamer Baustein einsetzen; Rückgabe: Anschlüsse in der Lage der Gruppe „ziel“ (wasser: [Vorlauf, Rücklauf]) */
export function geraet21(b, ziel, id, [x, y, z]) {
  const t = OCP_TECHNIK[id], fern = !!b.fern;
  const q = b.baustein(`ocp|${id}${fern ? '|fern' : ''}`, t.name, (g, b) => t.bauen(b, g) || {}, { pos: [x, y, z], in: ziel, grob: fern });
  return lage(q, id, t, [x, y, z]);
}
/** Anschlüsse aus Gerätelage in die Lage des Racks */
export function lage(q, id, t, [x, y, z]) {
  const aus = { id, gruppe: t.gruppe, x, y, z, he: t.he };
  for (const k of ['vorn', 'uplink', 'netz', 'mgmt', 'strom', 'wasser']) aus[k] = (q[k] || []).map(p => [p[0] + x, p[1] + y, p[2] + z]);
  return aus;
}

/* ---------- Belegung ---------- */
export const lesenOcp = t => String(t || '').split('.').map(x => /^(\d{1,3})([a-z][a-z0-9])$/.exec(x)).filter(m => m && OCP_TECHNIK[m[2]]).map(m => ({ he: +m[1], id: m[2] }));
export const schreibenOcp = l => [...l].sort((a, c) => a.he - c.he).map(x => `${x.he}${x.id}`).join('.');
/** 6 OU unten belegt der InRack DLC (268 mm), im gemischten Rack sitzt er im 19-Zoll-Bereich */
export const DLC_OU = 6, MISCH_HE = 16, MISCH_OU = 15;
const mitDlc = w => w.kuehlung === 'dlc' || w.kuehlung === 'beide';
/** Einbaufelder von unten: gemischt zuerst 16 HE in 19 Zoll, darüber OpenU. start = erste durchgezählte Höheneinheit */
export function felderOcp(w) {
  const n = M('anzahl'), y0 = M('basis') + M('ou1');
  if (w.art !== 'misch') return [{ n, start: 1, einheit: OU, weite: 21, y: y0 }];
  return [{ n: MISCH_HE, start: 1, einheit: 44.45, weite: 19, y: M('basis') + 4 }, { n: n - MISCH_OU, start: MISCH_HE + 1, einheit: OU, weite: 21, y: y0 + MISCH_OU * OU }];
}
/** Fest belegte Einheiten: InRack DLC und Querstrebe */
export function festOcp(w) {
  const l = [], strebe = M('strebe') + (w.art === 'misch' ? MISCH_HE - MISCH_OU : 0);
  if (mitDlc(w)) l.push({ he: 1, hoehe: DLC_OU, name: 'InRack DLC', kg: 0 });
  l.push({ he: strebe, hoehe: 1, name: 'Querstrebe' });
  return l;
}
/** Bestückung des Produktbilds von unten nach oben; Plätze, die schon belegt sind, bleiben frei */
const BEISPIEL = [[7, 'o4'], [11, 'o4'], [15, 'o4'], [24, 'o4'], [28, 'o4'], [32, 'o3'], [34, 'o3'], [36, 'o2'], [38, 'o2'], [40, 'o2'], [42, 'on'], [43, 'on'], [44, 'on']];
/** Lieblingsplätze der Powershelves und Batterien, wenn der Plan keine nennt: unter der Querstrebe, dann darüber */
const STROM = [22, 21, 20, 19, 18, 17, 24, 25, 26, 27, 28, 29, 30, 31];
/** Plan → { plaetze: [{ he, id, hoehe, feld, unten, fest, beispiel? }], frei, kein, n, start }, gleiche Form wie belegung() in belegung.js.
    w: art, kuehlung, bestueckung, powershelf, bbu (Anzahl), beispiel ('ja'). weitere: Technik für das 19-Zoll-Feld, z. B. TECHNIK aus technik.js */
export function belegungOcp(w, weitere = {}) {
  const felder = felderOcp(w), n = felder.reduce((a, f) => a + f.n, 0), voll = Array(n + 2).fill(false), plaetze = [], kein = [], misch = w.art === 'misch', um = misch ? MISCH_HE - MISCH_OU : 0;
  const feldVon = he => { let i = felder.length - 1; while (i > 0 && felder[i].start > he) i--; return i; }, daten = id => OCP_TECHNIK[id] || weitere[id];
  for (const f of festOcp(w)) for (let i = f.he; i < f.he + f.hoehe; i++) voll[i] = true;
  const passt = (he, id) => {
    const t = daten(id), f = felder[feldVon(he)];
    if (!t || he < 1 || he + t.he - 1 > n || feldVon(he) !== feldVon(he + t.he - 1) || (OCP_TECHNIK[id] ? f.weite !== 21 : f.weite !== 19)) return false;
    for (let i = he; i < he + t.he; i++) if (voll[i]) return false;
    return true;
  };
  const setzen = (he, id, rest = {}) => { const t = daten(id), f = feldVon(he); for (let i = he; i < he + t.he; i++) voll[i] = true; plaetze.push({ he, id, hoehe: t.he, feld: f, unten: he - felder[f].start, fest: true, ...rest }); };
  const plan = String(w.bestueckung || '').split('.').map(x => /^(\d{1,3})([a-z][a-z0-9])$/.exec(x)).filter(m => m && daten(m[2])).map(m => ({ he: +m[1], id: m[2] }));
  const rest = { op: Number(w.powershelf) || 0, ob: Number(w.bbu) || 0 };
  for (const { he, id } of plan) { if (passt(he, id)) { setzen(he, id); if (id in rest) rest[id]--; } else kein.push(id); }
  for (const id of ['op', 'ob']) for (let k = 0; k < rest[id]; k++) { const he = STROM.map(x => x + um).find(x => passt(x, id)); if (he) setzen(he, id, { fest: false }); else kein.push(id); }
  if (w.beispiel === 'ja' && !plan.length) for (const [he, id] of BEISPIEL) if (passt(he + um, id)) setzen(he + um, id, { fest: false, beispiel: true });
  let frei = 0; for (let i = 1; i <= n; i++) if (!voll[i]) frei++;
  return { plaetze: plaetze.sort((a, c) => c.he - a.he), frei, kein, n, start: felder.map(f => f.start) };
}
/** Summen eines Plans: watt = IT-Last ohne Powershelves, verlust = Verlust der Powershelves, wasser und luft = Wärme in kW, kg, shelfKw (N+1) und pufferKw */
export function bilanz(plaetze, weitere = {}) {
  const s = { geraete: 0, he: 0, kg: 0, watt: 0, wattMax: 0, verlust: 0, wasserKw: 0, luftKw: 0, shelfKw: 0, pufferKw: 0, m3h: 0 };
  for (const p of plaetze) {
    const t = OCP_TECHNIK[p.id] || weitere[p.id]; if (!t) continue;
    s.geraete++; s.he += t.he; s.kg += t.kg; s.m3h += t.luft?.m3h || 0; s.shelfKw += t.liefert || 0; s.pufferKw += t.puffer || 0;
    if (t.liefert) s.verlust += t.watt; else { s.watt += t.watt; s.wattMax += t.wattMax || t.watt; }
    s.wasserKw += t.watt * (t.fluessig || 0) / 1000; s.luftKw += t.watt * (1 - (t.fluessig || 0)) / 1000;
  }
  return s;
}
