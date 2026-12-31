/* =====================================================================
   Aufbau Schritt für Schritt: der fertige Raum entsteht vor den Augen
   ---------------------------------------------------------------------
   baueAufbau(api, { schritte }) → { dauer, schritte: [{ id, name, von, bis }], stellen(t), fertig() }
     Bewegt werden die echten Bausteine des Modells (w.userData.exemplare, szene/motor.js): jedes Rack, jeder Kühler, die Technik darin,
     Türen, Einhausung und Kabel. Nichts wird nachgebaut. stellen(t) setzt den Zustand nach t Sekunden, fertig() stellt alles wieder genau her.
   Ablauf: Stützen und Bodenplatten → Wände → Racks wachsen → Technik fährt von vorn ein, Türen schließen → Kühler → Einhausung → Kabel
   ===================================================================== */
const sanft = t => 1 - (1 - t) ** 3;
const klemmen = t => Math.min(1, Math.max(0, t));

const TUEREN = /^(Fronttür|Rücktür|Lochfeld Fronttür|Lochfeld Rücktür|Griff|Griffaufdruck|Türschild)/;
const KABEL = /^Verkabelung|· kabel:|^CEE/;
const RAHMEN = /^(Schrank|Füße|Dach|Laserlinien|Lamellenkamm|Beschriftung|HE-Skala|Stufe|Seitenwand|SCHÄFER|Typenschild|Rack PDU|Steckdosen|Anzeige|Sockel|Grundrahmen)/;

