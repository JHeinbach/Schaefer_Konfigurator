/* =====================================================================
   Prüfung: alle Hinweise zu einem Raum an einer Stelle
   ---------------------------------------------------------------------
   raumPruefen(p, raum) → [{ id, bereich: 'platz' | 'strom' | 'kuehlung' | 'luft' | 'last' | 'kabel' | 'angebot', art: 'ok' | 'info' | 'warnung' | 'fehler', titel, wert, text, ziel: { art, id } | null, vorschlag: { titel, befehl, args } | null, quelle }]
   Grundlage sind die Prüfungen aus werkzeug/bau/raumpruefung.js; weitere Regeln melden Module über REGELN an: fn(p, raum) → Liste.
   ===================================================================== */
import { kuehlerErgaenzen, technik } from '../../werkzeug/bau/raumpruefung.js';
import { gaenge } from '../../werkzeug/bau/raumplan.js';
import { hindernis } from '../../werkzeug/bau/belegung.js';
import { raumWerte, schrankDaten } from './bruecke.js';
import { merken } from './merken.js';
import { schrankHinweise } from './schrankwerte.js';

export const REGELN = [];
export const BEREICHE = { platz: 'Platz und Wege', strom: 'Strom', kuehlung: 'Kühlung', luft: 'Luftführung', last: 'Gewicht', kabel: 'Kabel und Höhe', angebot: 'Angebot' };
const BEREICH = { wege: 'platz', strom: 'strom', usv: 'strom', kuehlung: 'kuehlung', wasser: 'kuehlung', luft: 'luft', gewicht: 'last', hoehe: 'kabel' };

const gemerkt = merken((raum, schraenke, geraete, p) => {
  const w = raumWerte(p, raum), l = w.plan, aus = [];
  for (const x of technik(l, w)) {
    let vorschlag = null;
    if (x.id === 'kuehlung' && x.art !== 'ok' && l.length && /SideCooler|Fällt ein Kühler/.test(x.text) && kuehlerErgaenzen(l, w)) vorschlag = { titel: 'Kühler ergänzen', befehl: 'kuehler.ergaenzen', args: { raum: raum.id } };
    if (x.id === 'wasser' && x.art === 'warnung') vorschlag = { titel: 'Boden anpassen', befehl: 'boden.anpassen', args: { raum: raum.id } };
    if (x.id === 'wege' && w.einhausung === 'kalt' && gaenge(l, w).some(g => !g.passt || !g.teilung)) vorschlag = { titel: 'Reihen angleichen', befehl: 'gang.angleichen', args: { raum: raum.id } };
    aus.push({ ...x, bereich: BEREICH[x.id] || 'platz', ziel: null, vorschlag, quelle: '' });
  }
  const imRaum = new Set([...raum.reihen.flatMap(q => q.plaetze.map(t => t.typ)), ...raum.objekte.map(o => o.schrank)]);
  for (const s of schraenke) {
    if (!imRaum.has(s.id)) continue;
    const d = schrankDaten(p, s), draussen = s.bestueckung.filter(e => !d.b.plaetze.some(q => q.einbau === e));
    if (draussen.length) aus.push({ id: `einbau-${s.id}`, bereich: 'platz', art: 'fehler', titel: s.name, wert: '', text: hindernis(draussen[0].geraet, { ...d.v, platzTiefe: d.platzTiefe }) || `${draussen.length} Geräte passen nicht in den Schrank.`, ziel: { art: 'schrank', id: s.id }, vorschlag: null, quelle: '' });
  }
  // Schränke, die technik() nicht kennt: frei im Raum oder eine andere Bauart als das IS-1. Fehler und Warnungen aus dem Schrank gelten auch hier
  const inReihe = new Set(raum.reihen.flatMap(q => q.plaetze.map(t => t.typ)));
  for (const s of schraenke) {
    if (!imRaum.has(s.id) || (inReihe.has(s.id) && s.produkt === 'is1-rack')) continue;
    for (const h of schrankHinweise(p, s)) if (h.art !== 'info' && !h.id.startsWith('draussen')) aus.push({ id: h.id, bereich: h.bereich, art: h.art, titel: `${s.name}: ${h.titel}`, wert: '', text: h.text, ziel: { art: 'schrank', id: s.id }, vorschlag: null, quelle: '' });
  }
  for (const f of REGELN) aus.push(...f(p, raum).map(x => ({ wert: '', text: '', ziel: null, vorschlag: null, quelle: '', ...x })));
  return aus;
}, 2);
export const raumPruefen = (p, raum) => gemerkt(raum, p.schraenke, p.geraete, p);
/** Schlimmste Stufe und Zahl der Hinweise für die Fußleiste */
export function ampel(l) { const n = a => l.filter(x => x.art === a).length; return { fehler: n('fehler'), warnungen: n('warnung'), infos: n('info'), art: n('fehler') ? 'fehler' : n('warnung') ? 'warnung' : 'ok' }; }
