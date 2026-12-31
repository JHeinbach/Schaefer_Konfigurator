/* =====================================================================
   Schrankplan: Maße der Einbaufelder und alles, was beim Bestücken über Platz entscheidet
   ---------------------------------------------------------------------
   schrankmasse(eintrag, v)       Lage der 19- und 21-Zoll-Ebenen im Schrank, aus dem 3D-Modell gelesen (dort sitzen die HE-Skalen)
                                  → { breite, hoehe, tiefe, senkrecht, felder: [{ n, start, einheit, weite, x, y, vorn, hinten }] }, mm, x ab Schrankmitte, y ab Boden
   heText(eintrag, felder, he, h) Höheneinheit in Worten, je Abteil gezählt
   belegt(p, s, ohne)             belegte Höheneinheiten → { n, felder, voll, passt(he, h, id), grund(id), stelle(id, he) }
   heDes(p, id, v)                Höheneinheiten eines Geräts, eines eigenen Geräts oder eines SCHÄFER-Einbaus
   ablage(p, s, teile, he)        Was passiert, wenn teile bei he abgelegt werden → { art: 'frei' | 'tausch' | 'platz' | 'nein', grund, lage: Map Einbau → HE, tausch }
   ordnenNachGewicht(p, s) · zusammenruecken(p, s, richtung)   neue Lage als Map Einbau → HE
   ===================================================================== */
import { bewertung } from './produkte.js';
import { geraeteAnmelden } from './geraete.js';
import { feldlage, grundGegen, passtInFeld, techVon } from './technik.js';
import { planbar } from '../../werkzeug/bau/planbar.js';
import { EINBAU, heVon } from '../../werkzeug/bau/belegung.js';
import { anwenden, lageVon, richtung } from '../../werkzeug/bau/kern.js';

/** Name eines Felds bei mehreren Abteilen: „Rack 2“, „Abteil 1“, sonst '' */
export const feldName = (eintrag, felder, i) => (felder.length < 2 ? '' : eintrag.lage ? `${felder[i].weite} Zoll` : `${eintrag.id === 'mini-dc' ? 'Rack' : 'Abteil'} ${i + 1}`);
/** Durchgezählte Höheneinheit für Menschen: „HE 12“, „HE 12 bis 14“, „OU 7“, „Rack 2, HE 5“. Jedes Abteil zählt wie die Skala im Schrank von 1 an */
export function heText(eintrag, felder, he, hoehe = 1) {
  const i = Math.max(0, felder.findIndex(f => he >= f.start && he < f.start + f.n)), f = felder[i], name = feldName(eintrag, felder, i), nr = f ? he - f.start + 1 : he;
  return `${name ? `${name}, ` : ''}${f?.weite === 21 ? 'OU' : 'HE'} ${nr}${hoehe > 1 ? ` bis ${nr + hoehe - 1}` : ''}`;
}
export const heDes = (p, id, v = {}) => p.geraete.find(g => g.id === id)?.he ?? techVon(id)?.he ?? heVon(id, v);
export const nameDes = (p, id) => p.geraete.find(g => g.id === id)?.name ?? techVon(id)?.name ?? EINBAU[id]?.name ?? 'Gerät';

