/* Modul Raum: Platzhalter mit 3D-Ansicht, wird vom zuständigen Auftrag ausgebaut */
import { html, Leer } from '../ui.js';
import { useRaum } from '../zustand.js';
import { Szene } from '../szene/szene.js';
function Flaeche() { const raum = useRaum(); return raum ? html`<${Szene} raum=${raum} />` : html`<${Leer} symbol="raum" titel="Kein Raum" />`; }
export default { Flaeche };
