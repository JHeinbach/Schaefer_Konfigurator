/* =====================================================================
   UI – Ausstattung im Stil des Porsche-Konfigurators
   • Jede Option ist anklickbar. Ob sie reibungslos passt, sieht man vorher:
     normal = passt · Hinweis = passt mit automatischer Anpassung ·
     leicht ausgegraut = erfordert Änderungen.
   • Klick auf eine nicht passende Option → Machbarkeitsdialog: welche
     Änderungen nötig sind (gesucht über das Regelwerk), Preiswirkung,
     Regel mit Katalogquelle – übernehmen oder abbrechen.
   • (i) öffnet ein Info-Panel mit Bild, Beschreibung, Daten und Preis.
   ---------------------------------------------------------------------
   Inhalt
     1. Felder für Änderungslisten (was sich durch eine Auswahl mitändert)
     2. Machbarkeit: welche Änderungen eine nicht passende Option nötig macht
     3. Auswahl anwenden (mit Machbarkeitsdialog)
     4. Bausteine: Kacheln, Zeilen, Gruppen
     5. Info-Panel
   ===================================================================== */
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ROOF_NAMES = { entry: 'Dach zweiteilig mit Kabeleinführung', closed: 'Dach geschlossen', closedRaised: 'Dach geschlossen, erhöht' };
const FIRE_NAMES = { none: 'ohne', fire1: 'TITANUS RACK·SENS 1 HE (Früherkennung)', fire: 'TITANUS RACK·SENS 2 HE mit Löschung' };
const AISLE_NAMES = { slideMech: 'Schiebetür mechanisch', slideElec: 'Schiebetür automatisch', swing: 'Flügeltür' };
const SIDES_NAMES = { closed: 'beidseitig', bay: 'angereiht (nur außen)', none: 'ohne' };

/* ---------- Felder für Änderungslisten ---------- */
const FIELDS = [
  ['model', 'Grundmodell', v => MODELS[v] ? MODELS[v].name : v, 10],
  ['ntVariant', 'Ausführung', v => SERIES.nt.variants[v] ? SERIES.nt.variants[v].name : v, 3],
  ['width', 'Breite', v => `${fmtNum(v)} mm`, 2],
  ['he', 'Höhe', v => `${v} HE`, 2],
  ['depth', 'Tiefe', v => `${fmtNum(v)} mm`, 2],
  ['color', 'Farbe', v => `${COLORS[v].ral} ${COLORS[v].name}`, 2],
  ['doorFront', 'Fronttür', v => DOORS[v] ? DOORS[v].name : v, 1.5],
  ['doorRear', 'Rückseite', v => DOORS[v] ? DOORS[v].name : v, 1.5],
  ['doorStyle', 'Türteilung', v => v === 'double' ? 'zweiflügelig' : 'einflügelig', 1],
  ['compartments', 'Abteile', v => v > 1 ? `${v} Abteile` : 'ungeteilt', 2],
  ['roof', 'Dach', v => ROOF_NAMES[v] || v, 1],
  ['base', 'Aufstellung', v => BASES[v] ? BASES[v].name : v, 1],
  ['sides', 'Seitenwände', v => SIDES_NAMES[v] || v, 1],
  ['racksPerRow', 'Schränke je Reihe', v => plural(v, 'Schrank', 'Schränke'), 3],
  ['rows', 'Reihen', v => plural(v, 'Reihe', 'Reihen'), 3],
  ['aisleWidth', 'Gangbreite', v => `${fmtNum(v)} mm`, 1],
  ['containment', 'Gangeinhausung', v => ({ none: 'ohne', cold: 'Kaltgang', hot: 'Warmgang' }[v] || v), 2],
  ['aisleDoor', 'Gangtür', v => AISLE_NAMES[v] || v, 1],
  ['cooling', 'Kühlung', v => COOLING[v] ? COOLING[v].name : v, 2],
  ['sideCooler', 'SideCooler', v => SIDECOOLERS[v] ? SIDECOOLERS[v].name : v, 1],
  ['dlcType', 'InRack DLC', v => v === 'ext' ? 'Extreme 150 kW' : 'Standard 50 kW', 1],
  ['backCoolerIVU', 'Inside Ventilation-Unit', v => v ? 'mit' : 'ohne', 0.5],
  ['lock', 'Schließsystem', v => LOCKS[v] ? LOCKS[v].name : v, 1],
  ['rms', 'Monitoring', v => RMS_UNITS[v] ? RMS_UNITS[v].name : v, 1],
  ['fire', 'Brandschutz', v => FIRE_NAMES[v] || v, 1],
  ['frontSpace', 'Rangierraum vorn', v => `${v} mm`, 0.5],
  ['planeGap', 'Ebenenabstand', v => `${v} mm`, 0.5],
  ['planes', '19"-Ebenen', v => v === 1 ? '1 Ebene' : '2 Ebenen', 1],
];
function stateDiff(a, b) {
  const out = [];
  for (const [k, label, fmt, w] of FIELDS) {
    if (a[k] === undefined && b[k] === undefined) continue;
    if (!eq(a[k], b[k])) out.push({ k, label, from: a[k] === undefined || a[k] === null ? '–' : fmt(a[k]), to: b[k] === undefined || b[k] === null ? '–' : fmt(b[k]), w, kind: 'change' });
  }
  const def = productOf(b)?.definition;
  for (const c of def?.characteristics || []) if (!eq(a[c.id], b[c.id])) out.push({ k: c.id, label: c.name, from: ProductEngine.nameOf(c, a[c.id]), to: ProductEngine.nameOf(c, b[c.id]), w: 1, kind: 'change' });
  const pa = a.pdu || {}, pb = b.pdu || {};
  if (!eq(pa, pb)) {
    const pn = s => { const p = pduProduct(s); return p ? `${s.pdu.count} × ${p.name}` : (PDU_CLASSES[s.pdu.cls] || {}).name || 'ohne'; };
    out.push({ k: 'pdu', label: 'Stromverteilung', from: pn(a), to: pn(b), w: 1.5, kind: 'change' });
  }
  const da = a.devices.filter(d => !DEVICES[d.type].system).length, db = b.devices.filter(d => !DEVICES[d.type].system).length;
  if (db < da) out.push({ k: 'devices', label: 'Geräte', from: `${da}`, to: `${db}`, w: 1.5 * (da - db), kind: 'remove', text: `${plural(da - db, 'Gerät passt', 'Geräte passen')} nicht mehr und ${da - db === 1 ? 'wird' : 'werden'} entfernt` });
  for (const id of Object.keys(a.accessories || {})) if (!(b.accessories || {})[id]) { const p = productById(id); out.push({ k: 'acc:' + id, label: 'Zubehör', from: p ? p.name : id, to: 'entfällt', w: 0.8, kind: 'remove' }); }
  for (const id of Object.keys(b.accessories || {})) if (!(a.accessories || {})[id]) { const p = productById(id); out.push({ k: 'acc:' + id, label: 'Zubehör', from: '–', to: p ? p.name : id, w: 0.3, kind: 'add' }); }
  return out;
}

