/* =====================================================================
   Simulation: startet, wechselt und beendet die Rechnungen passend zum Lastfall
   ---------------------------------------------------------------------
   useSimulation(l)   hält k.auftrag (Dauerzustand), k.vergleich (anderer Lastfall) und k.verlauf (Ausfall) aktuell → { geht, weiter() }
   useBild(l, geht)   was gerade zu zeigen ist, oder null:
                      { aufgabe, raster, linien, racks [{ id, max }], auswertung, skala, skalaT, vergleich, nurFeld, alt }
                      alt = gehört noch zur vorigen Einstellung, die neue Rechnung läuft
   bildBei(bilder, t) Zwischenbild beim Ausfall, zwischen zwei gerechneten Bildern gemischt
   Nach einer Änderung wartet die Rechnung kurz, damit beim Ziehen eines Reglers nicht jede Stellung gerechnet wird.
   ===================================================================== */
import { aufgabe, kennung } from '../../kern/luft/aufgabe.js';
import { ergebnisMerken } from '../../kern/luft/index.js';
import { schnellRechnen } from '../../kern/luft/schnell.js';
import { useEffect, useMemo, useRef, useState } from '../ui.js';
import { skala } from './farben.js';
import { bildBei } from './zeitbild.js';
import { kSetzen, sauber, tSetzen, useT } from './lage.js';
import { abbrechen, auftrag, useAuftrag, verlaufAuftrag } from './rechner.js';

const WARTEN_MS = 450;
const laeuftOderFertig = x => x && (x.status === 'laeuft' || x.status === 'fertig');

/** Ergebnis der Planung für die anderen Module merken, auch wenn inzwischen ein anderes Modul offen ist */
function merken(x, raumId) {
  let letzter = null;
  const pruefen = () => {
    const s = x.stand;
    if (s && s !== letzter) {
      letzter = s;
      ergebnisMerken(raumId, { kennung: x.schluessel, stufe: s.stufe, zeit: Date.now(), ...s.auswertung, fehler: s.fehler, zellen: s.zellen, ms: s.ms });
    }
    if (x.status !== 'laeuft') x.hoerer.delete(pruefen);
  };
  x.hoerer.add(pruefen);
  pruefen();
}

/** Lastfall, mit dem verglichen wird: { a, nr, geht } oder null */
function useVergleich({ projekt, raum, ansicht, nr }) {
  const id = ansicht.mitVergleich[raum.id] || '';
  return useMemo(() => {
    const fall = id === 'planung' ? {} : raum.klima?.faelle.find(f => f.id === id)?.fall;
    if (!id || !fall) return null;
    const a = aufgabe(projekt, raum, sauber(fall));
    const schluessel = kennung(a);
    return schluessel === nr ? null : { a, nr: schluessel, geht: a.racks.length > 0 && !a.fehler && schnellRechnen(a).dauer };
  }, [id, raum, projekt.schraenke, projekt.geraete, projekt.annahmen, nr]);
}

export function useSimulation(l) {
  const { a, s, nr, raum, fall, k } = l;
  const [versuch, setzeVersuch] = useState(0);
  const geht = a.racks.length > 0 && !a.fehler && s.dauer;
  const vergleich = useVergleich(l);

  // Anderer Raum: alles von vorn
  useEffect(() => {
    if (k.raumId === raum.id) return;
    abbrechen(k.auftrag);
    abbrechen(k.vergleich);
    abbrechen(k.verlauf?.auftrag);
    tSetzen(0);
    kSetzen({ auftrag: null, verlauf: null, ausfall: null, vergleich: null, spielt: false, raumId: raum.id });
  }, [raum.id]);

  useEffect(() => {
    if (!geht) {
      abbrechen(k.auftrag);
      if (k.auftrag) kSetzen({ auftrag: null });
      return undefined;
    }
    if (k.auftrag?.schluessel === nr && laeuftOderFertig(k.auftrag)) return undefined;
    const start = setTimeout(() => {
      if (k.auftrag?.schluessel !== nr) abbrechen(k.auftrag);
      const x = auftrag(a);
      if (!Object.keys(fall).length) merken(x, raum.id);
      kSetzen({ auftrag: x });
    }, k.auftrag && k.auftrag.schluessel !== nr ? WARTEN_MS : 0);
    return () => clearTimeout(start);
  }, [nr, geht, versuch, raum.id]);

  useEffect(() => {
    if (!vergleich?.geht) {
      if (k.vergleich && k.vergleich !== k.auftrag) abbrechen(k.vergleich);
      if (k.vergleich) kSetzen({ vergleich: null });
      return;
    }
    kSetzen({ vergleich: auftrag(vergleich.a) });
  }, [vergleich?.nr, vergleich?.geht]);

  // Ausfall: gibt es den Kühler nicht mehr, endet er
  useEffect(() => {
    if (k.ausfall?.art !== 'kuehler') return;
    const da = new Set([...a.kuehler, ...a.umluft, ...a.racks.map(q => q.rueck).filter(Boolean)].map(q => q.id));
    const ids = k.ausfall.ids.filter(id => da.has(id));
    if (ids.length === k.ausfall.ids.length) return;
    abbrechen(k.verlauf?.auftrag);
    kSetzen({ ausfall: ids.length ? { art: 'kuehler', ids } : null, verlauf: null });
  }, [nr]);
  const ausfallText = k.ausfall && JSON.stringify(k.ausfall);
  useEffect(() => {
    if (!k.ausfall || (k.verlauf?.nr === nr && k.verlauf.ausfall === ausfallText)) return undefined;
    const start = setTimeout(() => {
      abbrechen(k.verlauf?.auftrag);
      tSetzen(0);
      kSetzen({ verlauf: { auftrag: verlaufAuftrag(a, k.ausfall), raumId: raum.id, nr, ausfall: ausfallText }, spielt: true });
    }, k.verlauf ? WARTEN_MS : 0);
    return () => clearTimeout(start);
  }, [nr, ausfallText, raum.id]);

  return { geht, weiter: () => setzeVersuch(n => n + 1) };
}

