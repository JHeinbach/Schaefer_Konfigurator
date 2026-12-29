/* 3D-Baugruppe eines ganzen Raums: Reihen mit Technik (werkzeug/bau/raum.js) und alles, was frei steht. Für Ansicht, STEP, DXF und GLB */
import { raumBauen } from '../../werkzeug/bau/raum.js';
import { einbetten } from '../../werkzeug/bau/planbar.js';
import { planbar } from '../../werkzeug/bau/planbar.js';
import { freieObjekte, raumWerte, schrankWerteVon } from './bruecke.js';

/** ansicht wie in raumWerte(); frei = false lässt freie Objekte weg (sie werden dann einzeln gezeichnet, z. B. beim Ziehen) */
export function raumModell(p, raum, ansicht = {}, { frei = true } = {}) {
  const b = raumBauen(raumWerte(p, raum, ansicht)); b.name = raum.name;
  if (!frei) return b;
  const ziel = b.gruppe('Freie Objekte', [0, 0, 0]);
  for (const o of freieObjekte(p, raum)) einbetten(b, o.produkt, o.werte, { pos: hoeheVon(raum, o), dreh: o.objekt.dreh, in: ziel, tueren: ansicht.ansicht === 'ohne' ? null : ansicht.ansicht === 'auf' ? 1 : 0 });
  return b;
}
/** Ein einzelner Schrank mit Bestückung in voller Genauigkeit. tueren: 'zu' | 'auf' | 'ohne' */
export const schrankModell = (p, s, tueren = 'auf') => planbar(s.produkt).bauen({ ...schrankWerteVon(p, s), verkabelung: 'ja' }, { grob: false, tueren: { zu: 0, auf: 1 }[tueren] ?? null });
/** Standort in mm: auf dem Doppelboden, Wandgehäuse in ihrer Höhe (Vorgabe 1.200 mm Unterkante) */
export const hoeheVon = (raum, o) => [o.objekt.x, raum.doppelboden + (o.objekt.y ?? (o.eintrag.aufstellung === 'wand' ? 1200 : 0)), o.objekt.z];
