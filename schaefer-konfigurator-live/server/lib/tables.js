/* =====================================================================
   SCHÄFER Konfigurator Live – Tabellen-Dateien (ohne Fremdbibliotheken)
   ---------------------------------------------------------------------
   Inhalt
     1. CSV lesen/schreiben (Semikolon, UTF-8 mit BOM, Schutz vor Formel-Einschleusung)
     2. ZIP lesen/schreiben (Grundlage für XLSX)
     3. XLSX lesen/schreiben (Excel)
     4. readTable: Datei je nach Endung lesen
   ===================================================================== */
import zlib from 'node:zlib';

/* ---------------- CSV ---------------- */
/** Liest CSV mit automatischer Erkennung von Trennzeichen (; , Tab) und Zeichensatz (UTF-8 / Windows-1252) */
export function parseCsv(buf) {
  let text;
  if (Buffer.isBuffer(buf)) {
    if (buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) text = buf.slice(3).toString('utf8');
    else if (buf[0] === 0xFF && buf[1] === 0xFE) text = buf.slice(2).toString('utf16le');
    else {
      text = buf.toString('utf8');
      if (text.includes('\uFFFD')) text = decode1252(buf);   // SAP-Exporte sind oft Windows-1252
    }
  } else text = String(buf);
  const firstLine = text.split(/\r?\n/).find(l => l.trim()) || '';
  const counts = { ';': (firstLine.match(/;/g) || []).length, ',': (firstLine.match(/,/g) || []).length, '\t': (firstLine.match(/\t/g) || []).length, '|': (firstLine.match(/\|/g) || []).length };
  const sep = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][1] > 0 ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] : ';';
  const rows = []; let row = [], cell = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
      else cell += ch;
    } else if (ch === '"' && cell === '') inQ = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return { rows: rows.filter(r => r.some(c => String(c).trim() !== '')).map(r => r.map(c => String(c).trim())), separator: sep };
}
function decode1252(buf) {
  const map = { 0x80: '€', 0x82: '‚', 0x84: '„', 0x85: '…', 0x8A: 'Š', 0x8C: 'Œ', 0x8E: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x96: '–', 0x97: '—', 0x99: '™', 0x9A: 'š', 0x9C: 'œ', 0x9E: 'ž', 0x9F: 'Ÿ' };
  let s = ''; for (const b of buf) s += b < 0x80 ? String.fromCharCode(b) : (map[b] || String.fromCharCode(b)); return s;
}
/** CSV für Excel (deutsch): Semikolon, UTF-8 mit BOM, Dezimalkomma */
export function toCsv(rows, { sep = ';', bom = true } = {}) {
  const esc = v => {
    if (v === null || v === undefined) return '';
    let s = typeof v === 'number' ? String(v).replace('.', ',') : String(v);
    // Schutz vor Formel-Einschleusung (CSV-Injection): Texte, die Excel als Formel lesen würde, mit ' entschärfen
    if (typeof v !== 'number' && /^(?:[=+@\t\r]|-(?!\d))/.test(s)) s = "'" + s;
    if (/[";\n\r]/.test(s) || s.includes(sep)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  return (bom ? '﻿' : '') + rows.map(r => r.map(esc).join(sep)).join('\r\n') + '\r\n';
}

/* ---------------- ZIP (für XLSX) ---------------- */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF; for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

export function readZip(buf) {
  // Ende des zentralen Verzeichnisses suchen
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Keine gültige Excel-/ZIP-Datei.');
  const count = buf.readUInt16LE(eocd + 10); let off = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) break;
    const method = buf.readUInt16LE(off + 10), csize = buf.readUInt32LE(off + 20);
    const nlen = buf.readUInt16LE(off + 28), xlen = buf.readUInt16LE(off + 30), clen = buf.readUInt16LE(off + 32), lho = buf.readUInt32LE(off + 42);
    const name = buf.slice(off + 46, off + 46 + nlen).toString('utf8');
    const lnlen = buf.readUInt16LE(lho + 26), lxlen = buf.readUInt16LE(lho + 28);
    const data = buf.slice(lho + 30 + lnlen + lxlen, lho + 30 + lnlen + lxlen + csize);
    files[name] = method === 0 ? data : method === 8 ? zlib.inflateRawSync(data) : null;
    off += 46 + nlen + xlen + clen;
  }
  return files;
}
export function writeZip(entries) {
  const locals = [], centrals = []; let offset = 0;
  for (const [name, content] of Object.entries(entries)) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const comp = zlib.deflateRawSync(data); const crc = crc32(data); const nb = Buffer.from(name, 'utf8');
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(0, 10); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nb.length, 26); lh.writeUInt16LE(0, 28);
    locals.push(lh, nb, comp);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(0, 12); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nb.length, 28);
    ch.writeUInt32LE(offset, 42); centrals.push(ch, nb);
    offset += 30 + nb.length + comp.length;
  }
  const cd = Buffer.concat(centrals); const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(entries).length, 8); end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

