/* =====================================================================
   REGELWERK – was mit was geht (Quellen: SCHÄFER-Kataloge, Datenblätter)
   Jede Regel hat eine Begründung und eine Quelle. normalize() wendet die
   Regeln an und merkt sich, welche gegriffen haben (s._fixed); die Oberfläche
   nennt daraus exakt den Grund, warum eine Option nicht wählbar ist.
   ---------------------------------------------------------------------
   Inhalt
     1. 19"-Ebenen: Rangierraum vorne, Ebenenabstand, Rangierraum hinten (Raster und Mindestmaße)
     2. Zustandsregeln (RULES): je Regel Bedingung, Korrektur, Begründung, Quelle
     3. Geräte-Regeln (NT-Fachboden-Matrix) – deviceStatus()
     4. Zubehör-Regeln – accessoryStatus()
     5. Anwendung in normalize(): applyRules(), applyFrontSpace(), optionReason() (Grund für ausgegraute Optionen)
     6. Produktdaten um Kombinationsregeln ergänzen
   ===================================================================== */

/* ---------- 19"-Ebenen: Rangierraum vorne, Ebenenabstand, Rangierraum hinten ----------
   IS-1/PX: 19"-Lochwinkel tiefenvariabel im 25-mm-Raster. Standard-Rangierraum vorne
   (Türaußenseite → 19"-Ebene) IS-1 112 mm, PX 115 mm, Colocation 600 × 1.200: 162 mm. */
const PLANE_GAP = { 600: 347, 800: 547, 900: 647, 1000: 747, 1200: 747 };
const FRONT_STEPS = { is1: [112, 137, 162, 187, 212, 237, 262], is1ip54: [112, 137, 162, 187, 212], px: [115, 140, 165, 190, 215] };
const MIN_REAR_SPACE = 60;
// Ebenenabstand: Standard nach Tiefe; hintere Ebene im 25-mm-Raster bis 200 mm nach vorn versetzbar (min. 297 mm)
function defaultPlaneGap(s) { return PLANE_GAP[s.depth] || 747; }
function planeGapOptions(s) { const d = defaultPlaneGap(s), o = []; for (let g = d; g >= Math.max(297, d - 200); g -= 25) o.push(g); return o; }
function planeGap(s) { return s.planeGap ?? defaultPlaneGap(s); }
function defaultFrontSpace(s) {
  if (s.series === 'nt') return 45;
  if (s.compartments > 1 && s.width === 600 && s.depth === 1200) return 162;
  return SERIES[s.series].frameOffset;
}
// Rangierraum hinten = Innentiefe (Türaußenseite vorn → Innenseite Rücktür) − vorne − Ebenenabstand
function rearSpace(s, fs = s.frontSpace) { if (s.series === 'nt') return 0; const inner = s.series === 'px' ? s.depth - 45 : s.depth - 10; return inner - fs - planeGap(s); }
function frontSpaceOptions(s) {
  if (s.series === 'nt') return [45];
  const base = defaultFrontSpace(s);
  const minGap = Math.min(...planeGapOptions(s));
  return (FRONT_STEPS[s.series] || [base]).filter(v => v >= base && rearSpace({ ...s, planeGap: minGap }, v) >= MIN_REAR_SPACE);
}
// Mindest-Rangierraum aus Einbauten und Zubehör (Katalog: Kabelmanager/Sprossen 162 mm, Rangierbügel 110 mm 137 mm)
function requiredFrontSpace(s) {
  let req = 0, why = '';
  for (const d of s.devices || []) { const D = DEVICES[d.type]; if (D && D.minFront && D.minFront > req) { req = D.minFront; why = D.short || D.name; } }
  for (const id of Object.keys(s.accessories || {})) { const p = productById(id); if (p && p.minFront && p.minFront > req) { req = p.minFront; why = p.name; } }
  if (req >= 162 && s.doorStyle === 'double' && Object.keys(s.accessories || {}).some(id => /Innenverriegelung/.test(productById(id)?.name || ''))) { req = 187; why += ' + Innenverriegelung'; }
  return { mm: req, why };
}

