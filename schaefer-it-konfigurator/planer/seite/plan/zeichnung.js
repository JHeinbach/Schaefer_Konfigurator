/* =====================================================================
   Zeichnung des Grundrisses als Liste einfacher Formen: eine Quelle für Bildschirm (malen.js) und Druck (planbild.js)
   ---------------------------------------------------------------------
   zeichnung(p, raum, o) → [Gruppe]; Gruppe { ebene, x, z, dreh, kasten, l: [Form] }, Formen in mm, dreh in Grad gegen den Uhrzeigersinn
   Formen:  { t: 'p', p: [x, z, x, z, …], zu, f (Füllung), a (Deckkraft der Füllung), s (Linie), b (Breite in Bildpunkten), strich, sa }
            { t: 'v', p: [Schleife, …] }  mehrere Schleifen, gerade-ungerade gefüllt (Wände)
            { t: 'b', x, z, r, von, bis } Bogen in Grad im Uhrzeigersinn (wie Canvas)
            { t: 't', x, z, text, h (Schrifthöhe mm), min, max (Bildpunkte), f, fett, breit (mm, sonst gekürzt), mit (dreht mit der Gruppe) }
            { t: 'c', x, z, text }        runde Marke mit fester Größe (Reihenbuchstabe)
            ab = kleinster Maßstab (Bildpunkte je mm), ab dem die Form gezeichnet wird
   Farben sind Namen aus farben.js (PALETTEN) oder #rrggbb.
   o: { ebenen: { … true | false }, faerben: 'farbe' | 'leistung' | 'frei' | 'gewicht', versteckt: Set, namen: 'nummer' | 'typ' }
   Jede Reihe und jedes Objekt wird gemerkt: Beim Verschieben ändert sich nur die Lage der Gruppe.
   ===================================================================== */
import { buchstabe } from '../../kern/modell.js';
import { merken } from '../../kern/merken.js';
import { raumWerte } from '../../kern/bruecke.js';
import { planbar } from '../../../werkzeug/bau/planbar.js';
import { trassenLage, STROMBREITE } from '../../../werkzeug/bau/raum.js';
import { netz, rohrFlaechen } from '../../../werkzeug/bau/rohre.js';
import { fertig } from '../../kern/produkte.js';
import { UMLUFT } from '../../kern/luft/annahmen.js';
import { formVon, gaenge, masseObjekt, reihenBild, reihenKasten, tuerLage, versetzen, WAND } from './geo.js';
import { schrankFarbe } from './farben.js';

export const EBENEN = [
  ['vorlage', 'Vorlage', 'hochladen'], ['raster', 'Bodenplatten 600 × 600', 'kacheln'], ['gaenge', 'Kalt- und Warmgänge', 'klima'], ['tueren', 'Schwenkbereiche der Türen', 'tuer'],
  ['einhausung', 'Einhausung', 'gang'], ['trassen', 'Kabeltrassen', 'kabel'], ['rohre', 'Kaltwasserrohre', 'verbindung'], ['objekte', 'Säulen und Objekte', 'saeule'], ['namen', 'Beschriftung', 'text'], ['masse', 'Maße', 'messen'],
];
export const EBENEN_VORGABE = { vorlage: true, raster: true, gaenge: true, tueren: true, einhausung: true, trassen: false, rohre: false, objekte: true, namen: true, masse: true };

const R = (x0, z0, x1, z1, o) => ({ t: 'p', p: [x0, z0, x1, z0, x1, z1, x0, z1], zu: true, ...o });
const Li = (p, o) => ({ t: 'p', p, ...o });

