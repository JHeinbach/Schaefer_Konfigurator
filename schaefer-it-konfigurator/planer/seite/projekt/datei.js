/* =====================================================================
   Projektdatei .itplan (JSON): sichern, öffnen, hineinziehen
   ---------------------------------------------------------------------
   alsDatei(projekt)          Datei anbieten
   dateiLesen(datei)          → geprüftes Projekt, wirft mit einem Satz für den Anwender
   dateiOeffnen(datei?)       wählen (ohne Angabe) und öffnen; gibt es das Projekt schon, entscheidet der Anwender
   hineinziehen()             einmal beim Start: .itplan auf das Fenster ziehen
   ===================================================================== */
import { dateiName, dateiWaehlen, herunterladen } from '../ui.js';
import { melden, projektErsetzen, projektOeffnen, setzen, z } from '../zustand.js';
import { laden } from '../../kern/modell.js';
import * as speicher from './speicher.js';
import { entscheiden } from './entscheidung.js';

export const ENDUNG = '.itplan';
const ARTEN = '.itplan,.json,application/json';
/** So viel nimmt auch der Server an */
const GROSS = 4 * 1024 * 1024;

export function alsDatei(projekt) {
  herunterladen(JSON.stringify({ programm: 'SCHÄFER IT-Planer', ...projekt }), dateiName(projekt.name) + ENDUNG, 'application/json');
}

export async function dateiLesen(datei) {
  if (datei.size > GROSS * 2) throw new Error('Die Datei ist zu groß für ein Projekt des IT-Planers.');
  let p;
  try {
    p = laden(await datei.text());
  } catch (e) {
    throw e instanceof SyntaxError ? new Error('Das ist keine Projektdatei des IT-Planers.') : e;
  }
  return p;
}

export async function dateiOeffnen(datei) {
  const f = datei || (await dateiWaehlen(ARTEN));
  if (!f) return;
  try {
    const p = await dateiLesen(f);
    const da = await speicher.holen(p.id);
    speicher.verpasstVergessen();
    if (!da) {
      projektOeffnen(p, { modul: 'projekt' });
      return;
    }
    const gleich = da.geaendert === p.geaendert;
    const weg = gleich ? 'da' : await entscheiden({
      titel: 'Dieses Projekt gibt es schon',
      text: `„${da.name}“ liegt bereits in Ihrer Liste.`,
      wege: [
        { wert: 'neu', symbol: 'kopieren', titel: 'Datei als eigenes Projekt öffnen', text: 'Beide bleiben erhalten.' },
        { wert: 'stand', symbol: 'hochladen', titel: 'Stand aus der Datei übernehmen', text: 'Lässt sich rückgängig machen.' },
        { wert: 'da', symbol: 'projekt', titel: 'Vorhandenes öffnen', text: 'Die Datei nicht benutzen.' },
      ],
    });
    if (weg === 'neu') projektOeffnen(speicher.alsNeues(p, `${p.name} (Datei)`.slice(0, 120)), { modul: 'projekt' });
    if (weg === 'da' || weg === 'stand') projektOeffnen(da, { modul: 'projekt' });
    if (weg === 'stand') projektErsetzen({ ...p, geaendert: new Date().toISOString() }, 'Stand aus Datei');
  } catch (e) {
    melden(e.message, { art: 'fehler' });
  }
}

const istProjekt = f => /\.(itplan|json)$/i.test(f?.name || '');
const mitDatei = e => e.dataTransfer?.types.includes('Files');

export function hineinziehen(uebernehmen) {
  let tief = 0;
  const zeigen = an => setzen({ zieht: an });
  addEventListener('dragenter', e => {
    if (!mitDatei(e) || !z.bereit) return;
    tief++;
    if (!z.projekt) zeigen(true);
  });
  addEventListener('dragleave', e => {
    if (!mitDatei(e)) return;
    tief = Math.max(0, tief - 1);
    if (!tief) zeigen(false);
  });
  addEventListener('dragover', e => {
    if (mitDatei(e)) e.preventDefault();
  });
  // Vor den Modulen: der Grundriss nimmt selbst Dateien an (Pläne des Kunden), eine Projektdatei gehört aber hierher
  addEventListener('drop', e => {
    tief = 0;
    zeigen(false);
    const f = mitDatei(e) && [...e.dataTransfer.files].find(istProjekt);
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    if (z.projekt) uebernehmen(f);
    else dateiOeffnen(f);
  }, true);
  addEventListener('drop', e => {
    if (!mitDatei(e) || e.defaultPrevented) return;
    // Sonst würde der Browser die Datei anstelle des Planers öffnen
    e.preventDefault();
    if (!z.projekt) melden(`Bitte eine Projektdatei mit der Endung ${ENDUNG} benutzen.`, { art: 'fehler' });
  });
}
