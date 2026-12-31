/* =====================================================================
   Bilder für Mappe und PowerPoint zu den Elementen aus seiten.js
   ---------------------------------------------------------------------
   bilderLaden(p, liste, { ctx, klima, dicht (Bildpunkte je mm), vorrat }) → Map Element → { svg } | { url, blob, breite, hoehe }
     vorrat Map, die der Aufrufer behält: schon fertige Bilder entstehen kein zweites Mal
     svg    Zeichnung in mm (Grundriss, Ansichten, Schaltbild), scharf in jeder Größe
     url    Foto oder Wärmebild
   klimaLaden(p, raum, ctx)   Ergebnis der Strömungssimulation wie im Bereich Klima: { aufgabe, auswertung, raster }
   alsPng(svg, breite mm, hoehe mm, dpi) → { blob, breite, hoehe } für PowerPoint
   Bilder in den Zeichnungen stehen als data:-Adresse darin, sonst fehlen sie beim Umwandeln.
   ===================================================================== */
import { raumVon, reiheVon, schrankVon } from '../../kern/modell.js';
import { aufgabe } from '../../kern/luft/index.js';
import { reihenAnsicht, schrankAnsicht, alsReihe, ansichtSvg } from '../../kern/ausgabe/ansicht.js';
import { planSvg } from '../plan/planbild.js';
import { geraetBild } from '../schrank/bild.js';
import { schaltbildMasse, schaltbildSvg } from '../strom/schaltbild.js';
import { auftrag, abbrechen, fertigVon } from '../klima/rechner.js';
import { waermeplan } from '../klima/waermeplan.js';
import { css, skala } from '../klima/farben.js';
import { fotoAuf, mitBuehne } from './fotos.js';

const MM = 1 / 25.4;
export const alsDatenUrl = blob => new Promise((ja, nein) => { const r = new FileReader(); r.onload = () => ja(r.result); r.onerror = () => nein(r.error); r.readAsDataURL(blob); });
const alsBlob = (c, typ = 'image/png', guete) => new Promise((ja, nein) => { c.toBlob(b => (b ? ja(b) : nein(new Error('Bild leer'))), typ, guete); });

/* ---------- Bilder aus dem 3D-Modell für die Ansichten ---------- */
const gemerkt = new Map(); // Adresse (blob:) → data:-Adresse
async function einbetten(url) {
  if (!url || url.startsWith('data:')) return url;
  if (!gemerkt.has(url)) {
    if (gemerkt.size > 1500) gemerkt.clear();
    gemerkt.set(url, fetch(url).then(r => r.blob()).then(alsDatenUrl));
  }
  return gemerkt.get(url);
}
async function ansichtBilder(p, a) {
  const { api } = (await import('../szene/motor.js')).holeMotor();
  const rahmen = new Map();
  const geraete = new Map();
  const schluessel = (id, seite, werte) => `${id}|${seite}|${geraetBild(id, { seite, werte })}`;
  for (const t of a.teile) {
    try {
      if (t.art === 'kuehler' && !rahmen.has(`K|${a.seite}`)) rahmen.set(`K|${a.seite}`, await einbetten(await api.frontbild(p, { produkt: `sidecooler-${a.raum.w.kuehlerart}`, werte: { hoehe: a.raum.w.hoehe, tiefe: a.raum.w.tiefe, farbe: a.raum.w.farbe }, bestueckung: [], auto: {} }, a.seite)));
      if (t.art !== 'schrank' || t.ansicht.senkrecht) continue;
      const key = `${t.schrank.id}|${a.seite}`;
      if (!rahmen.has(key)) rahmen.set(key, await einbetten(await api.frontbild(p, t.schrank, a.seite)));
    } catch (e) { console.warn('Schrankbild fehlt', e); }
    if (t.art === 'schrank') for (const g of t.ansicht.geraete) {
      const key = schluessel(g.id, a.seite, t.ansicht.werte);
      if (!geraete.has(key)) geraete.set(key, await einbetten(geraetBild(g.id, { seite: a.seite, werte: t.ansicht.werte })));
    }
  }
  return { rahmen, geraet: (id, seite, werte) => geraete.get(schluessel(id, seite, werte)) };
}

/** Ansicht einer Reihe mit den Bildern aus dem 3D-Modell → { svg, breite, hoehe } in mm */
export const reihenSvg = async (p, a, o) => ansichtSvg(a, { ...o, bilder: await ansichtBilder(p, a) });

