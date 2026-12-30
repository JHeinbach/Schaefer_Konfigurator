/* Angebot als Datei: Excel und CSV für SAP */
import { dateiName, herunterladen } from '../ui.js';
import { melden } from '../zustand.js';
import { excel, sapCsv } from './tabellen.js';

export function excelLaden(p, k, mitPreis) {
  try {
    herunterladen(excel(p, k, mitPreis), `${dateiName(`${p.name}-${mitPreis ? 'Angebot' : 'Stueckliste'}`)}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  } catch (e) { console.error(e); melden('Die Excel-Datei ließ sich nicht erzeugen.', { art: 'fehler' }); }
}
export function sapLaden(p, k) {
  const { text, artikel, ohneNummer } = sapCsv(k);
  if (!artikel) { melden('Kein Artikel hat eine Nummer.', { art: 'warnung' }); return; }
  herunterladen(text, `${dateiName(`${p.name}-SAP`)}.csv`, 'text/csv;charset=utf-8');
  if (ohneNummer.length) melden(`${ohneNummer.length} Positionen ohne Nummer fehlen in der Datei. Sie stehen in der Excel-Liste.`, { art: 'warnung', dauer: 8000 });
}
