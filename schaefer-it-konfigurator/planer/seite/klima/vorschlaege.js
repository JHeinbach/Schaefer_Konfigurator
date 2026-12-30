/* =====================================================================
   Vorschläge: was den Raum kühler oder sparsamer macht, mit geschätzter Wirkung aus der Schnellrechnung
   ---------------------------------------------------------------------
   vorschlaege(projekt, raum, fall, s) → [{ id, titel, text, vorher, nachher (°C), probe: Lastfall | null, tun: [{ name, args }] | null }]
   probe ändert nur den Lastfall („Ausprobieren“), tun ändert die Planung („Übernehmen“).
   ===================================================================== */
import { ausfuehren } from '../../kern/befehle.js';
import { aufgabe } from '../../kern/luft/aufgabe.js';
import { EMPFOHLEN } from '../../kern/luft/annahmen.js';
import { lastVerteilen } from '../../kern/luft/verteilen.js';
import { schnellRechnen } from '../../kern/luft/schnell.js';
import { raumVon } from '../../kern/modell.js';
import { zahl } from '../format.js';

const WIRKUNG = 0.8;

export function vorschlaege(projekt, raum, fall, s) {
  if (!s.racks.length) return [];
  const l = [];
  const jetzt = s.dauer ? s.raum.max : Infinity;
  const mitFall = patch => schnellRechnen(aufgabe(projekt, raum, { ...fall, ...patch }));
  const nachBefehl = (name, args) => {
    try {
      const r = ausfuehren(projekt, name, args);
      return { e: schnellRechnen(aufgabe(r.projekt, raumVon(r.projekt, raum.id), fall)), wert: r.wert };
    } catch {
      return null;
    }
  };
  const dazu = (v, e) => {
    if (!e) return;
    const nachher = e.dauer ? e.raum.max : null;
    if (nachher === null || !(jetzt - nachher >= WIRKUNG)) return;
    l.push({ ...v, vorher: s.dauer ? jetzt : null, nachher });
  };
  const einhausung = fall.einhausung ?? raum.w.einhausung;
  if (einhausung === 'ohne') {
    const e = aufgabe(projekt, raum, { ...fall, einhausung: 'kalt' });
    if (e.gaenge.length) dazu({ id: 'einhausung', titel: 'Kaltgang einhausen', text: 'Dach und Türen trennen kalte und warme Luft.', probe: { einhausung: 'kalt' }, tun: [{ name: 'klima.uebernehmen', args: { raum: raum.id, einhausung: 'kalt' } }] }, schnellRechnen(e));
  }
  dazu({ id: 'blenden', titel: 'Blindblenden und Schottung setzen', text: 'Schließt offene Höheneinheiten, damit keine Abluft nach vorn strömt.', probe: { schottung: 'ja' }, tun: [{ name: 'klima.uebernehmen', args: { raum: raum.id, schottung: 'ja' } }] }, mitFall({ schottung: 'ja' }));
  if (raum.reihen.length) {
    const r = nachBefehl('kuehler.ergaenzen', { raum: raum.id });
    dazu({ id: 'kuehler', titel: 'Kühler ergänzen', text: 'Setzt so viele SideCooler in die Reihen, wie die Last braucht.', probe: null, tun: [{ name: 'kuehler.ergaenzen', args: { raum: raum.id } }] }, r?.e);
  }
  if ((fall.luefter ?? raum.klima?.luefter ?? 0) < 100 && raum.reihen.some(q => q.plaetze.some(t => t.typ === 'K'))) dazu({ id: 'luefter', titel: 'Kühler auf volle Drehzahl', text: 'Mehr Kaltluft als die Geräte ansaugen. Kostet Strom und ist lauter.', probe: { luefter: 100 }, tun: [{ name: 'klima.uebernehmen', args: { raum: raum.id, luefter: 100 } }] }, mitFall({ luefter: 100 }));
  if (raum.reihen.some(q => q.plaetze.some(t => t.typ === 'K')) && lastVerteilen(projekt, raum).tausch > 0) {
    const r = nachBefehl('klima.last.verteilen', { raum: raum.id });
    dazu({ id: 'last', titel: 'Starke Schränke neben die Kühler', text: 'Tauscht Plätze gleich großer Schränke.', probe: null, tun: [{ name: 'klima.last.verteilen', args: { raum: raum.id } }] }, r?.e);
  }
  l.sort((x, y) => x.nachher - y.nachher);
  // Alles kühl genug: Zuluft darf wärmer werden, das spart Strom für die Kälte
  const zuluft = s.raum.zuluft;
  if (s.dauer && jetzt < EMPFOHLEN[1] - 1.5) {
    const neu = Math.min(EMPFOHLEN[1] - 1, Math.floor(zuluft + EMPFOHLEN[1] - 0.5 - jetzt));
    const e = neu > zuluft ? mitFall({ zuluft: neu }) : null;
    if (e?.dauer && e.raum.max <= EMPFOHLEN[1]) l.push({ id: 'zuluft', titel: `Zuluft auf ${zahl(neu)} °C anheben`, text: 'Bleibt im empfohlenen Bereich und spart Strom bei der Kälte.', vorher: jetzt, nachher: e.raum.max, probe: { zuluft: neu }, tun: [{ name: 'klima.uebernehmen', args: { raum: raum.id, zuluft: neu } }], sparen: true });
  }
  return l.slice(0, 4);
}
