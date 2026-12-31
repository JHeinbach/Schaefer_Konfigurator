/* =====================================================================
   Einen vorhandenen Plan verbessern
   ---------------------------------------------------------------------
   verbessern(projekt, raum) → [{ id, titel, text, gewinn: [[Name, vorher, nachher]], befehle: [{ name, args }], projekt }]
     befehle   in dieser Reihenfolge ausführen, dann ist die Verbesserung im Projekt
     projekt   Stand danach, für eine Vorschau
   Jede Idee wird wirklich ausgeführt und mit Prüfung, Klimaschätzung und Kennzahlen verglichen. Gezeigt wird nur, was messbar hilft und nichts verschlechtert.
   Das Wichtigste steht oben: erst Fehler und Warnungen, dann Reserve, Temperatur, Strom.
   ===================================================================== */
import { gaenge } from '../../../werkzeug/bau/raumplan.js';
import { ausfuehren } from '../befehle.js';
import { raumWerte } from '../bruecke.js';
import { raumKennzahlen } from '../kennzahlen.js';
import { ausfaelle, schnell } from '../luft/index.js';
import { allesBeheben, ampel, raumPruefen } from '../pruefung.js';
import '../regeln.js';

const de = (v, s = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: s });
const mehr = (n, eins, viele) => `${de(n)} ${n === 1 ? eins : viele}`;
const grad = v => (v === null ? 'steigt weiter' : `${de(v, 1)} °C`);
const raumIn = (p, id) => p.raeume.find(r => r.id === id);

/** Alles, was verglichen wird */
function stand(p, id) {
  const raum = raumIn(p, id);
  const k = raumKennzahlen(p, raum);
  const s = k.racks && k.watt > 50 ? schnell(p, raum) : null;
  const e = s?.dauer ? ausfaelle(p, raum).filter(x => x.art === 'kuehler' && x.sekunden !== null && x.sekunden > 0).length : 0;
  return {
    ampel: ampel(raumPruefen(p, raum)), max: s && s.dauer && Number.isFinite(s.raum.max) ? s.raum.max : null, warm: Boolean(s && !s.dauer),
    kuehler: k.kuehler, kuehlerWatt: s?.raum?.kuehlerWatt ?? k.kuehlerWatt, kritisch: e, waerme: k.watt / 1000, kuehlung: k.kuehlung, flaeche: k.flaeche,
  };
}
const nichtSchlechter = (v, n) => n.ampel.fehler <= v.ampel.fehler && n.ampel.warnungen <= v.ampel.warnungen && !(n.warm && !v.warm) && (v.warm || v.max > 32 || n.kritisch <= v.kritisch) && !(v.max !== null && n.max !== null && n.max > Math.max(27, v.max));

function tun(p, befehle) {
  let q = p;
  for (const { name, args } of befehle) q = ausfuehren(q, name, args).projekt;
  return q;
}

/** Kühler, die ohne Folgen wegfallen können: in jeder Gasse ein Paar an gleicher Stelle, in einer einzelnen Reihe einer */
function ueberfluessigeKuehler(p, raum) {
  const w = raumWerte(p, raum);
  const paare = raum.w.einhausung === 'kalt' ? gaenge(w.plan, w).filter(g => g.passt) : [];
  const inPaar = new Set(paare.flatMap(g => [g.a, g.b]));
  const aus = [];
  for (const g of paare) {
    const [a, b] = [raum.reihen[g.a].plaetze, raum.reihen[g.b].plaetze];
    // Gegenüber steht der Platz in umgekehrter Folge
    a.forEach((t, i) => {
      const gegen = b[b.length - 1 - i];
      if (t.typ === 'K' && gegen?.typ === 'K') aus.push([t.id, gegen.id]);
    });
  }
  raum.reihen.forEach((q, i) => { if (!inPaar.has(i)) q.plaetze.forEach(t => { if (t.typ === 'K') aus.push([t.id]); }); });
  return aus;
}

