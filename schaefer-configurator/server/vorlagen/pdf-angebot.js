/* =====================================================================
   SCHÄFER Konfigurator – Angebotsunterlagen als PDF (ohne Zusatzbibliothek)
   ---------------------------------------------------------------------
   Inhalt
     1. Kleiner PDF-Schreiber: A4, Hausschrift Open Sans (pdf-schrift.js) oder Helvetica (WinAnsi, Umlaute und €), JPEG-Bilder,
        Linien, Flächen, Pfade (gestrichelt, gefüllt), Kreise, gedrehter Text, Zeilenumbruch nach Schriftbreiten, Seitenumbruch
     2. angebotPdf(paket, { image, bilder, preise, marke, bereich }): Kopf mit Logo, Rendering mittig auf ruhigem Grund, Eckdaten,
        Kontakt, Ihre Ausführung, weitere Ansichten, Positionen mit Preisen oder „auf Anfrage“, Typenschlüssel, Ablauf, Fußzeile
   Datenquelle ist immer eine gespeicherte Anfrage-Position, aufbereitet von paket() in anfragen.js – das PDF rechnet nichts
   selbst. preise = false blendet alle Beträge aus; anfragen.js ruft es immer so auf (Preise verlassen den Server nicht).
   ===================================================================== */
/* Aufgerufen von: server/anfragen.js (pdfFuer: Mail-Anhang und Admin-Download).
   Einheiten: PDF-Punkte (1 pt = 1/72 Zoll ≈ 0,353 mm); A4 = 595,28 × 841,89 pt. Koordinaten hier von oben gemessen (top),
   createDoc rechnet sie in PDF-Koordinaten (von unten) um. Schriftgrößen in pt. */
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../einstellungen.js';
import { hausschrift } from '../pdf-schrift.js';

/* ---------------------------------------------------------------------
   1. PDF-Schreiber
   --------------------------------------------------------------------- */
// Zeichenbreiten (1/1000 em) der Standardschriften für ASCII 32–126 und die benötigten WinAnsi-Zeichen
const W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const X_REG = { 0x80: 556, 0x84: 333, 0x85: 1000, 0x91: 222, 0x92: 222, 0x93: 333, 0x94: 333, 0x95: 350, 0x96: 556, 0x97: 1000, 0xA0: 278, 0xA7: 556, 0xB0: 400, 0xB2: 333, 0xB3: 333, 0xB7: 278, 0xC4: 667, 0xD6: 778, 0xD7: 584, 0xDC: 722, 0xDF: 611, 0xE4: 556, 0xE9: 556, 0xF6: 556, 0xFC: 556 };
const X_BOLD = { 0x80: 556, 0x84: 500, 0x85: 1000, 0x91: 278, 0x92: 278, 0x93: 500, 0x94: 500, 0x95: 350, 0x96: 556, 0x97: 1000, 0xA0: 278, 0xA7: 556, 0xB0: 400, 0xB2: 333, 0xB3: 333, 0xB7: 278, 0xC4: 722, 0xD6: 778, 0xD7: 584, 0xDC: 722, 0xDF: 611, 0xE4: 556, 0xE9: 556, 0xF6: 611, 0xFC: 611 };
// Unicode-Zeichen außerhalb von Latin-1 → WinAnsi-Code; Zeichen ohne Entsprechung (″ ≤ ≥ →) werden ersetzt (" < > >)
const WIN = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '″': 0x22, '≤': 0x3C, '≥': 0x3E, '→': 0x3E, ' ': 0x20, ' ': 0x20 };
/** Unicode → WinAnsi-Bytes (unbekannte Zeichen als „?“) @param {string} s */
function ansi(s) {
  const out = [];
  for (const ch of String(s ?? '').normalize('NFC')) {
    const c = ch.codePointAt(0) ?? 63;
    if (WIN[ch] !== undefined) out.push(WIN[ch]);
    else if ((c >= 32 && c <= 126) || (c >= 0xA0 && c <= 0xFF)) out.push(c);
    else out.push(63);
  }
  return out;
}
// Textbreite in pt für Helvetica (nur ohne Hausschrift); unbekannte Zeichen mit 556/1000 em geschätzt
const widthOf = (s, size, bold) => ansi(s).reduce((a, c) => a + (c >= 32 && c <= 126 ? (bold ? W_BOLD : W_REG)[c - 32] : ((bold ? X_BOLD : X_REG)[c] || 556)), 0) * size / 1000;
// PDF-Textliteral: Klammern und Backslash maskiert, Nicht-ASCII oktal
const pdfStr = bytes => '(' + bytes.map(b => b === 0x28 || b === 0x29 || b === 0x5C ? '\\' + String.fromCharCode(b) : b < 32 || b > 126 ? '\\' + b.toString(8).padStart(3, '0') : String.fromCharCode(b)).join('') + ')';
// '#RRGGBB' → 'r g b' mit Werten 0–1 für PDF-Farbbefehle
const rgb = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');

