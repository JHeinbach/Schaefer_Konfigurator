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
   Raumgröße (Jakob, 08.12.2026): Boden, Rückwand und Decke sind genau so groß wie der Raum. Mit der Spindbreite rücken die
   Seitenwände; dabei ziehen diese Flächen ihre Ecken links und rechts des Spinds mit (extras.dehnen), die Texturkoordinaten
   gehen mit – nichts verzieht sich, das Fenster und sein Loch in der Rückwand bleiben deckungsgleich.
   Sichtregeln (Jakob, 08.12.2026), weich aus- und eingeblendet:
     • Was an einer Wand oder an der Decke hängt (extras.sicht = links, rechts, hinten, decke), verschwindet, sobald diese Fläche
       aus der Kamera nicht zu sehen ist (Wände und Decke sind nur von innen sichtbar) – es fiele sonst „in der Luft“.
     • Was auf dem Boden steht, bleibt – außer es verdeckt viel vom Spind oder füllt einen großen Teil des Bildes vor dem Spind.
     • Außenraum hinter Fenstern (aussen) verschwindet, wenn die Kamera hinter der Rückwand oder über der Decke ist.
   Schnittstelle wie room-scenes.js (adapter.createScenery der Bühne): set(name), fit(box); dazu blick(kamera, ms) je Bild.
   Inhalt
     1. Laden der Räume  2. Studio-Boden  3. Szene setzen und einpassen  4. Sichtregeln  5. Raumgröße
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const RAEUME = { umkleide: 'umkleide', werkstatt: 'werkstatt', buero: 'buero', beton: 'beton' };
const url = name => `/assets/modelle/raeume/ba26-raum-${name}.glb?v=10`;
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
          halb: (ex.gespeichertFuerSpindbreite ?? 0.9) / 2, L: ex.links ?? -3.3, R: ex.rechts ?? 3.3, H: ex.hoehe ?? 2.9, wandZ: ex.wandZ ?? -0.3,
          sicht: sichtTeile(g), dehnbar: dehnTeile(g), W: null };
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
        if (r.W !== W) { r.W = W; dehnen(r, W); r.g.updateMatrixWorld(true); for (const t of r.sicht) t.box.setFromObject(t.o); }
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
        // Welche Flächen sieht die Kamera nicht? Innenflächen der Seitenwände rücken mit der Spindbreite (gebaut für 900 mm)
        const L = r.L + (r.halb - W / 2), R = r.R - (r.halb - W / 2);
        const hinten = p.z < r.wandZ, decke = p.y > r.H - 0.01;
        const weg = { links: p.x < L, rechts: p.x > R, hinten, decke, aussen: hinten || decke };
        // Verdecken: Rechteck und Tiefe des Spinds im Bild
        kamera.updateMatrixWorld();
        const spind = box && !box.isEmpty() ? bildRechteck(box, kamera) : null;
        const schritt = ms === Infinity ? 1 : Math.min(1, ms / BLENDE_MS);
        let status = 0;
        for (const t of r.sicht) {
          t.verdeckt = spind && !t.flach && !t.an.includes('aussen') ? verdeckt(t, spind, kamera) : false;
          const ziel = t.verdeckt || t.an.some(a => weg[a]) ? 0 : 1;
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
   Jedes Teil des Raums (außer Boden, Wänden, Decke) bekommt eigene Werkstoffe, damit es allein ausblenden kann. */
const _p = new THREE.Vector3(), _c = new THREE.Vector3();
function sichtTeile(g) {
  const teile = [], gruppen = ['feststehend', 'links', 'rechts'].map(n => g.getObjectByName(n)).filter(Boolean);
  g.updateMatrixWorld(true);
  for (const o of gruppen.flatMap(x => [...x.children])) {
    if (o.userData?.huelle) continue;
    const s = o.userData?.sicht || '';
    const netze = [];
    o.traverse(m => {
      if (!m.isMesh) return;
      const mats = [].concat(m.material).map(x => { const c = x.clone(); c.userData.vorher = { opacity: x.opacity, transparent: x.transparent, depthWrite: x.depthWrite }; return c; });
      m.material = Array.isArray(m.material) ? mats : mats[0];
      netze.push({ m, mats, schatten: m.castShadow });
    });
    if (!netze.length) continue;
    const box = new THREE.Box3().setFromObject(o), groesse = box.getSize(new THREE.Vector3());
    teile.push({ o, an: String(s).split(/\s+/).filter(Boolean), a: 1, netze, box, flach: groesse.y < 0.1, verdeckt: false });
  }
  return teile;
}
/** Rechteck eines Kastens im Bild (−1…1) und Tiefe seiner Mitte vor der Kamera; hinter = eine Ecke liegt hinter der Kamera */
function bildRechteck(b, kamera) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, hinter = false;
  for (let i = 0; i < 8; i++) {
    _p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(kamera.matrixWorldInverse);
    if (_p.z > -kamera.near) { hinter = true; continue; }
    _p.applyMatrix4(kamera.projectionMatrix);
    x0 = Math.min(x0, _p.x); x1 = Math.max(x1, _p.x); y0 = Math.min(y0, _p.y); y1 = Math.max(y1, _p.y);
  }
  const tiefe = -b.getCenter(_c).applyMatrix4(kamera.matrixWorldInverse).z;
  return { x0: Math.max(-1, x0), x1: Math.min(1, x1), y0: Math.max(-1, y0), y1: Math.min(1, y1), tiefe, hinter };
}
const flaecheVon = q => Math.max(0, q.x1 - q.x0) * Math.max(0, q.y1 - q.y0);
/** Verdeckt ein Teil den Spind (≥ 28 % seines Bildes) oder füllt es vor ihm einen großen Teil des Bildes (≥ 40 %)?
    Mit etwas Abstand beim Wiedereinblenden (18 % bzw. 30 %), damit nichts flackert. */