/* ---------- Raum ---------- */
const bodenGruppe = merken((objekte, breite, tiefe, hoehe, raster) => {
  const { schleifen } = formVon({ objekte, breite, tiefe, hoehe });
  const l = schleifen.map(s => ({ t: 'p', p: s.flat(), zu: true, f: 'boden' }));
  const x0 = -breite / 2;
  const z0 = -tiefe / 2;
  if (raster) {
    for (let x = x0 + 600, n = 1; x < -x0 - 1; x += 600, n++) l.push(Li([x, z0, x, -z0], { s: n % 5 ? 'raster' : 'raster2', b: 1, ab: n % 5 ? 0.012 : 0.004 }));
    for (let z = z0 + 600, n = 1; z < -z0 - 1; z += 600, n++) l.push(Li([x0, z, -x0, z], { s: n % 5 ? 'raster' : 'raster2', b: 1, ab: n % 5 ? 0.012 : 0.004 }));
  }
  return { ebene: 'boden', x: 0, z: 0, dreh: 0, l };
});
const wandGruppe = merken((objekte, breite, tiefe, hoehe) => {
  const { schleifen, ecken } = formVon({ objekte, breite, tiefe, hoehe });
  const l = [];
  // Abgezogene Ecken: gehören nicht zum Raum, liegen auf dem Raster
  for (const o of objekte) if (ecken.has(o.id)) l.push({ ...R(-o.breite / 2, -o.tiefe / 2, o.breite / 2, o.tiefe / 2, { f: 'grund' }), um: [o.x, o.z, o.dreh || 0] });
  l.push({ t: 'v', p: schleifen.flatMap(s => [versetzen(s, WAND).flat(), s.flat()]), f: 'wand' });
  return { ebene: 'wand', x: 0, z: 0, dreh: 0, l };
});
const tuerGruppe = merken((o, breite, tiefe) => {
  const lage = tuerLage({ breite, tiefe }, o);
  const h = o.breite / 2;
  // Anschlag wie im 3D-Modell: Griff links, Band rechts (vom Raum aus gesehen)
  return { ebene: 'wand', id: o.id, ...lage, l: [
    R(-h, -WAND - 2, h, 2, { f: 'boden' }),
    Li([-h, -WAND, -h, 0], { s: 'wand', b: 1.4 }), Li([h, -WAND, h, 0], { s: 'wand', b: 1.4 }),
    R(h - 44, 0, h, o.breite, { f: 'wand' }),
    { t: 'b', x: h, z: 0, r: o.breite, von: 90, bis: 180, s: 'linie', b: 1 },
  ] };
}, 2);

/* ---------- Reihen ---------- */
/** Türflügel vor (s = 1) oder hinter (s = -1) dem Schrank: ein oder zwei Flügel */
function fluegel(x, b, z, s, zwei) {
  const l = [];
  const eins = (xh, r, richtung) => {
    const [von, bis] = s > 0 ? (richtung > 0 ? [0, 90] : [90, 180]) : (richtung > 0 ? [270, 360] : [180, 270]);
    l.push({ t: 'b', x: xh, z, r, von, bis, s: 'linie', b: 0.8, strich: [3, 3], sa: 0.75, ab: 0.028 }, Li([xh, z, xh, z + s * r], { s: 'linie', b: 0.9, sa: 0.75, ab: 0.028 }));
  };
  if (zwei) { eins(x - b / 2, b / 2, 1); eins(x + b / 2, b / 2, -1); } else eins(x + b / 2, b, -1);
  return l;
}
const FLUEGEL = { ohne: 0, wand: 0, loch2: 2, zu2: 2 };
const reihenFormen = merken((plaetze, schraenke, w, faerben, tueren, namen, zeile, r, p, raum) => {
  const { laenge, breiten, orte, tiefen, T } = reihenBild(p, raum, { plaetze });
  const l = [];
  const vorn = T / 2;
  plaetze.forEach((t, i) => {
    const [x0, x1] = [orte[i] - breiten[i] / 2, orte[i] + breiten[i] / 2];
    if (t.typ === 'L') {
      l.push(R(x0, -vorn, x1, vorn, { s: 'linie', b: 1, strich: [4, 4] }), Li([x0, -vorn, x1, vorn], { s: 'linie', b: 0.7, sa: 0.5 }), Li([x1, -vorn, x0, vorn], { s: 'linie', b: 0.7, sa: 0.5 }));
      return;
    }
    if (t.typ === 'K') {
      l.push(R(x0, -vorn, x1, vorn, { f: 'kuehler', s: 'kuehlerlinie', b: 1.2 }), R(x0, vorn - 60, x1, vorn, { f: 'kuehlerlinie' }));
      for (const z of [-0.26, 0, 0.26]) l.push({ t: 'b', x: orte[i], z: z * T, r: 95, von: 0, bis: 360, s: 'kuehlerlinie', b: 1, ab: 0.03 }, Li([orte[i] - 67, z * T - 67, orte[i] + 67, z * T + 67], { s: 'kuehlerlinie', b: 0.8, ab: 0.03 }), Li([orte[i] + 67, z * T - 67, orte[i] - 67, z * T + 67], { s: 'kuehlerlinie', b: 0.8, ab: 0.03 }));
      return;
    }
    const s = schraenke.find(x => x.id === t.typ);
    if (!s) return;
    const f = schrankFarbe(p, s, faerben);
    const hinten = vorn - tiefen[i];
    l.push(R(x0, hinten, x1, vorn, { f: f.farbe, a: f.voll ? 1 : 0.2, s: f.voll ? 'linie' : f.farbe, b: 1.2 }), R(x0, vorn - 70, x1, vorn, { f: f.voll ? 'wand' : f.farbe }));
    const v = fertig(s.produkt, s.werte);
    if (tueren) {
      const [a, b] = [v.vorn, v.hinten].map(q => FLUEGEL[q] ?? 1);
      if (a) l.push(...fluegel(orte[i], breiten[i] - 20, vorn, 1, a === 2));
      if (b) l.push(...fluegel(orte[i], breiten[i] - 20, hinten, -1, b === 2));
    }
    if (!namen) return;
    const nr = t.name || `${zeile}${String(i + 1).padStart(2, '0')}`;
    const mitte = (hinten + vorn - 70) / 2;
    const breit = (r % 2 ? tiefen[i] : breiten[i]) - 24;
    const farbe = f.text || 'text';
    const zweite = f.wert || s.name;
    l.push({ t: 't', x: orte[i], z: mitte, um: -0.62, text: nr, h: 210, min: 7, max: 15, f: farbe, fett: true, breit }, { t: 't', x: orte[i], z: mitte, um: 0.62, text: zweite, h: 150, min: 7.5, max: 12, f: f.text || 'text2', breit });
  });
  if (namen) l.push({ t: 'c', x: -laenge / 2, z: 0, weg: -1, text: zeile });
  return l;
}, 8);

