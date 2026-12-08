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
   Sichtregeln (Jakob, 08.12.2026): Schaut man von der Seite, von oben oder von hinten, blenden die Teile weich aus, die dann vor
   dem Spind stünden – was an der nahen Seitenwand hängt oder steht, was von der Decke hängt (Leuchten, Unterzug), der Außenraum
   hinter Fenstern. Welche Teile das sind, steht im Modell (extras.sicht, tools/ba26-raeume.py Abschnitt 8).
   Schnittstelle wie room-scenes.js (adapter.createScenery der Bühne): set(name), fit(box); dazu blick(kamera, ms) je Bild.
   Inhalt
     1. Laden der Räume  2. Studio-Boden  3. Szene setzen und einpassen  4. Sichtregeln
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const RAEUME = { umkleide: 'umkleide', werkstatt: 'werkstatt', buero: 'buero', beton: 'beton' };
const url = name => `/assets/modelle/raeume/ba26-raum-${name}.glb?v=8`;
const BLENDE_MS = 240;   // Dauer des Aus- und Einblendens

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
        const links = g.getObjectByName('links'), rechts = g.getObjectByName('rechts'), ex = g.userData || {};
        const r = { g, links, rechts, abstandL: links?.userData?.abstand ?? 0.35, abstandR: rechts?.userData?.abstand ?? 0.35,
          halb: (ex.gespeichertFuerSpindbreite ?? 0.9) / 2, L: ex.links ?? -3.3, R: ex.rechts ?? 3.3, H: ex.hoehe ?? 2.9, wandZ: ex.wandZ ?? -0.3, sicht: sichtTeile(g) };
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
      /** Sichtregeln je Bild anwenden; ms = vergangene Zeit (Infinity: sofort, z. B. für Renderings).
          @returns 0 nichts geändert, 1 blendet gerade, 2 ein Teil ist erschienen oder verschwunden (Schatten neu) */
      blick(kamera, ms = 16) {
        const r = raeume.get(aktuell);
        if (!r || !r.g || !r.g.visible || !r.sicht.length) return 0;
        const p = kamera.position, W = breite();
        // Innenflächen der Seitenwände: rücken mit der Spindbreite mit (gebaut für 900 mm)
        const L = r.L + (r.halb - W / 2), R = r.R - (r.halb - W / 2);
        const aussenL = p.x < L, aussenR = p.x > R, oben = p.y > r.H - 0.02, hinten = p.z < r.wandZ;
        const weg = { links: aussenL, rechts: aussenR, decke: aussenL || aussenR || oben || hinten, hinten, aussen: oben || hinten };
        const schritt = ms === Infinity ? 1 : Math.min(1, ms / BLENDE_MS);
        let status = 0;
        for (const t of r.sicht) {
          const ziel = t.an.some(a => weg[a]) ? 0 : 1;
          if (t.a === ziel) continue;
          const vorher = t.a > 0;
          t.a = ziel > t.a ? Math.min(1, t.a + schritt) : Math.max(0, t.a - schritt);
          deckkraft(t);
          status = Math.max(status, vorher !== t.a > 0 || t.a === 1 ? 2 : 1);
        }
        return status;
      },
    };
    void box;
    return api;
  };
  fabrik.aktualisieren = () => api?.aktualisieren();
  return fabrik;
}

/* ---------- 4. Sichtregeln ----------
   Jedes gekennzeichnete Teil bekommt eigene Werkstoffe (die übrigen Teile teilen ihre weiter), damit es allein ausblenden kann. */
function sichtTeile(g) {
  const teile = [];
  g.traverse(o => {
    const s = o.userData?.sicht; if (!s) return;
    const netze = [];
    o.traverse(m => {
      if (!m.isMesh) return;
      const mats = [].concat(m.material).map(x => { const c = x.clone(); c.userData.vorher = { opacity: x.opacity, transparent: x.transparent, depthWrite: x.depthWrite }; return c; });
      m.material = Array.isArray(m.material) ? mats : mats[0];
      netze.push({ m, mats, schatten: m.castShadow });
    });
    if (netze.length) teile.push({ o, an: String(s).split(/\s+/).filter(Boolean), a: 1, netze });
  });
  return teile;
}
function deckkraft(t) {
  const a = t.a, sanft = a * a * (3 - 2 * a);
  t.o.visible = a > 0;
  for (const n of t.netze) {
    n.m.castShadow = a >= 1 && n.schatten;   // nur ganz sichtbar wirft es Schatten
    for (const m of n.mats) {
      const v = m.userData.vorher, durch = a < 1 || v.transparent;
      if (m.transparent !== durch) { m.transparent = durch; m.needsUpdate = true; }
      m.opacity = v.opacity * sanft; m.depthWrite = a >= 1 ? v.depthWrite : false;
    }
  }
}