/* ---------- Zustandsregeln ---------- */
const H22 = s => [2000, 2200].includes(rackHeightMm(s));
const RULES = [
  { id: 'slotin', src: 'Katalog IT-Cooling 03/2024, S. 33–35',
    text: 'Slot-InCooler (105 × 1.710 mm, Tiefe 934–1.134 mm): IS-1 mit 800 mm Breite (symmetrische 19"-Ebene), Höhe 2.000/2.200 mm, Tiefe 1.000/1.200 mm',
    test: s => s.cooling === 'slotIn' && !(s.series === 'is1' && s.width === 800 && s.depth >= 1000 && H22(s)), fix: s => { s.cooling = 'passive'; } },
  { id: 'wallcooler', src: 'Katalog IT-Cooling 03/2024, S. 31',
    text: 'WallCooler: Aufnahme über die WallCooler-Seitenwand für IS-1-Racks mit Höhe 2.000/2.200 mm und Tiefe 1.000/1.200 mm',
    test: s => s.cooling === 'wallCooler' && !(H22(s) && [1000, 1200].includes(s.depth)), fix: s => { s.cooling = 'passive'; } },
  { id: 'backcooler', src: 'Katalog IT-Cooling 03/2024, S. 57–58',
    text: 'BackCooler ersetzt die Rücktür: IS-1 Serverrack mit Höhe 2.000/2.200 mm (Breite 600/700/800 mm)',
    test: s => s.cooling === 'backCooler' && !(s.model === 'is1server' && H22(s)), fix: s => { s.cooling = 'passive'; } },
  { id: 'sidecooler', src: 'Produktseiten SideCooler Economy, Enterprise und DX',
    text: 'SideCooler (300 mm breit) gibt es für Racks mit Höhe 2.000/2.200 mm und Tiefe 1.000/1.200 mm',
    test: s => s.cooling === 'sideCooler' && !(s.depth >= 1000 && H22(s)), fix: s => { s.cooling = 'passive'; } },
  { id: 'sidecooler-hpc', src: 'Produktseite SideCooler Enterprise/HPC',
    text: 'SideCooler HPC 60 kW: Höhe 2.200 mm, Tiefe 1.200 mm (bzw. 1.400 mm)',
    test: s => s.cooling === 'sideCooler' && SIDECOOLERS[s.sideCooler].hpc && !(rackHeightMm(s) === 2200 && s.depth === 1200), fix: s => { s.sideCooler = 'ent40'; } },
  { id: 'roof-fans-600', src: 'Katalog IT-Rack 05/2024, S. 24 und S. 55',
    text: 'Dach mit Lüftervorbereitung: bei 600 mm Tiefe (sowie PX 600 × 1.600 mm) höchstens 4 Lüfter',
    test: s => s.cooling === 'roof6' && (s.depth === 600 || (s.series === 'px' && s.width === 600 && s.he === 34)), fix: s => { s.cooling = 'roof4'; } },
  { id: 'roof-fans-entry', src: 'Katalog IT-Rack 05/2024, S. 24 und S. 80',
    text: 'Aktivlüfter werden in das zweiteilige Dach mit vorgelaserten Lüfterausbrüchen eingesetzt',
    test: s => ['roof2', 'roof4', 'roof6'].includes(s.cooling) && s.roof !== 'entry', fix: s => { s.roof = 'entry'; } },
  { id: 'filter-closed', src: 'Katalog IT-Rack 05/2024, S. 28 und S. 81',
    text: 'Filterlüfter dienen der Belüftung geschlossener Schränke – nicht mit perforierten Türen',
    test: s => ['filter', 'filterL'].includes(s.cooling) && (s.doorFront === 'perf' || s.doorRear === 'perf'), fix: s => { s.cooling = 'passive'; } },
  { id: 'ip54-roof', src: 'Katalog IT-Rack 05/2024, S. 22–24',
    text: 'IP54 nur mit einteiligem, geschlossenem Dach (mit Distanzbolzen angehoben gilt nur noch IP10)',
    test: s => s.series === 'is1ip54' && s.roof !== 'closed', fix: s => { s.roof = 'closed'; } },
  { id: 'elock-series', src: 'Katalog IT-Rack 05/2024, S. 43',
    text: 'iQdata e-lock: Wireless, Wired und 1150 für IS-1-Racks; für Netzwerktechnik (PX) die Variante Stand-Alone',
    test: s => s.lock.startsWith('e') && !(['is1', 'is1ip54'].includes(s.series) || (s.series === 'px' && s.lock === 'eStandalone')), fix: s => { s.lock = 'std'; } },
  { id: 'containment', src: 'Produktseite Einhausung · Katalog IT-Cooling 03/2024, S. 14–27',
    text: 'Gangeinhausung: zwei Reihen mit je mindestens 2 Server- oder Colocation-Racks, Tiefe ab 1.000 mm',
    test: s => s.containment !== 'none' && (!['is1server', 'is1colo'].includes(s.model) || s.rows < 2 || s.racksPerRow < 2 || s.depth < 1000), fix: s => { s.containment = 'none'; } },
  { id: 'containment-castors', src: 'Produktseite Einhausung',
    text: 'Eingehauste Racks stehen fest auf Nivellierfüßen oder Sockel – nicht auf Rollen',
    test: s => s.containment !== 'none' && s.base === 'castors', fix: s => { s.base = 'feet'; } },
  { id: 'px-planes', src: 'Katalog IT-Rack 05/2024, S. 57',
    text: 'Eine einzelne 19"-Ebene (2 Lochwinkel) gibt es nur beim PX Netzwerkschrank mit Rückwand',
    test: s => s.planes === 1 && !(s.series === 'px' && s.doorRear === 'backwall'), fix: s => { s.planes = 2; } },
];

