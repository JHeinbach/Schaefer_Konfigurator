/* =====================================================================
   ENGINE – Prüfbericht, Optimierer, technische Zeichnungen
   ---------------------------------------------------------------------
   Inhalt
     1. Prüfbericht (checkReport): Statik, Einbau, Strom, Klima, Zutritt, Empfehlungen –
        jede Meldung mit Schwere, Messwert/Grenzwert und Maßnahme
     2. Optimierer (optimizePlan): Geräte sinnvoll anordnen (Schwerpunkt, Patchwege, Wärme)
     3. Technische Zeichnung als SVG (drawingSVG): Vorder-, Seiten-, Draufsicht mit Maßen
     4. Stückliste mit SCHÄFER-Bestellnummern und Preisquellen (bom)
   ===================================================================== */
// Anzahl mit passender Einzahl/Mehrzahl („1 Gerät“, „3 Geräte“) statt „Gerät(e)“
const plN = (n, one, many) => `${fmtNum(n)} ${n === 1 ? one : many}`;
const CHECK_CATS = {
  statics:  { name: 'Statik & Aufstellung', icon: 'weight' },
  install:  { name: 'Einbau & Belegung', icon: 'layers' },
  power:    { name: 'Stromversorgung', icon: 'bolt' },
  climate:  { name: 'Klimatisierung', icon: 'wind' },
  access:   { name: 'Zutritt & Sicherheit', icon: 'lock' },
  info:     { name: 'Empfehlungen', icon: 'info' },
};