/* ---------- Machbarkeit ----------
   Eine Auswahl gilt nur als passend, wenn sie keinen NEUEN Fehler im Prüfbericht erzeugt (Einbautiefe, Strom,
   Traglast, Steckplätze …). Überfüllte oder überlastete Schränke entstehen so gar nicht erst: Der Dialog zeigt
   stattdessen die nötige Alternative (z. B. größere Tiefe, stärkere PDU) oder „so nicht lieferbar“. */
function newErrors(cur, next) {
  const before = new Set((cur === App.state && App.report ? App.report : checkReport(cur)).items.filter(i => i.level === 'err').map(i => i.title));
  return checkReport(next).items.filter(i => i.level === 'err' && !before.has(i.title));
}
const Feas = (() => {
  let memo = new Map(), memoFor = '';
  // Bleibt die gewünschte Auswahl nach dem Regelwerk erhalten? (PDU: Klasse/Anzahl, Artikel nur falls vorgegeben; Sensoren frei)
  const keeps = (n, patch) => Object.keys(patch).every(k => k === 'pdu' ? (n.pdu.cls === patch.pdu.cls && n.pdu.count === patch.pdu.count && (!patch.pdu.id || n.pdu.id === patch.pdu.id)) : k === 'sensors' ? true : eq(n[k], patch[k]));
  const cost = changes => changes.reduce((a, c) => a + (c.w || 1), 0);
  const fine = (n, patch) => keeps(n, patch) && !newErrors(App.state, n).length;
  function evalPatch(patch) {
    const cur = App.state, sk = JSON.stringify(cur);
    if (sk !== memoFor) { memo = new Map(); memoFor = sk; }
    const pk = JSON.stringify(patch); if (memo.has(pk)) return memo.get(pk);
    const n = normalize(Object.assign(clone(cur), clone(patch)));
    let res;
    if (!fine(n, patch)) res = { st: 'conflict' };
    else {
      const ch = stateDiff(cur, n).filter(c => !(c.k in patch) && !(c.k === 'pdu' && 'pdu' in patch));
      const nb = bom(n);   // Preisdifferenz nur, wenn beide Konfigurationen vollständig öffentlich bepreist sind
      res = { st: ch.length ? 'adjust' : 'ok', state: n, changes: ch, delta: nb.complete && App.bom.complete ? nb.netAfter - App.bom.netAfter : null };
    }
    memo.set(pk, res); return res;
  }
  // Mögliche Einzeländerungen: Katalogwerte je Merkmal sowie Entfernen von Zubehör/Geräten, die Anforderungen auslösen
  // Werte je Merkmal, die es für das Grundmodell gibt (Maße aus der Bestelltabelle)
  function values(s, patch) {
    const t = Object.assign(clone(s), patch.model ? { model: patch.model } : {}), S = SERIES[MODELS[t.model].series], nt = S.id === 'nt';
    const pv = nt ? null : portfolioValues(t);
    return {
      width: nt ? null : pv.widths, he: nt ? (S.variants[t.ntVariant]?.hes || S.hes) : pv.hes, depth: nt ? S.variants[t.ntVariant]?.depths || null : pv.depths,
      doorStyle: nt ? null : ['single', 'double'], compartments: t.model === 'is1colo' ? [2, 3] : null,
      roof: t.model === 'is1server' ? ['entry', 'closed', 'closedRaised'] : null, base: baseOptions(t), cooling: coolingOptions(t),
      sides: S.bayable ? ['closed', 'bay', 'none'] : null, racksPerRow: S.bayable ? [1, 2, 3, 4] : null, rows: S.bayable ? [1, 2] : null,
      containment: ['is1server', 'is1colo'].includes(t.model) ? ['none', 'cold', 'hot'] : null, lock: ['std', 'cyl'], planes: t.model === 'px' ? [1, 2] : null,
    };
  }
  // Merkmale, die für eine Auswahl typischerweise angepasst werden müssen (werden zuerst kombiniert)
  const REL = { containment: ['rows', 'racksPerRow', 'depth', 'sides'], aisleDoor: ['containment', 'rows', 'racksPerRow', 'depth'], cooling: ['width', 'depth', 'he', 'doorFront', 'doorRear', 'roof', 'compartments', 'rows', 'racksPerRow'], doorStyle: ['width', 'he'], compartments: ['he', 'depth', 'width'], roof: ['cooling'], base: ['cooling', 'racksPerRow'], sides: ['racksPerRow'], frontSpace: ['depth'], planes: ['doorRear'], doorFront: ['cooling'], doorRear: ['cooling'], width: ['cooling', 'compartments', 'doorStyle'], depth: ['cooling', 'containment', 'compartments'], he: ['cooling', 'compartments', 'doorStyle'] };
  function candidates(s, patch) {
    const C = values(s, patch);
    const rel = new Set(Object.keys(patch).flatMap(k => REL[k] || []));
    const out = [];
    for (const [k, vals] of Object.entries(C)) { if (!vals || k in patch) continue; for (const v of vals) if (!eq(v, s[k])) out.push({ k, apply: st => { st[k] = v; } }); }
    if (!('accessories' in patch)) for (const id of Object.keys(s.accessories || {})) out.push({ k: 'acc:' + id, apply: st => { st.accessories = { ...st.accessories }; delete st.accessories[id]; } });
    if (!('devices' in patch)) for (const t of new Set(s.devices.map(d => d.type))) if (DEVICES[t] && !DEVICES[t].system && (DEVICES[t].minFront || DEVICES[t].d > 600)) out.push({ k: 'dev:' + t, apply: st => { st.devices = st.devices.filter(d => d.type !== t); } });
    // relevante Merkmale zuerst, danach nach Gewicht (günstige Änderungen vorn)
    const wOf = k => (FIELDS.find(f => f[0] === k) || [0, 0, 0, 1])[3];
    out.sort((a, b) => (rel.has(b.k) - rel.has(a.k)) || (wOf(a.k) - wOf(b.k)));
    out.rel = out.filter(o => rel.has(o.k)).length;
    return out;
  }
  // Suche der günstigsten kompatiblen Konfiguration: eine, zwei, drei zusätzliche Änderungen (mit Zeitbudget)
  async function solve(patch, onStep) {
    const cur = App.state, base = Object.assign(clone(cur), clone(patch)), deadline = performance.now() + 1600;
    const tryOps = ops => { const st = clone(base); for (const o of ops) o.apply(st); const n = normalize(st); return fine(n, patch) ? n : null; };
    let best = null;
    const consider = n => { const c = cost(stateDiff(cur, n).filter(x => !(x.k in patch))); if (!best || c < best.c) best = { n, c }; };
    const direct = tryOps([]); if (direct) return direct;
    const C = candidates(cur, patch);
    for (const o of C) { const n = tryOps([o]); if (n) consider(n); }
    if (best) return best.n;
    let ops = 0;
    for (let i = 0; i < C.length && performance.now() < deadline; i++) for (let j = i + 1; j < C.length; j++) {
      if (C[i].k === C[j].k) continue;
      const n = tryOps([C[i], C[j]]); if (n) consider(n);
      if (++ops % 600 === 0) { onStep && onStep(); await yieldTask(); }
    }
    if (best) return best.n;
    const R = Math.max(C.rel || 0, 4);
    for (let i = 0; i < R; i++) for (let j = i + 1; j < R; j++) for (let l = j + 1; l < R; l++) {
      if (C[i].k === C[j].k || C[i].k === C[l].k || C[j].k === C[l].k) continue;
      const n = tryOps([C[i], C[j], C[l]]); if (n) consider(n);
      if (++ops % 1200 === 0) { onStep && onStep(); await yieldTask(); }
    }
    if (best) return best.n;
    for (let i = 0; i < C.length && performance.now() < deadline + 1400; i++) for (let j = i + 1; j < C.length; j++) for (let l = j + 1; l < C.length; l++) {
      if (C[i].k === C[j].k || C[i].k === C[l].k || C[j].k === C[l].k) continue;
      const n = tryOps([C[i], C[j], C[l]]); if (n) consider(n);
      if (++ops % 1200 === 0) { onStep && onStep(); await yieldTask(); if (performance.now() > deadline + 1400) break; }
    }
    if (best) return best.n;
    // Letzte Stufe: Wechsel des Grundmodells (z. B. e-lock Wired nur IS-1) – nur bei echten Regelkonflikten; scheitert die
    // Auswahl nur an der Prüfung (z. B. zu geringe Tiefe für die Geräte), wäre ein anderer Schranktyp keine sinnvolle Antwort
    if (!('model' in patch) && !keeps(normalize(clone(base)), patch)) for (const id of productList().map(p => p.id)) {
      if (id === cur.product) continue;
      const n = normalize(Object.assign(modelFrom(clone(cur), id), clone(patch)));
      if (fine(n, patch)) consider(n);
    }
    return best ? best.n : null;
  }
  // Alternativen je geändertem Merkmal (Porsche: „Erforderliche Auswahl – bitte wählen Sie zwischen möglichen Ausstattungen“)
  function alternatives(patch, next) {
    const cur = App.state, C = values(cur, patch), out = [];
    for (const c of stateDiff(cur, next)) {
      if (c.k in patch || !C[c.k] || c.kind !== 'change') continue;
      const opts = [];
      for (const v of C[c.k]) { const n = eq(next[c.k], v) ? next : normalize(Object.assign(clone(next), { [c.k]: v })); if (fine(n, patch) && eq(n[c.k], v) && !eq(cur[c.k], v)) opts.push({ v, n }); }
      if (opts.length > 1) out.push({ k: c.k, label: c.label, fmt: (FIELDS.find(f => f[0] === c.k) || [])[2] || String, opts });
    }
    return out;
  }
  return { eval: evalPatch, solve, keeps, alternatives, values };
})();

