/* =====================================================================
   PRODUKTDATENBANK SCHÄFER IT-Systems
   Quellen: Katalog IT-Rack (Dr.-Nr. 0109/05.24), IT-Cooling (0112/03.24),
   IT-Power (0106/04.24), iFlex-Datenblatt, IT-Monitoring und IT-Security (12.21),
   Produktseiten schaefer-it-systems.de (abgerufen 01.10.2026). Jede Bestellnummer
   ist in diesen Unterlagen belegt; Platzhalter ohne Bestellnummer gibt es nicht.
   ---------------------------------------------------------------------
   Inhalt
     1. Bestellnummern: selbstsprechende IS-1-/PX-Nummer aus dem Zustand (articleNumber)
     2. SAP-Typenbezeichnung für den Dialog „Konfigurationscode“ (rackSapParts)
     3. Katalogseite und Lieferstatus je Modell (articleStatus)
     4. Produktkatalog (Zubehör und Systeme, Liste P): Dächer, Türen, Seiten- und Trennwände,
        Sockel/Rollen, 19"-Innenausbau, Kabelmanagement, Blindplatten/Fachböden, PX- und NT-Zubehör,
        Cooling, Einhausung, IT-Power (iFlex), Monitoring, Security
     5. Nachschlagen: productById(), registerExternalProducts() (z. B. Zubehör aus ANTEROS), productsFor()
   ===================================================================== */

/* ---------- Bestellnummern (selbstsprechend, Katalog IT-Rack S. 15 und Bestelltabellen) ----------
   IS-1: B 5 Art Breite Höhe Tiefe Fronttür Rücktür Seitenwände Farbe – z. B. B50822123305
   PX:   B 7 Art Breite Höhe Tiefe Fronttür Rücktür Seitenwände Lochwinkel – z. B. B75820081222 */
const IS1_TYPE = { server: '0', ip54: '1', colo2: '2', colo3: '3', network: '5', networkVent: '6' };
const DOOR_CODE = { none: '0', glass: '1', steel: '2', perf: '3', glass2: '4', steel2: '5', perf2: '6', backwall: '7' };
function is1TypeKey(s) {
  switch (s.model) {
    case 'is1ip54': return 'ip54';
    case 'is1colo': return s.compartments === 3 ? 'colo3' : 'colo2';
    case 'is1network': return s.cooling === 'roof2' ? 'networkVent' : 'network';
    default: return 'server';
  }
}
// Höhenschlüssel: Serverschränke 2.000 × 900 mm tragen im Katalog „21“ (S. 19)
function heightCode(s) { const H = rackHeightMm(s); return H === 2000 && s.depth === 900 && is1TypeKey(s) === 'server' ? '21' : String(Math.round(H / 100)).padStart(2, '0'); }
function articleNumber(s) {
  const dbl = s.doorStyle === 'double';
  const dc = t => DOOR_CODE[dbl ? ({ glass: 'glass2', steel: 'steel2', perf: 'perf2' }[t] || t) : t];
  if (s.series === 'is1' || s.series === 'is1ip54') {
    const t = IS1_TYPE[is1TypeKey(s)];
    return `B5${t}${String(s.width / 100)}${heightCode(s)}${String(s.depth / 100).padStart(2, '0')}${dc(s.doorFront)}${dc(s.doorRear)}${s.sides === 'none' ? '0' : '2'}${s.color === '9005' ? '5' : '0'}`;
  }
  if (s.series === 'px') {
    const x = s.doorFront === 'perf' && s.doorRear === 'perf' ? '0' : '5';
    const r = s.doorRear === 'backwall' ? '7' : dbl ? (s.doorRear === 'perf' ? '6' : '4') : DOOR_CODE[s.doorRear];
    return `B7${x}${s.width / 100}${Math.round(rackHeightMm(s) / 100).toString().padStart(2, '0')}${String(s.depth / 100).padStart(2, '0')}${DOOR_CODE[s.doorFront]}${r}${s.sides === 'none' ? '0' : '2'}${s.planes === 1 ? '1' : '2'}`;
  }
  if (s.series === 'nt') {
    const v = s.ntVariant || 'std';
    if (v === 'mini') return s.doorFront === 'perf' ? '7318690' : '7318680';
    if (v === 'slim') return s.he <= 4 ? '7317000' : '7318000';
    if (v === 'flat') return `74${String(s.he).padStart(2, '0')}500`;
    if (v === '3part') return `73${String(s.he).padStart(2, '0')}650`;
    return `73${String(s.he).padStart(2, '0')}${s.depth / 100}00`;
  }
  return '';
}
/* ---------- SAP-Typenbezeichnung (Dialog „Konfigurationscode“) ----------
   Vorläufiges Demo-Schema für den ganzen Schrank, z. B. „IS1 800 47 1200 PP 9005 DL2 2S RMS+“:
   Modell, Breite, Höhe (HE), Tiefe, Türen vorn/hinten, Farbe – danach nur gewählte Ausstattung
   (Unterbau, Dach, Seitenwände, Kühlung, PDU, Monitoring, Schloss, Brandschutz, Reihe/Einhausung).
   Das endgültige Schema legt SCHÄFER noch fest; die Bestellnummer (articleNumber) bleibt unverändert. */
const SAP_MODEL = { is1server: ['IS1', 'Serverrack IS-1'], is1network: ['IS1N', 'Netzwerkrack IS-1'], is1colo: ['IS1C', 'Colocation IS-1'], is1ip54: ['IS1P', 'Schutzschrank IP54'], px: ['PX', 'PX Rack'], nt: ['NT', 'NT Box'] };
const SAP_DOOR = { perf: ['P', 'passiv belüftet'], glass: ['G', 'Sichttür'], steel: ['S', 'geschlossen'], backwall: ['W', 'Rückwand'], none: ['0', 'ohne'] };
const SAP_BASE = { feet: ['', 'Nivellierfüße (Serie)'], plinth: ['SO1', 'Sockel 100'], plinthVent: ['SO1L', 'Sockel 100 belüftet'], plinth200: ['SO2', 'Sockel 200'], plinth200Vent: ['SO2L', 'Sockel 200 belüftet'], castors: ['LR', 'Lenkrollen'], wall: ['WM', 'Wandmontage'], rubber: ['GF', 'Gummifüße'] };
const SAP_ROOF = { entry: ['', 'Dach mit Kabeleinführung (Serie)'], closed: ['DG', 'Dach geschlossen'], closedRaised: ['DGE', 'Dach geschlossen, erhöht'] };
const SAP_SIDES = { closed: ['', 'mit Seitenwänden (Serie)'], none: ['OS', 'ohne Seitenwände'], bay: ['AR', 'Anreihung'] };
const SAP_SC = { eco10: 'SC10', eco30: 'SC30', ent30: 'SC30E', ent40: 'SC40E', hpc60: 'SC60H', dx28: 'SCDX' };
const SAP_COOL = { passive: ['', 'ohne aktive Kühlung'], roof2: ['DL2', 'Dachlüfter 2'], roof4: ['DL4', 'Dachlüfter 4'], roof6: ['DL6', 'Dachlüfter 6'], filter: ['FL1', 'Filterlüfter 148'], filterL: ['FL2', 'Filterlüfter 250'], ntFan: ['NL', 'Lüfterplatte'], slotIn: ['SIC', 'Slot-InCooler'], wallCooler: ['WC', 'WallCooler'], sideCooler: ['SC…', 'SideCooler'], backCooler: ['BC', 'BackCooler'], dlc: ['DLC', 'InRack DLC'] };
const SAP_RMS = { none: ['', 'kein Monitoring'], rms442: ['RMS', 'iQdata RMS 442'], rms842: ['RMS+', 'iQdata RMS 842+'] };
const SAP_LOCK = { std: ['', 'Schwenkhebelgriff (Serie)'], cyl: ['ZY', 'eigene Schließanlage'], eBasic: ['ELB', 'e-lock Basic'], eStandalone: ['ELS', 'e-lock Stand-Alone'], eWired: ['ELW', 'e-lock Wired'], eWireless: ['ELF', 'e-lock Wireless'] };
const SAP_AISLE = { none: ['', 'keine Einhausung'], cold: ['KG', 'Kaltgang'], hot: ['WG', 'Warmgang'] };
function rackSapParts(s) {
  const opts = T => Object.values(T).map(([code, name]) => ({ code, name }));
  const parts = [], add = (code, label, value, options = []) => { if (code) parts.push({ code: String(code), label, value, options }); };
  const [mc, mn] = SAP_MODEL[s.model] || ['RACK', 'Rack'];
  add(s.model === 'is1colo' ? `${mc}${s.compartments}` : mc, s.model === 'is1colo' ? `${s.compartments} Abteile` : 'Modell', mn, opts(SAP_MODEL));
  add(s.width, 'Breite', `${s.width} mm`);
  add(s.he, 'HE', `${s.he} HE · ${fmtNum(rackHeightMm(s))} mm`);
  add(s.depth, 'Tiefe', `${s.depth} mm`);
  const df = SAP_DOOR[s.doorFront] || SAP_DOOR.none, dr = SAP_DOOR[s.doorRear] || SAP_DOOR.none, dbl = s.doorStyle === 'double';
  add(df[0] + dr[0] + (dbl ? '2' : ''), 'Türen', `vorn ${df[1]}, hinten ${dr[1]}${dbl ? ', zweiflügelig' : ''}`, [...opts(SAP_DOOR), { code: '…2', name: 'zweiflügelig' }]);
  add(s.color, 'Farbe', `${COLORS[s.color].ral} ${COLORS[s.color].name}`, Object.entries(COLORS).map(([k, c]) => ({ code: k, name: c.name })));
  const pick = (T, k, label, value) => { const e = T[k]; if (e) add(e[0], label, value || e[1], opts(T)); };
  pick(SAP_BASE, s.base, 'Unterbau');
  if (s.model === 'is1server') pick(SAP_ROOF, s.roof, 'Dach');
  pick(SAP_SIDES, s.sides, 'Seiten');
  if (s.cooling === 'sideCooler') add(SAP_SC[s.sideCooler] || 'SC', 'Kühlung', (SIDECOOLERS[s.sideCooler] || {}).name || 'SideCooler', [...opts(SAP_COOL).filter(o => o.code !== 'SC…'), ...Object.entries(SAP_SC).map(([k, c]) => ({ code: c, name: SIDECOOLERS[k].name }))]);
  else if (s.cooling === 'backCooler') add(s.backCoolerIVU ? 'BC+' : 'BC', 'Kühlung', s.backCoolerIVU ? 'BackCooler mit Inside Ventilation-Unit' : 'BackCooler', [...opts(SAP_COOL), { code: 'BC+', name: 'BackCooler mit Inside Ventilation-Unit' }]);
  else pick(SAP_COOL, s.cooling, 'Kühlung');
  if (s.pdu && s.pdu.cls && s.pdu.cls !== 'none') add(`${s.pdu.count}${s.pdu.cls}`, 'PDU', `${s.pdu.count} × ${PDU_CLASSES[s.pdu.cls].name}`, Object.entries(PDU_CLASSES).filter(([k]) => k !== 'none').map(([k, c]) => ({ code: `${s.pdu.count}${k}`, name: `${s.pdu.count} × ${c.name}` })));
  pick(SAP_RMS, s.rms, 'Monitoring');
  pick(SAP_LOCK, s.lock, 'Schloss');
  if (s.fire && s.fire !== 'none') add('BS', 'Brandschutz', 'Brandfrüherkennung mit Löschung');
  const racks = (s.racksPerRow || 1) * (s.rows || 1);
  if (racks > 1) add(`${s.racksPerRow}x${s.rows}`, 'Racks', `${s.rows} ${s.rows === 1 ? 'Reihe' : 'Reihen'} à ${s.racksPerRow} Racks`);
  pick(SAP_AISLE, s.containment, 'Einhausung');
  return parts;
}
// Jede wählbare Ausführung ist ein Komplettschrank aus der Bestelltabelle (siehe PORTFOLIO)
const CATALOG_PAGE = { is1server: 19, is1network: 17, is1colo: 21, is1ip54: 23 };
function articleStatus(s) {
  const art = articleNumber(s);
  let page = CATALOG_PAGE[s.model];
  if (s.series === 'px') page = { network: 55, backwall: 57, server: 59 }[pxKind(s)];
  if (s.series === 'nt') page = { std: 66, flat: 66, '3part': 68, mini: 70, slim: 72 }[s.ntVariant] || 66;
  const ok = s.series === 'nt' || !!portfolioEntry(s);
  // Echte Daten: Gilt die Bestellnummer laut PIM (ANTEROS) als vorhandener Artikel?
  const pp = typeof productOf === 'function' ? productOf(s) : null;
  if (pp && pp.articles && pp.articles.length) {
    const real = pp.articles.includes(art);
    return { art, standard: real, label: real ? 'Artikel laut ANTEROS' : 'kein Artikel in ANTEROS', src: 'ANTEROS-Export' };
  }
  return { art, standard: ok, label: ok ? 'Katalogartikel' : 'nicht im Katalog', src: `Katalog IT-Rack 05/2024, S. ${page}` };
}

