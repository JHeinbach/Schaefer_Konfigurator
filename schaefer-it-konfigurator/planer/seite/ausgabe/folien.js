/* =====================================================================
   PowerPoint aus denselben Seiten wie die Mappe
   ---------------------------------------------------------------------
   folien(seiten, bilder, { titel, fuss, logo: Adresse }) → Promise Uint8Array
   alsFolien(seiten, lage) → [Folie] für kern/ausgabe/pptx.js; lage(Element) → { b, h, bild } der Bilder in mm der Seite. Ohne DOM (Test).
   Die Seiten sind 297 mm breit, die Folie 338,667 mm: alles wächst um denselben Faktor, auch die Schrift.
   Zeichnungen werden zu scharfen Bildern, Fotos zu JPEG, Text und Tabellen bleiben Text und Tabellen.
   ===================================================================== */
import { FOLIE, pptx } from '../../kern/ausgabe/pptx.js';
import { BREITE, zusammen } from './seiten.js';
import { alsPng } from './bilder.js';
import { luftholen } from './lauf.js';

const F = FOLIE.breite / BREITE;
const DPI = 260;
const mal = ({ x, y, b, h }) => ({ x: x * F, y: y * F, b: b * F, h: h * F });
const laeufe = (a, e) => (Array.isArray(a) ? a : [a]).map(l => { const q = typeof l === 'string' ? { t: l } : l; return { t: zusammen(q.t), pt: (q.pt ?? e.pt) * F, fett: q.fett ?? e.fett, leise: q.leise ?? e.leise, farbe: q.farbe ?? e.farbe }; });

export function alsFolien(seiten, lage) {
  return seiten.map(s => ({
    deck: s.deck, titel: s.titel, unter: s.unter && zusammen(s.unter),
    formen: s.elemente.flatMap(e => {
      if (e.art === 'text') return [{ art: 'text', ...mal(e), absaetze: e.absaetze.map(a => laeufe(a, e)), lage: e.lage, punkte: e.punkte, titel: e.titel }];
      if (e.art === 'flaeche') return [{ art: 'flaeche', ...mal(e), farbe: e.farbe, deckung: e.voll ? 1 : 0.25 }];
      if (e.art === 'tabelle') {
        const zelle = c => ({ ...laeufe(typeof c === 'object' && c ? c : String(c ?? ''), e)[0] });
        const zeilen = e.zeilen.map(z => ({ hoehe: z.hoehe * F, zellen: z.zellen.map(zelle) }));
        if (e.kopf) zeilen.unshift({ kopf: true, hoehe: e.kopfHoehe * F, zellen: e.spalten.map(c => zelle(c.name)) });
        return [{ art: 'tabelle', ...mal(e), spalten: e.spalten.map(c => ({ b: c.b * F, r: c.r, luft: c.luft * F })), zeilen }];
      }
      const l = e.art === 'bild' && lage(e);
      if (!l) return [];
      // Zeichnungen stehen mittig in ihrem Feld, genau wie im PDF
      return [{ art: 'bild', ...mal({ x: e.x + (e.b - l.b) / 2, y: e.y + (e.h - l.h) / 2, b: l.b, h: l.h }), bild: l.bild, alt: e.alt }];
    }),
  }));
}

const daten = async blob => new Uint8Array(await blob.arrayBuffer());
async function alsJpeg(blob) {
  const b = await createImageBitmap(blob);
  const c = Object.assign(document.createElement('canvas'), { width: b.width, height: b.height });
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(b, 0, 0);
  b.close();
  return new Promise((ja, nein) => { c.toBlob(q => (q ? ja(q) : nein(new Error('Bild leer'))), 'image/jpeg', 0.92); });
}
/** Größe einer Zeichnung in mm: eigene Größe, eingepasst oder das ganze Feld */
function groesse(e, b) {
  if (!b.breite || b.url) return { b: e.b, h: e.h };
  if (!e.einpassen) return { b: b.breite, h: b.hoehe };
  const f = Math.min(e.b / b.breite, e.h / b.hoehe);
  return { b: b.breite * f, h: b.hoehe * f };
}

export async function folien(seiten, bilder, { titel, fuss, logo }) {
  const packen = new Map();
  const lagen = new Map();
  const schon = new Map(); // dasselbe Bild nur einmal in die Datei
  for (const s of seiten) for (const e of s.elemente.filter(q => q.art === 'bild')) {
    const b = bilder.get(e);
    if (!b) continue;
    const g = groesse(e, b);
    if (!schon.has(b)) {
      const foto = e.was.typ === 'foto';
      const blob = b.url ? (foto ? await alsJpeg(b.blob) : b.blob) : (await alsPng(b.svg, g.b * F, g.h * F, DPI)).blob;
      schon.set(b, `b${schon.size + 1}`);
      packen.set(schon.get(b), { daten: await daten(blob), typ: foto && b.url ? 'jpeg' : 'png' });
      await luftholen();
    }
    lagen.set(e, { ...g, bild: schon.get(b) });
  }
  const bild = await fetch(logo).then(r => r.blob());
  const m = await createImageBitmap(bild);
  const l = { daten: await daten(bild), breite: m.width, hoehe: m.height };
  m.close();
  return pptx({ titel, fuss, logo: l, folien: alsFolien(seiten, e => lagen.get(e)), bilder: packen });
}