/* ---------- Auswahl anwenden (mit Machbarkeitsdialog) ---------- */
/* Änderungen außerhalb der Optionslisten (Gerät einbauen, Modell wechseln): erzeugt die Änderung neue Fehler,
   werden die Lösungen aus dem Prüfbericht angeboten („Tiefe 1.200 mm wählen“, stärkere PDU …). Gibt es keine,
   bleibt alles, wie es ist – nie ein überlasteter Schrank ohne Rückfrage. */
function guardedSet(fn, label, { done = null, fit } = {}) {
  const cur = App.state, next = normalize(fn(clone(cur))), errs = newErrors(cur, next);
  if (!errs.length) { set(fn, fit === undefined ? {} : { fit }); done && done(); return true; }
  let fixed = next; const steps = [];
  for (let i = 0; i < 3; i++) {
    const open = newErrors(cur, fixed), fx = open.map(e => e.fix).filter(f => f && f.patch);
    if (!open.length || !fx.length) break;
    fixed = normalize(Object.assign(clone(fixed), ...fx.map(f => clone(f.patch))));
    for (const f of fx) if (!steps.includes(f.label)) steps.push(f.label);
  }
  const solved = !newErrors(cur, fixed).length;
  App.guardApply = solved ? () => { set(() => clone(fixed), { fit: true }); done && done(); } : null;
  const card = (t, sub, body) => `<section class="fcard"><div class="fcard-h"><div><b>${t}</b><span>${sub}</span></div></div>${body}</section>`;
  const val = e => (e.value != null && e.limit != null ? `${fmtNum(e.value, e.unit === 'kW' ? 2 : 0)} / ${fmtNum(e.limit, e.unit === 'kW' ? 2 : 0)} ${e.unit}` : '');
  openFly(`<button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button>
    <div class="fly-b">
      <h2>${solved ? 'Dafür wird Ihr Schrank angepasst.' : 'So passt es nicht.'}</h2>
      <p class="sub">${esc(label)} ${solved ? 'ist möglich, wenn Sie folgende Anpassung übernehmen.' : 'lässt sich mit dieser Konfiguration nicht umsetzen.'}</p>
      ${card('Was nicht passt', 'Ergebnis der automatischen Prüfung', errs.map(e => `<div class="frow"><span><span class="lab">${esc(e.title)}</span>${esc(e.detail)}</span><span class="pr num">${esc(val(e))}</span></div>`).join(''))}
      ${solved ? card('Unser Vorschlag', 'Damit bleibt die Konfiguration lieferbar und geprüft.', steps.map(l => `<div class="frow"><span>${icon('check', 's')} ${esc(l)}</span><span></span></div>`).join('')) : '<p class="sub">Für Sonderlösungen (z. B. tiefere Schränke, Leistungen über 22 kW) berät Sie unser Team gern.</p>'}
    </div>
    <div class="fly-f">${solved ? '<button class="btn primary" data-act="guardApply">Anpassen und übernehmen</button>' : '<button class="btn primary" data-act="request">Beratung anfragen</button>'}<button class="btn grey" data-act="close">Abbrechen</button><span class="grow"></span></div>`);
  return false;
}
function openFly(html) { closeOverlays(true); const f = $('#feasFly'); f.innerHTML = html; $('#scrim').classList.add('on'); lockScroll(true); f.classList.add('on'); const b = f.querySelector('.btn.primary, .xbtn'); b && b.focus({ preventScroll: true }); }
async function trySet(patch, label) {
  const r = Feas.eval(patch);
  if (r.st === 'ok') { set(patch); return; }
  if (r.st === 'adjust') { openFeas(patch, r.state, label); return; }
  // Konflikt: kompatible Konfiguration suchen
  openFly(`<button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button><div class="fly-b"><h2>Ihre Konfiguration wird angepasst.</h2><p class="sub">Kompatible Ausstattung für „${esc(label || '')}“ wird gesucht …</p><div class="feas-wait"><i></i><i></i><i></i></div></div>`);
  const n = await Feas.solve(patch);
  if (!$('#feasFly').classList.contains('on')) return;
  openFeas(patch, n, label);
}
// Bild und Info-Schlüssel einer gewählten Option (für „Ihre Auswahl“)
function patchVisual(patch) {
  const k = Object.keys(patch)[0], v = patch[k];
  if (typeof v !== 'object' && ['doorFront', 'doorRear', 'roof', 'base', 'cooling', 'lock', 'ntVariant'].includes(k)) return { img: optImg(k, v), info: `${k}:${v}` };
  if (k === 'model') return { img: modelImg(v), info: `model:${v}`, cut: true };
  if (k === 'color') return { swatch: COLORS[v].hex, info: `color:${v}` };
  return {};
}
function openFeas(patch, next, label) {
  const cur = App.state, reason = optionReason(cur, patch) || '', f = priceFactor();
  App.feasCtx = { patch, label };
  if (!next) {
    // Warum nicht? Regeltext oder – bei Überlastung, zu geringer Tiefe … – das Ergebnis der Prüfung
    const why = reason ? '' : newErrors(cur, normalize(Object.assign(clone(cur), clone(patch)))).map(e => `<div class="fly-rule">${icon('warn', 's')}<div><b>${esc(e.title)}</b><br>${esc(e.detail)}</div></div>`).join('');
    openFly(`<button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button><div class="fly-b"><h2>In dieser Form nicht lieferbar.</h2><p class="sub">${esc(label || 'Diese Auswahl')} passt nicht zu Ihrer übrigen Konfiguration.</p>${reason ? `<div class="fly-rule">${icon('info', 's')}<div><b>Regel</b><br>${esc(reason)}</div></div>` : why}<p class="sub">Als Projektschrank ist vieles möglich – das SCHÄFER-Beratungsteam prüft Sonderwünsche individuell.</p></div>
      <div class="fly-f"><button class="btn primary" data-act="request">Beratung anfragen</button><button class="btn grey" data-act="close">Auswahl verwerfen</button><span class="grow"></span></div>`);
    return;
  }
  App.feasNext = next;
  const alts = Feas.alternatives(patch, next), altKeys = new Set(alts.map(a => a.k));
  const changes = stateDiff(cur, next).filter(c => !(c.k in patch) && !(c.k === 'pdu' && 'pdu' in patch) && !altKeys.has(c.k));
  const adds = changes.filter(c => c.kind === 'add'), rems = changes.filter(c => c.kind === 'remove'), chg = changes.filter(c => c.kind === 'change');
  // Preise nur, wo sie öffentlich bekannt sind (beide Seiten vollständig bepreist) – sonst keine Angabe statt „ohne Aufpreis“
  const money = v => (v == null ? '' : fmtDelta(v));
  const accPrice = c => { const id = c.k.startsWith('acc:') ? c.k.slice(4) : null, pr = id ? priceOf(id) : null; return pr == null ? null : pr * ((c.kind === 'remove' ? cur : next).accessories[id] || 1) * f; };
  const nb = bom(next), known = (x, y) => x.complete && y.complete, delta = known(nb, App.bom) ? (nb.netAfter - App.bom.netAfter) * f : null;
  const vis = patchVisual(patch);
  // Preis der gewählten Ausstattung selbst: in der angepassten Konfiguration mit und ohne diese Auswahl
  const selDelta = (() => { const back = {}; for (const k of Object.keys(patch)) back[k] = clone(cur[k]); const n0 = normalize(Object.assign(clone(next), back)), b0 = bom(n0); return known(nb, b0) ? (nb.netAfter - b0.netAfter) * f : null; })();
  const sumAcc = list => { const v = list.map(accPrice); return v.every(x => x != null) ? v.reduce((a, x) => a + x, 0) : null; };
  const card = (t, sub, chip, body) => `<section class="fcard"><div class="fcard-h"><div><b>${t}</b><span>${sub}</span></div>${chip != null ? `<span class="fchip num">${chip}</span>` : ''}</div>${body}</section>`;
  openFly(`<button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button>
    <div class="fly-b">
      <h2>Ihre Konfiguration wird angepasst.</h2>
      <p class="sub">Die gewählte Ausstattung erfordert eine Anpassung Ihrer bestehenden Konfiguration.</p>
      <h3 class="fly-h">Ihre Auswahl</h3>
      <div class="fly-sel"${vis.img || vis.swatch ? '' : ' style="grid-template-columns:minmax(0,1fr)"'}>${vis.img || vis.swatch ? `<span class="im">` : '<span hidden>'}${vis.img ? `<img src="${vis.img}" alt="" onerror="this.remove()" ${vis.cut ? 'style="object-fit:contain"' : ''}>` : vis.swatch ? `<span style="display:block;width:100%;height:100%;background:${vis.swatch}"></span>` : ''}</span><div><div class="t">${esc(label || 'Ihre Auswahl')}${vis.info ? `<button class="ib" data-info="${esc(vis.info)}" aria-label="Mehr Informationen">${icon('info', 's')}</button>` : ''}</div><div class="p num">${selDelta == null ? 'Preis auf Anfrage' : selDelta ? money(selDelta) : 'ohne Aufpreis'}</div>${reason ? `<p class="sub" style="margin:8px 0 0">${esc(reason)}</p>` : ''}</div></div>
      ${alts.length ? card('Erforderliche Auswahl', 'Bitte wählen Sie zwischen möglichen Ausstattungen:', null, alts.map((g, gi) => `<div class="fsub">${esc(g.label)}</div>${g.opts.map((o, oi) => { const on = eq(next[g.k], o.v), ob = bom(o.n), d = known(ob, App.bom) ? (ob.netAfter - App.bom.netAfter) * f : null; return `<div class="frow pick ${on ? 'on' : ''}" role="radio" aria-checked="${on}" tabindex="0" data-act="feasPick" data-arg="${gi}|${oi}"><span class="rw-c"></span><span>${esc(g.fmt(o.v))}</span><span class="pr num">${money(d)}</span></div>`; }).join('')}`).join('')) : ''}
      ${chg.length ? card('Angepasst', 'Diese Ausstattungen werden passend geändert.', null, chg.map(c => `<div class="frow"><span><span class="lab">${esc(c.label)}</span>${c.text ? esc(c.text) : `<s>${esc(c.from)}</s> ${esc(c.to)}`}</span><span></span></div>`).join('')) : ''}
      ${adds.length ? card('Neu hinzugefügt', 'Diese Ausstattungen werden zusätzlich hinzugefügt.', sumAcc(adds) != null ? money(sumAcc(adds)) : null, adds.map(c => `<div class="frow"><span>${esc(c.to)}</span><span class="pr num">${accPrice(c) != null ? fmtPrice(accPrice(c)) : ''}</span></div>`).join('')) : ''}
      ${rems.length ? card('Entfernt', 'Diese Ausstattungen sind nicht mit Ihrer Auswahl kombinierbar und werden entfernt.', sumAcc(rems) != null ? money(-sumAcc(rems)) : null, rems.map(c => `<div class="frow"><span>${c.text ? esc(c.text) : esc(c.from)}</span><span class="pr num">${accPrice(c) != null ? fmtPrice(accPrice(c)) : ''}</span></div>`).join('')) : ''}
    </div>
    <div class="fly-f"><button class="btn primary" data-act="feasApply">Änderungen übernehmen</button><button class="btn grey" data-act="close">Auswahl verwerfen</button><span class="grow"></span>${delta != null ? `<div class="pc"><small>Preisänderung</small><b class="num">${money(delta)}</b></div>` : ''}</div>`);
  App.feasAlts = alts;
}