/* ---------- Produktkatalog (Zubehör & Systeme) ----------
   Felder: id (Bestell-Nr.), name, cat, sub, fits (Filter), specs, dims, kg, model (3D), price (EUR netto, optional) */
const CATS = {
  rack:     { name: 'IT-Racks', icon: 'rack' },
  network:  { name: 'Netzwerktechnik', icon: 'net' },
  acc:      { name: 'Rack-Systemzubehör', icon: 'tools' },
  inner:    { name: '19"-Innenausbau', icon: 'layers' },
  cable:    { name: 'Kabelmanagement', icon: 'cable' },
  cooling:  { name: 'Cooling', icon: 'wind' },
  contain:  { name: 'Einhausung', icon: 'aisle' },
  power:    { name: 'IT-Power', icon: 'bolt' },
  monitor:  { name: 'Monitoring', icon: 'pulse' },
  security: { name: 'Security', icon: 'lock' },
  edge:     { name: 'Edge Computing', icon: 'edge' },
};
const P = [];
const prod = (o) => { P.push(o); return o; };
const col = (a7035, a9005) => ({ '7035': a7035, '9005': a9005 });

/* ---- Dächer ---- */
[[600, 600, '506705010', '506705060', '506705020', '506705080'], [600, 800, '506706010', '506706060', '506715020', '506715060'], [600, 900, '506720010', '506720060', '506720020', '506720080'],
 [600, 1000, '506730010', '506730060', '506720120', '506721120'], [600, 1200, '506740010', '506740090', '506720250', '506720260'], [700, 1000, '506520120', '506520150', '506522120', '506522150'],
 [700, 1200, '506521120', '506521150', '506523120', '506523150'], [800, 600, '506905010', '506905050', '506905030', '506905060'], [800, 800, '506915010', '506951050', '506915030', '506915060'],
 [800, 900, '506920010', '506920060', '506920030', '506920080'], [800, 1000, '506930010', '506930050', '506920120', '557006102'], [800, 1200, '506940010', '506940050', '506920220', '506920250']].forEach(([w, d, c1, c2, o1, o2]) => {
  prod({ id: c1, idAlt: c2, colors: col(c1, c2), name: `IS-1 Dach geschlossen IP54 ${w} × ${fmtNum(d)}`, cat: 'acc', sub: 'Verkleidungsteile', fits: { series: ['is1', 'is1ip54'], w, d }, specs: { 'Schutzart': 'IP54 (mit Distanzbolzen IP10)', 'Material': 'Stahlblech 1,50 mm, pulverbeschichtet', 'Ausführung': 'einteilig, geschlossen' }, model: 'roofClosed' });
  prod({ id: o1, idAlt: o2, colors: col(o1, o2), name: `IS-1 Dach 2-teilig mit Kabeleinführung ${w} × ${fmtNum(d)}`, cat: 'acc', sub: 'Verkleidungsteile', fits: { series: ['is1'], w, d }, specs: { 'Schutzart': 'IP20', 'Kabeleinführung': 'hinten, Bürstenleisten; seitlich vorgelasert ab B700', 'Lüftervorbereitung': d === 600 ? 'max. 4 Lüfter' : 'max. 6 Lüfter', 'Material': 'Stahlblech 1,50 mm; Bürste TPE-V/PP' }, model: 'roofEntry' });
});
prod({ id: '506715000', name: 'Distanzbolzen für Dach (VE 4)', cat: 'acc', sub: 'Verkleidungsteile', fits: { series: ['is1', 'is1ip54'] }, specs: { 'Funktion': 'Dach anheben zur passiven Belüftung (IP10)' } });
[['507713100', 'B600 / T800'], ['507713300', 'B700'], ['507713200', 'B800 / T900–1.200']].forEach(([id, f]) => prod({ id, name: `Bürstenleisten für Dach, ${f} (VE 2)`, cat: 'acc', sub: 'Verkleidungsteile', fits: { series: ['is1'] }, specs: { 'Material': 'TPE-V (UL94 HB) / PP' } }));

/* ---- Türen IS-1 ---- */
[[600, 1200, '1', ['506985000', '506985050'], ['506980500', '506980550'], ['506989000', '506989050']], [600, 2000, '1', ['506988000', '506988050'], ['506983500', '506983550'], ['506989500', '506989550']],
 [600, 2200, '1', ['506936500', '506936550'], ['506935500', '506935550'], ['506940000', '506940500']], [700, 2000, '1', ['506588000', '506588050'], ['506583500', '506583550'], ['506594500', '506594550']],
 [700, 2200, '1', ['506537000', '506537050'], ['506535500', '506535550'], ['506595500', '506595550']], [800, 1200, '1', ['506985500', '506985550'], ['506981000', '506981050'], ['506993000', '506993050']],
 [800, 2000, '1', ['506988500', '506988550'], ['506984000', '506984050'], ['506994500', '506994550']], [800, 2200, '1', ['506937000', '506937050'], ['506936000', '506936050'], ['506938000', '506938050']],
 [800, 2000, '2', ['506958000', '506958050'], ['506958500', '506958550'], ['506956500', '506956550']], [800, 2200, '2', ['506959000', '506959050'], ['506956000', '506956070'], ['506958060', '506958070']]].forEach(([w, h, n, st, gl, pf]) => {
  for (const [t, a] of [['geschlossen', st], ['Sichttür ESG 3 mm', gl], ['passiv belüftet (81 %)', pf]])
    prod({ id: a[0], colors: col(...a), name: `IS-1 Tür ${n === '2' ? '2-teilig' : '1-teilig'} ${t}, ${w} × ${fmtNum(h)}`, cat: 'acc', sub: 'Türen', fits: { series: ['is1', 'is1ip54'], w, h }, specs: { 'Schließung': 'Schwenkhebelgriff, PHZ 30/10, EK333, 4-Punkt', 'Material': 'Stahlblech 1,50 mm', 'Perforation': t.includes('belüftet') ? 'Wabenlochung SW 6, Teilung 6,7 mm, 81 % frei' : '–' } });
});
[['506000120', 1200], ['506000180', 1800], ['506000200', 2000], ['506000220', 2200]].forEach(([id, h]) => prod({ id, name: `Innenverriegelung für 2-teilige Türen, H ${fmtNum(h)}`, cat: 'acc', sub: 'Türen', fits: { series: ['is1'], h } }));
prod({ id: '506790800', name: 'Seitenwand-Innenverriegelung einteilig', cat: 'acc', sub: 'Verkleidungsteile', fits: { series: ['is1'] } });
prod({ id: '506790900', name: 'Seitenwand-Innenverriegelung vertikal geteilt', cat: 'acc', sub: 'Verkleidungsteile', fits: { series: ['is1'] } });
prod({ id: '506790600', name: 'Vorreibersatz für Seitenwände IP20', cat: 'acc', sub: 'Verkleidungsteile', fits: { series: ['is1'] }, specs: { 'Lieferumfang': '2 Zylindervorreiber, 2 Schlüssel' } });

