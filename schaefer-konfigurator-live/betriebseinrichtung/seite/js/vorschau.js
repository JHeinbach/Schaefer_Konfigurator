/* =====================================================================
   Kleiderspind KL26 – Vorschaublase: So sieht die Auswahl an der aktuellen Konfiguration aus
   ---------------------------------------------------------------------
   Verweilt die Maus kurz auf einer Auswahl, erscheint eine kleine Blase mit Bild (klein gerechnet, eigener Ausschnitt je
   Merkmal; Produktgruppe mit offenen Türen der ersten zwei Abteile) und Entscheidungshilfe. Gerechnet wird mit demselben Renderer wie die Bühne in ein eigenes kleines Bild –
   die Bühne selbst bleibt unberührt. Bilder werden gemerkt.
   Inhalt
     1. Kleines Bild rechnen  2. Blase zeigen, platzieren, schließen
   ===================================================================== */
import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { umriss, pose } from './rahmen.js';

const B = 520, H = 390, GRUND = '#EEF0F1', MERKEN = 80;

/**
 * @param {{ stage: () => any, bauen: (werte: Record<string, string>) => THREE.Group | null, darf: () => boolean,
 *   inhalt: (m: string, v: string) => { titel: string, text: string, werte: Record<string, string> | null, schluessel: string, ausschnitt: string } | null }} o
 */
