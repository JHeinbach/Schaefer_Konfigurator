/* =====================================================================
   Prüfung: alle Hinweise zu einem Raum oder zum ganzen Projekt an einer Stelle
   ---------------------------------------------------------------------
   raumPruefen(p, raum)   → [Hinweis]      projektPruefen(p) → [Hinweis] (nur, was nicht zu einem Raum gehört)
     Hinweis = { id, regel, bereich, art: 'ok' | 'info' | 'warnung' | 'fehler', titel, wert, text, ziel: { art, id } | null, vorschlag: { titel, befehl, args, nurEinzeln? } | null,
                 rechnung: [[Name, Wert]], erklaerung, quelle, annahmen: [{ nr, text }], kenntnis: { grund, am, art } | null, bereichOeffnen?, lage? }
   ampel(liste)           schlimmste Stufe und Zahl der offenen Hinweise; zur Kenntnis Genommenes zählt nicht mit
   allesBeheben(p, raeume, ohne)   alle Vorschläge nacheinander, nur was wirklich hilft. Ändert nichts, sondern liefert den neuen Stand zur Vorschau
   Grundlage: werkzeug/bau/raumpruefung.js, die Hinweise am Schrank (schrankwerte.js) und die Regeln der Module, angemeldet über REGELN (je Raum) und PROJEKT_REGELN.
   Name, Erklärung und Quelle jeder Regel: regeln/verzeichnis.js
   ===================================================================== */
import { kuehlerErgaenzen, technik } from '../../werkzeug/bau/raumpruefung.js';
import { hindernis } from '../../werkzeug/bau/belegung.js';
import { ausfuehren } from './befehle.js';
import { raumWerte, schrankDaten } from './bruecke.js';
import { merken, merkenLetztes } from './merken.js';
import { schrankHinweise } from './schrankwerte.js';
import { lageVon } from './regeln/lage.js';
import { offeneAnnahmen } from './regeln/offen.js';
import { rechenweg } from './regeln/rechenweg.js';
import { BEREICHE, REGELN_VERZEICHNIS, regelZu } from './regeln/verzeichnis.js';

export { BEREICHE, REGELN_VERZEICHNIS };
export const REGELN = [];
export const PROJEKT_REGELN = [];
/** Je größer, desto dringender */
export const RANG = { ok: 0, info: 1, warnung: 2, fehler: 3 };

/** Dafür gibt es eigene, genauere Regeln (regeln/platz.js, luftfuehrung.js, last.js) */
const ERSETZT = new Set(['wege', 'luft', 'gewicht']);
const ERSETZT_SCHRANK = /^(last|schwerpunkt|luft|draussen)-/;

function vervollstaendigen(l, kenntnis, annahmen = new Map()) {
  return l.map(x => {
    const regel = x.regel || regelZu(x.id);
    const v = REGELN_VERZEICHNIS[regel];
    const k = x.art !== 'ok' && kenntnis?.find(q => q.id === x.id);
    return {
      wert: '', text: '', ziel: null, vorschlag: null, rechnung: [], ...x,
      regel, bereich: v?.bereich || x.bereich, erklaerung: v?.erklaerung || '', quelle: x.quelle || v?.quelle || '', annahmen: annahmen.get(regel) || [],
      kenntnis: k && RANG[x.art] <= RANG[k.art] ? k : null,   // wird der Hinweis schlimmer, meldet er sich wieder
    };
  });
}

function ausTechnik(p, raum) {
  const w = raumWerte(p, raum);
  const l = w.plan;
  return technik(l, w).filter(x => !ERSETZT.has(x.id)).map(x => {
    let vorschlag = null;
    if (x.id === 'kuehlung' && x.art !== 'ok' && l.length && /SideCooler|Fällt ein Kühler/.test(x.text) && kuehlerErgaenzen(l, w)) vorschlag = { titel: 'Kühler ergänzen', befehl: 'kuehler.ergaenzen', args: { raum: raum.id } };
    if (x.id === 'wasser' && x.art === 'warnung') vorschlag = { titel: 'Boden anpassen', befehl: 'boden.anpassen', args: { raum: raum.id } };
    return { ...x, ziel: null, vorschlag };
  });
}