/** Lage der Schränke und des Raums: solange sie gleich bleibt, darf das alte Bild stehen bleiben */
const aufbau = a => JSON.stringify([a.raum, a.racks.map(q => [q.id, q.x, q.z, q.r, q.h])]);
const AUSFALL_BIS = 50;

export function useBild(l, geht) {
  const { a, nr, ansicht, k, raum, verlaufZeigt } = l;
  const x = useAuftrag(k.auftrag);
  const y = useAuftrag(k.vergleich);
  const v = useAuftrag(verlaufZeigt ? k.verlauf.auftrag : null);
  const t = useT();
  const letztes = useRef(null);
  const letzteBahnen = useRef(null);

  // Ausfall im Zeitverlauf
  const bilder = verlaufZeigt ? v.bilder : null;
  const verlaufBild = useMemo(() => {
    if (!bilder?.length) return null;
    const b = bildBei(bilder, t);
    const gleich = letzteBahnen.current === b.linien;
    letzteBahnen.current = b.linien;
    const s = art => skala(art, a, { racks: [], raum: { max: AUSFALL_BIS } });
    return { art: 'verlauf', aufgabe: v.aufgabe, raster: b.raster, linien: b.linien, racks: b.racks, auswertung: null, skala: s(ansicht.feld), skalaT: s('T'), vergleich: null, nurFeld: gleich, alt: false };
  }, [bilder, bilder?.length, t, ansicht.feld]);

  // Dauerzustand, auf Wunsch als Unterschied zu einem anderen Lastfall
  const stand = geht && x?.stand;
  const anderer = stand && y?.stand?.stufe === stand.stufe && y.stand.raster.T.length === stand.raster.T.length ? y.stand : null;
  const dauerBild = useMemo(() => {
    if (!stand) return null;
    letzteBahnen.current = null;
    const w = stand.auswertung;
    const skalaT = skala('T', x.aufgabe, w);
    let vergleich = null;
    let farben = ansicht.feld === 'v' ? skala('v') : skalaT;
    if (anderer && ansicht.feld === 'T') {
      const [T, U] = [stand.raster.T, anderer.raster.T];
      vergleich = new Float32Array(T.length);
      let weit = 0;
      for (let i = 0; i < T.length; i++) {
        vergleich[i] = T[i] - U[i];
        if (stand.raster.maske[i]) weit = Math.max(weit, Math.abs(vergleich[i]));
      }
      farben = skala('d', x.aufgabe, Math.min(12, Math.max(0.5, weit * 0.7)));
    }
    return { art: 'dauer', schluessel: x.schluessel, aufgabe: x.aufgabe, raster: stand.raster, linien: stand.linien, racks: w.racks, auswertung: w, skala: farben, skalaT, vergleich, nurFeld: false, aufbau: aufbau(x.aufgabe) };
  }, [stand, anderer, ansicht.feld]);

  if (dauerBild) letztes.current = dauerBild;
  const b = geht ? letztes.current : null;
  const passt = useMemo(() => b?.art === 'dauer' && b.aufbau === aufbau(a), [b, a]);
  const alt = Boolean(b) && b.schluessel !== nr;
  const dauer = useMemo(() => (passt ? { ...b, alt } : null), [b, passt, alt, raum.id]);
  return (verlaufZeigt && verlaufBild) || dauer;
}
