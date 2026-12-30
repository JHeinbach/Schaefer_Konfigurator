/* =====================================================================
   Kabelwege im Raum: dieselben Trassen und Rinnen wie im 3D-Modell (werkzeug/bau/kabelwege.js, raum.js), hier als Linienzug je Kabel
   ---------------------------------------------------------------------
   wegenetz(p, raum) → {
     ort(id)               Lage eines Schranks, Kühlers oder Objekts { id, name, x, z, r, reihe, i, j, u, breite, hoehe, tiefe, flucht } oder null
     strom(id, seite)      Weg der Zuleitung vom Schrank bis zur Wand: { punkte, laenge, teile }   seite -1 = PDU A, 1 = PDU B
     daten(a, b, medium)   Weg zwischen zwei Schränken, b = null: bis zur Wand. medium 'glas' | 'kupfer'
     geraet(id, [x, y, z]) Punkt im Schrank (Racklage, y ab Unterkante Schrank) → Raumkoordinaten
     kanaele               Map Kanal → { name, art 'daten' | 'strom', breite, hoehe, nutz (mm²) }
   }
   Punkte in mm: x und z ab Raummitte, y ab Rohboden. teile = [{ kanal, von, bis }] für die Trassenfüllung.
   Unterschied zum 3D-Modell: alle Kabel eines Kanals liegen auf der Mittellinie, dort hat jedes seine eigene Spur (Abweichung unter 5 %, siehe tests/planer-strom.test.mjs).
   ===================================================================== */
import { flurLage, flurSeite } from '../../../werkzeug/bau/kabelwege.js';
import { masse as rackMasse } from '../../../werkzeug/bau/is1.js';
import { imRaum, inFlucht, istRack, masseReihe, platzWerte } from '../../../werkzeug/bau/raumplan.js';
import { netz as rohrnetz } from '../../../werkzeug/bau/rohre.js';
import { STROMBREITE, trassenLage } from '../../../werkzeug/bau/raum.js';
import { freieObjekte, raumWerte } from '../bruecke.js';
import { merken } from '../merken.js';
import { platzName } from '../modell.js';
import { nutzquerschnitt } from './werte.js';

/** Abstand der Quertrasse von den Reihen (kabelwege.js, kabelnetz) */
const KOPF = 260;
const WAND = 70;
const strecke = l => l.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1], p[2] - l[i - 1][2]) : 0), 0);
const kurz = l => l.filter((p, i) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1], p[2] - l[i - 1][2]) > 0.5);