function verdeckt(t, spind, kamera) {
  const q = bildRechteck(t.box, kamera);
  if (q.tiefe >= spind.tiefe) return false;           // steht hinter dem Spind
  if (q.hinter) return true;                          // Kamera steckt darin oder dicht davor
  const schnitt = { x0: Math.max(q.x0, spind.x0), x1: Math.min(q.x1, spind.x1), y0: Math.max(q.y0, spind.y0), y1: Math.min(q.y1, spind.y1) };
  const anteil = flaecheVon(schnitt) / Math.max(1e-6, flaecheVon(spind)), gross = flaecheVon(q) / 4;
  return anteil > (t.verdeckt ? 0.18 : 0.28) || gross > (t.verdeckt ? 0.3 : 0.4);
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

/* ---------- 5. Raumgröße ----------
   Boden, Rückwand, Decke (und was quer durch den Raum läuft: Unterzug, Wandanstrich) tragen extras.dehnen und extras.kachel
   (Kachelgröße der Textur in m). Ecken links des Spinds rücken mit der linken Seitenwand, rechts mit der rechten; die
   Texturkoordinate u folgt mit 1/Kachel je Meter – die Textur bleibt im Raum fest und unverzerrt. */
function dehnTeile(g) {
  const teile = [];
  g.traverse(o => {
    if (!o.userData?.dehnen) return;
    const kachel = o.userData.kachel || [2, 2];
    o.traverse(m => {
      if (!m.isMesh) return;
      const pos = m.geometry.attributes.position, uv = m.geometry.attributes.uv, nor = m.geometry.attributes.normal;
      const x = new Float32Array(pos.count), u = uv ? new Float32Array(uv.count) : null, du = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        x[i] = pos.getX(i); if (u) u[i] = uv.getX(i);
        // Flächen quer zur x-Achse (Stirnseiten) haben keine Abhängigkeit von x; Rückseiten zählen u rückwärts (uv_welt im Generator)
        const nx = nor ? nor.getX(i) : 0, nz = nor ? nor.getZ(i) : 1;
        du[i] = Math.abs(nx) > 0.9 ? 0 : (nz < -0.5 ? -1 : 1) / kachel[0];
      }
      teile.push({ m, x, u, du });
    });
  });
  return teile;
}
function dehnen(r, W) {
  const links = r.halb - W / 2, rechts = W / 2 - r.halb;   // Verschiebung der Seitenwände gegenüber dem Bau (900 mm)
  for (const t of r.dehnbar) {
    const pos = t.m.geometry.attributes.position, uv = t.m.geometry.attributes.uv;
    for (let i = 0; i < t.x.length; i++) {
      const d = t.x[i] < -r.halb - 1e-3 ? links : t.x[i] > r.halb + 1e-3 ? rechts : 0;
      pos.setX(i, t.x[i] + d);
      if (t.u) uv.setX(i, t.u[i] + d * t.du[i]);
    }
    pos.needsUpdate = true; if (uv) uv.needsUpdate = true;
    t.m.geometry.computeBoundingBox(); t.m.geometry.computeBoundingSphere();
  }
}
