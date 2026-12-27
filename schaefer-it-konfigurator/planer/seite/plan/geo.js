/* =====================================================================
   Geometrie des Grundrisses (reine Rechnung, ohne DOM): Kästen, Treffer, Gänge, Abstände, Raumform
   ---------------------------------------------------------------------
   Alles in mm ab Raummitte, x nach rechts, z nach vorn (im Plan nach unten). Ein Kasten ist { x0, x1, z0, z1 }.
   Anders als kern/geometrie.js merkt sich diese Datei die Maße der Schränke: Beim Ziehen wird je Bild neu gerechnet, auch bei 40 Reihen.
     reihenBild(p, raum, reihe)     { laenge, breiten, orte, tiefen }      kastenVon(p, raum, { art, id })
     treffer(p, raum, x, z, tol)    { art, id, reihe? } | null             imRechteck(p, raum, kasten) → Auswahl
     gaengeVon(p, raum)             Kalt- und Warmgänge als Flächen        abstaende(kasten, andere, raum) → nächste Nachbarn in vier Richtungen
     raumForm(raum)                 Umriss mit abgezogenen Ecken           freierPlatz(p, raum, masse, wunsch)
     kollisionen(p, raum)           Kennungen, die sich überschneiden      masslinien(p, raum) → anklickbare Maße
   ===================================================================== */
import { fertig } from '../../kern/produkte.js';
import { merken } from '../../kern/merken.js';
import { platzMasse, punkt, lokal, KUEHLER_BREITE, LUECKE, RICHTUNG } from '../../kern/geometrie.js';
import { planbar } from '../../../werkzeug/bau/planbar.js';

export { punkt, lokal, RICHTUNG };
export const GANGBREITEN = [1000, 1200, 1800];
export const WAND = 200; // Wandstärke nur für die Darstellung

/* ---------- Maße ---------- */
const typenMasse = merken((schraenke, w, p, raum) => {
  const l = new Map([['K', platzMasse(p, raum, 'K')], ['L', platzMasse(p, raum, 'L')]]);
  for (const s of schraenke) l.set(s.id, platzMasse(p, raum, s.id));
  return l;
}, 1);
export const masseVon = (p, raum, typ) => typenMasse(p.schraenke, raum.w, p, raum).get(typ) || { breite: typ === 'K' ? KUEHLER_BREITE : typ === 'L' ? LUECKE : 800, tiefe: Number(raum.w.tiefe), hoehe: Number(raum.w.hoehe) };

const reihenGemerkt = merken((plaetze, schraenke, w, p, raum) => {
  const m = plaetze.map(t => masseVon(p, raum, t.typ));
  const breiten = m.map(x => x.breite);
  const laenge = breiten.reduce((a, b) => a + b, 0);
  let x = -laenge / 2;
  return { laenge, breiten, orte: breiten.map(b => (x += b) - b / 2), tiefen: m.map(q => q.tiefe), T: Number(w.tiefe) };
}, 2);
export const reihenBild = (p, raum, reihe) => reihenGemerkt(reihe.plaetze, p.schraenke, raum.w, p, raum);

const produktMasse = new Map();
/** Breite, Tiefe, Höhe eines Produkts nach seinen Merkmalen (manche Produkte rechnen dafür ihr Modell: deshalb gemerkt) */
export function masseProdukt(id, werte) {
  const key = `${id}|${JSON.stringify(werte || {})}`;
  if (!produktMasse.has(key)) {
    if (produktMasse.size > 500) produktMasse.clear();
    produktMasse.set(key, planbar(id).masse(fertig(id, werte)));
  }
  return produktMasse.get(key);
}
const TEXT_HOEHE = 260;
/** Grundfläche eines freien Objekts vor der Drehung */
export function masseObjekt(p, raum, o) {
  if (o.art === 'schrank') return masseVon(p, raum, o.schrank);
  if (o.art === 'produkt') return masseProdukt(o.produkt, o.werte);
  if (o.art === 'text') return { breite: Math.max(400, (o.text || '').length * TEXT_HOEHE * 0.56), tiefe: TEXT_HOEHE * 1.4, hoehe: 0 };
  return { breite: o.breite || 0, tiefe: o.tiefe || 0, hoehe: o.hoehe || 0 };
}

