/* =====================================================================
   Räume und Schränke aus einem anderen Projekt übernehmen, Schrankvorlagen fürs Team
   ---------------------------------------------------------------------
   uebernehmen(p, quelle, { raeume: [Kennungen], schraenke: [Kennungen] }) → { projekt, raeume, schraenke }
     p wird nicht verändert. raeume und schraenke in der Rückgabe sind die neuen Kennungen. Schränke, die in den Räumen stehen, kommen mit;
     gleiche Schränke und gleiche eigene Geräte, die es im Projekt schon gibt, werden weiterverwendet.
   schrankVorlage(p, schrankId) → Inhalt einer Vorlage: ein Schrank mit seinen eigenen Geräten, ohne Kundendaten
   ===================================================================== */
import { teilen } from '../befehle.js';
import { FORMAT, GRENZEN, neueId } from '../modell.js';

const ZEICHEN = '0123456789abcdefghijklmnopqrstuvwxyz';
const ohne = (o, ...felder) => Object.fromEntries(Object.entries(o).filter(([k]) => !felder.includes(k)));
const text = JSON.stringify;

/** Jede Kennung aus karte in einem JSON-Wert ersetzen, auch als Feldname (Module legen Angaben je Platz ab) */
function umschreiben(v, karte) {
  if (typeof v === 'string') return karte.get(v) ?? v;
  if (Array.isArray(v)) return v.map(x => umschreiben(x, karte));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [karte.get(k) ?? k, umschreiben(x, karte)]));
  return v;
}

/** Freier Name: „Serverrack“, „Serverrack 2“ … */
function freierName(liste, name) {
  const namen = new Set(liste.map(x => x.name));
  if (!namen.has(name)) return name;
  const stamm = name.replace(/ \d+$/, '').slice(0, 54);
  let n = 2;
  while (namen.has(`${stamm} ${n}`)) n++;
  return `${stamm} ${n}`;
}

/** Eigene Geräte haben die Kennungen z0 bis zz */
function geraeteHolen(p, quelle, benutzt) {
  const karte = new Map();
  for (const id of benutzt) {
    const g = quelle.geraete.find(x => x.id === id);
    if (!g) continue;
    const gleich = p.geraete.find(x => text(ohne(x, 'id')) === text(ohne(g, 'id')));
    if (gleich) {
      karte.set(id, gleich.id);
      continue;
    }
    const belegt = new Set(p.geraete.map(x => x.id));
    const neu = belegt.has(id) ? [...ZEICHEN].map(c => `z${c}`).find(x => !belegt.has(x)) : id;
    if (!neu) throw new Error('Mehr eigene Geräte sind in einem Projekt nicht möglich.');
    p.geraete.push({ ...structuredClone(g), id: neu });
    karte.set(id, neu);
  }
  return karte;
}

/** „Serverrack 2“ und „Serverrack“ mit gleichem Inhalt sind derselbe Schrank */
const stammName = name => name.replace(/ \d+$/, '');
const schrankText = s => text({ ...ohne(s, 'id', 'name'), bestueckung: s.bestueckung.map(e => ohne(e, 'id')) });

function schrankHolen(p, schrank, geraete) {
  const neu = { ...structuredClone(schrank), id: neueId('s') };
  neu.bestueckung = neu.bestueckung.map(e => ({ ...e, id: neueId('e'), geraet: geraete.get(e.geraet) ?? e.geraet }));
  const gleich = p.schraenke.find(s => stammName(s.name) === stammName(neu.name) && schrankText(s) === schrankText(neu));
  if (gleich) return gleich.id;
  if (p.schraenke.length >= GRENZEN.schraenke) throw new Error('Mehr Schränke sind in einem Projekt nicht möglich.');
  neu.name = freierName(p.schraenke, neu.name);
  p.schraenke.push(neu);
  return neu.id;
}

const schraenkeIn = raum => new Set([...raum.reihen.flatMap(q => q.plaetze.map(t => t.typ)), ...raum.objekte.filter(o => o.art === 'schrank').map(o => o.schrank)]);

export function uebernehmen(projekt, quelle, { raeume = [], schraenke = [] } = {}) {
  const p = structuredClone(projekt);
  const neueRaeume = quelle.raeume.filter(r => raeume.includes(r.id));
  if (p.raeume.length + neueRaeume.length > GRENZEN.raeume) throw new Error('So viele Räume sind in einem Projekt nicht möglich.');
  const gebraucht = new Set(schraenke);
  for (const r of neueRaeume) for (const id of schraenkeIn(r)) gebraucht.add(id);
  const holen = quelle.schraenke.filter(s => gebraucht.has(s.id));
  const geraete = geraeteHolen(p, quelle, new Set(holen.flatMap(s => s.bestueckung.map(e => e.geraet))));

  const karte = new Map();
  for (const s of holen) karte.set(s.id, schrankHolen(p, s, geraete));
  for (const r of neueRaeume) {
    karte.set(r.id, neueId('r'));
    for (const q of r.reihen) {
      karte.set(q.id, neueId('q'));
      for (const t of q.plaetze) karte.set(t.id, neueId('t'));
    }
    for (const o of r.objekte) karte.set(o.id, neueId('o'));
  }
  const fertig = neueRaeume.map(r => {
    const neu = umschreiben(structuredClone(r), karte);
    // Namen und Notizen sind keine Kennungen
    Object.assign(neu, { name: freierName(p.raeume, r.name), notiz: r.notiz });
    // Der Stammraum bleibt zurück: die Variante wird ein eigener Raum
    if (r.varianteVon && !raeume.includes(r.varianteVon)) Object.assign(neu, { varianteVon: null, imAngebot: true });
    p.raeume.push(neu);
    return neu.id;
  });
  const neu = teilen(projekt, p);
  return {
    projekt: neu === projekt ? projekt : { ...neu, geaendert: new Date().toISOString() },
    raeume: fertig,
    schraenke: schraenke.map(id => karte.get(id)).filter(Boolean),
  };
}

export function schrankVorlage(p, id) {
  const s = p.schraenke.find(x => x.id === id);
  if (!s) throw new Error('Den Schrank gibt es nicht (mehr).');
  const benutzt = new Set(s.bestueckung.map(e => e.geraet));
  return { format: FORMAT, raeume: [], schraenke: [structuredClone(s)], geraete: structuredClone(p.geraete.filter(g => benutzt.has(g.id))) };
}