/* ---------- Bausteine: Kacheln, Zeilen, Gruppen ---------- */
// Bild einer Option (fotorealistisch vorberechnet, je Baureihe und Farbe)
const optImg = (key, value) => { const s = App.state; return `/rack/assets/options/${s.series === 'is1ip54' ? 'is1' : s.series}/${s.color}/${key}-${value}.webp`; };
function priceTag(r, checked) {
  if (checked) return '<span class="pr on">Ausgewählt</span>';
  if (r.st === 'conflict') return '<span class="pr off">Erfordert Änderungen</span>';
  if (r.delta == null) return r.st === 'adjust' ? '<span class="pr adj">mit Anpassung</span>' : '<span class="pr"></span>';
  const d = Math.round(r.delta * priceFactor() * 100) / 100;
  return `<span class="pr${r.st === 'adjust' ? ' adj' : ''}">${d === 0 ? 'ohne Aufpreis' : fmtDelta(d)}</span>`;
}
function feasAttr(patch, label, checked) {
  const r = checked ? { st: 'ok', delta: 0 } : Feas.eval(patch);
  return { r, attrs: `data-set="${attr(patch)}" data-label="${esc(label)}" data-feas="${r.st}" aria-checked="${!!checked}" tabindex="0"` };
}
/* Echte Daten (ANTEROS): nur Auswahlen anbieten, deren Artikel ANTEROS für diesen Schrank führt (anterosOption).
   Bleibt nur die gewählte Möglichkeit übrig, gibt es nichts zu wählen – die Gruppe entfällt (leerer Inhalt → grp() liefert ''). */
