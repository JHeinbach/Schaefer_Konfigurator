/* =====================================================================
   Kleiderspind BA26 – 3D-Aufbau aus dem CAD-Bausatz
   ---------------------------------------------------------------------
   Der Bausatz (/assets/modelle/ba26-bausatz.glb, erzeugt von tools/ba26-bausatz.mjs) enthält echte CAD-Teile:
   Abteilstücke von Boden, Deckel und Rückwand, Seiten- und Mittelwände, vier Türvarianten (300/400 mm,
   durchgehend/halb), Innenleben, Sitzbank und Fuß. aufbauen() setzt daraus jede Ausführung zusammen.
   Verbreitert wird nur an den mitgelieferten Ebenen (dort ist das Blech eben) – Löcher und Kanten bleiben exakt.
   Inhalt
     1. Bausatz laden  2. Materialien (Pulverbeschichtung nach RAL, verzinkt, Buche)  3. Teile platzieren
     Beispielbestückung (Stiefel, Handschuhe, Helm)  4. aufbauen(auswahl) → THREE.Group mit Türbewegungen (userData.anims),
     Maßen (userData.dims) und Kennzeichnung der Details (userData.detail – fehlen im abgespeckten 3D-Export)
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { powder, woodMaterial, M, defineMaterials } from '/assets/js/kit.js';

/* ---------- 1. Bausatz laden ---------- */
const URL_BAUSATZ = '/assets/modelle/ba26-bausatz.glb?v=4';
const URL_INHALT = '/assets/modelle/ba26-inhalt.glb?v=1';   // Poly Haven, CC0 (tools/ba26-inhalt.mjs)
let laden = null;
/** Bausatz einmal laden: Name → { teile: [{ geo, mat }], extras }; dazu die Beispielbestückung (inhalt), falls ladbar */
export function bausatzLaden(onProgress) {
  laden ||= (async () => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(URL_BAUSATZ, e => { if (onProgress && e.total) onProgress(e.loaded / e.total); })
      .catch(() => { laden = null; throw new Error('Das 3D-Modell konnte nicht geladen werden.'); });
    const out = { teile: {}, extras: gltf.scene.userData || {}, inhalt: null };
    for (const node of gltf.scene.children) {
      const liste = [];
      node.traverse(o => { if (o.isMesh) { o.geometry.userData.shared = true; liste.push({ geo: o.geometry, mat: o.material.name }); } });
      out.teile[node.name] = { liste, extras: node.userData || {} };
    }
    try {
      const inh = await loader.loadAsync(URL_INHALT);
      out.inhalt = {};
      for (const node of inh.scene.children) {
        node.traverse(o => { if (o.isMesh) { o.geometry.userData.shared = true; o.castShadow = true; o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 8; } });
        out.inhalt[node.name] = node;
      }
    } catch (e) { console.warn('Beispielbestückung nicht geladen', e); }
    return out;
  })();
  return laden;
}

/* ---------- 2. Materialien ---------- */
const holz = () => woodMaterial('buche');
function material(name, farben) {
  defineMaterials();
  switch (name) {
    case 'gehaeuse': return powder(farben.gehaeuse);
    case 'tuer': return powder(farben.tuer);
    case 'zink': return M.zinc;
    case 'schwarz': return M.plasticBlack;
    case 'gummi': return M.rubber;
    case 'schloss-hell': return M.plastic('#DADCDD');
    case 'schloss': return M.plastic('#5C6368');
    case 'buche': return holz();
    case 'kunststoff': return M.plasticMatte;
    default: return M.steel;
  }
}
// Buche: Texturkoordinaten aus der Lage (Maserung längs der Latte), einmal je Geometrie
function holzUV(geo) {
  if (geo.userData.holzUV) return geo;
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), oben = Math.abs(n.getY(i)) > 0.5;
    uv[i * 2] = x / 0.9; uv[i * 2 + 1] = (oben ? z : y) / 0.18;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.userData.holzUV = true;
  return geo;
}