/* ---------- Kästen ---------- */
const ecken = (a, b) => ({ x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) });
export function reihenKasten(p, raum, q) {
  const { laenge, T } = reihenBild(p, raum, q);
  return ecken(punkt(q, -laenge / 2, -T / 2), punkt(q, laenge / 2, T / 2));
}
export function platzKasten(p, raum, q, i) {
  const { orte, breiten, tiefen, T } = reihenBild(p, raum, q);
  return ecken(punkt(q, orte[i] - breiten[i] / 2, T / 2 - tiefen[i]), punkt(q, orte[i] + breiten[i] / 2, T / 2));
}
export function drehKasten(x, z, breite, tiefe, dreh = 0) {
  const w = dreh * Math.PI / 180;
  const c = Math.abs(Math.cos(w));
  const s = Math.abs(Math.sin(w));
  const hb = (breite * c + tiefe * s) / 2;
  const ht = (breite * s + tiefe * c) / 2;
  return { x0: x - hb, x1: x + hb, z0: z - ht, z1: z + ht };
}
/** Lage einer Tür: Mitte der Öffnung auf der Wandfläche und Drehung (Front in den Raum) */
export function tuerLage(raum, o) {
  const b = raum.breite / 2;
  const t = raum.tiefe / 2;
  return [{ x: o.pos, z: -t, dreh: 0 }, { x: b, z: o.pos, dreh: -90 }, { x: o.pos, z: t, dreh: 180 }, { x: -b, z: o.pos, dreh: 90 }][o.wand];
}
export function objektKasten(p, raum, o) {
  if (o.art === 'tuer') {
    const l = tuerLage(raum, o);
    const h = o.breite / 2;
    return [
      { x0: l.x - h, x1: l.x + h, z0: l.z - WAND, z1: l.z + 60 },
      { x0: l.x - 60, x1: l.x + WAND, z0: l.z - h, z1: l.z + h },
      { x0: l.x - h, x1: l.x + h, z0: l.z - 60, z1: l.z + WAND },
      { x0: l.x - WAND, x1: l.x + 60, z0: l.z - h, z1: l.z + h },
    ][o.wand];
  }
  if (o.art === 'mass') return ecken([o.x, o.z], [o.x2, o.z2]);
  const m = masseObjekt(p, raum, o);
  return drehKasten(o.x, o.z, m.breite, m.tiefe, o.dreh);
}
export const raumKasten = raum => ({ x0: -raum.breite / 2, x1: raum.breite / 2, z0: -raum.tiefe / 2, z1: raum.tiefe / 2 });
export function kastenVon(p, raum, e) {
  if (e.art === 'raum') return raumKasten(raum);
  if (e.art === 'reihe') {
    const q = raum.reihen.find(x => x.id === e.id);
    return q ? reihenKasten(p, raum, q) : null;
  }
  if (e.art === 'objekt') {
    const o = raum.objekte.find(x => x.id === e.id);
    return o ? objektKasten(p, raum, o) : null;
  }
  if (e.art === 'platz') {
    for (const q of raum.reihen) {
      const i = q.plaetze.findIndex(t => t.id === e.id);
      if (i >= 0) return platzKasten(p, raum, q, i);
    }
  }
  return null;
}
export const vereinen = l => (l.length ? { x0: Math.min(...l.map(k => k.x0)), x1: Math.max(...l.map(k => k.x1)), z0: Math.min(...l.map(k => k.z0)), z1: Math.max(...l.map(k => k.z1)) } : null);
export const schneiden = (a, b, luft = 1) => a.x0 < b.x1 - luft && a.x1 > b.x0 + luft && a.z0 < b.z1 - luft && a.z1 > b.z0 + luft;
export const drin = (k, x, z, tol = 0) => x >= k.x0 - tol && x <= k.x1 + tol && z >= k.z0 - tol && z <= k.z1 + tol;