/* ---------- Klima ---------- */
export async function klimaLaden(p, raum, ctx) {
  const a = aufgabe(p, raum);
  if (!a.racks.length || a.fehler) return null;
  const x = auftrag(a);
  const ab = () => abbrechen(x);
  ctx?.signal?.addEventListener('abort', ab, { once: true });
  const melde = () => ctx?.klima?.(x.anteil);
  x.hoerer.add(melde);
  try {
    const s = await fertigVon(x);
    return { aufgabe: x.aufgabe, auswertung: s.auswertung, raster: s.raster };
  } catch (e) {
    if (ctx?.signal?.aborted) throw new DOMException('Abgebrochen', 'AbortError');
    console.warn('Klima fehlt', e);
    return null;
  } finally {
    x.hoerer.delete(melde);
    ctx?.signal?.removeEventListener('abort', ab);
  }
}
async function klimaBild(k, b, h, dicht) {
  const [breite, hoehe] = [Math.round(b * dicht), Math.round(h * dicht)];
  const c = Object.assign(document.createElement('canvas'), { width: breite, height: hoehe });
  // Der Plan rechnet seine Schrift in Bildpunkten: in kleiner Größe zeichnen und vergrößern, sonst ist sie auf Papier zu klein
  const f = dicht / 4.5;
  const x = c.getContext('2d');
  x.scale(f, f);
  waermeplan(x, { aufgabe: k.aufgabe, raster: k.raster, auswertung: k.auswertung, skala: skala('T', k.aufgabe, k.auswertung), breite: breite / f, hoehePx: hoehe / f, rand: 4 });
  return { blob: await alsBlob(c), breite, hoehe };
}
/** Farbleiste als Zeichnung in mm */
export function leisteSvg(k, b, h) {
  const s = skala('T', k.aufgabe, k.auswertung);
  const lang = Math.min(b - 14, 130);
  const x0 = 12;
  // Schmale Streifen statt eines Verlaufs: Verläufe brauchen eine Kennung, die es im Druckbild zweimal gäbe
  const N = 120;
  const streifen = Array.from({ length: N }, (_, i) => `<rect x="${(x0 + lang * i / N).toFixed(3)}" y=".5" width="${(lang / N + (i < N - 1 ? 0.12 : 0)).toFixed(3)}" height="3.500" fill="${css(s.farbe(s.von + (s.bis - s.von) * (i + 0.5) / N)).replace(/ /g, ',')}"/>`).join('');
  let ende = -Infinity;
  const marken = s.marken.map(m => {
    const x = x0 + lang * (m.wert - s.von) / (s.bis - s.von);
    const t = `${m.text}${m.grenze ? ` ${m.grenze}` : ''}`;
    const breit = t.length * 1.32;
    const l = Math.min(b - breit, Math.max(x0, x - breit / 2));
    const frei = l > ende + 2;
    if (frei) ende = l + breit;
    return `<path d="M${x.toFixed(2)} 4v1.6" stroke="#4D4D4D" stroke-width=".2"/>${frei ? `<text x="${l.toFixed(2)}" y="8.6" font-size="2.4" fill="#4D4D4D">${t}</text>` : ''}`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${b}mm" height="${h}mm" viewBox="0 0 ${b} ${h}" font-family="'Open Sans', Arial, sans-serif">${streifen}<text x="${x0 - 2}" y="3.300" font-size="2.4" text-anchor="end" fill="#4D4D4D">°C</text>${marken}</svg>`;
}

/* ---------- Alles ---------- */
const schluesselVon = e => JSON.stringify([e.was, e.b.toFixed(2), e.h.toFixed(2)]);
export async function bilderLaden(p, liste, { ctx, klima = new Map(), dicht = 9, vorrat = new Map() } = {}) {
  const aus = { set: (e, b) => vorrat.set(schluesselVon(e), b) };
  const alle = liste.flatMap(s => s.elemente.filter(e => e.art === 'bild'));
  const elemente = alle.filter(e => !vorrat.has(schluesselVon(e)));
  const fotos = new Map();
  let fertig = 0;
  const weiter = () => ctx?.weiter?.(++fertig / elemente.length, 'Bilder entstehen');
  for (const e of elemente) {
    const w = e.was;
    if (w.typ === 'foto') { if (!fotos.has(w.raum)) fotos.set(w.raum, []); fotos.get(w.raum).push(e); continue; }
    if (w.typ === 'plan') aus.set(e, { svg: planSvg(p, raumVon(p, w.raum), { breite: e.b, hoehe: e.h, massstab: w.massstab, schriftfeld: false, legende: false, rahmen: false }) });
    else if (w.typ === 'reihe') {
      const { raum, reihe } = reiheVon(p, w.reihe);
      const a = reihenAnsicht(p, raum, reihe, w.seite);
      aus.set(e, await reihenSvg(p, a, { massstab: w.massstab, skala: w.skala }));
    } else if (w.typ === 'schrank') {
      const a = alsReihe(schrankAnsicht(p, schrankVon(p, w.schrank), w.seite));
      aus.set(e, await reihenSvg(p, a, { massstab: w.massstab, namen: false, skala: w.skala }));
    } else if (w.typ === 'schaltbild') {
      const raum = raumVon(p, w.raum);
      const m = schaltbildMasse(p, raum);
      aus.set(e, { svg: schaltbildSvg(p, raum), breite: m.breite, hoehe: m.hoehe, einheit: 'px' });
    } else if (w.typ === 'klima') {
      const b = await klimaBild(klima.get(w.raum), e.b, e.h, Math.max(dicht, 9));
      aus.set(e, { ...b, url: URL.createObjectURL(b.blob) });
    } else if (w.typ === 'leiste') aus.set(e, { svg: leisteSvg(klima.get(w.raum), e.b, e.h), breite: e.b, hoehe: e.h });
    await weiter();
  }
  for (const [id, l] of fotos) {
    const raum = raumVon(p, id);
    await mitBuehne(p, raum, async api => {
      for (const e of l) {
        const [breite, hoehe] = [Math.round(e.b * dicht), Math.round(e.h * dicht)];
        const blob = await fotoAuf(api, p, raum, { blick: e.was.blick, breite, hoehe, hintergrund: 'studio' });
        aus.set(e, { blob, url: URL.createObjectURL(blob), breite, hoehe });
        await weiter();
      }
    });
  }
  return new Map(alle.map(e => [e, vorrat.get(schluesselVon(e))]));
}

export async function alsPng(svg, breite, hoehe, dpi = 220, hoechstens = 5000) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const bild = new Image();
    bild.src = url;
    await bild.decode();
    const f = Math.min(dpi * MM, hoechstens / Math.max(breite, hoehe));
    const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(breite * f)), height: Math.max(1, Math.round(hoehe * f)) });
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bild, 0, 0, c.width, c.height);
    return { blob: await alsBlob(c), breite: c.width, hoehe: c.height };
  } finally { URL.revokeObjectURL(url); }
}