/* ---- Seitenwände ---- */
[[1200, 600], [1200, 800], [1200, 900], [1200, 1000], [1600, 600], [1600, 800], [1800, 600], [1800, 800], [1800, 900], [1800, 1000], [1800, 1200], [2000, 600], [2000, 800], [2000, 900], [2000, 1000], [2000, 1200], [2000, 1400], [2200, 800], [2200, 900], [2200, 1000], [2200, 1200], [2200, 1400]].forEach(([h, d]) => {
  const c = `${String(h / 100).padStart(2, '0')}${String(d / 10).padStart(3, '0').slice(-3)}`;
  const code = `${h / 100 | 0}`.padStart(2, '0') + (d >= 1000 ? String(d / 100) : '0' + String(d / 100)).padStart(2, '0');
  const ip20 = `510${code}00`, ip54 = `511${code}00`;
  prod({ id: ip20, colors: col(ip20, ip20.slice(0, 7) + '50'), name: `IS-1 Seitenwände IP20, H ${fmtNum(h)} × T ${fmtNum(d)} (Paar)`, cat: 'acc', sub: 'Verkleidungsteile', fits: { series: ['is1', 'is1ip54'], h, d }, specs: { 'Ausführung': h >= 1800 && d >= 1000 ? 'vertikal geteilt' : 'einteilig', 'Material': 'Stahlblech 0,75 mm, pulverbeschichtet', 'Befestigung': 'verschraubt' }, model: 'sidePanels' });
  prod({ id: ip54, colors: col(ip54, ip54.slice(0, 7) + '50'), name: `IS-1 Seitenwände IP54, H ${fmtNum(h)} × T ${fmtNum(d)} (Paar)`, cat: 'acc', sub: 'Verkleidungsteile', fits: { series: ['is1', 'is1ip54'], h, d }, specs: { 'Schutzart': 'IP54', 'Ausführung': h >= 1800 && d >= 1000 ? 'vertikal geteilt' : 'einteilig' } });
});
/* ---- Trennwände ---- */
[[2000, 600, '506739500'], [2000, 800, '506739090'], [2000, 900, '506739110'], [2000, 1000, '506739100'], [2000, 1200, '506739200'], [2200, 600, '506739600'], [2200, 800, '557005540'], [2200, 900, '506739120'], [2200, 1000, '506739300'], [2200, 1200, '506739400']].forEach(([h, d, id]) =>
  prod({ id, name: `IS-1 Trennwand H ${fmtNum(h)} × T ${fmtNum(d)}`, cat: 'acc', sub: 'Verkleidungsteile', fits: { series: ['is1'], h, d }, specs: { 'Knock-outs': 'oben/unten je 6 × Ø 26 mm + 2 × Ø 7 mm', 'Material': 'Stahlblech 1,00 mm, verzinkt' } }));

/* ---- Sockel, Bodenmodule, Füße, Rollen ---- */
[[600, 600, '506721000', '506721050', '506723000', '506723050', '506966200', '506966250', '506966300', '506966350'], [600, 800, '506722000', '506722050', '506724000', '506724050', '506968200', '506968250', '506968300', '506968350'],
 [600, 900, '506726000', '506726050', '506725000', '506725050', '506969200', '506969250', '506969300', '506969350'], [600, 1000, '506722500', '506722550', '506723500', '506723550', '506961200', '506961250', '506961300', '506961350'],
 [600, 1200, '506728500', '506728550', '506727500', '506727550', '506962200', '506962250', '506962300', '506962350'], [700, 1000, '506522500', '506522550', '506523500', '506523550', '506971200', '506971250', '506971300', '506971350'],
 [700, 1200, '506521500', '506521550', '506524500', '506524550', '506972200', '506972250', '506972300', '506972350'], [800, 800, '506922000', '506922050', '506924000', '506924050', '506922200', '506922250', '506924200', '506924250'],
 [800, 900, '506926000', '506926050', '506925000', '506925050', '506926200', '506926250', '506925200', '506925250'], [800, 1000, '506922500', '506922550', '506923500', '506923550', '506928200', '506928260', '506923200', '506923250'],
 [800, 1200, '506921500', '506921550', '506924500', '506924550', '506921200', '506921250', '506927200', '506927260']].forEach(([w, d, v1, v2, g1, g2, v201, v202, g201, g202]) => {
  prod({ id: v1, colors: col(v1, v2), name: `IS-1 Sockel H 100 passiv belüftet ${w} × ${fmtNum(d)}`, cat: 'acc', sub: 'Bodengruppen', fits: { series: ['is1'], w, d }, specs: { 'Höhe': '100 mm', 'Blenden': 'abnehmbar, Langloch-Perforation', 'Lieferumfang': '4 Sockelecken, 4 Blenden, 4 Stellfüße' }, model: 'plinthVent' });
  prod({ id: g1, colors: col(g1, g2), name: `IS-1 Sockel H 100 geschlossen ${w} × ${fmtNum(d)}`, cat: 'acc', sub: 'Bodengruppen', fits: { series: ['is1', 'is1ip54'], w, d }, specs: { 'Höhe': '100 mm', 'Blenden': 'abnehmbar, geschlossen' }, model: 'plinth' });
  prod({ id: v201, colors: col(v201, v202), name: `IS-1 Sockel H 200 passiv belüftet ${w} × ${fmtNum(d)}`, cat: 'acc', sub: 'Bodengruppen', fits: { series: ['is1'], w, d }, specs: { 'Höhe': '200 mm', 'Lieferumfang': '2 Tiefenprofile, 4 Blenden, 4 Stellfüße' }, model: 'plinth200Vent' });
  prod({ id: g201, colors: col(g201, g202), name: `IS-1 Sockel H 200 geschlossen ${w} × ${fmtNum(d)}`, cat: 'acc', sub: 'Bodengruppen', fits: { series: ['is1', 'is1ip54'], w, d }, specs: { 'Höhe': '200 mm' }, model: 'plinth200' });
});
[[600, 600, '507006060', '509606000'], [600, 800, '507006080', '509608000'], [600, 900, '507006090', '509609000'], [600, 1000, '507006100', '509601000'], [600, 1200, '507006120', '509601200'], [700, 1000, '507007100', '507601000'], [700, 1200, '507007120', '507601200'], [800, 600, '507008060', '508806000'], [800, 800, '507008080', '508808000'], [800, 900, '507008090', '508809000'], [800, 1000, '507008100', '508801000'], [800, 1200, '507008120', '508801200']].forEach(([w, d, c, b]) => {
  prod({ id: c, name: `IS-1 Bodenmodul geschlossen ${w} × ${fmtNum(d)}`, cat: 'acc', sub: 'Bodengruppen', fits: { series: ['is1', 'is1ip54'], w, d }, specs: { 'Material': 'Bodenbleche 1,50 mm verzinkt' } });
  prod({ id: b, name: `IS-1 Bodenmodul mit Kabeleinführung ${w} × ${fmtNum(d)}`, cat: 'acc', sub: 'Bodengruppen', fits: { series: ['is1'], w, d }, specs: { 'Kabeleinführung': 'Bürstenleisten TPE-V/PP' } });
});
prod({ id: '504000150', name: 'Stellfüße Ø 60 mm, M12 × 25 (4 Stück)', cat: 'acc', sub: 'Bodengruppen', fits: { series: ['is1', 'is1ip54'] }, specs: { 'Material': 'Stahl verzinkt, Schutzkappen PA' }, model: 'feet' });
prod({ id: '506790300', name: 'Lenkrollen (2 × mit Totalfeststeller)', cat: 'acc', sub: 'Bodengruppen', fits: { series: ['is1'] }, specs: { 'Belastbarkeit': '300 kg je Rack', 'Bodenfreiheit': '100 mm', 'Hinweis': 'nicht mit Sockel kombinierbar' }, model: 'castors' });
prod({ id: '506790400', name: 'Schwerlastrollen (4 Stück)', cat: 'acc', sub: 'Bodengruppen', fits: { series: ['is1'] }, specs: { 'Belastbarkeit': '7.500 N je Rack', 'Bodenfreiheit': 'ca. 55 mm' } });

/* ---- 19"-Innenausbau ---- */
[['506783500', 25, 1200], ['506785000', 43, 2000], ['506780500', 47, 2200]].forEach(([id, he, h]) => prod({ id, name: `IS-1 19"-Lochwinkel ${he} HE (2 Stück)`, cat: 'inner', sub: '19"-Ebenen', fits: { series: ['is1', 'is1ip54'], he }, specs: { 'Material': 'FVZS350GD+Z275MAC, 2,00 mm verzinkt', 'Lochung': '9,5-mm-Quadratlochung, gegenläufige HE-Beschriftung' } }));
[['506254300', 600], ['507254300', 700], ['508254300', 800]].forEach(([id, w]) => prod({ id, name: `IS-1 19"-Einbausatz B${w}`, cat: 'inner', sub: '19"-Ebenen', fits: { series: ['is1'], w }, specs: { 'Montage': w === 600 ? 'Einbauwinkel am Rahmenprofil' : 'Querträger im 25-mm-Raster, symmetrisch/asymmetrisch' } }));
prod({ id: '507790000', name: 'Erdungsset IS-1', cat: 'acc', sub: 'Erdung', fits: { series: ['is1', 'is1ip54'] }, specs: { 'Inhalt': '4 × H07V-K 6 mm² gn/ge 300 mm, 4 × 150 mm' } });
prod({ id: '7290000', name: 'Erdungsset PX', cat: 'acc', sub: 'Erdung', fits: { series: ['px'] }, specs: { 'Inhalt': '4 × H07V-K 6 mm² gn/ge 240 mm' } });
prod({ id: '506790200', name: 'Anreihsatz IS-1 mit Abdichtmaterial', cat: 'acc', sub: 'Anreihung', fits: { series: ['is1', 'is1ip54'] }, specs: { 'Inhalt': '6 Distanzhülsen, 6 Gewindebuchsen, 6 Schrauben, 6,6 m EPDM-Dichtung' } });
prod({ id: '506790100', name: 'Anreihsatz IS-1 ohne Abdichtmaterial', cat: 'acc', sub: 'Anreihung', fits: { series: ['is1'] } });
prod({ id: '506790150', name: 'Abdichtmaterial 6,6 m (EPDM U-Profil)', cat: 'acc', sub: 'Anreihung', fits: { series: ['is1'] } });
[['506602000', '506602050', 600, 2000, 'geschlossen'], ['506602200', '506602250', 600, 2200, 'geschlossen'], ['507702000', '507702050', 700, 2000, '2 × 2 HE asym.'], ['507702200', '507702250', 700, 2200, '2 × 2 HE asym.'], ['506802000', '506802050', 800, 2000, '4 × 2 HE'], ['506802200', '506802250', 800, 2200, '4 × 2 HE'], ['507802000', '507802050', 800, 2000, '2 × 4 HE asym.'], ['507802200', '507802250', 800, 2200, '2 × 4 HE asym.']].forEach(([a, b, w, h, f]) =>
  prod({ id: a, colors: col(a, b), name: `Universalschottset B${w} H${fmtNum(h)} (${f})`, cat: 'inner', sub: 'Luftführung', fits: { series: ['is1'], w, h }, specs: { 'Funktion': 'Trennung Kalt-/Warmluft an der 19"-Ebene', 'Lieferumfang': '2 vertikale Schottblenden, Schottung oben, Schottboden' }, model: 'airSeal' }));