const gemerkt = merken((raum, schraenke, geraete, p) => {
  const w = raumWerte(p, raum);
  const { plan } = w;
  const boden = Number(w.doppelboden) || 0;
  const halbB = Number(w.raumbreite) / 2;
  const halbT = Number(w.raumtiefe) / 2;
  const f = flurLage(w);
  const t = trassenLage(w);
  const oben = w.trasse && w.trasse !== 'ohne';
  const stromOben = w.stromtrasse === 'ja' || !boden;
  const seiteBoden = boden ? flurSeite(rohrnetz(plan, w)) : 1;
  const D2 = rackMasse({ B: Number(w.breite), H: Number(w.hoehe), T: Number(w.tiefe) }).C / 2;

  // Die vier Kanäle: Breite, Mitte in Racklage, Höhe der Kabel über dem Rohboden
  const stromMitte = Math.max((oben ? t.mitte + t.breite / 2 : -1e4) + 100, -30) + STROMBREITE / 2;
  const lage = {
    glas: oben ? { breite: t.breite, mitte: t.mitte, y: boden + t.y + 12, hoehe: 100, oben: true, seite: 1, name: 'Datentrasse' } : { breite: f.datenBreite, mitte: f.daten, y: f.y + 12, hoehe: 60, oben: false, seite: seiteBoden, name: 'Datenrinne im Boden' },
    kupfer: boden ? { breite: f.datenBreite, mitte: f.daten, y: f.y + 12, hoehe: 60, oben: false, seite: seiteBoden, name: 'Datenrinne im Boden' } : { breite: t.breite, mitte: t.mitte, y: boden + t.y + 12, hoehe: 100, oben: true, seite: 1, name: 'Datentrasse' },
    strom: stromOben ? { breite: STROMBREITE, mitte: stromMitte, y: boden + t.y + 12, hoehe: 100, oben: true, seite: 1, name: 'Stromtrasse' } : { breite: f.stromBreite, mitte: f.strom, y: f.y + 12, hoehe: 60, oben: false, seite: seiteBoden, name: 'Stromrinne im Boden' },
  };
  const reihen = plan.map((r, i) => {
    if (!r.plaetze.some(istRack)) return null;
    const { len } = masseReihe(r, w);
    const achse = r.r % 2 ? 'z' : 'x';
    const k = achse === 'x' ? 0 : 1;
    const enden = [imRaum(r, -len / 2, 0)[k], imRaum(r, len / 2, 0)[k]];
    return { i, r, achse, k, a: Math.min(...enden), e: Math.max(...enden), quer: v => imRaum(r, 0, v)[1 - k] };
  });
  /** Ende der Reihen, an dem ein Kanal die Reihe verlässt */
  const kopfVon = (achse, l) => {
    const gleich = reihen.filter(q => q?.achse === achse);
    const e = Math.max(...gleich.map(q => q.e));
    const a = Math.min(...gleich.map(q => q.a));
    const grenze = achse === 'x' ? halbB : halbT;
    const platz = { 1: e + KOPF + l.breite < grenze, '-1': a - KOPF - l.breite > -grenze };
    const s = platz[l.seite] ? l.seite : platz[-l.seite] ? -l.seite : 0;
    return { s: s || l.seite, wand: (s || l.seite) * (grenze - 2), kopf: s < 0 ? a - KOPF - l.breite / 2 : e + KOPF + l.breite / 2 };
  };

  const kanaele = new Map();
  const kanal = (art, l, stelle) => {
    const id = `${l.name}|${stelle}`;
    if (!kanaele.has(id)) kanaele.set(id, { id, name: `${l.name}, ${stelle}`, art, breite: l.breite, hoehe: l.hoehe, nutz: nutzquerschnitt(l.breite, l.hoehe) });
    return id;
  };
  const reiheName = i => `Reihe ${String.fromCharCode(65 + i)}`;

  const orte = new Map();
  raum.reihen.forEach((q, i) => {
    const { orte: u, breiten } = masseReihe(plan[i], w);
    q.plaetze.forEach((platz, j) => {
      const [x, z] = imRaum(plan[i], u[j], 0);
      const pw = platz.typ === 'K' || platz.typ === 'L' ? null : platzWerte(platz.typ, w);
      const schrank = schraenke.find(s => s.id === platz.typ) || null;
      orte.set(platz.id, { id: platz.id, name: platzName(raum, q, platz), x, z, r: q.r, reihe: i, i, j, u: u[j], breite: breiten[j], hoehe: Number(w.hoehe), tiefe: Number(w.tiefe), flucht: platz.typ === 'K' || inFlucht(platz.typ, w), werte: pw, schrank, typ: platz.typ });
    });
  });
  for (const o of freieObjekte(p, raum)) orte.set(o.objekt.id, { id: o.objekt.id, name: o.name, x: o.objekt.x, z: o.objekt.z, r: ((Math.round((o.objekt.dreh || 0) / 90) % 4) + 4) % 4, reihe: null, i: -1, j: -1, u: 0, breite: o.masse.breite, hoehe: o.masse.hoehe, tiefe: o.masse.tiefe, flucht: false, werte: null, schrank: o.schrank, typ: o.schrank?.id || o.produkt, y: o.objekt.y || 0 });

  /** Racklage (x quer, z nach vorn) → Raum */
  const drehen = (o, a, v) => { const [dx, dz] = [[a, v], [v, -a], [-a, -v], [-v, a]][o.r]; return [o.x + dx, o.z + dz]; };
  const geraet = (id, [a, y, v]) => { const o = orte.get(id); const [x, z] = drehen(o, a, v); return [x, boden + (o.y || 0) + y, z]; };

  /** Ausgang eines Schranks in einen Kanal: senkrecht aus dem Schrank, dann quer in die Rinne. a = Lage quer im Schrank */
  const ausgang = (o, l, a) => {
    const y0 = l.oben ? boden + o.hoehe + 20 : boden + 3;
    const vz = o.flucht ? l.mitte : 0;
    const zr = o.flucht ? (l.oben ? Math.min(t.zw, l.mitte) : l.mitte) : 0;
    const [x0, z0] = drehen(o, a, zr);
    const [x1, z1] = drehen(o, a, vz);
    const h = l.oben ? l.y + WAND : l.y;   // oben geht es über die Seitenwand der Trasse
    return kurz([[x0, y0, z0], [x0, h, z0], [x1, h, z1], [x1, l.y, z1]]);
  };
  const punkt = (achse, laengs, quer, y) => (achse === 'x' ? [laengs, y, quer] : [quer, y, laengs]);

  /** Von einem Schrank bis zur Wand */
  function zurWand(o, l, art, a) {
    const aus = ausgang(o, l, a);
    const start = aus.at(-1);
    if (o.flucht) {
      const q = reihen[o.i];
      const { wand } = kopfVon(q.achse, l);
      const laengs = q.achse === 'x' ? start[0] : start[2];
      const quer = q.achse === 'x' ? start[2] : start[0];
      return { punkte: kurz([...aus, punkt(q.achse, wand, quer, l.y)]), teile: [{ kanal: kanal(art, l, reiheName(o.i)), von: Math.min(laengs, wand), bis: Math.max(laengs, wand) }] };
    }
    const wand = l.seite * (halbB - 2);
    return { punkte: kurz([...aus, [wand, l.y, start[2]]]), teile: [{ kanal: kanal(art, l, 'freie Strecke'), von: Math.min(start[0], wand), bis: Math.max(start[0], wand) }] };
  }

  /** Zwischen zwei Schränken */
  function zwischen(o, z, l, art, a) {
    const eins = ausgang(o, l, a);
    const zwei = ausgang(z, l, a);
    const [s, e] = [eins.at(-1), zwei.at(-1)];
    const [q, r] = [o.flucht ? reihen[o.i] : null, z.flucht ? reihen[z.i] : null];
    const zurueck = [...zwei].reverse();
    if (q && r && q === r) {
      const k = q.achse === 'x' ? 0 : 2;
      return { punkte: kurz([...eins, ...zurueck]), teile: [{ kanal: kanal(art, l, reiheName(o.i)), von: Math.min(s[k], e[k]), bis: Math.max(s[k], e[k]) }] };
    }
    if (q && r && q.achse === r.achse) {
      const { kopf } = kopfVon(q.achse, l);
      const [k, n] = q.achse === 'x' ? [0, 2] : [2, 0];
      const teile = [
        { kanal: kanal(art, l, reiheName(o.i)), von: Math.min(s[k], kopf), bis: Math.max(s[k], kopf) },
        { kanal: kanal(art, l, reiheName(z.i)), von: Math.min(e[k], kopf), bis: Math.max(e[k], kopf) },
        { kanal: kanal(art, l, 'Quertrasse'), von: Math.min(s[n], e[n]), bis: Math.max(s[n], e[n]) },
      ];
      return { punkte: kurz([...eins, punkt(q.achse, kopf, s[n], l.y), punkt(q.achse, kopf, e[n], l.y), ...zurueck]), teile };
    }
    const teile = [{ kanal: kanal(art, l, 'freie Strecke'), von: Math.min(s[0], e[0]), bis: Math.max(s[0], e[0]) }];
    return { punkte: kurz([...eins, [e[0], l.y, s[2]], ...zurueck]), teile };
  }

  const fertig = w0 => ({ ...w0, laenge: strecke(w0.punkte) });
  const speicher = new Map();
  const einmal = (key, fn) => { if (!speicher.has(key)) speicher.set(key, fn()); return speicher.get(key); };
  return {
    w, boden, lage, orte, kanaele, geraet, reihen,
    ort: id => orte.get(id) || null,
    strom: (id, seite = -1) => einmal(`s|${id}|${seite}`, () => { const o = orte.get(id); return o ? fertig(zurWand(o, lage.strom, 'strom', seite * Math.max(0, Math.min(D2 - 60, o.breite / 2 - 60)))) : null; }),
    daten: (a, b, medium = 'glas') => einmal(`d|${a}|${b}|${medium}`, () => {
      const [o, z] = [orte.get(a), b ? orte.get(b) : null];
      if (!o || (b && !z)) return null;
      const quer = o.breite >= 800 ? t.x : 0;
      return fertig(z ? zwischen(o, z, lage[medium], 'daten', quer) : zurWand(o, lage[medium], 'daten', quer));
    }),
  };
}, 2);
export const wegenetz = (p, raum) => gemerkt(raum, p.schraenke, p.geraete, p);
export { strecke };
