/* =====================================================================
   Stand des Moduls Prüfung für alle drei Spalten
   ---------------------------------------------------------------------
   useLage() → { projekt, raum, ansicht, setze, raeume, alle: [Eintrag], liste (nach Bereich gefiltert), gewaehlt: Eintrag | null }
     Eintrag   = { key, x: Hinweis, raum | null }   null = gilt für das ganze Projekt
   beheben, zurStelle, kenntnisNehmen, wiederOeffnen: Aktionen zu einem Eintrag (auch für den Dialog in der Fußzeile)
   ===================================================================== */
import { RANG, projektPruefen, raumPruefen } from '../../kern/pruefung.js';
import { BEREICH_NAMEN } from './texte.js';
import { eingeben, useMemo } from '../ui.js';
import { gibtEs, setzen, tun, useAnsicht, useProjekt, useRaum, waehlen, z } from '../zustand.js';

const VORGABEN = { umfang: 'raum', bereich: '', hinweis: '' };
/** Reihenfolge der Einträge: Fehler zuerst, zur Kenntnis Genommenes zuletzt */
export const nachDringlichkeit = (a, b) => Number(Boolean(a.x.kenntnis)) - Number(Boolean(b.x.kenntnis)) || RANG[b.x.art] - RANG[a.x.art];

export const eintraege = (projekt, raeume, mitProjekt) => [
  ...raeume.flatMap(raum => raumPruefen(projekt, raum).map(x => ({ key: `${raum.id}:${x.id}`, x, raum }))),
  ...(mitProjekt ? projektPruefen(projekt).map(x => ({ key: `projekt:${x.id}`, x, raum: null })) : []),
];

export function useLage() {
  const projekt = useProjekt();
  const raum = useRaum();
  const [ansicht, setze] = useAnsicht('pruefung', VORGABEN);
  const ganz = ansicht.umfang === 'projekt';
  const alle = useMemo(() => (raum ? eintraege(projekt, ganz ? projekt.raeume : [raum], ganz) : []), [projekt, raum, ganz]);
  if (!raum) return null;
  const bereich = BEREICH_NAMEN[ansicht.bereich] ? ansicht.bereich : '';
  const liste = alle.filter(e => !bereich || e.x.bereich === bereich).sort(nachDringlichkeit);
  const gewaehlt = liste.find(e => e.key === ansicht.hinweis) || liste.find(e => e.x.art !== 'ok') || liste[0] || null;
  return { projekt, raum, ansicht: { ...ansicht, bereich }, setze, ganz, raeume: ganz ? projekt.raeume : [raum], alle, liste, gewaehlt };
}

export const beheben = ({ x }) => tun(x.vorschlag.befehl, x.vorschlag.args);

/** Bezeichnung des Knopfes, der zur Stelle führt; '' = es gibt keine */
export function stelleName({ x, raum }) {
  if (x.ziel?.art === 'schrank') return 'Schrank öffnen';
  if (x.ziel?.art === 'raum' || (raum && x.ziel && gibtEs(z.projekt, x.ziel))) return 'Im Raum zeigen';
  return '';
}
export function zurStelle({ x, raum }) {
  if (x.ziel.art === 'schrank') return setzen({ ...(raum ? { raumId: raum.id } : {}), schrankId: x.ziel.id, modul: 'schrank' });
  setzen({ raumId: x.ziel.art === 'raum' ? x.ziel.id : raum.id, modul: 'raum' });
  return x.ziel.art === 'raum' ? undefined : waehlen({ art: x.ziel.art, id: x.ziel.id });
}

const ort = raum => (raum ? { raum: raum.id } : {});
export async function kenntnisNehmen({ x, raum }) {
  const grund = await eingeben({ titel: 'Zur Kenntnis nehmen', text: `${x.titel}. Der Hinweis zählt dann nicht mehr als offen. Die Begründung steht im Prüfbericht.`, name: 'Begründung', mehrzeilig: true, wert: x.kenntnis?.grund || '', platzhalter: 'Zum Beispiel: mit dem Kunden so abgestimmt' });
  if (grund) tun('pruefung.kenntnis', { ...ort(raum), hinweis: x.id, art: x.art, grund });
}
export const wiederOeffnen = ({ x, raum }) => tun('pruefung.kenntnis.loeschen', { ...ort(raum), hinweis: x.id });
