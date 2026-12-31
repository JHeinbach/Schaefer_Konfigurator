/* =====================================================================
   Der Raum als 3D-Datei: GLB für Programme und Webseiten, USDZ für iPhone und iPad
   ---------------------------------------------------------------------
   raumGlb(p, raum, ctx, { fein })   ganzer Raum. fein = false: ohne Kleinteile unter 3 cm
   raumUsdz(p, raum, ctx)            nur die Technik, auf dem Boden stehend, in echter Größe (AR). Ohne Kleinteile unter 8 cm
   netzRaum(p, raum, ctx, o)         gemeinsame Vorstufe → { szene, zahlen }
   Meter, y nach oben, Nullpunkt Raummitte auf dem Rohboden (USDZ: auf dem Doppelboden).
   Jeder Schrank und jeder Kühler ist ein eigener Knoten mit seinem Platznamen. Gleiche Teile liegen nur einmal in der Datei.
   Das Lochblech rechnet auf dem Bildschirm der Shader; in der Datei übernimmt es ein kleines, wiederholtes Lochbild mit denselben Maßen.
   ===================================================================== */
import * as THREE from 'three';
import { createBaukasten } from '/app/konfigurator/baukasten.js';
import { anzeigen } from '../../../werkzeug/bau/anzeige.js';
import { dinge, dingName, dingSuche } from '../../kern/ausgabe/dinge.js';
import { lochkachel, netzSparen } from '../../kern/ausgabe/netz.js';
import { usdzRichten } from '../../kern/ausgabe/usdz.js';
import { raumModell } from '../../kern/bau.js';
import { dateiVon } from './dateien.js';

