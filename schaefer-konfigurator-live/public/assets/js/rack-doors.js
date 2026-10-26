/* =====================================================================
   Rack-Türkinematik für Kundenbühne und gemeinsamen Produkteditor
   Inhalt: Anschläge, Nachbarschrank- und Flügelkollisionen, Bewegungszustand.
   ===================================================================== */
export function createRackDoors(THREE) {
    let list = [], obstacles = [];
    const tmp = new THREE.Vector3();
    // Flügel-Geometrie in der Draufsicht: lokale +x-Achse × leafDir, Dicke nach innen (−z lokal)
    function leafAxes(d, ang) {
      const Y = d.parentYaw - d.leafDir * ang;
      const c = Math.cos(Y), sn = Math.sin(Y);
      return { ux: d.leafDir * c, uz: -d.leafDir * sn, vx: sn, vz: c };
    }
    function leafOBB(d, ang) {
      const a = leafAxes(d, ang);
      return { cx: d.hx + a.ux * d.w / 2 - a.vx * d.t / 2, cz: d.hz + a.uz * d.w / 2 - a.vz * d.t / 2, ux: a.ux, uz: a.uz, vx: a.vx, vz: a.vz, eu: d.w / 2 - 0.004, ev: d.t / 2 };
    }
    function tip(d, ang) { const a = leafAxes(d, ang); return [d.hx + a.ux * d.w, d.hz + a.uz * d.w]; }
    function obbHitsAabb(o, b) {
      // SAT in 2D: Achsen x, z, u, v
      const cornersO = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([s, t]) => [o.cx + o.ux * o.eu * s + o.vx * o.ev * t, o.cz + o.uz * o.eu * s + o.vz * o.ev * t]);
      const cornersB = [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]];
      for (const ax of [[1, 0], [0, 1], [o.ux, o.uz], [o.vx, o.vz]]) {
        const pa = cornersO.map(c => c[0] * ax[0] + c[1] * ax[1]), pb = cornersB.map(c => c[0] * ax[0] + c[1] * ax[1]);
        if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
      }
      return true;
    }
    function obbHitsObb(a, b) {
      const cs = o => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([s, t]) => [o.cx + o.ux * o.eu * s + o.vx * o.ev * t, o.cz + o.uz * o.eu * s + o.vz * o.ev * t]);
      const A = cs(a), B = cs(b);
      for (const ax of [[a.ux, a.uz], [a.vx, a.vz], [b.ux, b.uz], [b.vx, b.vz]]) {
        const pa = A.map(c => c[0] * ax[0] + c[1] * ax[1]), pb = B.map(c => c[0] * ax[0] + c[1] * ax[1]);
        if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
      }
      return true;
    }
    function collidesStatic(d, ang) {
      const o = leafOBB(d, ang);
      for (const b of obstacles) if (b.owner !== d.rackId && obbHitsAabb(o, b)) return true;
      return false;
    }
    function computeLimits() {
      for (const d of list) {
        let lim = 0;
        for (let deg = 1; deg <= d.specMax; deg += 1) { if (collidesStatic(d, THREE.MathUtils.degToRad(deg))) break; lim = deg; }
        d.max = THREE.MathUtils.degToRad(lim);
        d.limitReason = lim < d.specMax ? 'Kollision' : 'Anschlag';
      }
    }
    return {
      reset() { list = []; obstacles = []; },
      snapshot() { return { list, obstacles }; },
      restore(x) { list = x.list; obstacles = x.obstacles; },
      addObstacle(x0, z0, x1, z1, owner = null, name = '') { obstacles.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), owner, name }); },
      register(pivot, info) {
        pivot.updateWorldMatrix(true, false);
        pivot.getWorldPosition(tmp);
        const pq = pivot.parent.getWorldQuaternion(new THREE.Quaternion());
        const parentYaw = new THREE.Euler().setFromQuaternion(pq, 'YXZ').y;
        const d = { pivot, rackId: info.rackId, side: info.side, w: info.w, t: info.t, hx: tmp.x, hz: tmp.z, parentYaw, leafDir: info.leafDir,
          specMax: info.specMax, max: 0, ang: 0, vel: 0, target: 0, name: info.name, limitReason: '' };
        d.door = true; d.openWithView = true; d.anim = { value: 0 };
        d.set = angle => { d.ang = angle; d.anim.value = angle; d.pivot.rotation.y = -d.leafDir * angle; };
        pivot.userData.door = d; list.push(d); return d;
      },
      tip,
      finalize() { computeLimits(); },
      get list() { return list; },
      setAll(side, open) { for (const d of list) if (side === 'all' || d.side === side) d.target = open ? d.max : 0; },
      set(id, value) { const d = list.find(d => d.id === id); if (d) d.target = Math.max(0, Math.min(1, value)) * d.max; return d; },
      toggle(d) { d.target = d.target > 0.01 ? 0 : d.max; },
      anyMoving: () => list.some(d => Math.abs(d.vel) > 1e-3 || Math.abs(d.target - d.ang) > 1e-3),
      step(dt) {
        const k = 34, c = 2 * Math.sqrt(k) * 0.82;
        for (const d of list) {
          if (Math.abs(d.target - d.ang) < 1e-4 && Math.abs(d.vel) < 1e-4) continue;
          const acc = k * (d.target - d.ang) - c * d.vel;
          let vel = d.vel + acc * dt, ang = d.ang + vel * dt;
          if (ang > d.max) { ang = d.max; vel = -vel * 0.18; }
          if (ang < 0) { ang = 0; vel = 0; }
          // dynamische Kollision mit anderen Flügeln
          const o = leafOBB(d, ang);
          let hit = false;
          if (ang > 0.03) for (const e2 of list) { if (e2 === d || e2.ang < 0.03) continue; if (obbHitsObb(o, leafOBB(e2, e2.ang))) { hit = true; break; } }
          if (hit && ang > d.ang) { vel = -vel * 0.12; ang = d.ang; d.target = d.ang; }
          d.vel = vel; d.ang = ang;
          d.pivot.rotation.y = -d.leafDir * ang;
        }
      },
    };
}
