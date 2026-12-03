/* =====================================================================
   Kleiderspind BA26 – Szenen im echten Maßstab: Räume aus GLB und Person zum Größenvergleich
   ---------------------------------------------------------------------
   Ersetzt für diese Seite die gezeichneten Räume (public/assets/js/room-scenes.js) durch die vier modellierten Räume
   aus tools/ba26-raeume.py (public/assets/modelle/raeume/ba26-raum-*.glb; Aufbau: docs/BA26-3D-ZUBEHOER.md Abschnitt 4).
   Alles in Metern wie der Spind: Wandfliesen 60 × 30 cm, Türschild, Sitzbank 45 cm, Werkbank 90 cm, Raumhöhe 3,0–4,5 m –
   dazu wahlweise eine neutrale Person (1,75 m) neben dem Spind. So wirkt die Größe des Spinds wie im echten Raum.
   Die Ausstattung links und rechts rückt mit der Spindbreite mit (Gruppen „links“/„rechts“ mit Anker und Abstand),
   Boden und Rückwand bleiben stehen; vor dem Spind bleibt der Boden frei (Türen öffnen 100°, Sitzbank ragt vor).
   Schnittstelle wie room-scenes.js (adapter.createScenery der Bühne): set(name), fit(box).
   Inhalt
     1. Laden der Räume  2. Studio-Boden  3. Person (Maßstabsfigur)  4. Szene setzen und einpassen
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const RAEUME = { umkleide: 'umkleide', werkstatt: 'werkstatt', buero: 'buero', beton: 'beton' };
const url = name => `/assets/modelle/raeume/ba26-raum-${name}.glb?v=2`;
/** Höhe der Person in Metern (Durchschnitt Erwachsene in Deutschland, gerundet) */
export const PERSON_HOEHE = 1.75;

/**
 * @param {{ spindBreite: () => number, person: () => boolean }} o spindBreite in Metern (Korpus), person = Figur zeigen
 * @returns Fabrik für adapter.createScenery der Bühne; zusätzlich .personPunkte() für den Bildausschnitt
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
          x.castShadow = true; x.receiveShadow = true;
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

    /* 3. Person: neutrale, abstrakte Figur (wie in Architekturmodellen), 1,75 m, entspannt stehend */
    const person = personBauen(); person.visible = false; container.add(person);

    /* 4. Setzen und einpassen */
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
      // Person links vor dem Spind, leicht zum Spind gedreht; vor der Ausstattung an der Wand
      person.visible = o.person();
      person.position.set(-(breite() / 2 + 0.46), 0, 0.5); person.rotation.y = 0.32;
      person.updateMatrixWorld(true);
    }
    api = {
      set(name) {
        aktuell = RAEUME[name] ? name : 'studio';
        if (aktuell !== 'studio') { const r = raum(aktuell); if (r instanceof Promise) studio.visible = true; }
        zeigen();
      },
      fit(b) { box = b ? b.clone() : null; zeigen(); },
      /** Eckpunkte der Person (für den Bildausschnitt), leer, wenn sie nicht steht */
      personPunkte() {
        if (!person.visible) return [];
        zeigen(); const bx = new THREE.Box3().setFromObject(person), out = [];
        for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) out.push(new THREE.Vector3(x, y, z));
        return out;
      },
      aktualisieren: zeigen,
    };
    void box;
    return api;
  };
  fabrik.personPunkte = () => api ? api.personPunkte() : [];
  fabrik.aktualisieren = () => api?.aktualisieren();
  return fabrik;
}

/** Abstrakte Maßstabsfigur aus Drehkörpern: Kopf, Hals, Rumpf, Arme, Beine, Füße. Höhe PERSON_HOEHE. */
function personBauen() {
  const g = new THREE.Group(); g.name = 'Person 1,75 m'; g.userData.noFit = true;
  const mat = new THREE.MeshStandardMaterial({ name: 'Maßstabsfigur', color: '#D3D7DA', roughness: 0.78, metalness: 0 });
  const netz = (geo, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const dreh = (profil, seg = 32) => new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  // Maße in Metern, Anteile nach üblichen Körperproportionen (Kopf ≈ 1/7,5 der Größe)
  const s = PERSON_HOEHE / 1.75;
  // Kopf (Ellipsoid) und Hals
  const kopf = netz(new THREE.SphereGeometry(0.1, 32, 24), 0, 1.642 * s, 0.005); kopf.scale.set(0.82 * s, 1.08 * s, 0.98 * s);
  netz(dreh([[0, 1.44], [0.05, 1.445], [0.047, 1.5], [0.044, 1.56], [0, 1.565]].map(([r, y]) => [r * s, y * s])));
  // Rumpf: Querschnitt flacher als breit
  const rumpf = netz(dreh([[0, 0.9], [0.15, 0.905], [0.168, 0.96], [0.16, 1.05], [0.142, 1.13], [0.152, 1.24], [0.178, 1.34], [0.19, 1.41], [0.165, 1.455], [0.09, 1.48], [0, 1.485]].map(([r, y]) => [r * s, y * s])));
  rumpf.scale.z = 0.6;
  // Beine: Hüfte bis Knöchel, leicht auseinander
  const bein = dreh([[0, 0.07], [0.042, 0.075], [0.047, 0.2], [0.058, 0.36], [0.054, 0.48], [0.066, 0.6], [0.082, 0.82], [0.086, 0.93], [0, 0.95]].map(([r, y]) => [r * s, y * s]));
  for (const x of [-0.088, 0.088]) { const b = netz(bein, x * s, 0, 0); b.scale.z = 0.9; }
  // Füße
  const fuss = new THREE.CapsuleGeometry(0.042 * s, 0.17 * s, 6, 16).rotateX(Math.PI / 2);
  for (const x of [-0.092, 0.092]) { const f = netz(fuss, x * s, 0.042 * s, 0.045 * s); f.scale.y = 0.75; }
  // Arme: Schulter bis Hand, leicht vom Körper weg
  const arm = dreh([[0, -0.72], [0.034, -0.715], [0.038, -0.62], [0.036, -0.46], [0.042, -0.36], [0.048, -0.18], [0.052, -0.04], [0.044, 0.02], [0, 0.03]].map(([r, y]) => [r * s, y * s]));
  for (const seite of [-1, 1]) { const a = netz(arm, seite * 0.205 * s, 1.43 * s, 0); a.rotation.z = seite * 0.07; a.scale.z = 0.92; }
  return g;
}
