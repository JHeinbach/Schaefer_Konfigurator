/* =====================================================================
   Arbeiter: rechnet die Simulation in einem eigenen Thread (Web Worker). Abbruch: der Aufrufer beendet den Worker
   ---------------------------------------------------------------------
   Auftrag   { nr, art: 'rechnen', aufgabe, stufen }  oder  { nr, art: 'verlauf', aufgabe, ausfall, dauer }
   Antworten { nr, art: 'weg', anteil, stufe }  ·  { nr, art: 'stand', stufe, fertig, auswertung, raster, linien, fehler, … }
             { nr, art: 'bild', t, racks, raster, linien | null }  ·  { nr, art: 'ende', zeiten, kritisch, … }  ·  { nr, art: 'fehler', text }
   ===================================================================== */
import { auswerten } from './auswertung.js';
import { linien, raster } from './feld.js';
import { stationaer, verlauf } from './lauf.js';

const senden = (nachricht, inhalt = []) => self.postMessage(nachricht, inhalt);

function rechnen({ nr, aufgabe: a, stufen }) {
  for (const e of stationaer(a, { stufen })) {
    if (e.art === 'weg') {
      senden({ ...e, nr });   // e.nr ist die Nummer der Rechenstufe, gebraucht wird die des Auftrags
      continue;
    }
    const r = raster(e.N, e.T, e.fluss);
    const l = linien(e.N, e.T, e.fluss, r);
    senden(
      { nr, art: 'stand', stufe: e.stufe, fertig: e.fertig, auswertung: auswerten(a, e.mess), raster: r, linien: l, fehler: e.fehler, runden: e.runden, ms: e.ms, zellen: e.zellen, h: e.h },
      [r.T.buffer, r.tempo.buffer, r.maske.buffer, ...(l ? [l.ort.buffer, l.zeit.buffer, l.dauer.buffer] : [])],
    );
  }
}
function verlaufen({ nr, aufgabe: a, ausfall, dauer = 600 }) {
  for (const e of verlauf(a, ausfall, { dauer })) {
    if (e.art === 'bild') {
      const r = raster(e.N, e.N.S.T, e.N.S.fluss, { schritt: 0.15, hoechstens: 90000 });
      // Neue Strömungsbahnen einmal am Anfang, nach 20 s und dann jede Minute
      const l = e.t === 0 || e.t === 20 || e.t % 60 === 0 ? linien(e.N, e.N.S.T, e.N.S.fluss, r, { anzahl: 600, punkte: 96 }) : null;
      senden({ nr, art: 'bild', t: e.t, racks: e.racks, raster: r, linien: l }, [r.T.buffer, r.tempo.buffer, r.maske.buffer, ...(l ? [l.ort.buffer, l.zeit.buffer, l.dauer.buffer] : [])]);
    } else senden({ ...e, nr });
  }
}
self.onmessage = ({ data }) => {
  try {
    if (data.art === 'rechnen') rechnen(data);
    else if (data.art === 'verlauf') verlaufen(data);
  } catch (e) {
    senden({ nr: data.nr, art: 'fehler', text: e?.message || String(e) });
  }
};
