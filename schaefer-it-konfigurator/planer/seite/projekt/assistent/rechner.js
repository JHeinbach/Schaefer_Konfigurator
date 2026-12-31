/* =====================================================================
   Vorschläge zu den Angaben, laufend aktuell
   ---------------------------------------------------------------------
   useVorschlaege(angaben) → { ergebnis, rechnet, fehler }
     ergebnis = letzter Stand aus kern/autoplan.js; er bleibt stehen, bis der neue da ist, damit das Bild nicht flackert
   Es zählt immer nur die neueste Eingabe. Der Arbeiter rechnet eine zu Ende, dann die letzte wartende. Dauert eine alte zu lang, wird er ersetzt.
   ===================================================================== */
import { useEffect, useState } from '../../ui.js';

const GEDULD = 900;           // so lange (ms) darf eine überholte Rechnung noch laufen
const BEHALTEN = 24;
const GROSS_KW = 250;         // ab hier dauern die Alternativen spürbar, die Empfehlung kommt vorab
const GROSS_RACKS = 40;
const gemerkt = new Map();

const merken = (key, ergebnis) => {
  gemerkt.set(key, ergebnis);
  if (gemerkt.size > BEHALTEN) gemerkt.delete(gemerkt.keys().next().value);
};
const istGross = a => (a.kw ? a.kw > GROSS_KW : a.racks > GROSS_RACKS);

function baueRechner(melden) {
  let worker = null;
  let nr = 0;
  let laeuft = null;         // { nr, key, seit }
  let wartet = null;
  let uhr = 0;

  const starten = auftrag => {
    laeuft = { ...auftrag, nr: ++nr, seit: performance.now() };
    worker ||= neuerWorker();
    worker.postMessage({ nr, angaben: auftrag.angaben, erst: istGross(auftrag.angaben) });
  };
  const weiter = () => {
    laeuft = null;
    clearTimeout(uhr);
    const w = wartet;
    wartet = null;
    if (w) starten(w);
  };
  function neuerWorker() {
    const w = new Worker(new URL('./arbeiter.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => {
      if (data.nr !== laeuft?.nr) return;
      const { key, still } = laeuft;
      if (still) {
        if (data.art === 'fertig') merken(key, data.ergebnis);
        if (data.art !== 'erst') weiter();
        return;
      }
      if (data.art === 'erst') {
        if (!wartet) melden({ key, ergebnis: data.ergebnis, rechnet: true });
        return;
      }
      if (data.art === 'fertig') merken(key, data.ergebnis);
      melden({ key, ...(data.art === 'fertig' ? { ergebnis: data.ergebnis, fehler: '' } : { fehler: data.text }), rechnet: Boolean(wartet) });
      weiter();
    };
    w.onerror = e => {
      e.preventDefault?.();
      melden({ fehler: 'Die Planung ließ sich nicht starten.', rechnet: false });
      beenden();
    };
    return w;
  }
  function beenden() {
    clearTimeout(uhr);
    worker?.terminate();
    worker = null;
    laeuft = null;
    wartet = null;
  }
  return {
    beenden,
    /** Der aktuelle Stand ist schon da: was noch läuft, wird nicht mehr gezeigt */
    stillen() {
      wartet = null;
      if (laeuft) laeuft.still = true;
    },
    rechnen(angaben, key) {
      if (!laeuft) return starten({ angaben, key });
      if (laeuft.key === key) {
        wartet = null;
        laeuft.still = false;
        return undefined;
      }
      wartet = { angaben, key };
      clearTimeout(uhr);
      uhr = setTimeout(() => {
        worker?.terminate();
        worker = null;
        weiter();
      }, Math.max(0, GEDULD - (performance.now() - laeuft.seit)));
      return undefined;
    },
  };
}

export function useVorschlaege(angaben) {
  const key = JSON.stringify(angaben);
  const [stand, setze] = useState({ key: '', ergebnis: gemerkt.get(key) || null, rechnet: true, fehler: '' });
  const [rechner] = useState(() => baueRechner(neu => setze(alt => ({ ...alt, ...neu }))));
  useEffect(() => () => rechner.beenden(), []);
  useEffect(() => {
    const da = gemerkt.get(key);
    if (da) {
      rechner.stillen();
      setze({ key, ergebnis: da, rechnet: false, fehler: '' });
    } else {
      setze(alt => ({ ...alt, rechnet: true }));
      rechner.rechnen(angaben, key);
    }
  }, [key]);
  return stand;
}
