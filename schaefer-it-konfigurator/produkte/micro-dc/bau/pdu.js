/* =====================================================================
   Steckdosenleisten – iFlex, xFlex und EasyNet
   Lage: Länge in x ab 0, Mitte y = 0, Frontfläche z = 0, Gehäuse nach hinten (−z). Senkrechter Einbau: Gruppe um 90° um z drehen.
   Die Teilung der Steckdosen ergibt sich aus den Längen der Artikeltabelle (masse.js, Gruppe pdu).
   ===================================================================== */
import { X, Y, Z, NZ, rechteck, feldMitte, kreis, langloch, vieleck, sechseck } from './kern.js';
import { mass } from './masse.js';
const M = n => mass('pdu', n);

/** Öffnung C13/C19: zwei Ecken gebrochen; quer = Schmalseite in Längsrichtung der Leiste */
const kaltOeffnung = (cx, l, h, f) => vieleck([[cx - l / 2, -h / 2], [cx + l / 2 - f, -h / 2], [cx + l / 2, -h / 2 + f], [cx + l / 2, h / 2 - f], [cx + l / 2 - f, h / 2], [cx - l / 2, h / 2]]);
/** Kaltgerätesteckdose, Mitte cx: Einsatz mit Öffnung, Kern und drei Schlitzen */
function kalt(b, g, cx, gross, stoff = 'schwarz', rahmen = null) {
  const [h, l] = gross ? M('c19') : M('c13'), [B, H] = gross ? [32.4, 40] : [27, 37];
  b.prisma(gross ? 'Steckdose C19' : 'Steckdose C13', stoff, { o: [0, 0, 0], t: 2, kontur: feldMitte(cx, 0, B, H, 2.5), loecher: [kaltOeffnung(cx, l, h, gross ? 0.6 : 4.5)], in: g });
  if (rahmen) b.prisma('Kennring', rahmen, { o: [0, 0, 2], t: 0.25, kontur: feldMitte(cx, 0, B - 1, H - 1, 2), loecher: [feldMitte(cx, 0, B - 3.4, H - 3.4, 1.5)], in: g, still: true });
  b.prisma('Einsatz', stoff, { o: [0, 0, -19], t: 1.5, kontur: feldMitte(cx, 0, B - 3, H - 3), in: g, still: true });
  const q = gross ? 1.8 : 1.8; b.prisma('Einsatzwand', stoff, { o: [0, 0, -17.5], t: 17.5, kontur: feldMitte(cx, 0, B - 3, H - 3, 1), loecher: [kaltOeffnung(cx, l, h, gross ? 0.6 : 4.5)], in: g, still: true });
  const s = gross ? [[-5, -7.6, 2.4, 8.2], [-5, 7.6, 2.4, 8.2], [5, 0, 2.4, 8.2]] : [[-2, -7, 5.4, 2.3], [-2, 7, 5.4, 2.3], [3.2, 0, 5.4, 2.3]]; void q;
  b.prisma('Steckkern', 'kunststoff:#34373B', { o: [0, 0, -17.5], t: 15.5, kontur: kaltOeffnung(cx, l - 5, h - 5, gross ? 0.5 : 3.4), loecher: s.map(([a, c, w, v]) => feldMitte(cx + a, c, w, v)), in: g, still: true });
}
/** Schutzkontaktsteckdose CEE 7/3, Mitte cx, winkel = Lage der Kontakte in Grad */
function schuko(b, g, cx, { stoff = 'schwarz', winkel = 0, breite = M('schuko'), hoehe = 45 } = {}) {
  const w = winkel * Math.PI / 180, p = (r, a) => [cx + r * Math.cos(w + a), r * Math.sin(w + a)];
  b.prisma('Steckdose CEE 7/3', stoff, { o: [0, 0, 0], t: 2, kontur: feldMitte(cx, 0, breite - 0.4, hoehe, 1.5), loecher: [kreis(cx, 0, 39)], in: g });
  b.zylinder('Steckdosentopf', stoff, 42, 17, [cx, 0, -17], 'z', { innen: 39, in: g, still: true }); b.prisma('Steckdosenboden', stoff, { o: [0, 0, -19], t: 2, kontur: kreis(cx, 0, 42), loecher: [kreis(...p(9.5, 0), 5.6), kreis(...p(9.5, Math.PI), 5.6)], in: g, still: true });
  for (const a of [0, Math.PI]) b.zylinder('Kontaktbuchse', 'messing', 5.6, 5, [...p(9.5, a), -22.6], 'z', { innen: 3.4, in: g, still: true });
  for (const a of [Math.PI / 2, -Math.PI / 2]) { const [x0, y0] = p(18.2, a), c = Math.cos(w + a), s = Math.sin(w + a); b.prisma('Schutzkontakt', 'edelstahl', { o: [x0, y0, -15], u: [-s, c, 0], v: Z, t: 1, kontur: feldMitte(0, 7, 4.2, 14, 0.6), in: g, still: true }); b.prisma('Führungssteg', stoff, { o: [x0 - s * 0, y0, -17], u: [-s, c, 0], v: [-c, -s, 0], t: 13, kontur: rechteck(-7, 0, -4, 3), in: g, still: true }); b.prisma('Führungssteg', stoff, { o: [x0, y0, -17], u: [-s, c, 0], v: [-c, -s, 0], t: 13, kontur: rechteck(4, 0, 7, 3), in: g, still: true }); }
}
/** Leitung mit Stecker. ab = Austritt (Gruppe b.wurzel-Koordinaten der Gruppe g), weg = Punkte */
export const EINGANG = { c14: { name: 'C14', d: 8.2 }, c20: { name: 'C20', d: 9.5 }, schuko: { name: 'CEE 7/7', d: 8.2 }, cee1: { name: 'IEC 60309, 1-phasig 16 A', d: 10.5, farbe: '#1F5FA8', K: 58, pole: 3 }, cee3: { name: 'IEC 60309, 3-phasig 16 A', d: 13, farbe: '#C3272B', K: 68, pole: 5 }, cee1gross: { name: 'IEC 60309, 1-phasig 32 A', d: 13.5, farbe: '#1F5FA8', K: 68, pole: 3 }, cee3gross: { name: 'IEC 60309, 3-phasig 32 A', d: 17, farbe: '#C3272B', K: 78, pole: 5 } };
export function leitung(b, g, art, weg, farbe = 'kabel:#1B1C1E') {
  const e = EINGANG[art]; b.rohr('Anschlussleitung', farbe, e.d, weg, { ecke: 60, in: g }); const p = weg.at(-1), q = weg.at(-2), a = Math.abs(p[0] - q[0]) > Math.abs(p[2] - q[2]) ? (p[0] > q[0] ? 'x' : '-x') : (p[2] > q[2] ? 'z' : '-z');
  if (e.K) { const s = b.gruppe('CEE-Stecker', p, { dreh: { x: [0, 90, 0], '-x': [0, -90, 0], z: [0, 0, 0], '-z': [0, 180, 0] }[a], in: g }), K = e.K, f = 'kunststoff:' + e.farbe; s.beiwerk = true;
    b.dreh('Zugentlastung', 'grau', [[e.d + 10, 12], [e.d + 16, 14]], [0, 0, -6], 'z', { in: s }); b.dreh('Steckergehäuse', 'kunststoff:#D8DADB', [[K * 0.72, 12], [K * 0.8, 40], [K * 0.9, 14]], [0, 0, 20], 'z', { in: s }); b.dreh('Kragen', f, [[K, 8], [K * 0.92, 46, K * 0.84]], [0, 0, 86], 'z', { in: s });
    for (let i = 0; i < e.pole; i++) { const w = i / e.pole * 2 * Math.PI - Math.PI / 2; b.zylinder('Kontaktstift', 'messing', i ? 5 : 6, 36, [Math.cos(w) * K * 0.24, Math.sin(w) * K * 0.24, 94], 'z', { in: s, still: true }); } b.kasten('Führungsnase', f, -4, 4, -K * 0.5, -K * 0.462, 94.1, 140, { in: s, still: true }); return; }
  const s = b.gruppe('Stecker', p, { dreh: { x: [0, 90, 0], '-x': [0, -90, 0], z: [0, 0, 0], '-z': [0, 180, 0] }[a], in: g });
  s.beiwerk = true; if (art === 'schuko') { b.dreh('Knickschutz', farbe, [[e.d + 4, 20]], [0, 0, -4], 'z', { in: s }); b.dreh('Schutzkontaktstecker', farbe, [[34, 14], [38, 22]], [0, 0, 16], 'z', { in: s }); for (const x of [-9.5, 9.5]) b.zylinder('Steckerstift', 'chrom', 4.8, 19, [x, 0, 52], 'z', { in: s }); return; }
  const gross = art === 'c20'; b.dreh('Knickschutz', farbe, [[e.d + 3, 24]], [0, 0, -4], 'z', { in: s }); b.kasten(`Stecker ${e.name}`, farbe, gross ? -17 : -14, gross ? 17 : 14, -12, 12, 20, 52, { r: 5, achse: 'z', in: s }); b.prisma('Steckerkragen', farbe, { o: [0, 0, 52], t: 18, kontur: feldMitte(0, 0, gross ? 31 : 24, gross ? 23 : 16, 2), loecher: [feldMitte(0, 0, gross ? 28 : 21, gross ? 20 : 13, 1)], in: s });
  for (const x of [-7, 0, 7]) b.kasten('Kontakt', 'messing', gross ? x - 4 : x - 1, gross ? x + 4 : x + 1, (x ? -1 : 1) - (gross ? 1 : 2), (x ? -1 : 1) + (gross ? 1 : 2), 52, 68, { achse: 'z', in: s, still: true });
}
/** Stecker der PDU in einer CEE-Kupplung (IEC 60309, rot, 5-polig): ab p in Richtung achse ('y' | 'x' | '-x') zuerst der Stecker. Rückgabe: Ende der Kupplung, dort geht die Zuleitung weiter */
export const CEE_LAENGE = 232;
export function ceePaar(b, ziel, { gross, p, achse = 'y' }) {
  const K = gross ? 78 : 68, d = gross ? 17 : 13, i = achse === 'y' ? 1 : 0, r = achse === '-x' ? -1 : 1, bei = a => p.map((v, q) => (q === i ? v + r * a : v)), g = b.gruppe('CEE-Verbindung', [0, 0, 0], { in: ziel }), rot = 'kunststoff:#C3272B', grau = 'kunststoff:#D8DADB'; g.beiwerk = true; const t = (name, st, stufen, a) => b.dreh(name, st, stufen, bei(a), achse, { in: g, still: true });
  t('CEE-Stecker', grau, [[d + 12, 14], [K * 0.7, 12], [K * 0.8, 40]], 0); t('CEE-Stecker Kragen', rot, [[K, 38]], 66); t('CEE-Kupplung', rot, [[K * 1.04, 12], [K * 0.94, 34]], 104); t('CEE-Kupplung Gehäuse', grau, [[K * 0.82, 40], [K * 0.66, 26], [d + 12, 16]], 150); const [m0, m1] = [bei(96)[0], bei(128)[0]].sort((x, y) => x - y);
  b.kasten('Klappdeckel', rot, ...(i ? [p[0] - K * 0.3, p[0] + K * 0.3, p[1] + 96, p[1] + 128, p[2] + K * 0.5, p[2] + K * 0.5 + 9] : [m0, m1, p[1] + K * 0.5, p[1] + K * 0.5 + 9, p[2] - K * 0.3, p[2] + K * 0.3]), { in: g, still: true }); return bei(CEE_LAENGE);
}
const verschraubung = (b, g, L, d, y, z) => { b.dreh('Kabelverschraubung', 'schwarz', [[d + 13, 5], [d + 11, 3]], [L, y, z], 'x', { in: g }); b.prisma('Kabelverschraubung Sechskant', 'schwarz', { o: [L + 8, y, z], u: Y, v: Z, t: 9, kontur: sechseck(0, 0, d + 13), in: g }); b.dreh('Hutmutter', 'schwarz', [[d + 12, 9], [d + 9, 3], [d + 5, 2]], [L + 17, y, z], 'x', { in: g }); };