/* ---------- Gänge, Einhausung, Trassen, Rohre ---------- */
const gangGruppe = g => {
  const [x0, x1, z0, z1] = g.laengs === 'x' ? [g.von, g.bis, g.m0, g.m1] : [g.m0, g.m1, g.von, g.bis];
  const paar = g.gang != null;
  const l = [R(x0, z0, x1, z1, { f: g.art, a: paar ? 0.13 : 0.07 })];
  if (paar) l.push({ t: 't', x: (x0 + x1) / 2, z: (z0 + z1) / 2, text: g.art === 'kalt' ? 'Kaltgang' : 'Warmgang', h: 200, min: 8, max: 13, f: g.art, fett: true, breit: g.bis - g.von - 400, laengs: g.laengs });
  return l;
};
const einhausungFormen = g => {
  const [a, b, m0, m1] = [g.von, g.bis, g.m0, g.m1];
  const m = (m0 + m1) / 2;
  const q = (u, v) => (g.laengs === 'x' ? [u, v] : [v, u]);
  const rechteck = (u0, v0, u1, v1, o) => R(...q(u0, v0), ...q(u1, v1), o);
  const l = [rechteck(a, m0, b, m1, { s: 'marke', b: 1.4, strich: [9, 3, 2, 3] })];
  // Schiebetüren an beiden Enden: zwei Flügel, leicht versetzt
  for (const [e, s] of [[a, -1], [b, 1]]) l.push(rechteck(e + s * 10, m0, e + s * 50, m + 30, { f: 'marke' }), rechteck(e + s * 55, m - 30, e + s * 95, m1, { f: 'marke' }));
  return l;
};
function trassenGruppen(p, raum) {
  const w = raumWerte(p, raum);
  const lage = trassenLage(w);
  const l = [];
  const art = [];
  if (w.trasse !== 'ohne') art.push({ mitte: lage.mitte, breite: lage.breite, quer: true });
  if (w.stromtrasse === 'ja') {
    const wand = Math.max((w.trasse !== 'ohne' ? lage.mitte + lage.breite / 2 : -1e4) + 100, -30);
    art.push({ mitte: wand + STROMBREITE / 2, breite: STROMBREITE });
  }
  for (const a of art) {
    const kopf = { x: [], z: [] };
    for (const q of raum.reihen) {
      const { laenge } = reihenBild(p, raum, q);
      l.push({ ebene: 'trassen', x: q.x, z: q.z, dreh: q.r * 90, l: [R(-laenge / 2 - 150, a.mitte - a.breite / 2, laenge / 2 + 150, a.mitte + a.breite / 2, { f: 'trasse', a: 0.16, s: 'trasse', b: 1.1 }), Li([-laenge / 2 - 150, a.mitte, laenge / 2 + 150, a.mitte], { s: 'trasse', b: 0.8, strich: [6, 4], sa: 0.7 })] });
      const k = reihenKasten(p, raum, q);
      const vor = [[0, 1], [1, 0], [0, -1], [-1, 0]][q.r];
      kopf[q.r % 2 ? 'z' : 'x'].push(q.r % 2 ? { e: k.z1, m: q.x + vor[0] * a.mitte } : { e: k.x1, m: q.z + vor[1] * a.mitte });
    }
    if (!a.quer) continue;
    for (const [achse, liste] of Object.entries(kopf)) {
      if (liste.length < 2) continue;
      const e = Math.max(...liste.map(x => x.e)) + 260 + a.breite / 2;
      if (e + a.breite / 2 > (achse === 'x' ? raum.breite : raum.tiefe) / 2) continue;
      const [m0, m1] = [Math.min(...liste.map(x => x.m)) - a.breite / 2, Math.max(...liste.map(x => x.m)) + a.breite / 2];
      const o = { f: 'trasse', a: 0.16, s: 'trasse', b: 1.1 };
      l.push({ ebene: 'trassen', x: 0, z: 0, dreh: 0, l: [achse === 'x' ? R(e - a.breite / 2, m0, e + a.breite / 2, m1, o) : R(m0, e - a.breite / 2, m1, e + a.breite / 2, o)] });
    }
  }
  return l;
}
function rohrGruppen(p, raum) {
  try {
    const w = raumWerte(p, raum);
    const l = rohrFlaechen(netz(w.plan, w)) || [];
    return [{ ebene: 'rohre', x: 0, z: 0, dreh: 0, l: l.map(([x0, x1, z0, z1]) => R(x0, z0, x1, z1, { f: 'rohr', a: 0.35, s: 'rohr', b: 0.8 })) }];
  } catch { return []; }
}