/* ---------- Werkstoffe ---------- */
/** Lochgröße und Teilung stehen im Schlüssel des Shaders (anzeige.js, lochWerkstoff) */
function lochbild(m) {
  if (!m.name.startsWith('Lochblech')) return null;
  const teile = m.customProgramCacheKey().split('|').slice(-4);
  const [loch, teilung] = [Number(teile[1]), Number(teile[2])];
  return loch > 0 && teilung > loch ? { form: teile[0], loch, teilung } : null;
}
function lochTextur(l, farbe) {
  const k = lochkachel(l);
  const punkte = 64;
  const c = document.createElement('canvas');
  c.width = punkte * 2;
  c.height = punkte;
  const x = c.getContext('2d');
  x.fillStyle = `#${farbe.getHexString()}`;
  x.fillRect(0, 0, c.width, c.height);
  x.setTransform(c.width / k.breite, 0, 0, c.height / k.hoehe, c.width / 2, c.height / 2);
  x.globalCompositeOperation = 'destination-out';
  for (const [a, b] of k.loecher) {
    x.beginPath();
    if (l.form === 'rund') x.arc(a, b, l.loch / 2, 0, Math.PI * 2);
    // Sechseck mit der Schlüsselweite l.loch, Seiten oben und unten waagerecht
    else for (let i = 0; i < 6; i++) x.lineTo(a + l.loch / Math.sqrt(3) * Math.cos(i * Math.PI / 3), b + l.loch / Math.sqrt(3) * Math.sin(i * Math.PI / 3));
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Klarer Name statt des inneren Schlüssels eines Bildes */
const UMLAUT = { Buerste: 'Bürste', Weiss: 'Weiß' };
const werkstoffName = n => {
  if (n.startsWith('Bild ')) return 'Bild';
  if (n.startsWith('Lochblech')) return 'Lochblech';
  const [art, ...rest] = n.replace(/^(\w+):#/, '$1 #').replace(/^\w/, b => b.toUpperCase()).split(' ');
  return [UMLAUT[art] || art, ...rest].join(' ');
};
function werkstoffe() {
  const da = new Map();
  return m => {
    if (da.has(m)) return da.get(m);
    const loch = lochbild(m);
    const key = [m.name, m.color?.getHexString(), m.roughness, m.metalness, m.opacity, loch?.loch].join('|');
    if (!da.has(key)) {
      const n = new THREE.MeshStandardMaterial({ name: werkstoffName(m.name), color: m.color || '#ffffff', roughness: m.roughness ?? 0.6, metalness: m.metalness ?? 0, transparent: m.transparent, opacity: m.opacity, side: m.side, map: m.map || null });
      if (m.name.startsWith('Bild boden|')) n.color.set('#C6CBCF');
      if (m.emissive && m.emissiveIntensity > 0 && (m.emissive.getHex() || m.emissiveMap)) {
        n.emissive.copy(m.emissive).multiplyScalar(Math.min(1, m.emissiveIntensity));
        n.emissiveMap = m.emissiveMap;
      }
      if (loch) {
        n.map = lochTextur(loch, m.color);
        n.color.set('#ffffff');
        n.opacity = 1;
        n.transparent = true;
      }
      n.userData = {};
      da.set(key, { mat: n, loch });
    }
    da.set(m, da.get(key));
    return da.get(key);
  };
}

/* ---------- Netze ---------- */
/** Dreiecke unter dem Doppelboden weglassen (Unterbau, Stecker): lage = Ort des ersten Exemplars, der Unterbau steht überall gleich hoch */
function ohneUnterbau(geo, lage, boden) {
  const [P, e] = [geo.attributes.position, lage.elements];
  const index = geo.index?.array || Uint32Array.from({ length: P.count }, (_, i) => i);
  const unten = Uint8Array.from({ length: P.count }, (_, i) => (e[1] * P.getX(i) + e[5] * P.getY(i) + e[9] * P.getZ(i) + e[13] < boden + 0.002 ? 1 : 0));
  if (!unten.includes(1)) return index;
  const aus = [];
  for (let i = 0; i < index.length; i += 3) if (!(unten[index[i]] && unten[index[i + 1]] && unten[index[i + 2]])) aus.push(index[i], index[i + 1], index[i + 2]);
  return Uint32Array.from(aus);
}
function alsNetz(geo, loch, klein, index) {
  const a = geo.attributes;
  let uv = a.uv?.array || null;
  if (loch && a.feld) {
    // feld = Lage auf dem Lochfeld in mm, die Mitte des Felds liegt auf einem Loch
    const k = lochkachel(loch);
    uv = new Float32Array(a.position.count * 2);
    for (let i = 0; i < a.position.count; i++) {
      uv[i * 2] = a.feld.getX(i) / k.breite + 0.5;
      uv[i * 2 + 1] = a.feld.getY(i) / k.hoehe + 0.5;
    }
  }
  const n = netzSparen({ position: a.position.array, normal: a.normal.array, uv, index }, { klein: uv ? 0 : klein });
  if (!n) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(n.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n.normal, 3));
  if (n.uv) g.setAttribute('uv', new THREE.BufferAttribute(n.uv, 2));
  g.setIndex(new THREE.BufferAttribute(n.position.length / 3 > 65535 ? n.index : Uint16Array.from(n.index), 1));
  return g;
}
export async function netzRaum(p, raum, ctx, { klein = 0, mitRaum = true } = {}) {
  await ctx.weiter(0.02, 'Raum wird gebaut');
  const w = anzeigen(createBaukasten({ basis: '/', name: 'Raum' }), raumModell(p, raum, {}));
  w.updateMatrixWorld(true);
  const szene = new THREE.Scene();
  szene.name = raum.name || 'Raum';
  if (!mitRaum) szene.position.y = -raum.doppelboden / 1000;
  const knoten = new Map();
  const knotenFuer = name => {
    if (!knoten.has(name)) {
      const g = new THREE.Group();
      g.name = name;
      knoten.set(name, g);
      szene.add(g);
    }
    return knoten.get(name);
  };
  const finde = dingSuche(dinge(p, raum));
  const stoff = werkstoffe();
  const netze = new Map();
  const alle = [];
  w.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.position || [].concat(o.material)[0].visible === false) return;
    // Weg von oben: Bereich (Technik, Raum, Freie Objekte), darunter Reihe, Kaltgang oder Trasse
    const pfad = [];
    for (let q = o; q && q !== w; q = q.parent) pfad.unshift(q);
    const [oben, teil] = pfad;
    const bereich = o.name.startsWith('Doppelboden') ? 'Doppelboden' : oben.isMesh ? 'Technik' : oben.name === 'Technik' && teil && !teil.isMesh ? teil.name : oben.name || 'Technik';
    if (!mitRaum && ['Raum', 'Doppelboden'].includes(bereich)) return;
    // Bausteine hängen direkt am Modell und haben die Lage ihres Schranks. Was fest zu einer Reihe oder zum Gang gehört, bleibt dort
    alle.push({ o, bereich, amSchrank: bereich !== 'Doppelboden' && (oben === o || oben.name === 'Freie Objekte') });
  });
  const zahlen = { dreiecke: 0, gezeichnet: 0, knoten: 0 };
  const lage = new THREE.Matrix4();
  for (const [i, { o, bereich, amSchrank }] of alle.entries()) {
    if (i % 25 === 0) await ctx.weiter(0.1 + 0.6 * i / alle.length, 'Formen entstehen');
    const { mat, loch } = stoff([].concat(o.material)[0]);
    if (!netze.has(o.geometry)) {
      if (o.isInstancedMesh) o.getMatrixAt(0, lage), lage.premultiply(o.matrixWorld);
      else lage.copy(o.matrixWorld);
      const g = alsNetz(o.geometry, loch, klein, mitRaum || !raum.doppelboden ? o.geometry.index?.array : ohneUnterbau(o.geometry, lage, raum.doppelboden / 1000));
      netze.set(o.geometry, g);
      if (g) zahlen.dreiecke += g.index.count / 3;
    }
    const geo = netze.get(o.geometry);
    if (!geo) continue;
    for (let n = 0; n < (o.isInstancedMesh ? o.count : 1); n++) {
      if (o.isInstancedMesh) o.getMatrixAt(n, lage), lage.premultiply(o.matrixWorld);
      else lage.copy(o.matrixWorld);
      const ding = !amSchrank ? null : finde(lage.elements[12] * 1000, lage.elements[14] * 1000);
      const m = new THREE.Mesh(geo, mat);
      m.name = o.name.split(' · ')[0];
      lage.decompose(m.position, m.quaternion, m.scale);
      knotenFuer(ding ? dingName(ding) : bereich).add(m);
      zahlen.knoten++;
      zahlen.gezeichnet += geo.index.count / 3;
    }
  }
  w.traverse(o => {
    if (o.isMesh && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
  szene.updateMatrixWorld(true);
  return { szene, zahlen };
}

/* ---------- Dateien ---------- */
/** USDZ ist Text: Zahlen kurz schreiben (Punkte auf 1/10 mm, Normalen auf 1/1000), das halbiert die Datei. Der Exporter fragt je Wert nach toPrecision() */
class KurzeZahlen extends THREE.BufferAttribute {
  constructor(a, faktor) {
    super(a.array, a.itemSize);
    this.faktor = faktor;
  }
  kurz(i) {
    const v = Math.round(this.array[i] * this.faktor) / this.faktor;
    return { toPrecision: () => String(v) };
  }
  getX(i) { return this.kurz(i * 3); }
  getY(i) { return this.kurz(i * 3 + 1); }
  getZ(i) { return this.kurz(i * 3 + 2); }
}
export async function raumGlb(p, raum, ctx, { fein = false } = {}) {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const { szene } = await netzRaum(p, raum, ctx, { klein: fein ? 0 : 0.03 });
  await ctx.weiter(0.75, 'Datei wird geschrieben');
  const inhalt = await new GLTFExporter().parseAsync(szene, { binary: true, onlyVisible: true, maxTextureSize: 2048 });
  return { inhalt, name: dateiVon(p, raum, '3D-Modell', 'glb'), typ: 'model/gltf-binary' };
}
export async function raumUsdz(p, raum, ctx) {
  const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js');
  const { szene } = await netzRaum(p, raum, ctx, { klein: 0.08, mitRaum: false });
  szene.traverse(o => {
    if (!o.isMesh || o.geometry.attributes.position.faktor) return;
    o.geometry.setAttribute('position', new KurzeZahlen(o.geometry.attributes.position, 1e4));
    o.geometry.setAttribute('normal', new KurzeZahlen(o.geometry.attributes.normal, 1e3));
    o.material.side = THREE.FrontSide;
  });
  await ctx.weiter(0.75, 'Datei wird geschrieben');
  const inhalt = usdzRichten(await new USDZExporter().parseAsync(szene, { quickLookCompatible: true, maxTextureSize: 1024 }));
  return { inhalt, name: dateiVon(p, raum, 'AR', 'usdz'), typ: 'model/vnd.usdz+zip' };
}