/* ---------- Maße ---------- */
const gemerkt = new Map();
/** Schilder „HE-Skala“ des Modells in Schranklage: [{ n, vorn, x, y, z, quer }] */
function skalen(eintrag, v) {
  const l = [];
  const gehen = (g, m) => {
    for (const t of g.teile || []) {
      const q = t.schild;
      if (!q || !String(q.bild).startsWith('he|')) continue;
      const mitte = [0, 1, 2].map(i => q.o[i] + q.u[i] * q.b / 2);
      const ab = m.reduceRight((p, x) => anwenden(x, p), mitte);
      const u = m.reduceRight((p, x) => richtung(x, p), q.u);
      l.push({ n: Number(String(q.bild).slice(3)), vorn: q.u[0] > 0, x: ab[0], y: ab[1], z: ab[2], quer: Math.abs(u[1]) > 0.7 });
    }
    for (const k of g.kinder || []) gehen(k, [...m, lageVon(k)]);
  };
  const bau = eintrag.bauen({ ...v, bestueckung: '', verkabelung: 'nein' }, { grob: false, tueren: null });
  gehen(bau.wurzel, []);
  return l;
}
/** Je zwei Skalen (links und rechts) ergeben ein Feld, sortiert von links nach rechts, dann von unten nach oben */
function paare(l) {
  const je = [...l].sort((a, b) => a.y - b.y || a.x - b.x), aus = [];
  while (je.length) {
    const a = je.shift(), i = je.findIndex(b => Math.abs(b.y - a.y) < 2 && Math.abs(b.x - a.x) > 300 && Math.abs(b.x - a.x) < 620);
    const b = i >= 0 ? je.splice(i, 1)[0] : a;
    aus.push({ n: a.n, x: (a.x + b.x) / 2, y: a.y, z: a.z });
  }
  return aus.sort((a, b) => (Math.abs(a.x - b.x) > 100 ? a.x - b.x : a.y - b.y));
}
export function schrankmasse(eintrag, v) {
  const masse = eintrag.masse(v), felder = feldlage(eintrag, v);
  const key = `${eintrag.id}|${JSON.stringify(Object.entries(v).filter(([k]) => !['bestueckung', 'blenden', 'pduart'].includes(k)))}`;
  if (gemerkt.has(key)) return gemerkt.get(key);
  let vorn = [], hinten = [], senkrecht = false;
  if (felder.length && !eintrag.lage) {
    try {
      const l = skalen(eintrag, v);
      senkrecht = l.some(s => s.quer);
      if (!senkrecht) { vorn = paare(l.filter(s => s.vorn)); hinten = paare(l.filter(s => !s.vorn)); }
    } catch { /* Rückfall unten: mittig im Schrank */ }
  }
  const summe = felder.reduce((a, f) => a + f.n * f.einheit, 0);
  let y = Math.max(0, (masse.hoehe - summe) / 2);
  const aus = {
    ...(senkrecht ? { breite: masse.hoehe, hoehe: masse.breite, tiefe: masse.tiefe } : masse), senkrecht,
    felder: felder.map((f, i) => {
      const s = vorn[i], h = hinten[i], ab = f.y ?? s?.y ?? (senkrecht ? (masse.breite - summe) / 2 : y);
      y += f.n * f.einheit;
      return { ...f, x: Math.round(s?.x ?? 0), y: ab, vorn: s?.z ?? masse.tiefe / 2 - (eintrag.lage ? 130 : 100), hinten: h?.z ?? null };
    }),
  };
  if (gemerkt.size > 80) gemerkt.clear();
  gemerkt.set(key, aus);
  return aus;
}

/* ---------- Platz ---------- */
export function belegt(p, s, ohne = []) {
  geraeteAnmelden(p.geraete);   // sonst kennt die Prüfung der Tiefe ein eben angelegtes Gerät noch nicht
  const eintrag = planbar(s.produkt), v = bewertung(s.produkt, s.werte).values, felder = feldlage(eintrag, v);
  const n = felder.reduce((a, f) => a + f.n, 0), voll = Array(n + 2).fill(null), weg = new Set(ohne);
  for (const f of eintrag.vorbelegt(v)) for (let i = f.he; i < f.he + f.hoehe; i++) voll[i] = { fest: true, name: f.name };
  for (const e of s.bestueckung) {
    if (weg.has(e.id)) continue;
    for (let i = e.he; i < e.he + heDes(p, e.geraet, v); i++) if (i <= n) voll[i] ||= { einbau: e, name: e.name || nameDes(p, e.geraet) };
  }
  const feldBei = (he, h = 1) => felder.find(x => he >= x.start && he + h <= x.start + x.n) || null;
  /** Passt ein Gerät mit h Höheneinheiten ab he? Es muss frei sein, in einem Feld liegen und zur Einbauweite passen */
  const passt = (he, h, id) => {
    const f = feldBei(he, h);
    if (!f || !passtInFeld(eintrag, f, id)) return false;
    for (let i = he; i < he + h; i++) if (voll[i]) return false;
    return true;
  };
  /** Warum das Gerät hier grundsätzlich nicht geht, sonst '' */
  const grund = id => grundGegen(eintrag, v, id);
  /** Warum es an dieser Stelle nicht geht, sonst '' */
  const stelle = (id, he) => {
    const h = heDes(p, id, v), warum = grund(id);
    if (warum) return warum;
    const f = felder.find(x => he >= x.start && he < x.start + x.n);
    if (!f) return 'Hier ist kein Einbauplatz.';
    if (!passtInFeld(eintrag, f, id)) return f.weite === 21 ? 'Dieses Feld ist 21 Zoll breit.' : 'Dieses Feld ist 19 Zoll breit.';
    if (he + h > f.start + f.n) return `Braucht ${h} ${f.weite === 21 ? 'OU' : 'HE'}, nach oben ist zu wenig Platz.`;
    let frei = 0;
    while (frei < h && !voll[he + frei]) frei++;
    if (frei === h) return '';
    const im = voll[he + frei], ou = f.weite === 21 ? 'OU' : 'HE', wo = heText(eintrag, felder, he + frei);
    return im.fest ? `${wo} ist fest belegt: ${im.name}.` : frei ? `Braucht ${h} ${ou}, frei ${frei === 1 ? 'ist' : 'sind'} ${frei}.` : `${wo} ist belegt: ${im.name}.`;
  };
  return { eintrag, v, n, felder, voll, feldBei, passt, grund, stelle };
}

