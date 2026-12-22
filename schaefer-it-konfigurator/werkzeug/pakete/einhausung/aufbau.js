/* Einhausung: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { einhausung } from './bau/einhausung.js';
export default function (k) { return paket(k, w => einhausung({ gang: +w.gang, H: +w.hoehe, T: +w.tiefe, B: +w.breite, n: +w.racks, farbe: w.farbe, tuer: w.tuer, enden: w.enden, erhoehung: w.erhoehung, led: w.led === 'ja', reihen: +w.reihen, sockel: +w.sockel }), { titel: w => `Einhausung ${w.gang}` }); }
