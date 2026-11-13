/* =====================================================================
   SCHÄFER Konfigurator Live – Angebotsunterlagen als PDF (ohne Zusatzbibliothek)
   ---------------------------------------------------------------------
   Inhalt
     1. Kleiner PDF-Schreiber: A4, Schriften Helvetica/Helvetica-Bold (WinAnsi, Umlaute und €), JPEG-Bilder,
        Linien, Flächen, Pfade (gestrichelt, gefüllt), Kreise, gedrehter Text, Zeilenumbruch nach Schriftbreiten, Seitenumbruch;
        exportiert (createDoc, wrap, widthOf, jpegOf) für weitere Unterlagen wie das Produktblatt (server/lib/produktblatt.js)
     2. angebotPdf(packet, { image, preise, bereich }): Kopf mit Logo, Rendering der Konfiguration, Eckdaten,
        Ihre Auswahl (Merkmale), Positionen mit Preisen oder „auf Anfrage“, So geht es weiter, Fußzeile
   Datenquelle ist immer das Exportpaket aus den gespeicherten Belegdaten (exporters.exportPacket) – keine eigenen
   Summen. preise = false blendet alle Beträge aus (Einstellung „Preise im Konfigurator anzeigen“, Kundenfassung).
   ===================================================================== */
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';

/* ---------------------------------------------------------------------
   1. PDF-Schreiber
   --------------------------------------------------------------------- */
// Zeichenbreiten (1/1000 em) der Standardschriften für ASCII 32–126 und die benötigten WinAnsi-Zeichen
const W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const X_REG = { 0x80: 556, 0x84: 333, 0x85: 1000, 0x91: 222, 0x92: 222, 0x93: 333, 0x94: 333, 0x95: 350, 0x96: 556, 0x97: 1000, 0xA0: 278, 0xA7: 556, 0xB0: 400, 0xB2: 333, 0xB3: 333, 0xB7: 278, 0xC4: 667, 0xD6: 778, 0xD7: 584, 0xDC: 722, 0xDF: 611, 0xE4: 556, 0xE9: 556, 0xF6: 556, 0xFC: 556 };
const X_BOLD = { 0x80: 556, 0x84: 500, 0x85: 1000, 0x91: 278, 0x92: 278, 0x93: 500, 0x94: 500, 0x95: 350, 0x96: 556, 0x97: 1000, 0xA0: 278, 0xA7: 556, 0xB0: 400, 0xB2: 333, 0xB3: 333, 0xB7: 278, 0xC4: 722, 0xD6: 778, 0xD7: 584, 0xDC: 722, 0xDF: 611, 0xE4: 556, 0xE9: 556, 0xF6: 611, 0xFC: 611 };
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
export const widthOf = (s, size, bold) => ansi(s).reduce((a, c) => a + (c >= 32 && c <= 126 ? (bold ? W_BOLD : W_REG)[c - 32] : ((bold ? X_BOLD : X_REG)[c] || 556)), 0) * size / 1000;
const pdfStr = bytes => '(' + bytes.map(b => b === 0x28 || b === 0x29 || b === 0x5C ? '\\' + String.fromCharCode(b) : b < 32 || b > 126 ? '\\' + b.toString(8).padStart(3, '0') : String.fromCharCode(b)).join('') + ')';
const rgb = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');

export const PAGE_W = 595.28, PAGE_H = 841.89;
export function createDoc() {
  const pages = [], images = [];
  let cur = null;
  const page = () => { cur = []; pages.push(cur); return cur; };
  const y = v => (PAGE_H - v).toFixed(2);
  return {
    page,
    text(x, top, s, { size = 10, bold = false, color = '#15191E' } = {}) { cur.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${rgb(color)} rg ${x.toFixed(2)} ${y(top + size * 0.8)} Td ${pdfStr(ansi(s))} Tj ET`); },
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
      const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      const imgRefs = images.map(img => ({ name: img.name, id: add({ dict: `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.data.length} >>`, data: img.data }) }));
      const res = `<< /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> /XObject << ${imgRefs.map(r => `/${r.name} ${r.id} 0 R`).join(' ')} >> >>`;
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
      const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info << /Producer (SCHAEFER Konfigurator) >> >>\nstartxref\n${pos}\n%%EOF\n`;
      parts.push(Buffer.from(xref, 'latin1'));
      return Buffer.concat(parts);
    },
  };
}
/** Text in Zeilen umbrechen (an Leerzeichen, sehr lange Wörter hart) */
export function wrap(s, width, size, bold = false) {
  const out = [];
  for (const para of String(s ?? '').split(/\n/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (widthOf(next, size, bold) <= width) { line = next; continue; }
      if (line) out.push(line);
      line = word;
      while (widthOf(line, size, bold) > width && line.length > 1) { let n = line.length - 1; while (n > 1 && widthOf(line.slice(0, n), size, bold) > width) n--; out.push(line.slice(0, n)); line = line.slice(n); }
    }
    out.push(line);
  }
  return out;
}