/* ---------- Geräte-Regeln (NT-Fachboden-Matrix, Katalog IT-Rack S. 74–75 / Gesamtkatalog S. 190–191) ---------- */
function deviceStatus(type, s) {
  const D = DEVICES[type]; if (!D) return { ok: false, reason: 'unbekannt' };
  if (s.series === 'nt') {
    // Fachboden-Kompatibilität laut Katalog IT-Rack S. 74–75 (Mini Rack und Slimline ohne Freigabe)
    const v = s.ntVariant;
    if (['shelfFront', 'shelfPull'].includes(type) && !(['flat', '3part'].includes(v) || (v === 'std' && s.depth >= 500))) return { ok: false, reason: `${D.short}: in NT Boxen vormontiert T 500/600, Flat-Pack und 3-teilig` };
    if (type === 'shelf' && !(v === 'std' && s.depth === 600)) return { ok: false, reason: 'Fachboden fest 1 HE: in der NT Box nur vormontiert T 600 mit zweiter 19"-Ebene' };
    if (type === 'drawer1') return { ok: false, reason: 'Dokumentenschublade 1 HE: nicht für NT Boxen' };
  }
  if (D.planes === 2 && s.series === 'px' && s.planes === 1) return { ok: false, reason: `${D.short} benötigt eine vordere und eine hintere 19"-Ebene` };
  if (D.minFront) { const max = Math.max(...frontSpaceOptions(s)); if (max < D.minFront) return { ok: false, reason: `${D.short} benötigt mind. ${D.minFront} mm Rangierraum vorne – bei dieser Tiefe max. ${max} mm` }; }
  return { ok: true };
}

