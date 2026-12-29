/* =====================================================================
   Planbar: alles, was der Planer (planer/) in einen Raum oder in eine Reihe stellen kann – ein Eintrag je Produkt
   ---------------------------------------------------------------------
   Die Einträge stehen nach Sachgebiet in planbar/*.js. v sind immer die fertigen Merkmale des Produkts (engine.evaluate(def, …).values),
   bei bestückbaren Schränken zusätzlich bestueckung („12sa.14sb“, belegung.js). Ein Eintrag:
     name        Anzeigename                       gruppe      'schrank' | 'wand' | 'loesung' | 'kuehlung' | 'wasser' | 'einhausung' | 'zubehoer'
     aufstellung 'boden' | 'wand' | 'aussen' | 'rack' (rack = steht nie frei, nur in oder an einem Schrank)
     reihe       true = darf als Platz in einer IS-1-Reihe stehen (gleiche Breite, Front und Rückseite wie IS-1)
     masse(v)    { breite, hoehe, tiefe } in mm, Grundfläche mittig um den Nullpunkt
     felder(v)   Höheneinheiten je Abteil von unten, [] = nicht bestückbar · einheit 44.45 oder 48 mm · weite 19 oder 21 Zoll
     vorbelegt(v)  fest belegte Höheneinheiten [{ he, hoehe, name }], z. B. USV und Verteiler im Micro DC
     platzTiefe(v) größte Einbautiefe ab der vorderen Ebene in mm
     ohne(v)     SCHÄFER-Einbauten, die hier nicht gehen: { Kennung: Grund }
     traglast(v) statisch in kg oder null, wenn nicht veröffentlicht · leergewicht(v) in kg oder null
     luft(v)     freier Querschnitt 0–1 der Flächen: { vorn, hinten, seiten, oben, unten }, getrennt = kalt und warm im Schrank getrennt (für die Simulation)
     kuehlung(v) null oder { kw, art: 'wasser' | 'dx' | 'aktiv' | 'luft', m3hLuft, m3hWasser, watt, wo: 'raum' | 'rack', beleg }
     strom(v)    null oder { watt, kw, phasen, ampere, wege }: eigener Verbrauch und Einspeisung, falls das Gerät eine hat
     bauen(v, { grob, tueren })  → Bau (kern.js). grob = Fernansicht, tueren = 0 zu bis 1 auf, null = ohne Türen
   planbar(id) liefert den Eintrag mit Vorgaben für alles, was fehlt. einbetten() stellt ein ganzes Produkt als Baustein in einen anderen Bau.
   ===================================================================== */
import { IS1 } from './planbar/is1.js';
import { SCHRAENKE } from './planbar/schraenke.js';
import { OCP } from './planbar/ocp.js';
import { EDGE } from './planbar/edge.js';
import { KUEHLUNG } from './planbar/kuehlung.js';
import { ZUBEHOER } from './planbar/zubehoer.js';

const VORGABE = { gruppe: 'zubehoer', aufstellung: 'boden', reihe: false, einheit: 44.45, weite: 19, felder: () => [], vorbelegt: () => [], ohne: () => ({}), platzTiefe: () => 0, traglast: () => null, leergewicht: () => null, luft: () => ({ vorn: 0, hinten: 0, seiten: 0, oben: 0, unten: 0, getrennt: false }), kuehlung: () => null, strom: () => null };
export const PLANBAR = Object.fromEntries(Object.entries({ ...IS1, ...SCHRAENKE, ...OCP, ...EDGE, ...KUEHLUNG, ...ZUBEHOER }).map(([id, e]) => [id, { ...VORGABE, ...e, id }]));
export const planbar = id => PLANBAR[id] || null;
/** Bestückbare Schränke (Rack-Editor) */
export const SCHRANKARTEN = Object.values(PLANBAR).filter(e => ['schrank', 'wand', 'loesung'].includes(e.gruppe));

/** Ein ganzes Produkt als Baustein (Geometrie entsteht je Schlüssel nur einmal). Rückgabe: { masse, hinweise } */
export function einbetten(b, id, v, { pos = [0, 0, 0], dreh = 0, in: ziel = b.wurzel, grob = true, tueren = 0 } = {}) {
  const e = PLANBAR[id]; if (!e) throw new Error(`Unbekanntes Produkt: ${id}`);
  return b.baustein(`produkt|${id}|${grob ? 1 : 0}|${tueren}|${JSON.stringify(v)}`, e.name, (g, bau) => { const q = e.bauen(v, { grob: bau.fern, tueren }); g.kinder.push(...q.wurzel.kinder); g.teile.push(...q.wurzel.teile); if (q.innen) g.innen = q.innen; return { masse: q.masse, hinweise: q.hinweise }; }, { pos, dreh: [0, dreh, 0], in: ziel, grob });
}