/* ---------- Treffer und Rahmen ---------- */
function imObjekt(p, raum, o, x, z, tol) {
  const m = masseObjekt(p, raum, o);
  const w = (o.dreh || 0) * Math.PI / 180;
  const dx = x - o.x;
  const dz = z - o.z;
  const u = dx * Math.cos(w) - dz * Math.sin(w);
  const v = dx * Math.sin(w) + dz * Math.cos(w);
  return Math.abs(u) <= m.breite / 2 + tol && Math.abs(v) <= m.tiefe / 2 + tol;
}
function anStrecke(o, x, z, tol) {
  const dx = o.x2 - o.x;
  const dz = o.z2 - o.z;
  const l = dx * dx + dz * dz || 1;
  const t = Math.min(1, Math.max(0, ((x - o.x) * dx + (z - o.z) * dz) / l));
  return Math.hypot(x - o.x - t * dx, z - o.z - t * dz) <= tol;
}
/** Platz einer Reihe unter dem Punkt: { reihe, i } oder null */
export function platzBei(p, raum, x, z, tol = 0) {
  for (let n = raum.reihen.length - 1; n >= 0; n--) {
    const q = raum.reihen[n];
    if (!drin(reihenKasten(p, raum, q), x, z, tol)) continue;
    const { laengs } = lokal(q, x, z);
    const { orte, breiten } = reihenBild(p, raum, q);
    const i = orte.findIndex((o, j) => Math.abs(laengs - o) <= breiten[j] / 2);
    return { reihe: q, i: i < 0 ? (laengs < 0 ? 0 : orte.length - 1) : i };
  }
  return null;
}
/** Was liegt unter dem Punkt? versteckt = Menge ausgeblendeter Kennungen */
export function treffer(p, raum, x, z, tol = 0, versteckt = null) {
  const objekte = raum.objekte.filter(o => !versteckt?.has(o.id));
  for (const o of objekte) if (o.art === 'mass' && anStrecke(o, x, z, tol * 1.5)) return { art: 'objekt', id: o.id };
  for (const o of objekte) if (o.art === 'tuer' && drin(objektKasten(p, raum, o), x, z, tol)) return { art: 'objekt', id: o.id };
  for (let i = objekte.length - 1; i >= 0; i--) {
    const o = objekte[i];
    if (!['mass', 'tuer', 'block'].includes(o.art) && imObjekt(p, raum, o, x, z, tol)) return { art: 'objekt', id: o.id };
  }
  const t = platzBei(p, raum, x, z);
  if (t && !versteckt?.has(t.reihe.id)) return { art: 'platz', id: t.reihe.plaetze[t.i].id, reihe: t.reihe.id };
  for (let i = objekte.length - 1; i >= 0; i--) if (objekte[i].art === 'block' && imObjekt(p, raum, objekte[i], x, z, 0)) return { art: 'objekt', id: objekte[i].id };
  return null;
}
/** Auswahl mit dem Rahmen: ganz erfasste Reihen als Reihe, angeschnittene als einzelne Plätze (nur wenn nichts Ganzes dabei ist) */
export function imRechteck(p, raum, k, versteckt = null) {
  const ganz = q => q.x0 >= k.x0 && q.x1 <= k.x1 && q.z0 >= k.z0 && q.z1 <= k.z1;
  const reihen = raum.reihen.filter(q => !versteckt?.has(q.id) && ganz(reihenKasten(p, raum, q)));
  const objekte = raum.objekte.filter(o => !versteckt?.has(o.id) && (['saeule', 'block', 'tuer'].includes(o.art) ? ganz(objektKasten(p, raum, o)) : schneiden(objektKasten(p, raum, o), k, 0)));
  if (reihen.length || objekte.length) return [...reihen.map(q => ({ art: 'reihe', id: q.id })), ...objekte.map(o => ({ art: 'objekt', id: o.id }))];
  return raum.reihen.flatMap(q => (versteckt?.has(q.id) || !schneiden(reihenKasten(p, raum, q), k, 0) ? [] : q.plaetze.filter((t, i) => schneiden(platzKasten(p, raum, q, i), k, 0)).map(t => ({ art: 'platz', id: t.id }))));
}
/** Reihe, in die etwas an diesem Punkt gehört: { reihe, stelle, laengs } (laengs = Lage der Fuge ab Reihenmitte). ohne = bewegte Plätze, die nicht zählen */
export function einfuegestelle(p, raum, x, z, { reich = 500, ohne = [] } = {}) {
  let best = null;
  for (const q of raum.reihen) {
    const { laenge, T } = reihenBild(p, raum, q);
    const { laengs, vor } = lokal(q, x, z);
    const ab = Math.max(0, Math.abs(vor) - T / 2, Math.abs(laengs) - laenge / 2);
    if (ab > reich || (best && best.ab <= ab)) continue;
    const { orte, breiten } = reihenBild(p, raum, q);
    let stelle = 0;
    let fuge = -laenge / 2;
    q.plaetze.forEach((t, i) => {
      if (ohne.includes(t.id)) return;
      if (laengs > orte[i]) {
        stelle++;
        fuge = orte[i] + breiten[i] / 2;
      }
    });
    best = { reihe: q, stelle, laengs: fuge, ab };
  }
  return best;
}