[['506106000', 600], ['506107000', 700], ['506108000', 800], ['506109000', 900], ['506110000', 1000], ['506112000', 1200]].forEach(([id, l]) => prod({ id, name: `C-Profilschienen L ${fmtNum(l)} (VE 2)`, cat: 'cable', sub: 'Kabelabfangung', fits: { series: ['is1'] }, specs: { 'Material': '1,50 mm verzinkt' } }));
[['504000010', 600], ['504000130', 700], ['504000020', 800], ['506742500', 900], ['504000030', 1000], ['504000040', 1200]].forEach(([id, l]) => prod({ id, name: `Systemstreben 75 mm, L ${fmtNum(l)} (VE 2)`, cat: 'cable', sub: 'Kabelabfangung', fits: { series: ['is1'] } }));
prod({ id: '504000180', name: 'Systemprofil vertikal H 2.000 (VE 2)', cat: 'inner', sub: '19"-Ebenen', fits: { series: ['is1'] } });
prod({ id: '504000190', name: 'Systemprofil vertikal H 2.200 (VE 2)', cat: 'inner', sub: '19"-Ebenen', fits: { series: ['is1'] } });
/* ---- Kabelmanagement ---- */
[[2000, 100, '506102000', '506102050'], [2000, 150, '506152000', '506152050'], [2000, 200, '506202000', '506202050'], [2200, 100, '506102200', '506102250'], [2200, 150, '506152200', '506152250'], [2200, 200, '506202200', '506202250']].forEach(([h, b, a, c]) =>
  prod({ id: a, colors: col(a, c), name: `Kabelrinne vertikal H ${fmtNum(h)} × B ${b}`, cat: 'cable', sub: 'Vertikal', fits: { series: ['is1'], h }, specs: { 'Kabelfinger': 'Abstand 9,5 mm', 'Material': 'Stahl 1,50 mm pulverbeschichtet' } }));
prod({ id: '506001000', colors: col('506001000', '506001050'), name: 'Kabelmanager vertikal H 2.000 / 41 HE', cat: 'cable', sub: 'Vertikal', fits: { series: ['is1'], w: [700, 800] }, specs: { 'Kanal': '90 × 112 mm', 'Kabelfinger': '18 × 5-fach, PC+ABS FR40', 'Rangierraum': 'min. 162 mm' }, model: 'vcm' });
prod({ id: '506002000', colors: col('506002000', '506002050'), name: 'Kabelmanager vertikal H 2.200 / 45 HE', cat: 'cable', sub: 'Vertikal', fits: { series: ['is1'], w: [700, 800] }, specs: { 'Kanal': '90 × 112 mm' }, model: 'vcm' });
prod({ id: '506003000', colors: col('506003000', '506003050'), name: 'Tiefentraverse (Einschubtiefe 547–747 mm)', cat: 'cable', sub: 'Vertikal', fits: { series: ['is1'] } });
prod({ id: '506004000', colors: col('506004000', '506004050'), name: 'Quertraverse', cat: 'cable', sub: 'Vertikal', fits: { series: ['is1'] } });
prod({ id: '506005000', colors: col('506005000', '506005050'), name: '19"-Kabelmanager horizontal 1 HE', cat: 'cable', sub: 'Horizontal', u: 1, specs: { 'Kabelfinger': '4 × 5-fach, Deckel werkzeuglos' }, device: 'hcm1' });
prod({ id: '506006000', colors: col('506006000', '506006050'), name: '19"-Kabelmanager horizontal 2 HE', cat: 'cable', sub: 'Horizontal', u: 2, device: 'hcm2' });
prod({ id: '506007000', colors: col('506007000', '506007050'), name: '19"-Überlängenablage 1 HE', cat: 'cable', sub: 'Horizontal', u: 1, specs: { 'Maße': '400 × 30 × 100 mm' } });
prod({ id: '506008000', colors: col('506008000', '506008050'), name: '19"-Überlängenablage 2 HE', cat: 'cable', sub: 'Horizontal', u: 2, specs: { 'Maße': '400 × 73 × 100 mm' } });
prod({ id: '506015000', name: 'Kabelführungssprossen 5 HE (VE 4)', cat: 'cable', sub: 'Vertikal', fits: { series: ['is1', 'px'] } });
prod({ id: '506016000', name: 'Kabelführungssprossen 41 HE', cat: 'cable', sub: 'Vertikal', fits: { series: ['is1', 'px'] } });
prod({ id: '506017000', name: 'Kabelführungssprossen 45 HE', cat: 'cable', sub: 'Vertikal', fits: { series: ['is1', 'px'] } });
prod({ id: '7970000', colors: col('7970000', '7970050'), name: '19"-Rangierpanel mit Kunststoffbügeln 1 HE', cat: 'cable', sub: 'Horizontal', u: 1, specs: { 'Bügel': '5 × PA schwarz 56 × 44 mm' }, device: 'cable' });
prod({ id: '7979100', colors: col('7979100', '7979250'), name: '19"-Rangierpanel mit pulverbeschichteten Bügeln 1 HE', cat: 'cable', sub: 'Horizontal', u: 1, specs: { 'Bügel': '5 × 70 × 40 mm' }, device: 'cable' });
prod({ id: '7979120', colors: col('7979120', '7979130'), name: '19"-Rangierpanel mit pulverbeschichteten Bügeln 2 HE', cat: 'cable', sub: 'Horizontal', u: 2, specs: { 'Bügel': '110 × 80 mm' } });
prod({ id: '7979000', colors: col('7979000', '7979050'), name: '19"-Rangierpanel mit Stahlbügeln verchromt 1 HE', cat: 'cable', sub: 'Horizontal', u: 1, device: 'cable' });
prod({ id: '7979600', colors: col('7979600', '7979650'), name: '19"-Rangierpanel Stahlbügel doppelt 1 HE', cat: 'cable', sub: 'Horizontal', u: 1 });
prod({ id: '7979200', colors: col('7979200', '7979350'), name: '19"-Rangier-Durchführpanel (3 Bügel + 2 Bürsten) 1 HE', cat: 'cable', sub: 'Horizontal', u: 1 });
[['7968400', '330 × 90', 5], ['7968100', '220 × 82', 10], ['7968200', '170 × 82', 10], ['7968300', '112 × 82', 10]].forEach(([id, m, ve]) => prod({ id, name: `Kabelführungsbügel Stahl ${m} (VE ${ve})`, cat: 'cable', sub: 'Vertikal' }));
prod({ id: '7969050', name: 'Kabelführungsbügel Kunststoff T120 × H60 (VE 10)', cat: 'cable', sub: 'Vertikal' });
prod({ id: '7969550', name: 'Kabelführungsbügel Kunststoff T80 × H60 (VE 10)', cat: 'cable', sub: 'Vertikal' });
prod({ id: '7998000', name: 'Klettverschluss-Kabelbinder 13 × 250 mm (VE 10)', cat: 'cable', sub: 'Zubehör' });
prod({ id: '7760000', name: 'Kabelclips PA (4 Stück)', cat: 'cable', sub: 'Zubehör' });
/* ---- Blindplatten, Fachböden, Schubladen ---- */
[[1, 10, '507976000', '507976050'], [2, 5, '507976500', '507976550'], [3, 5, '507977000', '507977050'], [5, 2, '507976800', '507976850']].forEach(([u, ve, a, b]) =>
  prod({ id: a, colors: col(a, b), name: `19"-Blindblende SnapIn Metall ${u} HE (VE ${ve})`, cat: 'inner', sub: 'Blindplatten', u, specs: { 'Montage': 'werkzeuglos, push to close / turn to open', 'Material': 'Stahl 1,25 mm' }, device: 'blank' + (u > 1 ? u : '') }));
