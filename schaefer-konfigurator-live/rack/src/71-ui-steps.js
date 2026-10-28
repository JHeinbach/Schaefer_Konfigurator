/* =====================================================================
   UI – Schritte 8–10: Bestückung (HE-Planer), Zubehör, Übersicht
   sowie Optimierungsdialog
   ===================================================================== */
const ROW_PX = 22;

/* ---------- Schritt 8: Bestückung ---------- */
function devMeta(d) { const D = DEVICES[d.type]; return [D.u > 1 ? `${D.u} HE` : '', D.w ? fmtNum(D.w) + ' W' : '', D.kg ? fmtNum(D.kg, D.kg < 10 ? 1 : 0) + ' kg' : ''].filter(Boolean).join(' · '); }
STEP_RENDER.fit = () => {
  const s = App.state, m = metrics(s), gaps = gapCount(s);
  const byTop = new Map(); s.devices.forEach(d => byTop.set(d.u + DEVICES[d.type].u - 1, d));
  const occ = occupancy(s);
  let rows = '';
  for (let u = s.he; u >= 1; u--) {
    const d = byTop.get(u);
    if (d) {
      const D = DEVICES[d.type], c = DEVICE_CATS[D.cat].color, sys = !!D.system;
      rows += `<div class="he" style="min-height:${D.u * ROW_PX}px"><span class="u">${u}</span><div class="dev${sys ? ' sys' : ''}" style="--c:${c};height:${D.u * ROW_PX - 2}px" data-dev="${d.id}" ${sys ? '' : 'draggable="true"'} aria-selected="${App.ui.sel === d.id}" tabindex="0" title="${esc(D.name)} · HE ${d.u}${D.u > 1 ? '–' + (d.u + D.u - 1) : ''}">
        ${sys ? '' : icon('drag', 's')}<span class="nm">${esc(D.short || D.name)}</span><span class="meta">${sys ? 'automatisch' : esc(devMeta(d))}</span>${sys ? '' : `<button class="x" data-act="devDel" data-arg="${d.id}" aria-label="${esc(D.name)} entfernen">${icon('x', 's')}</button>`}</div></div>`;
      u -= D.u - 1;
    } else if (!occ[u]) rows += `<div class="he"><span class="u">${u}</span><div class="slot" data-u="${u}"></div></div>`;
  }
  const sel = s.devices.find(d => d.id === App.ui.sel);
  const selHtml = sel ? (() => { const D = DEVICES[sel.type]; return `<section class="sec"><div class="sec-h"><h3>${esc(D.name)}</h3><span class="val">HE ${sel.u}${D.u > 1 ? '–' + (sel.u + D.u - 1) : ''}</span></div>
    <dl class="kv"><dt>Höhe</dt><dd>${D.u} HE (${fmtNum(D.u * HE_MM, 1)} mm)</dd><dt>Einbautiefe</dt><dd class="num">${fmtNum(D.d)} mm</dd><dt>Leistung</dt><dd class="num">${D.w ? fmtNum(D.w) + ' W' : '–'}</dd><dt>Gewicht</dt><dd class="num">${fmtNum(D.kg, 1)} kg</dd><dt>Netzteile</dt><dd>${D.psu || '–'}</dd>${D.art ? `<dt>Artikel-Nr.</dt><dd class="num">${esc(D.art)}${D.ve ? ` · VE ${D.ve}` : ''}</dd>` : ''}</dl>
    <div class="seg" style="margin-top:12px"><button data-act="devMove" data-arg="1">${icon('up', 's')} Höher</button><button data-act="devMove" data-arg="-1">${icon('down', 's')} Tiefer</button><button data-act="devDup">${icon('copy', 's')} Duplizieren</button><button data-act="devDel" data-arg="${sel.id}">${icon('trash', 's')} Entfernen</button></div></section>`; })() : '';
  return `<div class="optimize"><div><div class="t">Automatisch optimieren</div><div class="d">Belegung, Blindplatten, PDU, Tiefe und Kühlung in einem Schritt</div></div><button class="btn sm" data-act="optimize">${icon('wand', 's')} Optimieren</button></div>
    <section class="sec" style="border-top:0;padding-top:18px">${meter('Belegte Höheneinheiten', m.usedU, s.he, 'HE')}<p class="hint">${m.freeU} HE frei${gaps ? ` in ${plural(gaps, 'Lücke', 'Lücken')}` : ''} · IT-Last <b>${fmtKW(m.itW)}</b> · Zuladung <b>${fmtNum(m.devKg)} kg</b></p></section>
    ${selHtml}
    <section class="sec"><div class="sec-h"><h3>19"-Ebene</h3><span class="val">HE ${s.he} oben · HE 1 unten</span></div><div class="rackcol"><div class="he-list" id="heList">${rows}</div></div><p class="hint">Geräte in die Ebene ziehen oder in der Liste unten anklicken. Ausgewähltes Gerät mit ↑ ↓ verschieben, Entf entfernt.</p></section>
    <section class="sec"><div class="sec-h"><h3>Geräte hinzufügen</h3></div><div class="palette">${PALETTE.map(g => `<div><h4>${esc(DEVICE_CATS[g.cat].name)}</h4><div class="pal-items">${g.items.map(t => { const D = DEVICES[t]; const ds = deviceStatus(t, App.state); if (!ds.ok) return `<button class="pal" disabled title="${esc(ds.reason)}" style="--c:${DEVICE_CATS[D.cat].color}"><i class="sw"></i><span>${esc(D.short || D.name)}</span><small>n. v.</small></button>`; return `<button class="pal" draggable="true" data-add="${t}" style="--c:${DEVICE_CATS[D.cat].color}" title="${esc(D.name)}${D.art ? ' · Art.-Nr. ' + D.art : ''}"><span class="pvs" data-pv="dev:${t}"></span><span class="pt2"><b>${esc(D.short || D.name)}</b><small>${D.u} HE${D.w ? ' · ' + fmtNum(D.w) + ' W' : ''}</small></span>${icon('plus', 's')}</button>`; }).join('')}</div></div>`).join('')}</div>
    <p class="hint">Server, Switches und USV sind Platzhalter mit typischen Maßen und Leistungswerten für Planung und Prüfung. SCHÄFER-Zubehör ist mit Artikelnummer hinterlegt.</p></section>`;
};
STEP_AFTER.fit = () => { Previews.observe($('#pbody')); };
// Ziehen & Ablegen im HE-Planer – einmalig per Delegation (der Abschnitt wird flackerfrei aktualisiert, nicht neu aufgebaut)
(() => {
  const box = $('#pbody');
  const payload = e => { try { return JSON.parse(e.dataTransfer.getData('text/plain')); } catch (_) { return null; } };
  const slotOf = e => (e.target.closest ? e.target.closest('#heList .slot') : null);
  box.addEventListener('dragstart', e => {
    const t = e.target.closest ? e.target : null; if (!t) return;
    const add = t.closest('[data-add]'); if (add) { e.dataTransfer.setData('text/plain', JSON.stringify({ add: add.dataset.add })); e.dataTransfer.effectAllowed = 'copy'; return; }
    const dev = t.closest('.dev[draggable="true"]'); if (dev) { e.dataTransfer.setData('text/plain', JSON.stringify({ move: dev.dataset.dev })); e.dataTransfer.effectAllowed = 'move'; }
  });
  box.addEventListener('dragover', e => { const sl = slotOf(e); if (!sl) return; e.preventDefault(); $$('#heList .slot.drop').forEach(x => x !== sl && x.classList.remove('drop')); sl.classList.add('drop'); });
  box.addEventListener('dragleave', e => { const sl = slotOf(e); if (sl) sl.classList.remove('drop'); });
  box.addEventListener('dragend', () => $$('#heList .slot.drop').forEach(x => x.classList.remove('drop')));
  box.addEventListener('drop', e => {
    const sl = slotOf(e); if (!sl) return; e.preventDefault(); sl.classList.remove('drop');
    const p = payload(e); if (!p) return; const top = +sl.dataset.u;
    if (p.add && DEVICES[p.add]) addDevice(p.add, top);
    else if (p.move) moveDeviceTo(p.move, top);
  });
  // Zubehörsuche: der Abschnitt wird angepasst, das Eingabefeld bleibt samt Cursor erhalten
  let qT = null;
  box.addEventListener('input', e => { if (e.target.id !== 'accQ') return; App.ui.accQ = e.target.value; clearTimeout(qT); qT = setTimeout(renderBody, 90); });
})();
function addDevice(type, top = null) {
  const D = DEVICES[type], id = uid();
  const u = top ? Math.max(1, top - D.u + 1) : 0;
  const ok = set(s => { s.devices = [{ id, type, u }, ...s.devices]; return s; });
  if (ok && App.state.devices.some(d => d.id === id)) { App.ui.sel = id; renderBody(); highlightSelection(); toast(`${D.short || D.name} auf HE ${App.state.devices.find(d => d.id === id).u} eingebaut`); }
  else if (!App.state.devices.some(d => d.id === id)) toast(`Kein Platz: ${D.u} zusammenhängende HE benötigt.`, { kind: 'err' });
}
function moveDeviceTo(id, top) {
  const d = App.state.devices.find(x => x.id === id); if (!d) return;
  const U = DEVICES[d.type].u, u = Math.max(1, top - U + 1);
  set(s => { const it = s.devices.find(x => x.id === id); s.devices = [{ ...it, u }, ...s.devices.filter(x => x.id !== id)]; return s; });
  App.ui.sel = id; highlightSelection();
}
function moveDeviceBy(dir) {
  const s = App.state, d = s.devices.find(x => x.id === App.ui.sel); if (!d || DEVICES[d.type].system) return;
  const U = DEVICES[d.type].u, occ = occupancy(s, d.id);
  for (let b = d.u + dir; b >= 1 && b + U - 1 <= s.he; b += dir) { if (!occ.slice(b, b + U).some(Boolean)) { moveDeviceTo(d.id, b + U - 1); return; } }
  toast(dir > 0 ? 'Darüber ist kein freier Platz.' : 'Darunter ist kein freier Platz.');
}
function removeDevice(id) { const d = App.state.devices.find(x => x.id === id); if (!d) return; set(s => { s.devices = s.devices.filter(x => x.id !== id); return s; }); if (App.ui.sel === id) App.ui.sel = null; toast(`${DEVICES[d.type].short || DEVICES[d.type].name} entfernt`, { undo: true }); highlightSelection(); }
function duplicateDevice() { const d = App.state.devices.find(x => x.id === App.ui.sel); if (d) addDevice(d.type); }

