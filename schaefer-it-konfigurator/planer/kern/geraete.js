/* Eigene Geräte des Projekts bei der Gerätebibliothek (werkzeug/bau/technik.js) anmelden. Die Brücke ruft das vor jeder Rechnung auf, der Vergleich kostet nichts */
import * as technik from '../../werkzeug/bau/technik.js';
let stand = null;
export function geraeteAnmelden(liste) {
  if (liste === stand) return;
  stand = liste; technik.geraeteSetzen?.(liste || []);
}