function echtFiltern(items, ist = it => it.checked) {
  const s = App.state;
  if (!s || !nurAnteros(s)) return items;
  // „Angereiht“ setzt zwei Schränke voraus – geprüft wird der Anreihsatz bei mindestens zwei Schränken je Reihe
  const pruef = p => (p && p.sides === 'bay' ? { ...p, racksPerRow: Math.max(2, s.racksPerRow) } : p);
  const out = items.filter(it => ist(it) || anterosOption(s, pruef(it.patch)));
  return out.length === 1 && ist(out[0]) ? [] : out;
}
// Optionskarte mit Bild (zwei Spalten): (i) oben links auf dem Bild, Name, Preis, Auswahlfeld unten links
function tiles(items, cls = '', { multi = false } = {}) {
  items = echtFiltern(items); if (!items.length) return '';
  return `<div class="tiles ${cls}">${items.map(it => {
    const { r, attrs } = feasAttr(it.patch, it.t, it.checked);
    return `<div class="tl ${it.checked ? 'on' : ''} ${r.st}" role="${multi ? 'checkbox' : 'radio'}" ${attrs}>
      <span class="tl-img">${it.img ? `<img src="${it.img}" alt="" loading="lazy" onerror="this.parentNode.classList.add('none');this.remove()">` : ''}</span>
      ${it.info ? `<button class="ib" data-info="${esc(it.info)}" aria-label="Mehr Informationen über ${esc(String(it.t).replace(/<[^>]+>/g, ''))}">${icon('info', 's')}</button>` : ''}
      <span class="tl-b"><span class="tl-t">${it.t}</span>${it.d ? `<span class="tl-d">${it.d}</span>` : ''}${priceTag(r, it.checked)}</span>
      <span class="tl-ck">${icon('check', 's')}</span></div>`;
  }).join('')}</div>`;
}
// Ausstattungszeile (Porsche-Liste: Auswahlfeld · Name · Info · Preis)
function rows(items, { multi = false } = {}) {
  items = echtFiltern(items); if (!items.length) return '';
  return `<div class="rws">${items.map(it => {
    const { r, attrs } = feasAttr(it.patch, it.t, it.checked);
    return `<div class="rw ${it.checked ? 'on' : ''} ${r.st}${multi ? ' multi' : ''}${it.img ? '' : ' noimg'}" role="${multi ? 'checkbox' : 'radio'}" ${attrs}>
      <span class="rw-c"></span>${it.img ? `<span class="rw-img"><img src="${it.img}" alt="" loading="lazy" onerror="this.parentNode.remove()"></span>` : ''}
      <span class="rw-b"><span class="rw-t">${it.t}</span>${it.d ? `<span class="rw-d">${it.d}</span>` : ''}</span>
      ${it.info ? `<button class="ib" data-info="${esc(it.info)}" aria-label="Mehr Informationen über ${esc(it.t)}">${icon('info', 's')}</button>` : '<span></span>'}
      ${it.price !== undefined ? `<span class="pr">${it.price}</span>` : priceTag(r, it.checked)}</div>`;
  }).join('')}</div>`;
}
// Maßwahl als Chips (ausgegraut = erfordert Änderungen, trotzdem wählbar)
function chips(items) {
  items = echtFiltern(items, it => it.on); if (!items.length) return '';
  return `<div class="chs">${items.map(it => { const { r, attrs } = feasAttr(it.patch, it.label || it.t, it.on); return `<div class="chp ${it.on ? 'on' : ''} ${r.st}" role="radio" ${attrs} title="${r.st === 'conflict' ? 'Erfordert Änderungen – anklicken für Details' : r.st === 'adjust' ? 'Passt mit automatischer Anpassung' : ''}">${it.t}${it.s ? `<small>${it.s}</small>` : ''}</div>`; }).join('')}</div>`;
}
// Maßwahl als einrastender Schieberegler (viele Werte in gleichen Schritten, z. B. 19"-Ebene) – wählt über [data-set] wie die Chips
function snap(items, unit = 'mm', label = '') {
  return snapSliderHtml({ unit, label, items: items.map(it => { const { r, attrs } = feasAttr(it.patch, it.label || it.t, it.on); return { t: it.t, on: it.on, st: r.st, attrs }; }) });
}
// „Weitere Optionen“: Fortgeschrittenes und Kennwerte erst auf Wunsch – der erste Blick zeigt nur, was jeder versteht
function more(key, inner, count = 0) {
  if (!inner) return '';
  const k = 'more:' + key, open = !!App.ui.grpClosed && App.ui.grpClosed[k] === false;
  return `<details class="grp grp-more" ${open ? 'open' : ''} data-grp="${esc(k)}"><summary><span class="gt">Weitere Optionen</span>${count ? `<span class="gv">${count}</span>` : ''}<span class="gchev">${icon('down', 's')}</span></summary><div class="gb">${inner}</div></details>`;
}
// Untergruppe (aufklappbar wie bei Porsche)
function grp(title, val, inner, id) {
  if (!inner) return '';
  const key = id || title, closed = App.ui.grpClosed && App.ui.grpClosed[key];
  return `<details class="grp" ${closed ? '' : 'open'} data-grp="${esc(key)}"><summary><span class="gt">${title}</span><span class="gv">${val || ''}</span><span class="gchev">${icon('down', 's')}</span></summary><div class="gb">${inner}</div></details>`;
}