prod({ id: '7978400', colors: col('7978400', '7978450'), name: '19"-Blindblende SnapIn Kunststoff 1 HE (VE 10)', cat: 'inner', sub: 'Blindplatten', u: 1, device: 'blank' });
prod({ id: '507977600', colors: col('507977600', '507977650'), name: '19"-Kabeleinführblende SnapIn mit Bürste 1 HE (VE 2)', cat: 'inner', sub: 'Blindplatten', u: 1, device: 'brushPanel' });
[['7750250', '7750260', 1, '445 × 250', 15, 'shelf1'], ['6750000', '6750050', 2, '445 × 400', 40, 'shelf2']].forEach(([a, b, u, t, kg, dv]) => prod({ id: a, colors: col(a, b), name: `19"-Fachboden fest mit Frontbefestigung ${u} HE`, cat: 'inner', sub: 'Fachböden', u, specs: { 'Tableau': t + ' mm', 'Belastbarkeit': kg + ' kg' }, device: dv }));
prod({ id: '6750500', colors: col('6750500', '6750550'), name: '19"-Fachboden Vollauszug 2 HE (perforiert)', cat: 'inner', sub: 'Fachböden', u: 2, specs: { 'Tableau': '420 × 400 mm', 'Belastbarkeit': '40 kg' }, device: 'shelfPull2' });
[[400, '6550400', '6550450', '447–647'], [500, '6550500', '6550550', '522–747'], [600, '6550600', '6550650', '622–847']].forEach(([t, a, b, et]) => prod({ id: a, colors: col(a, b), name: `19"-Fachboden fest 1 HE perforiert T${t}`, cat: 'inner', sub: 'Fachböden', u: 1, specs: { 'Tableau': `448 × ${t} mm`, 'Belastbarkeit': '120 kg', 'Einschubtiefe': et + ' mm', 'Montage': '2 Ebenen' }, device: 'shelf' }));
[[400, '6757500', '6757550', '422–672'], [500, '6758500', '6758550', '522–772'], [600, '6760500', '6760550', '522–772']].forEach(([t, a, b, et]) => prod({ id: a, colors: col(a, b), name: `19"-Fachboden Vollauszug 1 HE T${t}`, cat: 'inner', sub: 'Fachböden', u: 1, specs: { 'Tableau': `422 × ${t} mm`, 'Belastbarkeit': '50 kg', 'Einschubtiefe': et + ' mm' }, device: 'shelfPull' }));
prod({ id: '6796000', colors: col('6796000', '6796050'), name: '19"-Schwerlastfachboden Vollauszug T500', cat: 'inner', sub: 'Fachböden', u: 2, specs: { 'Belastbarkeit': '100 kg', 'Einbauhöhe': '59 mm (1⅓ HE)' }, device: 'shelfPull' });
prod({ id: '7963500', colors: col('7963500', '7963550'), name: '19"-Dokumentenschublade 1 HE, abschließbar', cat: 'inner', sub: 'Fachböden', u: 1, specs: { 'Innenmaß': '415 × 420 × 35 mm', 'Belastbarkeit': '20 kg' }, device: 'drawer1' });
prod({ id: '7540500', colors: col('7540500', '7800015'), name: '19"-Dokumentenschublade 2 HE, Vollauszug', cat: 'inner', sub: 'Fachböden', u: 2, specs: { 'Innenmaß': '408 × 387 × 78 mm' }, device: 'drawer2' });
prod({ id: '7777200', name: 'Gleitschienen verschraubt (100 kg)', cat: 'inner', sub: 'Fachböden', specs: { 'Einschubtiefe': '547–747 mm' } });
prod({ id: '7777210', name: 'Gleitschienen einhängbar werkzeuglos (30 kg)', cat: 'inner', sub: 'Fachböden', fits: { series: ['is1'] } });
prod({ id: '7782700', name: 'Universal-Montagewinkel 1 HE', cat: 'inner', sub: '19"-Ebenen' });
prod({ id: '7782800', name: 'Universal-Montagewinkel 2 HE', cat: 'inner', sub: '19"-Ebenen' });
[['7963000', 'M6 × 16 TX30'], ['7963300', 'M6 × 12 TX25'], ['507963200', 'M5 × 16 TX25']].forEach(([id, t]) => prod({ id, name: `Befestigungsset 19" ${t} (50 Käfigmuttern, Schrauben, Rosetten)`, cat: 'inner', sub: 'Befestigung' }));
prod({ id: '7964500', name: 'Schaltplantasche DIN A4, selbstklebend', cat: 'inner', sub: 'Zubehör' });
prod({ id: '7764200', name: 'Innenleuchte LED 0,5 HE, 945 lm', cat: 'inner', sub: 'Beleuchtung', specs: { 'Leistung': '7,2 W, 5.600 K', 'Maße': '448 × 54,5 × 26 mm', 'Befestigung': 'Magnet/Schraube/Clip, drehbar' }, model: 'light' });
prod({ id: '7764200', name: 'Innenleuchte LED 0,5 HE', cat: 'inner', sub: 'Beleuchtung', specs: { 'Leistung': '7,2 W, 945 lm, 5.600 K', 'Maße': '448 × 54,5 × 26 mm' } });
prod({ id: '7763700', name: 'Türkontaktschalter für Innenleuchte', cat: 'inner', sub: 'Beleuchtung' });
prod({ id: '7763700', name: 'Türkontaktschalter für Innenleuchte', cat: 'inner', sub: 'Beleuchtung' });
[['507760200', 440], ['507760100', 597], ['507760300', 1880]].forEach(([id, l]) => prod({ id, name: `Potentialausgleichsschiene L ${fmtNum(l)}`, cat: 'acc', sub: 'Erdung', specs: { 'Material': 'Kupfer 10 × 5 mm' } }));
prod({ id: '6760100', name: 'Zentraler Erdungsbolzen M8 × 25', cat: 'acc', sub: 'Erdung' });

/* ---- PX-Zubehör ---- */
[[600, 1200, '70116120', '70106120', '70126120'], [600, 2000, '70116200', '70106200', '70126200'], [800, 1200, '70118120', '70108120', '70128120'], [800, 2000, '70118200', '70108200', '70128200']].forEach(([w, h, st, gl, pf]) => {
  for (const [t, a] of [['geschlossen', st], ['Sichttür ESG 3 mm', gl], ['passiv belüftet 64,7 %', pf]]) prod({ id: a.slice(0, 3) + ' ' + a.slice(3, 7) + ' 00', name: `PX Tür ${t}, ${w} × ${fmtNum(h)}`, cat: 'network', sub: 'PX Rack Zubehör', fits: { series: ['px'], w, h }, specs: { 'Schließung': '1-Punkt mit Vorreiber, EK333', 'Material': 'Stahlblech 0,75 mm' } });
});
[[600, 600, '703 0606 00'], [600, 800, '703 0608 00'], [600, 1000, '703 0610 00'], [800, 600, '703 0806 00'], [800, 800, '703 0808 00'], [800, 1000, '703 0810 00'], [800, 1200, '703 0812 00']].forEach(([w, d, id]) => prod({ id, name: `PX Sockel ${w} × ${fmtNum(d)} (stapelbar)`, cat: 'network', sub: 'PX Rack Zubehör', fits: { series: ['px'], w, d }, specs: { 'Lieferumfang': '4 Sockelecken, 2 Blenden geschlossen + 2 perforiert, 4 Stellfüße' }, model: 'plinth' }));
[['704 0606 00', 600], ['704 0608 00', 800], ['704 0610 00', 1000], ['704 0612 00', 1200]].forEach(([id, t]) => prod({ id, name: `PX Bodenmodul mit Bürstenleisten T${fmtNum(t)}`, cat: 'network', sub: 'PX Rack Zubehör', fits: { series: ['px'] } }));
[['705 1225 00', 25], ['705 2043 00', 43]].forEach(([id, he]) => prod({ id, name: `PX 19"-Lochwinkel ${he} HE`, cat: 'network', sub: 'PX Rack Zubehör', fits: { series: ['px'] } }));

/* ---- NT Box Zubehör ---- */
prod({ id: '7100010', name: 'Griff für Profilhalbzylinder (alle NT Boxen)', cat: 'network', sub: 'NT Box Zubehör', fits: { series: ['nt'] }, specs: { 'Farbe': 'RAL 9005' } });
prod({ id: '7100900', name: 'Montageset Wandbefestigung NT Box', cat: 'network', sub: 'NT Box Zubehör', fits: { series: ['nt'] }, specs: { 'Inhalt': '4 Schrauben 5 × 60, Dübel, 4 Wandabstandshalter 13 mm' } });
prod({ id: '7110500', name: 'Standfüße NT Box (4 Gummifüße H 11 mm)', cat: 'network', sub: 'NT Box Zubehör', fits: { series: ['nt'] }, model: 'rubberFeet' });
prod({ id: '7100800', name: 'Flanschplatte geschlossen', cat: 'network', sub: 'NT Box Zubehör', fits: { series: ['nt'] } });
prod({ id: '7100700', name: 'Flanschplatte mit 2 Aktivlüftern', cat: 'network', sub: 'NT Box Zubehör', fits: { series: ['nt'] }, specs: { 'Lüfter': 'je 50/60 m³/h, 14,5/14 W, 35 dB(A)' }, model: 'ntFan' });
prod({ id: '6763200', name: 'Netzkabel Schuko–C13, 2,0 m', cat: 'power', sub: 'Zubehör' });
prod({ id: '6763000', name: 'Thermostat für Lüfteransteuerung', cat: 'cooling', sub: 'Luftkühlung', specs: { 'Einstellbereich': '0–60 °C', 'Schaltleistung': '6 A / 230 VAC', 'Schutzart': 'IP30' } });
prod({ id: '7110150', name: 'Kabelabfangschiene NT Box B570', cat: 'network', sub: 'NT Box Zubehör', fits: { series: ['nt'] } });
[[6, '7100060'], [9, '7100090'], [12, '7100120'], [15, '7100150'], [18, '7100180'], [21, '7100210']].forEach(([he, id]) => prod({ id, name: `NT Box 19"-Lochwinkel 2. Ebene ${he} HE (VE 2)`, cat: 'network', sub: 'NT Box Zubehör', fits: { series: ['nt'], he } }));
prod({ id: '7719400', name: 'Slimline Lüfter 165 m³/h', cat: 'cooling', sub: 'Luftkühlung', fits: { series: ['nt'] }, specs: { 'Maße': '120 × 20 × 120 mm', 'Leistung': '25 W, 45 dB(A)' } });

