/* =====================================================================
   CAD-Zeichnungen eines Raums: Grundriss und Ansichten der Reihen als DXF im Maßstab 1:1 (mm)
   ---------------------------------------------------------------------
   grundrissDxf(p, raum) → Uint8Array   Nullpunkt links vorn im Raum (kleinstes x, größtes z): alle Werte sind positiv, y zeigt nach hinten
   ansichtenDxf(p, raum) → Uint8Array   jede Reihe von vorn und von hinten, untereinander, mit jedem Gerät an seinem Platz
   Jeder Schranktyp ist ein Block, so lassen sich Schränke im CAD zählen und tauschen.
   Alle Maße kommen aus dinge.js und ansicht.js. Wandstärken kennt der Planer nicht: gezeichnet ist nur die Innenseite der Wände.
   ===================================================================== */
import { buchstabe } from '../modell.js';
import { formVon } from '../raumform.js';

import { reihenMasse, punkt } from '../geometrie.js';
import { massListe, tuerLage } from '../../seite/plan/geo.js';
import { zeichnung } from '../../seite/plan/zeichnung.js';
import { dinge, vomDing } from './dinge.js';
import { dxfSchreiben } from './dxf.js';
import { reihenAnsicht } from './ansicht.js';

export const PLAN_EBENEN = [
  { name: 'RAUM', farbe: 7 }, { name: 'TUER', farbe: 7 }, { name: 'RASTER_600', farbe: 9 }, { name: 'SCHRANK', farbe: 5 }, { name: 'KUEHLER', farbe: 4 }, { name: 'OBJEKT', farbe: 30 }, { name: 'SAEULE', farbe: 7 },
  { name: 'SPERRFLAECHE', farbe: 8, strich: 'GESTRICHELT' }, { name: 'TUERSCHWENK', farbe: 8, strich: 'GESTRICHELT' }, { name: 'GANG_KALT', farbe: 4, strich: 'STRICHPUNKT' }, { name: 'GANG_WARM', farbe: 1, strich: 'STRICHPUNKT' }, { name: 'EINHAUSUNG', farbe: 5, strich: 'STRICHPUNKT' },
  { name: 'KABELTRASSE', farbe: 40 }, { name: 'KALTWASSER', farbe: 140 }, { name: 'TEXT', farbe: 7 }, { name: 'MASSE', farbe: 3 },
];
const EBENE = { schrank: 'SCHRANK', kuehler: 'KUEHLER', umluft: 'KUEHLER', produkt: 'OBJEKT', saeule: 'SAEULE', sperre: 'SPERRFLAECHE' };
/** Blocknamen in R12: höchstens 31 Zeichen, nur A–Z, 0–9, _ und - */
export const blockName = t => t.toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß|ẞ/g, 'SS').normalize('NFKD').replace(/[^A-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24) || 'BLOCK';
const kasten = (ebene, x0, y0, x1, y1) => ({ t: 'zug', zu: true, ebene, p: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });

/** Umriss, Frontlinie und Türflügel in Koordinaten des Schranks (y nach hinten, Front bei -tiefe/2) */
function dingFormen(d) {
  const [b, t] = [d.breite / 2, d.tiefe / 2];
  const ebene = EBENE[d.art];
  const l = [kasten(ebene, -b, -t, b, t)];
  if (['schrank', 'kuehler', 'umluft'].includes(d.art)) l.push({ t: 'linie', ebene, x0: -b, y0: -t + 60, x1: b, y1: -t + 60 });
  // Türblatt so breit wie der Schrank: der größte Platz, den die Tür braucht
  const fluegel = (y, s, zwei) => {
    const r = zwei ? b : 2 * b;
    for (const [x, richtung] of zwei ? [[-b, 1], [b, -1]] : [[b, -1]]) {
      const von = s < 0 ? (richtung > 0 ? 270 : 180) : richtung > 0 ? 0 : 90;
      l.push({ t: 'bogen', ebene: 'TUERSCHWENK', x, y, r, von, bis: von + 90 }, { t: 'linie', ebene: 'TUERSCHWENK', x0: x, y0: y, x1: x, y1: y + s * r });
    }
  };
  if (d.fluegel.vorn) fluegel(-t, -1, d.fluegel.vorn === 2);
  if (d.fluegel.hinten) fluegel(t, 1, d.fluegel.hinten === 2);
  return l;
}

export function grundrissDxf(p, raum) {
  // Plan (z nach vorn) → CAD (y nach hinten), Nullpunkt in der Ecke links vorn
  const X = x => x + raum.breite / 2;
  const Y = z => raum.tiefe / 2 - z;
  const formen = [];
  const dazu = f => formen.push(f);
  const bloecke = new Map();
  const { schleifen } = formVon(raum);
  for (const s of schleifen) dazu({ t: 'zug', zu: true, ebene: 'RAUM', p: s.map(([x, z]) => [X(x), Y(z)]) });

  // Bodenplatten: Raster ab der Ecke links hinten, wie im Planer
  for (let x = 600; x < raum.breite - 1; x += 600) dazu({ t: 'linie', ebene: 'RASTER_600', x0: x, y0: 0, x1: x, y1: raum.tiefe });
  for (let z = 600; z < raum.tiefe - 1; z += 600) dazu({ t: 'linie', ebene: 'RASTER_600', x0: 0, y0: raum.tiefe - z, x1: raum.breite, y1: raum.tiefe - z });

  for (const o of raum.objekte) {
    if (o.art === 'text') dazu({ t: 'text', ebene: 'TEXT', x: X(o.x), y: Y(o.z), text: o.text || 'Text', h: 180, dreh: o.dreh || 0 });
    if (o.art !== 'tuer') continue;
    const l = tuerLage(raum, o);
    const h = o.breite / 2;
    const w = l.dreh * Math.PI / 180;
    const ort = (u, v) => [X(l.x + u * Math.cos(w) + v * Math.sin(w)), Y(l.z - u * Math.sin(w) + v * Math.cos(w))];
    const [a, b, offen] = [ort(-h, 0), ort(h, 0), ort(h, o.breite)];
    // Band rechts, vom Raum aus gesehen, Tür geht in den Raum auf: wie im 3D-Modell
    dazu({ t: 'linie', ebene: 'TUER', x0: b[0], y0: b[1], x1: offen[0], y1: offen[1] });
    const winkel = q => Math.atan2(q[1] - b[1], q[0] - b[0]) * 180 / Math.PI;
    let [von, bis] = [winkel(offen), winkel(a)];
    if ((((bis - von) % 360) + 360) % 360 > 180) [von, bis] = [bis, von];
    dazu({ t: 'bogen', ebene: 'TUER', x: b[0], y: b[1], r: o.breite, von, bis });
    for (const q of [a, b]) {
      const [u, v] = [Math.sin(w) * 60, Math.cos(w) * 60];
      dazu({ t: 'linie', ebene: 'TUER', x0: q[0] - u, y0: q[1] + v, x1: q[0] + u, y1: q[1] - v });
    }
  }

  // Schränke, Kühler und Objekte: gleiche Bauart = ein Block
  for (const d of dinge(p, raum)) {
    const key = JSON.stringify([d.art, d.schrank?.id || d.produkt || d.name, d.breite, d.tiefe, d.fluegel]);
    if (!bloecke.has(key)) bloecke.set(key, { name: `${blockName(d.name)}_${bloecke.size + 1}`, formen: dingFormen(d) });
    dazu({ t: 'block', ebene: EBENE[d.art], name: bloecke.get(key).name, x: X(d.x), y: Y(d.z), dreh: d.dreh });
    const quer = Math.round(d.dreh / 90) % 2;
    const breit = Math.max(quer ? d.tiefe : d.breite, 300);
    const zeilen = [d.nr || d.name, d.nr && d.art === 'schrank' ? d.name : ''].filter(Boolean);
    zeilen.forEach((text, i) => dazu({ t: 'text', ebene: 'TEXT', x: X(d.x), y: Y(d.z) + (zeilen.length > 1 ? (i ? -90 : 90) : 0), text, h: Math.min(i || !d.nr ? 80 : 120, breit / (text.length + 0.4)) }));
  }

  // Gänge, Einhausung, Trassen und Rohre aus derselben Zeichnung wie der Grundriss im Planer
  const ebeneVon = { gaenge: f => (f.f === 'kalt' ? 'GANG_KALT' : 'GANG_WARM'), einhausung: () => 'EINHAUSUNG', trassen: () => 'KABELTRASSE', rohre: () => 'KALTWASSER' };
  for (const g of zeichnung(p, raum, { ebenen: { vorlage: false, raster: false, gaenge: true, tueren: false, einhausung: true, trassen: true, rohre: true, objekte: false, namen: false, masse: false } })) {
    if (!ebeneVon[g.ebene]) continue;
    for (const f of g.l) {
      const ebene = ebeneVon[g.ebene](f);
      const ort = (u, v) => { const [x, z] = vomDing({ x: g.x, z: g.z, dreh: g.dreh }, u, v); return [X(x), Y(z)]; };
      if (f.t === 't' && g.ebene === 'gaenge') dazu({ t: 'text', ebene, x: ort(f.x, f.z)[0], y: ort(f.x, f.z)[1], text: f.text, h: 160, dreh: f.laengs === 'z' ? 90 : 0 });
      // Die Flügel der Gangtüren sind im Plan nur ein Zeichen, ohne echtes Maß: hier nur der Umriss
      if (f.t !== 'p' || (g.ebene === 'einhausung' && !f.strich)) continue;
      const punkte = [];
      for (let i = 0; i < f.p.length; i += 2) punkte.push(ort(f.p[i], f.p[i + 1]));
      dazu({ t: 'zug', zu: Boolean(f.zu), ebene, p: punkte });
    }
  }

  // Maße: Raum außen, Plätze und Länge jeder Reihe, Gänge und Wandabstände
  const H = 110;
  for (const m of massListe(p, raum)) {
    const [x0, x1, y0, y1] = [X(m.x0), X(m.x1), Y(m.z0), Y(m.z1)];
    const quer = Math.abs(x1 - x0) > Math.abs(y1 - y0);
    const ort = m.aussen === 'oben' ? raum.tiefe + 700 : m.aussen === 'links' ? -700 : quer ? y0 : x0;
    dazu({ t: 'mass', ebene: 'MASSE', x0, y0, x1, y1, ort, dreh: quer ? 0 : 90, h: H });
  }
  for (const reihe of raum.reihen) {
    const m = reihenMasse(p, raum, reihe);
    if (!reihe.plaetze.length) continue;
    // Hinter der Reihe, damit der Gang davor frei bleibt
    const ort = weit => punkt(reihe, 0, -(Number(raum.w.tiefe) / 2 + weit));
    const kette = [-m.laenge / 2, ...m.breiten.map((b, i) => m.orte[i] + b / 2)];
    const linie = (a, b, weit) => {
      const [[ax, az], [bx, bz]] = [a, b].map(l => punkt(reihe, l, -Number(raum.w.tiefe) / 2));
      const [ox, oz] = ort(weit);
      const quer = reihe.r % 2 === 0;
      dazu({ t: 'mass', ebene: 'MASSE', x0: X(ax), y0: Y(az), x1: X(bx), y1: Y(bz), ort: quer ? Y(oz) : X(ox), dreh: quer ? 0 : 90, h: H * 0.7 });
    };
    for (let i = 1; i < kette.length; i++) linie(kette[i - 1], kette[i], 250);
    if (m.breiten.length > 1) linie(kette[0], kette.at(-1), 480);
    // Tiefe der Reihe an ihrem linken Ende
    const [[ax, az], [bx, bz]] = [-1, 1].map(s => punkt(reihe, -m.laenge / 2, s * Number(raum.w.tiefe) / 2));
    const [ox, oz] = punkt(reihe, -m.laenge / 2 - 250, 0);
    const quer = reihe.r % 2 === 1;
    dazu({ t: 'mass', ebene: 'MASSE', x0: X(ax), y0: Y(az), x1: X(bx), y1: Y(bz), ort: quer ? Y(oz) : X(ox), dreh: quer ? 0 : 90, h: H * 0.7 });
  }
  dazu({ t: 'text', ebene: 'TEXT', x: 0, y: -350, lage: 'l', h: 140, text: [p.name, raum.name, 'Grundriss'].filter(Boolean).join(', ') });
  dazu({ t: 'text', ebene: 'TEXT', x: 0, y: -600, lage: 'l', h: 90, text: `Maße in mm, Zeichnung 1:1. Raumhöhe ${raum.hoehe} mm ab Rohboden, Doppelboden ${raum.doppelboden || 'ohne'}${raum.doppelboden ? ' mm' : ''}. Wände: Innenseite` });
  return dxfSchreiben({ ebenen: PLAN_EBENEN, bloecke: [...bloecke.values()], formen });
}

/* ---------- Ansichten ---------- */
export const ANSICHT_EBENEN = [{ name: 'SCHRANK', farbe: 5 }, { name: 'KUEHLER', farbe: 4 }, { name: 'EINBAUFELD', farbe: 9 }, { name: 'GERAET', farbe: 7 }, { name: 'BLENDE', farbe: 8 }, { name: 'BODEN', farbe: 7 }, { name: 'TEXT', farbe: 7 }, { name: 'MASSE', farbe: 3 }];
const ABSTAND = 1800;
export function ansichtenDxf(p, raum) {
  const formen = [];
  const dazu = f => formen.push(f);
  let oben = 0;
  for (const reihe of raum.reihen.filter(q => q.plaetze.length)) {
    let x0 = 0;
    const [v, h] = ['vorn', 'hinten'].map(s => reihenAnsicht(p, raum, reihe, s));
    const hoch = Math.max(...v.teile.map(t => t.hoehe), 0);
    const y0 = oben - hoch - 900; // Oberkante Boden
    for (const a of [v, h]) {
      dazu({ t: 'text', ebene: 'TEXT', x: x0, y: y0 + hoch + 450, lage: 'l', h: 160, text: `Reihe ${buchstabe(raum.reihen.indexOf(reihe))} von ${a.seite}` });
      dazu({ t: 'linie', ebene: 'BODEN', x0: x0 - 300, y0, x1: x0 + a.laenge + 300, y1: y0 });
      if (a.boden) dazu({ t: 'linie', ebene: 'BODEN', x0: x0 - 300, y0: y0 - a.boden, x1: x0 + a.laenge + 300, y1: y0 - a.boden });
      for (const t of a.teile) {
        const x = x0 + t.x;
        dazu({ t: 'mass', ebene: 'MASSE', x0: x, y0: y0 - a.boden, x1: x + t.breite, y1: y0 - a.boden, ort: y0 - a.boden - 420, dreh: 0, h: 70 });
        if (t.art === 'luecke') continue;
        dazu(kasten(t.art === 'kuehler' ? 'KUEHLER' : 'SCHRANK', x, y0, x + t.breite, y0 + t.hoehe));
        dazu({ t: 'text', ebene: 'TEXT', x: x + t.breite / 2, y: y0 - a.boden - 120, text: t.nr, h: 90 });
        dazu({ t: 'text', ebene: 'TEXT', x: x + t.breite / 2, y: y0 - a.boden - 260, text: t.name, h: Math.min(60, t.breite / (t.name.length + 0.4)) });
        if (t.art !== 'schrank' || t.ansicht.senkrecht) continue;
        for (const f of t.ansicht.felder) dazu(kasten('EINBAUFELD', x + f.x, y0 + f.y, x + f.x + f.breite, y0 + f.y + f.hoehe));
        for (const g of t.ansicht.geraete) {
          dazu(kasten(g.auto ? 'BLENDE' : 'GERAET', x + g.x, y0 + g.y, x + g.x + g.breite, y0 + g.y + g.hoehe));
          if (!g.auto) dazu({ t: 'text', ebene: 'TEXT', x: x + g.x + g.breite / 2, y: y0 + g.y + g.hoehe / 2, text: g.name, h: Math.min(22, g.breite / (g.name.length + 0.4)) });
        }
      }
      dazu({ t: 'mass', ebene: 'MASSE', x0, y0: y0 - a.boden, x1: x0 + a.laenge, y1: y0 - a.boden, ort: y0 - a.boden - 620, dreh: 0, h: 70 });
      if (hoch) dazu({ t: 'mass', ebene: 'MASSE', x0, y0, x1: x0, y1: y0 + hoch, ort: x0 - 450, dreh: 90, h: 70 });
      if (a.boden) dazu({ t: 'mass', ebene: 'MASSE', x0, y0: y0 - a.boden, x1: x0, y1: y0, ort: x0 - 450, dreh: 90, h: 70 });
      x0 += a.laenge + ABSTAND;
    }
    oben = y0 - raum.doppelboden - 1100;
  }
  dazu({ t: 'text', ebene: 'TEXT', x: 0, y: 300, lage: 'l', h: 160, text: [p.name, raum.name, 'Ansichten der Reihen'].filter(Boolean).join(', ') });
  dazu({ t: 'text', ebene: 'TEXT', x: 0, y: 50, lage: 'l', h: 90, text: 'Maße in mm, Zeichnung 1:1. Ohne Türen, Trassen und Einhausung' });
  return dxfSchreiben({ ebenen: ANSICHT_EBENEN, formen });
}