export function createVorschau({ stage, bauen, darf, inhalt }) {
  /* ---------- 1. Bild ---------- */
  let technik = null; const bilder = new Map();
  function aufbauen() {
    if (technik) return technik;
    const S = stage(), scene = new THREE.Scene();
    scene.background = new THREE.Color(GRUND);
    S.scene.traverse(o => { if (o.isLight) { const l = o.clone(); if (o.isDirectionalLight) { scene.add(l, l.target); if (l.castShadow) { l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -1.6, near: 0.5, far: 30 }); l.position.set(-2.6, 8, 4.4); l.target.position.set(0, 0.8, 0); l.shadow.camera.updateProjectionMatrix(); } } else scene.add(l); } });
    const boden = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.16 })); boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; scene.add(boden);
    const hdr = new THREE.WebGLRenderTarget(B, H, { type: THREE.HalfFloatType, samples: 4 }), bild = new THREE.WebGLRenderTarget(B, H, { type: THREE.UnsignedByteType, depthBuffer: false });
    const out = new OutputPass(); out.renderToScreen = false; out.setSize(B, H);
    technik = { scene, hdr, bild, out, cam: new THREE.PerspectiveCamera(28, B / H, 0.05, 60), puffer: new Uint8Array(B * H * 4) };
    return technik;
  }
  function rechnen(werte, ausschnitt) {
    const S = stage(), r = S.renderer, t = aufbauen(), g = bauen(werte); if (!g) return null;
    const offen = ausschnitt === 'innen'; if (offen) for (const a of Object.values(g.userData.anims)) a.set(1);
    // teiloffen (Produktgruppe): Türen der ersten zwei Abteile offen, die übrigen zu – Einteilung und geschlossene Front zugleich
    const teil = ausschnitt === 'teiloffen'; if (teil) for (const [id, a] of Object.entries(g.userData.anims)) if (/^tuer[12](\D|$)/.test(id)) a.set(1);
    t.scene.environment = S.scene.environment; t.scene.environmentIntensity = 0.82;
    t.scene.add(g); g.updateMatrixWorld(true);
    let p = umriss(g), dir = new THREE.Vector3(0.62, 0.2, 1.4);
    if (offen) dir = new THREE.Vector3(0.06, 0.1, 1);
    if (teil) dir = new THREE.Vector3(-0.2, 0.14, 1);
    if (ausschnitt === 'unten') { dir = new THREE.Vector3(0.62, 0.3, 1.3); p = p.filter(v => v.y < 0.95); for (const v of [...p]) if (v.y < 0.1) p.push(v.clone().setY(0.9)); }
    const k = pose(p, dir, { fov: t.cam.fov, aspect: B / H, raender: { links: 0.06, rechts: 0.06, oben: 0.06, unten: 0.07 } });
    t.cam.position.copy(k.position); t.cam.lookAt(k.target); t.cam.updateMatrixWorld();
    const ziel = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, exp = r.toneMappingExposure;
    try {
      r.toneMappingExposure = 1; r.shadowMap.needsUpdate = true;
      r.setRenderTarget(t.hdr); r.clear(); r.render(t.scene, t.cam);
      t.out.render(r, t.bild, t.hdr);
      r.readRenderTargetPixels(t.bild, 0, 0, B, H, t.puffer);
    } finally { r.setRenderTarget(ziel); r.shadowMap.autoUpdate = auto; r.toneMappingExposure = exp; t.scene.remove(g); S.disposeGroup(g); S.renderer.shadowMap.needsUpdate = true; }
    const c = document.createElement('canvas'); c.width = B; c.height = H;
    const x = c.getContext('2d'), d = x.createImageData(B, H);
    for (let y = 0; y < H; y++) d.data.set(t.puffer.subarray((H - 1 - y) * B * 4, (H - y) * B * 4), y * B * 4);
    x.putImageData(d, 0, 0);
    return c;
  }

  /* ---------- 2. Blase ---------- */
  const blase = document.createElement('div'); blase.className = 'vorschau'; blase.setAttribute('role', 'tooltip'); blase.id = 'vorschau'; blase.hidden = true; document.body.append(blase);
  let uhr = 0, ziel = null, warm = 0, zu = 0;
  function platzieren(el) {
    const r = el.getBoundingClientRect(), b = blase.getBoundingClientRect(), rand = 12;
    let x = r.left + r.width / 2 - b.width / 2, unten = false, y = r.top - b.height - 12;
    if (y < (document.getElementById('kopf')?.getBoundingClientRect().bottom || 0) + 8) { y = r.bottom + 12; unten = true; }
    // weder oben noch unten genug Platz: links neben die Auswahl
    if (unten && y + b.height > innerHeight - rand) { y = Math.max(rand, Math.min(innerHeight - b.height - rand, r.top + r.height / 2 - b.height / 2)); x = r.left - b.width - 14; blase.dataset.lage = 'links'; }
    else blase.dataset.lage = unten ? 'unten' : 'oben';
    const gx = Math.max(rand, Math.min(innerWidth - b.width - rand, x));
    blase.style.left = Math.round(gx) + 'px'; blase.style.top = Math.round(y) + 'px';
    blase.style.setProperty('--pfeil', Math.round(Math.max(18, Math.min(b.width - 18, r.left + r.width / 2 - gx))) + 'px');
  }
  function zeigen(el) {
    if (!el.isConnected || !darf()) return;
    const i = inhalt(el.dataset.m, el.dataset.v); if (!i) return;
    let c = null;
    if (i.werte) {
      c = bilder.get(i.schluessel);
      if (!c) { try { c = rechnen(i.werte, i.ausschnitt); } catch (e) { console.warn('Vorschau', e); } if (c) { bilder.set(i.schluessel, c); if (bilder.size > MERKEN) bilder.delete(bilder.keys().next().value); } }
    }
    blase.replaceChildren();
    if (c) blase.append(c);
    const t = document.createElement('div'); t.className = 'vorschau-text';
    const b = document.createElement('b'); b.textContent = i.titel; t.append(b);
    if (i.text) { const s = document.createElement('span'); s.textContent = i.text; t.append(s); }
    blase.append(t); blase.hidden = false; platzieren(el);
    ziel = el; warm = performance.now();
    blase.classList.add('an');
  }
  function schliessen() { clearTimeout(uhr); uhr = 0; zu = performance.now(); if (blase.hidden) return; ziel = null; warm = performance.now(); blase.classList.remove('an'); blase.hidden = true; }
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest?.('[data-m][data-v]');
    if (!el || e.target.closest('.opt-i')) { if (!el || ziel !== el) schliessen(); if (e.target.closest?.('.opt-i')) schliessen(); return; }
    if (el === ziel) return;
    clearTimeout(uhr);
    // kurz verweilen; wandert die Maus von Auswahl zu Auswahl, folgt die Blase schneller
    const schnell = !blase.hidden || performance.now() - warm < 350;
    uhr = setTimeout(() => { uhr = 0; zeigen(el); }, schnell ? 90 : 240);
    if (ziel && ziel !== el) { blase.classList.remove('an'); }
  });
  // nach dem Scrollen genügt eine kleine Mausbewegung über derselben Auswahl
  document.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || uhr || !blase.hidden) return; const el = e.target.closest?.('[data-m][data-v]'); if (el && !e.target.closest('.opt-i') && performance.now() - zu > 250) uhr = setTimeout(() => { uhr = 0; zeigen(el); }, 240); });
  document.addEventListener('pointerdown', () => { schliessen(); zu = performance.now() + 900; });
  addEventListener('scroll', schliessen, { passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') schliessen(); });
  document.documentElement.addEventListener('pointerleave', schliessen);
  return { schliessen, rechnen, leeren() { bilder.clear(); } };
}
