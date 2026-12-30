/* Gemeinsamer Zustand des Moduls Strom: Raum, gerechnete Versorgung, simulierte Ausfälle, Anzeige */
import { betrieb, stromVon, versorgung } from '../../kern/strom/aufbau.js';
import { useMemo } from '../ui.js';
import { tun, useAnsicht, useProjekt, useRaum, useZ } from '../zustand.js';

const VORGABEN = { reiter: 'versorgung', aus: {}, farbe: 'last', kabel: null, kabelArt: 'alle', kabelSuche: '', kabelListe: true };
export const REITER = [{ wert: 'versorgung', name: 'Versorgung' }, { wert: 'energie', name: 'Energie' }, { wert: 'kabel', name: 'Verkabelung' }];

export function useLage() {
  const projekt = useProjekt();
  const raum = useRaum();
  const [ansicht, setze] = useAnsicht('strom', VORGABEN);
  const auswahl = useZ(s => s.auswahl);
  const v = useMemo(() => (raum ? versorgung(projekt, raum) : null), [projekt, raum]);
  const roh = raum ? ansicht.aus[raum.id] : null;
  const b = useMemo(() => {
    if (!v) return null;
    const bekannt = new Set(['netz', 'hv', ...v.usvWege.map(w => `usv${w}`), ...Object.keys(v.uv), ...v.anschluesse.map(a => a.id)]);
    return betrieb(v, new Set((roh || []).filter(id => bekannt.has(id))));
  }, [v, roh]);
  if (!raum) return null;
  const setzeAus = liste => setze({ aus: { ...ansicht.aus, [raum.id]: liste } });
  return {
    projekt, raum, ansicht, setze, v, b, s: stromVon(raum),
    gewaehlt: auswahl.find(e => e.art === 'platz' || e.art === 'objekt')?.id || null,
    /** Ausfall eines Teils ein- oder ausschalten */
    ausfall: id => setzeAus(b.aus.has(id) ? [...b.aus].filter(x => x !== id) : [...b.aus, id]),
    setzeAus,
    /** Befehl für diesen Raum; aufeinanderfolgende gleiche Änderungen sind ein Schritt beim Zurücknehmen */
    aendern: (name, args) => tun(name, { raum: raum.id, ...args }, { zusammen: `${raum.id}|${Object.keys(args)[0] || ''}` }),
    annahme: (name, wert) => tun('projekt.annahme', { name, wert }, { zusammen: name }),
  };
}
