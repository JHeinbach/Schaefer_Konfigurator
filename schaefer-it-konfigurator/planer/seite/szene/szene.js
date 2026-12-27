/* 3D-Ansicht als Komponente: <${Szene} raum=${raum} modus="bearbeiten|ansehen" ansicht=${{…}} onBereit=${api => abmelden?} />. Der Motor dahinter ist nur einmal da (motor.js) */
import { html, useEffect, useRef, ziehen } from '../ui.js';
import { useProjekt, waehlen, z } from '../zustand.js';
import { holeMotor } from './motor.js';

export function Szene({ raum, modus = 'bearbeiten', ansicht = {}, onBereit, children }) {
  const el = useRef(), projekt = useProjekt(), api = holeMotor().api;
  useEffect(() => { const ab = holeMotor().einhaengen(el.current); const ab2 = onBereit?.(api); return () => { ab2?.(); ab(); }; }, []);
  useEffect(() => { if (projekt && raum) api.raumZeigen(projekt, raum, ansicht); }, [raum, projekt?.schraenke, projekt?.geraete, JSON.stringify(ansicht)]);
  const klick = e => ziehen(e, { ende: (dx, dy, e2, gezogen) => { if (gezogen || modus !== 'bearbeiten') return; const t = api.treffer(e2); waehlen(t && { art: t.art, id: t.id }, { dazu: e2.shiftKey }); } });
  return html`<div class="szene" ref=${el} onPointerDown=${e => e.target === api.canvas && klick(e)} data-auswahl=${z.auswahl.length}>${children}</div>`;
}