/* ---------- 3. Teile platzieren ---------- */
// Geometrie an einer Ebene dehnen: Eckpunkte jenseits der Ebene verschieben (Ebene liegt in einem ebenen Bereich)
const gedehnt = new Map();
function dehnen(geo, ebene, links, rechts, key) {
  const k = key + '|' + links + '|' + rechts;
  if (gedehnt.has(k)) return gedehnt.get(k);
  const g = geo.clone(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setX(i, x + (x > ebene ? rechts : -links)); }
  p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.shared = true;
  gedehnt.set(k, g); return g;
}
function netz(eintrag, farben, geo = eintrag.geo) {
  const mat = material(eintrag.mat, farben);
  const m = new THREE.Mesh(eintrag.mat === 'buche' ? holzUV(geo) : geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
/** Teil als Gruppe; dehnen: { um, mitte } verbreitert um „um“ Meter an der Bausatz-Ebene (mitte: Verschiebung zurück zur Mitte) */
function teil(B, name, farben, { x = 0, y = 0, z = 0, um = 0, symmetrisch = false, werkstoff = null } = {}) {
  const t = B.teile[name];
  if (!t) throw new Error('Bausatzteil fehlt: ' + name);
  const g = new THREE.Group(); g.name = name; g.position.set(x, y, z);
  for (const e of t.liste) {
    let geo = e.geo;
    if (um) geo = symmetrisch ? dehnen(geo, t.extras.dehnung, um / 2, um / 2, name + e.mat) : dehnen(geo, t.extras.dehnung, 0, um, name + e.mat);
    const m = netz(werkstoff ? { ...e, mat: werkstoff } : e, farben, geo);
    if (um && !symmetrisch) m.position.x = -um / 2;
    g.add(m);
  }
  return g;
}

/* ---------- Beispielbestückung ----------
   Gummistiefel und Arbeitshandschuhe: echte Scans (Poly Haven, CC0). Schutzhelm: als ein Körper nachgebildet
   (ovale Schale, Schirm vorn, Mittelgrat, umlaufende Krempe) in glänzendem ABS – etwa 20 × 24 × 13,5 cm. */
function klon(node) { const c = node.clone(true); c.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return c; }
/** Stiefelpaar, Spitzen nach vorn, nebeneinander auf dem Boden des Abteils (Breite w in m) */
function stiefel(B, w) {
  const q = B.inhalt && B.inhalt.stiefel; if (!q) return null;
  const g = new THREE.Group(); g.name = 'Gummistiefel';
  const einzeln = q.children.length >= 2 ? q.children : [q];
  einzeln.slice(0, 2).forEach((b, k) => {
    const s = klon(b), h = new THREE.Group(); h.add(s);
    const bx = new THREE.Box3().setFromObject(s), size = bx.getSize(new THREE.Vector3());
    if (size.x > size.z) s.rotation.y = -Math.PI / 2;            // Längsachse nach vorn
    const b2 = new THREE.Box3().setFromObject(h), c = b2.getCenter(new THREE.Vector3());
    s.position.sub(new THREE.Vector3(c.x, b2.min.y, c.z));
    const breite = Math.min(0.12, (w - 0.06) / 2);
    h.position.x = (k ? 1 : -1) * breite * 0.55; h.rotation.y = (k ? -1 : 1) * 0.06;
    g.add(h);
  });
  return g;
}
/** Handschuhpaar flach abgelegt, Mitte auf (0, 0, 0) */
function handschuhe(B) {
  const q = B.inhalt && B.inhalt.handschuhe; if (!q) return null;
  const s = klon(q), g = new THREE.Group(); g.name = 'Arbeitshandschuhe'; g.add(s);
  const bx = new THREE.Box3().setFromObject(s), c = bx.getCenter(new THREE.Vector3());
  s.position.sub(new THREE.Vector3(c.x, bx.min.y, c.z));
  const sz = bx.getSize(new THREE.Vector3()), f = Math.min(1, 0.2 / Math.max(sz.x, 0.001));
  g.scale.setScalar(f);
  return g;
}
const HELMFARBEN = ['#ECEAE4', '#EDB800', '#E2E4E5'];
const helmMat = new Map();
let helmGeo = null;
/** Schutzhelm: eine geschlossene Schale (Drehkörper, oval), Schirm vorn und Mittelgrat in die Form eingearbeitet */
function helmGeometrie() {
  // Profil von der Krone bis zur Krempenlippe (r = Abstand zur Achse, y = Höhe), Maße in Metern
  const P = [];
  for (let k = 0; k <= 40; k++) { const a = (k / 40) * Math.PI / 2; P.push([Math.sin(a) * 0.1, 0.036 + Math.cos(a) * 0.11 * (1 - 0.06 * Math.sin(a))]); }
  P.push([0.104, 0.03], [0.112, 0.022], [0.117, 0.017], [0.118, 0.012], [0.113, 0.011], [0.106, 0.016]);
  const geo = new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), 160);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = Math.hypot(v.x, v.z), phi = Math.atan2(v.x, v.z);           // phi = 0: vorn (+z)
    let nr = r, ny = v.y;
    // Schirm: vorn zieht die Krempe weit heraus und neigt sich leicht nach unten
    const vorn = Math.pow(Math.max(0, Math.cos(phi)), 3.2), krempe = THREE.MathUtils.smoothstep(0.034 - v.y, 0, 0.02);
    nr += 0.03 * vorn * krempe; ny -= 0.008 * vorn * krempe;
    // seitlich und hinten schmale, leicht gewölbte Krempe
    nr += 0.004 * (1 - vorn) * krempe;
    // Mittelgrat von vorn nach hinten über die Krone
    const quer = Math.abs(v.x), grat = Math.exp(-Math.pow(quer / 0.007, 2)) * THREE.MathUtils.smoothstep(v.y, 0.06, 0.1);
    nr += 0.0045 * grat; ny += 0.004 * grat * (r < 0.02 ? 1 : 0.6);
    const f = r > 1e-6 ? nr / r : 1;
    pos.setXYZ(i, v.x * f, ny, v.z * f * 1.17);
  }
  geo.computeVertexNormals(); geo.userData.shared = true;
  return geo;
}
function helm(i) {
  helmGeo ||= helmGeometrie();
  const farbe = HELMFARBEN[i % HELMFARBEN.length];
  if (!helmMat.has(farbe)) helmMat.set(farbe, new THREE.MeshPhysicalMaterial({ name: 'Schutzhelm ABS', color: farbe, roughness: 0.46, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.75, side: THREE.DoubleSide }));
  const m = new THREE.Mesh(helmGeo, helmMat.get(farbe)); m.castShadow = true; m.receiveShadow = true;
  const g = new THREE.Group(); g.name = 'Schutzhelm'; g.add(m);
  return g;
}

