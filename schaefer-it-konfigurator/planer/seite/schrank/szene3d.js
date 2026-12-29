/* 3D-Ansicht eines einzelnen Schranks auf dem gemeinsamen Motor (szene/motor.js), in voller Genauigkeit und mit Beispielkabeln */
import { html, useEffect, useRef, ziehen } from '../ui.js';
import { useProjekt, useZ, waehlen } from '../zustand.js';
import { holeMotor } from '../szene/motor.js';

export function Schrankszene({ schrank, tueren, werkzeug }) {
  const el = useRef();
  const projekt = useProjekt();
  const { api } = holeMotor();
  const auswahl = useZ(s => s.auswahl);
  useEffect(() => {
    const ab = holeMotor().einhaengen(el.current);
    werkzeug.current = { einpassen: () => api.einpassen(null, { richtung: [0.42, 0.22, 1], luft: 1.16 }), hinten: () => api.einpassen(null, { richtung: [-0.42, 0.22, -1], luft: 1.16 }) };
    return () => {
      werkzeug.current = null;
      api.gruppeLeeren('schrankwahl');
      ab();
    };
  }, []);
  useEffect(() => { api.schrankZeigen(projekt, schrank, { tueren }); }, [schrank, projekt.geraete, tueren]);
  // Gewählte Geräte umrahmen
  useEffect(() => {
    const { THREE } = api;
    api.gruppeLeeren('schrankwahl');
    const g = api.gruppe('schrankwahl');
    for (const k of api.aktuell.treffer) {
      if (!auswahl.some(e => e.id === k.id)) continue;
      const kasten = new THREE.BoxGeometry(k.b + 0.006, k.h + 0.004, k.t + 0.012);
      const linien = new THREE.LineSegments(new THREE.EdgesGeometry(kasten), new THREE.LineBasicMaterial({ color: '#009FE3', depthTest: false }));
      linien.position.set(k.x, k.y + k.h / 2, k.z);
      linien.renderOrder = 10;
      kasten.dispose();
      g.add(linien);
    }
    api.neuZeichnen();
  }, [auswahl, schrank, projekt.geraete, tueren]);
  const klick = e => ziehen(e, { ende: (dx, dy, e2, gezogen) => { if (gezogen) return; const t = api.treffer(e2); waehlen(t && { art: t.art, id: t.id }, { dazu: e2.shiftKey }); } });
  return html`<div class="szene" ref=${el} onPointerDown=${e => e.target === api.canvas && klick(e)} />`;
}
