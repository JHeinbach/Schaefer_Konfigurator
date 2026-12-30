/* Preisliste aus einer CSV-Datei lesen, ohne DOM. listeLesen(text) → { preise: [{ sap, preis?, kosten? }], kosten: Zahl der Artikel mit Kosten, fehler: [Artikelnummer oder „Zeile n“] } */

/** Felder einer Zeile, Anführungszeichen wie in Excel */
function zeilenLesen(text, trenner) {
  const aus = [];
  let zeile = [];
  let feld = '';
  let drin = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (drin) {
      if (c !== '"') feld += c;
      else if (text[i + 1] === '"') { feld += '"'; i++; } else drin = false;
    } else if (c === '"') drin = true;
    else if (c === trenner) { zeile.push(feld); feld = ''; } else if (c === '\n') { zeile.push(feld); aus.push(zeile); zeile = []; feld = ''; } else if (c !== '\r') feld += c;
  }
  if (feld || zeile.length) { zeile.push(feld); aus.push(zeile); }
  return aus.map(z => z.map(f => f.trim())).filter(z => z.some(Boolean));
}

/** „1.234,56 €“, „1234.56“, „1,234.56“ → Zahl; sonst null. Drei Ziffern nach einem einzelnen Punkt sind Tausender, wie in deutschen Listen */
export function preisLesen(t) {
  const s = String(t ?? '').replace(/[\s €]|EUR/gi, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const komma = s.lastIndexOf(',');
  const punkt = s.lastIndexOf('.');
  let n;
  if (komma >= 0 && punkt >= 0) n = komma > punkt ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (komma >= 0) n = s.replace(',', '.');
  else n = /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s;
  const zahl = Number(n);
  return Number.isFinite(zahl) ? zahl : null;
}

const SPALTEN = { sap: /artikel|material|nummer|sap/i, preis: /preis|vk|listen|netto/i, kosten: /kosten|ek\b|einkauf|herstell/i };
export function listeLesen(text) {
  const inhalt = String(text).replace(/^﻿/, '').replace(/^sep=.\r?\n/i, '');
  const erste = inhalt.split('\n', 1)[0];
  const trenner = [';', '\t', ','].sort((a, b) => erste.split(b).length - erste.split(a).length)[0];
  const zeilen = zeilenLesen(inhalt, trenner);
  if (!zeilen.length) throw new Error('Die Datei ist leer.');
  const kopf = zeilen[0];
  const hatKopf = !kopf.some(f => preisLesen(f) !== null);
  const spalte = {};
  if (hatKopf) {
    // Kosten zuerst: „Einkaufspreis“ enthält auch das Wort Preis
    spalte.kosten = kopf.findIndex(f => SPALTEN.kosten.test(f));
    spalte.sap = kopf.findIndex((f, i) => i !== spalte.kosten && SPALTEN.sap.test(f));
    spalte.preis = kopf.findIndex((f, i) => i !== spalte.kosten && i !== spalte.sap && SPALTEN.preis.test(f));
    if (spalte.sap < 0) throw new Error('Die Spalte mit der Artikelnummer fehlt.');
    if (spalte.preis < 0 && spalte.kosten < 0) throw new Error('Die Spalte mit dem Preis fehlt.');
  } else {
    if (kopf.length < 2) throw new Error('Die Datei braucht zwei Spalten: Artikelnummer und Preis.');
    Object.assign(spalte, { sap: 0, preis: 1, kosten: kopf.length > 2 ? 2 : -1 });
  }
  const preise = new Map();
  const fehler = [];
  zeilen.slice(hatKopf ? 1 : 0).forEach((z, i) => {
    // SAP füllt Materialnummern vorn mit Nullen auf
    const sap = (z[spalte.sap] || '').replace(/^0{3,}(?=\d)/, '');
    const preis = spalte.preis < 0 ? null : preisLesen(z[spalte.preis]);
    const kosten = spalte.kosten < 0 ? null : preisLesen(z[spalte.kosten]);
    if (!sap || (preis === null && kosten === null)) { fehler.push(sap || `Zeile ${i + (hatKopf ? 2 : 1)}`); return; }
    if (preise.has(sap)) { fehler.push(`${sap} doppelt`); return; }
    preise.set(sap, { sap, ...(preis === null ? {} : { preis }), ...(kosten === null ? {} : { kosten }) });
  });
  if (!preise.size) throw new Error('In der Datei steht kein Preis.');
  return { preise: [...preise.values()], kosten: [...preise.values()].filter(x => x.kosten !== undefined).length, fehler };
}