/* ---------- Gänge ---------- */
/** Reihe oder Objekt, das in dieser Richtung als Nächstes kommt: { mm, zu: Kennung | 'wand0'…, kasten } */
function naechstes(k, dx, dz, hindernisse, raum) {
  const w = raumKasten(raum);
  const wand = dz > 0 ? { mm: w.z1 - k.z1, zu: 'wand2' } : dz < 0 ? { mm: k.z0 - w.z0, zu: 'wand0' } : dx > 0 ? { mm: w.x1 - k.x1, zu: 'wand1' } : { mm: k.x0 - w.x0, zu: 'wand3' };
  let best = wand;
  for (const h of hindernisse) {
    const q = h.kasten;
    const ueber = dz ? Math.min(k.x1, q.x1) - Math.max(k.x0, q.x0) : Math.min(k.z1, q.z1) - Math.max(k.z0, q.z0);
    if (ueber < 1) continue;
    const mm = dz > 0 ? q.z0 - k.z1 : dz < 0 ? k.z0 - q.z1 : dx > 0 ? q.x0 - k.x1 : k.x0 - q.x1;
    if (mm > -1 && mm < best.mm) best = { mm, zu: h.id, kasten: q, h };
  }
  return best;
}
/** Hindernisse auf dem Boden: Reihen, Säulen, gesperrte Flächen, freie Schränke und Produkte */
export function hindernisse(p, raum, ohne = null) {
  const l = [];
  for (const q of raum.reihen) if (!ohne?.has(q.id)) l.push({ id: q.id, art: 'reihe', r: q.r, kasten: reihenKasten(p, raum, q) });
  for (const o of raum.objekte) {
    if (['tuer', 'text', 'mass'].includes(o.art) || ohne?.has(o.id)) continue;
    l.push({ id: o.id, art: o.art, kasten: objektKasten(p, raum, o) });
  }
  return l;
}
/** Kaltgänge (Front an Front), Warmgänge (Rücken) und die Streifen vor und hinter einzelnen Reihen.
    [{ art: 'kalt' | 'warm', gang: mm | null, laengs: 'x' | 'z', von, bis, m0, m1, a, b, passt }] */
export const gaengeVon = merken((reihen, breite, tiefe, w, schraenke, objekte, p, raum) => {
  const l = [];
  const h = hindernisse(p, raum);
  const fertigIst = new Set();
  const kaesten = new Map(h.map(x => [x.id, x.kasten]));
  for (const q of reihen) {
    const k = kaesten.get(q.id);
    for (const seite of ['vorn', 'hinten']) {
      const [dx, dz] = RICHTUNG[(q.r + (seite === 'vorn' ? 0 : 2)) % 4];
      const n = naechstes(k, dx, dz, h.filter(x => x.id !== q.id), raum);
      const andere = n.h?.art === 'reihe' ? n.h : null;
      const gegenueber = andere && andere.r === (q.r + 2) % 4;
      const paar = gegenueber && n.mm >= 600 && n.mm <= 2400;
      const key = paar ? [q.id, andere.id].sort().join() : `${q.id}|${seite}`;
      if (fertigIst.has(key) || n.mm < 50) continue;
      fertigIst.add(key);
      const weit = paar ? n.mm : Math.min(n.mm, 1200);
      const laengs = dz ? 'x' : 'z';
      const [k0, k1] = laengs === 'x' ? [k.x0, k.x1] : [k.z0, k.z1];
      const [g0, g1] = !paar ? [k0, k1] : laengs === 'x' ? [n.kasten.x0, n.kasten.x1] : [n.kasten.z0, n.kasten.z1];
      const rand = dz > 0 ? k.z1 : dz < 0 ? k.z0 : dx > 0 ? k.x1 : k.x0;
      const s = dz || dx;
      const passt = paar && seite === 'vorn' && Math.abs(k0 - g0) < 1 && Math.abs(k1 - g1) < 1 && GANGBREITEN.includes(Math.round(n.mm));
      l.push({ art: seite === 'vorn' ? 'kalt' : 'warm', gang: paar ? n.mm : null, laengs, von: Math.max(k0, g0), bis: Math.min(k1, g1), m0: Math.min(rand, rand + s * weit), m1: Math.max(rand, rand + s * weit), a: q.id, b: paar ? andere.id : null, passt });
    }
  }
  return l;
}, 5);
export const gaenge = (p, raum) => gaengeVon(raum.reihen, raum.breite, raum.tiefe, raum.w, p.schraenke, raum.objekte, p, raum);

