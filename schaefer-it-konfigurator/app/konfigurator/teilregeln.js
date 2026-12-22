/* 3D-Regeln auf die fertig montierte Ausführung anwenden.
   Inhalt: Oberflächen und Texturkoordinaten, Anordnung je Einbauort, Produkt und Vorschaublase. */
/* Aufgerufen von: app/konfigurator/produkt.js (mitTeileregeln um laden/aufbauen des Pakets). Regeln: „teilregeln“ in produkt.json,
   gepflegt im Admin (app/admin/konfiguration.js), geprüft in gemeinsam/regeln.js. Einheiten: versatz mm, skalierung %, drehung Grad. */
import * as T from 'three';
import { condsHold } from '/gemeinsam/engine.js';
import { regelZiele } from '/gemeinsam/regeln.js';
import { powder } from '../buehne/kit.js';
import { teilquellen } from './modell-lader.js';

// CAD-Netze ohne Texturkoordinaten flächig projizieren. Geteilte Originale nicht verändern.
function mitUV(geo) {
  if (geo.attributes.uv) return geo;
  const g = geo.clone(), p = g.attributes.position, uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2);
  g.userData = { ...geo.userData, shared: false };
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i));
    // Projektion in Metern; die senkrechte Koordinate × 4, passend zu Holzkacheln 1000 × 250 mm (Faser waagrecht)
    uv.setXY(i, x > y && x > z ? p.getZ(i) : p.getX(i), (y > x && y > z ? p.getZ(i) : p.getY(i)) * 4);
  }
  return g.setAttribute('uv', uv);
}

// Alle Materialflächen einer Instanz haben denselben Mittelpunkt. Drehpunkte der Montage bleiben erhalten.
function anordnen(netze, regel) {
  const box = new T.Box3(), teil = new T.Box3();
  for (const o of netze) {
    if (o.matrixAutoUpdate) o.updateMatrix();
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(teil.copy(o.geometry.boundingBox).applyMatrix4(o.matrix));
  }
  const mitte = box.getCenter(new T.Vector3()), ziel = mitte.clone();
  if (regel.versatz) ziel.addScaledVector(new T.Vector3(...regel.versatz), .001);
  const dreh = new T.Euler(...(regel.drehung || [0, 0, 0]).map(T.MathUtils.degToRad));
  const breite = new T.Vector3(...(regel.skalierung || [100, 100, 100])).multiplyScalar(.01);
  const m = new T.Matrix4().compose(ziel, new T.Quaternion().setFromEuler(dreh), breite)
    .multiply(new T.Matrix4().makeTranslation(-mitte.x, -mitte.y, -mitte.z));
  for (const o of netze) o.applyMatrix4(m);
}

/* Wendet alle aktiven Regeln auf die montierte Gruppe an: Oberfläche (RAL, Textur, Farbmerkmal, Bild) und Lage (versatz,
   skalierung, drehung um die Mitte des Bauteils). Nebenwirkung: ändert Material, Geometrie und Matrizen der Netze in root. */
export function anwenden(root, regeln, werte, namen = new Map(), bilder = new Map()) {
  const aktiv = regeln.filter(r => r.enabled !== false && condsHold(r.when, werte));
  if (!aktiv.length) return root;
  const teile = [];
  root.traverse(o => {
    if (!o.isMesh || o.userData.treffer) return;
    const q = o.geometry.userData.teilquelle || (!o.name && namen.get(o.parent?.name));
    if (q) teile.push({ o, q });
  });
  let bewegt = false;
  for (const r of aktiv) {
    const gruppen = new Map(), f = r.oberflaeche, ziele = new Map();
    for (const z of regelZiele(r)) {
      if (!ziele.has(z.pfad)) ziele.set(z.pfad, new Set());
      ziele.get(z.pfad).add(z.nr);
    }
    for (const { o, q } of teile) {
      const knoten = ziele.get(q.pfad);
      if (!knoten) continue;
      // Bei Überschneidungen zählt nur das oberste gewählte Ziel. Jedes Netz wirkt einmal mit.
      const nr = knoten.has(null) ? null : q.nrs.findLast(n => knoten.has(n));
      if (nr === undefined) continue;
      if (f && (!f.material || f.material === q.material)) {
        const mat = f.bild ? bilder.get(f.bild) : powder(f.wert ?? werte[f.merkmal]);
        if (mat) {
          if (mat.map) o.geometry = mitUV(o.geometry);
          o.material = mat;
        }
      }
      if (r.versatz || r.skalierung || r.drehung) {
        // Auch bei gemeinsamem Einbauort hat jedes gewählte Bauteil eine eigene Mitte.
        const gruppe = o.parent?.id + ':' + q.pfad + '#' + nr;
        if (!gruppen.has(gruppe)) gruppen.set(gruppe, []);
        gruppen.get(gruppe).push(o);
      }
    }
    for (const netze of gruppen.values()) { anordnen(netze, r); bewegt = true; }
  }
  if (bewegt) {
    root.updateMatrixWorld(true);
    // Nur den Bildausschnitt anpassen. Katalogmaße und Bestelldaten liefert weiterhin das Paket.
    if (root.userData.rahmen) {
      const box = root.userData.rahmen.makeEmpty();
      root.traverse(o => { if (o.isMesh && !o.userData.noFit) box.expandByObject(o); });
    }
  }
  return root;
}

// Ohne Teileregeln bleibt das Paket unverändert. Texturbilder der Regeln laden einmal mit laden(); Rauheit 0,55.
export function mitTeileregeln(def, produkt) {
  const regeln = def.teilregeln?.filter(r => r.enabled !== false);
  if (!regeln?.length) return produkt;
  const namen = teilquellen(def), bilder = new Map();
  const pfade = new Set(regeln.map(r => r.oberflaeche?.bild).filter(Boolean));
  return {
    ...produkt,
    async laden(...args) {
      const [kit] = await Promise.all([produkt.laden(...args), ...[...pfade].map(async pfad => {
        try {
          const map = await new T.TextureLoader().loadAsync(def.basis + pfad);
          map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping;
          bilder.set(pfad, new T.MeshStandardMaterial({ name: pfad, map, roughness: .55 }));
        } catch (e) { console.warn('Texturbild konnte nicht geladen werden', pfad, e); }
      })]);
      return kit;
    },
    aufbauen(kit, werte, optionen) {
      return anwenden(produkt.aufbauen(kit, werte, optionen), regeln, werte, namen, bilder);
    },
  };
}
