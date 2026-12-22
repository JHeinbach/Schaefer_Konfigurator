/* =====================================================================
   SCHÄFER Konfigurator – Tabellen- und ZIP-Dateien (ohne Fremdbibliotheken)
   ---------------------------------------------------------------------
   Inhalt
     1. toCsv(): CSV für Excel (Semikolon, UTF-8 mit BOM, Schutz vor Formel-Einschleusung) – Anfragen-Export im Admin-Bereich
     2. writeZip(): ZIP-Datei schreiben – „npm run paket -- packen“ (werkzeug/paket.mjs)
   ===================================================================== */
import zlib from 'node:zlib';

/* ---------------- 1. CSV ---------------- */
/** CSV für Excel (deutsch): Semikolon, UTF-8 mit BOM, Dezimalkomma */
// rows: Zeilen als Arrays (erste Zeile Überschriften). Zahlen mit Dezimalkomma. Rückgabe: Text mit \r\n (Excel unter Windows).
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

/* ---------------- 2. ZIP ---------------- */
// Tabelle für CRC-32 (Polynom 0xEDB88320), wie sie das ZIP-Format verlangt
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
// CRC-32 einer Datei (Prüfsumme im ZIP)
function crc32(buf) { let c = 0xFFFFFFFF; for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
/** ZIP-Datei (Deflate) aus { 'ordner/datei.ext': Buffer | Text } */
// Rückgabe: Buffer mit der ganzen ZIP-Datei. Kein ZIP64: zusammen höchstens 4 GB und 65 535 Einträge. Datum/Zeit der Einträge 0.
export function writeZip(entries) {
  const locals = [], centrals = []; let offset = 0;
  for (const [name, content] of Object.entries(entries)) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const comp = zlib.deflateRawSync(data); const crc = crc32(data); const nb = Buffer.from(name, 'utf8');
    // Lokaler Kopf (30 Byte): Signatur, Version 2.0, Flag 0x0800 = Namen in UTF-8, Methode 8 = Deflate
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(0, 10); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nb.length, 26); lh.writeUInt16LE(0, 28);
    locals.push(lh, nb, comp);
    // Eintrag im zentralen Verzeichnis (46 Byte), offset zeigt auf den lokalen Kopf
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(0, 12); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nb.length, 28);
    ch.writeUInt32LE(offset, 42); centrals.push(ch, nb);
    offset += 30 + nb.length + comp.length;
  }
  // Ende des zentralen Verzeichnisses (22 Byte): Anzahl Einträge, Größe und Lage des Verzeichnisses
  const cd = Buffer.concat(centrals); const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(entries).length, 8); end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