/* ---- Cooling ---- */
prod({ id: '7680000', name: 'Filterlüfter klein (IP54)', cat: 'cooling', sub: 'Luftkühlung', fits: { series: ['is1', 'is1ip54'] }, dims: [148, 148, 64.5], specs: { 'Luftmenge': '63 m³/h', 'Leistung': '19/18 W', 'Schall': '42 dB(A)', 'Staubabsorption': '85 % (10 µm)', 'Farbe': 'RAL 7035' }, model: 'filterFanS' });
prod({ id: '7680500', name: 'Filterlüfter groß (IP54)', cat: 'cooling', sub: 'Luftkühlung', fits: { series: ['is1', 'is1ip54'] }, dims: [250, 250, 126], specs: { 'Luftmenge': '250 m³/h', 'Leistung': '45/39 W', 'Schall': '52 dB(A)', 'Kühlleistung': '< 4 kW je Rack' }, model: 'filterFanL' });
prod({ id: '7681000', name: 'Austrittsfilter 148 × 148 mm', cat: 'cooling', sub: 'Luftkühlung', fits: { series: ['is1', 'is1ip54'] } });
prod({ id: '7681500', name: 'Austrittsfilter 250 × 250 mm', cat: 'cooling', sub: 'Luftkühlung', fits: { series: ['is1', 'is1ip54'] } });
prod({ id: '7719300', name: 'Aktivlüfter – Lüftermodul 2-fach (Dach)', cat: 'cooling', sub: 'Luftkühlung', fits: { series: ['is1', 'px'] }, specs: { 'Je Lüfter': '162/195 m³/h, 22/21 W, max. 45/50 dB(A)', 'Montage': 'vorbereitetes Dachblech, kaskadierbar' }, model: 'roofFans' });
prod({ id: '7719100', name: 'Ersatzlüfter für Lüftermodul', cat: 'cooling', sub: 'Luftkühlung' });
prod({ id: '6670520', name: '19"-Lüftereinschub 1 HE, 6 Lüfter', cat: 'cooling', sub: 'Luftkühlung', u: 1, specs: { 'Luftleistung': 'max. 900 m³/h', 'Leistung': 'max. 124 W', 'Einbautiefe': '375 mm' }, device: 'fanTray' });
prod({ id: '6670500', name: '19"-Drehzahl- und Temperaturregler 1 HE', cat: 'cooling', sub: 'Luftkühlung', u: 1, specs: { 'Einbautiefe': '210 mm', 'Anzeige': 'LC-Display grün/rot' }, device: 'fanCtrl' });
prod({ id: 'B57315082710003', idAlt: 'B57315082715003', colors: col('B57315082710003', 'B57315082715003'), name: 'IS-1 SC WallCooler 4 kW, links', cat: 'cooling', sub: 'Kaltwasser (CW)', dims: [300, 1500, 800], kg: 85, specs: { 'Kühlleistung': '4 kW (VL 15 / RL 21 °C)', 'Luftvolumenstrom': '1.850 m³/h', 'Anschluss': '¾" (DN20)', 'Ventilatoren': '2 EC (n+1)', 'Leistung': 'max. 340 W' }, model: 'wallCooler' });
prod({ id: 'B57315082710004', colors: col('B57315082710004', 'B57315082715004'), name: 'IS-1 SC WallCooler 4 kW, rechts', cat: 'cooling', sub: 'Kaltwasser (CW)', dims: [300, 1500, 800], kg: 85, specs: { 'Kühlleistung': '4 kW' }, model: 'wallCooler' });
[['503201011', 'oben', 'links', 2000, 1000], ['503201021', 'oben', 'rechts', 2000, 1000], ['503201010', 'unten', 'links', 2000, 1000], ['503201020', 'unten', 'rechts', 2000, 1000],
 ['503201211', 'oben', 'links', 2000, 1200], ['503201221', 'oben', 'rechts', 2000, 1200], ['503201210', 'unten', 'links', 2000, 1200], ['503201220', 'unten', 'rechts', 2000, 1200],
 ['503221011', 'oben', 'links', 2200, 1000], ['503221021', 'oben', 'rechts', 2200, 1000], ['503221010', 'unten', 'links', 2200, 1000], ['503221020', 'unten', 'rechts', 2200, 1000],
 ['503221211', 'oben', 'links', 2200, 1200], ['503221221', 'oben', 'rechts', 2200, 1200], ['503221210', 'unten', 'links', 2200, 1200], ['503221220', 'unten', 'rechts', 2200, 1200]].forEach(([id, a, s, h, d]) =>
  prod({ id, name: `IS-1 Slot-InCooler 10 kW, Anschluss ${a}, ${s} (Rack ${fmtNum(h)} × ${fmtNum(d)})`, cat: 'cooling', sub: 'Kaltwasser (CW)', fits: { series: ['is1'], h, d }, dims: [105, 1710, d - 66], kg: 85, specs: { 'Kühlleistung': '10 kW', 'Luftvolumenstrom': '4.000 m³/h', 'Ventilatoren': '4, drehzahlgeregelt', 'Einbau': 'zwischen 19"-Ebene und Seitenwand, ohne HE-Verlust' }, model: 'slotIn' }));
for (const [kw, fans, pw] of [[10, 3, 510], [30, 4, 680]]) for (const h of [2000, 2200]) for (const d of [1000, 1200])
  prod({ id: `B573${h / 100}${d / 100}2200${kw === 30 ? '030' : ''}`, name: `SideCooler Economy ${kw} kW, ${fmtNum(h)} × ${fmtNum(d)}`, cat: 'cooling', sub: 'Kaltwasser (CW)', dims: [300, h, d], specs: { 'Kühlleistung': `${kw} kW`, 'Ventilatoren': fans, 'Leistung': pw + ' W', 'Schutzart': 'IP54' }, model: 'sideCooler', coolKW: kw });
for (const [w, kw] of [[600, 19], [700, 23], [800, 30]]) for (const h of [2000, 2200]) prod({ id: `512${w / 100}${h / 100}100`, colors: col(`512${w / 100}${h / 100}100`, `512${w / 100}${h / 100}150`), name: `IS-1 BackCooler ${kw} kW, B${w} × H${fmtNum(h)} (oben/links)`, cat: 'cooling', sub: 'Kaltwasser (CW)', fits: { series: ['is1'], w, h }, dims: [w, h, 120], kg: 53 + (w - 600) / 100, specs: { 'Kühlleistung': kw + ' kW', 'Bautiefe': '120 mm (ersetzt Rücktür)', 'Öffnungswinkel': '180°', 'Anschluss': '1¼" Flexschläuche', 'Ventilatoren': 'keine (passiv)' }, model: 'backCooler', coolKW: kw });
for (const [w, dims] of [[600, [403]], [700, [503]], [800, [603]]]) for (const h of [2000, 2200]) prod({ id: `5060${h === 2000 ? '20' : '22'}${w / 100}00`, name: `Inside Ventilation-Unit für BackCooler B${w} H${fmtNum(h)}`, cat: 'cooling', sub: 'Kaltwasser (CW)', fits: { series: ['is1'], w, h }, dims: [dims[0], h - 298, 153], specs: { 'Ventilatoren': '4 EC-Axial à 1.125 m³/h', 'Leistung': 'max. 570 W' }, model: 'ivu' });
[['7802900', 15], ['7802910', 25], ['7802980', 30], ['7802920', 40], ['7802960', 49]].forEach(([id, kw]) => prod({ id, name: `Freikühler ${kw} kW`, cat: 'cooling', sub: 'Rückkühlung', specs: { 'Medium': 'Glykol 33 %' } }));

/* ---- Einhausung ---- */
[[2000, '1.000/1.200', '506340000', '506340050'], [2000, '1.800', '506340700', '506340750'], [2200, '1.000', '506340600', '506340650'], [2200, '1.200', '506340300', '506340350'], [2200, '1.800', '506340900', '506340950']].forEach(([h, gb, a, b]) =>
  prod({ id: a, colors: col(a, b), name: `Schiebetür zweiflügelig mechanisch H ${fmtNum(h)}, Gang ${gb}`, cat: 'contain', sub: 'Türen', specs: { 'Ausstattung': 'Muschelgriffe, großes Sichtfenster ESG, SmartStop, Selbstschließung', 'Türblatt': '1 mm Stahl + 30 mm Styrodur' }, model: 'slideDoor' }));
[[2000, '1.000/1.200', '509122000', '509122050'], [2000, '1.800', '509182000', '509182050'], [2200, '1.000', '509102200', '509102250'], [2200, '1.200', '509122200', '509122250'], [2200, '1.800', '509182200', '509182250']].forEach(([h, gb, a, b]) =>
  prod({ id: a, colors: col(a, b), name: `Schiebetür zweiflügelig elektrisch H ${fmtNum(h)}, Gang ${gb}`, cat: 'contain', sub: 'Türen', specs: { 'Antrieb': 'push-to-open/close, synchron, 0,4 m/s', 'Ansteuerung': 'BMA/Taster' }, model: 'slideDoor' }));
[[2000, 1000, '6349000', '6349050'], [2000, 1200, '6349100', '6349150'], [2000, 1800, '6349300', '6349350'], [2200, 1000, '6349400', '6349450'], [2200, 1200, '6349500', '6349550'], [2200, 1800, '6349700', '6349750']].forEach(([h, gb, a, b]) =>
  prod({ id: a, colors: col(a, b), name: `Flügeltür zweiflügelig H ${fmtNum(h)}, Gang ${fmtNum(gb)}`, cat: 'contain', sub: 'Türen', specs: { 'Rahmen': 'Alu 40 × 40 mm', 'Fenster': 'PC 4 mm B1', 'Türschließer': 'mit Feststeller ≈ 120°' } }));
[[1000, ['506341300', '506341600', '506341000', '506341920']], [1200, ['506341700', '506341100', '506341900', '506341400']], [1800, ['506341800', '506341200', '506341910', '506341500']]].forEach(([gb, ids]) =>
  [300, 600, 700, 800].forEach((l, i) => prod({ id: ids[i], name: `Gangdach Gang ${fmtNum(gb)}, Element L ${l}`, cat: 'contain', sub: 'Dach', specs: { 'Material': 'Polycarbonat 6 mm B1, Alu-T-Profil 50 × 50 × 2' }, model: 'aisleRoof' })));
prod({ id: '506345100', colors: col('506345100', '506345150'), name: 'Dacherhöhung H 100 (L 2.400)', cat: 'contain', sub: 'Dach' });
prod({ id: '506345200', colors: col('506345200', '506345250'), name: 'Dacherhöhung H 200 (L 2.400)', cat: 'contain', sub: 'Dach' });
prod({ id: '506342100', name: 'LED-Gangbeleuchtung Gang 1.200', cat: 'contain', sub: 'Dach', specs: { 'Leistung': '50 W, 4.450 lm, 4.000–4.500 K', 'Maße': '1.197 × 297 × 50 mm' }, model: 'aisleLed' });
prod({ id: '506342180', name: 'LED-Gangbeleuchtung Gang 1.800', cat: 'contain', sub: 'Dach' });
prod({ id: '506349000', colors: col('506349000', '506349050'), name: 'Gangabschlusselement bis Gang 1.200', cat: 'contain', sub: 'Elemente' });
prod({ id: '506344300', colors: col('506344300', '506344350'), name: 'Ausgleichselement bis 800 mm', cat: 'contain', sub: 'Elemente' });
prod({ id: '506347100', name: 'Strömungssensor bidirektional (Einhausung)', cat: 'contain', sub: 'Sensorik', specs: { 'Messbereich': '±5 m/s → 0–10 V', 'Schutzart': 'IP65' } });
[['506347200', 2], ['506347300', 3], ['506347500', 5]].forEach(([id, l]) => prod({ id, name: `Temperatursensor PT1000, ${l} m`, cat: 'contain', sub: 'Sensorik' }));
prod({ id: '506347600', name: 'Rauchschalter (Einhausung)', cat: 'contain', sub: 'Sensorik' });
prod({ id: '506347650', name: 'Leckagesensor (Einhausung)', cat: 'contain', sub: 'Sensorik' });
prod({ id: '6351400', colors: col('6351400', '6351450'), name: 'Gitterrostplatte 597 × 597 × 40 mm (80 % frei)', cat: 'contain', sub: 'Elemente' });

