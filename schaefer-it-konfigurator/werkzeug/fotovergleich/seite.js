/* Zeichnet einen Schrank mit der aus einem Produktfoto zurückgerechneten Kamera; geladen von werkzeug/fotovergleich.mjs */
import * as THREE from 'three';
import { createBaukasten } from '/app/konfigurator/baukasten.js';
import { anzeigen } from '/werkzeug/bau/anzeige.js';
import { Bau } from '/werkzeug/bau/kern.js';
import { schrank, griff } from '/werkzeug/bau/is1.js';
import { koerperLaden } from '/werkzeug/bau/koerper.js';
import { rackBauen } from '/werkzeug/bau/rack.js';
import { raumBauen } from '/werkzeug/bau/raum.js';
import * as einbau from '/werkzeug/bau/einbau.js';
import { geraet } from '/werkzeug/bau/technik.js';
function studio() { const s = new THREE.Scene(), m = (c, i) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m('#cfd3d6', 0.75)));
  const f = (w, h, x, y, z, i) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m('#fff', i)); p.position.set(x, y, z); p.lookAt(0, 1, 0); s.add(p); }; f(6, 6, 0, 8, 2, 3.2); f(4, 7, 7, 3, 4, 2.4); f(3, 7, -7, 3, 5, 1.3); f(20, 20, 0, -6, 0, 0.7); return s; }
const k = createBaukasten({ name: 'x', basis: '/' });
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: false }); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; document.body.append(r.domElement);
const pm = new THREE.PMREMGenerator(r), env = pm.fromScene(studio(), 0.02).texture;
window.zeichnen = a => {
  const z = a.zoom || 1, [ax, ay, aw, ah] = a.ausschnitt || [0, 0, a.W, a.H]; r.setPixelRatio(1); r.setSize(Math.round(aw * z), Math.round(ah * z)); r.toneMappingExposure = a.hell || 1; r.setClearColor(a.grund || '#ffffff', a.durch ? 0 : 1);
  const sz = new THREE.Scene(); sz.environment = env; sz.environmentIntensity = a.env ?? 0.75; const l = new THREE.DirectionalLight('#fff', a.licht ?? 1.6); l.position.set(...(a.von || [1.5, 3.2, 4])); l.castShadow = true; l.shadow.mapSize.set(4096, 4096); Object.assign(l.shadow.camera, a.raum ? { left: -9, right: 9, top: 9, bottom: -9, near: -12, far: 24 } : { left: -2, right: 2, top: 2.6, bottom: -1, near: 0.1, far: 12 }); l.shadow.bias = -0.0003; l.shadow.normalBias = 0.002; l.target.position.set(0, 1, 0); sz.add(l, l.target);
  let g, y0 = a.y0 ?? 16;
  // a.o: Schrank · a.werte: Auswahl des Produkts · a.raum: Auswahl des Serverraums · a.teil: ['griff', art] | ['zukauf', id] | ['einbau', Funktion, Angaben] | ['geraet', Kennung]
  { let b = new Bau('Schrank'); if (a.raum) { b = raumBauen(a.raum); y0 = 0; } else if (a.werte) { b = rackBauen(a.werte); y0 = 0; } else if (a.teil) { y0 = 0; const [art, n, o] = a.teil; if (art === 'griff') griff(b, b.wurzel, 0, 0, n, { aufdruck: true }); else if (art === 'zukauf') b.zukauf(n); else if (art === 'geraet') geraet(b, b.wurzel, n, [0, 0, 0]); else einbau[n](b, b.wurzel, { stoff: 'lack:7035', ...o }); } else y0 = schrank(b, a.o).y0; g = anzeigen(k, b); }
  for (const [id, v] of Object.entries(a.tuer || {})) g.userData.anims[id]?.set(v);
  const w = new THREE.Group(); w.add(g); w.rotation.y = (a.dreh || 0) * Math.PI / 180; sz.add(w);
  if (a.kanten) { w.updateMatrixWorld(true); const l2 = []; g.traverse(o => { if (o.isMesh && o.visible && o.layers.mask === 1) l2.push(o); }); for (const o of l2) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 25), new THREE.LineBasicMaterial({ color: a.kanten })); o.add(e); o.material = new THREE.MeshBasicMaterial({ color: '#fff', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, transparent: o.material.transparent, opacity: 0.0 + (o.material.transparent ? 0.05 : 1) }); } }
  const c = new THREE.Camera();
  if (a.kamera) { const [f, cx, cy, an, tx, ty, tz] = a.kamera, C = Math.cos(an), S = Math.sin(an), m = 0.001, n = 0.5, fern = 30, W = aw, H = ah, X = cx - ax, Y = cy - ay;
    c.matrixAutoUpdate = false; const v = new THREE.Matrix4().set(C, 0, -S, tx * m, 0, 1, 0, -(ty + y0) * m, S, 0, C, -tz * m, 0, 0, 0, 1); c.matrix.copy(v).invert(); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(v); c.matrixWorldAutoUpdate = false; c.matrix.decompose(c.position, c.quaternion, c.scale);
    c.projectionMatrix.set(2 * f / W, 0, -(2 * X / W - 1), 0, 0, 2 * f / H, -(1 - 2 * Y / H), 0, 0, 0, -(fern + n) / (fern - n), -2 * fern * n / (fern - n), 0, 0, -1, 0); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); r.render(sz, c);
  } else { const p = new THREE.PerspectiveCamera(a.fov || 24, aw / ah, 0.05, 90); p.position.set(...a.auge.map(v => v / 1000)); p.lookAt(...a.ziel.map(v => v / 1000)); r.render(sz, p); }
  window.letzt = g; window.zeichnung = { ...r.info.render }; return r.domElement.toDataURL('image/png');
};
await koerperLaden(n => fetch('/werkzeug/bau/koerper/' + n).then(r => r.json())); window.bereit = true;