/* ---------- Abstände und Maße ---------- */
/** Nächste Nachbarn eines Kastens in vier Richtungen: [{ x0, z0, x1, z1, mm, zu }] */
export function abstaende(k, andere, raum) {
  return [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dz]) => {
    const n = naechstes(k, dx, dz, andere, raum);
    const q = n.kasten;
    const mx = q && dz ? (Math.max(k.x0, q.x0) + Math.min(k.x1, q.x1)) / 2 : (k.x0 + k.x1) / 2;
    const mz = q && dx ? (Math.max(k.z0, q.z0) + Math.min(k.z1, q.z1)) / 2 : (k.z0 + k.z1) / 2;
    const [x0, z0] = dz ? [mx, dz > 0 ? k.z1 : k.z0] : [dx > 0 ? k.x1 : k.x0, mz];
    return { x0, z0, x1: x0 + dx * n.mm, z1: z0 + dz * n.mm, mm: n.mm, zu: n.zu };
  }).filter(q => q.mm > 0.5);
}
/** Maße im Plan: Raum außen, dazu die Abstände vor und hinter jeder Reihe. aktion sagt, was beim Eintippen passiert */
export const masslinien = merken((reihen, breite, tiefe, w, schraenke, objekte, p, raum) => {
  const k = raumKasten(raum);
  const l = [
    { id: 'breite', x0: k.x0, x1: k.x1, z0: k.z0, z1: k.z0, mm: raum.breite, aussen: 'oben', aktion: { feld: 'breite' }, titel: 'Raumbreite' },
    { id: 'tiefe', x0: k.x0, x1: k.x0, z0: k.z0, z1: k.z1, mm: raum.tiefe, aussen: 'links', aktion: { feld: 'tiefe' }, titel: 'Raumtiefe' },
  ];
  const h = hindernisse(p, raum);
  const fertigIst = new Set();
  for (const q of reihen) {
    const kq = h.find(x => x.id === q.id).kasten;
    for (const r of [q.r, (q.r + 2) % 4]) {
      const [dx, dz] = RICHTUNG[r];
      const n = naechstes(kq, dx, dz, h.filter(x => x.id !== q.id), raum);
      const key = [q.id, n.zu].sort().join() + (String(n.zu).startsWith('wand') ? r : '');
      if (fertigIst.has(key) || n.mm < 100) continue;
      fertigIst.add(key);
      const nk = n.kasten;
      const von = dz ? Math.max(kq.x0, nk?.x0 ?? kq.x0) : Math.max(kq.z0, nk?.z0 ?? kq.z0);
      const bis = dz ? Math.min(kq.x1, nk?.x1 ?? kq.x1) : Math.min(kq.z1, nk?.z1 ?? kq.z1);
      const quer = von + Math.min(500, (bis - von) / 4);
      const start = dz > 0 ? kq.z1 : dz < 0 ? kq.z0 : dx > 0 ? kq.x1 : kq.x0;
      const ende = start + (dz || dx) * n.mm;
      const kalt = n.h?.art === 'reihe' && r === q.r && n.h.r === (q.r + 2) % 4;
      l.push({ id: key, ...(dz ? { x0: quer, x1: quer, z0: start, z1: ende } : { z0: quer, z1: quer, x0: start, x1: ende }), mm: n.mm, aktion: { von: n.zu, nach: q.id }, gang: kalt, titel: kalt ? 'Breite des Kaltgangs' : 'Abstand' });
    }
  }
  return l;
}, 5);
export const massListe = (p, raum) => masslinien(raum.reihen, raum.breite, raum.tiefe, raum.w, p.schraenke, raum.objekte, p, raum);

