/* =====================================================================
   Kleiderspind KL26 – Szenen im echten Maßstab: Räume aus GLB
   ---------------------------------------------------------------------
   Ersetzt für diese Seite die gezeichneten Räume (public/assets/js/room-scenes.js) durch die vier modellierten Räume
   aus tools/ba26-raeume.py (public/assets/modelle/raeume/ba26-raum-*.glb; Aufbau: docs/BA26-3D-ZUBEHOER.md Abschnitt 4):
   geschlossene Räume mit Seitenwänden und Decke, je nach einem Referenzraum, Texturen und Modelle teils von Poly Haven (CC0).
   Alles in Metern wie der Spind (Sitzbank 45 cm, Tisch 74 cm, Raumhöhe 2,9–4,0 m): So wirkt die Größe des Spinds wie im
   echten Raum, ohne Maßstabsfigur (Jakob, 03.12.2026). Wände, Decke und Boden werfen keinen Schatten (extras.schatten = false).
   Die Ausstattung links und rechts rückt mit der Spindbreite mit (Gruppen „links“/„rechts“ mit Anker und Abstand),
   Boden und Rückwand bleiben stehen; vor dem Spind bleibt der Boden frei (Türen öffnen 100°, Sitzbank ragt vor).
   Schnittstelle wie room-scenes.js (adapter.createScenery der Bühne): set(name), fit(box).
   Inhalt
     1. Laden der Räume  2. Studio-Boden  3. Szene setzen und einpassen
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const RAEUME = { umkleide: 'umkleide', werkstatt: 'werkstatt', buero: 'buero', beton: 'beton' };
const url = name => `/assets/modelle/raeume/ba26-raum-${name}.glb?v=6`;

/**
 * @param {{ spindBreite: () => number }} o spindBreite in Metern (Korpus)
 * @returns Fabrik für adapter.createScenery der Bühne; zusätzlich .aktualisieren() nach neuer Spindbreite
 */
export function createSzenen(o) {
  let api = null;
  const fabrik = ({ container, maxAnisotropy, onChange }) => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const raeume = new Map();   // name → { g, links, rechts, abstand } | Promise
    let aktuell = 'studio', box = null;

    /* 1. Räume laden (einmal je Raum, erst wenn er gewählt wird) */
    function raum(name) {
      if (raeume.has(name)) return raeume.get(name);
      const p = loader.loadAsync(url(name)).then(gltf => {
        const g = gltf.scene.children[0] || gltf.scene; g.name = 'Raum ' + name;
        g.traverse(x => {
          if (!x.isMesh) return;
          // Wände, Decke, Boden werfen keinen Schatten (extras.schatten = false) – sonst lägen Raum und Spind im Dunkeln
          x.castShadow = x.userData?.schatten !== false; x.receiveShadow = true;
          for (const m of [].concat(x.material)) { if (m.map) m.map.anisotropy = maxAnisotropy(); m.envMapIntensity = Math.min(m.envMapIntensity ?? 1, 0.55); }
        });
        // Der Boden empfängt den Schatten über die Schattenebene der Bühne – sonst läge er doppelt
        g.getObjectByName('boden')?.traverse(x => { if (x.isMesh) { x.receiveShadow = false; x.castShadow = false; x.position.y -= 0.0015; } });
        const links = g.getObjectByName('links'), rechts = g.getObjectByName('rechts');
        const r = { g, links, rechts, abstandL: links?.userData?.abstand ?? 0.35, abstandR: rechts?.userData?.abstand ?? 0.35 };
        g.visible = false; container.add(g); raeume.set(name, r);
        if (aktuell === name) zeigen();
        onChange();
        return r;
      }).catch(e => { console.warn('Raum nicht geladen', name, e); raeume.delete(name); return null; });
      raeume.set(name, p);
      return p;
    }

    /* 2. Studio: Hohlkehle wie im Fotostudio – Boden in Hintergrundfarbe, ohne Horizont */
    const studio = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ECEEF0' }));
    studio.position.y = -0.002; studio.name = 'Nahtloser Studioboden'; studio.userData.noAO = true; container.add(studio);

    /* 3. Setzen und einpassen */
    const breite = () => Math.max(0.3, o.spindBreite() || 0.9);
    function zeigen() {
      studio.visible = aktuell === 'studio';
      for (const [k, r] of raeume) if (r && r.g) r.g.visible = k === aktuell;
      const r = raeume.get(aktuell);
      if (r && r.g) {
        const W = breite();
        if (r.links) r.links.position.x = -(W / 2 + r.abstandL);
        if (r.rechts) r.rechts.position.x = W / 2 + r.abstandR;
        r.g.position.set(0, 0, 0);   // Ursprung = Boden unter der Mitte der Spindrückseite (wie der Spind)
      }
    }
    api = {
      set(name) {
        aktuell = RAEUME[name] ? name : 'studio';
        if (aktuell !== 'studio') { const r = raum(aktuell); if (r instanceof Promise) studio.visible = true; }
        zeigen();
      },
      fit(b) { box = b ? b.clone() : null; zeigen(); },
      aktualisieren: zeigen,
    };
    void box;
    return api;
  };
  fabrik.aktualisieren = () => api?.aktualisieren();
  return fabrik;
}
