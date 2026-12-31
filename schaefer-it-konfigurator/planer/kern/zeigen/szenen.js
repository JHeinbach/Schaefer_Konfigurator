/* =====================================================================
   Szenen der Präsentation: Vorschlag aus der Planung und fertige Texte
   ---------------------------------------------------------------------
   vorschlag(p, raum)            → [{ id, art }]   Folge, die zu diesem Raum passt (ohne Kaltgang keine Szene „Kaltgang“ …)
   szenenVon(p, raum, wahl)      → [{ id, art, name, aus, titel, text, zahlen: [Zahl], platz, schrank, kamera, notiz, eigen: { titel, text, zahlen } }]
     wahl: { zahlen: false }     Überschriften und Texte ohne Werte (Kundenansicht ohne Kennzahlen)
           { arten: Set }        nur diese Arten
           { alle: true }        auch ausgeblendete Szenen
   passt(p, raum, art)           gibt es in diesem Raum etwas zu zeigen?
   hauptGang(p, raum)            der gezeigte Gang { laengs, mitte, von, bis, gang (Breite) } in mm oder null
   zeigeSchrank(p, raum, platz)  { platz, reihe, schrank } des gezeigten Racks: gewählt oder das mit den meisten Geräten
   Automatische Texte sagen nur, was in der Planung steht.
   ===================================================================== */
import { gaenge } from '../../../werkzeug/bau/raumplan.js';
import { raumWerte, schrankDaten } from '../bruecke.js';
import { raumKennzahlen } from '../kennzahlen.js';
import { platzName, schrankVon } from '../modell.js';
import { schrankZahlen, zahlText, zahlenVon } from './zahlen.js';

export const ART_NAMEN = {
  start: 'Begrüßung',
  aufbau: 'Aufbau Schritt für Schritt',
  ueberblick: 'Überblick',
  gang: 'Im Gang',
  schrank: 'Rack im Detail',
  luft: 'Luft und Temperatur',
  strom: 'Strom und Kabel',
  grundriss: 'Grundriss',
  rundgang: 'Rundgang zu Fuß',
  zahlen: 'Kennzahlen',
  frei: 'Eigene Ansicht',
};
/** Reihenfolge des Vorschlags. Grundriss und eigene Ansichten kommen nur auf Wunsch dazu */
const FOLGE = ['start', 'aufbau', 'ueberblick', 'gang', 'schrank', 'luft', 'strom', 'rundgang', 'zahlen'];

/** Alle Racks im Raum: [{ reihe, platz, schrank, name }]. Frei stehende (Edge, Mini DC) haben keine Reihe, ihr Platz ist das Objekt */
export const schrankPlaetze = (p, raum) => [
  ...raum.reihen.flatMap(reihe => reihe.plaetze.map(platz => ({ reihe, platz, schrank: schrankVon(p, platz.typ), name: platzName(raum, reihe, platz) }))),
  ...raum.objekte.filter(o => o.art === 'schrank').map(o => ({ reihe: null, platz: o, schrank: schrankVon(p, o.schrank), name: '' })),
].filter(x => x.schrank);

export function hauptGang(p, raum) {
  const w = raumWerte(p, raum);
  const l = gaenge(w.plan, w).filter(g => g.passt);
  return l.sort((a, b) => (b.bis - b.von) - (a.bis - a.von))[0] || null;
}

export function zeigeSchrank(p, raum, platzId = '') {
  const l = schrankPlaetze(p, raum);
  const gewaehlt = l.find(x => x.platz.id === platzId);
  if (gewaehlt) return gewaehlt;
  let best = null;
  let meiste = 0;
  for (const x of l) {
    const n = schrankDaten(p, x.schrank).s.geraete;
    if (n > meiste) {
      best = x;
      meiste = n;
    }
  }
  return best;
}

export function passt(p, raum, art) {
  const k = raumKennzahlen(p, raum);
  if (art === 'gang') return Boolean(hauptGang(p, raum));
  if (art === 'schrank') return Boolean(zeigeSchrank(p, raum));
  if (art === 'luft') return k.kw > 0 && k.kuehlung > 0;
  if (art === 'strom') return raum.reihen.length > 0 && raum.w.verkabelung === 'ja' && (raum.doppelboden > 0 || raum.w.trasse !== 'ohne');
  if (art === 'aufbau' || art === 'rundgang') return raum.reihen.length > 0;
  if (art === 'zahlen') return k.racks > 0;
  return true;
}
export const vorschlag = (p, raum) => FOLGE.filter(art => passt(p, raum, art)).map(art => ({ id: `auto-${art}`, art }));