/** Nachbarn eines Blocks verschieben, bis er Platz hat. richtung 1 nach oben, -1 nach unten, 0 beides. Rückgabe: Map Einbau → HE oder null */
function verdraengen(p, b, andere, block, richtungen) {
  const f = b.felder.find(x => block.he >= x.start && block.he + block.h <= x.start + x.n);
  if (!f) return null;
  const im = andere.filter(e => e.he >= f.start && e.he < f.start + f.n).map(e => ({ e, he: e.he, h: heDes(p, e.geraet, b.v) }));
  const mitte = block.he + block.h / 2, fest = i => !!b.voll[i]?.fest;
  const hoch = im.filter(x => (richtungen === 0 ? x.he + x.h / 2 >= mitte : richtungen > 0 ? x.he + x.h > block.he : x.he >= block.he + block.h)).sort((a, c) => a.he - c.he);
  const tief = im.filter(x => !hoch.includes(x)).sort((a, c) => c.he - a.he), lage = new Map();
  let grenze = block.he + block.h;
  for (const x of hoch) {
    let he = Math.max(x.he, grenze);
    for (let i = he; i < he + x.h; i++) if (fest(i)) { he = i + 1; i = he - 1; }
    if (he + x.h > f.start + f.n) return null;
    if (he !== x.he) lage.set(x.e.id, he);
    grenze = he + x.h;
  }
  grenze = block.he;
  for (const x of tief) {
    let he = Math.min(x.he, grenze - x.h);
    for (let i = he + x.h - 1; i >= he; i--) if (fest(i)) { he = i - x.h; i = he + x.h; }
    if (he < f.start) return null;
    if (he !== x.he) lage.set(x.e.id, he);
    grenze = he;
  }
  return lage;
}

/** teile: [{ geraet, dhe, einbau?: Kennung }], dhe = Abstand zur untersten HE he. Einbauten aus diesem Schrank zählen beim Prüfen nicht mit */
export function ablage(p, s, teile, he, { tauschen = true, platzMachen = true } = {}) {
  const eigene = teile.map(t => t.einbau).filter(Boolean), b = belegt(p, s, eigene), lage = new Map();
  for (const t of teile) { const warum = b.grund(t.geraet); if (warum) return { art: 'nein', grund: warum, lage }; }
  const nr = t => he + t.dhe, h = t => heDes(p, t.geraet, b.v), frei = teile.every(t => b.passt(nr(t), h(t), t.geraet));
  for (const t of teile) if (t.einbau) lage.set(t.einbau, nr(t));
  if (frei) return { art: 'frei', grund: '', lage };
  const eins = teile.length === 1 ? teile[0] : null, dort = eins && b.voll[he]?.einbau;
  // Gleich hoch: die beiden wechseln die Plätze
  if (tauschen && eins?.einbau && dort && dort.he === he && heDes(p, dort.geraet, b.v) === h(eins)) {
    const quelle = p.schraenke.find(x => x.bestueckung.some(e => e.id === eins.einbau)), alt = quelle?.bestueckung.find(e => e.id === eins.einbau);
    if (alt) {
      const da = belegt(p, quelle, quelle === s ? [eins.einbau, dort.id] : [eins.einbau]), hier = belegt(p, s, [...eigene, dort.id]);
      if (!da.grund(dort.geraet) && da.passt(alt.he, h(eins), dort.geraet) && hier.passt(he, h(eins), eins.geraet)) return { art: 'tausch', grund: '', lage, tausch: dort.id };
    }
  }
  if (platzMachen) {
    const unten = Math.min(...teile.map(nr)), oben = Math.max(...teile.map(t => nr(t) + h(t)));
    const f = b.feldBei(unten, oben - unten), andere = s.bestueckung.filter(e => !eigene.includes(e.id));
    let geht = !!f && teile.every(t => passtInFeld(b.eintrag, f, t.geraet));
    for (let i = unten; geht && i < oben; i++) if (b.voll[i]?.fest) geht = false;
    if (geht) {
      const wege = [0, 1, -1].map(r => verdraengen(p, b, andere, { he: unten, h: oben - unten }, r)).filter(Boolean);
      const weit = m => [...m].reduce((a, [id, neu]) => a + Math.abs(neu - andere.find(e => e.id === id).he), 0) + m.size;
      const beste = wege.sort((a, c) => weit(a) - weit(c))[0];
      if (beste) return { art: 'platz', grund: '', lage: new Map([...lage, ...beste]), bewegt: beste.size };
    }
  }
  const schlecht = teile.find(t => !b.passt(nr(t), h(t), t.geraet));
  return { art: 'nein', grund: b.stelle(schlecht.geraet, nr(schlecht)) || 'Kein Platz.', lage };
}
/** Nächste freie Stelle: ab = Wunsch, sonst von unten oder mit vonOben von oben. 0 = nichts frei */
export function freieStelle(p, s, id, { ab = null, vonOben = false, ohne = [] } = {}) {
  const b = belegt(p, s, ohne);
  if (b.grund(id)) return 0;
  const h = heDes(p, id, b.v), l = [];
  for (let i = 1; i + h - 1 <= b.n; i++) if (b.passt(i, h, id)) l.push(i);
  if (!l.length) return 0;
  if (ab != null) return l.sort((a, c) => Math.abs(a - ab) - Math.abs(c - ab))[0];
  return vonOben ? l.at(-1) : l[0];
}