/* ---------------- XLSX ---------------- */
const xmlUnesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&amp;/g, '&');
const xmlEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const colIndex = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };

/** Liest das erste (oder benannte) Tabellenblatt einer XLSX-Datei als Zeilenliste */
export function readXlsx(buf, sheetName) {
  const files = readZip(buf);
  const shared = [];
  const ss = files['xl/sharedStrings.xml'];
  if (ss) for (const m of ss.toString('utf8').matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(xmlUnesc([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')));
  const wb = files['xl/workbook.xml'] ? files['xl/workbook.xml'].toString('utf8') : '';
  const sheets = [...wb.matchAll(/<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)].map(m => ({ name: xmlUnesc(m[1]), rid: m[2] }));
  const rels = files['xl/_rels/workbook.xml.rels'] ? files['xl/_rels/workbook.xml.rels'].toString('utf8') : '';
  let target = 'xl/worksheets/sheet1.xml';
  const pick = sheetName ? sheets.find(s => s.name === sheetName) : sheets[0];
  if (pick) { const m = new RegExp(`Id="${pick.rid}"[^>]*Target="([^"]+)"|Target="([^"]+)"[^>]*Id="${pick.rid}"`).exec(rels); if (m) target = 'xl/' + (m[1] || m[2]).replace(/^\/?xl\//, '').replace(/^\//, ''); }
  const sheet = files[target]; if (!sheet) throw new Error('Kein Tabellenblatt gefunden.');
  const rows = [];
  for (const rm of sheet.toString('utf8').matchAll(/<row[^>]*?(?:r="(\d+)")?[^>]*>([\s\S]*?)<\/row>/g)) {
    const r = [];
    for (const cm of rm[2].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1]; const inner = cm[2] || '';
      const ref = (/r="([A-Z]+\d+)"/.exec(attrs) || [])[1]; const t = (/t="(\w+)"/.exec(attrs) || [])[1];
      let v = (/<v>([\s\S]*?)<\/v>/.exec(inner) || [])[1];
      if (t === 's') v = shared[Number(v)] ?? '';
      else if (t === 'inlineStr') v = xmlUnesc([...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(''));
      else if (v !== undefined) v = xmlUnesc(v);
      const idx = ref ? colIndex(ref) : r.length;
      while (r.length < idx) r.push('');
      r[idx] = v === undefined ? '' : String(v).trim();
    }
    rows.push(r);
  }
  const width = Math.max(0, ...rows.map(r => r.length));
  return { rows: rows.filter(r => r.some(c => c !== '')).map(r => { while (r.length < width) r.push(''); return r; }), sheets: sheets.map(s => s.name) };
}

/** Schreibt eine einfache XLSX-Datei (ein oder mehrere Blätter; erste Zeile fett, Spaltenbreiten automatisch) */
export function writeXlsx(sheets) {
  // sheets: [{ name, rows: [[...]] }]
  const files = {};
  files['[Content_Types].xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
  files['_rels/.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  files['xl/workbook.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xmlEsc(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`;
  files['xl/_rels/workbook.xml.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  files['xl/styles.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE4F4FC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs></styleSheet>`;
  sheets.forEach((s, i) => {
    const colName = n => { let c = ''; n++; while (n) { const m = (n - 1) % 26; c = String.fromCharCode(65 + m) + c; n = Math.floor((n - 1) / 26); } return c; };
    const widths = [];
    s.rows.forEach(r => r.forEach((v, j) => { widths[j] = Math.min(60, Math.max(widths[j] || 8, String(v ?? '').length + 2)); }));
    const rowsXml = s.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
      const ref = colName(ci) + (ri + 1);
      if (v === null || v === undefined || v === '') return '';
      if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}"${ri === 0 ? ' s="1"' : (Math.round(v) !== v ? ' s="2"' : '')}><v>${v}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    files[`xl/worksheets/sheet${i + 1}.xml`] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rowsXml}</sheetData><autoFilter ref="A1:${colName(Math.max(0, widths.length - 1))}${Math.max(1, s.rows.length)}"/></worksheet>`;
  });
  return writeZip(files);
}

/** Datei je nach Endung lesen */
export function readTable(buf, filename) {
  const isXlsx = /\.xlsx$/i.test(filename || '') || (buf[0] === 0x50 && buf[1] === 0x4B);
  if (isXlsx) return { ...readXlsx(buf), format: 'xlsx' };
  return { ...parseCsv(buf), format: 'csv' };
}