/* Strukturierter Prüfbericht: jede Meldung mit Kategorie, Schwere, Messwert/Grenzwert, Maßnahme */
function checkReport(s) {
  // Beispielbestückung (Platzhalter ohne SCHÄFER-Artikelnummer) ist nur Anschauung: Sie zählt für keine Prüfung –
  // weder Tiefe noch Strom, Traglast, Steckplätze oder Klima. So kann sie nie einen Fehler auslösen, auch nicht beim
  // Wechsel des Modells. Geprüft werden Schrank, Zubehör mit Artikelnummer und Systemteile (PDU, RMS, Brandschutz).
  s = { ...s, devices: (s.devices || []).filter(d => !isExampleDevice(d.type)) };
  const items = [];
  const m = metrics(s), S = SERIES[s.series];
  const add = (cat, level, title, detail, extra = {}) => items.push({ cat, level, title, detail, ...extra });
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

  // Statik
  if (m.loadKg) {
    // Belastbarkeit = Zuladung durch Einbauten (NT: 3 kg/HE bzw. Slimline 5 kg/HE; IS-1 1.800 kg; PX 750 kg)
    const nt = s.series === 'nt';
    const used = m.devKg;
    const lvl = used > m.loadKg ? 'err' : used > m.loadKg * 0.8 ? 'warn' : 'ok';
    const ntHes = nt ? (S.variants[s.ntVariant]?.hes || S.hes) : [];
    const bigger = nt ? ntHes.find(h => h > s.he && h * (m.loadKg / s.he) >= used) : null;
    add('statics', lvl, nt ? 'Belastbarkeit Gehäuse' : 'Statische Traglast',
      nt ? `Zuladung durch Einbaugeräte im Verhältnis zur Belastbarkeit (${fmtNum(m.loadKg / s.he)} kg je HE).` : 'Zuladung durch Einbaugeräte im Verhältnis zur statischen Traglast des Schranks.',
      { value: used, limit: m.loadKg, unit: 'kg', ratio: used / m.loadKg,
        fix: lvl !== 'ok' ? (nt ? (bigger ? { patch: { he: bigger }, label: `${bigger} HE wählen (${fmtNum(bigger * m.loadKg / s.he)} kg)` } : { patch: { model: 'is1network' }, label: 'Netzwerkrack IS-1 wählen (1.800 kg)' }) : s.series === 'px' ? { patch: { model: pxKind(s) === 'server' ? 'is1server' : 'is1network' }, label: 'IS-1 wählen (1.800 kg)' } : null) : null });
  }
  if (s.base === 'castors') add('statics', m.totalKg > 300 ? 'err' : m.totalKg > 240 ? 'warn' : 'ok', 'Lenkrollen', 'Lenkrollen 506790300: Belastbarkeit 300 kg je Rack (Gesamtgewicht inkl. Schrank, Katalog IT-Rack S. 28).', { value: m.totalKg, limit: 300, unit: 'kg', ratio: m.totalKg / 300, fix: m.totalKg > 300 ? { patch: { base: 'feet' }, label: 'Auf Nivellierfüßen aufstellen' } : null });
  // Einbau
  add('install', m.freeU < 0 ? 'err' : 'ok', 'Höheneinheiten', 'Belegte Höheneinheiten der 19"-Ebene.', { value: m.usedU, limit: s.he, unit: 'HE', ratio: m.usedU / s.he });
  const deep = s.devices.filter(d => DEVICES[d.type].d > m.usableDepth);
  if (deep.length) {
    const maxD = Math.max(...deep.map(d => DEVICES[d.type].d));
    const need = (s.series === 'nt' ? [] : portfolioValues(s).depths).find(D => D > s.depth && usableDepthMm({ ...s, depth: D }) >= maxD);
    add('install', 'err', 'Einbautiefe', `${plN(deep.length, 'Gerät ist', 'Geräte sind')} tiefer als die nutzbare Einbautiefe (${deep.map(d => DEVICES[d.type].name).filter((v, i, a) => a.indexOf(v) === i).join(', ')}).`,
      { value: maxD, limit: m.usableDepth, unit: 'mm', ratio: maxD / m.usableDepth, fix: need ? { patch: { depth: need }, label: `Tiefe ${fmtNum(need)} mm wählen` } : null });
  } else add('install', 'ok', 'Einbautiefe', 'Alle Geräte passen in die nutzbare Einbautiefe.', { value: Math.max(0, ...s.devices.map(d => DEVICES[d.type].d)), limit: m.usableDepth, unit: 'mm', ratio: Math.max(0, ...s.devices.map(d => DEVICES[d.type].d)) / m.usableDepth });
  // Rangierraum vorne (Kabelmanagement) und hinten (Stecker, Kabelabgänge)
  if (s.series !== 'nt') {
    const req = requiredFrontSpace(s), rs = rearSpace(s);
    add('install', req.mm > s.frontSpace ? 'err' : 'ok', 'Rangierraum vorne', req.mm ? `${req.why} benötigt mindestens ${req.mm} mm zwischen Tür und 19"-Ebene.` : 'Abstand Türaußenseite – 19"-Ebene; Standard nach Katalog.', { value: s.frontSpace, limit: req.mm || s.frontSpace, unit: 'mm', ratio: req.mm ? req.mm / s.frontSpace : 0.5 });
    add('install', rs < 100 ? 'info' : 'ok', 'Rangierraum hinten', rs < 100 ? `Nur ${rs} mm hinter der hinteren 19"-Ebene – für Netzteilstecker und 0-HE-PDU knapp. Kleinerer Rangierraum vorne oder größere Tiefe schafft Platz.` : `${rs} mm hinter der hinteren 19"-Ebene für Stecker, Kabel und 0-HE-PDU.`, { value: rs, limit: 100, unit: 'mm', ratio: 100 / Math.max(1, rs) });
  }
  if (s._dropped) add('install', 'warn', 'Nicht platzierte Geräte', `${plN(s._dropped, 'Gerät passte', 'Geräte passten')} nach der letzten Änderung nicht mehr in ${s.he} HE und ${s._dropped === 1 ? 'wurde' : 'wurden'} entfernt.`);
  if (s._sysDropped) add('install', 'err', 'Systemkomponenten ohne Platz', '19"-PDU, Monitoring-Einheit oder Brandschutzmodul finden keinen freien Platz.', { fix: { action: 'optimize', label: 'Belegung optimieren' } });
  const gaps = gapCount(s);
  if (m.freeU > 0 && s.doorFront === 'perf' && m.itW > 1500 && s.series !== 'nt')
    add('climate', 'info', 'Offene Höheneinheiten', `${m.freeU} freie HE in ${plN(gaps, 'Lücke', 'Lücken')}: Blindplatten verhindern, dass Warmluft zur Frontseite zurückströmt.`, { fix: { action: 'fillBlanks', label: 'Mit Blindplatten schließen' } });
  // Strom
  if (s.pdu.cls === 'none') {
    add('power', m.itW > 0 ? 'info' : 'ok', 'Stromverteilung', m.itW > 0 ? `Keine PDU gewählt – ${fmtKW(m.itW)} Geräteleistung müssen bauseits verteilt werden.` : 'Keine aktiven Geräte bestückt.', m.itW > 0 ? { fix: { patch: { pdu: { ...s.pdu, cls: s.series === 'nt' ? 'B' : 'I', id: null } }, label: s.series === 'nt' ? 'PDU ergänzen' : 'PDU mit Eingangsmessung ergänzen' } } : {});
  } else {
    const r = m.itW / m.pduCapW;
    const lvl = r > 1 ? 'err' : r > 0.8 ? 'warn' : 'ok';
    add('power', lvl, s.pdu.count === 2 ? 'Last je Einspeisung (A/B)' : 'PDU-Auslastung', s.pdu.count === 2 ? 'Bei A/B-Versorgung muss jede Einspeisung die Gesamtlast allein tragen können. Dauerlast ≤ 80 % empfohlen.' : 'Dauerlast ≤ 80 % der Anschlussleistung empfohlen.',
      { value: m.itW / 1000, limit: m.pduCapW / 1000, unit: 'kW', ratio: r, fix: lvl !== 'ok' ? (() => { const up = pduCandidates(s).find(p => p.pdu.kw * 1000 * 0.8 >= m.itW && p.pdu.mount === (pduProduct(s) || {}).pdu?.mount); return up ? { patch: { pdu: { ...s.pdu, id: up.id } }, label: `${up.pdu.ph}~ ${up.pdu.amp} A (${fmtNum(up.pdu.kw, 1)} kVA) wählen` } : null; })() : null });
    const outlets = pduOutletTotal(pduProduct(s)), consumers = s.devices.reduce((a, d) => a + (DEVICES[d.type].psu || 0), 0);
    const perPdu = s.pdu.count === 2 ? Math.ceil(consumers / 2) : consumers;
    add('power', perPdu > outlets ? 'err' : perPdu > outlets * 0.9 ? 'warn' : 'ok', 'Steckplätze', 'Benötigte Abgänge je PDU (Netzteile der Geräte) im Verhältnis zu den verfügbaren Steckdosen.', { value: perPdu, limit: outlets, unit: 'Stk.', ratio: outlets ? perPdu / outlets : 0 });
    if (s.pdu.count === 1 && s.devices.some(d => ['compute', 'storage'].includes(DEVICES[d.type].cat)))
      add('power', 'info', 'Redundanz', 'Server und Storage mit zwei Netzteilen sollten auf zwei getrennte Einspeisungen (A/B) verteilt werden.', { fix: { patch: { pdu: { ...s.pdu, count: 2 } }, label: 'A/B-Versorgung' } });
  }
  // Klima
  if (m.coolW == null) {
    if (m.itW > 0) add('climate', 'info', 'Wärmelast', `${fmtKW(m.itW)} Abwärme je Schrank werden an den Raum abgegeben – die Raumklimatisierung muss diese Leistung abführen.`);
  } else {
    const r = m.itW / m.coolW;
    const lvl = r > 1 ? 'err' : r > 0.85 ? 'warn' : 'ok';
    const sug = lvl !== 'ok' ? suggestCooling(s, m.itW) : null;
    const basis = ['roof2', 'roof4', 'roof6', 'filter', 'filterL', 'ntFan'].includes(s.cooling) ? ' Lüfterleistung rechnerisch aus dem Luftvolumenstrom bei ΔT = 10 K.' : ' Kühlleistung laut Herstellerangabe.';
    add('climate', lvl, 'Wärmelast', `Abzuführende Wärme im Verhältnis zur Kühlleistung (${COOLING[s.cooling].name}${s.containment !== 'none' ? ' mit Einhausung' : ''}).${basis}`,
      { value: m.itW / 1000, limit: m.coolW / 1000, unit: 'kW', ratio: r, fix: sug ? { patch: sug, label: 'Passende Kühlung wählen' } : null });
  }
  if (s.containment !== 'none' && (s.doorFront !== 'perf' || s.doorRear !== 'perf'))
    add('climate', 'warn', 'Türen bei Einhausung', 'Eine Gangeinhausung arbeitet nur mit perforierten Front- und Rücktüren effizient.', { fix: { patch: { doorFront: 'perf', doorRear: 'perf' }, label: 'Perforierte Türen' } });
  if (s.series === 'is1ip54' && s.cooling === 'passive' && m.itW > 400)
    add('climate', 'warn', 'Abgedichtetes Gehäuse', 'IP54-Gehäuse sind abgedichtet – ohne aktive Kühlung staut sich die Wärme.', { fix: { patch: { cooling: 'filter' }, label: 'Filterlüfter IP54' } });
  if (['slotIn', 'wallCooler', 'sideCooler', 'backCooler'].includes(s.cooling) && !s.sensors.leak && !s.sensors.leakCable) add('access', 'info', 'Leckageüberwachung', 'Bei Kaltwasserkühlung im Rack ist ein Leckagesensor sinnvoll.', { fix: { patch: { rms: s.rms === 'none' ? 'rms442' : s.rms, sensors: { ...s.sensors, leak: 1 } }, label: 'Leckagesensor ergänzen' } });
  // Zutritt / Sicherheit
  if (s.rms === 'none' && (m.itW > 3000 || m.racks > 2)) add('access', 'info', 'Umgebungsüberwachung', 'Ab dieser Leistung wird eine Überwachung von Temperatur und Türen empfohlen.', { fix: { patch: { rms: 'rms442', sensors: { temp: 2, door: 2 } }, label: 'RMS 442 mit Fühlern' } });
  if (['eWired', 'eWireless'].includes(s.lock) && s.rms === 'none') add('access', 'info', 'Zutritt + Monitoring', 'Vernetzte Schließsysteme lassen sich mit Türkontakten und Alarmen im Rack-Monitoring kombinieren.');
  const sens = Object.values(s.sensors).reduce((a, b) => a + b, 0);
  if (s.rms === 'rms442' && sens > 4) add('access', 'info', 'Sensoranzahl', `${sens} Sensoren je Schrank – RMS 842+ ist für größere Sensorzahlen ausgelegt.`, { fix: { patch: { rms: 'rms842' }, label: 'RMS 842+' } });
  // Türen / Kinematik
  if (s.racksPerRow > 1 && s.sides === 'bay') add('info', 'ok', 'Türöffnung angereiht', `Angereihte Schränke: Öffnungswinkel ${SERIES[s.series].openMax > 180 ? '180° statt 240°' : SERIES[s.series].openAngle}.`);

  const errs = items.filter(i => i.level === 'err').length, warns = items.filter(i => i.level === 'warn').length, infos = items.filter(i => i.level === 'info').length;
  return { items, errs, warns, infos, ok: !errs && !warns };
}
function gapCount(s) { const occ = occupancy(s); let n = 0, inGap = false; for (let u = 1; u <= s.he; u++) { if (!occ[u] && !inGap) { n++; inGap = true; } else if (occ[u]) inGap = false; } return n; }
function pduOutletCount(s) {
  if (s.pdu.cls === 'none') return 0;
  const o = PDU_OUTLETS[s.pdu.mount][s.pdu.outlets].name;
  return [...o.matchAll(/(\d+)×/g)].reduce((a, m) => a + (+m[1]), 0);
}

