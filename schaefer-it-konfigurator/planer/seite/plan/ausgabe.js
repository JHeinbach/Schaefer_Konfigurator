/* Plan drucken oder speichern: Papier, Maßstab, Ebenen und Einfärbung mit Vorschau. Das Bild kommt aus planbild.js */
import { dateiName, Dialog, herunterladen, html, Knopf, Auswahl, useEffect, useMemo, useState, Schalter } from '../ui.js';
import { zahl } from '../format.js';
import { dialog, melden, raumJetzt, useProjekt, useRaum } from '../zustand.js';
import { EBENEN } from './zeichnung.js';
import { FAERBUNGEN } from './farben.js';
import { MASSSTAEBE, massstabFuer, planSvg } from './planbild.js';
import { ansicht } from './stand.js';

const PAPIER = { a4: ['A4', 297, 210], a3: ['A3', 420, 297], a2: ['A2', 594, 420], a1: ['A1', 841, 594] };
let logo = null;
const logoLaden = async () => {
  if (logo != null) return logo;
  try {
    const adresse = '/app/bilder/schaefer-werke-logo.png';
    const b = await (await fetch(adresse)).blob();
    logo = await new Promise((ja, nein) => { const r = new FileReader(); r.onload = () => ja(r.result); r.onerror = nein; r.readAsDataURL(b); });
  } catch { logo = ''; }
  return logo;
};
async function alsPng(svg, breite, hoehe) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const bild = new Image();
    bild.src = url;
    await bild.decode();
    const c = document.createElement('canvas');
    const f = Math.min(200 / 25.4, 6000 / breite);
    [c.width, c.height] = [Math.round(breite * f), Math.round(hoehe * f)];
    c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
    return await new Promise(ja => { c.toBlob(ja, 'image/png'); });
  } finally { URL.revokeObjectURL(url); }
}
/** Über den Druckdialog des Browsers, dort auch als PDF */
function drucken(svg, breite, hoehe) {
  const blatt = document.createElement('div');
  blatt.className = 'plan-druck';
  blatt.innerHTML = svg;
  const stil = document.createElement('style');
  stil.textContent = `@page { size: ${breite}mm ${hoehe}mm; margin: 0 } @media print { body > *:not(.plan-druck) { display: none !important } }`;
  document.body.append(stil, blatt);
  const weg = () => { stil.remove(); blatt.remove(); };
  addEventListener('afterprint', weg, { once: true });
  setTimeout(() => print(), 60);
}

function Ausgabe({ zu }) {
  const projekt = useProjekt();
  const raum = useRaum();
  const jetzt = ansicht();
  const [o, setzeO] = useState({ papier: 'a3', hoch: false, massstab: 'auto', faerben: jetzt.faerben, ebenen: { ...jetzt.ebenen, raster: false, vorlage: false } });
  const [bild, setzeBild] = useState('');
  const setze = patch => setzeO(a => ({ ...a, ...patch }));
  useEffect(() => { logoLaden().then(setzeBild); }, []);
  const [, a, b] = PAPIER[o.papier];
  const [breite, hoehe] = o.hoch ? [b, a] : [a, b];
  const auto = massstabFuer(raum, breite, hoehe);
  const m = o.massstab === 'auto' ? auto : Number(o.massstab);
  const svg = useMemo(() => planSvg(projekt, raum, { breite, hoehe, massstab: m, faerben: o.faerben, ebenen: o.ebenen, schriftfeld: { logo: bild } }), [projekt, raum, breite, hoehe, m, o, bild]);
  const name = dateiName(`${projekt.name}-${raum.name}-Grundriss`);
  const fuss = html`<${Knopf} art="still" symbol="herunterladen" onKlick=${() => herunterladen(svg, `${name}.svg`, 'image/svg+xml')}>SVG</${Knopf}>
    <${Knopf} art="still" symbol="herunterladen" onKlick=${async () => { try { herunterladen(await alsPng(svg, breite, hoehe), `${name}.png`); } catch { melden('Das Bild ließ sich nicht erzeugen.', { art: 'fehler' }); } }}>PNG</${Knopf}>
    <span style="flex:1" /><${Knopf} art="haupt" onKlick=${() => { zu(); drucken(svg, breite, hoehe); }}>Drucken oder PDF</${Knopf}>`;
  return html`<${Dialog} titel="Plan ausgeben" zu=${() => zu(null)} groesse="breit" fuss=${fuss}><div class="plan-ausgabe">
    <div class="plan-ausgabe-wahl">
      <div class="spalten-2"><${Auswahl} name="Papier" wert=${o.papier} optionen=${Object.entries(PAPIER).map(([id, [n]]) => [id, n])} onWert=${papier => setze({ papier })} /><${Auswahl} name="Lage" wert=${o.hoch ? 'h' : 'q'} optionen=${[['q', 'Quer'], ['h', 'Hoch']]} onWert=${v => setze({ hoch: v === 'h' })} /></div>
      <${Auswahl} name="Maßstab" wert=${o.massstab} optionen=${[['auto', `Passend, 1:${zahl(auto)}`], ...MASSSTAEBE.filter(x => x >= auto).map(x => [String(x), `1:${zahl(x)}`])]} onWert=${massstab => setze({ massstab })} />
      <${Auswahl} name="Schränke einfärben" wert=${o.faerben} optionen=${Object.entries(FAERBUNGEN).map(([id, f]) => [id, f.name])} onWert=${faerben => setze({ faerben })} />
      <div class="plan-ausgabe-ebenen">${EBENEN.filter(([id]) => id !== 'vorlage' || raum.planvorlage).map(([id, titel]) => html`<${Schalter} key=${id} name=${titel} an=${o.ebenen[id]} onWert=${an => setze({ ebenen: { ...o.ebenen, [id]: an } })} />`)}</div>
    </div>
    <div class="plan-ausgabe-bild" style=${`aspect-ratio:${breite}/${hoehe}`} dangerouslySetInnerHTML=${{ __html: svg }}></div>
  </div></${Dialog}>`;
}
export const ausgabeDialog = () => { if (raumJetzt()) dialog(Ausgabe); };