/** Befehle für einen weiteren Kühler dort, wo ein Ausfall auffällt: mitten in den längsten Block, im Kaltgang auf beiden Seiten gleich */
function kuehlerDazu(p, raum) {
  const fall = ausfaelle(p, raum).filter(x => x.art === 'kuehler' && x.sekunden !== null && x.sekunden > 0).sort((a, b) => a.sekunden - b.sekunden)[0];
  const nr = raum.reihen.findIndex(q => q.plaetze.some(t => t.id === fall?.id));
  if (nr < 0) return null;
  const w = raumWerte(p, raum);
  const paar = raum.w.einhausung === 'kalt' && gaenge(w.plan, w).find(g => g.passt && (g.a === nr || g.b === nr));
  const reihe = raum.reihen[nr];
  let [ab, beste] = [0, [0, 0]];
  reihe.plaetze.forEach((t, i) => {
    if (t.typ === 'K' || t.typ === 'L') ab = i + 1;
    else if (i + 1 - ab > beste[1] - beste[0]) beste = [ab, i + 1];
  });
  const stelle = Math.round((beste[0] + beste[1]) / 2);
  const ziele = [[reihe, stelle]];
  if (paar) {
    const gegen = raum.reihen[paar.a === nr ? paar.b : paar.a];
    ziele.push([gegen, gegen.plaetze.length - stelle]);
  }
  // Danach stehen die Reihen wieder mittig, sonst passen die Seiten des Kaltgangs nicht zusammen
  return ziele.flatMap(([q, i]) => [{ name: 'platz.einfuegen', args: { reihe: q.id, typ: 'K', stelle: i } }, { name: 'reihe.aendern', args: { reihe: q.id, x: q.x, z: q.z } }]);
}

const IDEEN = [
  /** Was die Prüfung selbst vorschlägt, auf einmal */
  (p, raum, vor) => {
    if (!vor.ampel.fehler && !vor.ampel.warnungen) return null;
    const r = allesBeheben(p, [raum.id]);
    if (!r.schritte.length) return null;
    return {
      id: 'beheben', titel: 'Hinweise der Prüfung beheben', befehle: r.schritte.map(s => ({ name: s.name, args: s.args })),
      text: `${mehr(r.schritte.length, 'Änderung', 'Änderungen')}: ${[...new Set(r.schritte.map(s => s.titel))].slice(0, 3).join(', ')}.`,
      hilft: (v, n) => n.ampel.fehler + n.ampel.warnungen < v.ampel.fehler + v.ampel.warnungen,
    };
  },
  (p, raum) => {
    if (raum.w.einhausung === 'kalt') return null;
    const w = raumWerte(p, raum);
    if (!gaenge(w.plan, w).some(g => g.passt)) return null;
    return {
      id: 'einhausen', titel: 'Kaltgang einhausen', text: 'Kalte und warme Luft mischen sich nicht mehr. Die Kühler dürfen langsamer laufen.',
      befehle: [{ name: 'raum.aendern', args: { raum: raum.id, w: { einhausung: 'kalt', schottung: 'ja' } } }, { name: 'klima.uebernehmen', args: { raum: raum.id, luefter: 0 } }],
      hilft: (v, n) => v.warm || n.max < v.max - 0.3 || n.kuehlerWatt < v.kuehlerWatt * 0.95,
    };
  },
  (p, raum, vor) => {
    if (!vor.kritisch) return null;
    // Ein Kühler (im Kaltgang ein Paar) nach dem anderen, bis kein Ausfall mehr auffällt
    let [q, n] = [p, vor];
    const befehle = [];
    for (let i = 0; i < 6 && n.kritisch; i++) {
      const dazu = kuehlerDazu(q, raumIn(q, raum.id));
      if (!dazu) break;
      q = tun(q, dazu);
      n = stand(q, raum.id);
      befehle.push(...dazu);
    }
    return befehle.length ? { id: 'reserve', titel: 'Reserve für den Ausfall eines Kühlers', text: 'Fällt ein Kühler aus, bleiben alle Schränke unter 32 °C.', befehle, hilft: (v, x) => !x.kritisch } : null;
  },
  (p, raum) => ({
    id: 'verteilen', titel: 'Starke Schränke neben die Kühler', text: 'Schränke tauschen die Plätze, der Inhalt bleibt gleich.', befehle: [{ name: 'klima.last.verteilen', args: { raum: raum.id } }],
    hilft: (v, n) => v.max !== null && n.max !== null && n.max < v.max - 0.4,
  }),
  (p, raum) => (raum.klima.luefter > 0 && raum.w.einhausung === 'kalt' ? {
    id: 'drehzahl', titel: 'Drehzahl der Kühler selbst regeln', text: 'Die Kühler fördern nur so viel Luft, wie die Geräte brauchen.', befehle: [{ name: 'klima.uebernehmen', args: { raum: raum.id, luefter: 0 } }],
    hilft: (v, n) => n.kuehlerWatt < v.kuehlerWatt * 0.95,
  } : null),
  (p, raum, vor) => {
    if (vor.ampel.fehler || vor.ampel.warnungen || vor.kuehlung < vor.waerme * 1.5) return null;
    let q = p;
    const befehle = [];
    // Ein Paar nach dem anderen wegnehmen, solange alles in Ordnung bleibt
    for (const plaetze of ueberfluessigeKuehler(p, raum).slice(0, 12)) {
      const befehl = { name: 'platz.entfernen', args: { plaetze } };
      const neu = tun(q, [befehl]);
      const n = stand(neu, raum.id);
      if (!nichtSchlechter(vor, n) || n.max > 27 || n.kuehlung < n.waerme * 1.2) continue;
      q = neu;
      befehle.push(befehl);
    }
    if (!befehle.length) return null;
    const zahl = befehle.reduce((a, b) => a + b.args.plaetze.length, 0);
    return { id: 'weniger', titel: `${mehr(zahl, 'Kühler', 'Kühler')} weniger`, text: 'Die übrigen reichen auch dann, wenn einer ausfällt.', befehle, hilft: (v, n) => n.kuehler < v.kuehler };
  },
  (p, raum) => ({
    id: 'phasen', titel: 'Phasen ausgleichen', text: 'Die Schränke werden gleichmäßig auf L1, L2 und L3 verteilt.', befehle: [{ name: 'strom.phasen.ausgleichen', args: { raum: raum.id } }],
    hilft: (v, n) => n.ampel.infos < v.ampel.infos,
  }),
];