export function baueAufbau(api, { schritte, dauern = {} }) {
  const { THREE } = api;
  const { w, raum } = api.aktuell;
  const y0 = raum.doppelboden / 1000;
  const zusatz = api.gruppe('zeigen-aufbau');
  w.updateMatrixWorld(true);

  /* ---------- Zeitplan ---------- */
  const LAENGE = { raum: 2.9, racks: 2.6, technik: 2.7, kuehlung: 1.5, einhausung: 2, kabel: 2.2, ...dauern };
  const zeit = {};
  let ende = 0.35;
  for (const [id, name] of schritte) {
    zeit[id] = { id, name, von: ende, bis: ende + LAENGE[id] };
    ende += LAENGE[id] + 0.25;
  }
  /** Anteil 0 bis 1 eines Teils: i von n Teilen laufen versetzt durch den Schritt, jedes braucht dauer Sekunden */
  const anteil = (t, id, i, n, dauer = 0.9, ab = 0, bis = 1) => {
    const s = zeit[id];
    if (!s) return 1;
    const l = (s.bis - s.von) * (bis - ab);
    const spiel = Math.max(0, l - dauer);
    return klemmen((t - s.von - (s.bis - s.von) * ab - (n > 1 ? spiel * i / (n - 1) : 0)) / dauer);
  };

  /* ---------- Bausteine sammeln ---------- */
  const teile = [];
  const orte = new Map();
  const m4 = new THREE.Matrix4();
  const lokal = new THREE.Matrix4();
  const ergebnis = new THREE.Matrix4();
  const ort = new THREE.Vector3();
  const stelle = lage => {
    ort.setFromMatrixPosition(lage);
    return `${ort.x.toFixed(2)}|${ort.z.toFixed(2)}`;
  };
  const netz = ({ m, i }) => {
    if (m.isInstancedMesh) {
      const alt = new THREE.Matrix4();
      m.getMatrixAt(i, alt);
      return { m, i, alt };
    }
    return { m, i: -1, alt: m.matrix.clone() };
  };
  const exemplare = w.userData.exemplare || [];
  const kuehlerOrte = new Set(exemplare.filter(e => e.key.startsWith('kuehler|')).map(e => stelle(e.lage)));
  for (const e of exemplare) {
    const key = stelle(e.lage);
    const kuehler = kuehlerOrte.has(key);
    const arten = { rahmen: [], technik: [], tueren: [], kabel: [] };
    for (const n of e.netze) {
      const name = n.m.name || '';
      const art = !e.key.startsWith('rack|') ? 'rahmen' : KABEL.test(name) ? 'kabel' : TUEREN.test(name) ? 'tueren' : RAHMEN.test(name) ? 'rahmen' : 'technik';
      arten[art].push(netz(n));
    }
    teile.push({ sorte: e.key.split('|')[0], kuehler, lage: e.lage.clone(), zurueck: e.lage.clone().invert(), arten, key });
    ort.setFromMatrixPosition(e.lage);
    if (!orte.has(key)) orte.set(key, { x: ort.x, z: ort.z, kuehler });
  }
  // Reihenfolge: von links nach rechts, Reihe für Reihe versetzt, damit beide Seiten eines Gangs gemeinsam wachsen
  const reihenfolge = l => new Map(l.sort((a, b) => a[1].x - b[1].x || a[1].z - b[1].z).map(([key], i) => [key, i]));
  const rackNr = reihenfolge([...orte].filter(([, o]) => !o.kuehler));
  const kuehlNr = reihenfolge([...orte].filter(([, o]) => o.kuehler));

  /** Baustein in eigenen Koordinaten verformen: L = Verschiebung und Streckung, von seinem Fuß in Höhe fuss (m, Raum) aus */
  const setzen = (teil, art, L) => {
    m4.multiplyMatrices(teil.lage, L).multiply(teil.zurueck);
    for (const n of teil.arten[art]) {
      ergebnis.multiplyMatrices(m4, n.alt);
      if (n.i >= 0) {
        n.m.setMatrixAt(n.i, ergebnis);
        n.m.instanceMatrix.needsUpdate = true;
      } else {
        n.m.matrixAutoUpdate = false;
        n.m.matrix.copy(ergebnis);
        n.m.matrixWorldNeedsUpdate = true;
      }
    }
  };
  const NICHTS = new THREE.Matrix4().makeScale(0, 0, 0);
  const wachsen = (k, fuss) => (k < 0.002 ? NICHTS : lokal.makeScale(1, sanft(k), 1).setPosition(0, fuss * (1 - sanft(k)), 0));
  const einfahren = k => (k < 0.002 ? NICHTS : lokal.makeTranslation(0, 0, 1.15 * (1 - sanft(k))));
  const zuklappen = k => (k < 0.002 ? NICHTS : lokal.makeScale(Math.max(0.01, sanft(k)), 1, 1).setPosition(-0.4 * (1 - sanft(k)), 0, 0));

  /* ---------- Übrige Teile des Raums ---------- */
  const finden = name => {
    const l = [];
    w.traverse(o => { if (o.name === name) l.push(o); });
    return l;
  };
  const obenauf = w.children.filter(o => o.isMesh || o.isInstancedMesh);
  const vonExemplar = new Set(exemplare.flatMap(e => e.netze.map(n => n.m)));
  const stuetzen = obenauf.filter(o => /^Doppelboden/.test(o.name));
  const belag = finden('Bodenbelag')[0] || finden('Rohboden')[0] || null;
  const waende = ['Wand hinten', 'Wand vorn', 'Wand links', 'Wand rechts'].flatMap(finden);
  const raumGruppe = w.children.find(o => o.name === 'Raum');
  const raumRest = (raumGruppe?.children || []).filter(o => o !== belag && !waende.includes(o));
  const technik = w.children.find(o => o.name === 'Technik');
  const einhausung = finden('Kaltgangeinhausung')[0];
  const gangenden = (einhausung?.children || []).filter(o => o.name.startsWith('Gangende'));
  const gangdach = (einhausung?.children || []).filter(o => !o.name.startsWith('Gangende'));
  const trassen = [...(technik?.children || []).filter(o => o !== einhausung), ...obenauf.filter(o => !vonExemplar.has(o) && !stuetzen.includes(o))];
  const frei = w.children.find(o => o.name === 'Freie Objekte');
  const gemerkt = new Map();
  /** Ganzes Objekt strecken oder schieben; Grundlage ist seine eigene Lage */
  const ganz = (o, L) => {
    if (!gemerkt.has(o)) gemerkt.set(o, { auto: o.matrixAutoUpdate, matrix: o.matrix.clone(), sichtbar: o.visible });
    const alt = gemerkt.get(o);
    o.matrixAutoUpdate = false;
    o.visible = L !== NICHTS && alt.sichtbar;
    if (o.visible) o.matrix.multiplyMatrices(L, alt.matrix);
    o.matrixWorldNeedsUpdate = true;
  };

  const umrisse = (api.aktuell.treffer || []).filter(k => k.art === 'platz');
  /* Bodenplatten: 600 mm Raster, fallen in einer schrägen Welle auf die Stützen */
  const b = raum.breite / 1000;
  const t0 = raum.tiefe / 1000;
  const nx = Math.max(1, Math.round(b / 0.6));
  const nz = Math.max(1, Math.round(t0 / 0.6));
  let platten = null;
  if (belag && y0 > 0 && nx * nz < 6000) {
    const stoff = new THREE.MeshStandardMaterial({ color: '#A4ABB0', roughness: 0.85, metalness: 0 });
    platten = new THREE.InstancedMesh(new THREE.BoxGeometry(b / nx - 0.006, 0.03, t0 / nz - 0.006), stoff, nx * nz);
    platten.castShadow = platten.receiveShadow = true;
    platten.frustumCulled = false;
    zusatz.add(platten);
  }
  // Unter Racks und Kühlern bleibt der Boden offen, wie im fertigen Modell
  const offen = (x, z) => umrisse.some(k => {
    const quer = Math.round(k.dreh / 90) % 2;
    return Math.abs(x - k.x) < (quer ? k.t : k.b) / 2 && Math.abs(z - k.z) < (quer ? k.b : k.t) / 2;
  });
  const plattenStellen = t => {
    if (!platten) return;
    const lage = new THREE.Matrix4();
    const kipp = new THREE.Matrix4();
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const welle = (i / nx + k / nz) / 2;
      const a = anteil(t, 'raum', welle * 100, 101, 0.7, 0.18, 0.72);
      const s = sanft(a);
      if (a < 0.002 || offen(-b / 2 + (i + 0.5) * b / nx, -t0 / 2 + (k + 0.5) * t0 / nz)) lage.makeScale(0, 0, 0);
      else {
        lage.makeTranslation(-b / 2 + (i + 0.5) * b / nx, y0 - 0.015 + 0.9 * (1 - s), -t0 / 2 + (k + 0.5) * t0 / nz);
        lage.multiply(kipp.makeRotationZ(-0.7 * (1 - s)));
      }
      platten.setMatrixAt(i * nz + k, lage);
    }
    platten.instanceMatrix.needsUpdate = true;
  };

  /* Umriss jedes Racks auf dem Boden, kurz bevor es dort wächst */
  const strich = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.004, 1), new THREE.MeshBasicMaterial({ color: '#009FE3', transparent: true, opacity: 0.9 }), Math.max(1, umrisse.length * 4));
  strich.frustumCulled = false;
  zusatz.add(strich);
  const umrisseStellen = t => {
    const s = zeit.racks;
    const an = s ? klemmen((t - s.von + 0.75) / 0.6) : 0;
    const aus = zeit.technik ? klemmen((t - zeit.technik.von) / 0.6) : s ? klemmen((t - s.bis) / 0.6) : 1;
    strich.visible = an > 0 && aus < 1;
    if (!strich.visible) return;
    strich.material.opacity = 0.9 * (1 - aus);
    const lage = new THREE.Matrix4();
    const seite = new THREE.Matrix4();
    const l = sanft(an);
    umrisse.forEach((k, i) => {
      lage.makeRotationY(k.dreh * Math.PI / 180).setPosition(k.x, y0 + 0.004, k.z);
      [[0, k.t / 2, k.b * l, 0.012], [0, -k.t / 2, k.b * l, 0.012], [k.b / 2, 0, 0.012, k.t * l], [-k.b / 2, 0, 0.012, k.t * l]].forEach(([x, z, sx, sz], n) => {
        seite.makeScale(sx, 1, sz).setPosition(x, 0, z);
        strich.setMatrixAt(i * 4 + n, seite.premultiply(lage));
      });
    });
    strich.instanceMatrix.needsUpdate = true;
  };

  /* ---------- Zustand zur Zeit t ---------- */
  const L = new THREE.Matrix4();
  const strecken = (k, fuss) => (k < 0.002 ? NICHTS : L.makeScale(1, sanft(k), 1).setPosition(0, fuss * (1 - sanft(k)), 0));
  function stellen(t) {
    stuetzen.forEach(o => ganz(o, strecken(anteil(t, 'raum', 0, 1, 0.7), 0)));
    plattenStellen(t);
    const bodenFertig = anteil(t, 'raum', 0, 1, 0.02, 0.74);
    if (platten) platten.visible = bodenFertig < 1;
    if (belag) ganz(belag, platten ? (bodenFertig < 1 ? NICHTS : L.identity()) : strecken(anteil(t, 'raum', 0, 1, 0.5), 0));
    waende.forEach(o => ganz(o, strecken(anteil(t, 'raum', 0, 1, 0.95, 0.62), y0)));
    raumRest.forEach(o => ganz(o, strecken(anteil(t, 'raum', 0, 1, 0.7, 0.72), y0)));
    if (frei) ganz(frei, strecken(anteil(t, 'racks', 0, 1, 1, 0.3), y0));
    umrisseStellen(t);

    for (const teil of teile) {
      const schritt = teil.kuehler ? 'kuehlung' : 'racks';
      const nr = (teil.kuehler ? kuehlNr : rackNr).get(teil.key) ?? 0;
      const n = (teil.kuehler ? kuehlNr : rackNr).size;
      if (teil.sorte === 'gestell') setzen(teil, 'rahmen', wachsen(anteil(t, schritt, nr, n, 0.5, 0, 0.8), 0 - teil.lage.elements[13]));
      else if (teil.sorte === 'wand') setzen(teil, 'rahmen', wachsen(anteil(t, 'racks', n - 1, n, 0.9), y0 - teil.lage.elements[13]));
      else {
        setzen(teil, 'rahmen', wachsen(anteil(t, schritt, nr, n, 0.9, 0.06), y0 - teil.lage.elements[13]));
        setzen(teil, 'technik', einfahren(anteil(t, 'technik', nr, n, 0.8, 0, 0.84)));
        setzen(teil, 'tueren', zuklappen(anteil(t, zeit.technik ? 'technik' : 'racks', nr, n, 0.7, 0.16)));
        setzen(teil, 'kabel', wachsen(anteil(t, 'kabel', nr, n, 0.9, 0.25), 2.4 - teil.lage.elements[13]));
      }
    }

    gangenden.forEach(o => ganz(o, strecken(anteil(t, 'einhausung', 0, 1, 1.1), y0)));
    const dach = anteil(t, 'einhausung', 0, 1, 1.2, 0.36);
    gangdach.forEach(o => ganz(o, dach < 0.002 ? NICHTS : L.makeTranslation(0, 1.1 * (1 - sanft(dach)), 0)));
    trassen.forEach((o, i) => {
      const k = anteil(t, 'kabel', i % 5, 5, 1, 0, 0.75);
      ganz(o, k < 0.002 ? NICHTS : L.makeTranslation(0, 0.8 * (1 - sanft(k)), 0).multiply(new THREE.Matrix4().makeScale(Math.max(0.001, sanft(k)), 1, 1)));
    });
    api.neuZeichnen(true);
  }

  function fertig() {
    for (const teil of teile) for (const l of Object.values(teil.arten)) for (const n of l) {
      if (n.i >= 0) {
        n.m.setMatrixAt(n.i, n.alt);
        n.m.instanceMatrix.needsUpdate = true;
      } else {
        n.m.matrix.copy(n.alt);
        n.m.matrixWorldNeedsUpdate = true;
      }
    }
    for (const [o, alt] of gemerkt) {
      o.matrix.copy(alt.matrix);
      o.matrixAutoUpdate = alt.auto;
      o.visible = alt.sichtbar;
      o.matrixWorldNeedsUpdate = true;
    }
    gemerkt.clear();
    api.gruppeLeeren('zeigen-aufbau');
    api.neuZeichnen(true);
  }

  return { dauer: ende, schritte: Object.values(zeit), stellen, fertig };
}