/* ---------- Freie Objekte ---------- */
const objektFormen = merken((o, schraenke, w, faerben, namen, tueren, p, raum) => {
  const m = masseObjekt(p, raum, o);
  const [b, t] = [m.breite / 2, m.tiefe / 2];
  if (o.art === 'text') return [{ t: 't', x: 0, z: 0, text: o.text || 'Text', h: 260, min: 8, max: 40, f: 'text', mit: true }];
  if (o.art === 'saeule') return [R(-b, -t, b, t, { f: 'wand' }), ...(namen && o.name ? [{ t: 't', x: 0, z: t + 160, text: o.name, h: 160, min: 8, max: 12, f: 'text2' }] : [])];
  if (o.art === 'block') {
    const l = [R(-b, -t, b, t, { f: 'sperre', a: 0.55, s: 'sperrlinie', b: 1.2 })];
    const schritt = Math.max(300, (b + t) / 20);
    for (let u = -b - t + schritt; u < b + t; u += schritt) {
      const [x0, x1] = [Math.max(-b, u - t), Math.min(b, u + t)];
      if (x1 > x0) l.push(Li([x0, u - x0, x1, u - x1], { s: 'sperrlinie', b: 0.7, sa: 0.55 }));
    }
    if (namen) l.push({ t: 't', x: 0, z: 0, text: o.name || 'Gesperrt', h: 180, min: 8, max: 12, f: 'text', breit: m.breite - 60 });
    return l;
  }
  const schrank = o.art === 'schrank' ? schraenke.find(s => s.id === o.schrank) : null;
  const eintrag = planbar(schrank ? schrank.produkt : o.produkt);
  const f = schrank ? schrankFarbe(p, schrank, faerben) : { farbe: 'objekt', voll: true, text: 'text' };
  const wand = eintrag.aufstellung === 'wand';
  const l = [R(-b, -t, b, t, { f: f.farbe, a: f.voll ? 1 : 0.2, s: schrank && !f.voll ? f.farbe : 'objektlinie', b: 1.3, ...(wand ? { strich: [6, 3] } : {}) })];
  const front = schrank && !f.voll ? f.farbe : 'objektlinie';
  if (eintrag.gruppe !== 'einhausung') {
    l.push(R(-b, t - Math.min(70, t / 3), b, t, { f: front }));
    // Frontpfeil
    const g = Math.min(130, b * 0.6);
    l.push({ t: 'p', p: [-g / 2, t + 60, g / 2, t + 60, 0, t + 60 + g * 0.7], zu: true, f: front, ab: 0.02 });
  } else l.push(Li([-b, -t, b, t], { s: 'objektlinie', b: 0.7, sa: 0.4 }), Li([b, -t, -b, t], { s: 'objektlinie', b: 0.7, sa: 0.4 }));
  if (schrank && tueren && !wand) l.push(...fluegel(0, m.breite - 20, t, 1, false));
  if (namen) {
    const name = o.name || schrank?.name || eintrag.name;
    const quer = Math.round((o.dreh || 0) / 90) % 2;
    const breit = Math.max(quer ? m.tiefe : m.breite, 700) - 40;
    l.push({ t: 't', x: 0, z: -Math.min(35, t / 3), ...(f.wert ? { um: -0.62 } : {}), text: name, h: 170, min: 7.5, max: 13, f: f.text || 'text', fett: true, breit });
    if (f.wert) l.push({ t: 't', x: 0, z: -35, um: 0.62, text: f.wert, h: 150, min: 7.5, max: 12, f: f.text, breit });
  }
  return l;
}, 6);

