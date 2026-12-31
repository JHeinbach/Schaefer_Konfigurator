/* =====================================================================
   Gemeinsamer Stand der Seite „Zeigen“
   ---------------------------------------------------------------------
   useZeigen()                 { weg: 'praesentieren' | 'teilen' | 'laden', szene } und setzen(patch)
   useSzene()                  { projekt, raum, szenen, szene }: alle Szenen des Raums, auch übersprungene, und die gewählte
   starten({ ab, messe, vortrag })   Präsentation öffnen (aus einem Klick heraus)
   useLaeuft()                 true, solange die Präsentation offen ist: dann gehört ihr das 3D-Bild
   useFreigaben(id)            { liste, laedt, fehler, laden() } der Kundenlinks, für Seite und linke Spalte gemeinsam
   ===================================================================== */
import { useEffect, useMemo, useState } from '../ui.js';
import { api } from '../api.js';
import { ansichtSetzen, melden, raumJetzt, useAnsicht, useProjekt, useRaum, useZ, z } from '../zustand.js';
import { ohneInternes } from '../../kern/moduldaten/angebot.js';
import { szenenVon } from '../../kern/zeigen/szenen.js';
import { praesentieren } from './praesentation.js';

const VORGABEN = { weg: 'praesentieren', szene: '' };
export function useZeigen() {
  const [a, setzen] = useAnsicht('zeigen', VORGABEN);
  return { ...a, setzen };
}

export function useSzene() {
  const projekt = useProjekt();
  const raum = useRaum();
  const { szene: id } = useZeigen();
  const szenen = useMemo(() => (raum ? szenenVon(projekt, raum, { alle: true }) : []), [projekt, raum]);
  return { projekt, raum, szenen, szene: szenen.find(s => s.id === id) || szenen[0] || null };
}

/* ---------- Kleiner Speicher mit Zuhörern ---------- */
function speicher(wert) {
  const hoerer = new Set();
  return {
    lesen: () => wert,
    setzen(neu) {
      wert = neu;
      for (const f of hoerer) f(neu);
    },
    use() {
      const [w, setze] = useState(wert);
      useEffect(() => {
        setze(wert);
        hoerer.add(setze);
        return () => hoerer.delete(setze);
      }, []);
      return w;
    },
  };
}

/* ---------- Präsentation ---------- */
const laeuft = speicher(false);
export const useLaeuft = () => laeuft.use();
export function starten({ ab = null, messe = false, vortrag = false } = {}) {
  if (laeuft.lesen()) return;
  if (!z.projekt) return;
  const projekt = ohneInternes(z.projekt);
  const raum = raumJetzt();
  const szenen = raum ? szenenVon(projekt, raum) : [];
  if (!szenen.length) {
    melden('Alle Szenen sind ausgeblendet. Bitte mindestens eine einblenden.', { art: 'fehler' });
    return;
  }
  laeuft.setzen(true);
  praesentieren({
    projekt,
    raum,
    szenen,
    start: Math.max(0, szenen.findIndex(s => s.id === ab)),
    takt: raum.zeigen.takt,
    messe,
    vortrag,
    ende(szene) {
      laeuft.setzen(false);
      if (szene) ansichtSetzen('zeigen', { szene: szene.id });
    },
  });
}

/* ---------- Kundenlinks ---------- */
const links = speicher({ id: '', liste: null, laedt: false, fehler: null });
export async function linksLaden(id) {
  if (links.lesen().id !== id) links.setzen({ id, liste: null, laedt: true, fehler: null });
  else links.setzen({ ...links.lesen(), laedt: true, fehler: null });
  try {
    const { freigaben } = await api(`/planer/projekte/${id}/freigaben`);
    if (links.lesen().id === id) links.setzen({ id, liste: freigaben, laedt: false, fehler: null });
  } catch (e) {
    if (links.lesen().id !== id) return;
    // Noch nie auf dem Server gesichert: dann gibt es auch noch keine Links
    const keine = e.code === 'projekt_fehlt';
    links.setzen({ id, liste: keine ? [] : links.lesen().liste, laedt: false, fehler: keine ? null : e });
  }
}
export const linkErsetzen = (id, neu) => {
  const s = links.lesen();
  if (!s.liste) return;
  links.setzen({ ...s, liste: neu ? (s.liste.some(f => f.id === id) ? s.liste.map(f => (f.id === id ? neu : f)) : [neu, ...s.liste]) : s.liste.filter(f => f.id !== id) });
};
export function useFreigaben(id) {
  const konto = useZ(s => s.konto);
  const stand = links.use();
  useEffect(() => {
    if (!konto || !id) return undefined;
    linksLaden(id);
    const wieder = () => linksLaden(id);
    addEventListener('focus', wieder);
    return () => removeEventListener('focus', wieder);
  }, [konto?.id, id]);
  return { konto, ...(stand.id === id && konto ? stand : { liste: null, laedt: Boolean(konto), fehler: null }), laden: () => linksLaden(id) };
}
