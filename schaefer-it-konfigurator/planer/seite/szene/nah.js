/* =====================================================================
   Nahansicht: Schränke, Kühler und Wände in der Nähe der Kamera in voller Genauigkeit
   ---------------------------------------------------------------------
   Der Raum steht in der Fernansicht (echte Formen, ohne Schrauben und kleine Löcher). Was näher als NAH ist, tauscht diese Datei gegen
   dasselbe Modell wie im Produktkonfigurator aus. Die volle Fassung entsteht einmal je Bauart (Bau.genau, genaueNetze) und erst, wenn die
   Kamera ruht; danach wechselt sie sofort.
     setzen(w)            neues Raummodell (Rückgabe von anzeigen()); was schon nah war, bleibt es
     pflegen(kamera, o)   auswählen und tauschen; o.bauen = false: nur, was fertig ist. Rückgabe: { anders, offen }
     aus(ja)              abschalten, z. B. für die durchscheinende Ansicht
     bremsen()            Rechner ist zu langsam: weniger Schränke zugleich
   ===================================================================== */
import * as THREE from 'three';
import { genaueNetze, innenPlatz } from '../../../werkzeug/bau/anzeige.js';

/** Abstand der Kamera zur Hülle in m: bis hier hin wird getauscht, zurück erst etwas weiter weg */
const NAH = 5;
const ZURUECK = 6.2;
/** Dreiecke zugleich in der Nahansicht */
const MENGE = 7e6;
const WEG = new THREE.Matrix4().makeScale(0, 0, 0);