/* ---------------------------------------------------------------------
   2. Angebotsunterlagen
   --------------------------------------------------------------------- */
const C = { brand: '#009FE3', brandInk: '#0072A8', ink: '#15191E', ink2: '#434B54', ink3: '#69727C', hair: '#E6E9EC', fill: '#F5F7F9', soft: '#EAF6FD' };
const BRAND = {
  betrieb: { name: 'SCHÄFER Betriebseinrichtungen', logo: 'public/assets/img/schaefer-betriebseinrichtungen-logo.png', phone: '+49 2741 283-770' },
  rack: { name: 'SCHÄFER IT-Systems', logo: 'public/assets/img/schaefer-it-systems-logo.png', phone: '+49 2741 283-770' },
};
const eur = v => (v === null || v === undefined ? 'auf Anfrage' : Number(v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }));
const date = s => new Date(s || Date.now()).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** JPEG für das PDF: beliebiges Bild (Buffer oder data:-Adresse) → RGB-JPEG auf weißem Grund
    @param {Buffer | string | null | undefined} src @param {number} maxW */
export async function jpegOf(src, maxW) {
  if (!src) return null;
  try {
    const { default: sharp } = await import('sharp');
    const buf = typeof src === 'string' ? Buffer.from(src.replace(/^data:image\/\w+;base64,/, ''), 'base64') : src;
    const { data, info } = await sharp(buf).flatten({ background: '#ffffff' }).resize({ width: maxW, withoutEnlargement: true }).jpeg({ quality: 88, progressive: false, chromaSubsampling: '4:4:4' }).toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch { return null; }
}

/**
 * @param {ReturnType<typeof import('./exporters.js').exportPacket>} p
 * @param {{ image?: string | Buffer | null, preise?: boolean, bereich?: 'betrieb' | 'rack' }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function angebotPdf(p, { image = null, preise = true, bereich = 'betrieb' } = {}) {
  const B = BRAND[bereich] || BRAND.betrieb;
  const doc = createDoc();
  const M = 48, R = PAGE_W - M, CW = R - M, BOTTOM = PAGE_H - 70;
  const logo = await jpegOf(fs.existsSync(path.join(ROOT, B.logo)) ? fs.readFileSync(path.join(ROOT, B.logo)) : null, 600);
  const logoImg = logo ? doc.addImage(logo) : null;
  const render = await jpegOf(image, 1400);
  const renderImg = render ? doc.addImage(render) : null;
  let y = 0;

  const header = (first) => {
    doc.page();
    doc.rect(0, 0, PAGE_W, 5, C.brand);
    if (logoImg) { const h = first ? 34 : 24; doc.image(logoImg, M, first ? 34 : 26, h * logoImg.width / logoImg.height, h); }
    else doc.text(M, first ? 40 : 30, B.name, { size: 14, bold: true, color: C.brand });
    const t = first ? 'Angebotsunterlagen' : `Angebotsunterlagen · ${p.vorgang.nummer}`;
    doc.text(R - widthOf(t, first ? 9 : 8, true), first ? 36 : 30, t, { size: first ? 9 : 8, bold: true, color: C.brandInk });
    if (first) { const d = `Stand ${date(p.erstellt)}`; doc.text(R - widthOf(d, 8.5), 50, d, { size: 8.5, color: C.ink3 }); }
    y = first ? 92 : 70;
  };
  const footer = () => {
    doc.line(M, PAGE_H - 52, R, PAGE_H - 52);
    doc.text(M, PAGE_H - 44, `${B.name} · Beratung ${B.phone}`, { size: 7.5, color: C.ink3 });
    doc.text(M, PAGE_H - 34, 'Unverbindliche Konfiguration – das verbindliche Angebot erhalten Sie von unserem Vertrieb.', { size: 7.5, color: C.ink3 });
  };
  const ensure = h => { if (y + h > BOTTOM) { footer(); header(false); } };
  const section = (title, need = 48) => { ensure(need); y += 10; doc.text(M, y, title.toUpperCase(), { size: 8, bold: true, color: C.brandInk }); y += 14; doc.line(M, y, R, y, C.hair, 0.8); y += 8; };

  /* Kopf und Titel */
  header(true);
  doc.text(M, y, p.produkt.name, { size: 22, bold: true }); y += 30;
  for (const l of wrap(p.vorgang.titel && p.vorgang.titel !== p.produkt.name ? p.vorgang.titel : 'Ihre Konfiguration', CW, 11)) { doc.text(M, y, l, { size: 11, color: C.ink2 }); y += 15; }
  y += 10;

  /* Rendering links, Eckdaten rechts */
  const boxH = 210, imgW = renderImg ? 300 : 0;
  if (renderImg) {
    doc.rect(M, y, imgW, boxH, C.fill);
    const s = Math.min((imgW - 16) / renderImg.width, (boxH - 16) / renderImg.height), w = renderImg.width * s, h = renderImg.height * s;
    doc.image(renderImg, M + (imgW - w) / 2, y + (boxH - h) / 2, w, h);
  }
  const fx = M + (renderImg ? imgW + 22 : 0), fw = R - fx;
  const facts = [['Vorgang', p.vorgang.nummer], ['Datum', date(p.vorgang.uebermitteltAm || p.vorgang.erstelltAm || p.erstellt)], ['Stückzahl', String(p.vorgang.menge || 1)],
    ['Endproduktnummer', p.nummern.endproduktnummer], ['Typenschlüssel', p.nummern.typenschluessel],
    ['Firma', p.kunde && (p.kunde.firma || p.kunde.unternehmen) || ''], ['Ansprechpartner', p.kunde && (p.kunde.ansprechpartner || p.kunde.name) || ''],
    ['Ihr Kontakt bei SCHÄFER', p.vertrieb ? p.vertrieb.name : 'Vertriebsteam']].filter(([, v]) => v);
  let fy = y + 4;
  if (renderImg) for (const [k, v] of facts) {
    doc.text(fx, fy, k, { size: 8, color: C.ink3 }); fy += 11;
    for (const l of wrap(v, fw, 10, true).slice(0, 2)) { doc.text(fx, fy, l, { size: 10, bold: true }); fy += 13; }
    fy += 5;
  } else {
    // ohne Rendering: Eckdaten in drei Spalten statt einer langen Liste
    const cw = (CW - 40) / 3;
    for (let i = 0; i < facts.length; i += 3) {
      const row = facts.slice(i, i + 3), ls = row.map(([, v]) => wrap(v, cw, 10, true).slice(0, 2));
      row.forEach(([k], j) => { const x = M + j * (cw + 20); doc.text(x, fy, k, { size: 8, color: C.ink3 }); ls[j].forEach((l, n) => doc.text(x, fy + 11 + n * 13, l, { size: 10, bold: true })); });
      fy += 11 + Math.max(...ls.map(l => l.length)) * 13 + 8;
    }
  }
  y = Math.max(y + (renderImg ? boxH : 0), fy) + 14;

  /* Ihre Auswahl */
  if (p.merkmale.length) {
    section('Ihre Auswahl');
    const half = (CW - 20) / 2;
    const rows = p.merkmale.filter(m => m.wertBezeichnung !== '' && m.wertBezeichnung !== null);
    for (let i = 0; i < rows.length; i += 2) {
      const pair = rows.slice(i, i + 2);
      const lines = pair.map(m => wrap(String(m.wertBezeichnung), half - 4, 9.5, true));
      const h = 12 + Math.max(...lines.map(l => l.length)) * 12 + 6;
      ensure(h);
      pair.forEach((m, k) => {
        const x = M + k * (half + 20);
        doc.text(x, y, m.bezeichnung || m.merkmal, { size: 8, color: C.ink3 });
        lines[k].forEach((l, j) => doc.text(x, y + 12 + j * 12, l, { size: 9.5, bold: true }));
      });
      y += h;
    }
  }

  /* Positionen */
  section('Positionen');
  const col = { pos: M, txt: M + 30, mat: R - 230, qty: R - 140, sum: R };
  const th = (s, x, right) => doc.text(right ? x - widthOf(s, 7.5, true) : x, y, s, { size: 7.5, bold: true, color: C.ink3 });
  th('Pos.', col.pos); th('Bezeichnung', col.txt); th('Material', col.mat); th('Menge', col.qty + 30, true); th(preise ? 'Gesamt netto' : '', col.sum, true);
  y += 14; doc.line(M, y - 3, R, y - 3);
  for (const l of p.stueckliste) {
    const t = wrap(l.bezeichnung, col.mat - col.txt - 14, 9, l.rolle === 'main');
    const h = Math.max(1, t.length) * 12 + 7;
    ensure(h);
    doc.text(col.pos, y, String(l.position), { size: 9, color: C.ink3 });
    t.forEach((s, j) => doc.text(col.txt, y + j * 12, s, { size: 9, bold: l.rolle === 'main' }));
    doc.text(col.mat, y, l.material || '–', { size: 8.5, color: C.ink2 });
    const q = String(l.menge); doc.text(col.qty + 30 - widthOf(q, 9), y, q, { size: 9 });
    if (preise) { const s = eur(l.gesamtpreis); doc.text(col.sum - widthOf(s, 9), y, s, { size: 9 }); }
    y += h; doc.line(M, y - 4, R, y - 4, '#EEF0F2', 0.5);
  }
  /* Summe */
  ensure(70); y += 6;
  doc.rect(M, y, CW, preise && p.preise.vollstaendig ? 58 : 44, C.soft);
  if (preise && p.preise.vollstaendig) {
    const rows = [['Summe netto', eur(p.preise.netto)], [`zzgl. MwSt. ${Math.round((p.preise.mwst || 0) * 100)} %`, eur((p.preise.brutto ?? 0) - (p.preise.netto ?? 0))]];
    rows.forEach(([k, v], i) => { doc.text(M + 14, y + 10 + i * 13, k, { size: 9, color: C.ink2 }); doc.text(R - 14 - widthOf(v, 9), y + 10 + i * 13, v, { size: 9, color: C.ink2 }); });
    const b = eur(p.preise.brutto); doc.text(M + 14, y + 38, 'Gesamt brutto', { size: 10.5, bold: true }); doc.text(R - 14 - widthOf(b, 13, true), y + 36, b, { size: 13, bold: true });
    y += 70;
  } else {
    doc.text(M + 14, y + 11, 'Gesamtpreis: auf Anfrage', { size: 11, bold: true });
    doc.text(M + 14, y + 27, 'Ihr persönliches Angebot mit Preisen, Lieferzeit und Montage erstellt unser Vertrieb.', { size: 8.5, color: C.ink2 });
    y += 56;
  }

  /* So geht es weiter */
  if (p.vorgang.kommentar) { section('Ihre Nachricht an uns'); for (const l of wrap(p.vorgang.kommentar, CW, 9.5)) { ensure(13); doc.text(M, y, l, { size: 9.5, color: C.ink2 }); y += 13; } y += 6; }
  section('So geht es weiter', 48 + 3 * 22);
  const steps = ['Wir prüfen Ihre Konfiguration technisch und klären offene Punkte.', 'Ihr persönlicher Ansprechpartner meldet sich innerhalb von zwei Werktagen.', 'Sie erhalten ein verbindliches Angebot mit Lieferzeit – auf Wunsch inklusive Montage.'];
  steps.forEach((s, i) => {
    ensure(20);
    doc.rect(M, y - 1, 16, 16, C.brand); const n = String(i + 1); doc.text(M + 8 - widthOf(n, 9, true) / 2, y + 2.5, n, { size: 9, bold: true, color: '#FFFFFF' });
    doc.text(M + 26, y + 2, s, { size: 9.5, color: C.ink2 }); y += 22;
  });
  footer();
  return doc.build();
}