const PAGE_W = 595.28, PAGE_H = 841.89;
/** @param {{ schrift?: ReturnType<typeof hausschrift>, titel?: string }} [o] schrift: Hausschrift einbetten (sonst Helvetica) */
/* Kleiner PDF-Schreiber. Gibt Zeichenbefehle zurück (text, rect, line, round, path, frame, circle, image …) und build() für den Buffer.
   Schriften: F1 regular, F2 bold, F3 light (ohne Hausschrift = F1). Bilder nur als JPEG (DCTDecode). */
function createDoc({ schrift = null, titel = '' } = {}) {
  const pages = [], images = [];
  const gewicht = (bold, weight) => weight || (bold ? 'bold' : 'regular');
  const FONT = { regular: 'F1', bold: 'F2', light: schrift ? 'F3' : 'F1' };
  const breite = (s, size, g = 'regular') => (schrift ? ansi(s).reduce((a, c) => a + (schrift[g].breiten[c - 32] || 0), 0) * size / 1000 : widthOf(s, size, g === 'bold'));
  let cur = null;
  const page = () => { cur = []; pages.push(cur); return cur; };
  const y = v => (PAGE_H - v).toFixed(2);
  return {
    page,
    /** Textbreite in der Schrift dieses Dokuments @param {string} s @param {number} size @param {'light' | 'regular' | 'bold'} [g] */
    w: breite,
    /** Zeilenumbruch in der Schrift dieses Dokuments */
    wrap: (s, width, size, g = 'regular') => wrap(s, width, size, g === 'bold', breite, g),
    /** Rechteck mit runden Ecken (gefüllt) */
    round(x, top, w, h, rad, fill) {
      // 0,5523 ≈ 4/3·(√2−1): Kontrollpunktabstand, mit dem vier Bézier-Bögen einen Viertelkreis annähern (auch in circle())
      const k = 0.5523 * rad, X = v => v.toFixed(2), Y = v => y(v), b = top + h, e = x + w;
      cur.push(`q ${rgb(fill)} rg ${X(x + rad)} ${Y(top)} m ${X(e - rad)} ${Y(top)} l ${X(e - rad + k)} ${Y(top)} ${X(e)} ${Y(top + rad - k)} ${X(e)} ${Y(top + rad)} c ${X(e)} ${Y(b - rad)} l ${X(e)} ${Y(b - rad + k)} ${X(e - rad + k)} ${Y(b)} ${X(e - rad)} ${Y(b)} c `
        + `${X(x + rad)} ${Y(b)} l ${X(x + rad - k)} ${Y(b)} ${X(x)} ${Y(b - rad + k)} ${X(x)} ${Y(b - rad)} c ${X(x)} ${Y(top + rad)} l ${X(x)} ${Y(top + rad - k)} ${X(x + rad - k)} ${Y(top)} ${X(x + rad)} ${Y(top)} c f Q`);
    },
    text(x, top, s, { size = 10, bold = false, weight = '', color = '#15191E', spacing = 0 } = {}) { cur.push(`BT /${FONT[gewicht(bold, weight)]} ${size} Tf ${spacing ? `${spacing} Tc ` : '0 Tc '}${rgb(color)} rg ${x.toFixed(2)} ${y(top + size * 0.8)} Td ${pdfStr(ansi(s))} Tj ET`); },
    /** Text um 90° gegen den Uhrzeigersinn gedreht; (x, top) = Grundlinie am Textanfang (unten) */
    textUp(x, top, s, { size = 10, bold = false, color = '#15191E' } = {}) { cur.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${rgb(color)} rg 0 1 -1 0 ${x.toFixed(2)} ${y(top)} Tm ${pdfStr(ansi(s))} Tj ET`); },
    /** Linienzug [[x, top], …]; stroke/fill als Farbe, dash z. B. [3, 2], close schließt den Zug */
    path(points, { stroke = '#15191E', fill = '', width = 0.6, dash = null, close = false } = {}) {
      if (!points.length) return;
      const d = points.map(([px, pt], i) => `${px.toFixed(2)} ${y(pt)} ${i ? 'l' : 'm'}`).join(' ');
      const op = fill && stroke ? (close ? 'b' : 'B') : fill ? 'f' : (close ? 's' : 'S');
      cur.push(`q ${dash ? `[${dash.join(' ')}] 0 d` : ''} ${stroke ? `${rgb(stroke)} RG ${width} w` : ''} ${fill ? `${rgb(fill)} rg` : ''} ${d} ${op} Q`);
    },
    /** Rechteck nur als Umriss */
    frame(x, top, w, h, color = '#15191E', width = 0.6, dash = null) { this.path([[x, top], [x + w, top], [x + w, top + h], [x, top + h]], { stroke: color, width, dash, close: true }); },
    /** Kreis (vier Bézier-Bögen) */
    circle(cx, ct, r, { stroke = '#15191E', fill = '', width = 0.6 } = {}) {
      const k = 0.5523 * r, X = v => v.toFixed(2), Y = v => y(v);
      const d = `${X(cx + r)} ${Y(ct)} m ${X(cx + r)} ${Y(ct - k)} ${X(cx + k)} ${Y(ct - r)} ${X(cx)} ${Y(ct - r)} c ${X(cx - k)} ${Y(ct - r)} ${X(cx - r)} ${Y(ct - k)} ${X(cx - r)} ${Y(ct)} c `
        + `${X(cx - r)} ${Y(ct + k)} ${X(cx - k)} ${Y(ct + r)} ${X(cx)} ${Y(ct + r)} c ${X(cx + k)} ${Y(ct + r)} ${X(cx + r)} ${Y(ct + k)} ${X(cx + r)} ${Y(ct)} c`;
      cur.push(`q ${stroke ? `${rgb(stroke)} RG ${width} w` : ''} ${fill ? `${rgb(fill)} rg` : ''} ${d} ${fill && stroke ? 'b' : fill ? 'f' : 's'} Q`);
    },
    /** Zu einer schon angelegten Seite zurückspringen (z. B. Fußzeile „Seite x von y“ am Ende) @param {number} i */
    setPage(i) { cur = pages[i]; },
    rect(x, top, w, h, color) { cur.push(`${rgb(color)} rg ${x.toFixed(2)} ${y(top + h)} ${w.toFixed(2)} ${h.toFixed(2)} re f`); },
    line(x1, t1, x2, t2, color = '#E6E9EC', width = 0.6) { cur.push(`${rgb(color)} RG ${width} w ${x1.toFixed(2)} ${y(t1)} m ${x2.toFixed(2)} ${y(t2)} l S`); },
    image(img, x, top, w, h) { cur.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y(top + h)} cm /${img.name} Do Q`); },
    /** @param {{ data: Buffer, width: number, height: number }} jpeg */
    addImage(jpeg) { const img = { ...jpeg, name: 'Im' + (images.length + 1) }; images.push(img); return img; },
    get pageCount() { return pages.length; },
    build() {
      const objs = [];   // Index = Objektnummer − 1
      const add = body => { objs.push(body); return objs.length; };
      const catalog = add(null), pagesObj = add(null);
      const einbetten = t => {
        const z = zlib.deflateSync(t.data), datei = add({ dict: `<< /Length ${z.length} /Length1 ${t.data.length} /Filter /FlateDecode >>`, data: z });
        // FontDescriptor: CapHeight 714 und StemV 80 sind feste Näherungen für Open Sans; Flags 32 = nicht-symbolische Schrift
        const beschr = add(`<< /Type /FontDescriptor /FontName /SKPDFA+${t.name} /Flags 32 /FontBBox [${t.bbox.join(' ')}] /ItalicAngle 0 /Ascent ${t.auf} /Descent ${t.ab} /CapHeight 714 /StemV 80 /FontFile2 ${datei} 0 R >>`);
        return add(`<< /Type /Font /Subtype /TrueType /BaseFont /SKPDFA+${t.name} /FirstChar 32 /LastChar 255 /Widths [${t.breiten.join(' ')}] /FontDescriptor ${beschr} 0 R /Encoding /WinAnsiEncoding >>`);
      };
      const f1 = schrift ? einbetten(schrift.regular) : add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      const f2 = schrift ? einbetten(schrift.bold) : add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      const f3 = schrift ? einbetten(schrift.light) : f1;
      const imgRefs = images.map(img => ({ name: img.name, id: add({ dict: `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.data.length} >>`, data: img.data }) }));
      const res = `<< /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R >> /XObject << ${imgRefs.map(r => `/${r.name} ${r.id} 0 R`).join(' ')} >> >>`;
      const kids = pages.map(ops => {
        const data = zlib.deflateSync(Buffer.from(ops.join('\n'), 'latin1'));
        const content = add({ dict: `<< /Length ${data.length} /Filter /FlateDecode >>`, data });
        return add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources ${res} /Contents ${content} 0 R >>`);
      });
      objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
      objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map(k => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
      const parts = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1')], offsets = [];
      let pos = parts[0].length;
      objs.forEach((o, i) => {
        const head = Buffer.from(`${i + 1} 0 obj\n`, 'latin1');
        const body = typeof o === 'string' ? Buffer.from(o + '\n', 'latin1') : Buffer.concat([Buffer.from(o.dict + '\nstream\n', 'latin1'), o.data, Buffer.from('\nendstream\n', 'latin1')]);
        const tail = Buffer.from('endobj\n', 'latin1');
        offsets.push(pos); parts.push(head, body, tail); pos += head.length + body.length + tail.length;
      });
      const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info << /Producer (SCHAEFER Konfigurator)${titel ? ` /Title ${pdfStr(ansi(titel))}` : ''} >> >>\nstartxref\n${pos}\n%%EOF\n`;
      parts.push(Buffer.from(xref, 'latin1'));
      return Buffer.concat(parts);
    },
  };
}
/** Text in Zeilen umbrechen (an Leerzeichen, sehr lange Wörter hart); breite/g: Schrift eines Dokuments (doc.wrap) */
function wrap(s, width, size, bold = false, breite = /** @type {any} */ (null), g = 'regular') {
  const W = t => (breite ? breite(t, size, g) : widthOf(t, size, bold)), out = [];
  for (const para of String(s ?? '').split(/\n/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (W(next) <= width) { line = next; continue; }
      if (line) out.push(line);
      line = word;
      while (W(line) > width && line.length > 1) { let n = line.length - 1; while (n > 1 && W(line.slice(0, n)) > width) n--; out.push(line.slice(0, n)); line = line.slice(n); }
    }
    out.push(line);
  }
  return out;
}

/* ---------------------------------------------------------------------
   2. Angebotsunterlagen
   --------------------------------------------------------------------- */
// Farben des PDFs (Hex); brand wie in mail-vorlagen.js, die übrigen Töne eigens für den Druck
const C = { brand: '#009FE3', brandInk: '#0072A8', ink: '#15191E', ink2: '#434B54', ink3: '#737B84', hair: '#E1E5E9', fill: '#F4F5F6', soft: '#EAF6FD' };
// Betrag als Euro (de-DE) oder „auf Anfrage“
const eur = v => (v === null || v === undefined ? 'auf Anfrage' : Number(v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }));
// Datum TT.MM.JJJJ in deutscher Zeit
const date = s => new Date(s || Date.now()).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });

/** JPEG für das PDF: beliebiges Bild (Buffer oder data:-Adresse) → RGB-JPEG auf weißem Grund
    @param {Buffer | string | null | undefined} src @param {number} maxW @param {string} [grund] */
// Grenze 40 000 000 Pixel (40 MP) für das Eingangsbild; JPEG-Qualität 90, ohne Farbunterabtastung (4:4:4) für scharfe Kanten. maxW in px.
async function jpegOf(src, maxW, grund = '#ffffff') {
  if (!src) return null;
  try {
    const { default: sharp } = await import('sharp');
    const buf = typeof src === 'string' ? Buffer.from(src.replace(/^data:image\/\w+;base64,/, ''), 'base64') : src;
    const { data, info } = await sharp(buf, { limitInputPixels: 40_000_000 }).flatten({ background: grund }).resize({ width: maxW, withoutEnlargement: true }).jpeg({ quality: 90, progressive: false, chromaSubsampling: '4:4:4' }).toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch { return null; }
}
/** Produktbild mittig setzen: gleichfarbigen Rand abschneiden (ältere Vorschaubilder stehen oft außermittig) und auf ruhigen Grund
    @param {Buffer | string | null | undefined} src */
async function produktJpeg(src) {
  if (!src) return null;
  try {
    const { default: sharp } = await import('sharp');
    const buf = typeof src === 'string' ? Buffer.from(src.replace(/^data:image\/\w+;base64,/, ''), 'base64') : src;
    // höchstens 24 Megapixel annehmen und vor der Randanalyse verkleinern (kleine Datei kann riesige Abmessungen haben)
    // 1800 px Kantenlänge für die Randanalyse; Ergebnis höchstens 1500 px breit, JPEG-Qualität 91
    const flach = await sharp(buf, { limitInputPixels: 24_000_000 }).resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true }).flatten({ background: C.fill }).png().toBuffer();
    // Farbe der Bildecke = Hintergrund; weicht sie vom Grund der Seite ab, bleibt das Bild unverändert (z. B. Raumbild)
    const { data: e } = await sharp(flach).extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
    // Ecke heller als 225 (je Kanal 0–255) gilt als ruhiger Grund; trim threshold 14 = Farbabstand, bis zu dem Rand weggeschnitten wird
    const ruhig = [...e.subarray(0, 3)].every(v => v > 225);
    const zu = ruhig ? await sharp(flach).trim({ threshold: 14 }).png().toBuffer().catch(() => flach) : flach;
    const { data, info } = await sharp(zu).resize({ width: 1500, withoutEnlargement: true }).jpeg({ quality: 91, progressive: false, chromaSubsampling: '4:4:4' }).toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height, grund: ruhig ? '#' + [...e.subarray(0, 3)].map(v => v.toString(16).padStart(2, '0')).join('') : C.fill };
  } catch { return null; }
}

