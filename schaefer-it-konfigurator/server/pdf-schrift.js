/* =====================================================================
   SCHÄFER Konfigurator – Hausschrift Open Sans für PDF-Unterlagen
   ---------------------------------------------------------------------
   Inhalt
     1. Schriftdatei lesen (TrueType): Zeichenbreiten, Ober- und Unterlänge für WinAnsi
     2. hausschrift(): Light, Regular, SemiBold aus server/fonts/ – fehlt eine Datei, null (dann gilt Helvetica)
   Die Dateien sind aus Open Sans (SIL Open Font License, server/fonts/LICENSE-OpenSans-OFL.txt) auf den
   lateinischen Zeichenvorrat verkleinert. Auf Vercel liegen sie über vercel.json → includeFiles neben der Funktion.
   ===================================================================== */
// Aufgerufen von: server/vorlagen/pdf-angebot.js (hausschrift()).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './einstellungen.js';

/* ---------- 1. TrueType lesen ---------- */
// WinAnsi-Sonderzeichen 0x80–0x9F → Unicode (Rest entspricht Latin-1)
const WIN_UNI = { 0x80: 0x20AC, 0x82: 0x201A, 0x84: 0x201E, 0x85: 0x2026, 0x91: 0x2018, 0x92: 0x2019, 0x93: 0x201C, 0x94: 0x201D, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014 };
/** @param {Buffer} b @param {string} name */
/* Liest aus einer TrueType-Datei, was das PDF braucht. Rückgabe: { name, data, breiten, bbox, auf, ab }.
   breiten: 224 Zeichenbreiten für WinAnsi 32–255 in 1/1000 em; bbox, auf (Oberlänge), ab (Unterlänge) ebenfalls in 1/1000 em.
   Liest nur die Tabellen head, hhea, cmap (Format 4) und hmtx; andere Schriftformate werden nicht unterstützt. */
function lesen(b, name) {
  /** @type {Record<string, number>} */ const t = {};
  for (let i = 0, n = b.readUInt16BE(4); i < n; i++) t[b.toString('latin1', 12 + i * 16, 16 + i * 16)] = b.readUInt32BE(12 + i * 16 + 8);
  const em = b.readUInt16BE(t.head + 18), k = 1000 / em, nh = b.readUInt16BE(t.hhea + 34);
  const bbox = [36, 38, 40, 42].map(o => Math.round(b.readInt16BE(t.head + o) * k));
  const auf = Math.round(b.readInt16BE(t.hhea + 4) * k), ab = Math.round(b.readInt16BE(t.hhea + 6) * k);
  // cmap Format 4: Unicode → Glyphe
  let sub = 0;
  for (let i = 0, n = b.readUInt16BE(t.cmap + 2); i < n; i++) { const o = t.cmap + b.readUInt32BE(t.cmap + 4 + i * 8 + 4); if (b.readUInt16BE(o) === 4) sub = o; }
  const seg = sub ? b.readUInt16BE(sub + 6) / 2 : 0;
  const glyphe = (/** @type {number} */ c) => {
    for (let i = 0; i < seg; i++) {
      if (c > b.readUInt16BE(sub + 14 + i * 2)) continue;
      const von = b.readUInt16BE(sub + 16 + seg * 2 + i * 2); if (c < von) return 0;
      const d = b.readInt16BE(sub + 16 + seg * 4 + i * 2), ro = sub + 16 + seg * 6 + i * 2, r = b.readUInt16BE(ro);
      if (!r) return (c + d) & 0xFFFF;
      const g = b.readUInt16BE(ro + r + (c - von) * 2); return g ? (g + d) & 0xFFFF : 0;
    }
    return 0;
  };
  const breiten = Array.from({ length: 224 }, (_, i) => { const g = glyphe(WIN_UNI[i + 32] || i + 32); return Math.round(b.readUInt16BE(t.hmtx + Math.min(g, nh - 1) * 4) * k); });
  return { name, data: b, breiten, bbox, auf, ab };
}

/* ---------- 2. Hausschrift ---------- */
/** @type {{ light: ReturnType<typeof lesen>, regular: ReturnType<typeof lesen>, bold: ReturnType<typeof lesen> } | null | undefined} */
let schrift;
// Die drei Schnitte einmal je Prozess lesen. Rückgabe null: Datei fehlt oder ist unlesbar → PDF mit Helvetica.
export function hausschrift() {
  if (schrift !== undefined) return schrift;
  try {
    const [light, regular, bold] = ['Light', 'Regular', 'SemiBold'].map(n => lesen(fs.readFileSync(path.join(ROOT, 'server/fonts', `OpenSans-${n}.ttf`)), `OpenSans-${n}`));
    schrift = { light, regular, bold };
  } catch (e) { console.warn('PDF: Hausschrift nicht verfügbar, es gilt Helvetica', e instanceof Error ? e.message : e); schrift = null; }
  return schrift;
}
