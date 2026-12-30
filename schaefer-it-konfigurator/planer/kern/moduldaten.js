/* =====================================================================
   Zusätzliche Daten der Module im Projekt, ohne modell.js zu ändern
   ---------------------------------------------------------------------
   Jedes Modul beschreibt seine Felder in moduldaten/<modul>.js:
     export const RAUM    = { <feld>: { neu: () => Vorgabe, laden: json => geprüfter Wert } }   Felder an jedem Raum
     export const PROJEKT = { <feld>: { neu, laden } }                                         Felder am Projekt
   laden bekommt, was gespeichert war (auch Unsinn oder undefined), und liefert immer einen gültigen Wert. Geändert wird nur über Befehle.
   ===================================================================== */
import * as klima from './moduldaten/klima.js';
import * as strom from './moduldaten/strom.js';
import * as angebot from './moduldaten/angebot.js';
import * as zeigen from './moduldaten/zeigen.js';
import * as plan from './moduldaten/plan.js';
import * as projekt from './moduldaten/projekt.js';
import * as pruefung from './moduldaten/pruefung.js';

const alle = [klima, strom, angebot, zeigen, plan, projekt, pruefung];
export const RAUM_FELDER = Object.assign({}, ...alle.map(m => m.RAUM));
export const PROJEKT_FELDER = Object.assign({}, ...alle.map(m => m.PROJEKT));
export const neueFelder = felder => Object.fromEntries(Object.entries(felder).map(([k, f]) => [k, f.neu()]));
export const ladeFelder = (felder, json) => Object.fromEntries(Object.entries(felder).map(([k, f]) => { try { return [k, f.laden(json?.[k])]; } catch { return [k, f.neu()]; } }));