/* ---------- Schritt 9: Zubehör ---------- */
function productLine(p, qty) {
  const key = Object.entries(p.specs || {}).slice(0, 2).map(([k, v]) => `${k}: ${v}`).join(' · ');
  const art = p.colors ? (p.colors[App.state.color] || p.id) : p.id;
  const st = accessoryStatus(p, App.state);
  if (!st.ok && !qty) return `<div class="acc off"><span class="pvs" data-pv="${esc(p.id)}">${icon(CAT_ICON[p.cat] || 'cube')}</span><div><div class="t">${esc(p.name)}</div><div class="d"><span class="art">${esc(art)}</span> · <span class="why">${esc(st.reason)}</span></div></div><span class="pill">nicht kombinierbar</span></div>`;
  return `<div class="acc"><span class="pvs" data-pv="${esc(p.id)}">${icon(CAT_ICON[p.cat] || 'cube')}</span><div><div class="t">${esc(p.name)}</div><div class="d"><span class="art">${esc(art)}</span>${key ? ' · ' + esc(key) : ''} · <button class="info" data-prod="${esc(p.id)}">Details</button></div></div>${stepper('acc.' + p.id, qty, 0, 99, 'acc')}</div>`;
}
// Zubehör-Schritt: nur Ergänzungsartikel. Kühlsysteme, Einhausung, PDUs, Monitoring und Schließsysteme wählt man
// in ihren eigenen Schritten (dort mit Regelprüfung und Stückliste) – hier tauchen sie nicht doppelt auf.
const COOLING_ARTS = new Set(Object.values(COOLING).map(c => c.art).filter(Boolean));
const accInStep = p => ['acc', 'inner', 'cable', 'network', 'power', 'cooling'].includes(p.cat) && !p.pdu
  && !(p.cat === 'cooling' && (p.sub !== 'Luftkühlung' || COOLING_ARTS.has(p.id)));