/**
 * @param {any} p Vorgang als Paket (server/anfragen.js paket())
 * @param {{ image?: string | Buffer | null, bilder?: Array<{ titel: string, bild: string | Buffer }>, beschreibung?: string, preise?: boolean, marke: { name: string, logo: string }, bereich: { name: string, telefon: string } }} opts marke: Plattform (Logo), bereich: Ansprechpartner
 * @returns {Promise<Buffer>}
 */
export async function angebotPdf(p, { image = null, bilder = [], beschreibung = '', preise = true, marke, bereich }) {
  const doc = createDoc({ schrift: hausschrift(), titel: `Angebotsunterlagen ${p.vorgang.nummer}` });
  /* Seitenmaße in pt: M Rand links/rechts 50 (≈ 17,6 mm), R rechte Kante, CW Inhaltsbreite, BOTTOM 74 pt über dem unteren Rand –
     darunter liegt die Fußzeile (bei PAGE_H − 52 bis − 31). Logo höchstens 700 px breit eingebettet. */
  const M = 50, R = PAGE_W - M, CW = R - M, BOTTOM = PAGE_H - 74;
  const logo = await jpegOf(fs.existsSync(path.join(ROOT, marke.logo)) ? fs.readFileSync(path.join(ROOT, marke.logo)) : null, 700);
  const logoImg = logo ? doc.addImage(logo) : null;
  const held = await produktJpeg(image);
  const heldImg = held ? doc.addImage(held) : null;
  const weitere = [];
  // Weitere Ansichten: höchstens 4 (anfragen.js schickt ebenfalls höchstens 4)
  for (const b of bilder.slice(0, 4)) { const j = await produktJpeg(b.bild); if (j) weitere.push({ titel: b.titel, img: doc.addImage(j), grund: j.grund }); }
  let y = 0, kopfY = 0;   // kopfY: Anfang der Seite (dort kein Abstand vor der Überschrift)
  const T = (x, top, s, o = {}) => doc.text(x, top, s, o);
  const rechts = (x, top, s, o = {}) => doc.text(x - doc.w(s, o.size || 10, o.weight || (o.bold ? 'bold' : 'regular')), top, s, o);
  const label = (x, top, s, color = C.ink3) => T(x, top, s.toUpperCase(), { size: 6.8, bold: true, color, spacing: 0.75 });
  const bildIn = (img, x, top, w, h, rand, grund = C.fill) => {
    doc.round(x, top, w, h, 8, grund);
    const s = Math.min((w - 2 * rand) / img.width, (h - 2 * rand) / img.height), iw = img.width * s, ih = img.height * s;
    doc.image(img, x + (w - iw) / 2, top + (h - ih) / 2, iw, ih);
  };

  // Kopf jeder Seite: Logo 30 pt hoch auf Seite 1, 22 pt auf Folgeseiten; danach beginnt der Inhalt bei y = 88 bzw. 86
  const header = first => {
    doc.page();
    const lh = first ? 30 : 22;
    if (logoImg) doc.image(logoImg, M, 34, lh * logoImg.width / logoImg.height, lh);
    else T(M, 38, marke.name, { size: 14, bold: true, color: C.brand });
    if (first) { rechts(R, 36, 'Angebotsunterlagen', { size: 10.5, color: C.ink }); rechts(R, 52, `Stand ${date(p.erstellt)}`, { size: 8.5, color: C.ink3 }); }
    else { rechts(R, 36, p.vorgang.nummer, { size: 9, bold: true, color: C.ink }); rechts(R, 48, p.vorgang.titel || p.produkt.name, { size: 8, color: C.ink3 }); }
    y = first ? 88 : 86; if (!first) kopfY = y;
  };
  // Seitenumbruch, wenn h pt nicht mehr über BOTTOM passen
  const ensure = h => { if (y + h > BOTTOM) header(false); };
  // Abschnittsüberschrift 15 pt (light); need = Platz, der für den Anfang des Abschnitts frei sein muss
  const section = (title, need = 60) => { ensure(need + 40); y += y === kopfY ? 4 : 22; T(M, y, title, { size: 15, weight: 'light', color: C.ink }); y += 28; };

  /* ---------- Seite 1: Bild, Titel, Eckdaten ---------- */
  header(true);
  // Höhe des Produktbilds in pt: 262, mit Beschreibung 232 (damit Seite 1 nicht überläuft)
  const heldH = beschreibung ? 232 : 262;
  if (heldImg) { bildIn(heldImg, M, y, CW, heldH, 20, held.grund); y += heldH + 22; } else y += 12;
  const name = p.produkt.name, titel = p.vorgang.titel && p.vorgang.titel !== name ? p.vorgang.titel : '';
  // „Kleiderspind KL26 · 3 Abteile à 400 mm“ → Produkt groß, Ausführung darunter
  const zusatz = titel.startsWith(name) ? titel.slice(name.length).replace(/^[\s·–-]+/, '') : titel;
  for (const l of doc.wrap(name, CW, 27, 'light')) { T(M, y, l, { size: 27, weight: 'light', color: C.ink }); y += 34; }
  for (const l of doc.wrap(zusatz || 'Ihre Konfiguration', CW, 12.5, 'light')) { T(M, y, l, { size: 12.5, weight: 'light', color: C.ink2 }); y += 18; }
  y += 14;
  const eck = [['Vorgang', p.vorgang.nummer], ['Datum', date(p.vorgang.uebermitteltAm || p.vorgang.erstelltAm || p.erstellt)], ['Stückzahl', String(p.vorgang.menge || 1)],
    [p.nummern.katalogartikel ? 'Artikelnummer' : 'Konfigurationscode', p.nummern.endproduktnummer]].filter(([, v]) => v);
  // Spaltenanteile der vier Eckdaten (Summe 1)
  const ew = [0.24, 0.2, 0.17, 0.39];
  doc.line(M, y, R, y, C.hair, 0.8); doc.line(M, y + 46, R, y + 46, C.hair, 0.8);
  let ex = M;
  eck.forEach(([k, v], i) => { label(ex, y + 12, k); T(ex, y + 24, v, { size: 11, bold: true, color: C.ink }); ex += CW * ew[i]; });
  y += 46 + 18;

  /* Anfragende Seite und Ansprechperson */
  const k = /** @type {Record<string, any>} */ (p.kunde || {}), adr = k.anschrift || {};
  const kunde = [k.firma || k.unternehmen, k.ansprechpartner || k.name, adr.strasse, [k.plz || adr.plz, k.ort || adr.ort].filter(Boolean).join(' '), k.telefon, k.email].filter(Boolean).map(String);
  const kontakt = [p.vertrieb ? p.vertrieb.name : 'Ihr Vertriebsteam', bereich.name, `Beratung ${bereich.telefon}`, p.vertrieb && p.vertrieb.email].filter(Boolean).map(String);
  const kw = (CW - 14) / 2, zeilen = Math.max(Math.min(kunde.length, 5), kontakt.length, 3), kh = 34 + zeilen * 14;
  ensure(kh);
  [['Angefragt von', kunde.slice(0, 5)], ['Ihr Kontakt bei SCHÄFER', kontakt]].forEach(([t, ls], i) => {
    const x = M + i * (kw + 14);
    doc.round(x, y, kw, kh, 8, i ? C.soft : C.fill);
    label(x + 16, y + 14, String(t), i ? C.brandInk : C.ink3);
    /** @type {string[]} */ (ls).forEach((l, j) => T(x + 16, y + 28 + j * 14, doc.wrap(l, kw - 32, 9.5, j ? 'regular' : 'bold')[0] || '', { size: 9.5, bold: !j, color: j ? C.ink2 : C.ink }));
  });
  y += kh;

  /* ---------- Ihre Ausführung ---------- */
  if (beschreibung) { y += 18; for (const l of doc.wrap(beschreibung, CW, 9.5, 'regular')) { ensure(14); T(M, y, l, { size: 9.5, color: C.ink2 }); y += 14.5; } y -= 6; }
  const rows = p.merkmale.filter(m => m.wertBezeichnung !== '' && m.wertBezeichnung !== null);
  if (rows.length) {
    section('Ihre Ausführung');
    const half = (CW - 28) / 2;
    doc.line(M, y, M + half, y, C.hair, 0.8); if (rows.length > 1) doc.line(M + half + 28, y, R, y, C.hair, 0.8);
    for (let i = 0; i < rows.length; i += 2) {
      const pair = rows.slice(i, i + 2);
      const lines = pair.map(m => doc.wrap(String(m.wertBezeichnung), half * 0.56, 9.5, 'bold'));
      const links = pair.map(m => doc.wrap(m.bezeichnung || m.merkmal, half * 0.4, 9, 'regular'));
      const h = 12 + Math.max(...lines.map(l => l.length), ...links.map(l => l.length)) * 13;
      ensure(h);
      pair.forEach((m, j) => {
        const x = M + j * (half + 28);
        links[j].forEach((l, n) => T(x, y + 8 + n * 13, l, { size: 9, color: C.ink3 }));
        lines[j].forEach((l, n) => rechts(x + half, y + 8 + n * 13, l, { size: 9.5, bold: true, color: C.ink }));
        doc.line(x, y + h, x + half, y + h, C.hair, 0.6);
      });
      y += h;
    }
  }

  /* ---------- Weitere Ansichten ---------- */
  if (weitere.length) {
    const n = weitere.length, w = (CW - 14 * (Math.min(n, 2) - 1)) / Math.min(n, 2), h = n === 1 ? 250 : 222;
    section('Ansichten', h + 20);
    weitere.forEach((b, i) => {
      if (i && i % 2 === 0) { y += h + 30; ensure(h + 20); }
      const x = M + (i % 2) * (w + 14);
      bildIn(b.img, x, y, w, h, 16, b.grund);
      T(x, y + h + 7, b.titel, { size: 8, color: C.ink3 });
    });
    y += h + 18;
  }

  /* ---------- Positionen ---------- */
  section('Positionen', 70);
  // x-Positionen der Spalten; ohne Preise rückt „Material“ nach rechts und „Menge“ an den Rand
  const col = { pos: M, txt: M + 32, mat: preise ? R - 235 : R - 170, qty: preise ? R - 96 : R, sum: R };
  const kopf = () => {
    label(col.pos, y, 'Pos.'); label(col.txt, y, 'Bezeichnung'); label(col.mat, y, 'Material');
    const r = (x, s) => { const b = doc.w(s.toUpperCase(), 6.8, 'bold') + s.length * 0.75; label(x - b, y, s); };
    r(col.qty, 'Menge'); if (preise) r(col.sum, 'Gesamt netto');
    y += 14; doc.line(M, y, R, y, C.ink, 0.8);
  };
  kopf();
  for (const l of p.stueckliste) {
    const t = doc.wrap(l.bezeichnung, col.mat - col.txt - 16, 9.5, l.rolle === 'main' ? 'bold' : 'regular');
    const h = Math.max(1, t.length) * 13 + 14;
    if (y + h > BOTTOM) { header(false); kopf(); }
    T(col.pos, y + 9, String(l.position), { size: 9, color: C.ink3 });
    t.forEach((s, j) => T(col.txt, y + 9 + j * 13, s, { size: 9.5, bold: l.rolle === 'main', color: C.ink }));
    T(col.mat, y + 9, doc.wrap(l.material || '–', (preise ? 110 : 130), 8.5, 'regular')[0], { size: 8.5, color: C.ink2 });
    rechts(col.qty, y + 9, String(l.menge), { size: 9.5, color: C.ink });
    if (preise) rechts(col.sum, y + 9, eur(l.gesamtpreis), { size: 9.5, color: C.ink });
    y += h; doc.line(M, y, R, y, C.hair, 0.6);
  }
  const mitPreis = preise && p.preise.vollstaendig, bh = mitPreis ? 88 : 60;
  ensure(bh + 20); y += 16;
  doc.round(M, y, CW, bh, 8, C.soft);
  if (mitPreis) {
    [['Summe netto', eur(p.preise.netto)], [`zzgl. MwSt. ${Math.round((p.preise.mwst || 0) * 100)} %`, eur((p.preise.brutto ?? 0) - (p.preise.netto ?? 0))]]
      .forEach(([a, v], i) => { T(M + 18, y + 15 + i * 16, a, { size: 9.5, color: C.ink2 }); rechts(R - 18, y + 15 + i * 16, v, { size: 9.5, color: C.ink2 }); });
    doc.line(M + 18, y + 51, R - 18, y + 51, '#C5E5F6', 0.8);
    T(M + 18, y + 62, 'Gesamt brutto', { size: 11, bold: true, color: C.ink }); rechts(R - 18, y + 60, eur(p.preise.brutto), { size: 14, bold: true, color: C.ink });
  } else {
    T(M + 18, y + 15, 'Preis auf Anfrage', { size: 12, bold: true, color: C.ink });
    T(M + 18, y + 34, 'Ihr persönliches Angebot mit Preisen und Lieferzeit erstellt unser Vertrieb.', { size: 9, color: C.ink2 });
  }
  y += bh;
  // Typenschlüssel: Produkt und Ausführung in einer Zeile – für Rückfragen und die Auftragsbearbeitung
  if (p.nummern.typenschluessel) { ensure(34); y += 14; label(M, y + 1.5, 'Typenschlüssel'); T(M + 82, y, p.nummern.typenschluessel, { size: 9, bold: true, color: C.ink2 }); y += 12; }

  /* ---------- Nachricht und Ablauf ---------- */
  if (p.vorgang.kommentar) { section('Ihre Nachricht an uns', 20); for (const l of doc.wrap(p.vorgang.kommentar, CW, 10, 'regular')) { ensure(15); T(M, y, l, { size: 10, color: C.ink2 }); y += 15; } }
  section('So geht es weiter', 80);
  // Ablauf wie in der Kunden-Mail (mail-vorlagen.js, requestReceived); Zusage „zwei Werktage“ bei Änderung an beiden Stellen anpassen
  const steps = [['Prüfung', 'Wir prüfen Ihre Konfiguration technisch und klären offene Punkte.'], ['Persönlicher Kontakt', 'Ihr Ansprechpartner meldet sich innerhalb von zwei Werktagen.'], ['Verbindliches Angebot', 'Sie erhalten Ihr Angebot mit Preisen und Lieferzeit.']];
  const sw = (CW - 36) / 3;
  doc.line(M + 11, y + 11, M + 2 * (sw + 18) + 11, y + 11, '#BFE3F6', 1);
  steps.forEach(([t, s], i) => {
    const x = M + i * (sw + 18), n = String(i + 1);
    doc.circle(x + 11, y + 11, 11, { stroke: '', fill: C.brand }); T(x + 11 - doc.w(n, 10, 'bold') / 2, y + 6.2, n, { size: 10, bold: true, color: '#FFFFFF' });
    T(x, y + 32, t, { size: 10, bold: true, color: C.ink });
    doc.wrap(s, sw - 6, 9, 'regular').forEach((l, j) => T(x, y + 47 + j * 13, l, { size: 9, color: C.ink2 }));
  });

  /* ---------- Fußzeile auf jeder Seite ---------- */
  for (let i = 0, n = doc.pageCount; i < n; i++) {
    doc.setPage(i);
    doc.line(M, PAGE_H - 52, R, PAGE_H - 52, C.hair, 0.8);
    T(M, PAGE_H - 42, bereich.name, { size: 7.5, bold: true, color: C.ink2 });
    T(M, PAGE_H - 31, `Beratung ${bereich.telefon}`, { size: 7.5, color: C.ink3 });
    rechts(R, PAGE_H - 42, `Seite ${i + 1} von ${n}`, { size: 7.5, color: C.ink2 });
    rechts(R, PAGE_H - 31, 'Unverbindliche Konfiguration – verbindlich ist das Angebot unseres Vertriebs. Abbildungen ähnlich.', { size: 7.5, color: C.ink3 });
  }
  return doc.build();
}