/* =====================================================================
   OPTIMIERER
   Ziele (gewichtet): tiefer Schwerpunkt, Netzwerk oben mit kurzen Patchwegen,
   Kabelmanagement zwischen Patchfeld und Switch, Wärmequellen verteilt,
   Colocation-Abteile respektiert, Infrastruktur passend dimensioniert.
   ===================================================================== */
function centerOfMassU(s) {
  let w = 0, sum = 0; for (const d of s.devices) { const D = DEVICES[d.type]; w += D.kg; sum += D.kg * (d.u + D.u / 2); }
  return w ? sum / w : 0;
}
function patchDistance(s) {
  const pp = s.devices.filter(d => d.type === 'patch24'), sw = s.devices.filter(d => d.type === 'switch48');
  let dist = 0; for (const p of pp) { if (!sw.length) break; dist += Math.min(...sw.map(x => Math.abs(x.u - p.u))); } return dist;
}
function optimizePlan(s, opts = { layout: true, blanks: false, infra: true }) {
  const before = { com: centerOfMassU(s), patch: patchDistance(s), m: metrics(s), report: checkReport(s) };
  let n = clone(s);
  const changes = [];
  if (opts.layout) {
    const compRanges = [];
    const comp = n.compartments > 1 ? n.compartments : 1;
    for (let c = 0; c < comp; c++) { const lo = Math.floor(n.he * c / comp) + 1, hi = Math.floor(n.he * (c + 1) / comp); compRanges.push([lo, hi]); }
    const sys = n.devices.filter(d => DEVICES[d.type].system);
    const user = n.devices.filter(d => !DEVICES[d.type].system && d.type !== 'blank');
    const inRange = (d, [lo, hi]) => d.u >= lo && d.u <= hi;
    const out = [...sys];
    const occ = new Array(n.he + 2).fill(false);
    sys.forEach(d => { for (let i = d.u; i < d.u + DEVICES[d.type].u; i++) occ[i] = true; });
    for (const range of compRanges) {
      const list = user.filter(d => inRange(d, range) || (comp === 1));
      if (comp > 1) user.splice(0, user.length, ...user.filter(d => !list.includes(d)));
      const [lo, hi] = range;
      const put = (d, fromTop) => {
        const U = DEVICES[d.type].u; const range2 = []; for (let b = lo; b + U - 1 <= hi; b++) range2.push(b); if (fromTop) range2.reverse();
        const b = range2.find(b => !occ.slice(b, b + U).some(Boolean)); if (b == null) { out.push(d); return; }
        for (let i = b; i < b + U; i++) occ[i] = true; out.push({ ...d, u: b });
      };
      // Netzwerkblock oben: je Patchfeld → Kabelmanagement → Switch (Paare)
      const net = list.filter(d => DEVICES[d.type].cat === 'net' || d.type === 'cable');
      const patches = net.filter(d => d.type === 'patch24' || d.type === 'fiber'), switches = net.filter(d => ['switch48', 'core', 'firewall'].includes(d.type)), cms = net.filter(d => d.type === 'cable');
      const netOrder = [];
      const nPairs = Math.max(patches.length, switches.length);
      for (let i = 0; i < nPairs; i++) { if (patches[i]) netOrder.push(patches[i]); if (cms[i] && patches[i] && switches[i]) netOrder.push(cms[i]); if (switches[i]) netOrder.push(switches[i]); }
      cms.slice(Math.min(patches.length, switches.length)).forEach(c => netOrder.push(c));
      netOrder.forEach(d => put(d, true));
      // Schwer nach unten (USV, JBOD, GPU), dann Storage, dann Server (nach Gewicht absteigend)
      const rest = list.filter(d => !netOrder.includes(d));
      rest.sort((a, b) => (DEVICES[b.type].kg / DEVICES[b.type].u) - (DEVICES[a.type].kg / DEVICES[a.type].u) || b.u - a.u);
      const heavy = rest.filter(d => DEVICES[d.type].pref === 'bottom' || DEVICES[d.type].kg / DEVICES[d.type].u > 14);
      const light = rest.filter(d => !heavy.includes(d));
      heavy.forEach(d => put(d, false));
      light.sort((a, b) => ({ kvm: 0 }[a.type] ?? 1) - ({ kvm: 0 }[b.type] ?? 1));
      light.reverse().forEach(d => put(d, false));
    }
    n.devices = out;
    const moved = out.filter(d => { const o = s.devices.find(x => x.id === d.id); return o && o.u !== d.u; }).length;
    if (moved) changes.push({ key: 'layout', title: 'Belegung neu angeordnet', detail: `${plN(moved, 'Gerät', 'Geräte')} versetzt: Netzwerk oben mit Kabelmanagement zwischen Patchfeld und Switch, schwere Geräte unten.`, on: true });
  }
  if (opts.blanks) {
    const occ = occupancy(n); let k = 0;
    for (let u = 1; u <= n.he; u++) if (!occ[u]) { n.devices.push({ id: uid(), type: 'blank', u }); k++; }
    if (k) changes.push({ key: 'blanks', title: `${k} Blindplatten ergänzt`, detail: 'Schließt offene Höheneinheiten für eine saubere Kalt-/Warmluft-Trennung.', on: true });
  }
  if (opts.infra) {
    const m = metrics(normalize(n));
    // Tiefe
    const maxD = Math.max(0, ...n.devices.map(d => DEVICES[d.type].d));
    // nur Tiefen, die es für diesen Schrank mit derselben Breite und Höhe im Katalog gibt
    const depths = n.series === 'nt' ? [] : portfolioFor(n).filter(e => e.w === n.width && e.he === n.he).map(e => e.d).sort((a, b) => a - b);
    const needDepth = depths.find(D => usableDepthMm({ ...n, depth: D }) >= maxD);
    if (needDepth && needDepth > n.depth && maxD > usableDepthMm(n)) { changes.push({ key: 'depth', title: `Tiefe ${fmtNum(n.depth)} → ${fmtNum(needDepth)} mm`, detail: `Tiefstes Gerät ${fmtNum(maxD)} mm benötigt mehr Einbautiefe.`, on: true }); n.depth = needDepth; }
    // PDU
    if (m.itW > 0) {
      if (n.pdu.cls === 'none') { n.pdu = { ...n.pdu, cls: n.series === 'nt' ? 'B' : 'I', id: null }; changes.push({ key: 'pdu', title: n.series === 'nt' ? 'PDU ergänzt (EasyNet 19")' : 'PDU mit Eingangsmessung ergänzt', detail: n.series === 'nt' ? 'Stromverteilung im Gehäuse.' : 'Messung je Einspeisung für die Lastüberwachung.', on: true }); n = normalize(n); }
      const cur = pduProduct(n);
      const consumers = n.devices.reduce((a, d) => a + (DEVICES[d.type].psu || 0), 0);
      const perPdu = n.pdu.count === 2 ? Math.ceil(consumers / 2) : consumers;
      const fit = pduCandidates(n).filter(p => p.pdu.mount === (cur ? cur.pdu.mount : '0U')).find(p => p.pdu.kw * 1000 * 0.8 >= m.itW && pduOutletTotal(p) >= perPdu);
      if (fit && cur && fit.id !== cur.id) { changes.push({ key: 'supply', title: `PDU ${cur.id} → ${fit.id}`, detail: `${fit.name} – Last ${fmtKW(m.itW)} bei max. 80 % Dauerlast, ${pduOutletTotal(fit)} Abgänge für ${perPdu} Netzteile.`, on: true }); n.pdu = { ...n.pdu, id: fit.id }; }
      if (n.pdu.count === 1 && n.devices.some(d => ['compute', 'storage'].includes(DEVICES[d.type].cat)) && n.series !== 'nt') { n.pdu = { ...n.pdu, count: 2 }; changes.push({ key: 'ab', title: 'A/B-Einspeisung', detail: 'Zweite PDU für redundante Netzteile.', on: true }); }
    }
    // Kühlung
    const m2 = metrics(normalize(n));
    if (m2.coolW != null && m2.itW > m2.coolW) { const sug = suggestCooling(n, m2.itW); if (sug) { changes.push({ key: 'cool', title: 'Kühlkonzept angepasst', detail: `Wärmelast ${fmtKW(m2.itW)} übersteigt ${fmtKW(m2.coolW)}.`, on: true }); Object.assign(n, sug); } }
  }
  n = normalize(n);
  const after = { com: centerOfMassU(n), patch: patchDistance(n), m: metrics(n), report: checkReport(n) };
  return { state: n, changes, before, after };
}

