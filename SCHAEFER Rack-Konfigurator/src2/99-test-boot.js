const st0 = normalize(DEFAULT_STATE);
function show(st, view = 'iso') { const root = RackModel.build(st); Stage.setContent(root); Stage.fit(view, 0); return root; }
show(st0);
window.T = { Stage, RackModel, normalize, PRESETS, DEFAULT_STATE, show, GFX, Devices, THREE };
window.shot = async (name, w = 1400, h = 1400, view = null) => { const url = Stage.render(w, h, { view }); const r = await fetch('/__shot/' + name, { method: 'POST', body: url }); return r.status; };
window.wait = ms => new Promise(r => setTimeout(r, ms));
// Türen ohne sichtbaren Frame-Loop sofort in Endstellung bringen (für Renderings)
window.settleDoors = () => { for (let i = 0; i < 600; i++) Stage.Doors.step(1 / 60); };
window.shotAt = async (name, target, dist, dir, w = 1200, h = 1200) => {
  const c = Stage.camera, ctl = Stage.controls; const p0 = c.position.clone(), t0 = ctl.target.clone();
  ctl.target.set(...target); const L = Math.hypot(...dir); c.position.set(target[0] + dir[0] / L * dist, target[1] + dir[1] / L * dist, target[2] + dir[2] / L * dist); ctl.update(); c.position.set(target[0] + dir[0] / L * dist, target[1] + dir[1] / L * dist, target[2] + dir[2] / L * dist); c.lookAt(...target); c.near = Math.max(0.0015, dist * 0.012); c.far = 60; c.updateProjectionMatrix();
  const url = Stage.render(w, h, {});
  c.position.copy(p0); ctl.target.copy(t0); ctl.update();
  return (await fetch('/__shot/' + name, { method: 'POST', body: url })).status;
};
Object.assign(window.T, { checkReport, optimizePlan, bom, drawingSVG, articleStatus, delivery, metrics, productsFor, P, SERIES, DEVICES, configTitle, occupancy });

window.focusName = async (re, name, dist, dir, w = 1200, h = 900) => { let o = null; T.Stage.root.traverse(x => { if (!o && re.test(x.name)) o = x; }); if (!o) return 'nicht gefunden'; const b = new T.THREE.Box3().setFromObject(o); const c = b.getCenter(new T.THREE.Vector3()); return shotAt(name, c.toArray(), dist, dir, w, h); };