/* ---------- Raumform ---------- */
const gerade = o => Math.abs(((o.dreh || 0) % 90 + 90) % 90) < 0.01;
/** Umriss des Raums ohne die raumhohen Flächen an den Wänden („Ecke abziehen“).
    { schleifen: [[[x, z], …]], ecken: Set der abgezogenen Objekte, flaeche in m² } */
export const raumForm = merken((objekte, breite, tiefe, hoehe) => {
  const w = { x0: -breite / 2, x1: breite / 2, z0: -tiefe / 2, z1: tiefe / 2 };
  const kandidaten = objekte.filter(o => o.art === 'block' && gerade(o) && o.hoehe >= hoehe - 1).map(o => ({ id: o.id, k: drehKasten(o.x, o.z, o.breite, o.tiefe, o.dreh) }));
  const beruehrt = (a, b) => a.x0 <= b.x1 + 1 && a.x1 >= b.x0 - 1 && a.z0 <= b.z1 + 1 && a.z1 >= b.z0 - 1;
  const an = kandidaten.filter(({ k }) => k.x0 <= w.x0 + 1 || k.x1 >= w.x1 - 1 || k.z0 <= w.z0 + 1 || k.z1 >= w.z1 - 1);
  for (let neu = true; neu;) {
    neu = false;
    for (const c of kandidaten) if (!an.includes(c) && an.some(a => beruehrt(a.k, c.k))) { an.push(c); neu = true; }
  }
  const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
  const xs = [...new Set([w.x0, w.x1, ...an.flatMap(c => [klemme(c.k.x0, w.x0, w.x1), klemme(c.k.x1, w.x0, w.x1)])])].sort((a, b) => a - b);
  const zs = [...new Set([w.z0, w.z1, ...an.flatMap(c => [klemme(c.k.z0, w.z0, w.z1), klemme(c.k.z1, w.z0, w.z1)])])].sort((a, b) => a - b);
  const innen = (i, j) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false;
    const x = (xs[i] + xs[i + 1]) / 2;
    const z = (zs[j] + zs[j + 1]) / 2;
    return !an.some(({ k }) => x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1);
  };
  // Randkanten so gerichtet, dass der Raum rechts liegt (im Plan im Uhrzeigersinn)
  const kanten = new Map();
  let flaeche = 0;
  const kante = (a, b) => { const key = a.join(); kanten.set(key, [...(kanten.get(key) || []), b]); };
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      if (!innen(i, j)) continue;
      const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[j], zs[j + 1]];
      flaeche += (x1 - x0) * (z1 - z0);
      if (!innen(i, j - 1)) kante([x0, z0], [x1, z0]);
      if (!innen(i + 1, j)) kante([x1, z0], [x1, z1]);
      if (!innen(i, j + 1)) kante([x1, z1], [x0, z1]);
      if (!innen(i - 1, j)) kante([x0, z1], [x0, z0]);
    }
  }
  const schleifen = [];
  while (kanten.size) {
    const [start] = kanten.keys();
    const l = [];
    let jetzt = start;
    do {
      const ziele = kanten.get(jetzt);
      if (!ziele) break;
      const naechster = ziele.pop();
      if (!ziele.length) kanten.delete(jetzt);
      l.push(jetzt.split(',').map(Number));
      jetzt = naechster.join();
    } while (jetzt !== start);
    schleifen.push(l.filter((c, i) => {
      const a = l[(i - 1 + l.length) % l.length];
      const b = l[(i + 1) % l.length];
      return !((a[0] === c[0] && b[0] === c[0]) || (a[1] === c[1] && b[1] === c[1]));
    }));
  }
  return { schleifen, ecken: new Set(an.map(c => c.id)), flaeche: flaeche / 1e6 };
}, 3);
export const formVon = raum => raumForm(raum.objekte, raum.breite, raum.tiefe, raum.hoehe);
/** Umriss um d nach außen versetzt (rechtwinklige Schleife, Raum rechts der Laufrichtung) */
export function versetzen(schleife, d) {
  const n = schleife.length;
  const aussen = (a, b) => [Math.sign(b[1] - a[1]) * d, -Math.sign(b[0] - a[0]) * d];
  return schleife.map((c, i) => {
    const [ax, az] = aussen(schleife[(i - 1 + n) % n], c);
    const [bx, bz] = aussen(c, schleife[(i + 1) % n]);
    return [c[0] + ax + bx, c[1] + az + bz];
  });
}

