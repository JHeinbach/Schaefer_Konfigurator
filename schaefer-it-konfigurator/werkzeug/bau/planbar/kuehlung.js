/* Planbar: SideCooler, BackCooler, Slot-InCooler, ProtectaCool, Kaltwassersatz, Einhausung (Aufbau eines Eintrags: ../planbar.js) */
import { sideBauen, backBauen, slotBauen } from '../kuehler-produkt.js';
import { protectaBauen, kwsBauen } from '../fluessig-produkt.js';
import { einhausung } from '../einhausung.js';
import { KUEHLER } from '../auslegung.js';
const side = (art, name) => ({ name, gruppe: 'kuehlung', reihe: true, masse: v => ({ breite: 300, hoehe: +(v.hoehe || 2200) + (+v.sockel || 0), tiefe: +(v.tiefe || 1200) }), luft: () => ({ vorn: 0.8, hinten: 0.8, seiten: 0, oben: 0, unten: 0, getrennt: true }),
  kuehlung: v => { const k = KUEHLER[art][v.hoehe] || Object.values(KUEHLER[art])[0]; return { kw: k.kw, art: art === 'dx' ? 'dx' : 'wasser', m3hLuft: null, m3hWasser: k.m3h, watt: k.watt, wo: v.bauform === 'C' ? 'rack' : 'raum' }; }, bauen: v => sideBauen(v, art) });
const gang = v => einhausung({ gang: +v.gang, H: +v.hoehe, T: +v.tiefe, B: +v.breite, n: +v.racks, farbe: v.farbe, tuer: v.tuer, enden: v.enden, erhoehung: v.erhoehung, led: v.led === 'ja', reihen: +v.reihen, sockel: +v.sockel });
export const KUEHLUNG = {
  'sidecooler-enterprise': side('enterprise', 'SideCooler Enterprise'), 'sidecooler-hpc': side('hpc', 'SideCooler HPC'), 'sidecooler-dx': side('dx', 'SideCooler DX'),
  backcooler: { name: 'BackCooler', gruppe: 'kuehlung', aufstellung: 'rack', masse: v => backBauen(v).masse, bauen: v => backBauen(v) },
  'slot-incooler': { name: 'Slot-InCooler', gruppe: 'kuehlung', aufstellung: 'rack', masse: v => slotBauen(v).masse, bauen: v => slotBauen(v) },
  protectacool: { name: 'ProtectaCool Rack', gruppe: 'loesung', masse: v => protectaBauen(v).masse, bauen: v => protectaBauen(v) },
  kaltwassersatz: { name: 'Kaltwassersatz', gruppe: 'wasser', aufstellung: 'aussen', masse: v => kwsBauen(v).masse, bauen: v => kwsBauen(v) },
  einhausung: { name: 'Einhausung', gruppe: 'einhausung', masse: v => gang(v).masse, bauen: gang },
};
