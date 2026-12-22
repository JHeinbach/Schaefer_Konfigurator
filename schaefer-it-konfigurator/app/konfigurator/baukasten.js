/* =====================================================================
   Konfigurator – Werkzeuge für den 3D-Aufbau eines Produktpakets („k“ in aufbau.js)
   ---------------------------------------------------------------------
   Maße in Millimetern. Nullpunkt: Mitte des Produkts auf dem Boden; x = rechts, y = oben, z = nach vorn.
   Inhalt
     1. k.modell(datei, { massstab, oben, drehen })  GLB aus dem Paket laden → Teile nach Namen
        k.daten(datei)                               JSON-Datei aus dem Paket laden (nur Pfade innerhalb des Pakets)
     2. Werkstoffe: k.lack(ral) · k.holz(art) · k.lochblech(ral, …) · k.kunststoff(farbe) · k.stahl · k.verzinkt · k.alu · k.edelstahl · k.chrom · k.schwarz · k.gummi · k.glas
     3. k.bau(): ein Produkt zusammensetzen
          teil(modell, name, { x, y, z, dreh, spiegeln, farben, strecken, in })   Teil aus dem GLB einsetzen
          kasten(werkstoff, x0, x1, y0, y1, z0, z1, { radius, name, in })          Blech, Platte, Profil ohne Modell
          zylinder(werkstoff, radius, laenge, x, y, z, { achse, name, in })        Rohr, Rolle, Fuß, Knopf (x, y, z = Mitte)
          lochfeld(ral, breite, hoehe, x, y, z, { loch, teilung, form, dreh, in })  gelochte Fläche mit maßstäblichen Löchern
          gruppe(name, x, y, z, { in })                                            Teile zusammenfassen
          tuer(gruppe, { id, name, winkel, achse })                                Drehpunkt = Nullpunkt der Gruppe
          auszug(gruppe, { id, name, weg, achse, hinter })                         Schublade, Schiebetür; hinter: Türen, die dafür offen sein müssen
          hub(gruppe, { id, name, weg, texte })                                    Höhenverstellung
          fertig({ masse, ansichten })                                             Bodenkontakt, Maße, Klickpunkte
   ===================================================================== */
/* Aufgerufen von: app/konfigurator/produkt.js (createBaukasten: „k“ für aufbau.js). Jede Funktion hier ist Vertrag mit Paketen
   (nur ergänzen, nichts umbenennen). Standardwerte unten: Türwinkel 100°, Auszug und Hub 400 mm, Lochfeld Ø 5 mm in 8 mm Teilung,
   Kastenradius 1,2 mm – jeweils je Aufruf im Paket überschreibbar. */
import * as THREE from 'three';
import { GLTFLoader } from './modell-lader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { powder, woodMaterial, perforated, perfGeometry, M, defineMaterials, rbox, boxGeo, cyl, MM } from '/app/buehne/kit.js';

// Grad → Bogenmaß; ACHSE: Index der Koordinate für strecken()
const RAD = Math.PI / 180, ACHSE = { x: 0, y: 1, z: 2 };
// Unsichtbares Material der Trefferkörper (Klicks), wird nie gezeichnet
const TREFFER = new THREE.MeshBasicMaterial({ name: 'Trefferkörper', visible: false });