/* ---------- Ordnen ---------- */
/** Netzwerk, Patchfelder und Einbauten von SCHÄFER behalten ihren Platz, außer sehr schwere Switches */
const bleibt = (p, e) => { const t = techVon(e.geraet) || p.geraete.find(g => g.id === e.geraet); return !t || t.kg < 25 && (t.kg < 5 || ['netz', 'patch', 'sonst'].includes(t.gruppe) || ['switch', 'patch', 'blende', 'leer'].includes(t.front)); };
const kgVon = (p, e) => e.kg ?? techVon(e.geraet)?.kg ?? p.geraete.find(g => g.id === e.geraet)?.kg ?? 0;
/** Schweres nach unten: Reihenfolge nach Gewicht je Gerät. Rückgabe: Map Einbau → HE, leer = nichts zu tun, null = geht nicht auf */
export function ordnenNachGewicht(p, s) {
  const los = s.bestueckung.filter(e => !bleibt(p, e)), b = belegt(p, s, los.map(e => e.id)), voll = [...b.voll], lage = new Map();
  for (const e of [...los].sort((x, y) => kgVon(p, y) - kgVon(p, x) || x.he - y.he)) {
    const h = heDes(p, e.geraet, b.v);
    let he = 0;
    for (let i = 1; i <= b.n && !he; i++) {
      const f = b.feldBei(i, h);
      if (f && passtInFeld(b.eintrag, f, e.geraet) && Array.from({ length: h }, (_, k) => voll[i + k]).every(x => !x)) he = i;
    }
    if (!he) return null;
    for (let i = he; i < he + h; i++) voll[i] = { einbau: e };
    if (he !== e.he) lage.set(e.id, he);
  }
  return lage;
}
/** Lücken schließen, die Reihenfolge bleibt. richtung 'unten' oder 'oben'; nur = Kennungen, die rücken dürfen */
export function zusammenruecken(p, s, richtungWohin = 'unten', nur = null) {
  const darf = e => !nur?.length || nur.includes(e.id), los = s.bestueckung.filter(darf), b = belegt(p, s, los.map(e => e.id)), voll = [...b.voll], lage = new Map(), hoch = richtungWohin === 'oben';
  for (const e of [...los].sort((x, y) => (hoch ? y.he - x.he : x.he - y.he))) {
    const h = heDes(p, e.geraet, b.v), f = b.felder.find(x => e.he >= x.start && e.he < x.start + x.n);
    let he = e.he;
    if (f) {
      const geht = i => i >= f.start && i + h <= f.start + f.n && Array.from({ length: h }, (_, k) => voll[i + k]).every(x => !x);
      while (geht(he + (hoch ? 1 : -1))) he += hoch ? 1 : -1;
    }
    for (let i = he; i < he + h; i++) voll[i] = { einbau: e };
    if (he !== e.he) lage.set(e.id, he);
  }
  return lage;
}
