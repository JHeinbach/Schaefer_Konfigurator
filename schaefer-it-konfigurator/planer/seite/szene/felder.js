/* =====================================================================
   Felder: alle mehrfach stehenden Bausteine eines Raums (Schränke, Kühler, Wände, Systemträger …) als Instanzen
   ---------------------------------------------------------------------
   Je Baustein gibt es zwei Genauigkeiten (anzeige.js, bausteinNetz): nah = wie im Produktkonfigurator, weit = ein Netz mit Farbe je Punkt.
   verteilen(kamera, nah) ordnet jede Instanz nach ihrem Abstand zu und lässt weg, was nicht im Bild ist. Das kostet nur Rechenzeit, wenn sich die
   Zuordnung ändert. Schatten wirft immer das weite Netz mit allen Instanzen, auch mit denen außerhalb des Bildes.
   Instanz: { lage: Matrix4, besitz: { platz, reihe, objekt } }
   art: 'normal' | 'farbe' (einfarbig matt, Farbe je Instanz) | 'geist' (durchscheinend)
   ===================================================================== */
import * as THREE from 'three';
import { bausteinNetz, innenAus } from '../../../werkzeug/bau/anzeige.js';
import { farbWerkstoff, geistWerkstoff } from './werkstoffe.js';

const kugel = new THREE.Sphere();
const lageJetzt = new THREE.Matrix4();
const WEISS = new THREE.Color('#E9ECEE');

/** Ein Baustein mit allen seinen Exemplaren */
class Feld {
  constructor(k, teil, ziel) {
    this.k = k;
    this.teil = teil;
    this.gruppe = new THREE.Group();
    this.gruppe.name = teil.g.name;
    this.stufen = [null, null];
    this.instanzen = [];
    this.merk = '';
    ziel.add(this.gruppe);
  }

  /** Netze einer Stufe anlegen, sobald sie gebraucht werden */
  stufe(i) {
    const platz = this.instanzen.length;
    const da = this.stufen[i];
    if (da && da.platz >= platz) return da;
    if (da) this.stufeWeg(i);
    const groesse = Math.max(platz, Math.ceil((da?.platz || 0) * 1.5));
    const netze = bausteinNetz(this.k, this.teil, i).map(({ geo, mat, name, schatten }) => {
      const m = new THREE.InstancedMesh(geo, mat, groesse);
      m.name = name;
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.count = 0;
      m.userData.stoff = mat;
      m.userData.schatten = i === 1 && schatten;
      m.onBeforeRender = innenAus;
      if (i === 1 && schatten) {
        m.onBeforeShadow = () => { m.userData.count = m.count; m.count = this.instanzen.length; };
        m.onAfterShadow = () => { m.count = m.userData.count; };
      }
      this.gruppe.add(m);
      return m;
    });
    this.stufen[i] = { platz: groesse, netze };
    this.merk = '';
    return this.stufen[i];
  }

  stufeWeg(i) {
    for (const m of this.stufen[i]?.netze || []) { m.removeFromParent(); m.dispose(); }
    this.stufen[i] = null;
  }

  weg() {
    this.stufeWeg(0);
    this.stufeWeg(1);
    this.gruppe.removeFromParent();
  }

  radius() {
    if (this.r == null) {
      kugel.makeEmpty();
      for (const { geo } of bausteinNetz(this.k, this.teil, 1)) kugel.union(geo.boundingSphere);
      this.mitte = kugel.center.clone();
      this.r = Math.max(0.05, kugel.radius);
    }
    return this.r;
  }
}