/* ---- IT-Power ---- */
const IFLEX = [
  ['7860200', 'I', 1, 16, 12, 0, 0, 440, 'C20'], ['7860202', 'I', 1, 16, 18, 4, 0, 850, 'C20'], ['7860204', 'I', 1, 32, 24, 4, 0, 1045, 'CEE 1ph'], ['7860206', 'I', 3, 16, 36, 6, 0, 1380, 'CEE 3ph'], ['7860208', 'I', 3, 32, 36, 12, 0, 1765, 'CEE 3ph'],
  ['7860210', 'S', 1, 16, 12, 0, 0, 440, 'C20'], ['7860212', 'S', 1, 16, 16, 2, 0, 1035, 'C20'], ['7860214', 'S', 1, 32, 20, 4, 0, 1335, 'CEE 1ph'], ['7860216', 'S', 3, 16, 24, 6, 0, 1565, 'CEE 3ph'], ['7860218', 'S', 3, 32, 24, 6, 0, 1745, 'CEE 3ph'],
  ['7860220', 'M', 1, 16, 12, 0, 0, 440, 'C20'], ['7860222', 'M', 1, 16, 16, 2, 0, 1020, 'C20'], ['7860224', 'M', 1, 32, 20, 4, 0, 1335, 'CEE 1ph'], ['7860226', 'M', 3, 16, 24, 6, 0, 1565, 'CEE 3ph'], ['7860228', 'M', 3, 32, 24, 6, 0, 1745, 'CEE 3ph'],
  ['7860230', 'O', 1, 16, 12, 0, 0, 440, 'C20'], ['7860232', 'O', 1, 16, 16, 2, 0, 870, 'C20'], ['7860234', 'O', 1, 32, 20, 4, 0, 1135, 'CEE 1ph'], ['7860236', 'O', 3, 16, 24, 6, 0, 1315, 'CEE 3ph'], ['7860238', 'O', 3, 32, 24, 6, 0, 1495, 'CEE 3ph'],
  ['7860100', 'B', 1, 16, 24, 3, 0, 805, 'CEE 1ph'], ['7860102', 'B', 1, 16, 12, 0, 4, 600, 'CEE 1ph'], ['7860106', 'B', 3, 16, 18, 3, 0, 700, 'CEE 3ph'], ['7860108', 'B', 3, 16, 18, 0, 3, 745, 'CEE 3ph'], ['7860110', 'B', 3, 16, 0, 0, 15, 900, 'CEE 3ph'],
  ['7860112', 'B', 3, 16, 36, 6, 0, 1250, 'CEE 3ph'], ['7860114', 'B', 3, 16, 36, 6, 6, 1550, 'CEE 3ph'], ['7860116', 'B', 1, 32, 24, 4, 0, 910, 'CEE 1ph'], ['7860118', 'B', 3, 32, 0, 6, 0, 535, 'CEE 3ph'], ['7860120', 'B', 3, 32, 18, 0, 6, 1100, 'CEE 3ph'],
  ['7860122', 'B', 3, 32, 0, 0, 24, 1530, 'CEE 3ph'], ['7860124', 'B', 3, 32, 36, 6, 0, 1425, 'CEE 3ph'], ['7860126', 'B', 3, 32, 18, 6, 6, 1305, 'CEE 3ph'],
];
const IFLEX_CLASS = { I: 'Input Metered', S: 'Switched', M: 'Managed', O: 'Output Metered', B: 'Basic' };
for (const [id, cls, ph, amp, c13, c19, sch, len, plug] of IFLEX) {
  const kw = ph === 1 ? (amp === 16 ? 3.7 : 7.4) : (amp === 16 ? 11.1 : 22.2);
  prod({ id, name: `iFlex Rack PDU ${IFLEX_CLASS[cls]} ${ph}~ ${amp} A – ${[c13 && c13 + '× C13', c19 && c19 + '× C19', sch && sch + '× Schuko'].filter(Boolean).join(', ')}${len === 440 ? ' (19")' : ''}`,
    cat: 'power', sub: 'iFlex Rack PDU', pdu: { cls, ph, amp, c13, c19, sch, len, kw, mount: len === 440 ? '19' : '0U', family: 'iFlex' },
    dims: [65, len, len === 440 ? 105 : 52.6], specs: { 'Klasse': IFLEX_CLASS[cls], 'Eingang': `${ph === 1 ? '230 V' : '230/400 V'}, ${ph === 3 ? '3 × ' : ''}${amp} A, ${plug}`, 'Leistung': fmtNum(kw, 1) + ' kVA', 'Ausgänge': [c13 && c13 + '× C13', c19 && c19 + '× C19', sch && sch + '× Schuko'].filter(Boolean).join(', '), 'Länge': fmtNum(len) + ' mm', 'Profil': '65 × 52,6 mm Alu eloxiert', 'Genauigkeit': cls === 'B' ? '–' : '± 1 % (Klasse B)', 'Schnittstellen': cls === 'B' ? '–' : 'Ethernet, SNMP v3, Modbus TCP, HTTPS' }, model: 'iflex' });
}
IFLEX.filter(r => r[1] !== 'B').forEach(([id, cls, ph, amp, c13, c19, sch, len]) => { const rid = String(+id + 100); prod({ id: rid, name: `iFlex Rack PDU ${IFLEX_CLASS[cls]} ${ph}~ ${amp} A inkl. RCM Typ B`, cat: 'power', sub: 'iFlex Rack PDU (RCM)', pdu: { cls, ph, amp, c13, c19, sch, len: len === 440 ? 440 : len + 50, kw: ph === 1 ? (amp === 16 ? 3.7 : 7.4) : (amp === 16 ? 11.1 : 22.2), mount: len === 440 ? '19' : '0U', family: 'iFlex', rcm: true }, specs: { 'RCM': 'Typ B mit Selbsttest', 'Länge': fmtNum(len === 440 ? 440 : len + 50) + ' mm' }, model: 'iflex' }); });
[['7805100', 8, 0, 0, 'Schuko'], ['7805102', 0, 12, 0, 'C13'], ['7805104', 0, 10, 2, 'C13/C19'], ['7805106', 8, 0, 0, 'Schuko, 10 A Sicherung'], ['7805108', 8, 0, 0, 'Schuko, C20'], ['7805110', 7, 0, 0, 'Schuko + Schalter'], ['7805112', 4, 0, 0, 'Schuko 10"'], ['7805114', 0, 9, 0, 'C13, C14 Inlet'], ['7805116', 0, 7, 2, 'C13/C19, C20 Inlet'], ['7805118', 0, 12, 0, 'C13, C14'], ['7805120', 6, 0, 0, 'Schuko + RCD 30 mA'], ['7805122', 7, 0, 0, 'Schuko + ÜSS'], ['7805124', 7, 0, 0, 'Schuko + ÜSS + Schalter'], ['7805126', 6, 0, 0, 'Schuko + ÜSS + Netzfilter'], ['7805128', 5, 0, 0, 'Schuko + ÜSS + Filter + Schalter'], ['7805130', 6, 0, 0, 'Schuko + LS B16'], ['7805132', 12, 0, 0, 'Schuko, L 671,4']].forEach(([id, sch, c13, c19, t]) =>
  prod({ id, name: `EasyNet Rack PDU 19" – ${t}`, cat: 'power', sub: 'EasyNet Rack PDU', u: 1, pdu: { cls: 'B', ph: 1, amp: 16, c13, c19, sch, len: 482.6, kw: 3.7, mount: '19', family: 'EasyNet' }, specs: { 'Profil': '44 × 47 mm Alu, Abdeckung grau', 'Ausgänge': t }, device: 'pduEasyNet' }));
[['7805200', 1, 24, 3, 0], ['7805202', 1, 16, 0, 4], ['7805204', 3, 0, 6, 0], ['7805206', 3, 24, 3, 0], ['7805210', 3, 0, 0, 15], ['7805212', 3, 36, 6, 0], ['7805214', 3, 24, 6, 6]].forEach(([id, ph, c13, c19, sch]) =>
  prod({ id, name: `EasyNet Rack PDU vertikal ${ph}~ 16 A – ${[c13 && c13 + '× C13', c19 && c19 + '× C19', sch && sch + '× Schuko'].filter(Boolean).join(', ')}`, cat: 'power', sub: 'EasyNet Rack PDU', pdu: { cls: 'B', ph, amp: 16, c13, c19, sch, len: 1200, kw: ph === 1 ? 3.7 : 11.1, mount: '0U', family: 'EasyNet' }, specs: { 'Eingang': `IEC 60309 ${ph}ph 6h`, 'Profil': '44 × 47 mm' }, model: 'easynet' }));
[['B7869996', 'Temp', 'Temperatur 0–70 °C ±1 %'], ['B7869994', 'Temp/Hum', 'Temperatur + Feuchte'], ['B7869992', '2 Input', '2 digitale Eingänge'], ['B7869990', '4 Input / 2 Output', '4 DI + 2 Ausgänge']].forEach(([id, t, f]) => prod({ id, name: `AdaptiveSensors ${t}`, cat: 'power', sub: 'xFlex Rack PDU', dims: [75, 35, 24.5], specs: { 'Funktion': f, 'Anschluss': 'USB-C + 2 × RJ45 (Kette)' }, model: 'adaptiveSensor' }));
prod({ id: '7869999', name: 'iQdata Temp.-/Feuchtesensor für Smart PDU (RJ12)', cat: 'power', sub: 'iFlex Rack PDU', specs: { 'Temperatur': '−40…125 °C ±0,3 °C', 'Feuchte': '0–100 % rF ±2 %' } });
prod({ id: '7782740', name: 'IS-1 Montageset Smart PDU 1', cat: 'power', sub: 'iFlex Rack PDU', fits: { series: ['is1'] } });
prod({ id: '7782840', name: 'IS-1 Montageset Smart PDU 2 (parallel)', cat: 'power', sub: 'iFlex Rack PDU', fits: { series: ['is1'] } });

