/* 19-Zoll-Zubehör: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { zubehoerBauen } from './bau/zubehoer-produkt.js';
export default function (k) { return paket(k, zubehoerBauen, { titel: w => `19-Zoll-Zubehör ${w.teil}` }); }