/* Typen mit Technik je Ausgang sind länger als die Typen, die nur am Eingang messen. Aus der Artikeltabelle (Power-Katalog S. 24 und 25):
   Messen je Ausgang +8,5 mm je Dose, dazu Schalten +8,5 mm je Dose. Probe: Danach bleiben bei allen Arten 71 bis 101 mm für Einspeisung und Aufdruck.
   Die 19-Zoll-Typen (440 mm) sind in allen Arten gleich lang, dort bleibt die enge Teilung. */
const TECHNIK_JE_DOSE = { ausgang: 8.5, schalten: 17, alles: 17 };
const QUER = { u: [0, -1, 0], v: X }; // Aufdruck quer zum Profil, lesbar bei Einspeisung oben
/** Kennbuchstabe der Speisung (A oder B), Breite 38 quer zum Profil, Höhe 32 in Längsrichtung; Unterkante bei x */
function speisungZeichnen(b, g, x, zeichen) {
  const formen = {
    A: [[[-19, 0], [-10.5, 0], [-7.8, 7], [7.8, 7], [10.5, 0], [19, 0], [5.4, 32], [-5.4, 32]], [[[-5.2, 13], [5.2, 13], [0, 26]]]],
    B: [[[-15, 0], [8, 0], [14, 3], [16, 9], [14, 14.5], [9, 17], [13, 20], [14, 24.5], [12, 29.5], [7, 32], [-15, 32]], [[[-7.5, 6], [6, 6], [8, 10], [6, 13.6], [-7.5, 13.6]], [[-7.5, 19.4], [5, 19.4], [6.6, 23], [5, 26.4], [-7.5, 26.4]]]],
  };
  const [kontur, loecher] = formen[zeichen];
  b.prisma('Kennbuchstabe Speisung', 'weiss', { o: [x, 0, 0], ...QUER, t: 0.05, kontur: vieleck(kontur), loecher: loecher.map(vieleck), in: g, still: true });
}
/** Anzahl je Gruppe gleichmäßig verteilen */
const teilen = (n, k) => Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
/** iFlex/xFlex: { L, c13, c19, schuko, gruppen, sicherung, art (basic | smart), rcm, doppelt, farbe (#hex), eingang, usv (Überspannungsschutz), modul (xFlex: insight), speisung ('A' | 'B', Kennbuchstabe bei Typen mit RCM) } */
export function pdu(b, ziel, o) {
  const [B, T0] = M('iflex'), t = M('wand'), T = o.doppelt ? 105 : T0, L = o.L, el = 'eloxal:' + (o.farbe || '#1B1C1F'), g = b.gruppe('Rack PDU', [0, 0, 0], { in: ziel }), smart = o.art !== 'basic';
  const je = !o.modul && o.L > 500 ? TECHNIK_JE_DOSE[o.art] || 0 : 0, p13 = M('teilung13') + je, p19 = M('teilung19') + je, pS = M('teilungS') + je, k = Math.max(1, o.gruppen || 1), a = teilen(o.c13 || 0, k), c = teilen(o.c19 || 0, k), s = teilen(o.schuko || 0, k), fuse = o.sicherung ? 26 : 0;
  const lang = a.map((n, i) => n * p13 + c[i] * p19 + s[i] * pS), knapp = smart && !o.modul && L < 460 /* 440 mm: Dosen und Bedienfeld füllen die ganze Länge */, steuer = o.modul ? 146 : smart ? (knapp ? 99 : 104) : 0, rest = L - lang.reduce((x, y) => x + y, 0) - k * fuse, rand = knapp ? 5 : 9, luft = Math.max(0, rest - steuer - (o.usv ? 58 : 0) - 2 * rand), frei = o.rcm && o.speisung && luft - 62 >= (k + 1) * 3 ? luft - 62 : luft, l = Math.min(16, frei / (k + 1)), loecher = [], n = b.gruppe('Steckdosen', [0, 0, 0], { in: g }), dosen = g.dosen = [];
  let x = rand + (luft > 80 ? 6 : 0); const phase = o.phasen3 ? i => 1 + i % 3 /* reihum, iFlex-Anleitung S. 33 */ : () => 1;
  for (let i = 0; i < k; i++) {
    const x0 = x; for (let j = 0; j < s[i]; j++, x += pS) { schuko(b, n, x + pS / 2); loecher.push(feldMitte(x + pS / 2, 0, 43, 43)); } for (let j = 0; j < c[i]; j++, x += p19) { kalt(b, n, x + p19 / 2, true); dosen.push([x + p19 / 2, 'c19', i, phase(i)]); loecher.push(feldMitte(x + p19 / 2, 0, 30.4, 38)); }
    for (let j = 0; j < a[i]; j++, x += p13) { kalt(b, n, x + p13 / 2, false); dosen.push([x + p13 / 2, 'c13', i, phase(i)]); loecher.push(feldMitte(x + p13 / 2, 0, 25, 35)); }
    const eng = fuse ? 2.5 : Math.min(2.5, Math.max(0.6, l / 2 - 0.4)), kopf = l > 14 && !fuse && !o.modul ? 11 : eng, f0 = x0 - eng, f1 = x + kopf; // Rahmen der Gruppe, auf der Seite der Einspeisung mit Platz für die Phase
    b.prisma('Gravur', 'weiss', { o: [0, 0, 0], t: 0.05, kontur: feldMitte((f0 + f1) / 2, 0, f1 - f0, B - 14, 4), loecher: [feldMitte((f0 + f1) / 2, 0, f1 - f0 - 1, B - 15, 3.6)], in: g, still: true });
    if (kopf > 3) b.schild('Beschriftung', `text|L${phase(i)}`, { o: [x + 3.5, 14, 0.08], ...QUER, b: 28, h: 5.2, in: g });
    if (je) {
      const mitten = [...Array(s[i]).fill([pS, 44.6, 45]), ...Array(c[i]).fill([p19, 32.4, 40]), ...Array(a[i]).fill([p13, 27, 37])], felder = []; let q = x0;
      for (const [p, w0, h0] of mitten) { felder.push([q + p / 2, w0, h0]); q += p; if (o.art !== 'ausgang') b.zylinder('Schaltanzeige', 'led:#E8402A', 3.4, 0.5, [q - 2.4 - je / 4, 0, 1.8], 'z', { in: n, still: true }); }
      // Hohe Dosen (C19, Schutzkontakt) unterbrechen den Träger, C13 sitzen in Ausschnitten
      const hoch = felder.filter(e => e[2] > 37), grenzen = [x0, ...hoch.flatMap(([m, w0]) => [m - w0 / 2, m + w0 / 2]), x];
      for (let i = 0; i < grenzen.length; i += 2) { const [u, v] = [grenzen[i], grenzen[i + 1]]; if (v - u > 1) b.prisma('Dosenträger', 'schwarz', { o: [0, 0, 0], t: 1.8, kontur: rechteck(u, -18.5, v, 18.5), loecher: felder.filter(e => e[2] <= 37 && e[0] > u && e[0] < v).map(([m, w0]) => feldMitte(m, 0, w0, 36.8, 2)), in: n, still: true }); }
    }
    if (fuse) { b.prisma('Überlastschalter', 'schwarz', { o: [0, 0, 0], t: 3, kontur: sechseck(x + fuse / 2 + 1, 0, 17), in: g }); b.dreh('Rückstelltaste', 'weiss', [[9, 5]], [x + fuse / 2 + 1, 0, 3], 'z', { in: g, still: true }); loecher.push(kreis(x + fuse / 2 + 1, 0, 11)); b.schild('Beschriftung', `text|B${i + 1} L${phase(i)}`, { o: [x + fuse / 2 + 13, -15, 0.08], u: [-1, 0, 0], v: [0, -1, 0], b: 24, h: 4.5, in: g }); x += fuse; }
    x += l; }
  // Bedienfeld am Einspeiseende
  const platz = L - rand - steuer - (o.usv ? 58 : 0) - x, kopf = o.modul ? 0 : Math.min(platz - 4, o.rcm ? 72 : 20), aufdruck = kopf >= 12 ? kopf : 0; // Aufdruck zwischen Einspeisung und Bedienfeld
  const x1 = L - rand - steuer - (o.usv ? 58 : 0) - aufdruck, buchstabe = aufdruck >= 58 && o.speisung;
  if (aufdruck) b.schild('SCHÄFER IT-Systems', 'griffdruck', { o: [L - rand - 11, 23, 0.08], ...QUER, b: 46, h: 11, in: g });
  if (buchstabe) speisungZeichnen(b, g, L - rand - 58, o.speisung);
  if (smart && !o.modul) { const m = x1, sch = 'schwarz'; loecher.push(feldMitte(m + 40, 0, 50, 34, 1)); b.prisma('Gravur Bedienfeld', 'weiss', { o: [0, 0, 0], t: 0.05, kontur: feldMitte(m + steuer / 2, 0, steuer, B - 12, 4), loecher: [feldMitte(m + steuer / 2, 0, steuer - 1, B - 13, 3.6)], in: g, still: true });
    b.kasten('Anzeige', sch, m + 15.2, m + 64.8, -16.8, 16.8, -4, 0, { r: 1, achse: 'z', in: g }); b.kasten('Anzeigerahmen', sch, m + 14, m + 66, -18, 18, 0, 0.6, { r: 1.5, achse: 'z', in: g }); b.kasten('Anzeigefeld', 'led:#BFE4F4', m + 17, m + 63, -15, 15, 0.6, 0.65, { achse: 'z', in: g });
    for (const [i, zeile] of ['L1  16,0 A   230 V', 'L2  16,0 A   230 V', 'L3  16,0 A   230 V'].slice(0, o.phasen3 ? 3 : 1).entries()) b.schild('Anzeige', `text|${zeile}|#17567E`, { o: [m + 62, -5.6 + i * 9, 0.7], u: [-1, 0, 0], v: [0, -1, 0], b: 44, h: 8.2, in: g }); for (const y of [-9, 9]) b.kasten('Taste', 'kunststoff:#74787C', m + 4, m + 11, y - 4, y + 4, 0, 0.9, { r: 1, achse: 'z', in: g, still: true });
    for (let i = 0; i < 3; i++) netz(b, g, m + 76, -17 + i * 16.5, loecher); netz(b, g, m + 92, 8, loecher, true); loecher.push(feldMitte(m + 92, -11, 12.2, 6.2)); b.kasten('USB-Buchse', 'edelstahl', m + 86, m + 98, -14, -8, -6, 0.4, { achse: 'z', in: g, still: true }); b.kasten('USB-Buchse innen', 'schwarz', m + 87, m + 97, -13.2, -8.8, 0.4, 0.45, { achse: 'z', in: g, still: true }); b.zylinder('Status-LED', 'led:#7BE07B', 2.4, 0.5, [m + 84, 20, 0], 'z', { in: g, still: true }); }
  if (o.modul) { const m = Math.max(rand, L - rand - 145 - (o.versatzModul || 0)), mx = m + 67.5; // Kommunikationsmodul 25 × 55 × 135 mit Leuchtring, über den Dosen liegend nur im freien Bereich
    b.prisma('Kommunikationsmodul', 'schwarz', { o: [0, 0, 0], t: 25, kontur: feldMitte(mx, 0, 135, 55, 7), in: g }); b.prisma('Leuchtring', 'led:#5BE04B', { o: [0, 0, 22], t: 2, kontur: feldMitte(mx, 0, 136, 56, 7.5), loecher: [feldMitte(mx, 0, 134.6, 54.6, 7)], in: g, still: true });
    for (const [dx, y] of [[32, 12], [32, -12], [6, 12]]) { b.kasten('RJ45-Buchse', 'edelstahl', mx + dx - 7, mx + dx + 7, y - 8, y + 8, 24.5, 25.3, { r: 0.8, achse: 'z', in: g, still: true }); b.kasten('RJ45 innen', 'schwarz', mx + dx - 5, mx + dx + 5, y - 6, y + 6, 25.3, 25.35, { achse: 'z', in: g, still: true }); }
    for (const y of [-8, -17]) b.kasten('USB-Buchse', 'edelstahl', mx - 1, mx + 12, y - 2.8, y + 2.8, 24.5, 25.3, { achse: 'z', in: g, still: true }); b.prisma('NFC-Feld', 'weiss', { o: [0, 0, 25], t: 0.05, kontur: feldMitte(mx - 40, 0, 44, 40, 3), loecher: [feldMitte(mx - 40, 0, 43, 39, 2.6)], in: g, still: true }); for (const r of [8, 14, 20]) b.prisma('NFC-Zeichen', 'weiss', { o: [0, 0, 25], t: 0.05, kontur: kreis(mx - 40, 0, r), loecher: [kreis(mx - 40, 0, r - 1.6)], in: g, still: true }); }
  if (o.usv) { const m = Math.min(L - 43, Math.max(x + 1.5, L - rand - aufdruck - 50)); b.kasten('Überspannungsschutz Typ 3', 'kunststoff:#C3272B', m, m + 40, -12, 12, 0, 20, { r: 1.5, achse: 'z', in: g }); b.kasten('Schutzmodul', 'weiss', m + 6, m + 34, -11, 11, 20, 24, { r: 1, achse: 'z', in: g }); }
  if (o.rcm && aufdruck >= 30) b.schild('Beschriftung RCM', 'text|Residual Current Sensor', { o: [L - rand - 21, 22, 0.08], ...QUER, b: 44, h: 8.2, in: g });
  else if (o.rcm) { const m = Math.min(x1 - 30, L - rand - 20) > x ? x1 - 22 : Math.max(x, x1 - 10); b.zylinder('RCM-Anzeige', 'led:#7BE07B', 3, 0.6, [m, -24, 0], 'z', { in: g, still: true }); b.schild('Beschriftung RCM', 'text|RCM', { o: [m - 9, -21, 0.08], b: 18, h: 3.6, in: g }); }
  // Gehäuse: Strangpressprofil 1,5 mm, vorn offen, mit Frontplatte
  const w = B / 2; b.prisma('Frontprofil', el, { o: [0, 0, -t], t, kontur: rechteck(0, -w, L, w), loecher, in: g, blech: true });
  b.prisma('Gehäuseprofil', el, { o: [0, 0, 0], u: Y, v: Z, t: L, kontur: vieleck([[-w, -t], [-w, -T], [w, -T], [w, -t], [w - t, -t], [w - t, -T + t], [-w + t, -T + t], [-w + t, -t]]), in: g });
  for (const s2 of [1, -1]) b.kasten('Zierkante', el, 0, L, s2 > 0 ? w : -w - 0.8, s2 > 0 ? w + 0.8 : -w, -36, -34.5, { in: g, still: true });
  for (const [e, r] of [[-2, '-x'], [L, 'x']]) { b.prisma('Endkappe', 'edelstahl', { o: [e, 0, 0], u: Y, v: Z, t: 2, kontur: rechteck(-w, -T, w, 0, 1), loecher: r === 'x' ? [kreis(0, -T / 2, 25)] : [], in: g }); for (const y of [-w + 6, w - 6]) for (const z of [-6, -T + 6]) b.schraube([r === 'x' ? L + 2 : -2, y, z], r, { d: 6, kopf: 2, in: g }); }
  if (!o.halter) for (const xk of L > 500 ? [60, L - 60] : [40, L - 40]) b.dreh('Montageknopf', 'schwarz', [[9, 4], [15, 3]], [xk, 0, -T], '-z', { in: g });
  if (o.winkel19) for (const s2 of [-1, 1]) { const xe = s2 < 0 ? -3.6 : L + 3.6, a0 = (482.6 - L - 7.2) / 2; /* Blech liegt außen auf der Endkappe */ b.kant('19-Zoll-Winkel', 'zink', { o: [xe, 0, 0], u: s2 > 0 ? X : NZ, v: s2 > 0 ? NZ : [-1, 0, 0], laenge: 42, punkte: s2 > 0 ? [[a0, 0], [0, 0], [0, 30]] : [[30, 0], [0, 0], [0, a0]], t: 1.5, r: 1, in: b.gruppe('Winkel', [0, -21, 0], { in: g }) }); }
  const d = EINGANG[o.eingang]?.d || 10; verschraubung(b, g, L + 2, d, 0, -T / 2); if (o.leitung) leitung(b, g, o.eingang, [[L + 20, 0, -T / 2], ...o.leitung]);
  return g;
}
function netz(b, g, x, y, loecher, metall) { loecher.push(feldMitte(x, y, 14.2, 14.2)); b.kasten('RJ45-Buchse', metall ? 'edelstahl' : 'schwarz', x - 7, x + 7, y - 7, y + 7, -13, 0.6, { r: 0.6, achse: 'z', loecher: [feldMitte(7, 7, 10.5, 8)], in: g, still: true }); b.kasten('RJ45 innen', 'matt', x - 5.2, x + 5.2, y - 3.9, y + 3.9, -11, -10, { achse: 'z', in: g, still: true }); for (let i = 0; i < 4; i++) b.kasten('Kontakte', 'messing', x - 3.6 + i * 2, x - 3 + i * 2, y - 4, y + 1, -10, -9.5, { achse: 'z', in: g, still: true }); }