/* ---- Monitoring ---- */
prod({ id: '7808010', name: 'iQdata RMS 442', cat: 'monitor', sub: 'Zentraleinheiten', dims: [179, 33.1, 79.4], kg: 0.7, specs: { 'Sensorports': '4 × RJ12 (Auto-Sensing)', 'Potentialfreie Eingänge': 4, 'CAN': 2, 'Versorgung': '12 V DC', 'Montage': 'Standgerät oder 19" (Kit 7808600)' }, model: 'rms442' });
prod({ id: '7808020', name: 'iQdata RMS 842+', cat: 'monitor', sub: 'Zentraleinheiten', u: 1, dims: [440, 44.45, 79.4], kg: 1.2, specs: { 'Sensorports': '8 × RJ12', 'Potentialfreie Eingänge': 12, 'Relais': 2, 'Versorgung': '90–240 V AC, C14', 'Protokolle': 'HTTP(S), SNMP v3, SMTP, Syslog' }, device: 'rms' });
prod({ id: '7808100', name: 'iQdata RMS extension unit (+8 Sensorports)', cat: 'monitor', sub: 'Erweiterungen', dims: [110, 40, 68], specs: { 'CAN-Bus': 'bis 225 m' } });
prod({ id: '7808110', name: 'iQdata RMS 64DI unit (64 digitale Eingänge)', cat: 'monitor', sub: 'Erweiterungen', dims: [215, 40, 40] });
prod({ id: '7808120', name: 'iQdata RMS dry output', cat: 'monitor', sub: 'Erweiterungen' });
prod({ id: '7808600', name: 'iQdata RMS mounting bracket 19" (für RMS 442)', cat: 'monitor', sub: 'Erweiterungen', u: 1 });
[['7808200', 'temp. probe', 'Temperatur −45…105 °C ±0,5 °C'], ['7808210', 'humidity probe', 'Feuchte 10–95 % rF'], ['7808220', 'door probe', 'Reedkontakt'], ['7808230', 'leak probe', 'punktuelle Leckage'], ['7808240', 'leak cable probe', 'für Leckagesensorkabel'], ['7808260', 'vibration probe', 'Erschütterung']].forEach(([id, n, f]) =>
  prod({ id, name: `iQdata RMS ${n}`, cat: 'monitor', sub: 'Sensoren', dims: [18, 18, 60], specs: { 'Funktion': f, 'Gehäuse': 'PVC cremeweiß 18 × 18 × 60 mm', 'Anschluss': 'RJ11, 2 m' }, model: 'probe' }));
prod({ id: '7808250', name: 'iQdata RMS smoke probe', cat: 'monitor', sub: 'Sensoren', dims: [100, 45, 100], specs: { 'Form': 'rund Ø 100 × 45 mm', 'Kette': 'bis 10 Melder, 150 m' }, model: 'smoke' });
prod({ id: '7808270', name: 'iQdata RMS IR probe (PIR)', cat: 'monitor', sub: 'Sensoren', dims: [57, 105, 40], specs: { 'Erfassung': '120°, max. 12 m' }, model: 'pir' });
[['7808246', 50], ['7808247', 25], ['7808248', 10]].forEach(([id, l]) => prod({ id, name: `iQdata RMS leak cable ${l} m`, cat: 'monitor', sub: 'Sensoren', specs: { 'Durchmesser': '3 mm' } }));

/* ---- Security ---- */
prod({ id: '7809010', name: 'iQdata e-lock Wireless 13,56 MHz (Schwenkgriff)', cat: 'security', sub: 'Türschließsysteme', dims: [40, 240, 26], specs: { 'ID': 'RFID 13,56 MHz, 4-Augen-Prinzip', 'Versorgung': 'Batterie (≥ 3 Jahre)', 'Farbe': 'Korpus schwarz, Hebel RAL 9006' }, lock: 'eWireless' });
prod({ id: '7809000', name: 'iQdata e-lock Wired 13,56 MHz (Schwenkgriff)', cat: 'security', sub: 'Türschließsysteme', dims: [40, 240, 26], specs: { 'ID': 'RFID 13,56 MHz', 'Versorgung': 'über Access Unit (RJ45)' }, lock: 'eWired' });
prod({ id: '7809020', name: 'iQdata e-lock Stand-Alone 13,56 MHz (Schwenkgriff)', cat: 'security', sub: 'Türschließsysteme', dims: [40, 240, 26], specs: { 'Versorgung': '2 × AAA', 'Protokoll': 'bis 2.000 Ereignisse' }, lock: 'eStandalone' });
prod({ id: '7809030', name: 'iQdata e-lock 1150 mit RJ45', cat: 'security', sub: 'Türschließsysteme', dims: [36, 170, 18], specs: { 'Freigabe': '12-V-DC-Signal', 'Material': 'Zinkdruckguss schwarz' }, lock: 'eBasic' });
prod({ id: '7809040', name: 'iQdata e-lock 1150 12 V (Aderendhülsen)', cat: 'security', sub: 'Türschließsysteme', lock: 'eBasic' });
prod({ id: '7809070', name: 'iQdata e-lock 1150 24 V (Aderendhülsen)', cat: 'security', sub: 'Türschließsysteme', lock: 'eBasic' });
prod({ id: '7809120', name: 'iQdata Access Unit Wireless EU (868 MHz)', cat: 'security', sub: 'Steuermodule', dims: [135, 33, 126], specs: { 'Funkgriffe': 'bis 1.200' } });
prod({ id: '7809100', name: 'iQdata Access Unit Wired EU', cat: 'security', sub: 'Steuermodule', dims: [135, 33, 126], specs: { 'Griffe': '2 je Unit' } });
prod({ id: '7809140', name: 'iQdata Locking Unit 1150', cat: 'security', sub: 'Steuermodule', dims: [135, 33, 235], specs: { 'Griffe': 'bis 8 × e-lock 1150' } });
prod({ id: '7809130', name: 'iQdata Control Unit', cat: 'security', sub: 'Steuermodule', dims: [140, 33, 123], specs: { 'Funktion': 'Zentrale, Web-Konfiguration, Ereignisprotokoll, SNMP' } });
prod({ id: '7809340', name: 'iQdata CAN-Tastatur inkl. 3 m Kabel', cat: 'security', sub: 'Steuermodule', dims: [113, 64, 12] });
prod({ id: '507809320', name: 'Türkontakt e-lock inkl. 2 m Kabel', cat: 'security', sub: 'Steuermodule' });
prod({ id: '7809300', name: 'Transponderkarte RFID 13,56 MHz', cat: 'security', sub: 'Steuermodule' });
prod({ id: '7809350', name: 'Steckernetzteil 12 V', cat: 'security', sub: 'Steuermodule' });
prod({ id: '7809200', name: 'iQdata e-lock Software', cat: 'security', sub: 'Steuermodule' });
prod({ id: '7809400', name: 'TITANUS RACK·SENS 1 HE (Ansaugrauchmelder)', cat: 'security', sub: 'Brandschutz', u: 1, dims: [482.6, 43.6, 300], kg: 6.4, specs: { 'Funktion': 'Brandfrühesterkennung, bis 5 Schränke', 'Norm': 'EN 54-20 Klassen A–C, VdS', 'Farbe': 'RAL 7021' }, device: 'fire1' });
prod({ id: '7809410', name: 'TITANUS RACK·SENS 2 HE mit Löschung (NOVEC 1230)', cat: 'security', sub: 'Brandschutz', u: 2, dims: [482.6, 88.1, 670], specs: { 'Funktion': 'Detektion + integrierte Gaslöschung', 'Löschmittel': 'NOVEC™ 1230' }, device: 'fire' });

const PRODUCT_INDEX = new Map(P.map(p => [p.id, p]));
function productById(id) { return PRODUCT_INDEX.get(id); }
/* Zusätzliche Artikel von außen (Zubehör aus den PIM-Daten, ANTEROS). Neue erscheinen ohne 3D-Modell, Preis und Maße im Zubehör.
   fuer: Schränke (Bestellnummern), denen ANTEROS das Zubehör zuordnet – bei Produkten aus echten Daten gilt nur diese Zuordnung
   (accessoryStatus, 12-rules.js). Bekannte Katalogartikel behalten Modell und Angaben; mit echt: true tragen sie den ANTEROS-Namen.
   Browser (14-pim.js) und Server (rack-engine.js) nutzen dieselbe Funktion. Rückgabe: Anzahl neuer oder geänderter Einträge. */
function registerExternalProducts(list, o = {}) {
  let changed = 0;
  // Vollständige Liste (Server): frühere Zuordnungen gelten nicht weiter – entfallene Beziehungen verschwinden
  if (o.ersetzen) for (const p of P) if (p.pimFor && p.pimFor.length) { p.pimFor = []; changed++; }
  for (const e of Array.isArray(list) ? list : []) {
    const id = String(e && e.id || '').trim();
    if (!id || id.length > 80) continue;
    const fuer = (Array.isArray(e.fuer) ? e.fuer : []).map(String).filter(Boolean);
    const cat = CATS[e.cat] ? e.cat : '', sub = String(e.sub || '').slice(0, 80);
    let p = PRODUCT_INDEX.get(id);
    if (!p) { p = { id, name: String(e.name || id).slice(0, 400), cat: cat || 'acc', sub: sub || 'PIM-Zubehör', specs: {}, pim: true, pimCode: String(e.code || ''), pimText: String(e.text || '').slice(0, 2000) }; P.push(p); PRODUCT_INDEX.set(id, p); changed++; }
    else if ((p.pim || e.echt) && e.name && p.name !== String(e.name).slice(0, 400)) { if (!p.pim) p.katalogName = p.katalogName || p.name; p.name = String(e.name).slice(0, 400); changed++; }
    // Konfigurationsgruppe: PIM-Artikel folgen immer der Einordnung; Katalogartikel nur, wenn sie von Hand/KI festgelegt ist
    if (cat && sub && (p.pim || e.fest) && (p.cat !== cat || p.sub !== sub)) { p.cat = cat; p.sub = sub; changed++; }
    // Echtes Foto aus ANTEROS (nur eigene Adressen) – gilt auch für Katalogartikel, deren Bild sonst berechnet wird
    // Leer = kein Foto mehr (Zuordnung im Bearbeiten-Modus entfernt)
    const foto = /^\/media\/[a-z0-9]{6,30}\/bild$/.test(String(e.foto || '')) ? String(e.foto) : '';
    if (e.foto !== undefined && (p.foto || '') !== foto) { if (foto) p.foto = foto; else delete p.foto; changed++; }
    const before = (p.pimFor || []).length;
    p.pimFor = [...new Set([...(p.pimFor || []), ...fuer])];
    if (p.pimFor.length !== before) changed++;
  }
  return changed;
}
function productsFor(s, filter = {}) {
  // Passend = Maße/Baureihe/Aufstellung erfüllt; Konflikte mit bereits gewähltem Zubehör bleiben sichtbar (mit Begründung)
  return P.filter(p => {
    if (filter.cat && p.cat !== filter.cat) return false;
    const st = accessoryStatus(p, s);
    return st.ok || st.conflict;
  });
}