/* ---------- 4. Aufbau ---------- */
export const UNTERBAU_HOEHE = { bodenstehend: 0, sockel: 0.1, fuesse: 0.15 };
const SOCKEL = 0.1, TUER_WINKEL = THREE.MathUtils.degToRad(100);
/**
 * @param {{ teile: Record<string, any>, extras: any }} B geladener Bausatz
 * @param {{ breite: number, anzahl: number, unterbau: string, fach: string, gehaeuse: string, tuer: string, inhalt?: boolean }} a Auswahl (Breite in mm; inhalt = Beispielbestückung)
 */
export function aufbauen(B, a) {
  const farben = { gehaeuse: a.gehaeuse, tuer: a.tuer };
  const w = a.breite / 1000, n = a.anzahl, W = w * n, plus = w - B.extras.abteilbreite;
  const bank = B.teile.sitzbank.extras;
  const y0 = a.unterbau === 'sitzbank' ? bank.hoehe : (UNTERBAU_HOEHE[a.unterbau] || 0);
  const root = new THREE.Group(); root.name = 'Kleiderspind BA26';
  const korpus = new THREE.Group(); korpus.name = 'Korpus'; korpus.position.y = y0; root.add(korpus);
  const mitte = i => -W / 2 + w * (i + 0.5);

  // Boden, Deckel, Rückwand aus Abteilstücken; Seiten- und Mittelwände, Kabeltüllen
  for (let i = 0; i < n; i++) {
    const lage = i === 0 ? 'links' : i === n - 1 ? 'rechts' : 'mitte';
    for (const t of ['boden', 'deckel', 'rueckwand']) korpus.add(teil(B, `${t}-${lage}`, farben, { x: mitte(i), um: plus }));
  }
  korpus.add(teil(B, 'seite-links', farben, { x: -W / 2 }), teil(B, 'seite-rechts', farben, { x: W / 2 }));
  for (let i = 1; i < n; i++) korpus.add(teil(B, 'mittelwand', farben, { x: -W / 2 + w * i }), teil(B, 'kabeltuelle', farben, { x: -W / 2 + w * i }));

  // Innenleben je Abteil
  const halb = a.fach === 'halb';
  const fach = B.teile.fachboden.extras, stange = B.teile.kleiderstange.extras;
  const stangeY = (stange.min[1] + stange.max[1]) / 2;
  const haken = B.teile.haken.extras.abstaende || [-0.06, 0, 0.06];
  const kleiderstange = (x, dy) => {
    const g = new THREE.Group(); g.position.set(x, dy, 0);
    g.add(teil(B, 'kleiderstange', farben, { um: plus }), teil(B, 'stangenhalter-links', farben, { x: -plus / 2 }), teil(B, 'stangenhalter-rechts', farben, { x: plus / 2 }));
    for (const hx of haken) g.add(teil(B, 'haken', farben, { x: hx * (w / B.extras.abteilbreite) }));
    return g;
  };
  const fachY = (fach.min[1] + fach.max[1]) / 2;
  for (let i = 0; i < n; i++) {
    if (!halb) {
      korpus.add(teil(B, 'fachboden', farben, { x: mitte(i), um: plus }), kleiderstange(mitte(i), 0));
    } else {
      // Zwischenboden auf halber Höhe, darüber und darunter je eine Kleiderstange
      const zb = 0.883;
      korpus.add(teil(B, 'fachboden', farben, { x: mitte(i), y: zb - fachY, um: plus, werkstoff: 'gehaeuse' }));
      // Stangen unterhalb der oberen Lochfelder der Türen, sonst schimmern sie durch die Lochung
      korpus.add(kleiderstange(mitte(i), 1.44 - stangeY), kleiderstange(mitte(i), 0.62 - stangeY));
    }
  }

  // Türen: Drehpunkt an der Bandseite, öffnen nach außen
  const anims = {};
  const variante = `tuer-${a.breite}${halb ? '-halb' : ''}`;
  const tv = B.teile[variante].extras, voll = B.teile[`tuer-${a.breite}`].extras;
  const unten = voll.unterkante, oben = voll.unterkante + voll.hoehe;
  const lagen = halb ? [{ y: unten + tv.hoehe / 2, n: 'unten' }, { y: oben - tv.hoehe / 2, n: 'oben' }] : [{ y: unten + voll.hoehe / 2, n: '' }];
  const richtung = tv.band === 'rechts' ? 1 : -1;
  // Öffnen in zwei Zügen wie von Hand: erst das Schloss eine Vierteldrehung, dann schwenkt die Tür auf
  const weich = t => t * t * (3 - 2 * t), anteil = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  for (let i = 0; i < n; i++) {
    for (const l of lagen) {
      const pivot = new THREE.Group(); pivot.name = `Tür ${i + 1}${l.n ? ' ' + l.n : ''}`;
      pivot.position.set(mitte(i) - tv.mitteX, l.y, tv.z);
      pivot.add(teil(B, variante, farben));
      const schloss = new THREE.Group(); schloss.name = 'Schloss';
      schloss.position.set(...(tv.schloss || [tv.mitteX * 1.7, 0, 0]));
      schloss.add(teil(B, 'schloss', farben));
      pivot.add(schloss);
      korpus.add(pivot);
      const id = `tuer${i + 1}${l.n}`;
      anims[id] = { label: pivot.name, value: 0, door: true, group: 'tueren', groupLabel: 'Türen', set: v => {
        schloss.rotation.z = -richtung * weich(anteil(v, 0, 0.22)) * Math.PI / 2;
        pivot.rotation.y = richtung * weich(anteil(v, 0.16, 1)) * TUER_WINKEL;
      } };
    }
  }

  // Innenleben, Kabeltüllen: im abgespeckten 3D-Export nicht enthalten
  korpus.traverse(o => { if (/^(fachboden|kleiderstange|stangenhalter|haken|kabeltuelle)/.test(o.name)) o.userData.detail = true; });

  // Beispielbestückung (abschaltbar): je Abteil abwechselnd Stiefel, Handschuhe, Schutzhelm
  if (a.inhalt !== false) {
    const inhalt = new THREE.Group(); inhalt.name = 'Beispielbestückung'; inhalt.userData.detail = true; inhalt.userData.beispiel = true;
    const boden = (B.teile['boden-mitte'].extras.max || [0, 0.07])[1];
    const ablage = halb ? 0.883 + 0.0125 : fach.max[1];   // Hutboden bzw. Zwischenboden
    for (let i = 0; i < n; i++) {
      const x = mitte(i), art = i % 3;
      if (art !== 2) { const st = stiefel(B, w); if (st) { st.position.set(x, boden, 0.02); inhalt.add(st); } }
      if (art === 0 || art === 2) { const h = helm(i); h.position.set(x + (art === 2 ? -0.01 : 0.005), ablage, 0.02); h.rotation.y = art === 2 ? -0.35 : 0.25; inhalt.add(h); }
      if (art >= 1) { const hs = handschuhe(B); if (hs) { hs.position.set(x + (art === 2 ? 0.0 : 0.01), art === 2 && !halb ? boden : ablage, art === 2 ? 0.1 : -0.05); hs.rotation.y = art === 2 ? 0.6 : -0.2; inhalt.add(hs); } }
    }
    korpus.add(inhalt);
  }

  // Unterbau
  if (a.unterbau === 'sitzbank') {
    const um = W - 0.9;
    if (Math.abs(um) * 1.02 > bank.spiel) throw new Error('Diese Breite passt nicht zur Sitzbank.');
    root.add(teil(B, 'sitzbank', farben, { y: y0, um, symmetrisch: true }));
  } else if (a.unterbau === 'fuesse') {
    const fx = W / 2 - 0.0235, fz = 0.215, xs = [-fx, fx];
    if (W > 1.0) for (let i = 1; i < n; i++) { const x = -W / 2 + w * i; if (Math.abs(x) < 0.25) xs.push(x); }
    for (const x of xs) for (const z of [-fz, fz]) root.add(teil(B, 'fuss', farben, { x, y: y0, z }));
  } else if (a.unterbau === 'sockel') {
    // Sockel 100 mm, Blende vorn 25 mm zurückgesetzt, in Gehäusefarbe
    const tief = 0.5 - 0.025 - 0.006, geo = new RoundedBoxGeometry(W - 0.01, SOCKEL, tief, 3, 0.002);
    const s = new THREE.Mesh(geo, material('gehaeuse', farben)); s.position.set(0, SOCKEL / 2, -0.25 + 0.003 + tief / 2);
    s.castShadow = true; s.receiveShadow = true; s.userData.dispose = true; s.name = 'Sockel';
    root.add(s);
  }

  // Maße außen (für Zusammenfassung und Bemaßung): ohne geöffnete Türen und Beispielbestückung
  // Korpus-Außenmaße aus Seitenwänden und Unterbau – ohne Schlossknauf, Kabeltülle und Bestückung
  const box = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse(o => { if (/^(seite-|sitzbank|fuss|Sockel)/.test(o.name)) box.expandByObject(o); });
  root.userData.dims = { w: Math.round(W * 1000), h: Math.round(box.max.y * 1000), d: Math.round((box.max.z - box.min.z) * 1000) };
  root.userData.anims = anims;
  // Innenansicht fast frontal, leicht von links oben: die Türen stehen nach 100° als schmale Kanten und verdecken kein Abteil
  root.userData.views = [{ id: 'innen', name: 'Innenraum', open: true, dir: [-0.2, 0.14, 1] }];
  root.userData.masse = { breite: root.userData.dims.w, hoehe: root.userData.dims.h, tiefe: root.userData.dims.d };
  return root;
}
