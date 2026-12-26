/* Planbar: OCP Rack, InRack DLC, Manifold (Aufbau eines Eintrags: ../planbar.js) */
import { ocpBauen } from '../ocp.js';
import { dlcBauen, manifoldBauen } from '../fluessig-produkt.js';
export const OCP = {
  'ocp-rack': { name: 'OCP Rack', gruppe: 'schrank', reihe: true, einheit: 48, weite: 21, masse: v => ({ breite: 800, hoehe: +v.hoehe, tiefe: +v.tiefe }), bauen: v => ocpBauen(v) },
  'inrack-dlc': { name: 'InRack DLC', gruppe: 'kuehlung', aufstellung: 'rack', masse: v => dlcBauen(v).masse, bauen: v => dlcBauen(v) },
  manifold: { name: 'Manifold', gruppe: 'kuehlung', aufstellung: 'rack', masse: v => manifoldBauen(v).masse, bauen: v => manifoldBauen(v) },
};