/* ---------- Zubehör-Regeln ---------- */
function accessoryStatus(p, s) {
  // Produkt aus echten Daten (Bestellnummern laut ANTEROS): nur Zubehör, das ANTEROS diesem Schrank zuordnet
  const real = productOf(s);
  if (real && real.articles && real.articles.length && !(p.pimFor || []).includes(articleNumber(s))) return { ok: false, reason: 'laut ANTEROS kein Zubehör dieses Schranks' };
  const f = p.fits;
  if (f) {
    if (f.series && !f.series.includes(s.series)) return { ok: false, reason: `nur für ${f.series.map(x => SERIES[x]?.short || x).join(', ')}` };
    if (f.w && !(Array.isArray(f.w) ? f.w.includes(s.width) : f.w === s.width)) return { ok: false, reason: `nur Breite ${Array.isArray(f.w) ? f.w.map(v => fmtNum(v)).join('/') : fmtNum(f.w)} mm` };
    if (f.d && f.d !== s.depth) return { ok: false, reason: `nur Tiefe ${fmtNum(f.d)} mm` };
    if (f.h && f.h !== rackHeightMm(s)) return { ok: false, reason: `nur Höhe ${fmtNum(f.h)} mm` };
    if (f.he && f.he !== s.he) return { ok: false, reason: `nur ${f.he} HE` };
    if (f.nt && s.series === 'nt') {
      if (f.nt.variants && !f.nt.variants.includes(s.ntVariant)) return { ok: false, reason: `nicht für ${SERIES.nt.variants[s.ntVariant].name}` };
      if (f.nt.stdDepths && s.ntVariant === 'std' && !f.nt.stdDepths.includes(s.depth)) return { ok: false, reason: `NT Box vormontiert nur T ${f.nt.stdDepths.map(v => fmtNum(v)).join('/')} mm` };
    }
  }
  if (p.notBase && p.notBase.includes(s.base)) return { ok: false, reason: `nicht mit ${BASES[s.base].name}` };
  if (p.minFront) { const max = Math.max(...frontSpaceOptions(s)); if (max < p.minFront) return { ok: false, reason: `benötigt mind. ${p.minFront} mm Rangierraum vorne – bei dieser Tiefe max. ${max} mm` }; }
  if (p.excludes) for (const id of Object.keys(s.accessories || {})) { if (id === p.id) continue; const q = productById(id); if (q && p.excludes.some(rx => rx.test(q.name))) return { ok: false, conflict: true, reason: `nicht zusammen mit „${q.name}“` }; }
  return { ok: true };
}

/* ---------- Anwendung in normalize() ---------- */
function applyRules(s) {
  s._fixed = [];
  if (s.frontSpace == null) s.frontSpace = defaultFrontSpace(s);
  if (s.planeGap != null && !planeGapOptions(s).includes(s.planeGap)) s.planeGap = null;
  if (![1, 2].includes(s.planes)) s.planes = 2;
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const r of RULES) if (r.test(s)) { r.fix(s); changed = true; if (!s._fixed.some(x => x.id === r.id)) s._fixed.push({ id: r.id, text: r.text, src: r.src }); }
    if (!changed) break;
  }
  // Zubehör, das nicht (mehr) passt
  for (const id of Object.keys(s.accessories)) {
    const p = productById(id); if (!p) continue;
    const st = accessoryStatus(p, s);
    if (!st.ok) { delete s.accessories[id]; s._fixed.push({ id: 'acc:' + id, text: `${p.name} entfernt – ${st.reason}` }); }
  }
  return s;
}
// Rangierraum: gültige Stufe, mindestens so groß wie Einbauten es verlangen (nach dem Platzieren der Geräte)
function applyFrontSpace(s) {
  const opts = frontSpaceOptions(s);
  if (!opts.includes(s.frontSpace)) s.frontSpace = opts.length ? nearest(opts, s.frontSpace) : defaultFrontSpace(s);
  const req = requiredFrontSpace(s);
  if (req.mm > s.frontSpace) {
    const up = opts.find(v => v >= req.mm);
    if (up != null) { s.frontSpace = up; s._fixed.push({ id: 'frontSpace', text: `Rangierraum vorne auf ${up} mm vergrößert – ${req.why} benötigt mindestens ${req.mm} mm`, auto: true }); }
  }
  // Hintere Ebene nach vorn versetzen, wenn hinten sonst kein Rangierraum bliebe
  if (s.series !== 'nt' && rearSpace(s) < MIN_REAR_SPACE) {
    const g = planeGapOptions(s).find(x => rearSpace({ ...s, planeGap: x }) >= MIN_REAR_SPACE);
    if (g != null) { s.planeGap = g === defaultPlaneGap(s) ? null : g; s._fixed.push({ id: 'planeGap', text: `Ebenenabstand auf ${g} mm verringert – hinter der 19"-Ebene bleiben ${rearSpace(s)} mm Rangierraum`, auto: true }); }
  }
  return s;
}
// Begründung, warum ein Patch nicht wie gewünscht übernommen wird
function optionReason(state, patch) {
  const before = new Set((normalize(state)._fixed || []).map(x => x.id));
  const n = normalize(Object.assign(clone(state), patch));
  const hit = (n._fixed || []).find(x => !before.has(x.id) && !x.auto);
  if (hit) return hit.text;
  return null;
}