/** Umluftgeräte aus dem Bereich Klima: hier nur zu sehen, geändert werden sie dort */
const umluftGruppe = merken((g, namen) => {
  const [b, t] = [UMLUFT.breite / 2, UMLUFT.tiefe / 2];
  const l = [R(-b, -t, b, t, { f: 'kuehler', s: 'kuehlerlinie', b: 1.2 }), { t: 'b', x: 0, z: -110, r: 230, von: 0, bis: 360, s: 'kuehlerlinie', b: 1, ab: 0.03 }];
  if (namen) l.push({ t: 't', x: 0, z: 290, text: g.name || 'Umluftgerät', h: 120, min: 7, max: 11, f: 'text', breit: UMLUFT.breite - 40 });
  return { ebene: 'objekte', x: g.x, z: g.z, dreh: g.dreh || 0, r: Math.hypot(b, t) + 100, l };
}, 20);

/* ---------- Alles ---------- */
export function zeichnung(p, raum, { ebenen = EBENEN_VORGABE, faerben = 'farbe', versteckt = null } = {}) {
  const e = { ...EBENEN_VORGABE, ...ebenen };
  const l = [bodenGruppe(raum.objekte, raum.breite, raum.tiefe, raum.hoehe, e.raster)];
  if (e.vorlage && raum.planvorlage?.sichtbar) l.push({ ebene: 'vorlage', vorlage: raum.planvorlage, x: 0, z: 0, dreh: 0, l: [] });
  const g = e.gaenge || e.einhausung ? gaenge(p, raum) : [];
  if (e.gaenge) l.push({ ebene: 'gaenge', x: 0, z: 0, dreh: 0, l: g.flatMap(gangGruppe) });
  if (e.rohre) l.push(...rohrGruppen(p, raum));
  l.push(wandGruppe(raum.objekte, raum.breite, raum.tiefe, raum.hoehe));
  const form = formVon(raum);
  const objekte = raum.objekte.filter(o => !versteckt?.has(o.id));
  for (const o of objekte) if (o.art === 'tuer') l.push(tuerGruppe(o, raum.breite, raum.tiefe));
  const objekt = o => {
    const m = masseObjekt(p, raum, o);
    return { ebene: 'objekte', id: o.id, x: o.x, z: o.z, dreh: o.dreh || 0, r: Math.hypot(m.breite, m.tiefe) / 2 + 400, l: objektFormen(o, p.schraenke, raum.w, faerben, e.namen, e.tueren, p, raum) };
  };
  if (e.objekte) for (const o of objekte) if (['saeule', 'block'].includes(o.art) && !form.ecken.has(o.id)) l.push(objekt(o));
  if (e.objekte) for (const g of raum.klima?.geraete || []) l.push(umluftGruppe(g, e.namen));
  raum.reihen.forEach((q, i) => {
    if (versteckt?.has(q.id)) return;
    const { laenge, T } = reihenBild(p, raum, q);
    l.push({ ebene: 'reihen', id: q.id, x: q.x, z: q.z, dreh: q.r * 90, r: Math.hypot(laenge, T) / 2 + 900, l: reihenFormen(q.plaetze, p.schraenke, raum.w, faerben, e.tueren, e.namen, buchstabe(i), q.r, p, raum) });
  });
  if (e.objekte) for (const o of objekte) if (['schrank', 'produkt'].includes(o.art)) l.push(objekt(o));
  if (e.einhausung && raum.w.einhausung === 'kalt') l.push({ ebene: 'einhausung', x: 0, z: 0, dreh: 0, l: g.filter(x => x.passt).flatMap(einhausungFormen) });
  if (e.trassen) l.push(...trassenGruppen(p, raum));
  if (e.namen) for (const o of objekte) if (o.art === 'text') l.push(objekt(o));
  return l;
}
