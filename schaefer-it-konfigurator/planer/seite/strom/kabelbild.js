/* Kabel im 3D-Raum: alle Wege als feine Linien, das gewählte Kabel dick mit laufendem Punkt */
const GRUPPE = 'strom-kabel';
const punkt3 = p => [p[0] / 1000, p[1] / 1000, p[2] / 1000];

export function kabelBild(api) {
  const { THREE } = api;
  let ende = null;
  function zeichnen(kabel, gewaehlt) {
    ende?.();
    ende = null;
    api.gruppeLeeren(GRUPPE);
    const g = api.gruppe(GRUPPE);
    const farben = new Map();
    for (const k of kabel) {
      if (k === gewaehlt || k.punkte.length < 2) continue;
      if (!farben.has(k.farbe)) farben.set(k.farbe, []);
      const l = farben.get(k.farbe);
      for (let i = 1; i < k.punkte.length; i++) l.push(...punkt3(k.punkte[i - 1]), ...punkt3(k.punkte[i]));
    }
    for (const [farbe, orte] of farben) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(orte, 3));
      const linien = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: farbe, transparent: true, opacity: gewaehlt ? 0.16 : 0.75, depthWrite: false }));
      linien.renderOrder = 20;
      g.add(linien);
    }
    if (gewaehlt?.punkte.length > 1) ende = hervorheben(g, gewaehlt);
    api.neuZeichnen();
  }
  function hervorheben(g, k) {
    const orte = k.punkte.map(p => new THREE.Vector3(...punkt3(p)));
    const stoff = new THREE.MeshBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true });
    const r = 0.013;
    const stab = new THREE.CylinderGeometry(r, r, 1, 10);
    const kugel = new THREE.SphereGeometry(r, 12, 8);
    const oben = new THREE.Vector3(0, 1, 0);
    const laengen = [0];
    for (let i = 0; i < orte.length; i++) {
      const eck = new THREE.Mesh(kugel, stoff);
      eck.position.copy(orte[i]);
      if (i === 0 || i === orte.length - 1) eck.scale.setScalar(2.6);
      eck.renderOrder = 30;
      g.add(eck);
      if (!i) continue;
      const d = orte[i].clone().sub(orte[i - 1]);
      const l = d.length();
      laengen.push(laengen.at(-1) + l);
      if (l < 1e-6) continue;
      const m = new THREE.Mesh(stab, stoff);
      m.position.copy(orte[i]).add(orte[i - 1]).multiplyScalar(0.5);
      m.scale.y = l;
      m.quaternion.setFromUnitVectors(oben, d.normalize());
      m.renderOrder = 30;
      g.add(m);
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const licht = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }));
    licht.renderOrder = 31;
    g.add(licht);
    const ganz = laengen.at(-1);
    return api.jedesBild(() => {
      const s = (performance.now() / 1000 * Math.max(1.6, ganz / 5)) % ganz;
      const i = Math.max(1, laengen.findIndex(x => x >= s));
      licht.position.lerpVectors(orte[i - 1], orte[i], (s - laengen[i - 1]) / Math.max(1e-6, laengen[i] - laengen[i - 1]));
      return true;
    });
  }
  /** Kamera auf ein Kabel richten */
  function zeigen(k) {
    const l = k.punkte.map(punkt3);
    const [a, b] = [0, 1, 2].reduce(([u, o], i) => [[...u, Math.min(...l.map(p => p[i])) - 0.5], [...o, Math.max(...l.map(p => p[i])) + 0.5]], [[], []]);
    api.einpassen({ x0: a[0], x1: b[0], y0: Math.max(0, a[1]), y1: b[1], z0: a[2], z1: b[2] }, { luft: 1.25 });
  }
  return { zeichnen, zeigen, weg() { ende?.(); api.gruppeLeeren(GRUPPE); } };
}
