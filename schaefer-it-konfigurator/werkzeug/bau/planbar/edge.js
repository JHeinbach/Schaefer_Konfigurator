/* Planbar: Filialschrank, Micro DC, Mini DC (Aufbau eines Eintrags: ../planbar.js) */
import { filialeBauen, edgeBauen } from '../edge.js';
import { HE_ZAHL } from '../belegung.js';
export const EDGE = {
  filialschrank: { name: 'Filialschrank', gruppe: 'loesung', masse: v => filialeBauen(v).masse, felder: v => [HE_ZAHL[v.hoehe] || 43], platzTiefe: v => +v.tiefe - 180, bauen: v => filialeBauen(v) },
  'micro-dc': { name: 'Micro DC', gruppe: 'loesung', masse: v => edgeBauen(v, 'micro').masse, bauen: v => edgeBauen(v, 'micro') },
  'mini-dc': { name: 'Mini DC', gruppe: 'loesung', masse: v => edgeBauen(v, 'mini').masse, bauen: v => edgeBauen(v, 'mini') },
};
