/* =====================================================================
   Rack-Darstellung für gemeinsame Editorbühne und Kundenkonfigurator
   Inhalt: dieselben Türpunkte, Namen, Anker und Animationen in beiden Ansichten.
   ===================================================================== */
export function rackPresentation(THREE, root, doors, settings = {}) {
  const anims = {}, hotspots = [], counters = new Map();
  for (const d of doors) {
    const key = `${d.rackId}:${d.side}`, index = counters.get(key) || 0;
    counters.set(key, index + 1); d.id = `${key}:${index}`;
    const config = settings.rackButtons?.[d.side] || {};
    const label = config.label || (d.side === 'rear' ? 'Rücktür' : 'Fronttür');
    const set = v => { d.ang = Math.max(0, Math.min(1, v)) * d.max; d.pivot.rotation.y = -d.leafDir * d.ang; };
    anims[d.id] = { label: `${label} ${d.rackId}`, door: true, openWithView: true, value: 0, set };
    if (config.enabled === false) continue;
    const at = new THREE.Vector3(d.leafDir * d.w * .82, 0, .04);
    if (Array.isArray(config.offset)) at.add(new THREE.Vector3(...config.offset.map(v => Number(v) || 0)));
    // Außenseite immer, Innenseite nur bei geöffneter Tür – so ist der Punkt von beiden Seiten erkennbar,
    // ohne durch den Schrank zu scheinen (Sichtschutz-Korpus in der Rack-Szene)
    hotspots.push({ anim: d.id, label, obj: d.pivot, at, n: new THREE.Vector3(0, 0, 1) });
    hotspots.push({ anim: d.id, label, obj: d.pivot, at: new THREE.Vector3(at.x, at.y, -(d.t || .02) - .04), n: new THREE.Vector3(0, 0, -1), whenOpen: true });
  }
  root.userData.anims = anims; root.userData.hotspots = hotspots;
  return { anims, hotspots };
}

export function restoreRackDoors(previous, current) {
  const states = new Map(), counts = new Map();
  for (const d of previous) {
    const key = `${d.rackId}:${d.side}`, i = counts.get(key) || 0; counts.set(key, i + 1);
    states.set(`${key}:${i}`, { angle: d.max ? d.ang / d.max : 0, target: d.max ? d.target / d.max : 0 });
  }
  counts.clear();
  for (const d of current) {
    const key = `${d.rackId}:${d.side}`, i = counts.get(key) || 0; counts.set(key, i + 1);
    const old = states.get(`${key}:${i}`); if (!old) continue;
    d.ang = old.angle * d.max; d.target = old.target * d.max; d.vel = 0;
    d.pivot.rotation.y = -d.leafDir * d.ang;
  }
}