/* ---------- Freier Platz, Überschneidungen ---------- */
/** Mitte für etwas mit breite × tiefe möglichst nah am Wunschpunkt, ohne etwas zu berühren. Erst mit 900 mm Luft rundum, dann mit 100, dann mit 0 */
export function freierPlatz(p, raum, { breite, tiefe }, wunsch = { x: 0, z: 0 }) {
  const w = raumKasten(raum);
  const l = hindernisse(p, raum).map(h => h.kasten);
  for (const o of raum.objekte) {
    if (o.art !== 'tuer') continue;
    const k = objektKasten(p, raum, o);
    l.push({ x0: k.x0 - (o.wand === 1 ? 1000 : 0), x1: k.x1 + (o.wand === 3 ? 1000 : 0), z0: k.z0 - (o.wand === 2 ? 1000 : 0), z1: k.z1 + (o.wand === 0 ? 1000 : 0) });
  }
  const schritt = Math.max(100, Math.round(Math.max(raum.breite, raum.tiefe) / 12000) * 100);
  for (const luft of [900, 100, 0]) {
    let best = null;
    for (let x = w.x0 + breite / 2; x <= w.x1 - breite / 2 + 1; x += schritt) {
      for (let z = w.z0 + tiefe / 2; z <= w.z1 - tiefe / 2 + 1; z += schritt) {
        const d = Math.hypot(x - wunsch.x, z - wunsch.z);
        if (best && d >= best.d) continue;
        const k = { x0: x - breite / 2 - luft, x1: x + breite / 2 + luft, z0: z - tiefe / 2 - luft, z1: z + tiefe / 2 + luft };
        if (!l.some(q => schneiden(k, q, 0.5))) best = { x: Math.round(x), z: Math.round(z), d };
      }
    }
    if (best) return { x: best.x, z: best.z, frei: true };
  }
  return { x: Math.round(wunsch.x), z: Math.round(wunsch.z), frei: false };
}
/** Kennungen von allem, was sich überschneidet oder aus dem Raum ragt */
export const kollisionen = merken((reihen, breite, tiefe, w, schraenke, objekte, p, raum) => {
  const aus = new Set();
  const r = raumKasten(raum);
  const l = hindernisse(p, raum).filter(h => {
    const o = h.art === 'produkt' && raum.objekte.find(x => x.id === h.id);
    return !(o && (planbar(o.produkt).aufstellung === 'aussen' || planbar(o.produkt).gruppe === 'einhausung')) && !(h.art === 'produkt' && o?.y > 1800);
  });
  l.forEach((a, i) => {
    const k = a.kasten;
    if (a.art !== 'block' && a.art !== 'saeule' && (k.x0 < r.x0 - 1 || k.x1 > r.x1 + 1 || k.z0 < r.z0 - 1 || k.z1 > r.z1 + 1)) aus.add(a.id);
    for (let j = i + 1; j < l.length; j++) {
      const b = l[j];
      if (['block', 'saeule'].includes(a.art) && ['block', 'saeule'].includes(b.art)) continue;
      if (!schneiden(k, b.kasten, 1)) continue;
      aus.add(a.id);
      aus.add(b.id);
    }
  });
  return aus;
}, 5);
export const kollisionenVon = (p, raum) => kollisionen(raum.reihen, raum.breite, raum.tiefe, raum.w, p.schraenke, raum.objekte, p, raum);