STEP_RENDER.acc = () => {
  const s = App.state, u = App.ui;
  const all = productsFor(s).filter(accInStep);
  const inCfg = Object.keys(s.accessories).map(productById).filter(Boolean);
  const cats = [...new Set(all.map(p => p.cat))];
  const q = u.accQ.trim().toLowerCase();
  let items = u.accCat === 'in' ? inCfg : u.accCat === 'fit' ? all : all.filter(p => p.cat === u.accCat);
  // wortweise suchen (alle Begriffe müssen vorkommen, Reihenfolge egal) – wie die Ausstattungssuche
  if (q) { const words = q.split(/\s+/).filter(Boolean); items = items.filter(p => { const t = (p.name + ' ' + p.id + ' ' + (p.sub || '') + ' ' + Object.values(p.specs || {}).join(' ')).toLowerCase(); return words.every(w => t.includes(w)); }); }
  const groups = new Map(); items.forEach(p => { const k = `${CATS[p.cat].name} · ${p.sub || 'Allgemein'}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); });
  const chips = [['fit', `Alle passenden`, all.length], ['in', 'In der Konfiguration', inCfg.length], ...cats.map(c => [c, CATS[c].name, all.filter(p => p.cat === c).length])];
  let html = `<div class="search">${icon('search', 's')}<input id="accQ" type="search" placeholder="Artikel, Artikelnummer oder Merkmal suchen" value="${esc(u.accQ)}" aria-label="Zubehör durchsuchen"></div>
    <div class="chips" style="margin-top:12px">${chips.map(([k, n, c]) => `<button class="chip" data-act="accCat" data-arg="${k}" aria-pressed="${u.accCat === k}">${esc(n)} <span class="c">${c}</span></button>`).join('')}</div>`;
  if (!items.length) html += `<p class="empty">${u.accCat === 'in' ? 'Noch kein Zubehör gewählt.' : 'Keine Treffer.'}</p>`;
  let gi = 0;
  for (const [k, list] of groups) {
    const open = u.accOpen[k] || q || list.length <= 8 || u.accCat === 'in';
    const chosen = list.filter(p => s.accessories[p.id]).length;
    // Untergruppen wie „Fahrzeugzubehör“ bei Porsche: aufklappbar, die ersten beiden offen
    // Untergruppen starten eingeklappt (Überblick statt Endlosliste) – außer mit gewählten Artikeln, beim Suchen oder bei nur einer Gruppe
    if (!(App.ui.grpClosed && (('acc:' + k) in App.ui.grpClosed))) { App.ui.grpClosed = App.ui.grpClosed || {}; App.ui.grpClosed['acc:' + k] = groups.size > 1 && !chosen && !q && u.accCat !== 'in'; }
    html += grp(`${esc(k)}${chosen ? ` <span class="gcount">${chosen}</span>` : ''}`, `${list.length} Artikel`, `${(open ? list : list.slice(0, 6)).map(p => productLine(p, s.accessories[p.id] || 0)).join('')}${!open ? `<button class="btn link" style="margin-top:10px" data-act="accMore" data-arg="${esc(k)}">Alle ${list.length} anzeigen</button>` : ''}`, 'acc:' + k);
    gi++;
  }
  html += `<p class="hint" style="margin-top:20px">Gefiltert nach Baureihe, Breite, Tiefe und Höhe dieser Konfiguration. Farbabhängige Artikel werden automatisch in ${COLORS[s.color].ral} bestellt.</p>`;
  return html;
};
STEP_AFTER.acc = () => { Previews.observe($('#pbody')); };

/* ---------- Schritt 10: Übersicht ---------- */
function stateKey(s) { return JSON.stringify(s); }
function techRows(s) {
  const S = SERIES[s.series], od = outerDims(s), m = metrics(s), pp = pduProduct(s), st = articleStatus(s), dl = delivery(s);
  const rows = [
    ['Grundmodell', configTitleShort(s)],
    ['Bestellnummer', st.art],
    ['Außenmaß B × H × T', `${fmtNum(od.w)} × ${fmtNum(s.series === 'nt' ? od.h : catalogHeightMm(s))} × ${fmtNum(od.d)} mm`],
    ['Höheneinheiten', `${s.he} HE`],
    ['Farbe', `${COLORS[s.color].ral} ${COLORS[s.color].name}`],
    ['Fronttür', s.series === 'nt' ? (s.doorFront === 'perf' ? 'Stahltür perforiert' : 'Glastür ESG 4 mm') : `${DOORS[s.doorFront].name}${s.doorStyle === 'double' && s.series !== 'px' ? ', zweiflügelig' : ''}`],
    ['Rückseite', s.cooling === 'backCooler' ? 'BackCooler' : s.series === 'nt' ? (s.ntVariant === 'slim' ? 'Winkeltür' : '–') : `${DOORS[s.doorRear].name}${s.doorStyle === 'double' ? ', zweiflügelig' : ''}`],
  ];
  if (s.compartments > 1) rows.push(['Abteile', `${s.compartments}`]);
  rows.push(['Aufstellung', BASES[s.base].name], ['Schutzart', S.ip], ['Belastbarkeit', m.loadKg ? `${fmtNum(m.loadKg)} kg${s.model === 'is1colo' ? ' (25 kg je HE)' : s.series === 'nt' ? ` (${S.variants[s.ntVariant]?.loadPerHE ?? S.loadPerHE} kg je HE)` : ''}` : '–']);
  rows.push(['Kühlung', s.model === 'is1network' ? (s.cooling === 'roof2' ? '2 Aktivlüfter im Dach' : 'ohne Lüfter') : COOLING[s.cooling].name + (s.cooling === 'sideCooler' ? ` · ${SIDECOOLERS[s.sideCooler].name}` : '')]);
  rows.push(['Wärmelast / Kühlleistung', `${fmtKW(m.itW)} / ${m.coolW != null ? fmtKW(m.coolW) + coolNote(s.cooling) : 'Raumklimatisierung'}`]);
  rows.push(['Stromverteilung', pp ? `${s.pdu.count} × ${pp.name} (${pp.id})` : 'bauseits']);
  rows.push(['Schließsystem', s.series === 'nt' ? (s.lock === 'cyl' ? 'Griff für Profilhalbzylinder' : 'Vorreiber mit Schließung EK333') : LOCKS[s.lock].name]);
  if (s.series !== 'nt') rows.push(['Monitoring', RMS_UNITS[s.rms].name]);
  if (s.racksPerRow * s.rows > 1) rows.push(['Anordnung', `${s.racksPerRow * s.rows} Schränke${s.rows === 2 ? ` in 2 Reihen, Gang ${fmtNum(s.aisleWidth)} mm` : ''}${s.containment !== 'none' ? `, ${s.containment === 'cold' ? 'Kaltgang' : 'Warmgang'}einhausung` : ''}`]);
  rows.push(['Lieferung', `${dl.label} · ${dl.days}`], ['Quelle', st.src]);
  return rows;
}
function bomTable(b, compact = false) {
  const f = priceFactor();
  let html = `<table class="bom"><thead><tr><th>Pos. / Artikel</th><th class="r">Menge</th><th class="r">Preis</th></tr></thead><tbody>`;
  let g = null, pos = 0;
  for (const l of b.lines) {
    if (l.group !== g) { g = l.group; html += `<tr class="g"><td colspan="3">${esc(g)}</td></tr>`; }
    pos++;
    html += `<tr><td><div class="nm">${pos}. ${esc(l.name)}</div>${l.detail && !compact ? `<div class="dt">${esc(l.detail)}</div>` : ''}${l.id ? `<div class="art">Bestell-Nr. ${esc(l.id)}${l.shop ? ` · SCHÄFER Shop ${esc(l.shop.shop)}` : ''}</div>` : ''}</td><td class="r num">${fmtNum(l.qty)}</td><td class="r num">${l.total != null ? fmtPrice(l.total * f) : '<span class="rq">auf Anfrage</span>'}</td></tr>`;
  }
  html += `</tbody><tfoot>${b.complete ? `<tr><td>Summe netto</td><td></td><td class="r num">${fmtPrice(b.net)}</td></tr><tr><td style="font-weight:400">zzgl. MwSt. ${Math.round(BRAND.vat * 100)} %</td><td></td><td class="r num" style="font-weight:400">${fmtPrice(b.vat)}</td></tr><tr><td>Gesamt brutto</td><td></td><td class="r num">${fmtPrice(b.gross)}</td></tr>` : `<tr><td colspan="3" style="font-weight:400">Gesamtpreis auf Anfrage – ${b.priced ? 'nur einzelne Positionen haben einen öffentlichen Listenpreis' : 'für diese Positionen gibt es keine öffentlichen Listenpreise'}.</td></tr>`}</tfoot></table>`;
  return html;
}
const EXPORTS = [
  { k: 'glb', ext: 'GLB', t: '3D-Modell glTF', d: 'Blender, 3ds Max, Unreal, Unity – mit Türanimation' },
  { k: 'usdz', ext: 'USDZ', t: 'AR-Modell', d: 'iPhone/iPad: im Raum platzieren' },
  { k: 'dxf', ext: 'DXF', t: 'Aufstellplan CAD', d: 'Grundriss 1:1 mm mit Türschwenkbereichen' },
  { k: 'svg', ext: 'SVG', t: 'Technische Zeichnung', d: 'Ansichten vorn, Seite, oben, bemaßt' },
  { k: 'pdf', ext: 'PDF', t: 'Angebotsunterlage', d: 'Ansicht, Daten, Stückliste, Zeichnung' },
  { k: 'csv', ext: 'CSV', t: 'Stückliste', d: 'Excel/ERP, mit Artikelnummern' },
  { k: 'png', ext: 'PNG', t: 'Rendering 4K', d: '3840 × 2160, 64-fach geglättet' },
  { k: 'png8', ext: 'PNG', t: 'Rendering 8K', d: '7680 × 4320 für Druck und Messe' },
  { k: 'pngT', ext: 'PNG', t: 'Freigestellt', d: 'transparenter Hintergrund' },
  { k: 'json', ext: 'JSON', t: 'Projektdatei', d: 'zum Weitergeben und Wiederöffnen' },
];
STEP_RENDER.summary = () => {
  const s = App.state, b = App.bom, r = App.report;
  const cached = App.heroCache.get(stateKey(s));
  return `<figure class="hero" id="hero">${cached ? `<img src="${cached}" alt="Rendering der Konfiguration">` : ''}</figure>
    ${r.errs || r.warns ? callout(r.errs ? 'err' : 'warn', `${r.errs ? plural(r.errs, 'Fehler', 'Fehler') : ''}${r.errs && r.warns ? ' und ' : ''}${r.warns ? plural(r.warns, 'Hinweis', 'Hinweise') : ''} im Prüfbericht. <button class="btn link" data-act="checks">Prüfbericht öffnen</button>`) : callout('info', 'Die Konfiguration ist vollständig geprüft: Statik, Einbau, Strom, Klima und Zutritt ohne Beanstandung.')}
    ${sec('Technische Daten', '', `<dl class="kv">${techRows(s).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`)}
    ${sec('Stückliste', `${b.lines.length} Positionen`, bomTable(b))}
    <p class="hint">${esc(priceLegal(b))}; verbindliches Angebot durch SCHÄFER IT-Systems.</p>
    ${sec('Technische Zeichnung', '', `<div class="drawing">${drawingSVG(s)}</div>`)}
    ${sec('Export', '', `<div class="exports">${EXPORTS.map(e => `<button class="exp" data-act="export" data-arg="${e.k}"><span class="ext">${e.ext}</span><span><span class="t">${e.t}</span><br><span class="d">${e.d}</span></span></button>`).join('')}</div>`)}
    ${sec('Anfrage', '', `<p style="margin:0 0 12px;color:var(--ink-2)">Das SCHÄFER-Beratungsteam prüft Ihre Konfiguration und erstellt ein verbindliches Angebot.</p><div class="grid2"><button class="btn primary" data-act="request">${icon('mail')} Jetzt anfragen</button><a class="btn ghost" href="tel:${BRAND.phone.replace(/[^+\d]/g, '')}">${icon('phone')} ${esc(BRAND.phone)}</a></div>`)}`;
};
/* ---------- Optimierungsdialog ---------- */
function openOptimize() { App.optSel = { layout: true, blanks: true, infra: true }; renderOptimize(); openModal(); }
function renderOptimize() {
  const o = App.optSel, plan = optimizePlan(App.state, o);
  const b = plan.before, a = plan.after;
  const cmp = (label, x, y, fmt = v => fmtNum(v), lowerBetter = true) => `<div><span>${label}</span><b class="num">${fmt(x)}</b> <span class="arrow">→</span> <b class="num ${(lowerBetter ? y < x : y > x) ? 'better' : ''}">${fmt(y)}</b></div>`;
  const gB = gapCount(App.state), gA = gapCount(plan.state);
  const errsB = b.report.items.filter(i => i.level === 'err').length + b.report.items.filter(i => i.level === 'warn').length;
  const errsA = a.report.items.filter(i => i.level === 'err').length + a.report.items.filter(i => i.level === 'warn').length;
  const tog = (k, t, d) => optRow({ multi: true, checked: o[k], act: 'optTog', arg: k, t, d });
  $('#modal').innerHTML = `<div class="dh"><div><h2 id="optH">Konfiguration optimieren</h2><p>Vorschläge nach SCHÄFER-Planungsregeln. Sie entscheiden, was übernommen wird.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="db">
      <div class="opts" style="margin-top:16px">${tog('layout', 'Belegung ordnen', 'Netzwerk oben mit Kabelmanagement, Patchfeld direkt am Switch, schwere Geräte unten (niedriger Schwerpunkt)')}${tog('blanks', 'Blindplatten ergänzen', 'Offene HE mit SnapIn-Blindblenden schließen – keine Warmluft-Rezirkulation')}${tog('infra', 'Infrastruktur dimensionieren', 'PDU nach Last und Abgängen, A/B-Einspeisung, Einbautiefe und Kühlkonzept')}</div>
      <div class="cmp">${cmp('Lücken', gB, gA)}${cmp('Schwerpunkt (HE)', b.com, a.com, v => fmtNum(v, 1))}${cmp('Patchwege', b.patch, a.patch)}${cmp('Fehler + Hinweise', errsB, errsA)}</div>
      <h3 style="font-size:14px;margin:20px 0 6px">${plan.changes.length ? `${plural(plan.changes.length, 'Änderung', 'Änderungen')}` : 'Keine Änderungen nötig'}</h3>
      ${plan.changes.length ? plan.changes.map(c => `<div class="citem"><span class="lv ok">${icon('check', 's')}</span><div><div class="t">${esc(c.title)}</div><div class="d">${esc(c.detail)}</div></div></div>`).join('') : `<p class="hint">Die Konfiguration entspricht bereits den Planungsregeln für die gewählten Bereiche.</p>`}
    </div>
    <div class="df"><button class="btn ghost" data-act="close">Abbrechen</button><button class="btn primary" data-act="optApply" ${plan.changes.length ? '' : 'disabled'}>${icon('check', 's')} Übernehmen</button></div>`;
  App.optPlan = plan;
}
function applyOptimize() {
  const plan = App.optPlan; if (!plan) return;
  closeOverlays();
  if (set(plan.state, { fit: false })) toast(`${plural(plan.changes.length, 'Optimierung', 'Optimierungen')} übernommen`, { undo: true });
}
