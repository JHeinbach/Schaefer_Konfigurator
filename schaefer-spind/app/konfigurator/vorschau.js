/* =====================================================================
   Konfigurator – Vorschaublase: So sieht die Auswahl an der aktuellen Konfiguration aus
   ---------------------------------------------------------------------
   Verweilt die Maus kurz auf einer Auswahl, erscheint eine kleine Blase mit Bild und Entscheidungshilfe. Den Ausschnitt
   wählt das Paket je Merkmal (P.ausschnitt): ganz, unten, innen (alle Türen offen), teiloffen (Türen der ersten zwei Abteile
   offen), tuer bzw. schloss (Nahaufnahme). Gerechnet wird mit demselben Renderer wie die Bühne in ein eigenes kleines Bild –
   die Bühne selbst bleibt unberührt. Bilder werden gemerkt – aber nur fertige: Lädt eine Textur noch nach (z. B. eine
   Holztextur beim ersten Zeigen), wird das Bild nach dem Laden neu gerechnet und erst dann gemerkt.
   Inhalt
     1. Kleines Bild rechnen  2. Blase zeigen, platzieren, schließen  3. Fertiges Bild für den Warenkorb (rechnenFertig)
   ===================================================================== */
/* Aufgerufen von: app/konfigurator/app.js (createVorschau, rechnenFertig für Merkliste und Warenkorb).
   Abhängigkeit vom Aufbau der Pakete (Namenskonvention, keine Pflicht): Gruppen „Tür 1“, „Tür 2“ … mit einer Gruppe „Schloss“
   für die Nahaufnahmen, Bewegungen „tuer1…“, „tuer2…“ für „teiloffen“. Fehlen sie, zeigt die Blase das ganze Produkt. */
import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { umriss, pose } from './rahmen.js';

/* B × H = 520 × 390 px Bildgröße der Blase (4:3); größer = schärfer, aber mehr Rechenzeit beim Zeigen.
   GRUND Hintergrundfarbe. MERKEN 80 Bilder im Speicher (je ~0,8 MB als Canvas), älteste fallen heraus. */
const B = 520, H = 390, GRUND = '#EEF0F1', MERKEN = 80;

/**
 * @param {{ stage: () => any, bauen: (werte: Record<string, string>) => THREE.Group | null, darf: () => boolean,
 *   inhalt: (m: string, v: string) => { titel: string, text: string, werte: Record<string, string> | null, schluessel: string, ausschnitt: string } | null }} o
 */