/* ---------- Info-Panel ---------- */
// Beschreibungen nach Katalog IT-Rack 05/2024, IT-Cooling 03/2024, IT-Monitoring/-Security und Produktseiten
const DESC = {
  'model:is1server': 'Serverrack IS-1 für Serverraum und Rechenzentrum: Front- und Rücktür passiv belüftet (Wabenlochung, 81 % freier Querschnitt), Dach zweiteilig mit Kabeleinführung und Vorbereitung für bis zu 6 Lüfter, statische Belastbarkeit bis 1.800 kg, Türöffnungswinkel 240° (angereiht 180°).',
  'model:is1network': 'Netzwerkrack IS-1: Sichttür vorne (ESG 3 mm), geschlossene Rücktür, Sockel H 100 passiv belüftet, offener Bodenrahmen und Dach mit Kabeleinführungen. Wahlweise mit zwei Aktivlüftern im Dach.',
  'model:is1colo': 'Colocation-Rack IS-1 für Rechenzentrumsbetreiber: zwei oder drei Abteile, getrennt durch geschlossene Trennböden, je Abteil eigene Front- und Rücktür (passiv belüftet, 2-Punkt-Verriegelung) und eigener Kabelkanal. Serienmäßige seitliche Luftschottung für Einhausungen.',
  'model:is1ip54': 'Schutzschrank IS-1 mit Schutzart IP54 für Industrie und anspruchsvolle Umgebungen: Sichttür vorne, geschlossene Rücktür, Dach einteilig geschlossen, Bodenblech und Sockel H 100 geschlossen.',
  'model:px': 'PX Rack – der standardisierte Netzwerkschrank: komplett zerlegbar, von einer Person montierbar, Türen und Seitenwände innenliegend, statische Belastbarkeit 750 kg, RAL 7035. Als Netzwerkschrank, Netzwerkschrank mit Rückwand oder Serverschrank.',
  'model:nt': 'NT Box für kleinere Netzwerke, Unter- und Etagenverteiler: vormontiert, als Flat-Pack, 3-teilig mit schwenkbarem Mittelteil, als Mini Rack 18 HE oder als Slimline mit geringem Wandaufbau. Belastbarkeit 3 kg je HE (Slimline 5 kg je HE).',
  'doorStyle:double': 'Zweiflügelige Türen mit halbem Schwenkradius – für schmale Gänge. Für zweiteilige Türen ist eine Innenverriegelung als Zubehör erhältlich.',
  'doorStyle:single': 'Einflügelige Tür.',
  'roof:entry': 'Zweiteiliges Dach mit Kabeleinführung hinten (Bürstenleisten), seitliche Kabeleinführung ab 700 mm Breite und Vorbereitung für bis zu 6 Lüfter (bei 600 mm Tiefe 4). Montage und Demontage auch mit eingeführten Kabeln.',
  'roof:closed': 'Einteiliges, geschlossenes Dach (IP54-geeignet).',
  'roof:closedRaised': 'Geschlossenes Dach, mit Distanzbolzen angehoben zur passiven Belüftung – die Schutzart sinkt dabei auf IP10.',
  'base:feet': 'Nivellierfüße Ø 60 mm (M12 × 25 mm) mit Schutzkappen zum Ausgleich von Bodenunebenheiten – Serienausstattung.',
  'base:plinth': 'Sockel H 100 mit abnehmbaren, geschlossenen Blenden – geeignet zur Kabelführung oder Verrohrung unterhalb des Schranks.',
  'base:plinthVent': 'Sockel H 100 mit abnehmbaren, passiv belüfteten Blenden.',
  'base:plinth200': 'Sockel H 200 mit geschlossenen Blenden – mehr Raum für Verrohrung und Kabel unter dem Schrank.',
  'base:plinth200Vent': 'Sockel H 200 mit passiv belüfteten Blenden.',
  'base:castors': 'Kugelgelagerte Lenkrollen anstelle der Stellfüße, zwei mit Totalfeststeller. Bodenfreiheit 100 mm, belastbar bis 300 kg je Rack; nicht in Kombination mit einem Sockel.',
  'base:wall': 'Montageset für Wandbefestigung: 4 Schrauben DIN 571 (5 × 60 mm), Unterlegscheiben, Dübel 6 mm und 4 Wandabstandshalter (13 mm). Eignung der Wand vorab prüfen.',
  'base:rubber': 'Standfüße für die Bodenaufstellung: 4 Gummifüße (Höhe 11 mm) mit Bohrschrauben.',
  'cooling:passive': 'Keine aktive Kühlung im Schrank: Die Abwärme der Geräte wird an den Raum abgegeben und muss von der Raumklimatisierung abgeführt werden.',
  'cooling:roof2': 'Aktivlüfter zur vertikalen Belüftung, montiert im vorbereiteten Dachblech. Ein Modul enthält zwei Lüfter (je 162/195 m³/h bei 50/60 Hz), Module sind kaskadierbar; Netzanschlussleitung separat.',
  'cooling:roof4': 'Zwei Lüftermodule mit insgesamt vier Aktivlüftern im Dach.',
  'cooling:roof6': 'Drei Lüftermodule mit sechs Aktivlüftern – die maximale Bestückung des vorbereiteten Dachs.',
  'cooling:filter': 'Filterlüfter IP54, 148 × 148 mm, 63 m³/h, mit Austrittsfilter – zur Belüftung geschlossener Schränke in staubiger Umgebung.',
  'cooling:filterL': 'Filterlüfter IP54, 250 × 250 mm, 250 m³/h, mit Austrittsfilter – zur Belüftung geschlossener Schränke.',
  'cooling:ntFan': 'Flanschplatte mit zwei Aktivlüftern anstelle der Bürstenleiste (je 50/60 m³/h, 35 dB(A)); nicht für die NT Box Slimline.',
  'cooling:slotIn': 'Slot-InCooler: wird zwischen 19"-Ebene und Seitenwand eingeschoben und kühlt mit Kaltwasser, 10 kW, ohne Verlust an Höheneinheiten oder Aufstellfläche. 105 × 1.710 mm, Tiefe 934–1.134 mm.',
  'cooling:wallCooler': 'WallCooler: Kaltwasser-Kühlgerät seitlich am Rack, 4 kW, 300 × 1.500 × 800 mm, Bedienung und Wartung von vorne. Bei der Kühlung eines einzelnen Racks ist eine Kippschutzkonsole einzuplanen.',
  'cooling:sideCooler': 'SideCooler: 300 mm breites Kühlgerät direkt neben dem Rack. Economy (10/30 kW), Enterprise (30/40 kW), HPC (60 kW) mit Kaltwasser oder DX mit Kältemittel (bis 28 kW).',
  'cooling:backCooler': 'BackCooler: ersetzt die Rücktür und nimmt die Abwärme ohne zusätzliche Ventilatoren über Kaltwasser auf – 19, 23 bzw. 30 kW bei 600, 700 bzw. 800 mm Breite. Optional mit Inside Ventilation-Unit.',
  'lock:std': 'Schwenkhebelgriff mit Profilhalbzylinder 30/10 und Schließung EK333 – Serienausstattung.',
  'lock:cyl': 'Die serienmäßige Schließung lässt sich gegen einen Profilhalbzylinder 30/10 nach DIN 18252 / EN 1303 tauschen – zum Beispiel für die Einbindung in eine vorhandene Schließanlage. Der Zylinder wird bauseits gestellt.',
  'lock:eBasic': 'iQdata e-lock 1150: Freigabe durch Anlegen eines Spannungssignals über die Locking Unit 1150, LED-Signalisierung, Reed-Kontakt zur Fernüberwachung, Notöffnung mit Schlüssel.',
  'lock:eStandalone': 'iQdata e-lock Stand-Alone: batteriebetriebener Schwenkgriff mit RFID-Kartenleser (13,56 MHz), ohne externe Verkabelung, Datenspeicher für 2.000 Ereignisse – gut zur Nachrüstung.',
  'lock:eWired': 'iQdata e-lock Wired: kabelgebundener RFID-Schwenkgriff an der Access Unit Wired, zentrale Verwaltung über die Control Unit und die e-lock Software.',
  'lock:eWireless': 'iQdata e-lock Wireless: RFID-Schwenkgriff mit Funkkommunikation zur Access Unit Wireless – kabellose Montage, bis zu 1.200 Griffe je Control Unit.',
  'rms:rms442': 'iQdata RMS 442: Monitoring-System mit je vier Sensoreingängen und potentialfreien Eingängen sowie zwei Alarmkontakten; im Rack mit Adapterwinkel für 19".',
  'rms:rms842': 'iQdata RMS 842+: acht Sensoreingänge, 4 + 8 potentialfreie Eingänge und zwei Alarmkontakte – für größere Räume und Infrastrukturen.',
  'fire:fire1': 'TITANUS RACK·SENS (1 HE): Ansaugrauchmelder zur Brandfrüherkennung im 19"-Rack, EN 54-20.',
  'fire:fire': 'TITANUS RACK·SENS (2 HE): Brandfrüherkennung mit integrierter Löschung im 19"-Rack.',
};
// Türbeschreibung je Baureihe (IS-1: Wabenlochung 81 %; PX: Rundlochung 64,7 %, innenliegend)
function doorDesc(key, v, s) {
  const px = s.series === 'px';
  return ({
    perf: px ? 'Passiv belüftete Tür (Rundlochung, 64,7 % freier Querschnitt), innenliegend, 1-Punkt-Verriegelung mit Schwenkhebel und Schließung EK333.' : 'Passiv belüftete Tür mit Wabenlochung (Sechskant SW 6, 81 % freier Querschnitt), Schwenkhebelgriff mit Profilhalbzylinder 30/10, Schließung EK333, 4-Punkt-Verriegelung (bei 1.200 mm Höhe 2-Punkt).',
    glass: px ? 'Sichttür mit Einscheibensicherheitsglas 3 mm, innenliegend, 1-Punkt-Verriegelung.' : 'Sichttür mit Einscheibensicherheitsglas 3 mm – Einblick auf Status-LEDs ohne Öffnen.',
    steel: px ? 'Geschlossene Tür aus Stahlblech 0,75 mm, innenliegend.' : 'Geschlossene Tür aus Stahlblech 1,50 mm.',
    backwall: 'Verschraubte, innenliegende Rückwand für die Aufstellung direkt an der Wand.',
  })[v] || '';
}
function infoData(key, value) {
  const s = App.state; let v = value;
  if (key === 'series') key = 'model', v = { is1: 'is1server', is1ip54: 'is1ip54', px: 'px', nt: 'nt' }[value] || 'is1server';
  const d = (key === 'doorFront' || key === 'doorRear') ? doorDesc(key, v, s) : DESC[`${key}:${v}`] || '';
  const spec = [];
  let t = v, sub = '';
  if (key === 'model') { const M = MODELS[v], S = SERIES[M.series], pv = modelValues(v); t = M.name; sub = M.line; spec.push(['Höheneinheiten', pv.hes], ['Breiten', pv.widths], ['Tiefen', pv.depths], ['Schutzart', S.ip], ['Belastbarkeit', S.loadKg ? `${fmtNum(S.loadKg)} kg` : `${S.loadPerHE} kg je HE`], ['Farben', S.colors.map(c => `${COLORS[c].ral} ${COLORS[c].name}`).join(', ')], ['Quelle', M.src]); }
  else if (key === 'doorFront' || key === 'doorRear') { t = `${key === 'doorFront' ? 'Fronttür' : 'Rückseite'}: ${DOORS[v].name}`; sub = DOORS[v].sub; }
  else if (key === 'base') { t = BASES[v].name; sub = BASES[v].sub; spec.push(['Bauhöhe', `${BASES[v].h} mm`]); }
  else if (key === 'cooling') { t = COOLING[v].name; sub = COOLING[v].sub; const nk = normalize(Object.assign(clone(s), { cooling: v })), cap = nk.cooling === v ? coolingCapacityW(nk) : null; if (cap) spec.push(['Kühlleistung je Schrank', `${fmtKW(cap)}${['roof2', 'roof4', 'roof6', 'filter', 'filterL', 'ntFan'].includes(v) ? ' (rechnerisch bei ΔT 10 K)' : ''}`]); if (COOLING[v].art) spec.push(['Artikel-Nr.', COOLING[v].art]); }
  else if (key === 'lock') { t = LOCKS[v].name; sub = LOCKS[v].sub; if (LOCKS[v].art) spec.push(['Artikel-Nr.', LOCKS[v].art]); }
  else if (key === 'rms') { t = RMS_UNITS[v].name; sub = RMS_UNITS[v].sub || ''; if (RMS_UNITS[v].art) spec.push(['Artikel-Nr.', RMS_UNITS[v].art]); }
  else if (key === 'roof') { t = ROOF_NAMES[v]; }
  else if (key === 'fire') { t = FIRE_NAMES[v]; }
  else if (key === 'doorStyle') { t = v === 'double' ? 'Zweiflügelige Türen' : 'Einflügelige Tür'; }
  else if (key === 'color') { t = `${COLORS[v].ral} ${COLORS[v].name}`; sub = 'pulverbeschichtet'; }
  return { t, sub, d, spec, img: key === 'model' ? modelImg(v) : optImg(key, v), cut: key === 'model' };
}
// Passende Galerie-Ansichten je Merkmal (nur wenn die Option in der Konfiguration ist, zeigen sie genau diese Ausführung)
const INFO_VIEWS = { model: ['hero', 'front', 'open'], series: ['hero', 'front', 'open'], doorFront: ['front', 'perf', 'handle'], doorRear: ['rear', 'rearOpen'], doorStyle: ['front'], roof: ['top'], base: ['base', 'side'], cooling: ['top', 'rear', 'open'], lock: ['handle'], color: ['hero', 'side'], rms: ['open'], fire: ['open'] };
const infoMedia = m => m.swatch ? `<span class="is-sw" style="background-color:${m.swatch}"></span>` : `<img src="${m.u}" alt="" onerror="this.remove()">`;
function openInfo(spec) {
  const [key, raw] = spec.split(':'); const value = /^\d+$/.test(raw) && key !== 'color' ? +raw : raw;
  const s = App.state, patch = { [key]: value }, cur = eq(s[key], value);
  const r = cur ? { st: 'ok', delta: 0 } : Feas.eval(patch), info = infoData(key, value);
  const eigen = Anordnung.info(spec); if (eigen) { info.t = eigen.t || info.t; info.d = eigen.d || info.d; }   // eigene Bezeichnung/Beschreibung des Produkts
  const why = r.st === 'conflict' ? optionReason(s, patch) : '';
  // Bilder: fotorealistisches Optionsbild (falls vorhanden), sonst Farbmuster bzw. Freisteller der Baureihe; dazu passende Galerieansichten
  const OPT_IMG = ['doorFront', 'doorRear', 'roof', 'base', 'cooling', 'lock', 'type', 'ntVariant', 'pxType', 'series'];
  const imgs = [];
  if (OPT_IMG.includes(key)) imgs.push({ u: info.img, cut: info.cut });
  if (cur || !imgs.length) for (const v of INFO_VIEWS[key] || ['hero']) { const u = Shell.views.thumbFull(v); if (u) imgs.push({ u, cut: false }); }
  if (key === 'color') imgs.unshift({ swatch: COLORS[value].hex });
  if (!imgs.length) imgs.push({ u: modelImg(s.model), cut: true });
  App.infoImgs = imgs;
  const sh = $('#infoSheet');
  sh.innerHTML = `<button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button>
    <div class="is-gal"><div class="is-main${imgs[0].cut ? ' cut' : ''}" id="isMain">${infoMedia(imgs[0])}</div>${imgs.length > 1 ? `<div class="is-th" role="tablist">${imgs.map((m, i) => `<button role="tab" data-act="infoImg" data-arg="${i}" aria-selected="${i === 0}">${infoMedia(m)}</button>`).join('')}</div>` : ''}</div>
    <div class="is-txt">
      <span class="ipr">${cur ? 'In Ihrer Konfiguration' : priceTag(r, false).replace(/<[^>]+>/g, '')}</span>
      <h2>${esc(info.t)}</h2>${info.sub ? `<p class="isub">${esc(info.sub)}</p>` : ''}
      ${info.d ? `<p class="info-text">${esc(info.d)}</p>` : ''}
      ${r.st === 'adjust' && r.changes ? `<div class="fly-rule">${icon('info', 's')}<div><b>Passt mit Anpassung</b><br>${r.changes.map(c => `${esc(c.label)}: ${esc(c.to)}`).join(' · ')}</div></div>` : ''}
      ${why ? `<div class="fly-rule">${icon('warn', 's')}<div><b>Erfordert Änderungen</b><br>${esc(why)}</div></div>` : ''}
      ${info.spec.length ? `<dl class="kv">${info.spec.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(String(b))}</dd>`).join('')}</dl>` : ''}
      <div class="is-cta">${cur ? `<button class="btn grey" data-act="close">Schließen</button>` : `<button class="btn primary" data-act="infoTake" data-arg="${esc(spec)}">Zur Auswahl hinzufügen</button>`}</div>
    </div>`;
  closeOverlays(true); $('#scrim').classList.add('on'); lockScroll(true); sh.classList.add('on');
}

/* Eigene Merkmale: dieselbe Darstellung und Engine wie Betriebseinrichtungen. */
const renderRackCharacteristic = createCharacteristicRenderer({ getState: () => App.state,
  getEvaluation: () => App.optionEvaluation || { state: {} }, nameOfV: ProductEngine.nameOf,
  esc, grp, stepper, rows, tiles, chips, snap, feasAttr, RAL_COLORS,
  swatchBg(ch, id) { const v = ProductEngine.valueOf(ch, id) || {}; return RAL_COLORS[String(v.ral || id)]?.hex || (/^#[0-9a-f]{6}$/i.test(v.hex || '') ? v.hex : '#C8CBC8'); },
});
function customFeatureView(key, fallback = 'hero') {
  return productOf(App.state)?.definition.characteristics?.find(c => c.id === key)?.view || rackFeatureView(key, fallback, App.state);
}
/* Anordnung des Produkts (definition.anordnung): Reihenfolge, Bezeichnungen, Ausgeblendetes, eigene Hinweise.
   Im Bearbeiten-Modus (76-bearbeiten.js) bleibt Ausgeblendetes sichtbar und ist gekennzeichnet. */
const Anordnung = createAnordnung({
  lesen: () => productOf(App.state)?.definition.anordnung || null,
  bearbeiten: () => Bearbeiten.zeigtAlles(),
  mehrHtml: sec => more(sec, '<!-- -->'),
});
const SEC_TITLE_GRUND = { ...SEC_TITLE };
function syncProductSections() {
  const def = productOf(App.state)?.definition, chars = def?.characteristics || [];
  const groups = [...(def?.groups || [])];
  if (chars.some(c => !groups.some(g => g.id === c.group))) groups.push({ id: 'weitere', name: 'Weitere Ausstattung', ungrouped: true });
  const sections = groups.map(g => ({ id: 'custom-' + g.id, name: g.name, chars: chars.filter(c => g.ungrouped ? !def.groups?.some(x => x.id === c.group) : c.group === g.id) })).filter(g => g.chars.length);
  for (const g of sections) {
    SEC_TITLE_GRUND[g.id] = g.name; SEC_VIEW[g.id] = g.chars[0]?.view || 'hero';
    STEP_RENDER[g.id] = () => g.chars.map(renderRackCharacteristic).join('');
  }
  // Echte Daten (ANTEROS): Modell, Maße & Farbe, Zubehör immer; die übrigen Abschnitte nur, wenn sie eine Auswahl mit
  // ANTEROS-Artikel enthalten (z. B. Sockel, Rollen, Aktivlüfter). Bestückung (Beispielgeräte) entfällt.
  const echt = nurAnteros(App.state);
  const hatAuswahl = id => { try { return /data-set=/.test(STEP_RENDER[id]()); } catch (e) { return false; } };
  const grund = echt ? BASE_ACC.filter(st => ['model', 'size', 'acc'].includes(st.id) || (st.id !== 'fit' && hatAuswahl(st.id))) : BASE_ACC;
  // Eigene Kategorien (z. B. Dach) stehen vor dem Zubehör; die Reihenfolge lässt sich im Bearbeiten-Modus ändern
  const liste = [...grund], vorZub = liste.findIndex(st => st.id === 'acc');
  liste.splice(vorZub < 0 ? liste.length : vorZub, 0, ...sections);
  ACC.splice(0, ACC.length, ...Anordnung.abschnitte(liste));
  for (const g of ACC) SEC_TITLE[g.id] = Anordnung.titel(g.id, SEC_TITLE_GRUND[g.id]);
}