export function baueNah(baukasten) {
  const gruppe = new THREE.Group();
  gruppe.name = 'Nahansicht';
  const fertig = new Map(); // Baustein → { netze, zahl }
  const plaetze = [];
  const kugel = new THREE.Sphere();
  const sicht = new THREE.Frustum();
  const vp = new THREE.Matrix4();
  const auge = new THREE.Vector3();
  const ort = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  let bau = null;
  let exemplare = [];
  let menge = MENGE;
  let still = false;

  const kennung = e => `${e.key}@${e.lage.elements.slice(12, 15).map(v => v.toFixed(3)).join()}`;
  const platzFrei = () => {
    let p = plaetze.find(q => !q.e);
    if (!p) plaetze.push(p = { e: null, gruppe: new THREE.Group(), innen: innenPlatz(`nah${plaetze.length}`) });
    return p;
  };
  const fernZeigen = (e, ja) => {
    for (const { m, i } of e.netze) {
      if (!m.isInstancedMesh) { m.visible = ja; continue; }
      m.setMatrixAt(i, ja ? e.lage : WEG);
      m.instanceMatrix.needsUpdate = true;
    }
  };
  function holen(e) {
    if (fertig.has(e.key)) return fertig.get(e.key);
    const g = bau.genau(e.key);
    if (!g) return null;
    const netze = genaueNetze(baukasten, g, bau.tuerStand || 0);
    const f = { g, netze, zahl: netze.reduce((s, n) => s + n.geo.index.count / 3 * n.lagen.length, 0) };
    fertig.set(e.key, f);
    return f;
  }
  function tauschen(e, f) {
    const p = platzFrei();
    p.e = e;
    e.nah = p;
    p.innen.stellen(f.g, bau.tuerStand || 0, e.lage);
    for (const n of f.netze) {
      const mat = n.stoff ? n.stoff(p.innen.eigen) : n.mat;
      const viele = n.lagen.length > 1;
      const m = viele ? new THREE.InstancedMesh(n.geo, mat, n.lagen.length) : new THREE.Mesh(n.geo, mat);
      if (viele) { n.lagen.forEach((l, i) => m.setMatrixAt(i, l)); m.computeBoundingSphere(); } else { m.matrix.copy(n.lagen[0]); m.matrix.decompose(m.position, m.quaternion, m.scale); }
      m.name = n.name;
      m.castShadow = n.schatten;
      m.receiveShadow = true;
      p.gruppe.add(m);
    }
    e.lage.decompose(p.gruppe.position, p.gruppe.quaternion, p.gruppe.scale);
    gruppe.add(p.gruppe);
    p.gruppe.updateMatrixWorld(true);
    fernZeigen(e, false);
  }
  function zurueck(e, zeigen = true) {
    const p = e.nah;
    if (!p) return;
    for (const m of p.gruppe.children) if (m.isInstancedMesh) m.dispose();
    p.gruppe.clear();
    p.gruppe.removeFromParent();
    p.e = null;
    e.nah = null;
    if (zeigen) fernZeigen(e, true);
  }
  const alleZurueck = () => { for (const p of plaetze) if (p.e) zurueck(p.e); };
  const wegwerfen = f => { for (const n of f.netze) if (n.eigen) n.geo.dispose(); };

  /** Hülle in eigener Lage, aus den Netzen der Fernansicht */
  function huelle(e) {
    if (e.huelle) return e.huelle;
    const h = new THREE.Box3();
    for (const { m } of e.netze) h.union(m.geometry.boundingBox);
    return (e.huelle = h);
  }

  return {
    gruppe,
    setzen(w) {
      const vorher = new Set(plaetze.filter(p => p.e).map(p => kennung(p.e)));
      for (const p of plaetze) if (p.e) zurueck(p.e, false);
      bau = w.userData.bau;
      exemplare = w.userData.exemplare || [];
      const da = new Set(exemplare.map(e => e.key));
      for (const [key, f] of fertig) if (!da.has(key)) { wegwerfen(f); fertig.delete(key); }
      if (!still) for (const e of exemplare) if (vorher.has(kennung(e)) && fertig.has(e.key)) tauschen(e, fertig.get(e.key));
    },
    leeren() { for (const p of plaetze) if (p.e) zurueck(p.e, false); for (const f of fertig.values()) wegwerfen(f); fertig.clear(); exemplare = []; bau = null; },
    aus(ja) { still = ja; if (ja) alleZurueck(); },
    bremsen() { menge = Math.max(1.5e6, menge * 0.65); },
    pflegen(kamera, { bauen = true } = {}) {
      if (!bau || still) return { anders: false, offen: false };
      kamera.updateMatrixWorld();
      sicht.setFromProjectionMatrix(vp.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
      auge.setFromMatrixPosition(kamera.matrixWorld);
      const l = [];
      for (const e of exemplare) {
        const h = huelle(e);
        const weit = h.distanceToPoint(ort.copy(auge).applyMatrix4(inv.copy(e.lage).invert()));
        h.getBoundingSphere(kugel).applyMatrix4(e.lage);
        const sichtbar = sicht.intersectsSphere(kugel);
        if (weit > (e.nah ? ZURUECK : NAH) || (!sichtbar && !e.nah)) { if (e.nah) l.push({ e, weit: Infinity }); continue; }
        l.push({ e, weit: weit + (sichtbar ? 0 : NAH) });
      }
      l.sort((a, b) => a.weit - b.weit);
      let summe = 0;
      let anders = false;
      let offen = false;
      const rein = [];
      for (const { e, weit } of l) {
        if (weit === Infinity) { zurueck(e); anders = true; continue; }
        let f = fertig.get(e.key);
        if (!f) {
          // Höchstens eine Bauart je Aufruf, damit nichts ruckelt
          if (!bauen || offen) { offen = true; continue; }
          f = holen(e);
          offen = true;
          if (!f) continue;
        }
        summe += f.zahl;
        if (summe > menge) { if (e.nah) { zurueck(e); anders = true; } continue; }
        if (!e.nah) rein.push([e, f]);
      }
      for (const [e, f] of rein) { tauschen(e, f); anders = true; }
      return { anders, offen };
    },
    stand: () => ({ zahl: plaetze.filter(p => p.e).length, bauarten: fertig.size, dreiecke: Math.round(plaetze.reduce((s, p) => s + (p.e ? fertig.get(p.e.key).zahl : 0), 0)) }),
  };
}