export function baueFelder(k) {
  const gruppe = new THREE.Group();
  gruppe.name = 'Felder';
  const felder = new Map();
  const versatz = new Map(); // Kennung (Reihe oder Objekt) → [dx, dz, Winkel] in Metern beim Ziehen
  const verborgen = new Set(); // Kennungen, die ein eigenes Modell zeigen
  let art = 'normal';
  let farben = null;
  let geist = 0.3;
  let stand = 0;

  /** liste aus anzeigen(): [{ key, g, tuerStand, lagen }]; besitzVon(lage, g) → Besitzer der Instanz */
  function setzen(liste, besitzVon) {
    const da = new Set();
    for (const teil of liste) {
      da.add(teil.key);
      let f = felder.get(teil.key);
      if (!f) felder.set(teil.key, f = new Feld(k, teil, gruppe));
      f.teil = teil;
      f.instanzen = teil.lagen.map(lage => ({ lage, besitz: besitzVon(lage, teil.g) }));
      f.merk = '';
    }
    for (const [key, f] of felder) if (!da.has(key)) { f.weg(); felder.delete(key); }
    stand++;
  }

  const lageVon = i => {
    const v = versatz.get(i.besitz.reihe) || versatz.get(i.besitz.objekt);
    if (!v) return i.lage;
    lageJetzt.copy(i.lage);
    const e = lageJetzt.elements;
    if (v.dreh) {
      lageJetzt.setPosition(e[12] - v.mx, e[13], e[14] - v.mz);
      lageJetzt.premultiply(new THREE.Matrix4().makeRotationY(v.dreh));
      lageJetzt.setPosition(e[12] + v.mx, e[13], e[14] + v.mz);
    }
    e[12] += v.dx;
    e[14] += v.dz;
    return lageJetzt;
  };
  const istAus = i => verborgen.has(i.besitz.platz) || verborgen.has(i.besitz.objekt);

  const sicht = new THREE.Frustum();
  const vp = new THREE.Matrix4();
  const ort = new THREE.Vector3();
  const auge = new THREE.Vector3();
  let letzte = '';

  /** nah = Abstand in m, bis zu dem fein gezeichnet wird. Rückgabe: true, wenn sich etwas geändert hat */
  function verteilen(kamera, nah) {
    kamera.updateMatrixWorld();
    vp.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse);
    sicht.setFromProjectionMatrix(vp);
    auge.setFromMatrixPosition(kamera.matrixWorld);
    const e = vp.elements;
    const jetzt = `${stand}|${nah}|${art}|${e[0].toFixed(3)}|${e[4].toFixed(3)}|${e[8].toFixed(3)}|${e[5].toFixed(3)}|${auge.x.toFixed(2)}|${auge.y.toFixed(2)}|${auge.z.toFixed(2)}`;
    if (jetzt === letzte) return false;
    letzte = jetzt;
    let anders = false;
    for (const f of felder.values()) {
      const r = f.radius();
      const fein = [];
      const grob = [];
      const rest = [];
      let merk = '';
      f.instanzen.forEach((i, nr) => {
        if (istAus(i)) return;
        ort.copy(f.mitte).applyMatrix4(lageVon(i));
        kugel.center.copy(ort);
        kugel.radius = r;
        if (!sicht.intersectsSphere(kugel)) { rest.push(i); merk += '-'; return; }
        const weit = ort.distanceTo(auge) - r;
        if (art === 'normal' && weit < nah * (i.fein ? 1.12 : 1)) { fein.push(i); i.fein = true; merk += 'f'; } else { grob.push(i); i.fein = false; merk += 'g'; }
        void nr;
      });
      merk += versatz.size ? stand : '';
      if (merk === f.merk) continue;
      if (fein.length || f.stufen[0]) schreiben(f, 0, fein, fein.length);
      schreiben(f, 1, [...grob, ...fein, ...rest], grob.length);
      f.merk = merk;
      anders = true;
    }
    return anders;
  }

  function schreiben(f, stufe, l, zahl) {
    const { netze } = f.stufe(stufe);
    netze.forEach((m, n) => {
      if (!n) { l.forEach((i, j) => lageVon(i).toArray(m.instanceMatrix.array, j * 16)); } else m.instanceMatrix.array.set(netze[0].instanceMatrix.array.subarray(0, l.length * 16));
      m.instanceMatrix.needsUpdate = true;
      m.count = zahl;
      m.userData.alle = l.length;
      if (stufe) m.onBeforeShadow = () => { m.userData.count = m.count; m.count = m.userData.alle; };
      kleiden(m, stufe, l);
    });
  }

  /** Werkstoff nach Darstellung; Farbe je Instanz nach Schrank oder Objekt */
  function kleiden(m, stufe, l) {
    const schatten = !!stufe && m.userData.schatten;
    if (art === 'normal' || !stufe) { m.material = m.userData.stoff; m.instanceColor = null; m.castShadow = schatten; return; }
    if (art === 'geist') { m.material = geistWerkstoff(geist); m.instanceColor = null; m.castShadow = false; return; }
    m.material = farbWerkstoff();
    m.castShadow = schatten;
    if (!m.instanceColor || m.instanceColor.count < m.instanceMatrix.count) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3);
    l.forEach((i, j) => (farben?.get(i.besitz.platz) || farben?.get(i.besitz.objekt) || WEISS).toArray(m.instanceColor.array, j * 3));
    m.instanceColor.needsUpdate = true;
  }

  const neu = () => { stand++; for (const f of felder.values()) f.merk = ''; };
  return {
    gruppe,
    felder,
    setzen,
    verteilen,
    /** farbenMap: Kennung → THREE.Color, nur für art 'farbe' */
    darstellen(neueArt, farbenMap = null, deckkraft = 0.3) { art = neueArt; farben = farbenMap; geist = deckkraft; neu(); },
    /** Reihe oder Objekt um dx, dz (m) versetzt und um den Winkel dreh um mx, mz gedreht zeichnen; null = zurück */
    versetzen(id, v) { if (v) versatz.set(id, v); else if (id) versatz.delete(id); else versatz.clear(); neu(); },
    verbergen(id, aus) { if (aus) verborgen.add(id); else verborgen.delete(id); neu(); },
    alleZeigen() { verborgen.clear(); neu(); },
    /** Schlüssel aller benutzten Bausteine */
    schluessel: () => new Set(felder.keys()),
    /** Baustein, der zu einem Platz oder Objekt gehört und den Schrank selbst zeigt */
    finden(id, passt) {
      for (const f of felder.values()) for (const i of f.instanzen) if ((i.besitz.platz === id || i.besitz.objekt === id) && passt(f.teil)) return { teil: f.teil, lage: i.lage };
      return null;
    },
    dreiecke() { let n = 0; for (const f of felder.values()) for (const s of f.stufen) for (const m of s?.netze || []) n += m.count * m.geometry.index.count / 3; return n; },
  };
}