// Rückgabe: k ohne die Teile, die produkt.js aus der Oberfläche ergänzt (def, esc, toast, werte …)
export function createBaukasten(def) {
  /* ---------- 1. Modelle ---------- */
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), geladen = new Map(), gestreckt = new Map();
  const url = datei => new URL(datei, location.origin + def.basis).href;
  /** @param {string} datei Pfad im Paket, z. B. „modelle/schrank.glb“
      @param {{ massstab?: number, oben?: 'y' | 'z', drehen?: number }} [o] massstab: Einheit der Datei in Metern (mm = 0.001); oben: Hochachse; drehen: Grad um die Hochachse */
  function modell(datei, { massstab = 1, oben = 'y', drehen = 0 } = {}) {
    const key = [datei, massstab, oben, drehen].join('|');
    if (!geladen.has(key)) geladen.set(key, loader.loadAsync(url(datei)).then(gltf => {
      const lage = new THREE.Matrix4().makeRotationY(drehen * RAD).multiply(new THREE.Matrix4().makeRotationX(oben === 'z' ? -Math.PI / 2 : 0)).scale(new THREE.Vector3(massstab, massstab, massstab));
      gltf.scene.updateMatrixWorld(true);
      const namen = new Map();
      gltf.scene.traverse(o => { const n = o.userData?.name || o.name; if (n && !namen.has(n)) namen.set(n, o); if (o.name && !namen.has(o.name)) namen.set(o.name, o); });
      /** Netze eines Teils in Produktlage (Meter, y oben), je Werkstoffname */
      const netze = new Map();
      return { datei, key, namen: [...namen.keys()],
        netze(name) {
          const q = name === undefined ? gltf.scene : namen.get(name);
          if (!q) throw new Error(`Teil „${name}“ fehlt in ${datei}. Vorhanden: ${[...namen.keys()].slice(0, 20).join(', ')}`);
          if (!netze.has(name)) {
            const l = []; q.traverse(o => { if (!o.isMesh) return; const g = entpackt(o.geometry).applyMatrix4(lage.clone().multiply(o.matrixWorld)); entspiegeln(g, o.matrixWorld); g.computeBoundingBox(); g.userData.shared = true; l.push({ geo: g, mat: o.material }); });
            netze.set(name, l);
          }
          return netze.get(name);
        },
        /** Umriss eines Teils in mm: { x0, x1, y0, y1, z0, z1 } */
        umriss(name) { const b = new THREE.Box3(); for (const n of this.netze(name)) b.union(n.geo.boundingBox); return { x0: b.min.x * 1000, x1: b.max.x * 1000, y0: b.min.y * 1000, y1: b.max.y * 1000, z0: b.min.z * 1000, z1: b.max.z * 1000 }; } };
    }).catch(e => { geladen.delete(key); throw new Error(`3D-Modell ${datei} konnte nicht geladen werden: ${e.message}`); }));
    return geladen.get(key);
  }
  /** JSON-Datei aus dem Paket laden, z. B. „bau/koerper/griff.json“. Nur eigene Dateien: kein „..“, keine Adresse
      @param {string} datei */
  const datenGeladen = new Map();
  function daten(datei) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9_-]*(\/[A-Za-z0-9_][A-Za-z0-9_-]*)*\.json$/.test(datei)) return Promise.reject(new Error(`„${datei}“ ist keine JSON-Datei dieses Pakets`));
    if (!datenGeladen.has(datei)) datenGeladen.set(datei, fetch(url(datei)).then(r => { if (!r.ok) throw new Error(`Datei ${datei} konnte nicht geladen werden (${r.status})`); return r.json(); }).catch(e => { datenGeladen.delete(datei); throw e; }));
    return datenGeladen.get(datei);
  }
  // Verkleinerte Modelle speichern Lage und Normalen als kleine ganze Zahlen; zum Verschieben und Strecken braucht es echte Kommazahlen
  function entpackt(geo) {
    const g = geo.clone();
    for (const n of ['position', 'normal']) { const a = g.attributes[n]; if (!a || (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute)) continue; const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } g.setAttribute(n, new THREE.BufferAttribute(f, 3)); }
    g.deleteAttribute('tangent'); return g;
  }
  // Gespiegelte Knoten (negative Skalierung): Umlaufsinn der Dreiecke umdrehen, sonst sind die Flächen von innen sichtbar
  function entspiegeln(g, m) { if (m.determinant() >= 0) return; const i = g.index; if (i) for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 2)); i.setX(k + 2, a); } }
  /** Ohne Verzerrung verlängern: Punkte jenseits der Ebene rücken um „um“ mm, alles andere bleibt (Ebene in glatten Bereich legen) */
  function strecken(geo, key, liste) {
    const k = key + JSON.stringify(liste);
    if (!gestreckt.has(k)) {
      const g = geo.clone(), p = g.attributes.position;
      for (const { achse, ebene, um } of liste) for (let i = 0, c = ACHSE[achse]; i < p.count; i++) { const v = p.getComponent(i, c); if (v > MM(ebene)) p.setComponent(i, c, v + MM(um)); }
      p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.shared = true; gestreckt.set(k, g);
    }
    return gestreckt.get(k);
  }

  /* ---------- 2. Werkstoffe ---------- */
  const stoff = n => { defineMaterials(); return M[n]; };
  const werkstoffe = {
    lack: ral => { defineMaterials(); return powder(String(ral)); },
    holz: (art = 'buche') => { defineMaterials(); return woodMaterial(art); },
    lochblech: (ral, o) => { defineMaterials(); return perforated(String(ral), o); },
    kunststoff: farbe => { defineMaterials(); return M.plastic(farbe); },
    get stahl() { return stoff('steel'); }, get verzinkt() { return stoff('zinc'); }, get alu() { return stoff('alu'); }, get edelstahl() { return stoff('stainless'); }, get chrom() { return stoff('chrome'); }, get schwarz() { return stoff('plasticBlack'); }, get gummi() { return stoff('rubber'); },
    // Glas: Deckkraft 0,22 (höher = milchiger), wirft keinen Schatten (siehe netz())
    glas: new THREE.MeshPhysicalMaterial({ name: 'Glas', color: '#EEF4F5', roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
  };

  /* ---------- 3. Zusammensetzen ---------- */
  function bau() {
    const wurzel = new THREE.Group(), anims = {}, klick = [], hinterTuer = [], rueck = new Set();
    wurzel.name = def.name;
    const netz = (geo, mat, name, ziel) => { const m = new THREE.Mesh(geo, mat); m.name = name || ''; m.castShadow = mat !== werkstoffe.glas; m.receiveShadow = true; ziel.add(m); return m; };
    const b = {
      THREE, wurzel,
      gruppe(name, x = 0, y = 0, z = 0, { in: ziel = wurzel } = {}) { const g = new THREE.Group(); g.name = name; g.position.set(MM(x), MM(y), MM(z)); ziel.add(g); return g; },
      /** farben: Werkstoffname im GLB → Werkstoff (k.lack …); „*“ gilt für alle übrigen */
      teil(m, name, { x = 0, y = 0, z = 0, dreh = 0, spiegeln = false, farben = {}, strecken: um = [], in: ziel = wurzel } = {}) {
        const g = b.gruppe(name || m.datei, x, y, z, { in: ziel }); g.rotation.y = dreh * RAD; if (spiegeln) g.scale.x = -1;
        const liste = um.filter(s => s.um);
        m.netze(name).forEach((n, i) => netz(liste.length ? strecken(n.geo, `${m.key}|${name}|${i}`, liste) : n.geo, farben[n.mat.name] || farben['*'] || n.mat, n.mat.name, g));
        return g;
      },
      kasten(mat, x0, x1, y0, y1, z0, z1, { radius = 1.2, name = '', in: ziel = wurzel } = {}) {
        const w = x1 - x0, h = y1 - y0, d = z1 - z0; if (w <= 0 || h <= 0 || d <= 0) throw new Error(`kasten „${name}“: Maße müssen größer als 0 sein (${w} × ${h} × ${d}).`);
        const n = netz(radius && Math.min(w, h, d) > radius * 2 ? rbox(w, h, d, radius) : boxGeo(w, h, d), mat, name, ziel); n.position.set(MM((x0 + x1) / 2), MM((y0 + y1) / 2), MM((z0 + z1) / 2)); return n;
      },
      // 28 Segmente je Zylinder; achse: Richtung der Länge (y senkrecht, x quer, z nach vorn)
      zylinder(mat, radius, laenge, x, y, z, { achse = 'y', name = '', in: ziel = wurzel } = {}) { const n = netz(cyl(radius, laenge, 28), mat, name, ziel); n.position.set(MM(x), MM(y), MM(z)); if (achse === 'x') n.rotation.z = Math.PI / 2; if (achse === 'z') n.rotation.x = Math.PI / 2; return n; },
      lochfeld(ral, breite, hoehe, x, y, z, { loch = 5, teilung = 8, form = 'round', versetzt = false, dreh = 0, name = 'Lochblech', in: ziel = wurzel } = {}) { defineMaterials(); const m = perforated(String(ral), { shape: form, hole: loch, pitch: teilung, stagger: versetzt }), n = netz(perfGeometry(breite, hoehe, m), m, name, ziel); n.position.set(MM(x), MM(y), MM(z)); n.rotation.y = dreh * RAD; return n; },
      /** Tür/Klappe: dreht sich um den Nullpunkt der Gruppe. winkel > 0: Anschlag links (öffnet nach vorn), < 0: Anschlag rechts; Klappe: achse 'x' */
      tuer(g, { id, name = 'Tür', winkel = 100, achse = 'y' }) { anims[id] = { label: name, value: 0, door: true, group: 'tueren', groupLabel: 'Türen', set: v => { g.rotation[achse] = -winkel * RAD * v * (achse === 'x' ? -1 : 1); } }; klick.push([id, name, g]); rueck.add(id); },
      /** hinter: IDs der Türen davor – der Auszug fährt nur so weit aus, wie sie offen sind, und gehört nicht zum Knopf „Öffnen“ */
      auszug(g, { id, name = 'Schublade', weg = 400, achse = 'z', hinter = [] }) { const start = g.position[achse]; anims[id] = { label: name, value: 0, door: !hinter.length, kind: 'door', group: 'tueren', groupLabel: 'Auszüge', set: v => { g.position[achse] = start + MM(weg) * v; } }; klick.push([id, name, g]); if (hinter.length) hinterTuer.push([id, hinter]); },
      /** Höhenverstellung: eigener Klickpunkt, kein „Öffnen“. texte: [Beschriftung zum Hochfahren, zum Absenken] */
      hub(g, { id = 'hub', name = 'Höhe', weg = 400, texte = ['Hochfahren', 'Absenken'] } = {}) { const start = g.position.y; anims[id] = { label: name, value: 0, door: false, texte, group: 'hub', groupLabel: name, set: v => { g.position.y = start + MM(weg) * v; } }; klick.push([id, name, g]); },
      /** @param {{ masse?: { breite: number, hoehe: number, tiefe: number }, ansichten?: any[] }} [o] masse: Katalogmaße, sonst gemessen;
          ansichten: zusätzliche Blickwinkel (id „hero“ ersetzt die Blickrichtung der Perspektive) { id, name, richtung: [x, y, z], offen?, ziel?: [x, y, z] in mm, groesse?: Bildausschnitt in mm } */
      fertig({ masse = null, ansichten = [] } = {}) {
        if (hinterTuer.length) {
          // Auszüge hinter Türen fahren erst, wenn alle Türen davor zu über 80 % offen sind; zwischen 80 und 100 % wächst der Weg mit
          const stand = {}, fahren = hinterTuer.map(([id, vor]) => [id, vor, anims[id].set]), frei = vor => Math.max(0, Math.min(1, (Math.min(1, ...vor.filter(t => anims[t]).map(t => stand[t] || 0)) - 0.8) / 0.2));
          const stellen = () => { for (const [id, vor, set] of fahren) set((stand[id] || 0) * frei(vor)); };
          for (const t of new Set(hinterTuer.flatMap(([, vor]) => vor))) if (anims[t]) { const set = anims[t].set; anims[t].set = v => { stand[t] = v; set(v); stellen(); }; }
          for (const [id] of fahren) anims[id].set = v => { stand[id] = v; stellen(); };
        }
        wurzel.updateMatrixWorld(true);
        // Türen im hinteren Fünftel des Produkts gelten als Rücktüren (Klickpunkt zeigt nach hinten)
        const alles = new THREE.Box3().setFromObject(wurzel), mitteZ = alles.min.z + (alles.max.z - alles.min.z) * 0.2;
        const hotspots = klick.map(([anim, label, g]) => {
          // Trefferkörper und Klickpunkt: Umriss des beweglichen Teils in seiner eigenen Lage, Punkt vorn in der Mitte
          const inv = g.matrixWorld.clone().invert(), box = new THREE.Box3(), t = new THREE.Box3();
          g.traverse(o => { if (o.isMesh) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(t.copy(o.geometry.boundingBox).applyMatrix4(inv.clone().multiply(o.matrixWorld))); } });
          const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
          const hit = new THREE.Mesh(new THREE.BoxGeometry(s.x, s.y, s.z), TREFFER); hit.position.copy(c); hit.layers.set(1); hit.name = 'Trefferkörper';
          hit.userData = { keep: true, noFit: true, pick: { anim, label }, dispose: true, treffer: true }; g.add(hit);
          const gedreht = new THREE.Vector3(0, 0, 1).transformDirection(g.matrixWorld).z < 0;   // Tür in einer um 180° gedrehten Gruppe: ihre Vorderseite zeigt schon nach hinten
          const hinten = rueck.has(anim) && !gedreht && g.localToWorld(c.clone()).z < mitteZ;   // Rücktür: Klickpunkt zeigt nach hinten
          // Klickpunkt 4 mm vor der Fläche, damit er nicht in ihr verschwindet
          return { anim, label, obj: g, at: new THREE.Vector3(c.x, c.y, hinten ? box.min.z - 0.004 : box.max.z + 0.004), n: new THREE.Vector3(0, 0, hinten ? -1 : 1) };
        });
        const rahmen = new THREE.Box3(); wurzel.traverse(o => { if (o.isMesh && !o.userData.noFit) rahmen.expandByObject(o); });
        // Maße in mm: aus masse (Katalog) oder gemessen; Höhe ab Boden (y = 0), nicht ab Unterkante
        const s = rahmen.getSize(new THREE.Vector3()), m = masse || { breite: Math.round(s.x * 1000), hoehe: Math.round(rahmen.max.y * 1000), tiefe: Math.round(s.z * 1000) };
        Object.assign(wurzel.userData, { anims, hotspots, rahmen, masse: m, dims: { w: m.breite, h: m.hoehe, d: m.tiefe }, views: ansichten.map(a => (a.richtung ? { id: a.id, name: a.name, knopf: true, dir: a.richtung, open: !!a.offen, ...(a.ziel ? { target: a.ziel.map(MM), span: MM(a.groesse || 400) } : {}) } : a)) });
        return wurzel;
      },
    };
    return b;
  }
  // Werkstoffe als Getter weiterreichen: feste Werkstoffe (k.stahl …) entstehen erst beim ersten Zugriff
  return { THREE, url, modell, daten, bau, ...Object.defineProperties({}, Object.getOwnPropertyDescriptors(werkstoffe)), get stahl() { return werkstoffe.stahl; }, get schwarz() { return werkstoffe.schwarz; }, get verzinkt() { return werkstoffe.verzinkt; }, get alu() { return werkstoffe.alu; }, get edelstahl() { return werkstoffe.edelstahl; }, get chrom() { return werkstoffe.chrom; }, get gummi() { return werkstoffe.gummi; } };
}
