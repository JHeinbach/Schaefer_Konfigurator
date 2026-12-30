/* =====================================================================
   Leitung und Absicherung vorschlagen: Ib ≤ In ≤ Iz, Spannungsfall
   ---------------------------------------------------------------------
   leitung({ ib, laenge (m), phasen, in, art 'B2' | 'C' | 'E', temperatur, kabel (nebeneinander), cosphi, fallMax }) →
     { ib, in, schutz, mm2, parallel, adern, iz, fall (%), laenge, name, passt, grund }
   Ein Vorschlag für die Planung. Abschaltbedingung, Kurzschluss und Selektivität prüft die Elektrofachkraft.
   ===================================================================== */
import { COSPHI, VOLT } from '../../../werkzeug/bau/auslegung.js';
import { BELASTBARKEIT, KAPPA, NENNSTROEME, QUERSCHNITTE, SPANNUNGSFALL_MAX, faktorHaeufung, faktorTemperatur } from './werte.js';

export const nennstromFuer = ib => NENNSTROEME.find(x => x >= ib - 1e-6) || NENNSTROEME.at(-1);
/** Spannungsfall in % */
export function spannungsfall({ ib, laenge, mm2, parallel = 1, phasen = 3, cosphi = COSPHI }) {
  const a = mm2 * parallel;
  return phasen === 3 ? 100 * Math.sqrt(3) * ib * laenge * cosphi / (KAPPA * a * VOLT * Math.sqrt(3)) : 100 * 2 * ib * laenge * cosphi / (KAPPA * a * VOLT);
}
export const schutzArt = strom => (strom <= 63 ? 'Leitungsschutzschalter C' : 'Sicherung gG');

export function leitung({ ib, laenge, phasen = 3, in: nenn = null, art = 'E', temperatur = 30, kabel = 1, cosphi = COSPHI, fallMax = SPANNUNGSFALL_MAX, mindestens = 1.5 }) {
  const strom = Math.max(nenn || 0, nennstromFuer(ib));
  const f = faktorTemperatur(temperatur) * faktorHaeufung(kabel);
  const adern = phasen === 3 ? 5 : 3;
  let wahl = null;
  for (let parallel = 1; parallel <= 8 && !wahl; parallel++) {
    // Erst ein Kabel, dann mehrere gleiche nebeneinander
    for (const mm2 of QUERSCHNITTE) {
      if (mm2 < mindestens || (parallel > 1 && mm2 < 35)) continue;
      const iz = BELASTBARKEIT[art][mm2] * f * parallel * (parallel > 1 ? faktorHaeufung(Math.min(9, parallel)) : 1);
      if (iz < strom) continue;
      const fall = spannungsfall({ ib, laenge, mm2, parallel, phasen, cosphi });
      if (fall > fallMax) continue;
      wahl = { mm2, parallel, iz, fall, grund: '' };
      break;
    }
  }
  if (!wahl) {
    const mm2 = QUERSCHNITTE.at(-1);
    wahl = { mm2, parallel: 8, iz: BELASTBARKEIT[art][mm2] * f * 8 * faktorHaeufung(8), fall: spannungsfall({ ib, laenge, mm2, parallel: 8, phasen, cosphi }), grund: 'Zu viel für Kabel, hier ist eine Stromschiene sinnvoll.' };
  }
  // Wurde der Querschnitt nur wegen des Spannungsfalls größer?
  const ohneFall = QUERSCHNITTE.find(q => q >= mindestens && BELASTBARKEIT[art][q] * f >= strom);
  if (!wahl.grund && wahl.parallel === 1 && ohneFall && ohneFall < wahl.mm2) wahl.grund = 'Querschnitt größer wegen der Länge.';
  const zahl = String(wahl.mm2).replace('.', ',');
  return { ib, in: strom, schutz: schutzArt(strom), ...wahl, adern, laenge, passt: wahl.iz >= strom && wahl.fall <= fallMax && ib <= strom + 1e-6, name: `${wahl.parallel > 1 ? `${wahl.parallel} × ` : ''}${adern} × ${zahl} mm²` };
}
