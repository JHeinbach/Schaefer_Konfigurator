/* Inhalt: reale Ausdehnung sichtbarer Produktteile; unsichtbare Bedien- und Trefferkörper ausschließen. */
import * as THREE from 'three';
export function sichtbareModellBox(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3(), part = new THREE.Box3();
  root.traverseVisible(o => {
    if (!o.isMesh || o.userData.pick || o.name === 'Trefferkörper') return;
    if ([].concat(o.material).every(m => !m || m.visible === false)) return;
    if(o.isInstancedMesh){o.computeBoundingBox();if(o.boundingBox)box.union(part.copy(o.boundingBox).applyMatrix4(o.matrixWorld));}
    else if(o.geometry){o.geometry.computeBoundingBox();if(o.geometry.boundingBox)box.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));}
  });
  return box;
}