/** „Raum, Racks, Technik, Kühlung und Kabel“ */
const aufzaehlung = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} und ${l.at(-1)}` : l[0] || '');
/** Schritte des Aufbaus, die es in diesem Raum gibt */
export function aufbauSchritte(p, raum) {
  const k = raumKennzahlen(p, raum);
  const l = [['raum', 'Raum']];
  if (k.racks) l.push(['racks', 'Racks']);
  if (k.geraete) l.push(['technik', 'Technik']);
  if (raum.reihen.some(q => q.plaetze.some(t => t.typ === 'K'))) l.push(['kuehlung', 'Kühlung']);
  if (raum.w.einhausung !== 'ohne' && hauptGang(p, raum)) l.push(['einhausung', 'Einhausung']);
  if (raum.reihen.length && raum.w.verkabelung === 'ja') l.push(['kabel', 'Kabel']);
  return l;
}

const ZAHLEN = {
  start: [],
  aufbau: [],
  ueberblick: ['racks', 'last', 'kuehlung', 'flaeche'],
  gang: ['kuehlung', 'reserve'],
  luft: ['eintritt', 'reserve'],
  strom: ['last', 'pue'],
  grundriss: ['racks', 'flaeche'],
  rundgang: [],
  zahlen: ['racks', 'last', 'kuehlung', 'reserve', 'pue', 'eintritt', 'frei', 'flaeche'],
  frei: [],
};

function worte(p, raum, art, gezeigt, mitZahlen, zahl) {
  const kalt = raum.w.einhausung !== 'ohne' && Boolean(hauptGang(p, raum));
  switch (art) {
    case 'start':
      // Der Kunde kennt den Namen seines Projekts. Der Raum steht nur dabei, wenn es mehrere gibt
      return [p.name || raum.name, `${p.raeume.length > 1 && p.name ? `${raum.name}: ` : ''}${mitZahlen && zahl('racks') ? `${zahl('racks')} auf ${zahl('flaeche')}, geplant` : 'Geplant'} von SCHÄFER WERKE IT-Systems.`];
    case 'aufbau':
      return ['So entsteht der Raum', `${aufzaehlung(aufbauSchritte(p, raum).map(([, name]) => name))}: Schritt für Schritt.`];
    case 'ueberblick':
      return ['Alles auf einen Blick', kalt ? 'Racks, Kühlung und Einhausung bilden eine Einheit.' : schrankPlaetze(p, raum).length ? 'Jedes Rack steht an seinem geplanten Platz.' : masse(raum)];
    case 'gang':
      return kalt
        ? ['Im Kaltgang', 'Dach und Türen halten die kühle Luft im Gang. Sie geht durch die Geräte und nicht daran vorbei.']
        : ['Im Gang', 'Hier arbeitet Ihr Team an den Racks.'];
    case 'schrank':
      return [gezeigt ? [gezeigt.schrank.name, gezeigt.name].filter(Boolean).join(' ') : 'Rack im Detail', 'Jedes Gerät sitzt auf seiner geplanten Höheneinheit.'];
    case 'luft':
      return ['So strömt die Luft', 'Berechnet für genau diesen Raum. Blau ist kühl, Rot ist warm.'];
    case 'strom':
      return ['Strom und Kabel', raum.doppelboden > 0 ? 'Der Boden ist hier durchsichtig: So laufen die Wege zu jedem Rack.' : 'So laufen die Wege zu jedem Rack.'];
    case 'grundriss':
      return ['Grundriss', masse(raum)];
    case 'rundgang':
      return ['Kommen Sie mit', 'Ein Rundgang zu Fuß.'];
    case 'zahlen':
      return ['Die Zahlen', ''];
    default:
      return ['', ''];
  }
}
const masse = raum => `${zahlMeter(raum.breite)} × ${zahlMeter(raum.tiefe)} m, ${zahlMeter(raum.hoehe)} m hoch.`;
const zahlMeter = mm => (mm / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

export function szenenVon(p, raum, { zahlen = true, arten = null, alle = false } = {}) {
  const werte = zahlen ? zahlenVon(p, raum) : [];
  const zahl = id => {
    const z = werte.find(x => x.id === id);
    return !z ? '' : id === 'racks' ? `${zahlText(z)} ${z.name}` : zahlText(z);
  };
  const quelle = raum.zeigen?.szenen || vorschlag(p, raum);
  const l = [];
  for (const s of quelle) {
    const geht = passt(p, raum, s.art);
    if (((s.aus || !geht) && !alle) || (arten && !arten.has(s.art))) continue;
    const gezeigt = s.art === 'schrank' ? zeigeSchrank(p, raum, s.platz) : null;
    const [titel, text] = worte(p, raum, s.art, gezeigt, zahlen, zahl);
    const topf = gezeigt ? (zahlen ? schrankZahlen(p, gezeigt.schrank) : []) : werte;
    const wahl = s.zahlen || (gezeigt ? topf.map(z => z.id) : ZAHLEN[s.art]);
    l.push({
      id: s.id,
      art: s.art,
      name: ART_NAMEN[s.art],
      aus: s.aus === true,
      geht,
      titel: s.titel ?? titel,
      text: s.text ?? text,
      zahlen: wahl.map(id => topf.find(z => z.id === id)).filter(Boolean),
      platz: gezeigt?.platz.id || '',
      schrank: gezeigt?.schrank.id || '',
      kamera: s.kamera || null,
      notiz: s.notiz || '',
      eigen: { titel: s.titel != null, text: s.text != null, zahlen: Array.isArray(s.zahlen) },
      auto: { titel, text },
    });
  }
  return l;
}