/** EasyNet: { c13, c19, schuko, L (Gesamtlänge), zusatz: ['schalter' | 'rcd' | 'ls' | 'uess' | 'filter' | 'sicherung' | 'einbau'], eingang, farbe } */
export function easynet(b, ziel, o) {
  const [B, T] = M('easy'), t = 1.5, ohr = 22, LK = o.L - 2 * ohr, g = b.gruppe('EasyNet PDU', [0, 0, 0], { in: ziel }), el = 'eloxal:#D9DBDD', kst = 'kunststoff:#C9CBCC', w = B / 2, br = { schalter: 45, rcd: 45, ls: 45, uess: 45, filter: 45, sicherung: 24, einbau: 45 }, pS = M('teilungE'), z = o.zusatz || [];
  const p13 = M('teilung13'), p19 = M('teilung19'), summe = (o.schuko || 0) * pS + (o.c13 || 0) * p13 + (o.c19 || 0) * p19 + z.reduce((s, k) => s + br[k], 0), ka = Math.max(3, (LK - 6 - summe) / 2); let x = 3 + Math.min(ka, 14); const el0 = [];
  const feld = (bx, name = 'Abdeckung') => { if (bx > 0.6) b.kasten(name, kst, x, x + bx - 0.3, -w + 1.6, w - 1.6, -1.5, 0, { in: g }); };
  for (let i = 0; i < (o.schuko || 0); i++, x += pS) { schuko(b, g, x + pS / 2, { stoff: kst, winkel: 45, breite: pS, hoehe: B - 3.2 }); el0.push([x + 2, x + pS - 2]); }
  for (let i = 0; i < (o.c19 || 0); i++, x += p19) { kalt(b, g, x + p19 / 2, true); el0.push([x, x + p19]); } for (let i = 0; i < (o.c13 || 0); i++, x += p13) { kalt(b, g, x + p13 / 2, false); el0.push([x, x + p13]); }
  for (const k of z) { const bx = br[k], m = x + bx / 2; feld(bx, 'Funktionsmodul'); el0.push([x + 4, x + bx - 4]);
    if (k === 'schalter') { b.kasten('Schalterrahmen', 'schwarz', m - 15.5, m + 15.5, -13.5, 13.5, 0, 2, { r: 1, achse: 'z', in: g }); b.kasten('Netzschalter beleuchtet', 'led:#D8231F', m - 11.5, m + 11.5, -10.5, 10.5, 2, 5.5, { r: 1, achse: 'z', in: g }); b.schild('Schalterzeichen', 'text|I    O', { o: [m - 10, -4, 5.6], b: 20, h: 8, in: g }); }
    if (k === 'ls' || k === 'rcd') { const n = k === 'rcd' ? 2 : 1, b0 = 17.5 * n; b.kasten(k === 'rcd' ? 'Fehlerstromschutzschalter 30 mA' : 'Leitungsschutzschalter B16', 'weiss', m - b0 / 2, m + b0 / 2, -21, 21, 0, 3, { r: 1, achse: 'z', in: g }); b.kasten('Schaltknebel', 'schwarz', m - b0 / 2 + 2, m + b0 / 2 - 2, -5, 5, 3, 12, { r: 1.5, achse: 'z', in: g }); if (k === 'rcd') b.kasten('Prüftaste', 'kunststoff:#2E7BC0', m - 4, m + 4, 10, 16, 3, 4.5, { r: 1, achse: 'z', in: g }); b.schild('Aufdruck', k === 'rcd' ? 'text|30 mA|#222' : 'text|B16|#222', { o: [m - 7, -16, 3.05], b: 14, h: 4, in: g }); }
    if (k === 'uess') { b.zylinder('Funktionsanzeige', 'led:#5BE04B', 4, 1, [m - 8, 0, 0], 'z', { in: g, still: true }); b.zylinder('Defektanzeige', 'kunststoff:#C3272B', 4, 1, [m + 8, 0, 0], 'z', { in: g, still: true }); b.schild('Aufdruck', 'text|Überspannungsschutz|#333', { o: [m - 20, 8, 0.05], b: 40, h: 5, in: g }); } if (k === 'filter') b.schild('Aufdruck', 'text|Netzfilter|#333', { o: [m - 16, -3, 0.05], b: 32, h: 6, in: g });
    if (k === 'sicherung') b.dreh('Sicherungshalter', 'schwarz', [[17, 2], [13, 6]], [m, 0, 0], 'z', { in: g }); if (k === 'einbau') { const gr = o.eingang === 'c20'; b.prisma('Einbaustecker', 'schwarz', { o: [0, 0, 0], t: 2, kontur: feldMitte(m, 0, 34, 38, 2), loecher: [feldMitte(m, 0, gr ? 23 : 17, gr ? 31 : 25, 1)], in: g }); b.kasten('Einbaustecker Boden', 'schwarz', m - 14, m + 14, -17, 17, -18, -16, { achse: 'z', in: g, still: true }); for (const y of [-7, 0, 7]) b.kasten('Kontakt', 'messing', m - (gr ? 1 : 2) + (y ? 1 : -2), m + (gr ? 1 : 2) + (y ? 1 : -2), y - (gr ? 3 : 1), y + (gr ? 3 : 1), -16, -1, { achse: 'z', in: g, still: true }); }
    x += bx; }
  if (x < LK - 4) feld(LK - 3 - x, 'Einspeisefeld');
  if (Math.min(ka, 14) > 1) b.kasten('Abdeckung', kst, 3, 3 + Math.min(ka, 14) - 0.3, -w + 1.6, w - 1.6, -1.5, 0, { in: g });
  // Aluminiumprofil: U mit Führungsnuten, 1,5 mm
  b.prisma('Gehäuseprofil', el, { o: [0, 0, 0], u: Y, v: Z, t: LK, kontur: vieleck([[-w, 0.6], [-w, -T], [w, -T], [w, 0.6], [w - t, 0.6], [w - t, -T + t], [-w + t, -T + t], [-w + t, 0.6]]), in: g });
  for (const s of [-1, 1]) { const e = s < 0 ? -2.5 : LK; b.prisma('Endkappe', 'kunststoff:#C4C6C8', { o: [e, 0, 0], u: Y, v: Z, t: 2.5, kontur: rechteck(-w, -T, w, 0.6, 1.5), in: g }); b.dreh('Endschraube', 'zink', [[8, 2]], [s < 0 ? -4.1 : LK + 4.1, -w + 7, -10], s < 0 ? '-x' : 'x', { in: g, still: true }); b.dreh('Endschraube', 'zink', [[8, 2]], [s < 0 ? -4.1 : LK + 4.1, w - 7, -10], s < 0 ? '-x' : 'x', { in: g, still: true });
    const wg = b.gruppe('Befestigungswinkel', [s < 0 ? -2.5 : LK + 2.5, -w, -4], { dreh: [0, s < 0 ? 180 : 0, 0], in: g }), aus = ohr - 2.5, lo = [langloch(aus - 8, 6.35, 10, 7), langloch(aus - 8, 38, 10, 7), langloch(aus - 8, 22.2, 10, 7)];
    b.prisma('Befestigungswinkel', 'zink', { o: s > 0 ? [0, 0, 0] : [0, 0, -1.5], t: 1.5, kontur: rechteck(0, 0.4, aus, B - 0.4, 2), loecher: lo, in: wg }); const dt = s > 0 && !z.includes('einbau') ? EINGANG[o.eingang].d / 2 + 4 : 0, ht = 30 - T / 2 + dt; // Ausschnitt für die Knickschutztülle
    b.prisma('Befestigungswinkel', 'zink', { o: [0, 0, s > 0 ? -26 : 0], u: Y, v: Z, t: 1.5, kontur: dt ? vieleck([[0.4, 0], [w - dt, 0], [w - dt, ht], [w + dt, ht], [w + dt, 0], [B - 0.4, 0], [B - 0.4, 26], [0.4, 26]]) : rechteck(0.4, 0, B - 0.4, 26, 2), loecher: [kreis(7, 13, 5), kreis(B - 7, 13, 5)], in: wg }); }
  if (!z.includes('einbau')) { const d = EINGANG[o.eingang].d; b.dreh('Knickschutztülle', 'kunststoff:#B9BBBD', [[d + 7, 6], [d + 4, 14]], [LK + 2.5, 0, -T / 2], 'x', { in: g }); if (o.leitung) leitung(b, g, o.eingang, [[LK + 14, 0, -T / 2], ...o.leitung], 'kabel:#C9CBCC'); }
  return g;
}
