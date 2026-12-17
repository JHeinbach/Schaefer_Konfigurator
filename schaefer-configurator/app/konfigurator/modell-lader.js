/* Herkunft der Teile im zusammengebauten Produkt.
   Inhalt: GLB-Knotennummern am Netz behalten, auch wenn ein Paket es streckt, klont oder neu lackiert.
   Die Importmap benutzt diesen Lader auch für bestehende Pakete mit eigenem GLTFLoader. */
/* Aufgerufen von: app/konfigurator/baukasten.js (k.modell) und über die Importmap in app/konfigurator.html: Pakete, die
   three/addons/loaders/GLTFLoader.js selbst importieren, bekommen diese Klasse (scopes → /pakete/). app/konfigurator/teilregeln.js
   braucht die Knotennummern, um Teileregeln auf das richtige Bauteil anzuwenden. */
import { GLTFLoader as Basis } from 'three/addons/loaders/GLTFLoader.js';

// Paketordner (def.basis) → Map Knotenname → Herkunft (null, wenn der Name mehrfach vorkommt)
const pakete = new Map();

// Ein Paket anmelden; ab dann markiert der Lader alle GLBs unter seiner Adresse
export function teilquellen(def) {
  const namen = new Map();
  pakete.set(def.basis, namen);
  return namen;
}

// Hängt an jede Geometrie userData.teilquelle = { pfad, nrs (Knotennummern vom Netz bis zur Wurzel), material }
export function markieren(gltf, pfad, namen) {
  const gesehen = new Set();
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const nrs = [];
    for (let k = o; k; k = k.parent) {
      const nr = gltf.parser.associations.get(k)?.nodes;
      if (nr !== undefined) nrs.push(nr);
    }
    const quelle = { pfad, nrs, material: o.material.name };
    // Mehrere Knoten dürfen im GLB dasselbe Netz benutzen, haben aber verschiedene Regeln.
    if (gesehen.has(o.geometry)) o.geometry = o.geometry.clone();
    gesehen.add(o.geometry);
    o.geometry.userData = { ...o.geometry.userData, teilquelle: quelle };
    // Manche Pakete schneiden das Blech komplett neu und behalten nur den Gruppennamen.
    // Nur bei einer eindeutigen Zuordnung zu einem einzigen Netz ist dieser Rückgriff möglich.
    const name = gltf.parser.json.nodes[nrs[0]]?.name;
    if (name && namen) namen.set(name, namen.has(name) ? null : quelle);
  });
}

export class GLTFLoader extends Basis {
  load(url, fertig, fortschritt, fehler) {
    const pfad = new URL(url, location.href).pathname;
    const basis = [...pakete.keys()].find(b => pfad.startsWith(b));
    if (!basis) return super.load(url, fertig, fortschritt, fehler);
    return super.load(url, gltf => {
      markieren(gltf, pfad.slice(basis.length), pakete.get(basis));
      fertig(gltf);
    }, fortschritt, fehler);
  }
}
