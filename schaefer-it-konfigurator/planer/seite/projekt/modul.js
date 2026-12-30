/* =====================================================================
   Modul Projekt: Startseite, Projektübersicht, Speichern, Team, Konto
   ---------------------------------------------------------------------
   Start (start.js) zeigt die Hülle, solange kein Projekt offen ist; Flaeche (uebersicht.js) und Rechts (daten.js) sind der Bereich „Projekt“.
   Die Hülle lädt dieses Modul immer, darum meldet es hier auch die Befehle für ⌘K an und nimmt Dateien an, die man auf das Fenster zieht.
   ===================================================================== */
import { aktion, projektOeffnen, setzen, z } from '../zustand.js';
import { Rechts } from './daten.js';
import { alsDatei, dateiOeffnen, hineinziehen } from './datei.js';
import { abmelden, anmelden } from './konto.js';
import { projektKopieren, projektUmbenennen, raumNeu, raumVariante } from './menues.js';
import { neuesProjektAnlegen } from './neu.js';
import { Start } from './start.js';
import { teilen } from './teilen.js';
import { Uebersicht } from './uebersicht.js';
import { uebernehmenDialog } from './uebernehmen.js';
import { standMerken } from './verlauf.js';

const offen = s => Boolean(s.projekt);
const inProjekt = { gruppe: 'Projekt', wenn: offen };
const AKTIONEN = [
  { id: 'projekt-neu', titel: 'Neues Projekt', symbol: 'plus', gruppe: 'Projekt', worte: 'anlegen beginnen assistent', tun: neuesProjektAnlegen },
  { id: 'projekt-datei', titel: 'Projektdatei öffnen', symbol: 'hochladen', gruppe: 'Projekt', worte: 'itplan laden import', tun: () => dateiOeffnen() },
  { ...inProjekt, id: 'projekt-alle', titel: 'Alle Projekte', symbol: 'kacheln', worte: 'startseite schließen', tun: () => projektOeffnen(null) },
  { ...inProjekt, id: 'projekt-teilen', titel: 'Projekt teilen', symbol: 'teilen', worte: 'team freigeben besitzer', tun: () => teilen(z.projekt.id) },
  { ...inProjekt, id: 'projekt-sichern', titel: 'Als Datei sichern', symbol: 'herunterladen', worte: 'itplan export', tun: () => alsDatei(z.projekt) },
  { ...inProjekt, id: 'projekt-uebernehmen', titel: 'Räume und Schränke übernehmen', symbol: 'hochladen', worte: 'zusammenführen import kopieren', tun: () => uebernehmenDialog() },
  { ...inProjekt, id: 'projekt-vorlagen', titel: 'Schrankvorlagen des Teams', symbol: 'schrank', worte: 'standard rack', tun: () => uebernehmenDialog({ reiter: 'vorlagen' }) },
  { ...inProjekt, id: 'projekt-stand', titel: 'Stand merken', symbol: 'stern', worte: 'version verlauf', tun: standMerken },
  { ...inProjekt, id: 'projekt-kopie', titel: 'Als neues Projekt kopieren', symbol: 'kopieren', tun: projektKopieren },
  { ...inProjekt, id: 'projekt-name', titel: 'Projekt umbenennen', symbol: 'bearbeiten', tun: projektUmbenennen },
  { ...inProjekt, id: 'raum-neu', titel: 'Neuer Raum', symbol: 'plus', gruppe: 'Räume', worte: 'anlegen vorlage', tun: raumNeu },
  { ...inProjekt, id: 'raum-variante', titel: 'Raum als Variante kopieren', symbol: 'vergleich', gruppe: 'Räume', worte: 'vergleichen alternative', wenn: s => offen(s) && Boolean(s.raumId), tun: () => { raumVariante(z.raumId); setzen({ modul: 'raum' }); } },
  { id: 'konto-an', titel: 'Anmelden', symbol: 'person', gruppe: 'Konto', wenn: s => !s.konto, tun: () => anmelden() },
  { id: 'konto-ab', titel: 'Abmelden', symbol: 'person', gruppe: 'Konto', wenn: s => Boolean(s.konto), tun: abmelden },
];
for (const a of AKTIONEN) aktion(a);
hineinziehen(datei => uebernehmenDialog({ datei }));

export default { Flaeche: Uebersicht, Rechts, Start };
