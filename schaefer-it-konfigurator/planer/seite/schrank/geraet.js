/* Eigenes Gerät anlegen oder bearbeiten, mit Vorschau der Front. Danach steht es in der Bibliothek und passt in jeden 19-Zoll-Schrank */
import { luftmenge } from '../../../werkzeug/bau/technik.js';
import { zahl } from '../format.js';
import { Auswahl, Dialog, Farbwahl, html, Knopf, TextFeld, useState, Wahl, ZahlFeld } from '../ui.js';
import { ansichtSetzen, melden, tun } from '../zustand.js';
import { vorschauBild } from './bild.js';

const FRONTEN = [['server', 'Server'], ['speicher', 'Speicher'], ['switch', 'Switch'], ['patch', 'Patchfeld'], ['usv', 'USV'], ['blende', 'Glatte Front'], ['leer', 'Beschriftete Front']];
const FARBEN = ['#24272B', '#2C2F33', '#5C6167', '#A7ACB1', '#D8DADB', '#0F6E8C', '#33475B', '#7A2E2E'];
const NEU = { name: '', he: 1, tiefe: 700, kg: 15, watt: 300, wattMax: null, netzteile: 2, stecker: 'c14', luft: 'vh', farbe: '#24272B', front: 'server' };

export function GeraetDialog({ geraet = null, vorgabe = {}, zu }) {
  const [g, setze] = useState({ ...NEU, ...vorgabe, ...(geraet || {}) });
  const auf = k => v => setze(x => ({ ...x, [k]: v }));
  const sichern = () => {
    if (!g.name.trim()) return;
    if (g.wattMax != null && g.wattMax < g.watt) { melden('Die höchste Leistung muss mindestens so groß sein wie die typische.', { art: 'fehler' }); return; }
    const { name, he, tiefe, kg, watt, wattMax, netzteile, stecker, luft, farbe, front } = g;
    const args = { name: name.trim(), he, tiefe, kg, watt, netzteile, stecker, luft, farbe, front, ...(wattMax != null ? { wattMax } : {}) };
    const id = geraet ? tun('geraet.aendern', { geraet: geraet.id, ...args }) : tun('geraet.neu', args);
    if (!id) return;
    if (!geraet) ansichtSetzen('abschnitte', { 'schrank-b-eigen': true });
    if (!geraet) melden(`„${args.name}“ steht in der Bibliothek unter „Eigene Geräte“.`, { art: 'ok' });
    zu(id);
  };
  const bild = vorschauBild(g);
  return html`<${Dialog} titel=${geraet ? 'Eigenes Gerät bearbeiten' : 'Eigenes Gerät'} groesse="breit" klasse="schrank-dialog" zu=${zu} onSenden=${sichern}
    fuss=${html`<${Knopf} art="still" onKlick=${() => zu(null)}>Abbrechen</${Knopf}><${Knopf} art="haupt" typ="submit" aus=${!g.name.trim()}>${geraet ? 'Übernehmen' : 'Anlegen'}</${Knopf}>`}>
    <div class="schrank-dialog-bild"><img src=${bild} alt="Vorschau der Front" style=${`aspect-ratio:482.6 / ${(g.he * 44.45).toFixed(1)}`} /></div>
    <div class="schrank-dialog-felder">
      <div class="stapel"><${TextFeld} name="Bezeichnung" wert=${g.name} sofort autofokus max=${60} platzhalter="z. B. Zeiterfassung" onWert=${auf('name')} />
        <${ZahlFeld} name="Höheneinheiten" wert=${g.he} min=${1} max=${20} onWert=${auf('he')} /><${ZahlFeld} name="Einbautiefe" wert=${g.tiefe} einheit="mm" min=${20} max=${1200} schritt=${10} onWert=${auf('tiefe')} /><${ZahlFeld} name="Gewicht" wert=${g.kg} einheit="kg" min=${0} max=${1000} onWert=${auf('kg')} />
        <${Auswahl} name="Aussehen" wert=${g.front} optionen=${FRONTEN} onWert=${auf('front')} /><${Farbwahl} name="Farbe" wert=${g.farbe} farben=${FARBEN} onWert=${auf('farbe')} /></div>
      <div class="stapel"><${ZahlFeld} name="Leistung, typisch" wert=${g.watt} einheit="W" min=${0} max=${100000} schritt=${10} onWert=${auf('watt')} /><${ZahlFeld} name="Leistung, höchstens" wert=${g.wattMax} leer platzhalter="wie typisch" einheit="W" min=${0} max=${100000} schritt=${10} onWert=${auf('wattMax')} />
        <${ZahlFeld} name="Netzteile" wert=${g.netzteile} min=${0} max=${8} onWert=${auf('netzteile')} /><${Wahl} name="Stecker am Gerät" wert=${g.stecker} optionen=${[{ wert: 'c14', name: 'C14, 10 A' }, { wert: 'c20', name: 'C20, 16 A' }]} onWert=${auf('stecker')} />
        <${Auswahl} name="Luft strömt" wert=${g.luft} optionen=${[['vh', 'Von vorn nach hinten'], ['hv', 'Von hinten nach vorn'], ['seite', 'Zur Seite'], ['ohne', 'Ohne Lüfter']]} onWert=${auf('luft')} />
        ${g.luft !== 'ohne' && html`<p class="leise schrank-klein">Luftmenge ${zahl(luftmenge(g.watt, 12))} m³/h, gerechnet mit 12 °C Erwärmung (Annahme).</p>`}</div>
    </div></${Dialog}>`;
}