export function createVorschau({ stage, bauen, darf, inhalt }) {
  /* ---------- 1. Bild ---------- */
  let technik = null; const bilder = new Map();
  // Eigene kleine Szene (Lichter der Bühne, Schattenboden, Streiflicht) und Puffer einmal anlegen
  function aufbauen() {
    if (technik) return technik;
    const S = stage(), scene = new THREE.Scene();
    scene.background = new THREE.Color(GRUND);
    // Lichter der Bühne übernehmen; Schatten nur in 1024 px und festem Ausschnitt (x ±2,2 m, y −1,6 bis 2,6 m) – sehr große Produkte werfen am Rand keinen Schatten
    S.scene.traverse(o => { if (o.isLight) { const l = o.clone(); if (o.isDirectionalLight) { scene.add(l, l.target); if (l.castShadow) { l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -1.6, near: 0.5, far: 30 }); l.position.set(-2.6, 8, 4.4); l.target.position.set(0, 0.8, 0); l.shadow.camera.updateProjectionMatrix(); } } else scene.add(l); } });
    // Schattenboden 40 × 40 m, Deckkraft 0,16 (etwas heller als auf der Bühne, 0,2)
    const boden = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.16 })); boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; scene.add(boden);
    const hdr = new THREE.WebGLRenderTarget(B, H, { type: THREE.HalfFloatType, samples: 4 }), bild = new THREE.WebGLRenderTarget(B, H, { type: THREE.UnsignedByteType, depthBuffer: false });
    const out = new OutputPass(); out.renderToScreen = false; out.setSize(B, H);
    // Streiflicht nur für Nahaufnahmen: flach von der Seite, damit Prägung, Lochung und Schloss Relief zeigen
    // Streiflicht: nur in Nahaufnahmen an, Stärke 1,6, von rechts (1,6 | 0,5 | 0,45 m neben dem Ziel)
    const streif = new THREE.DirectionalLight('#ffffff', 0); scene.add(streif, streif.target);
    // Kamera wie die Bühne: 28° Öffnungswinkel; near 0,02 m, far 60 m
    technik = { scene, hdr, bild, out, streif, cam: new THREE.PerspectiveCamera(28, B / H, 0.02, 60), puffer: new Uint8Array(B * H * 4) };
    return technik;
  }
  /** Ecken des Nahbereichs: Tür bzw. Schloss der ersten Tür, die eines hat (bei Doppel-Abteilen hält die rechte Tür das Schloss).
      Erwartet im Aufbau eine Gruppe „Schloss“ innerhalb einer Gruppe „Tür 1“, „Tür 2“ …; fehlt sie, zeigt die Blase das ganze Produkt. */
  function nahUmriss(g, art) {
    const kasten = o => { const b = new THREE.Box3(); o.traverse(m => { if (m.isMesh && m.visible && !m.userData.treffer && !m.userData.noFit) b.expandByObject(m); }); return b; };
    const ecken = b => [0, 1].flatMap(i => [0, 1].flatMap(j => [0, 1].map(k => new THREE.Vector3(i ? b.max.x : b.min.x, j ? b.max.y : b.min.y, k ? b.max.z : b.min.z))));
    const schloesser = []; g.traverse(o => { if (o.name === 'Schloss' && o.children.length) schloesser.push(o); });
    const schloss = schloesser[0]; if (!schloss) return null;
    let tuer = schloss; while (tuer.parent && !/^Tür \d/.test(tuer.name)) tuer = tuer.parent;
    const bt = kasten(tuer); if (bt.isEmpty()) return null;
    if (art === 'tuer') {
      // obere 40 cm der Tür, ganze Türbreite: dort sitzen Prägung bzw. Lochfeld; leicht von rechts, damit das Relief Licht fängt
      const b = bt.clone(); b.min.y = Math.max(b.min.y, b.max.y - 0.4); b.max.y += 0.01;
      return { punkte: ecken(b), dir: new THREE.Vector3(0.42, 0.1, 1) };
    }
    const bs = kasten(schloss); if (bs.isEmpty()) return null;
    const c = bs.getCenter(new THREE.Vector3()), b = new THREE.Box3(new THREE.Vector3(c.x - 0.05, c.y - 0.038, bt.max.z - 0.004), new THREE.Vector3(c.x + 0.05, c.y + 0.038, bs.max.z));
    return { punkte: ecken(b), dir: new THREE.Vector3(0.55, 0.18, 1) };
  }
  // Texturen, deren Bild noch lädt (TextureLoader setzt image erst nach dem Laden) – ohne sie wäre z. B. die Buche weiß
  function offeneTexturen(g) {
    const offen = new Set();
    g.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) for (const v of Object.values(m)) if (v && v.isTexture && !v.image) offen.add(v); });
    return [...offen];
  }
  // Bild der Auswahl werte im Ausschnitt rechnen → Canvas (c.unfertig: Texturen laden noch). Nutzt den Renderer der Bühne.
  function rechnen(werte, ausschnitt) {
    const S = stage(), r = S.renderer, t = aufbauen(), g = bauen(werte); if (!g) return null;
    const unfertig = offeneTexturen(g);
    const offen = ausschnitt === 'innen'; if (offen) for (const a of Object.values(g.userData.anims)) a.set(1);
    // teiloffen: Türen der ersten zwei Abteile (Bewegungen „tuer1…“, „tuer2…“) offen, die übrigen zu – Einteilung und geschlossene Front zugleich
    const teil = ausschnitt === 'teiloffen'; if (teil) for (const [id, a] of Object.entries(g.userData.anims)) if (/^tuer[12](\D|$)/.test(id)) a.set(1);
    // Umgebungslicht 0,82 wie die freigestellten Bilder der Bühne
    t.scene.environment = S.scene.environment; t.scene.environmentIntensity = 0.82;
    t.scene.add(g); g.updateMatrixWorld(true);
    // Blickrichtungen je Ausschnitt (Vektor zur Kamera): ganz schräg von rechts, innen fast frontal, teiloffen leicht von links, unten mit Obergrenze 0,95 m
    let p = umriss(g), dir = new THREE.Vector3(0.62, 0.2, 1.4);
    if (offen) dir = new THREE.Vector3(0.06, 0.1, 1);
    if (teil) dir = new THREE.Vector3(-0.2, 0.14, 1);
    if (ausschnitt === 'unten') { dir = new THREE.Vector3(0.62, 0.3, 1.3); p = p.filter(v => v.y < 0.95); for (const v of [...p]) if (v.y < 0.1) p.push(v.clone().setY(0.9)); }
    // Nahaufnahmen: Türausführung = oberer Teil der ersten Tür mit Prägung bzw. Lochung, Schloss = Schloss formatfüllend
    const nah = ausschnitt === 'tuer' || ausschnitt === 'schloss' ? nahUmriss(g, ausschnitt) : null;
    if (nah) { p = nah.punkte; dir = nah.dir; }
    const k = pose(p, dir, { fov: t.cam.fov, aspect: B / H, raender: nah ? { links: 0.03, rechts: 0.03, oben: 0.03, unten: 0.03 } : { links: 0.06, rechts: 0.06, oben: 0.06, unten: 0.07 } });
    t.cam.position.copy(k.position); t.cam.lookAt(k.target); t.cam.updateMatrixWorld();
    t.streif.intensity = nah ? 1.6 : 0;
    if (nah) { t.streif.target.position.copy(k.target); t.streif.position.copy(k.target).add(new THREE.Vector3(1.6, 0.5, 0.45)); t.streif.target.updateMatrixWorld(); }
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
    if (unfertig.length) c.unfertig = unfertig;
    return c;
  }
  // Fehlende Texturen abwarten (höchstens 8 s), dann neu rechnen und das Bild in der offenen Blase tauschen
  // Wartet höchstens 8000 ms auf Texturen, prüft alle 120 ms
  function nachreichen(el, i, unfertig, seit = performance.now()) {
    if (unfertig.some(tx => !tx.image)) { if (performance.now() - seit < 8000) setTimeout(() => nachreichen(el, i, unfertig, seit), 120); return; }
    let c = null; try { c = rechnen(i.werte, i.ausschnitt); } catch (e) { console.warn('Vorschau', e); }
    if (!c) return;
    if (!c.unfertig) { bilder.set(i.schluessel, c); if (bilder.size > MERKEN) bilder.delete(bilder.keys().next().value); }
    if (ziel === el && !blase.hidden) blase.querySelector('canvas')?.replaceWith(c);
  }

  /* ---------- 2. Blase ---------- */
  const blase = document.createElement('div'); blase.className = 'vorschau'; blase.setAttribute('role', 'tooltip'); blase.id = 'vorschau'; blase.hidden = true; document.body.append(blase);
  let uhr = 0, ziel = null, warm = 0, zu = 0;
  // Blase über, unter oder links neben die Auswahl setzen, im Fenster halten; Pfeil zeigt auf die Auswahl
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
  // Blase für die Auswahl el zeigen (Bild aus dem Speicher oder neu gerechnet)
  function zeigen(el) {
    if (!el.isConnected || !darf()) return;
    const i = inhalt(el.dataset.m, el.dataset.v); if (!i) return;
    let c = null;
    if (i.werte) {
      c = bilder.get(i.schluessel);
      if (!c) {
        try { c = rechnen(i.werte, i.ausschnitt); } catch (e) { console.warn('Vorschau', e); }
        if (c?.unfertig) setTimeout(() => nachreichen(el, i, c.unfertig), 120);
        else if (c) { bilder.set(i.schluessel, c); if (bilder.size > MERKEN) bilder.delete(bilder.keys().next().value); }
      }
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
  // Blase schließen
  function schliessen() { clearTimeout(uhr); uhr = 0; zu = performance.now(); if (blase.hidden) return; ziel = null; warm = performance.now(); blase.classList.remove('an'); blase.hidden = true; }
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest?.('[data-m][data-v]');
    if (!el || e.target.closest('.opt-i')) { if (!el || ziel !== el) schliessen(); if (e.target.closest?.('.opt-i')) schliessen(); return; }
    if (el === ziel) return;
    clearTimeout(uhr);
    // kurz verweilen; wandert die Maus von Auswahl zu Auswahl, folgt die Blase schneller
    const schnell = !blase.hidden || performance.now() - warm < 350;
    // Verweildauer bis zur Blase: 240 ms, beim Wandern von Auswahl zu Auswahl (Blase offen oder vor < 350 ms geschlossen) 90 ms
    uhr = setTimeout(() => { uhr = 0; zeigen(el); }, schnell ? 90 : 240);
    if (ziel && ziel !== el) { blase.classList.remove('an'); }
  });
  // nach dem Scrollen genügt eine kleine Mausbewegung über derselben Auswahl
  document.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || uhr || !blase.hidden) return; const el = e.target.closest?.('[data-m][data-v]'); if (el && !e.target.closest('.opt-i') && performance.now() - zu > 250) uhr = setTimeout(() => { uhr = 0; zeigen(el); }, 240); });
  document.addEventListener('pointerdown', () => { schliessen(); zu = performance.now() + 900; });
  addEventListener('scroll', schliessen, { passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') schliessen(); });
  document.documentElement.addEventListener('pointerleave', schliessen);
  /* ---------- 3. Fertiges Bild ----------
     Für gespeicherte Bilder (Merkliste): erst rechnen, wenn alle Texturen da sind (höchstens 8 s warten) */
  async function rechnenFertig(werte, ausschnitt) {
    let c = rechnen(werte, ausschnitt);
    for (const seit = performance.now(); c?.unfertig && performance.now() - seit < 8000;) {
      await new Promise(r => setTimeout(r, 120));
      if (!c.unfertig.some(tx => !tx.image)) c = rechnen(werte, ausschnitt);
    }
    return c;
  }
  return { rechnenFertig };
}