function ausSchraenken(p, raum) {
  const aus = [];
  const inReihe = new Set(raum.reihen.flatMap(q => q.plaetze.map(t => t.typ)));
  const imRaum = new Set([...inReihe, ...raum.objekte.map(o => o.schrank)]);
  for (const s of p.schraenke) {
    if (!imRaum.has(s.id)) continue;
    const ziel = { art: 'schrank', id: s.id };
    const d = schrankDaten(p, s);
    const draussen = s.bestueckung.filter(e => !d.b.plaetze.some(q => q.einbau === e));
    if (draussen.length) {
      aus.push({
        id: `einbau-${s.id}`, art: 'fehler', titel: draussen.length === 1 ? `Ein Gerät passt nicht in ${s.name}` : `${draussen.length} Geräte passen nicht in ${s.name}`, ziel,
        text: hindernis(draussen[0].geraet, { ...d.v, platzTiefe: d.platzTiefe }) || 'Es gibt keinen freien Platz mehr.',
      });
    }
    // technik() kennt nur IS-1 Racks in Reihen. Für alle anderen gelten die Hinweise am Schrank
    if (inReihe.has(s.id) && s.produkt === 'is1-rack') continue;
    for (const h of schrankHinweise(p, s)) {
      if (ERSETZT_SCHRANK.test(h.id)) continue;
      aus.push({ id: h.id, art: h.art, titel: `${s.name}: ${h.titel}`, text: h.text, ziel });
    }
  }
  return aus;
}

const gemerkt = merken((raum, schraenke, geraete, annahmen, p) => {
  const grund = [...ausTechnik(p, raum), ...ausSchraenken(p, raum)];
  const l = [...grund, ...REGELN.flatMap(f => f(p, raum))].map(x => {
    if (x.rechnung?.length) return x;
    const { rechnung = [], ziel = null, vorschlag = null } = rechenweg(p, raum, x);
    return { ...x, rechnung, ziel: x.ziel || ziel, vorschlag: x.vorschlag || (x.art === 'ok' ? null : vorschlag) };
  });
  return vervollstaendigen(l, raum.pruefung?.kenntnis, offeneAnnahmen(lageVon(p, raum), raum));
}, 3);
export const raumPruefen = (p, raum) => gemerkt(raum, p.schraenke, p.geraete, p.annahmen, p);

const projektGemerkt = merkenLetztes(p => vervollstaendigen(PROJEKT_REGELN.flatMap(f => f(p)), p.pruefung?.kenntnis));
export const projektPruefen = p => projektGemerkt(p);

/** Schlimmste Stufe und Zahl der offenen Hinweise */
export function ampel(l) {
  const n = a => l.filter(x => x.art === a && !x.kenntnis).length;
  const [fehler, warnungen, infos] = ['fehler', 'warnung', 'info'].map(n);
  return { fehler, warnungen, infos, kenntnis: l.filter(x => x.kenntnis).length, art: fehler ? 'fehler' : warnungen ? 'warnung' : 'ok' };
}

/* ---------- Alles beheben ---------- */
const PUNKTE = { ok: 0, info: 1, warnung: 20, fehler: 400 };
const RUNDEN = 40;
export const schluessel = v => `${v.befehl} ${JSON.stringify(v.args)}`;

/** raeume = Kennungen; ohne = Set von schluessel(), die ausgelassen werden. → { projekt, schritte: [{ hinweis, raum, name, args, titel, schluessel }], vorher, nachher, offen } */
export function allesBeheben(p0, raeume, ohne = new Set()) {
  const alle = p => raeume.map(id => p.raeume.find(r => r.id === id)).filter(Boolean).flatMap(raum => raumPruefen(p, raum).filter(x => !x.kenntnis).map(x => ({ x, raum })));
  const punkte = l => l.reduce((a, { x }) => a + PUNKTE[x.art], 0);
  const probiert = new Set(ohne);
  const schritte = [];
  let p = p0;
  let l = alle(p);
  const vorher = ampel(l.map(q => q.x));
  for (let i = 0; i < RUNDEN; i++) {
    const q = l.filter(({ x }) => x.art !== 'ok' && x.vorschlag && !x.vorschlag.nurEinzeln && !probiert.has(schluessel(x.vorschlag))).sort((a, b) => RANG[b.x.art] - RANG[a.x.art])[0];
    if (!q) break;
    const { x, raum } = q;
    const { befehl, args, titel } = x.vorschlag;
    probiert.add(schluessel(x.vorschlag));
    try {
      const neu = ausfuehren(p, befehl, args).projekt;
      const danach = alle(neu);
      if (punkte(danach) >= punkte(l)) continue;   // hilft nicht oder verschiebt das Problem nur
      schritte.push({ hinweis: x, raum: raum.id, name: befehl, args, titel, schluessel: schluessel(x.vorschlag) });
      p = neu;
      l = danach;
      for (const k of probiert) if (!ohne.has(k) && !schritte.some(s => s.schluessel === k)) probiert.delete(k);   // nach einer Änderung kann ein anderer Vorschlag doch helfen
    } catch { /* der Vorschlag passt nicht mehr zum Stand */ }
  }
  return { projekt: p, schritte, vorher, nachher: ampel(l.map(q => q.x)), offen: l.map(q => q.x).filter(x => x.art === 'fehler' || x.art === 'warnung') };
}