export function verbessern(projekt, raum0) {
  const id = typeof raum0 === 'string' ? raum0 : raum0.id;
  const raum = raumIn(projekt, id);
  if (!raum || (!raum.reihen.length && !raum.objekte.some(o => o.schrank))) return [];
  const vor = stand(projekt, id);
  const aus = [];
  for (const idee of IDEEN) {
    try {
      const i = idee(projekt, raum, vor);
      if (!i) continue;
      const { befehle } = i;
      const p = tun(projekt, befehle);
      const nach = stand(p, id);
      if (!nichtSchlechter(vor, nach) || !i.hilft(vor, nach)) continue;
      const gewinn = [];
      const offen = s => s.ampel.fehler + s.ampel.warnungen;
      if (offen(nach) < offen(vor)) gewinn.push(['Offene Punkte', de(offen(vor)), de(offen(nach))]);
      if (vor.warm !== nach.warm || (vor.max !== null && nach.max !== null && Math.abs(nach.max - vor.max) >= 0.3)) gewinn.push(['Wärmster Eintritt', grad(vor.max), grad(nach.max)]);
      if (nach.kuehler !== vor.kuehler) gewinn.push(['Kühler', de(vor.kuehler), de(nach.kuehler)]);
      if (Math.abs(nach.kuehlerWatt - vor.kuehlerWatt) > 0.03 * Math.max(1, vor.kuehlerWatt)) gewinn.push(['Strom der Kühler', `${de(vor.kuehlerWatt / 1000, 1)} kW`, `${de(nach.kuehlerWatt / 1000, 1)} kW`]);
      aus.push({ id: i.id, titel: i.titel, text: i.text, gewinn, befehle, projekt: p });
    } catch (fehler) {
      if (globalThis.process?.env?.LAUT) console.error(idee.toString().slice(0, 80), fehler.message);   // der Befehl passt nicht zu diesem Raum: keine Verbesserung
    }
  }
  return aus;
}