/* =====================================================================
   TECHNISCHE ZEICHNUNG (SVG) – Vorder-, Seiten- und Draufsicht mit Maßen
   ===================================================================== */
function drawingSVG(s, { width = 1100 } = {}) {
  const S = SERIES[s.series], od = outerDims(s);
  const slim = s.series === 'nt' && s.ntVariant === 'slim';
  // Slimline hängt mit der 600 × 600-Fläche an der Wand: Ansicht von vorn 600 breit, Aufbautiefe 245/350 mm
  const W = slim ? od.w : s.width, D = s.series === 'nt' ? od.d : s.depth, H = rackHeightMm(s), B = BASES[s.base].h, T = H + B;
  const sc = 0.2;  // 1 mm → 0,2 px (Maßstab wird unten angegeben)
  const pad = 70, gap = 120;
  // Kühlgerät neben dem Schrank (maßstäblich): SideCooler am Reihenende rechts, WallCooler links auf Konsole
  const side = s.cooling === 'sideCooler' ? { w: 300, h: T, d: D, label: 'SideCooler', right: true }
    : s.cooling === 'wallCooler' ? { w: 300, h: 1500, d: Math.min(800, D), label: 'WallCooler', right: false } : null;
  const ex = side ? side.w * sc + 2 : 0, exL = side && !side.right ? ex : 0, exR = side && side.right ? ex : 0;
  const fw = W * sc, fh = T * sc, sw = D * sc, tw = W * sc, td = D * sc;
  const dbl = s.doorStyle === 'double' && !slim;
  const frontDbl = dbl && s.series !== 'px', rearDbl = dbl;   // PX: nur die Rücktür ist zweiflügelig
  const hasRear = !slim && s.series !== 'nt' && s.doorRear !== 'none' && s.doorRear !== 'backwall';
  const frontR = (frontDbl ? W / 2 : W) * sc, rearR = (rearDbl ? W / 2 : W) * sc;
  const x1 = pad + exL, x2 = x1 + fw + exR + gap, x3 = x2 + sw + gap + Math.max(frontR, rearR) * 0.2 + exL, y0 = pad;
  const totalW = x3 + tw + exR + Math.max(frontR, rearR) + pad;
  const L = [];
  const line = (a, b, c, d, cls = 'o') => L.push(`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" class="${cls}"/>`);
  const rect = (x, y, w, h, cls = 'o') => L.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" class="${cls}"/>`);
  const text = (x, y, t, cls = 't', anchor = 'middle', rot = 0) => L.push(`<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}>${t}</text>`);
  const dimH = (xa, xb, y, t) => { line(xa, y, xb, y, 'd'); line(xa, y - 5, xa, y + 5, 'd'); line(xb, y - 5, xb, y + 5, 'd'); L.push(`<path d="M${xa} ${y} l8 -3 v6z M${xb} ${y} l-8 -3 v6z" class="a"/>`); text((xa + xb) / 2, y - 6, t, 'dt'); };
  const dimV = (x, ya, yb, t) => { line(x, ya, x, yb, 'd'); line(x - 5, ya, x + 5, ya, 'd'); line(x - 5, yb, x + 5, yb, 'd'); L.push(`<path d="M${x} ${ya} l-3 8 h6z M${x} ${yb} l-3 -8 h6z" class="a"/>`); text(x - 8, (ya + yb) / 2, t, 'dt', 'middle', -90); };
  // Vorderansicht
  const fy = y0;
  rect(x1, fy, fw, H * sc);
  if (B) rect(x1 + 2, fy + H * sc, fw - 4, B * sc, 'o thin');
  const railTop = fy + (H * sc - s.he * HE_MM * sc) / 2;
  if (!slim) {
    for (let u = 0; u <= s.he; u += 5) line(x1 + 30 * sc + 25 * sc, railTop + (s.he - u) * HE_MM * sc, x1 + 30 * sc + 30 * sc, railTop + (s.he - u) * HE_MM * sc, 'thin');
    for (const d of s.devices) { const Dv = DEVICES[d.type]; rect(x1 + (W - 482.6) / 2 * sc, railTop + (s.he - d.u - Dv.u + 1) * HE_MM * sc, 482.6 * sc, Dv.u * HE_MM * sc, 'dev ' + Dv.cat); }
  }
  if (side) {
    const sx = side.right ? x1 + fw + 2 : x1 - ex;
    rect(sx, fy, side.w * sc, side.h * sc, 'o unit');
    if (!side.right) { const fl = fy + fh; line(sx + 4, fy + side.h * sc, sx + 4, fl, 'thin'); line(sx + side.w * sc - 4, fy + side.h * sc, sx + side.w * sc - 4, fl, 'thin'); }   // Konsole bis zum Boden
    text(sx + side.w * sc / 2, fy + side.h * sc / 2, side.label, 'u', 'middle', -90);
    dimH(sx, sx + side.w * sc, fy + fh + 26, '300');
  }
  dimH(x1, x1 + fw, fy + fh + 26, `${fmtNum(W)}`);
  dimV(x1 - exL - 26, fy, fy + fh, `${fmtNum(T)}`);
  if (B) dimV(x1 + fw + exR + 18, fy + H * sc, fy + fh, `${B}`);
  text(x1 + fw / 2, fy - 22, 'Vorderansicht', 'h');
  // Seitenansicht
  rect(x2, fy, sw, H * sc); if (B) rect(x2 + 2, fy + H * sc, sw - 4, B * sc, 'o thin');
  if (!slim) {
    const zf = (s.frontSpace ?? S.frameOffset) * sc;
    line(x2 + zf, railTop, x2 + zf, railTop + s.he * HE_MM * sc, 'c');
    const usable = usableDepthMm(s);
    line(x2 + zf + usable * sc, railTop, x2 + zf + usable * sc, railTop + s.he * HE_MM * sc, 'c');
    dimH(x2, x2 + zf, fy - 8, `${s.frontSpace ?? S.frameOffset}`);
    dimH(x2 + zf, x2 + zf + usable * sc, fy + 18, `Einbautiefe ≈ ${fmtNum(usable)}`);
  }
  dimH(x2, x2 + sw, fy + fh + 26, `${fmtNum(D)}`);
  text(x2 + sw / 2, fy - 22, 'Seitenansicht', 'h');
  // Draufsicht mit Türschwenkbereichen (Front unten)
  const ty = fy + 20 + (hasRear ? rearR : 0), tx = x3;
  rect(tx, ty, tw, td);
  if (side) { const sx = side.right ? tx + tw + 2 : tx - ex; rect(sx, ty + td - side.d * sc, side.w * sc, side.d * sc, 'o unit'); }
  const maxA = S.openMax || 180, rad = THREE.MathUtils.degToRad;
  const leaf = (hx, hy, r, a0, delta) => { const a1 = a0 + delta, p0 = [hx + r * Math.cos(a0), hy + r * Math.sin(a0)], p1 = [hx + r * Math.cos(a1), hy + r * Math.sin(a1)]; L.push(`<path d="M${hx} ${hy} L${p0[0]} ${p0[1]} A${r} ${r} 0 ${Math.abs(delta) > Math.PI ? 1 : 0} ${delta > 0 ? 1 : 0} ${p1[0]} ${p1[1]} Z" class="sw"/>`); };
  if (!slim) {
    // angereiht oder mit Kühlgerät daneben öffnet die Fronttür höchstens 180°
    const fa = rad(Math.min(maxA, (s.sides === 'bay' && s.racksPerRow > 1) || side ? 180 : maxA)), ra = rad(Math.min(maxA, 180)), fy2 = ty + td;
    if (frontDbl) { leaf(tx, fy2, frontR, 0, fa); leaf(tx + tw, fy2, frontR, Math.PI, -fa); }
    else if (S.hingeRight === false) leaf(tx, fy2, frontR, 0, fa); else leaf(tx + tw, fy2, frontR, Math.PI, -fa);
    if (hasRear) { if (rearDbl) { leaf(tx, ty, rearR, 0, -ra); leaf(tx + tw, ty, rearR, Math.PI, ra); } else leaf(tx, ty, rearR, 0, -ra); }
  }
  dimH(tx, tx + tw, ty - 12 - (hasRear ? 0 : 0), `${fmtNum(W)}`);
  dimV(tx - exL - 22, ty, ty + td, `${fmtNum(D)}`);
  text(tx + tw / 2, fy - 22, slim ? 'Draufsicht' : 'Draufsicht mit Türschwenkbereich', 'h');
  const labelY = ty + td + (slim ? 0 : frontR) + 22;
  text(tx + tw / 2, labelY, slim ? 'Glastür seitlich, Winkeltür vorn und rechts abnehmbar' : `Öffnungswinkel ${S.openAngle}${dbl ? ' · zweiflügelig' : ''}`, 'dt');
  const totalH = Math.max(pad + fh + pad + 30, labelY + 20);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(totalW)} ${Math.round(totalH + 60)}" width="${width}" font-family="'Open Sans', Arial, sans-serif">
  <style>.o{fill:none;stroke:#1D1D1B;stroke-width:1.4}.thin{stroke-width:.8}.unit{stroke-dasharray:7 4;fill:rgba(0,159,227,.05)}.d{stroke:#009FE3;stroke-width:.9}.a{fill:#009FE3}.c{stroke:#1D1D1B;stroke-width:.7;stroke-dasharray:6 4}
  .t{font-size:11px;fill:#1D1D1B}.u{font-size:11px;fill:#4A4D52;font-weight:600}.dt{font-size:11px;fill:#006C9C;font-weight:600}.h{font-size:12px;fill:#1D1D1B;font-weight:700;letter-spacing:.02em}
  .sw{fill:rgba(0,159,227,.08);stroke:#009FE3;stroke-width:.8;stroke-dasharray:5 4}.dev{fill:#E6E8EA;stroke:#8A9096;stroke-width:.5}.dev.net{fill:#D4E7F7}.dev.power{fill:#FBE7C6}.dev.storage{fill:#E7E1F5}.dev.system{fill:#D5F0EC}</style>
  ${L.join('\n')}
  <text x="${pad}" y="${totalH + 40}" class="t">${esc(MODELS[s.model].name)} · ${fmtDims(nominalDims(s))} · ${s.he} HE${side ? ` · ${side.label} 300 mm` : ''} · Maße in mm · Maßstab ca. 1:${Math.round(1 / sc * 3.78)} bei 96 dpi</text>
  </svg>`;
  return svg;
}


/* =====================================================================
   STÜCKLISTE mit SCHÄFER-Bestellnummern
   ===================================================================== */
// Außenhöhe wie in den Bestelltabellen: Netzwerkrack und Schutzschrank inklusive Sockel H 100 (Serie)
function catalogHeightMm(s) { return rackHeightMm(s) + (s.model === 'is1network' || s.model === 'is1ip54' ? 100 : 0); }
// Anzahl SideCooler wie im 3D-Aufbau: nach je zwei Schränken bzw. am Reihenende
function sideCoolerCount(s) { let c = 0; for (let i = 0; i < s.racksPerRow; i++) if (i % 2 === 1 || i === s.racksPerRow - 1) c++; return c * s.rows; }
/* Stückliste: nur Bestellnummern aus Katalogen bzw. SCHÄFER Shop. Preise ausschließlich öffentlich genannte
   (SCHÄFER Shop) oder aus einer eingelesenen Preisliste – sonst „auf Anfrage“, keine Schätzung. */
// Türen im Fließtext klein geschrieben („Front: passiv belüftet · Rückseite: geschlossen“)
const doorWord = k => ({ perf: 'passiv belüftet', glass: 'Sichttür', steel: 'geschlossen', backwall: 'Rückwand verschraubt' }[k] || (DOORS[k] ? DOORS[k].name : k));
// Herkunft der Preise einer Stückliste: öffentlicher SCHÄFER Shop und/oder eingelesene Preisliste
function priceSources(b) { const set = new Set(b.lines.map(l => l.src).filter(Boolean)); return { shop: set.has('shop'), list: set.has('list') }; }
function priceLegal(b) { const p = priceSources(b); return p.list ? `Preise aus der SCHÄFER-Preisliste${p.shop ? ` und dem SCHÄFER Shop (${SHOP_SRC})` : ''}, netto zzgl. USt.` : `Preise nur wie öffentlich im SCHÄFER Shop angegeben (${SHOP_SRC})`; }
/** opts.roh: alle Positionen; sonst beim echten Produkt nur Artikel, die ANTEROS für diesen Schrank führt */
function bom(s, opts = {}) {
  const S = SERIES[s.series], m = metrics(s), n = m.racks;
  const lines = [];
  const findP = pred => P.find(pred);
  const add = (group, id, name, detail, qty) => {
    if (qty <= 0) return;
    // Quelle: Shop, wenn der Preis dem öffentlichen Shop-Preis entspricht; sonst Preisliste (Produkt bzw. eingelesene Liste)
    const unit = id ? priceOf(id, s) : null, pub = id ? publicPrice(id) : null, own = unit != null && !(pub && pub.price === unit);
    lines.push({ group, id: id || '', name, detail, qty, unit, total: unit == null ? null : Math.round(unit * qty * 100) / 100, src: unit == null ? null : own ? 'list' : 'shop', shop: pub && !own ? pub : null });
  };
  const colorId = p => p ? (p.colors ? p.colors[s.color] || p.id : p.id) : '';
  const H = rackHeightMm(s), M = MODELS[s.model];
  // Schrank (Komplettschrank laut Bestelltabelle)
  const bayed = s.sides === 'bay' && n > 1, e = portfolioEntry(s), openOk = !!(e && e.open);
  const rackState = bayed && openOk ? { ...s, sides: 'none' } : s;
  const st = articleStatus(rackState);
  const doorTxt = s.series === 'nt' ? (s.doorFront === 'perf' ? 'Stahltür perforiert' : 'Glastür ESG 4 mm')
    : `Front: ${doorWord(s.doorFront)}${s.doorRear !== 'none' ? ' · Rückseite: ' + (s.cooling === 'backCooler' ? 'BackCooler' : doorWord(s.doorRear)) : ''}${s.doorStyle === 'double' ? (s.series === 'px' ? ' · Rücktür zweiflügelig' : ' · Türen zweiflügelig') : ''}${s.compartments > 1 ? ` · ${s.compartments} Abteile` : ''}${s.model === 'is1network' && s.cooling === 'roof2' ? ' · 2 Aktivlüfter im Dach' : ''}`;
  const od = outerDims(s), dims = s.series === 'nt' ? `${fmtNum(od.w)} × ${fmtNum(od.h)} × ${fmtNum(od.d)} mm` : `${fmtNum(s.width)} × ${fmtNum(catalogHeightMm(s))} × ${fmtNum(s.depth)} mm`;
  add('Schrank', st.art, `${configTitleShort(s)} ${dims}, ${s.he} HE`, `${COLORS[s.color].ral} ${COLORS[s.color].name} · ${S.ip} · ${doorTxt}${bayed && openOk ? ' · ohne Seitenwände (angereiht)' : ''}`, n);
  if (bayed) {
    if (openOk) {
      const sp = findP(p => p.model === 'sidePanels' && p.fits.h === H && p.fits.d === s.depth && p.id.startsWith(s.series === 'is1ip54' ? '511' : '510'));
      if (sp) add('Schrank', colorId(sp), sp.name, 'Reihenabschluss, je Reihe 1 Paar', s.rows);
    }
    add('Schrank', '506790200', 'Anreihsatz IS-1 an IS-1 mit Abdichtmaterial', '6 Distanzhülsen, 6 Gewindebuchsen, 6,6 m U-Profil-Dichtung', (s.racksPerRow - 1) * s.rows);
  }
  // Dach (Serverrack: geschlossenes Dach statt Dach mit Kabeleinführung)
  if (s.model === 'is1server' && s.roof !== 'entry') {
    const rp = findP(p => p.model === 'roofClosed' && p.fits.w === s.width && p.fits.d === s.depth);
    if (rp) add('Gehäuse', colorId(rp), rp.name, 'ersetzt das Dach mit Kabeleinführung', n);
    if (s.roof === 'closedRaised') add('Gehäuse', '506715000', 'Distanzbolzen für Dach (VE 4)', 'passive Belüftung, Schutzart dann IP10', n);
  }
  // Aufstellung
  if (s.model === 'px' && s.base === 'plinth') { const pl = findP(p => p.sub === 'PX Rack Zubehör' && p.model === 'plinth' && p.fits.w === s.width && p.fits.d === s.depth); if (pl) add('Aufstellung', pl.id, pl.name, 'Stahlblech 2 mm, Blenden 1,5 mm, 2 geschlossen + 2 perforiert', n); }
  if ((s.model === 'is1server' || s.model === 'is1colo') && ['plinth', 'plinthVent', 'plinth200', 'plinth200Vent'].includes(s.base)) {
    const pl = findP(p => p.model === s.base && p.fits.w === s.width && p.fits.d === s.depth);
    if (pl) add('Aufstellung', colorId(pl), pl.name, BASES[s.base].sub, n);
  }
  if (s.base === 'castors') add('Aufstellung', '506790300', 'Lenkrollen, 2 mit Totalfeststeller', '300 kg je Rack · Bodenfreiheit 100 mm', n);
  if (s.base === 'wall') add('Aufstellung', '7100900', 'Montageset für Wandbefestigung NT Box', '4 Schrauben DIN 571, Dübel, 4 Wandabstandshalter 13 mm', n);
  if (s.base === 'rubber') add('Aufstellung', '7110500', 'Standfüße NT Box', '4 Gummifüße, Höhe 11 mm', n);
  // Kühlung
  const C = COOLING[s.cooling];
  if (['roof2', 'roof4', 'roof6'].includes(s.cooling) && s.model !== 'is1network') { add('Klimatisierung', '7719300', 'Aktivlüfter, Lüftermodul 2-fach', 'je Lüfter 162/195 m³/h, kaskadierbar', n * C.qty); add('Klimatisierung', '6763200', 'Netzanschlussleitung 2,0 m für Aktivlüfter', '', n); }
  if (s.cooling === 'filter') { add('Klimatisierung', '7680000', 'Filterlüfter 148 × 148 mm', '63 m³/h · IP54 · RAL 7035', n); add('Klimatisierung', '7681000', 'Austrittsfilter 148 × 148 mm', '', n); }
  if (s.cooling === 'filterL') { add('Klimatisierung', '7680500', 'Filterlüfter 250 × 250 mm', '250 m³/h · IP54 · RAL 7035', n); add('Klimatisierung', '7681500', 'Austrittsfilter 250 × 250 mm', '', n); }
  if (s.cooling === 'ntFan') { add('Klimatisierung', '7100700', 'Flanschplatte mit 2 Aktivlüftern', 'je Lüfter 50/60 m³/h', n); add('Klimatisierung', '6763200', 'Netzkabel Schuko–C13', '', n); }
  if (s.cooling === 'slotIn') { const sp = findP(p => p.model === 'slotIn' && p.fits.h === H && p.fits.d === s.depth && /unten, rechts/.test(p.name)); if (sp) add('Klimatisierung', sp.id, sp.name, '10 kW · Kaltwasser · Einbauseite und Anschluss nach Planung', n); }
  if (s.cooling === 'wallCooler') {
    add('Klimatisierung', s.color === '9005' ? 'B57315082715003' : 'B57315082710003', 'IS-1 SC WallCooler links, 4 kW', '300 × 1.500 × 800 mm · Kaltwasser', n);
    const sw = { '2000|1000': ['526201010', '526201015'], '2000|1200': ['526201210', '526201215'], '2200|1000': ['526221010', '526221015'], '2200|1200': ['526221210', '526221215'] }[`${H}|${s.depth}`];
    if (sw) add('Klimatisierung', sw[s.color === '9005' ? 1 : 0], `IS-1 SC WallCooler Seitenwand ${fmtNum(H)} × ${fmtNum(s.depth)} mm, links`, 'Aufnahme des WallCoolers', n);
  }
  if (s.cooling === 'sideCooler') { const sc = SIDECOOLERS[s.sideCooler]; add('Klimatisierung', '', sc.name, `B 300 mm · ${sc.hpc ? 'H 2.200 mm' : `H ${fmtNum(H)} mm`} · T ${fmtNum(s.depth)} mm · Ausführung und Bestellnummer nach Auslegung durch SCHÄFER`, sideCoolerCount(s)); }
  if (s.cooling === 'backCooler') {
    const kw = { 600: 19, 700: 23, 800: 30 }[s.width]; const bc = findP(p => p.model === 'backCooler' && p.fits.w === s.width && p.fits.h === H);
    add('Klimatisierung', colorId(bc), bc ? bc.name : `IS-1 BackCooler ${kw} kW`, `${kw} kW · ersetzt die Rücktür · öffnet bis 180°`, n);
    if (s.backCoolerIVU) { const iv = findP(p => p.model === 'ivu' && p.fits.w === s.width && p.fits.h === H); if (iv) add('Klimatisierung', iv.id, iv.name, '4 EC-Axialventilatoren, max. 4.500 m³/h', n); }
  }
  if (s.cooling === 'dlc') add('Klimatisierung', '', s.dlcType === 'ext' ? 'InRack DLC Extreme (bis 150 kW)' : 'InRack DLC Standard (bis 50 kW)', 'Direct Liquid Cooling mit Plattenwärmeübertrager · Ausführung und Bestellnummer nach Auslegung durch SCHÄFER', n);
  // Einhausung
  if (s.containment !== 'none') {
    const nm = s.containment === 'cold' ? 'Kaltgang' : 'Warmgang', aw = s.aisleWidth;
    const roofId = { 1000: { 600: '506341600', 700: '506341000', 800: '506341920' }, 1200: { 600: '506341100', 700: '506341900', 800: '506341400' }, 1800: { 600: '506341200', 700: '506341910', 800: '506341500' } }[aw][s.width];
    const rp = productById(roofId);
    add('Einhausung', roofId, rp ? rp.name : `Gangdach Gang ${fmtNum(aw)}, Element L ${s.width}`, `${nm}einhausung`, s.racksPerRow);
    const hDoor = H >= 2200 ? 2200 : 2000;
    const doorId = s.aisleDoor === 'swing' ? { 2000: { 1000: '6349000', 1200: '6349100', 1800: '6349300' }, 2200: { 1000: '6349400', 1200: '6349500', 1800: '6349700' } }[hDoor][aw]
      : s.aisleDoor === 'slideElec' ? { 2000: { 1000: '509122000', 1200: '509122000', 1800: '509182000' }, 2200: { 1000: '509102200', 1200: '509122200', 1800: '509182200' } }[hDoor][aw]
      : { 2000: { 1000: '506340000', 1200: '506340000', 1800: '506340700' }, 2200: { 1000: '506340600', 1200: '506340300', 1800: '506340900' } }[hDoor][aw];
    const dp = productById(doorId);
    add('Einhausung', colorId(dp) || doorId, dp ? dp.name : 'Gangtür', AISLE_DETAIL[s.aisleDoor], 2);
    if (BASES[s.base].h >= 100) add('Einhausung', BASES[s.base].h >= 200 ? '506346000' : '506345000', `Türverlängerung für Sockel H ${BASES[s.base].h}`, 'Paar rechts und links', 2);
    add('Einhausung', aw >= 1800 ? '506342180' : '506342100', `LED-Gangbeleuchtung Gang ${fmtNum(aw >= 1800 ? 1800 : 1200)}`, '', Math.max(1, Math.round(s.racksPerRow / 3)));
  }
  // Strom
  const pp = pduProduct(s);
  if (pp) {
    add('Stromverteilung', pp.id, pp.name, `${pp.pdu.family} · ${pp.pdu.mount === '0U' ? `vertikal, Länge ${fmtNum(pp.pdu.len)} mm` : '19", 1 HE'} · ${fmtNum(pp.pdu.kw, 1)} kW${s.pdu.count === 2 ? ' · A/B-Einspeisung' : ''}`, n * s.pdu.count);
    if (pp.pdu.family === 'iFlex' && pp.pdu.mount === '0U' && s.series === 'is1') add('Stromverteilung', s.pdu.count === 2 ? '7782840' : '7782740', s.pdu.count === 2 ? 'IS-1 Montageset Smart PDU 2' : 'IS-1 Montageset Smart PDU 1', 'Montage neben der 19"-Ebene', n);
  }
  // Sicherheit
  const L = LOCKS[s.lock], leaves = doorLeaves(s).total;
  if (s.series === 'nt' && s.lock === 'cyl') add('Sicherheit', '7100010', 'Griff für Profilhalbzylinder (NT Box)', 'Profilhalbzylinder bauseits', n);
  if (L.art) add('Sicherheit', L.art, `Schwenkgriff ${L.name.replace('iQdata ', '')}`, `${plN(leaves, 'Tür', 'Türen')} je Schrank`, n * leaves);
  if (L.hub) { const hp = productById(L.hub); add('Sicherheit', L.hub, hp ? hp.name : (s.lock === 'eWired' ? 'Access Unit Wired' : 'Access Unit Wireless'), s.lock === 'eWired' ? 'je 2 Griffe' : 'Funk-Gateway', Math.ceil(n * leaves / L.perHub)); }
  if (L.ctrl) add('Sicherheit', L.ctrl, 'iQdata Control Unit', 'Zentrale mit Web-Verwaltung und Ereignisprotokoll', 1);
  if (s.lock === 'eBasic') add('Sicherheit', '7809140', 'Locking Unit 1150', '', Math.ceil(n * leaves / 8));
  if (s.fire !== 'none') add('Sicherheit', s.fire === 'fire' ? '7809410' : '7809400', s.fire === 'fire' ? 'TITANUS RACK·SENS 2 HE mit Löschung' : 'TITANUS RACK·SENS 1 HE', s.fire === 'fire' ? 'Brandfrüherkennung und Löschung, EN 54-20' : 'Ansaugrauchmelder, EN 54-20', n);
  // Monitoring
  if (s.rms !== 'none') {
    const U = RMS_UNITS[s.rms];
    add('Monitoring', U.art, U.name, U.sub, n);
    if (s.rms === 'rms442' && s.series !== 'nt') add('Monitoring', '7808600', 'iQdata RMS mounting bracket', 'Adapterwinkel für den Einbau in 19"', n);
    for (const k in s.sensors) {
      const Sx = SENSORS[k];
      add('Monitoring', Sx.art, productById(Sx.art)?.name || Sx.name, Sx.sub, n * s.sensors[k]);
      if (Sx.extra) add('Monitoring', Sx.extra, productById(Sx.extra)?.name || 'iQdata RMS leak cable 10 (10 m)', '', n * s.sensors[k]);
    }
    const ports = Object.values(s.sensors).reduce((a, q) => a + q, 0), cap = s.rms === 'rms842' ? 8 : 4;
    if (ports > cap) add('Monitoring', '7808100', 'iQdata RMS extension unit', 'zusätzliche Sensoranschlüsse', n * Math.ceil((ports - cap) / 8));
  }
  // Innenausbau (SCHÄFER-Artikel in der Belegung)
  const acc = {};
  s.devices.forEach(d => { const D = DEVICES[d.type]; if (D.art) acc[D.art] = (acc[D.art] || 0) + 1; });
  for (const [art, cnt] of Object.entries(acc)) {
    const D = Object.values(DEVICES).find(x => x.art === art), pr = productById(art);
    add('Innenausbau', pr ? colorId(pr) : art, pr ? pr.name : D.name, D.ve ? `${cnt} Stück je Schrank · VE ${D.ve}` : `${D.u} HE`, D.ve ? Math.ceil(cnt * n / D.ve) : cnt * n);
  }
  // Frei gewähltes Zubehör
  for (const [id, q] of Object.entries(s.accessories)) { const p = productById(id); if (p) add('Zubehör', colorId(p), p.name, Object.entries(p.specs || {}).slice(0, 2).map(([k, v]) => `${k}: ${v}`).join(' · '), q); }

  // Echte Daten: Hilfsartikel des Grundmodells ohne ANTEROS-Eintrag (z. B. Anschlussleitung, Seitenwandpaar) entfallen
  if (!opts.roh && nurAnteros(s)) for (let i = lines.length - 1; i >= 0; i--) if (!anterosBekannt(s, lines[i].id)) lines.splice(i, 1);
  const custom = productOf(s)?.definition;
  if (custom) for (const l of ProductEngine.evaluate(custom, s).bom.lines) lines.push({ ...l, id: l.sap, name: l.text, detail: '', src: 'list', shop: l.shop ? { shop: l.shop } : null });
  const net = Math.round(lines.reduce((a, l) => a + (l.total || 0), 0) * 100) / 100;
  const complete = lines.every(l => l.unit != null), vat = Math.round(net * BRAND.vat * 100) / 100;
  return { lines, net, discount: 0, netAfter: net, vat, gross: Math.round((net + vat) * 100) / 100, complete, onRequest: !complete, priced: lines.some(l => l.unit != null), perRack: net / n, article: st };
}
