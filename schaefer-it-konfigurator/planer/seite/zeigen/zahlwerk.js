/* Große Kennzahlen der Präsentation und der Kundenansicht: <${Zahlwerk} zahlen=${[Zahl]} gross erklaeren />. Die Ziffern laufen beim Erscheinen hoch, erklaeren schreibt den Hilfetext darunter.
   Zahl = { id, name, wert, einheit, stellen, hilfe } aus kern/zeigen/zahlen.js */
import { html, klassen, useLayoutEffect, useRef } from '../ui.js';

const text = (z, wert) => wert.toLocaleString('de-DE', { minimumFractionDigits: z.stellen, maximumFractionDigits: z.stellen });

function Ziffern({ z, warten }) {
  const el = useRef();
  useLayoutEffect(() => {
    el.current.textContent = text(z, z.wert);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    el.current.textContent = text(z, 0);
    let uhr = 0;
    const start = performance.now() + warten;
    const bild = t => {
      const k = Math.min(1, Math.max(0, (t - start) / 1300));
      if (el.current) el.current.textContent = text(z, z.wert * (1 - (1 - k) ** 4));
      if (k < 1) uhr = requestAnimationFrame(bild);
    };
    uhr = requestAnimationFrame(bild);
    return () => cancelAnimationFrame(uhr);
  }, [z.id, z.wert]);
  // Für Vorleser gleich der richtige Wert; die Breite steht von Anfang an fest. Die laufenden Ziffern gehören allein der Uhr oben, nicht Preact
  return html`<span class="pz-ziffern"><span aria-hidden="true" class="pz-platz">${text(z, z.wert)}</span><span aria-hidden="true" ref=${el} /><span class="nur-lesen">${text(z, z.wert)}</span></span>`;
}

export const Zahlwerk = ({ zahlen, gross, erklaeren, warten = 0 }) => (zahlen.length ? html`<dl class=${klassen('pz-zahlen', gross && 'gross')} data-zahl=${zahlen.length}>
  ${zahlen.map((z, i) => html`<div key=${z.id} style=${`--i:${i}`} title=${erklaeren ? undefined : z.hilfe}><dt>${z.name}${erklaeren && html`<span>${z.hilfe}</span>`}</dt><dd><${Ziffern} z=${z} warten=${warten + i * 90} />${z.einheit && html`<small>${z.einheit}</small>`}</dd></div>`)}
</dl>` : null);
