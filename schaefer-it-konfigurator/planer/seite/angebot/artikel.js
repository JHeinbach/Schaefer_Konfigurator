/* Artikel aller Produkte als durchsuchbare Liste: [{ sap, text, produkt, gruppe }]. Nummern mit Platzhaltern (Racks nach Systematik) entstehen erst im Schrank */
import { alleProdukte } from '../../kern/produkte.js';
import { merkenLetztes } from '../../kern/merken.js';
import { planbar } from '../../../werkzeug/bau/planbar.js';

const GRUPPE = { 'e-lock': 'sicher', 'monitoring-rms': 'sicher', titanus: 'sicher', 'iflex-pdu': 'strom', 'xflex-pdu': 'strom', 'easynet-pdu': 'strom', filterluefter: 'kuehl', einhausung: 'gang' };
const ART = { schrank: 'rack', wand: 'rack', loesung: 'rack', kuehlung: 'kuehl', wasser: 'kuehl', zubehoer: 'rack' };

function name(def, vorlage, v) {
  const merkmal = k => def.characteristics.find(c => c.id === k);
  return String(vorlage || '').replace(/\{([a-z0-9_]+)(?:\.([a-z]+))?\}/gi, (_, k, feld) => {
    const wert = v[k] ?? def.start?.[k] ?? merkmal(k)?.default ?? '';
    const x = merkmal(k)?.values?.find(q => q.id === String(wert));
    return feld ? x?.[feld] ?? x?.name ?? String(wert) : x?.name && !/^\d+$/.test(String(wert)) ? x.name : String(wert);
  }).replace(/(?<![\d.,])(\d)(\d{3})(?= (?:×|mm))/g, '$1.$2');
}
const index = merkenLetztes(liste => {
  const je = new Map();
  for (const def of liste) {
    if (def.id === 'serverraum') continue;
    const gruppe = GRUPPE[def.id] || ART[planbar(def.id)?.gruppe] || 'frei';
    for (const pos of def.positions || []) for (const z of pos.rows?.length ? pos.rows : [pos]) {
      const sap = String(z.sap || '');
      if (!sap || sap.includes('{') || je.has(sap)) continue;
      // Farbe und Maße stehen nicht in jedem Namen: aus der Zeile ergänzen
      const text = name(def, z.text || pos.text || pos.name, z.v || {});
      const mehr = Object.entries(z.v || {}).filter(([k]) => ['farbe', 'breite', 'hoehe', 'tiefe', 'gang'].includes(k) && !String(z.text || pos.text || pos.name).includes(`{${k}`)).map(([k, w]) => {
        const c = def.characteristics.find(q => q.id === k);
        const n = c?.values?.find(q => q.id === String(w))?.name || w;
        return k === 'farbe' ? n : `${c?.name || k} ${n}`;
      });
      je.set(sap, { sap, text: [text, ...mehr].join(', '), produkt: def.name, gruppe });
    }
  }
  return [...je.values()];
});
export const artikelListe = () => index(alleProdukte());
let gemerkt = null;
/** Alle Wörter müssen vorkommen; Treffer in der Nummer zuerst */
export function artikelSuchen(text, n = 60) {
  const worte = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!worte.length) return [];
  const liste = artikelListe();
  if (gemerkt?.liste !== liste) gemerkt = { liste, texte: liste.map(x => `${x.sap} ${x.text} ${x.produkt}`.toLowerCase()) };
  const treffer = liste.filter((x, i) => worte.every(w => gemerkt.texte[i].includes(w)));
  const rang = x => (x.sap.toLowerCase().startsWith(worte[0]) ? 0 : x.text.toLowerCase().startsWith(worte[0]) ? 1 : 2);
  return treffer.sort((a, b) => rang(a) - rang(b)).slice(0, n);
}