/* ---------- Produktdaten um Kombinationsregeln ergänzen ---------- */
(function decorateProducts() {
  const byId = id => PRODUCT_INDEX.get(id);
  const set = (ids, o) => ids.forEach(id => { const p = byId(id); if (p) Object.assign(p, o); });
  // Kabelmanagement: Mindest-Rangierraum (Katalog IT-Rack S. 34–35, S. 78)
  const cRails = [/^C-Profilschienen/, /^Systemstreben/];
  set(['506001000', '506002000'], { minFront: 162, excludes: cRails });
  P.filter(p => /^C-Profilschienen|^Systemstreben/.test(p.name)).forEach(p => { p.excludes = [/^Kabelmanager vertikal/]; });
  set(['506005000', '506006000', '506015000', '506016000', '506017000'], { minFront: 162 });
  set(['7979120', '7979600'], { minFront: 137 });
  // NT-Fachboden-Matrix
  const ntAll = ['std', 'flat', '3part'];
  const fitNt = (id, nt) => { const p = byId(id); if (!p) return; p.fits = Object.assign({}, p.fits, { nt }); if (p.fits.series && !p.fits.series.includes('nt')) p.fits.series.push('nt'); };
  fitNt('6750000', { variants: ntAll, stdDepths: [500, 600] });
  fitNt('6750500', { variants: ntAll, stdDepths: [500, 600] });
  fitNt('7750250', { variants: ntAll });
  fitNt('7540500', { variants: ntAll, stdDepths: [500, 600] });
  fitNt('6550400', { variants: ['std'], stdDepths: [600] });
  fitNt('6757500', { variants: ['std'], stdDepths: [600] });
  ['6550500', '6550600', '6758500', '6760500', '6796000', '7963500'].forEach(id => { const p = byId(id); if (p && (!p.fits || !p.fits.series)) p.fits = Object.assign({}, p.fits, { series: ['is1', 'is1ip54', 'px'] }); });
  // NT Box Slimline: keine Flanschplatten, Kabelabfangschiene, Zusatz-Lochwinkel
  P.filter(p => p.fits && p.fits.series && p.fits.series.length === 1 && p.fits.series[0] === 'nt' && /Flanschplatte|Kabelabfangschiene|Lochwinkel/.test(p.name))
    .forEach(p => { p.fits.nt = Object.assign({}, p.fits.nt, { variants: ['std', 'flat', '3part', 'mini'] }); });
  // e-lock-Griffe und -Steuerung: IS-1 (Stand-Alone auch PX, Katalog IT-Rack S. 43)
  P.filter(p => p.cat === 'security' && /e-lock|Access Unit|Control Unit/i.test(p.name)).forEach(p => { p.fits = Object.assign({}, p.fits, { series: /Stand-Alone/i.test(p.name) ? ['is1', 'is1ip54', 'px'] : ['is1', 'is1ip54'] }); });
  // Geräte mit Mindest-Rangierraum
  DEVICES.hcm1.minFront = 162;
})();
