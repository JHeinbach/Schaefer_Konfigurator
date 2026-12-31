/* =====================================================================
   Kamerafahrten der Präsentation
   ---------------------------------------------------------------------
   baueFahrt(api) → {
     setzen(stand)                       sofort dort stehen; stand = { von: [x, y, z], nach: [x, y, z], fov }
     fahren(stand, { dauer, ueber })     weiche Fahrt. Ohne Umweg im Bogen um das Blickziel, mit ueber: [stand, …] durch diese Punkte
     pendeln({ grad, vor, periode })     danach leise weiterbewegen: seitlich um das Ziel (Grad) oder in Blickrichtung (Meter)
     halt()                              alles anhalten, Kamera bleibt stehen
     bild(dt), faehrt(), stand()
   }
   einpassen(api, kasten, { richtung, luft, hoch, seite, fov }) → stand, bei dem der Kasten ganz im Bild liegt; hoch und seite rücken ihn aus der Mitte
   Meter, Nullpunkt Raummitte auf dem Rohboden. Der Motor zeichnet, diese Datei bewegt nur Kamera und Blickziel.
   ===================================================================== */
const weich = t => t * t * t * (t * (t * 6 - 15) + 10);

export function einpassen(api, k, { richtung = [0.55, 0.62, 1], luft = 1.1, hoch = 0, seite = 0, fov = 38 } = {}) {
  const { THREE, camera } = api;
  const mitte = new THREE.Vector3((k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2, (k.z0 + k.z1) / 2);
  const q = new THREE.Vector3(...richtung).normalize();
  const rechts = new THREE.Vector3(0, 1, 0).cross(q).normalize();
  const oben = q.clone().cross(rechts);
  const th = Math.tan(fov * Math.PI / 360);
  const tw = th * camera.aspect;
  const e = new THREE.Vector3();
  let d = 0.3;
  for (const x of [k.x0, k.x1]) for (const y of [k.y0, k.y1]) for (const z of [k.z0, k.z1]) {
    e.set(x, y, z).sub(mitte);
    d = Math.max(d, luft * Math.max(Math.abs(e.dot(rechts)) / tw, Math.abs(e.dot(oben)) / th) + e.dot(q));
  }
  const nach = mitte.clone().addScaledVector(oben, -hoch * d * th).addScaledVector(rechts, -seite * d * tw);
  return { von: nach.clone().addScaledVector(q, d).toArray(), nach: nach.toArray(), fov };
}

export function baueFahrt(api) {
  const { THREE, camera, lenkung } = api;
  const ort = new THREE.Vector3();
  const ziel = new THREE.Vector3();
  const versatz = new THREE.Vector3();
  const kugelA = new THREE.Spherical();
  const kugelB = new THREE.Spherical();
  const kugel = new THREE.Spherical();
  let weg = null;
  let pendel = null;

  function stellen(fov) {
    camera.position.copy(ort);
    lenkung.target.copy(ziel);
    camera.lookAt(ziel);
    if (fov && Math.abs(camera.fov - fov) > 1e-3) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
  const stand = () => ({ von: camera.position.toArray(), nach: lenkung.target.toArray(), fov: camera.fov });

  function setzen(s) {
    weg = null;
    pendel = null;
    ort.set(...s.von);
    ziel.set(...s.nach);
    stellen(s.fov || camera.fov);
    api.neuZeichnen();
  }

  function fahren(s, { dauer = 3, ueber = null } = {}) {
    pendel = null;
    const jetzt = stand();
    const neu = { t: 0, dauer, fovA: camera.fov, fovB: s.fov || camera.fov, bogen: null, kurven: null };
    if (ueber?.length) {
      const l = [jetzt, ...ueber, s];
      neu.kurven = [l.map(x => new THREE.Vector3(...x.von)), l.map(x => new THREE.Vector3(...x.nach))].map(p => new THREE.CatmullRomCurve3(p, false, 'centripetal'));
      neu.fovs = l.map(x => x.fov || camera.fov);
    } else {
      neu.zielA = new THREE.Vector3(...jetzt.nach);
      neu.zielB = new THREE.Vector3(...s.nach);
      kugelA.setFromVector3(versatz.subVectors(new THREE.Vector3(...jetzt.von), neu.zielA));
      kugelB.setFromVector3(versatz.subVectors(new THREE.Vector3(...s.von), neu.zielB));
      let dreh = kugelB.theta - kugelA.theta;
      dreh -= Math.round(dreh / (2 * Math.PI)) * 2 * Math.PI;
      neu.bogen = { rA: kugelA.radius, rB: kugelB.radius, phiA: kugelA.phi, phiB: kugelB.phi, thetaA: kugelA.theta, dreh };
    }
    weg = neu;
    return new Promise(fertig => { neu.fertig = fertig; });
  }

  function wegBild(dt) {
    weg.t = Math.min(1, weg.t + dt / weg.dauer);
    const k = weich(weg.t);
    if (weg.kurven) {
      weg.kurven[0].getPointAt(k, ort);
      // Der Blick folgt derselben Stelle der Fahrt, nicht der eigenen Länge
      weg.kurven[1].getPoint(weg.kurven[0].getUtoTmapping(k), ziel);
    } else {
      const b = weg.bogen;
      ziel.lerpVectors(weg.zielA, weg.zielB, k);
      kugel.set(b.rA * (b.rB / b.rA) ** k, b.phiA + (b.phiB - b.phiA) * k, b.thetaA + b.dreh * k);
      ort.setFromSpherical(kugel).add(ziel);
    }
    stellen(weg.fovA + (weg.fovB - weg.fovA) * k);
    if (weg.t >= 1) {
      const f = weg.fertig;
      weg = null;
      f?.();
    }
  }

  function pendeln({ grad = 0, vor = 0, periode = 44 } = {}) {
    kugelA.setFromVector3(versatz.subVectors(camera.position, lenkung.target));
    const blick = lenkung.target.clone().sub(camera.position).setY(0).normalize();
    pendel = { t: 0, periode, winkel: grad * Math.PI / 180, vor, theta: kugelA.theta, phi: kugelA.phi, r: kugelA.radius, ziel: lenkung.target.clone(), blick };
  }
  function pendelBild(dt) {
    pendel.t += dt;
    // Beginnt und endet jede Schwingung in Ruhe
    const k = (1 - Math.cos(2 * Math.PI * pendel.t / pendel.periode)) / 2;
    ziel.copy(pendel.ziel).addScaledVector(pendel.blick, pendel.vor * k);
    kugel.set(pendel.r, pendel.phi, pendel.theta + pendel.winkel * k);
    ort.setFromSpherical(kugel).add(ziel);
    stellen();
  }

  return {
    setzen,
    fahren,
    pendeln,
    stand,
    faehrt: () => Boolean(weg),
    halt() {
      weg?.fertig?.();
      weg = null;
      pendel = null;
    },
    bild(dt) {
      if (weg) wegBild(dt);
      else if (pendel) pendelBild(dt);
    },
  };
}
