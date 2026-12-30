/* =====================================================================
   Was eine Anfrage an den Vertrieb enthält, ohne DOM
   ---------------------------------------------------------------------
   anfrageDaten(p, k) → { positionen: [{ produkt, werte, menge, titel, raum? }], dazu: [Artikel], ohne: [Artikel] }     k = kalkulieren(p, …)
     Räume gehen als Produkt „serverraum“ hinaus: der Server rechnet daraus dieselbe Stückliste. Schränke anderer Bauart und frei stehende Teile
     sind eigene Produkte, gleiche zusammengefasst. dazu = steht in der Stückliste, aber in keiner Position; ohne = in einer Position zu viel
   artikelText(liste) → Zeilen für die Nachricht
   ===================================================================== */
import { abgeleitet, istRack, lesenRaum } from '../../../werkzeug/bau/raumplan.js';
import { freieObjekte, raumWerte, schrankWerteVon } from '../../kern/bruecke.js';
import { schrankVon } from '../../kern/modell.js';
import { bewertung, produkt } from '../../kern/produkte.js';
import { zahl } from '../format.js';

const HOECHSTENS = 12; // Positionen je Anfrage, wie server/anfragen.js
const MENGE = 999;
const texte = werte => Object.fromEntries(Object.entries(werte).filter(([, v]) => ['string', 'number'].includes(typeof v)).map(([k, v]) => [k, String(v)]));

/** Der Raum als Merkmale des Produkts „serverraum“. Es kennt nur IS-1 Racks: Schränke anderer Bauart zählen als Lücke */
function raumPosition(p, raum) {
  const w = raumWerte(p, raum);
  const eigene = t => t === 'K' || (istRack(t) && w.typen[t].produkt === 'is1-rack');
  const plan = lesenRaum(w.plan).map(r => ({ ...r, plaetze: r.plaetze.map(t => (eigene(t) ? t : 'L')) }));
  if (!plan.some(r => r.plaetze.some(eigene))) return null;
  // Steht ein Kaltwassersatz im Raum, ist er eine eigene Position
  const haus = raum.objekte.some(o => o.art === 'produkt' && o.produkt === 'kaltwassersatz') ? { kaltwasser: 'haus' } : {};
  return { produkt: 'serverraum', werte: texte(bewertung('serverraum', { ...texte(w), ...texte(abgeleitet(plan, w)), ...haus, typen: '' }).values), menge: 1, titel: raum.name, raum };
}

export function anfrageDaten(p, k) {
  const raeume = [];
  const einzeln = new Map();
  const dazu = (id, werte, titel) => {
    if (!produkt(id)) return;
    const voll = texte(bewertung(id, werte).values);
    const key = `${id}|${JSON.stringify(voll)}`;
    const x = einzeln.get(key) || { produkt: id, werte: voll, menge: 0, titel };
    x.menge++;
    einzeln.set(key, x);
  };
  const alternativ = new Set(k.alternativen.map(x => x.raum.id));
  for (const raum of k.raeume) {
    if (alternativ.has(raum.id)) continue;
    const alsRaum = raumPosition(p, raum);
    if (alsRaum) raeume.push(alsRaum);
    for (const t of raum.reihen.flatMap(q => q.plaetze)) {
      const s = schrankVon(p, t.typ);
      if (s && s.produkt !== 'is1-rack') dazu(s.produkt, schrankWerteVon(p, s), s.name);
    }
    for (const o of freieObjekte(p, raum)) dazu(o.produkt, o.schrank ? schrankWerteVon(p, o.schrank) : o.werte, o.name);
  }
  const alle = [...raeume, ...einzeln.values()].map(x => ({ ...x, menge: Math.min(MENGE, x.menge) }));
  const positionen = alle.slice(0, HOECHSTENS);

  const unterschied = new Map();
  const zaehlen = (key, x, n) => { const y = unterschied.get(key) || { sap: x.sap, text: x.text, einheit: x.einheit || 'Stück', status: x.status || 'dabei', menge: 0 }; y.menge += n; unterschied.set(key, y); };
  for (const g of k.gruppen) for (const z of g.zeilen) if (z.sap || z.frei) zaehlen(z.sap || z.key, z, z.menge);
  for (const x of positionen) for (const b of bewertung(x.produkt, x.werte).bom.lines) if (b.sap) zaehlen(b.sap, b, -b.qty * x.menge);
  const l = [...unterschied.values()];
  return {
    positionen,
    dazu: [...l.filter(x => x.menge > 0), ...alle.slice(HOECHSTENS).map(x => ({ sap: '', text: x.titel, menge: x.menge, einheit: 'Stück', status: 'dabei' }))],
    ohne: l.filter(x => x.menge < 0).map(x => ({ ...x, menge: -x.menge })),
  };
}

export const artikelText = liste => liste.map(x => `${zahl(x.menge, Number.isInteger(x.menge) ? 0 : 2)} ${x.einheit} ${x.text}${x.sap ? ` (${x.sap})` : ''}${x.status === 'optional' ? ', optional' : x.status === 'bauseits' ? ', stellt der Kunde' : ''}`).join('\n');
