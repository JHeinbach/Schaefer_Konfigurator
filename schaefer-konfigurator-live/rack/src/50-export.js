/* =====================================================================
   EXPORT – Schnittstellen
   • GLB (glTF 2.0 binär): Blender, 3ds Max, Unreal, Unity, Omniverse …
     Baugruppen benannt, Türen als eigene Knoten mit Scharnierachse,
     Animation „Tueren_oeffnen“ (Keyframes aus der Türkinematik).
   • USDZ: AR-Ansicht auf iPhone/iPad
   • DXF (R12): Aufstellplan mit Schrankumrissen und Türschwenkbereichen
   • SVG: technische Zeichnung · CSV: Stückliste (Excel/ERP) · JSON · PNG
   ===================================================================== */
const Exporter = (() => {
  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const base = s => `SCHAEFER_${SERIES[s.series].short.replace(/\s/g, '')}_${s.width}x${rackHeightMm(s)}x${s.depth}_${s.he}HE`;

  // Lochbleche für glTF/USD: Alphamaske in den Alphakanal der Basisfarbe übertragen (glTF kennt keine separate
  // alphaMap). Ergebnis: ein Blech mit exakter Loch-Teilung als Textur – leicht, in Blender/Unreal korrekt transparent.
  const perfExportMat = new Map();
  function perfMaterial(m) {
    const key = m.uuid; if (perfExportMat.has(key)) return perfExportMat.get(key);
    const src = m.alphaMap.image;
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) { const a = d.data[i + 1]; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = a; }
    x.putImageData(d, 0, 0);
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.name = 'Lochung';
    const out = new THREE.MeshStandardMaterial({ name: m.name, color: m.color.clone(), map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, metalness: m.metalness ?? 0, roughness: m.roughness ?? 0.6 });
    perfExportMat.set(key, out); return out;
  }
  // Exportmodell: frisch und unverändert aufgebaut (volle benannte Struktur, keine Render-Zusammenfassung).
  // Lochbleche als texturierte Fläche; Schrauben je nach Ziel als Detail- (glTF) oder Fernstufe (USDZ/AR).
  function exportScene(s, { fastenerDetail = true } = {}) {
    const saved = Stage.Doors.snapshot();
    let root, doors;
    try {
      root = RackModel.build(s, { detailLevel: 'high' });
      doors = Stage.Doors.list.slice();
    } finally { Stage.Doors.restore(saved); }
    const lods = []; root.traverse(o => { if (o.isLOD) lods.push(o); });
    for (const l of lods) {
      const fast = l.userData.fastener;
      const lv = l.levels[fast && fastenerDetail ? 0 : l.levels.length - 1].object;
      const p = l.parent; const g = new THREE.Group(); g.name = l.name; g.position.copy(l.position); g.quaternion.copy(l.quaternion); g.scale.copy(l.scale);
      l.remove(lv); lv.visible = true; if (lv.material && lv.material.alphaMap) lv.material = perfMaterial(lv.material);
      g.add(lv); p.add(g); p.remove(l);
    }
    // Glas: in der Bühne schwarz mit verstärkter Spiegelung (Echtzeit-Mischung); für Blender/AR als klares, durchsichtiges Glas
    const glas = new THREE.MeshPhysicalMaterial({ name: GFX.M.glass.name, color: '#E8F0F2', roughness: 0.03, transmission: 1, thickness: 0.004, ior: 1.52, transparent: true, opacity: 0.25, side: THREE.DoubleSide });
    root.traverse(o => { if (o.isMesh && o.material === GFX.M.glass) o.material = glas; });
    const dead = []; root.traverse(o => { if (o.isCSS2DObject || o.isLine || o.userData.noExport) dead.push(o); }); dead.forEach(o => o.parent && o.parent.remove(o));
    // Metadaten für DCC-Programme: nur flache Werte (Bezeichnung, Rack-ID, Gerätetyp) – keine Laufzeitobjekte
    root.traverse(o => {
      o.visible = true;
      const u = o.userData || {}, out = {};
      for (const [k, v] of Object.entries(u)) if (['string', 'number', 'boolean'].includes(typeof v) && !['spin', 'dispose', 'batch'].includes(k)) out[k] = v;
      if (u.pick) { if (u.pick.label) out.bezeichnung = u.pick.label; if (u.pick.type) out.geraetetyp = u.pick.type; if (u.pick.kind) out.art = u.pick.kind; }
      o.userData = out;
    });
    root.updateMatrixWorld(true);
    return { root, doors };
  }
  // glTF erlaubt UTF-8-Namen; nur die für Animationspfade reservierten Zeichen [ ] . : / werden ersetzt
  const cleanName = n => (n || '').replace(/[\[\]\.:\/]/g, '-').trim();
  function doorClip(root, doors) {
    // Keyframes für alle Türpivots: geschlossen → maximal geöffnet (Winkel aus der Kollisionsprüfung)
    const tracks = [];
    const byName = new Map(); root.traverse(o => { if (o.name.endsWith('Scharnierachse')) byName.set(o.uuid, o); });
    doors.forEach((d, i) => {
      const node = [...byName.values()].find(n => n.name === cleanName(d.pivot.name) && Math.abs(n.position.x - d.pivot.position.x) < 1e-6 && Math.abs(n.position.y - d.pivot.position.y) < 1e-6 && !n.userData.used);
      if (!node) return; node.userData.used = true;
      node.name = `${d.name} ${i + 1}`.replace(/\s+/g, '_');
      const times = [0, 1.2, 2.4], q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -d.leafDir * d.max);
      tracks.push(new THREE.QuaternionKeyframeTrack(`${node.name}.quaternion`, times, [...q0.toArray(), ...q1.toArray(), ...q1.toArray()]));
    });
    return tracks.length ? new THREE.AnimationClip('Tueren_oeffnen', 2.4, tracks) : null;
  }
  async function glb(s) {
    const { root, doors } = exportScene(s);
    root.name = `${SERIES[s.series].name} – ${configCode(s)}`;
    root.userData = { hersteller: 'SCHÄFER IT-Systems', konfiguration: configCode(s), abmessungen_mm: `${s.width}x${rackHeightMm(s)}x${s.depth}`, einheiten: 'Meter, Y oben' };
    root.traverse(o => { o.name = cleanName(o.name || o.type); });
    const clip = doorClip(root, doors);
    const exporter = new GLTFExporter();
    const data = await exporter.parseAsync(root, { binary: true, animations: clip ? [clip] : [], onlyVisible: true, maxTextureSize: 2048, includeCustomExtensions: false });
    download(new Blob([data], { type: 'model/gltf-binary' }), base(s) + '.glb');
  }
  async function usdz(s) {
    const { root } = exportScene(s, { fastenerDetail: false });
    // USDZ unterstützt keine Vertex-Farben/Instanzen vollständig → Instanzen in Meshes auflösen
    const inst = []; root.traverse(o => { if (o.isInstancedMesh) inst.push(o); });
    for (const im of inst) { const g = new THREE.Group(); g.name = im.name; const m = new THREE.Matrix4(); for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); const mm2 = new THREE.Mesh(im.geometry, im.material); mm2.applyMatrix4(m); g.add(mm2); } im.parent.add(g); im.parent.remove(im); }
    const data = await new USDZExporter().parseAsync(root, { quickLookCompatible: true });
    download(new Blob([data], { type: 'model/vnd.usdz+zip' }), base(s) + '.usdz');
  }
  function dxf(s) {
    // DXF R12, Einheit mm, Draufsicht: Umriss je Schrank + Schwenkbereiche + Beschriftung
    const E = [];
    const ln = (x1, y1, x2, y2, layer = 'SCHRANK') => E.push(`0\nLINE\n8\n${layer}\n10\n${x1.toFixed(1)}\n20\n${y1.toFixed(1)}\n30\n0\n11\n${x2.toFixed(1)}\n21\n${y2.toFixed(1)}\n31\n0`);
    const arc = (cx, cy, r, a0, a1, layer = 'TUERSCHWENK') => E.push(`0\nARC\n8\n${layer}\n10\n${cx.toFixed(1)}\n20\n${cy.toFixed(1)}\n30\n0\n40\n${r.toFixed(1)}\n50\n${a0.toFixed(2)}\n51\n${a1.toFixed(2)}`);
    const txt = (x, y, h, t, layer = 'TEXT') => E.push(`0\nTEXT\n8\n${layer}\n10\n${x.toFixed(1)}\n20\n${y.toFixed(1)}\n30\n0\n40\n${h}\n1\n${t}`);
    for (const rk of Stage.root.userData.racks || []) {
      const p = rk.position, u = rk.userData; const W = u.W * 1000, D = u.D * 1000, cx = p.x * 1000, cy = -p.z * 1000;
      ln(cx - W / 2, cy - D / 2, cx + W / 2, cy - D / 2); ln(cx + W / 2, cy - D / 2, cx + W / 2, cy + D / 2); ln(cx + W / 2, cy + D / 2, cx - W / 2, cy + D / 2); ln(cx - W / 2, cy + D / 2, cx - W / 2, cy - D / 2);
      txt(cx - W / 2 + 20, cy - 20, 40, `${rk.userData.rackId} ${SERIES[s.series].short} ${s.width}x${s.depth}`);
    }
    for (const d of Stage.Doors.list) {
      if (d.max <= 0) continue;
      const hx = d.hx * 1000, hy = -d.hz * 1000;
      const [x0, z0] = Stage.Doors.tip(d, 0), [x1, z1] = Stage.Doors.tip(d, d.max);
      let a0 = Math.atan2(-z0 * 1000 - hy, x0 * 1000 - hx) * 180 / Math.PI, a1 = Math.atan2(-z1 * 1000 - hy, x1 * 1000 - hx) * 180 / Math.PI;
      // DXF-Bögen laufen gegen den Uhrzeigersinn
      const ccw = (() => { const [xm, zm] = Stage.Doors.tip(d, d.max / 2); const am = Math.atan2(-zm * 1000 - hy, xm * 1000 - hx) * 180 / Math.PI; const n = v => (v + 360) % 360; return (n(am) - n(a0) + 360) % 360 < (n(a1) - n(a0) + 360) % 360; })();
      arc(hx, hy, d.w * 1000, ccw ? a0 : a1, ccw ? a1 : a0);
      ln(hx, hy, x1 * 1000, -z1 * 1000, 'TUERSCHWENK');
    }
    const out = `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n3\n0\nLAYER\n2\nSCHRANK\n70\n0\n62\n7\n6\nCONTINUOUS\n0\nLAYER\n2\nTUERSCHWENK\n70\n0\n62\n5\n6\nCONTINUOUS\n0\nLAYER\n2\nTEXT\n70\n0\n62\n8\n6\nCONTINUOUS\n0\nENDTAB\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${E.join('\n')}\n0\nENDSEC\n0\nEOF\n`;
    download(new Blob([out], { type: 'application/dxf' }), base(s) + '_Aufstellplan.dxf');
  }
  function svg(s) { download(new Blob([drawingSVG(s)], { type: 'image/svg+xml' }), base(s) + '_Zeichnung.svg'); }
  function csv(s) {
    const b = bom(s);
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const eur = v => v.toFixed(2).replace('.', ',');
    const rows = [['Pos.', 'Gruppe', 'Bestell-Nr.', 'Bezeichnung', 'Beschreibung', 'Menge', 'Einzelpreis netto (EUR)', 'Gesamt netto (EUR)', 'Preisquelle']];
    b.lines.forEach((l, i) => rows.push([i + 1, l.group, l.id, l.name, l.detail, l.qty, l.unit == null ? 'auf Anfrage' : eur(l.unit), l.total == null ? 'auf Anfrage' : eur(l.total), l.src === 'shop' ? `SCHÄFER Shop ${l.shop ? l.shop.shop : ''}`.trim() : l.src === 'list' ? 'eigene Preisliste' : '']));
    if (b.complete) rows.push([], ['', '', '', 'Summe netto', '', '', '', eur(b.netAfter)], ['', '', '', `MwSt. ${Math.round(BRAND.vat * 100)} %`, '', '', '', eur(b.vat)], ['', '', '', 'Gesamt brutto', '', '', '', eur(b.gross)]);
    else rows.push([], ['', '', '', 'Gesamtpreis auf Anfrage']);
    rows.push([], [priceLegal(b) + '; übrige Positionen auf Anfrage.']);
    rows.push([], ['Belegung (je Schrank)'], ['HE', 'Gerät', 'Leistung W', 'Gewicht kg', 'Tiefe mm']);
    s.devices.slice().sort((a, c) => c.u - a.u).forEach(d => { const D = DEVICES[d.type]; rows.push([d.u, D.name, D.w, String(D.kg).replace('.', ','), D.d]); });
    const text = '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n');
    download(new Blob([text], { type: 'text/csv;charset=utf-8' }), base(s) + '_Stueckliste.csv');
  }
  function json(project) { download(new Blob([JSON.stringify(Projects.exportable(project), null, 2)], { type: 'application/json' }), Projects.fileName(project)); }
  // Rendering mit 64 Subpixel-Durchläufen (Kantenglättung + rauschfreie Umgebungsverdeckung), bis 8K
  async function png(s, w = 3840, h = 2160, transparent = false, samples = 64, onProgress = null) {
    // Aktueller Blickwinkel, aufs Bildformat eingerahmt (nichts abgeschnitten), volle Detailstufe
    const blob = await Stage.renderBlob(w, h, { transparent, samples, framing: 'current', onProgress });
    download(blob, base(s) + (w >= 7680 ? '_8K' : w >= 3840 ? '_4K' : '') + (transparent ? '_freigestellt' : '') + '.png');
  }

  return { glb, usdz, dxf, svg, csv, json, png, download, base, exportScene };
})();
