/* =====================================================================
   Teil 3 – Oberfläche, Belegungsplaner, Export
   ===================================================================== */
const I = (() => {
  const p = {
    cube: '<path d="M12 2.5l8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3z"/><path d="M12 21.5V12M20.5 7.3L12 12 3.5 7.3"/>',
    front: '<rect x="6" y="2.5" width="12" height="19" rx="1.5"/><path d="M9 7h6M9 11h6M9 15h6"/>',
    side: '<path d="M4 5l9-2.5v19L4 19z"/><path d="M13 2.5L20 5v14l-7 2.5"/>',
    rear: '<rect x="6" y="2.5" width="12" height="19" rx="1.5"/><path d="M10 6v12M14 6v12"/>',
    top: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M9 3.5v17"/>',
    door: '<path d="M3 21h18"/><path d="M6 21V3h7"/><path d="M13 3l6 2.5v16L13 19z"/><path d="M15 12.5v.5"/>',
    doorRear: '<path d="M3 21h18"/><path d="M18 21V3h-7"/><path d="M11 3L5 5.5v16l6-2.5z"/><path d="M9 12.5v.5"/>',
    walls: '<path d="M12 3l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4"/><path d="M4 17l8 4 8-4"/>',
    ruler: '<path d="M3 16.5L16.5 3 21 7.5 7.5 21z"/><path d="M7.5 12l2 2M10.5 9l2 2M13.5 6l2 2"/>',
    moon: '<path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.5 6.5 0 0 0 10 10z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    dc: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="9.5" y="4" width="5" height="16" rx="1"/><rect x="16" y="4" width="5" height="16" rx="1"/><path d="M4.5 8h2M11 8h2M17.5 8h2"/>',
    rotate: '<path d="M20.5 12a8.5 8.5 0 1 1-2.8-6.3L20.5 8"/><path d="M20.5 3v5h-5"/>',
    camera: '<path d="M3.5 8h3.5l2-3h6l2 3h3.5v11.5h-17z"/><circle cx="12" cy="13" r="3.5"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    link: '<path d="M10 13.5a4.5 4.5 0 0 0 6.8.5l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.6 1.6"/><path d="M14 10.5a4.5 4.5 0 0 0-6.8-.5l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.6-1.6"/>',
    file: '<path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h4.5"/>',
    send: '<path d="M21.5 2.5L11 13"/><path d="M21.5 2.5l-6.5 19-4-8.5-8.5-4z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9"/>',
    alert: '<path d="M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 17v.5"/>',
    err: '<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    trash: '<path d="M4 6.5h16M9.5 6.5V4h5v2.5M6.5 6.5l1 13.5h9l1-13.5"/>',
    chev: '<path d="M6 9l6 6 6-6"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5"/>',
    wand: '<path d="M15 4V2M15 10V8M11 6H9M21 6h-2M18.5 2.5L17 4M13 8l-1.5 1.5M3 21l9-9"/>',
    fill: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M4 8h16M4 13h16M4 18h16"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    download: '<path d="M12 3.5v12M7 11l5 5 5-5M4 20.5h16"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.5M3.5 12h.5M3.5 18h.5"/>',
    wall: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M7 9h10M7 12h6M2 20h20"/>',
    server: '<rect x="4" y="3" width="16" height="7" rx="1.5"/><rect x="4" y="14" width="16" height="7" rx="1.5"/><path d="M7.5 6.5h.5M7.5 17.5h.5"/>',
    grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="1"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1"/>',
    split: '<rect x="5" y="2.5" width="14" height="19" rx="1.5"/><path d="M5 12h14M15.5 7v.5M15.5 16.5v.5"/>',
    shield: '<path d="M12 21.5s8-3.5 8-10V5l-8-3-8 3v6.5c0 6.5 8 10 8 10z"/>',
    bolt: '<path d="M13 2.5L4 14h7l-1 7.5L19 10h-7z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>',
  };
  const f = (name, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${p[name]}</svg>`;
  return f;
})();

/* ---------- Zustand, Verlauf ---------- */
const $ = sel => document.querySelector(sel);
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let state;
{
  const m = location.hash.match(/c=([\w-]+)/);
  const dec = m && decodeState(m[1]);
  state = normalize(dec || DEFAULT_STATE);
}
const hist = { past: [], future: [] };
const ui = { open: 'series', selected: null, insertAt: null, drag: null, visited: new Set(['series']), view: 'overview' };

function setPath(o, path, v) {
  const ks = path.split('.'); let t = o;
  for (let i = 0; i < ks.length - 1; i++) { t[ks[i]] = t[ks[i]] ? { ...t[ks[i]] } : {}; t = t[ks[i]]; }
  t[ks[ks.length - 1]] = v;
}
function withPatch(s, patch) {
  const n = clone(s);
  if (typeof patch === 'function') patch(n);
  else for (const k in patch) {
    if (k.includes('.')) setPath(n, k, patch[k]);
    else n[k] = (patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k])) ? { ...(n[k] || {}), ...patch[k] } : patch[k];
  }
  return n;
}
function commit(patch, { refit = false, quiet = false } = {}) {
  const next = normalize(withPatch(state, patch));
  if (JSON.stringify(next) === JSON.stringify(state)) return;
  hist.past.push(state); if (hist.past.length > 80) hist.past.shift();
  hist.future = [];
  state = next;
  if (ui.selected && !state.devices.some(d => d.id === ui.selected)) ui.selected = null;
  renderAll({ refit });
}
function undo() { if (!hist.past.length) return; hist.future.push(state); state = hist.past.pop(); renderAll(); toast('Rückgängig'); }
function redo() { if (!hist.future.length) return; hist.past.push(state); state = hist.future.pop(); renderAll(); toast('Wiederhergestellt'); }

let hashTimer;
function syncHash() {
  if (ui.view !== 'config') return;
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => { try { history.replaceState(null, '', '#c=' + encodeState(state)); } catch (e) {} }, 250);
}

/* ---------- Render-Helfer ---------- */
const dimsTxt = s => `${fmtNum(s.width)} × ${fmtNum(rackHeightMm(s))} × ${fmtNum(s.depth)} mm`;
const dimsShort = s => `${fmtNum(s.width)} × ${fmtNum(rackHeightMm(s))} × ${fmtNum(s.depth)}`;
function priceDelta(patch) {
  const cur = bom(state).netAfter;
  const nxt = bom(normalize(withPatch(state, patch)));
  if (nxt.onRequest && !bom(state).onRequest) return { txt: 'auf Anfrage', cls: '' };
  const d = Math.round(nxt.netAfter - cur);
  if (d === 0) return { txt: 'inklusive', cls: 'inc' };
  return { txt: (d > 0 ? '+ ' : '− ') + fmtEUR(Math.abs(d)), cls: '' };
}
function optTile({ k, v, on, disabled, title, sub, price = true, extra = '', cls = '' }) {
  const pd = price && !on && !disabled ? priceDelta({ [k]: v }) : null;
  return `<button class="opt ${cls} ${on ? 'on' : ''}" ${disabled ? 'disabled aria-disabled="true"' : ''} role="radio" aria-checked="${on}" data-act="set" data-k="${k}" data-v='${esc(JSON.stringify(v))}' data-key="${k}:${esc(JSON.stringify(v))}">
    <span class="tick"></span><span class="opt-t">${title}</span>${sub ? `<span class="opt-s">${sub}</span>` : ''}${extra}
    ${pd ? `<span class="opt-p ${pd.cls}">${pd.txt}</span>` : (on && price ? '<span class="opt-p inc">gewählt</span>' : '')}</button>`;
}
function seg(k, values, cur, label = v => v, sub = null, allowed = null) {
  return `<div class="seg" role="radiogroup">${values.map(v => `<button class="${v === cur ? 'on' : ''}" ${allowed && !allowed.includes(v) ? 'disabled' : ''} role="radio" aria-checked="${v === cur}" data-act="set" data-k="${k}" data-v='${esc(JSON.stringify(v))}' data-key="${k}:${v}">${label(v)}${sub ? `<small>${sub(v)}</small>` : ''}</button>`).join('')}</div>`;
}
function stepper(act, val, { min = 0, max = 99, arg = '', label = '' } = {}) {
  return `<div class="stepper" aria-label="${label}"><button data-act="${act}" data-arg="${arg}" data-d="-1" ${val <= min ? 'disabled' : ''} aria-label="weniger" data-key="${act}${arg}-">${I('minus')}</button><output class="num">${val}</output><button data-act="${act}" data-arg="${arg}" data-d="1" ${val >= max ? 'disabled' : ''} aria-label="mehr" data-key="${act}${arg}+">${I('plus')}</button></div>`;
}
function sw(act, on, title, sub, arg = '') {
  return `<button class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${on}" data-act="${act}" data-arg="${arg}" data-key="${act}${arg}"><span class="grow"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span><i></i></button>`;
}
function seriesIcon(id) {
  const door = { is1: 'perf', is1ip54: 'glass', px: 'glass', nt: 'glass' }[id];
  if (id === 'nt') return `<svg viewBox="0 0 30 46"><rect x="2" y="10" width="26" height="18" rx="1.5" fill="currentColor" opacity=".18"/><rect x="2" y="10" width="26" height="18" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="5" y="13" width="18" height="12" rx="1" fill="currentColor" opacity=".18"/><path d="M25 17v4" stroke="currentColor" stroke-width="1.5"/><path d="M1 35h28" stroke="currentColor" stroke-width="1" opacity=".4"/></svg>`;
  const h = id === 'px' ? 38 : 42;
  return `<svg viewBox="0 0 30 46"><rect x="4" y="${44 - h}" width="22" height="${h}" rx="1.5" fill="currentColor" opacity=".16"/><rect x="4" y="${44 - h}" width="22" height="${h}" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/>
    ${door === 'perf' ? Array.from({ length: 9 }, (_, i) => `<path d="M7 ${48 - h + i * 4}h14" stroke="currentColor" stroke-width=".9" opacity=".45" stroke-dasharray="1.2 1.4"/>`).join('') : `<rect x="7" y="${47 - h}" width="14" height="${h - 7}" rx="1" fill="currentColor" opacity="${id === 'is1ip54' ? .35 : .18}"/>`}
    <path d="M23 ${44 - h / 2 - 3}v6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>${id === 'is1ip54' ? '<circle cx="15" cy="10" r="0" />' : ''}</svg>`;
}

/* ---------- Schritte ---------- */
function stepDefs() {
  const s = state, S = SERIES[s.series], m = metrics(s);
  const H = rackHeightMm(s);
  return [
    { id: 'series', title: 'Baureihe', sum: S.name, body: renderSeries,
      intro: 'Wählen Sie die Schrankfamilie. Sie bestimmt Größen, Traglast, Schutzart und die verfügbaren Optionen.' },
    { id: 'dims', title: 'Maße & Aufstellung', sum: `${dimsShort(s)} · ${s.he} HE${m.racks > 1 ? ` · ${m.racks} Stk.` : ''}`, body: renderDims,
      intro: 'Höhe in Höheneinheiten (1 HE = 44,45 mm), Breite und Tiefe festlegen. Die Tiefe richtet sich nach dem tiefsten Gerät.' },
    { id: 'doors', title: 'Türen & Zugang', sum: `${DOORS[s.doorFront].name}${s.doorRear !== 'none' ? ' / ' + DOORS[s.doorRear].name : ''}${s.compartments > 1 ? ` · ${s.compartments} Abteile` : ''}`, body: renderDoors,
      intro: 'Perforierte Türen für Serverlast, Sichttüren für Netzwerk und Büro, Vollblech für maximale Abschottung. Dazu das passende Schließsystem.' },
    { id: 'housing', title: 'Farbe & Sockel', sum: `${COLORS[s.color].ral} · ${BASES[s.base].name}`, body: renderHousing,
      intro: 'Farbe der Pulverbeschichtung und Art der Aufstellung – fest mit Füßen oder Sockel, mobil mit Rollen.' },
    { id: 'cooling', title: 'Klimatisierung', sum: `${COOLING[s.cooling].name}${s.containment !== 'none' ? ' + Einhausung' : ''}`, body: renderCooling,
      intro: 'Die Kühlung muss die Wärmelast der Geräte abführen. Die Anzeige links oben vergleicht Wärmelast und Kühlleistung live.' },
    { id: 'power', title: 'Stromverteilung', sum: s.pdu.cls === 'none' ? 'keine PDU' : `${s.pdu.count}× ${PDU_CLASSES[s.pdu.cls].name} · ${PDU_SUPPLY[s.pdu.supply].name}`, body: renderPower,
      intro: 'Steckdosenleisten (PDU) nach Ausstattung, Anschlussleistung und Montageart. Für Server mit zwei Netzteilen A/B-Einspeisung wählen.' },
    { id: 'security', title: 'Sicherheit & Monitoring', sum: [LOCKS[s.lock].name.replace(' (Serie)', '').replace('iQdata ', ''), s.rms !== 'none' ? RMS_UNITS[s.rms].name : null, s.fire ? 'Brandschutz' : null].filter(Boolean).join(' · '), body: renderSecurity,
      intro: 'Überwachung von Temperatur, Feuchte, Türen und Leckage sowie optionale Brandfrüherkennung mit Löschung.' },
    { id: 'devices', title: 'Bestückung', sum: `${m.usedU} / ${s.he} HE belegt`, body: renderDevices,
      intro: 'Geräte hinzufügen und per Drag & Drop anordnen. Leistung, Wärme und Gewicht fließen direkt in die Prüfung ein.' },
    { id: 'check', title: 'Prüfung & Abschluss', sum: '', body: renderCheck,
      intro: 'Technische Plausibilitätsprüfung, Kennzahlen und Richtpreis. Von hier aus Stückliste, PDF oder Angebotsanfrage.' },
  ];
}

function renderSeries() {
  return `<div class="opt-grid cols-1" role="radiogroup">${Object.values(SERIES).map(S => {
    const on = state.series === S.id;
    const pd = on ? null : priceDelta({ series: S.id });
    return `<button class="opt series-card ${on ? 'on' : ''}" role="radio" aria-checked="${on}" data-act="set" data-k="series" data-v='"${S.id}"' data-key="series:${S.id}">
      <span class="series-ico">${seriesIcon(S.id)}</span>
      <span style="flex:1;min-width:0"><span class="opt-t">${S.name}</span><span class="opt-s">${S.tagline}</span>
      <span class="series-meta"><span class="tag">${S.hes[0]}–${S.hes[S.hes.length - 1]} HE</span><span class="tag">${S.ip}</span><span class="tag">${S.loadKg ? fmtNum(S.loadKg) + ' kg' : 'Wand/Stand'}</span><span class="tag">B ${S.widths.join('/')} mm</span></span>
      ${pd ? `<span class="opt-p">${pd.txt}</span>` : '<span class="opt-p inc">gewählt</span>'}</span><span class="tick"></span></button>`;
  }).join('')}</div>
  <p class="hint">Baureihen-Regeln werden automatisch angewendet – nicht verfügbare Optionen werden ausgegraut.</p>`;
}

function renderDims() {
  const s = state, S = SERIES[s.series];
  const hLabel = he => he + ' HE', hSub = he => fmtNum(S.heightMm ? S.heightMm[he] : Math.round(he * HE_MM + 92)) + (S.projectHes.includes(he) ? '*' : '');
  let html = `<div class="field"><div class="field-label">Nutzbare Höhe <small>Außenhöhe in mm</small></div>${seg('he', S.hes, s.he, hLabel, hSub)}
    ${S.projectHes.includes(s.he) ? '<p class="hint">* 56 HE nur als Projektausführung (30–40 Arbeitstage).</p>' : ''}</div>
    <div class="field pair"><div><div class="field-label">Breite <small>mm</small></div>${seg('width', S.widths, s.width, v => fmtNum(v))}</div>
    <div><div class="field-label">Tiefe <small>mm</small></div>${seg('depth', S.depths, s.depth, v => fmtNum(v))}</div></div>
    <p class="hint">Nutzbare Einbautiefe ca. <b>${fmtNum(metrics(s).usableDepth)} mm</b> · Frontrahmenabstand ${S.frameOffset} mm${s.width >= 800 ? ' · 800 mm Breite mit seitlichem Kabelmanagement' : ''}.</p>`;
  if (s.series === 'nt') {
    html += `<div class="field"><div class="field-label">Montageart</div><div class="opt-grid">${['wall', 'rubber'].map(b => optTile({ k: 'base', v: b, on: s.base === b, title: BASES[b].name, sub: BASES[b].sub })).join('')}</div></div>`;
  }
  if (S.bayable) {
    html += `<div class="field"><div class="field-label">Anzahl & Anordnung <small>${metrics(s).racks} Schrank${metrics(s).racks > 1 ? 'e' : ''} gesamt</small></div>
      <div class="pair"><div><div class="hint" style="margin:0 0 6px">Schränke je Reihe</div>${stepper('perRow', s.racksPerRow, { min: 1, max: 6, label: 'Schränke je Reihe' })}</div>
      <div><div class="hint" style="margin:0 0 6px">Reihen</div>${seg('rows', [1, 2], s.rows, v => v === 1 ? '1 Reihe' : '2 Reihen', v => v === 1 ? 'einzeln' : 'Gang 1.200')}</div></div>
      ${s.racksPerRow * s.rows > 1 ? `<div class="field">${sw('toggleBay', s.sides === 'bay', 'Angereiht (ohne Zwischenwände)', 'Anreihverbinder, Seitenwände nur an den Reihenenden')}</div>` : ''}
    </div>`;
  }
  return html;
}

function renderDoors() {
  const s = state, S = SERIES[s.series];
  const canDouble = S.doubleDoor && s.width === 800 && s.he >= 43;
  const maxComp = !S.compartments ? 1 : (s.he >= 47 ? 3 : s.he >= 43 ? 2 : 1);
  let html = `<div class="field"><div class="field-label">Fronttür</div><div class="opt-grid cols-3">${['perf', 'glass', 'steel'].map(d => optTile({ k: 'doorFront', v: d, on: s.doorFront === d, disabled: !S.frontDoors.includes(d), title: DOORS[d].name, sub: d === 'perf' ? '81 % offen' : d === 'glass' ? '3 mm ESG' : 'geschlossen' })).join('')}</div></div>`;
  if (s.series !== 'nt') html += `<div class="field"><div class="field-label">Rücktür</div><div class="opt-grid cols-3">${['perf', 'glass', 'steel'].map(d => optTile({ k: 'doorRear', v: d, on: s.doorRear === d, disabled: !S.rearDoors.includes(d), title: DOORS[d].name, sub: d === 'perf' ? '81 % offen' : d === 'glass' ? 'n. verfügbar' : 'geschlossen' })).join('')}</div></div>`;
  else html += `<p class="hint">Die NT Box ist wandseitig geschlossen; Seitenwände sind für den Zugang abnehmbar. Öffnungswinkel Fronttür ${S.openAngle}.</p>`;
  if (S.doubleDoor || S.compartments) {
    html += `<div class="field"><div class="field-label">Türausführung <small>Öffnungswinkel ${S.openAngle}</small></div><div class="opt-grid">
      ${optTile({ k: 'doorStyle', v: 'single', on: s.doorStyle === 'single', title: 'Einflügelig', sub: 'Standard, 25–47 HE' })}
      ${optTile({ k: 'doorStyle', v: 'double', on: s.doorStyle === 'double', disabled: !canDouble || s.compartments > 1, title: 'Zweiflügelig (geteilt)', sub: 'nur 800 mm, 43/47 HE – kleiner Schwenkradius' })}</div></div>`;
    html += `<div class="field"><div class="field-label">Colocation-Abteile <small>getrennt verschließbar</small></div>${seg('compartments', [1, 2, 3], s.compartments, v => v === 1 ? 'Keine' : v + ' Abteile', v => v === 1 ? '1 Nutzer' : 'je ' + Math.floor(s.he / v) + ' HE', Array.from({ length: maxComp }, (_, i) => i + 1))}
      ${maxComp === 1 ? '<p class="hint">Abteile sind ab 43 HE (2) bzw. 47 HE (3) verfügbar.</p>' : ''}</div>`;
  }
  html += `<div class="field"><div class="field-label">Schließsystem <small>${doorLeaves(s).total} Tür(en) je Schrank</small></div><div class="opt-grid">${Object.keys(LOCKS).map(k => optTile({ k: 'lock', v: k, on: s.lock === k, title: LOCKS[k].name.replace('iQdata ', ''), sub: k === 'std' ? S.lockStd : LOCKS[k].sub })).join('')}</div></div>`;
  return html;
}

function renderHousing() {
  const s = state, S = SERIES[s.series];
  let html = `<div class="field"><div class="field-label">Farbe <small>Pulverbeschichtung, Innenausbau verzinkt</small></div><div class="swatches">${Object.keys(COLORS).map(c => `<button class="swatch ${s.color === c ? 'on' : ''}" ${S.colors.includes(c) ? '' : 'disabled'} data-act="set" data-k="color" data-v='"${c}"' data-key="color:${c}"><i style="background:${COLORS[c].hex}"></i><span><b>${COLORS[c].name}</b><span>${COLORS[c].ral}</span></span></button>`).join('')}</div>
    ${S.colors.length === 1 ? `<p class="hint">${S.name} ist in ${COLORS[S.colors[0]].ral} erhältlich.</p>` : ''}</div>`;
  if (s.series !== 'nt') html += `<div class="field"><div class="field-label">Aufstellung</div><div class="opt-grid">${['feet', 'plinth', 'plinthVent', 'castors'].map(b => optTile({ k: 'base', v: b, on: s.base === b, disabled: !S.bases.includes(b) || (b === 'castors' && s.containment !== 'none'), title: BASES[b].name, sub: BASES[b].sub })).join('')}</div></div>`;
  html += `<table class="spec-table" style="margin-top:14px"><tr><td>Schutzart</td><td>${S.ip}${S.ip === 'IP20' ? ' (Schutz gegen Fremdkörper > 12 mm)' : ' (staub- & spritzwassergeschützt)'}</td></tr>
    <tr><td>Statische Traglast</td><td>${S.loadKg ? fmtNum(S.loadKg) + ' kg' + (S.loadKg === 1800 ? ' (18.000 N)' : ' (7.500 N)') : 'abhängig von Wand/Befestigung'}</td></tr>
    <tr><td>Material</td><td>${S.material}</td></tr><tr><td>Lieferform</td><td>${S.delivery}</td></tr>
    <tr><td>Normen</td><td>19" nach IEC 60297 / EIA-310 · Erdung nach DIN VDE 0100-540</td></tr></table>`;
  return html;
}

function renderCooling() {
  const s = state, S = SERIES[s.series], m = metrics(s);
  const capOf = k => fmtKW(coolingCapacityW(normalize(withPatch(s, { cooling: k }))));
  let html = `<div class="field"><div class="field-label">Kühlkonzept <small>IT-Last ${fmtKW(m.itW)} je Schrank</small></div><div class="opt-grid">${Object.keys(COOLING).map(k => optTile({ k: 'cooling', v: k, on: s.cooling === k, disabled: !S.cooling.includes(k), title: COOLING[k].name, sub: `${COOLING[k].sub} · bis ${k === 'dlc' ? '150 kW' : capOf(k)}` })).join('')}</div>
    <p class="hint">Kühlleistung als Richtwert bei klimatisiertem Raum (Zuluft ≈ 22 °C). ${s.doorFront === 'perf' && s.doorRear === 'perf' ? 'Perforierte Türen (81 %) ermöglichen horizontale Durchlüftung.' : 'Geschlossene Türen begrenzen die passive Wärmeabfuhr deutlich.'}</p></div>`;
  if (S.containment) {
    const canCont = s.rows === 2 && s.racksPerRow >= 2;
    html += `<div class="field"><div class="field-label">Gangeinhausung <small>${canCont ? 'Kalt-/Warmluft getrennt' : 'ab 2 Reihen × 2 Schränke'}</small></div><div class="opt-grid cols-3">
      ${optTile({ k: 'containment', v: 'none', on: s.containment === 'none', title: 'Keine', sub: 'offene Aufstellung' })}
      ${optTile({ k: 'containment', v: 'cold', on: s.containment === 'cold', disabled: !canCont, title: 'Kaltgang', sub: 'bis 10 kW/Rack' })}
      ${optTile({ k: 'containment', v: 'hot', on: s.containment === 'hot', disabled: !canCont, title: 'Warmgang', sub: 'bis 10 kW/Rack' })}</div>
      ${!canCont ? `<button class="btn sm" style="margin-top:10px" data-act="makeAisle">${I('grid')} 2 × 3 Schränke mit Kaltgang anlegen</button>` : ''}</div>`;
  }
  if (s.cooling === 'dlc') html += `<p class="hint"><b>Direct Liquid Cooling:</b> ProtectaCool Rack als All-in-One-Hydraulik (Entgasung, Schlammabscheider, Druckhaltung, Monitoring via GLT/IP) für Wasser/Glykol – Auslegung erfolgt projektspezifisch.</p>`;
  return html;
}

function renderPower() {
  const s = state, m = metrics(s);
  let html = `<div class="field"><div class="field-label">xFlex Rack PDU – Ausstattung <small>Kommunikationskarte hot-swap-fähig</small></div><div class="opt-grid">${Object.keys(PDU_CLASSES).map(k => optTile({ k: 'pdu.cls', v: k, on: s.pdu.cls === k, title: PDU_CLASSES[k].name, sub: PDU_CLASSES[k].sub })).join('')}</div></div>`;
  if (s.pdu.cls !== 'none') {
    html += `<div class="field"><div class="field-label">Montage</div>${seg('pdu.mount', ['0U', '19'], s.pdu.mount, v => v === '0U' ? '0 HE vertikal' : '19" horizontal', v => v === '0U' ? 'hinten, kein HE-Verlust' : '1 HE je PDU', s.series === 'nt' ? ['19'] : null)}</div>
      <div class="field pair"><div><div class="field-label">Anschluss</div>${seg('pdu.supply', Object.keys(PDU_SUPPLY), s.pdu.supply, v => PDU_SUPPLY[v].name, v => PDU_SUPPLY[v].kw.toString().replace('.', ',') + ' kW', s.pdu.mount === '19' ? ['1p16'] : null)}</div>
      <div><div class="field-label">Einspeisung</div>${seg('pdu.count', [1, 2], s.pdu.count, v => v === 1 ? 'Einfach' : 'A + B', v => v === 1 ? '1 PDU' : 'redundant', s.series === 'nt' ? [1] : null)}</div></div>
      <div class="field"><div class="field-label">Steckdosen</div><div class="opt-grid">${Object.entries(PDU_OUTLETS[s.pdu.mount]).map(([k, o]) => optTile({ k: 'pdu.outlets', v: k, on: s.pdu.outlets === k, title: o.name, sub: k.includes('c19') ? 'C19 für Hochlast-Netzteile' : k.includes('schuko') ? 'CEE 7/3' : 'IEC 60320' })).join('')}</div></div>
      <p class="hint">Last je Einspeisung: <b>${fmtKW(m.itW)}</b> von ${fmtKW(m.pduCapW)} (${Math.round(m.itW / m.pduCapW * 100)} %). Bis 32 Sensoren je PDU über AdaptiveSensors anschließbar.</p>`;
  }
  return html;
}

function renderSecurity() {
  const s = state;
  let html = `<div class="field"><div class="field-label">Rack Monitoring <small>Temperatur, Feuchte, Zutritt, Leckage</small></div><div class="opt-grid cols-3">${Object.keys(RMS_UNITS).map(k => optTile({ k: 'rms', v: k, on: s.rms === k, title: RMS_UNITS[k].name, sub: RMS_UNITS[k].sub || 'ohne Sensorik' })).join('')}</div></div>`;
  if (s.rms !== 'none') {
    html += `<div class="field"><div class="field-label">Sensoren <small>je Schrank</small></div><div class="sensor-list">${Object.keys(SENSORS).map(k => `<div class="sensor"><span class="grow"><b>${SENSORS[k].name}</b><span>${SENSORS[k].sub} · ${fmtEUR(SENSORS[k].price)}</span></span>${stepper('sensor', s.sensors[k] || 0, { min: 0, max: 12, arg: k, label: SENSORS[k].name })}</div>`).join('')}</div></div>`;
  }
  if (s.series !== 'nt') html += `<div class="field">${sw('toggleFire', s.fire, 'Brandfrüherkennung mit Löschsystem', 'Ansaugrauchmelder, gezielte Gaslöschung, Abschaltung – 19"-Einbau (2 HE)')}</div>`;
  html += `<p class="hint">Schließsystem und e-lock-Varianten finden Sie unter „Türen & Zugang“.</p>`;
  return html;
}

function renderDevices() {
  const s = state, sel = s.devices.find(d => d.id === ui.selected);
  const m = metrics(s);
  let side;
  if (sel) {
    const D = DEVICES[sel.type];
    const occ = occupancy(s, sel.id);
    const free = b => b >= 1 && b + D.u - 1 <= s.he && !occ.slice(b, b + D.u).some(Boolean);
    side = `<div class="sel-card"><h4>${D.name}</h4><div class="meta"><span>HE ${sel.u}${D.u > 1 ? '–' + (sel.u + D.u - 1) : ''}</span><span>${D.u} HE</span>${D.w ? `<span>${fmtNum(D.w)} W</span>` : ''}<span>${fmtNum(D.kg, D.kg < 10 ? 1 : 0)} kg</span><span>T ${D.d} mm</span></div>
      ${D.system ? '<p class="hint" style="margin:0">Systemkomponente – wird über die Optionen gesteuert.</p>' : `<div class="row"><button class="icon-btn" data-act="devMove" data-d="1" ${free(sel.u + 1) ? '' : 'disabled'} aria-label="Nach oben" title="Nach oben">${I('up')}</button><button class="icon-btn" data-act="devMove" data-d="-1" ${free(sel.u - 1) ? '' : 'disabled'} aria-label="Nach unten" title="Nach unten">${I('down')}</button><button class="icon-btn" data-act="devDup" ${m.freeU >= D.u ? '' : 'disabled'} aria-label="Duplizieren" title="Duplizieren">${I('copy')}</button><span class="grow"></span><button class="btn sm" data-act="devDel">${I('trash')} Entfernen</button></div>`}</div>`;
  } else side = `<div class="sel-empty">Gerät im Plan oder im 3D-Modell anklicken, um es zu bearbeiten. Geräte per Drag &amp; Drop verschieben. Freien Platz anklicken, um die Einfügeposition festzulegen${ui.insertAt ? ` <b>(aktuell HE ${ui.insertAt})</b>` : ''}.</div>`;
  const palette = PALETTE.map(g => `<div class="pal-group"><h5>${DEVICE_CATS[g.cat].name}</h5><div class="pal-items">${g.items.map(t => { const D = DEVICES[t]; return `<button class="pal-item" data-act="addDev" data-arg="${t}" ${m.freeU < D.u ? 'disabled' : ''} title="${D.w ? D.w + ' W · ' : ''}${D.kg} kg · T ${D.d} mm${D.price ? ' · ' + fmtEUR(D.price) : ''}"><i>${D.u} HE</i>${D.short || D.name}</button>`; }).join('')}</div></div>`).join('');
  return `<div class="planner"><div class="elev-wrap" id="elevWrap">${elevationSVG(s, { interactive: true })}</div>
    <div class="planner-side">${side}<div class="palette">${palette}</div></div></div>
    <div class="planner-actions"><button class="btn sm" data-act="autoArrange">${I('wand')} Auto-Anordnen</button><button class="btn sm" data-act="fillBlanks" ${m.freeU ? '' : 'disabled'}>${I('fill')} Lücken schließen</button><button class="btn sm ghost" data-act="clearDevs" ${s.devices.some(d => !DEVICES[d.type].system) ? '' : 'disabled'}>${I('trash')} Leeren</button></div>
    <p class="hint">Kundengeräte fließen in Leistung, Wärme und Gewicht ein, sind aber nicht Teil der Stückliste. Rack-Zubehör (Fachböden, Blindplatten, Kabelmanagement) wird bepreist.</p>`;
}

function elevationSVG(s, { interactive = false, width = 150 } = {}) {
  const uh = s.he > 40 ? 12 : 14, gut = 22, iw = width - gut - 4, top = 6;
  const H = s.he * uh;
  let out = `<svg viewBox="0 0 ${width} ${H + top * 2}" ${interactive ? 'id="elev"' : ''} role="img" aria-label="Belegungsplan ${s.he} HE" style="font-family:var(--mono,monospace)">`;
  out += `<rect x="${gut - 3}" y="${top - 3}" width="${iw + 6}" height="${H + 6}" rx="3" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.5"/>`;
  for (let u = 1; u <= s.he; u++) {
    const y = top + H - u * uh;
    const act = interactive && ui.insertAt === u;
    out += `<g class="elev-slot" data-u="${u}"><rect x="${gut}" y="${y}" width="${iw}" height="${uh}" fill="${act ? 'var(--accent-soft)' : 'transparent'}" stroke="currentColor" stroke-opacity=".08"/>`;
    out += `<text x="${gut - 6}" y="${y + uh / 2 + 3}" text-anchor="end" font-size="7.5" fill="currentColor" fill-opacity="${u % 5 === 0 || u === 1 ? .55 : .25}">${u}</text></g>`;
  }
  if (s.compartments > 1) for (let i = 1; i < s.compartments; i++) { const y = top + H - (s.he * i / s.compartments) * uh; out += `<line x1="${gut - 3}" x2="${gut + iw + 3}" y1="${y}" y2="${y}" stroke="var(--warn,#c77700)" stroke-width="1.5" stroke-dasharray="3 2"/>`; }
  for (const d of s.devices) {
    const D = DEVICES[d.type];
    const y = top + H - (d.u + D.u - 1) * uh;
    const h = D.u * uh;
    const col = DEVICE_CATS[D.cat].color;
    const sel = interactive && ui.selected === d.id;
    out += `<g class="${interactive ? 'elev-dev' : ''}" data-dev="${d.id}"><rect x="${gut + 1}" y="${y + 1}" width="${iw - 2}" height="${h - 2}" rx="2.5" fill="${col}" fill-opacity="${D.cat === 'passive' ? .35 : .88}" stroke="${sel ? 'var(--accent,#2453ff)' : col}" stroke-width="${sel ? 2.5 : 1}"/>`;
    const nm = D.name.length > 21 ? (D.short || D.name) : D.name;
    const label = nm.length > 21 ? nm.slice(0, 20) + '…' : nm;
    if (h >= 10) out += `<text x="${gut + 6}" y="${y + h / 2 + 3}" font-size="8" font-weight="600" fill="${D.cat === 'passive' ? 'currentColor' : '#fff'}" style="pointer-events:none;font-family:Inter,sans-serif">${esc(label)}</text>`;
    out += `</g>`;
  }
  return out + '</svg>';
}

function renderCheck() {
  const s = state, v = validate(s), m = metrics(s), b = bom(s), dl = delivery(s);
  const icon = { ok: 'ok', err: 'err', warn: 'alert', info: 'info' };
  return `<div class="checks">${v.map((c, i) => `<div class="check ${c.level}">${I(icon[c.level])}<span class="grow">${esc(c.text)}${c.fix ? `<br><button class="btn sm" data-act="fix" data-arg="${i}">${esc(c.fixLabel || 'Beheben')}</button>` : ''}</span></div>`).join('')}</div>
    <table class="spec-table" style="margin-top:14px">
      <tr><td>Konfigurationscode</td><td class="num">${configCode(s)}</td></tr>
      <tr><td>Belegung</td><td>${m.usedU} / ${s.he} HE · ${m.freeU} frei</td></tr>
      <tr><td>IT-Leistung / Wärme</td><td>${fmtKW(m.itW)} · ${fmtNum(m.btu)} BTU/h</td></tr>
      <tr><td>Gewicht je Schrank</td><td>ca. ${fmtNum(m.totalKg)} kg (leer ${fmtNum(m.emptyKg)} kg)</td></tr>
      <tr><td>Lieferzeit</td><td>${dl.label}: ${dl.days}</td></tr>
      <tr><td>Richtpreis netto</td><td class="num">${fmtEUR(b.netAfter)}${b.onRequest ? ' + Positionen a. A.' : ''}</td></tr></table>
    <div class="row" style="margin-top:14px;gap:8px"><button class="btn grow" data-act="openSummary">${I('list')} Stückliste</button><button class="btn primary grow" data-act="openRequest">${I('send')} Anfrage</button></div>`;
}

/* ---------- Hauptrender ---------- */
function renderPanel() {
  const sc = $('#panelScroll');
  const scroll = sc.scrollTop;
  const focusKey = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
  const v = validate(state);
  const stepIssues = {};
  v.forEach(c => { if (c.step && (c.level === 'err' || c.level === 'warn')) stepIssues[c.step] = stepIssues[c.step] === 'err' ? 'err' : c.level; });
  const steps = stepDefs();
  const errCount = v.filter(c => c.level === 'err').length, warnCount = v.filter(c => c.level === 'warn').length;
  steps[steps.length - 1].sum = errCount ? `${errCount} Fehler` : warnCount ? `${warnCount} Hinweis${warnCount > 1 ? 'e' : ''}` : 'Alles in Ordnung';
  const curIdx = steps.findIndex(st => st.id === ui.open);
  if (ui.open) ui.visited.add(ui.open);
  const stepnav = `<div class="stepnav"><div class="stepnav-head"><span>${curIdx >= 0 ? `Schritt ${curIdx + 1} von ${steps.length}` : `${steps.length} Schritte`}</span><b>${curIdx >= 0 ? steps[curIdx].title : 'Konfiguration'}</b></div>
    <div class="stepnav-dots" role="tablist" aria-label="Konfigurationsschritte">${steps.map((st, i) => `<button class="sdot ${i === curIdx ? 'cur' : ui.visited.has(st.id) ? 'done' : ''} ${stepIssues[st.id] || ''}" role="tab" aria-selected="${i === curIdx}" data-act="goto" data-arg="${st.id}" title="${i + 1}. ${st.title}" data-key="dot${st.id}">${i + 1}</button>`).join('')}</div></div>`;
  sc.innerHTML = stepnav + `<div class="presets"><p class="eyebrow">Vorlage laden</p><div class="preset-row">${Object.entries(PRESETS).map(([k, p]) => `<button class="chip ${state.preset === k ? 'on' : ''}" data-act="preset" data-arg="${k}" data-key="preset${k}">${I(p.icon)}${p.name}</button>`).join('')}</div></div>
  ${steps.map((st, i) => `<section class="step ${ui.open === st.id ? 'open' : ''} ${stepIssues[st.id] === 'err' ? 'has-err' : stepIssues[st.id] ? 'has-issue' : ''}" id="step-${st.id}">
    <button class="step-head" data-act="step" data-arg="${st.id}" aria-expanded="${ui.open === st.id}" data-key="step${st.id}"><span class="step-no">${stepIssues[st.id] ? '!' : i + 1}</span><span class="step-txt"><span class="step-title">${st.title}</span><span class="step-sum">${esc(st.sum)}</span></span>${I('chev', 'class="step-chev"')}</button>
    <div class="step-body">${ui.open === st.id ? `<div class="step-intro">${I('info')}<span>${st.intro}</span></div>` + st.body() + `<div class="step-nav">${i > 0 ? `<button class="btn sm ghost" data-act="goto" data-arg="${steps[i - 1].id}">← Zurück</button>` : '<span></span>'}${i < steps.length - 1 ? `<button class="btn sm primary" data-act="goto" data-arg="${steps[i + 1].id}">Weiter: ${steps[i + 1].title} →</button>` : ''}</div>` : ''}</div></section>`).join('')}
  <div style="padding:16px 18px 22px" class="note">Unverbindliche Netto-Richtpreise. Technische Daten nach öffentlich verfügbaren Herstellerangaben (Stand ${BRAND.dataDate}). <a href="#" data-act="openInfo" style="color:var(--accent)">Datengrundlage &amp; Hinweise</a></div>`;
  sc.scrollTop = scroll;
  if (focusKey) { const el = sc.querySelector(`[data-key="${CSS.escape(focusKey)}"]`); if (el) el.focus({ preventScroll: true }); }
  if (ui.open === 'devices') bindElevation();
}

function renderFoot() {
  const b = bom(state), m = metrics(state), dl = delivery(state);
  $('#panelFoot').innerHTML = `<div class="price-row"><div class="price-main"><small>Richtpreis netto${m.racks > 1 ? ` · ${m.racks} Schränke` : ''}</small><b class="num">${fmtEUR(b.netAfter)}</b><small>${fmtEUR(b.gross)} inkl. ${Math.round(BRAND.vat * 100)} % MwSt.${b.onRequest ? ' · zzgl. Pos. a. A.' : ''}</small></div>
    <div class="price-side">${m.racks > 1 ? `<b>${fmtEUR(b.perRack)}</b> je Schrank<br>` : ''}${b.discount ? `Mengenrabatt −${fmtEUR(b.discount)}<br>` : ''}Lieferzeit <b>${dl.days.replace(' Arbeitstage', ' AT')}</b></div></div>
    <div class="foot-actions"><button class="btn" data-act="openSummary">${I('list')} Stückliste</button><button class="btn primary" data-act="openRequest">${I('send')} Angebot anfragen</button></div>`;
}

function renderKPIs() {
  const s = state, m = metrics(s), v = validate(s);
  const err = v.filter(c => c.level === 'err').length, warn = v.filter(c => c.level === 'warn').length;
  const pill = err ? `<span class="status-pill err">${I('err')}${err} Fehler</span>` : warn ? `<span class="status-pill warn">${I('alert')}${warn} Hinweis${warn > 1 ? 'e' : ''}</span>` : `<span class="status-pill ok">${I('ok')}Gültig</span>`;
  const bar = (val, max) => { const r = max ? val / max : 0; const cls = r > 1 ? 'err' : r > 0.8 ? 'warn' : 'ok'; return `<div class="bar"><i class="${cls}" style="width:${Math.min(100, r * 100).toFixed(1)}%"></i></div>`; };
  const pduTxt = s.pdu.cls === 'none' ? 'keine PDU' : fmtKW(m.pduCapW);
  $('#kpis').innerHTML = `<div class="kpis-head"><span>Je Schrank</span>${pill}<span class="kpi-compact">${m.usedU}/${s.he} HE · ${fmtKW(m.itW)}</span></div>
    <div class="kpi"><div class="kpi-row">Höheneinheiten<b>${m.usedU} <small>/ ${s.he} HE</small></b></div>${bar(m.usedU, s.he)}</div>
    <div class="kpi"><div class="kpi-row">Leistung<b>${fmtKW(m.itW)} <small>/ ${pduTxt}</small></b></div>${bar(m.itW, m.pduCapW || (m.itW ? 0.0001 : 1))}</div>
    <div class="kpi"><div class="kpi-row">Kühlung<b>${fmtKW(m.itW)} <small>/ ${s.cooling === 'dlc' ? '150 kW' : fmtKW(m.coolW)}</small></b></div>${bar(m.itW, m.coolW)}</div>
    <div class="kpi"><div class="kpi-row">Zuladung<b>${fmtNum(m.devKg)} <small>/ ${m.loadKg ? fmtNum(m.loadKg) : '–'} kg</small></b></div>${bar(m.devKg, m.loadKg || 1)}</div>`;
  const cats = [...new Set(s.devices.map(d => DEVICES[d.type].cat))];
  $('#legend').innerHTML = cats.map(c => `<span><i style="background:${DEVICE_CATS[c].color}"></i>${DEVICE_CATS[c].name}</span>`).join('') || '<span>Keine Geräte bestückt</span>';
  $('#legend').style.display = cats.length && ui.open === 'devices' ? '' : 'none';
}

function renderTop() {
  const s = state, S = SERIES[s.series], m = metrics(s);
  $('#tbTitle').textContent = `${S.name} · ${dimsTxt(s)}`;
  $('#tbSub').textContent = `${s.he} HE · ${COLORS[s.color].ral} · ${S.ip}${m.racks > 1 ? ` · ${s.racksPerRow} × ${s.rows} Schränke` : ''} · ${configCode(s)}`;
  $('#btnUndo').disabled = !hist.past.length; $('#btnRedo').disabled = !hist.future.length;
  document.title = `${S.short} ${s.he} HE – Rack-Konfigurator 3D`;
}

let first = true;
function renderAll({ refit = false } = {}) {
  renderTop(); renderPanel(); renderFoot(); renderKPIs();
  Scene3D.update(state, { refit: first ? 'instant' : refit });
  Scene3D.highlight(ui.selected);
  if (first) { first = false; setTimeout(() => Scene3D.ready(), 150); }
  syncHash();
}

/* ---------- Belegungsplaner: Interaktion ---------- */
function bindElevation() {
  const svg = $('#elev'); if (!svg) return;
  const toU = (ev) => {
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    const uh = state.he > 40 ? 12 : 14, top = 6, H = state.he * uh;
    return Math.floor((top + H - p.y) / uh) + 1;
  };
  svg.addEventListener('pointerdown', ev => {
    const g = ev.target.closest('[data-dev]');
    if (g) {
      const d = state.devices.find(x => x.id === g.dataset.dev); if (!d) return;
      ui.selected = d.id; Scene3D.highlight(d.id);
      if (DEVICES[d.type].system) { renderPanel(); return; }
      ui.drag = { id: d.id, startU: toU(ev), origU: d.u, g, moved: false };
      svg.setPointerCapture(ev.pointerId);
      g.classList.add('dragging');
      ev.preventDefault();
    }
  });
  svg.addEventListener('pointermove', ev => {
    if (!ui.drag) return;
    const d = state.devices.find(x => x.id === ui.drag.id); const D = DEVICES[d.type];
    let nu = ui.drag.origU + (toU(ev) - ui.drag.startU);
    nu = Math.max(1, Math.min(state.he - D.u + 1, nu));
    const occ = occupancy(state, d.id);
    const ok = !occ.slice(nu, nu + D.u).some(Boolean);
    const uh = state.he > 40 ? 12 : 14;
    ui.drag.target = ok ? nu : null;
    ui.drag.moved = ui.drag.moved || nu !== ui.drag.origU;
    ui.drag.g.setAttribute('transform', `translate(0 ${-(nu - ui.drag.origU) * uh})`);
    ui.drag.g.style.opacity = ok ? '' : '.4';
  });
  const end = () => {
    if (!ui.drag) return;
    const { id, target, moved } = ui.drag; ui.drag = null;
    if (moved && target != null) commit(n => { const d = n.devices.find(x => x.id === id); d.u = target; });
    else renderPanel();
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('click', ev => {
    const slot = ev.target.closest('.elev-slot');
    if (slot && !ev.target.closest('[data-dev]')) { const u = +slot.dataset.u; ui.insertAt = ui.insertAt === u ? null : u; ui.selected = null; Scene3D.highlight(null); renderPanel(); }
  });
}

function addDevice(type) {
  const D = DEVICES[type];
  const occ = occupancy(state);
  const u = findSlot(occ, state.he, D.u, D.pref, ui.insertAt);
  if (u == null) { toast(`Kein Platz für ${D.u} HE frei`); return; }
  const id = uid();
  ui.selected = id; ui.insertAt = null;
  commit(n => { n.devices.push({ id, type, u }); });
}
function autoArrange() {
  commit(n => {
    const order = { top: 0, mid: 1, bottom: 2, fill: 3 };
    const catOrder = { net: 0, passive: 1, compute: 2, storage: 3, power: 4 };
    const user = n.devices.filter(d => !DEVICES[d.type].system && d.type !== 'blank');
    const sys = n.devices.filter(d => DEVICES[d.type].system);
    const occ = new Array(n.he + 2).fill(false);
    sys.forEach(d => { for (let i = d.u; i < d.u + DEVICES[d.type].u; i++) occ[i] = true; });
    const tops = user.filter(d => DEVICES[d.type].pref === 'top').sort((a, b) => b.u - a.u);
    const bottoms = user.filter(d => DEVICES[d.type].pref === 'bottom').sort((a, b) => DEVICES[b.type].kg - DEVICES[a.type].kg);
    const mids = user.filter(d => DEVICES[d.type].pref === 'mid').sort((a, b) => catOrder[DEVICES[a.type].cat] - catOrder[DEVICES[b.type].cat] || b.u - a.u);
    const out = [...sys];
    const put = (d, fromTop) => {
      const U = DEVICES[d.type].u;
      const range = [];
      for (let b = 1; b + U - 1 <= n.he; b++) range.push(b);
      if (fromTop) range.reverse();
      const b = range.find(b => !occ.slice(b, b + U).some(Boolean));
      if (b == null) return;
      for (let i = b; i < b + U; i++) occ[i] = true;
      out.push({ ...d, u: b });
    };
    tops.forEach(d => put(d, true));
    bottoms.forEach(d => put(d, false));
    mids.forEach(d => put(d, true));
    n.devices = out;
  });
  toast('Nach Best Practice angeordnet: Netzwerk oben, schwere Geräte unten');
}
function fillBlanks() {
  commit(n => {
    const occ = occupancy(n);
    for (let u = 1; u <= n.he; u++) if (!occ[u]) n.devices.push({ id: uid(), type: 'blank', u });
  });
  toast('Freie Höheneinheiten mit Blindplatten geschlossen');
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return;
  const act = el.dataset.act, arg = el.dataset.arg;
  switch (act) {
    case 'set': {
      const k = el.dataset.k, v = JSON.parse(el.dataset.v);
      commit({ [k]: v, preset: null }, { refit: k === 'series' || k === 'rows' });
      break;
    }
    case 'step': ui.open = ui.open === arg ? null : arg; renderPanel(); renderKPIs(); { const st = $('#step-' + arg); if (st && ui.open) st.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } break;
    case 'goto': ui.open = arg; renderPanel(); renderKPIs(); { const st = $('#step-' + arg); if (st) { const sc = $('#panelScroll'); sc.scrollTo({ top: st.offsetTop - $('.stepnav').offsetHeight, behavior: 'smooth' }); } } break;
    case 'viewTab': setView(arg); break;
    case 'startSeries': startSeries(arg); break;
    case 'startPreset': loadPreset(arg); setView('config'); break;
    case 'scrollTo': { ev.preventDefault(); const t = document.getElementById(arg); t && t.scrollIntoView({ behavior: 'smooth', block: 'start' }); break; }
    case 'preset': loadPreset(arg); break;
    case 'perRow': commit({ racksPerRow: state.racksPerRow + (+el.dataset.d), preset: null }, { refit: true }); break;
    case 'toggleBay': commit({ sides: state.sides === 'bay' ? 'closed' : 'bay' }); break;
    case 'makeAisle': commit({ rows: 2, racksPerRow: Math.max(3, state.racksPerRow), containment: 'cold', sides: 'bay', doorFront: 'perf', doorRear: 'perf' }, { refit: true }); break;
    case 'sensor': commit(n => { n.sensors = { ...n.sensors, [arg]: Math.max(0, (n.sensors[arg] || 0) + (+el.dataset.d)) }; }); break;
    case 'toggleFire': commit({ fire: !state.fire }); break;
    case 'addDev': addDevice(arg); break;
    case 'devMove': commit(n => { const d = n.devices.find(x => x.id === ui.selected); if (d) d.u += +el.dataset.d; }); break;
    case 'devDup': { const d = state.devices.find(x => x.id === ui.selected); if (d) { ui.insertAt = d.u + DEVICES[d.type].u; addDevice(d.type); } break; }
    case 'devDel': { const id = ui.selected; ui.selected = null; commit(n => { n.devices = n.devices.filter(x => x.id !== id); }); break; }
    case 'autoArrange': autoArrange(); break;
    case 'fillBlanks': fillBlanks(); break;
    case 'clearDevs': ui.selected = null; commit(n => { n.devices = n.devices.filter(d => DEVICES[d.type].system); }); toast('Bestückung geleert – ⌘Z zum Rückgängigmachen'); break;
    case 'fix': {
      const c = validate(state)[+arg]; if (!c || !c.fix) return;
      if (c.fix === '__fillBlanks') fillBlanks(); else commit(c.fix, { refit: !!c.fix.series });
      toast('Anpassung übernommen');
      break;
    }
    case 'openSummary': openSummary(); break;
    case 'openRequest': openRequest(); break;
    case 'openInfo': ev.preventDefault(); openInfo(); break;
    case 'closeModal': closeModals(); break;
    case 'print': printSheet(); break;
    case 'exportJson': exportJson(); break;
    case 'copyLink': copyLink(); break;
    case 'view': Scene3D.setView(arg); break;
    case 'tgl': {
      const cur = Scene3D.getOpt(arg); Scene3D.setOpt(arg, !cur); renderToolbar();
      break;
    }
    case 'env': Scene3D.setEnv(Scene3D.getOpt('env') === 'dc' ? 'studio' : 'dc'); renderToolbar(); break;
    case 'shot': { const url = Scene3D.snapshot('iso', 1600, 1600); const a = document.createElement('a'); a.href = url; a.download = `rack-${configCode(state)}.png`; a.click(); toast('Rendering gespeichert'); break; }
  }
});

Scene3D.onPick(id => {
  ui.selected = id;
  Scene3D.highlight(id);
  if (id && ui.open !== 'devices') ui.open = 'devices';
  renderPanel();
  if (id) { const st = $('#step-devices'); st && st.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
});

function renderToolbar() {
  const o = k => Scene3D.getOpt(k);
  const b = (act, arg, icon, tip, on = false, cls = '') => `<button class="icon-btn ${cls} ${on ? 'on' : ''}" data-act="${act}" data-arg="${arg}" data-tip="${tip}" aria-label="${tip}" aria-pressed="${on}">${I(icon)}</button>`;
  $('#vtoolbar').innerHTML = b('view', 'front', 'front', 'Frontansicht (1)') + b('view', 'iso', 'cube', 'Perspektive (2)') + b('view', 'side', 'side', 'Seitenansicht (3)') + b('view', 'rear', 'rear', 'Rückansicht (4)', false, 'vt-opt') + b('view', 'top', 'top', 'Draufsicht (5)', false, 'vt-opt')
    + '<span class="sep"></span>' + b('tgl', 'frontOpen', 'door', 'Fronttüren öffnen (T)', o('frontOpen')) + b('tgl', 'rearOpen', 'doorRear', 'Rücktüren öffnen', o('rearOpen'), 'vt-opt') + b('tgl', 'sidesHidden', 'walls', 'Seitenwände ausblenden (W)', o('sidesHidden')) + b('tgl', 'dims', 'ruler', 'Maße anzeigen (M)', o('dims'))
    + '<span class="sep"></span>' + b('env', '', 'dc', o('env') === 'dc' ? 'Studio-Umgebung' : 'Rechenzentrum-Umgebung', o('env') === 'dc') + b('tgl', 'autoRotate', 'rotate', 'Auto-Rotation', o('autoRotate'), 'vt-opt') + b('shot', '', 'camera', 'Rendering speichern (PNG)');
}

document.addEventListener('keydown', ev => {
  const tag = (ev.target.tagName || '').toLowerCase();
  if (['input', 'textarea', 'select'].includes(tag)) return;
  const mod = ev.metaKey || ev.ctrlKey;
  if (mod && ev.key.toLowerCase() === 'z' && ui.view === 'config') { ev.preventDefault(); ev.shiftKey ? redo() : undo(); return; }
  if (mod && ev.key.toLowerCase() === 'y') { ev.preventDefault(); redo(); return; }
  if (ev.key === 'Escape') { closeModals(); return; }
  if (mod || ev.altKey || ui.view !== 'config' || document.querySelector('.modal.show')) return;
  const views = { '1': 'front', '2': 'iso', '3': 'side', '4': 'rear', '5': 'top' };
  if (views[ev.key]) Scene3D.setView(views[ev.key]);
  else if (ev.key === 't' || ev.key === 'T') { Scene3D.setOpt('frontOpen', !Scene3D.getOpt('frontOpen')); renderToolbar(); }
  else if (ev.key === 'w' || ev.key === 'W') { Scene3D.setOpt('sidesHidden', !Scene3D.getOpt('sidesHidden')); renderToolbar(); }
  else if (ev.key === 'm' || ev.key === 'M') { Scene3D.setOpt('dims', !Scene3D.getOpt('dims')); renderToolbar(); }
  else if ((ev.key === 'Delete' || ev.key === 'Backspace') && ui.selected) {
    const d = state.devices.find(x => x.id === ui.selected);
    if (d && !DEVICES[d.type].system) { const id = ui.selected; ui.selected = null; commit(n => { n.devices = n.devices.filter(x => x.id !== id); }); }
  }
});

/* ---------- Modale Dialoge ---------- */
function openModal(id, html) { const m = $('#' + id); m.innerHTML = html; m.classList.add('show'); const f = m.querySelector('input,button'); f && setTimeout(() => f.focus(), 30); }
function closeModals() { document.querySelectorAll('.modal.show').forEach(m => m.classList.remove('show')); }
document.querySelectorAll('.modal').forEach(m => m.addEventListener('mousedown', ev => { if (ev.target === m) closeModals(); }));

function bomTable(b) {
  let g = null, rows = '';
  b.lines.forEach(l => {
    if (l.group !== g) { g = l.group; rows += `<tr class="grp"><td colspan="4">${esc(g)}</td></tr>`; }
    rows += `<tr><td>${esc(l.name)}${l.detail ? `<small>${esc(l.detail)}</small>` : ''}${l.code ? `<small class="num">${esc(l.code)}</small>` : ''}</td><td class="r num">${l.qty}</td><td class="r num">${fmtEUR(l.unit)}</td><td class="r num">${fmtEUR(l.total)}</td></tr>`;
  });
  return `<div class="bom-wrap"><table class="bom"><thead><tr><th>Position</th><th class="r">Menge</th><th class="r">Einzel</th><th class="r">Gesamt</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td colspan="3">Summe netto</td><td class="r num">${fmtEUR(b.net)}</td></tr>
    ${b.discount ? `<tr><td colspan="3">Mengenrabatt Schränke (ab ${PRICES.volumeDiscount.from} Stk., ${PRICES.volumeDiscount.pct * 100} %)</td><td class="r num">− ${fmtEUR(b.discount)}</td></tr>` : ''}
    <tr><td colspan="3">zzgl. MwSt. ${Math.round(BRAND.vat * 100)} %</td><td class="r num">${fmtEUR(b.vat)}</td></tr>
    <tr class="total"><td colspan="3">Gesamt brutto${b.onRequest ? ' (zzgl. Positionen a. A.)' : ''}</td><td class="r num">${fmtEUR(b.gross)}</td></tr></tfoot></table></div>`;
}
function specRows(s) {
  const S = SERIES[s.series], m = metrics(s), dl = delivery(s);
  return [
    ['Baureihe', `${S.name} (${S.family})`],
    ['Abmessungen B × H × T', `${dimsTxt(s)}${BASES[s.base].h ? ` + ${BASES[s.base].name}` : ''}`],
    ['Höheneinheiten', `${s.he} HE (${m.usedU} belegt)`],
    ['Anzahl', m.racks > 1 ? `${m.racks} (${s.rows} Reihe${s.rows > 1 ? 'n' : ''} à ${s.racksPerRow}${s.sides === 'bay' ? ', angereiht' : ''})` : '1'],
    ['Farbe / Schutzart', `${COLORS[s.color].ral} ${COLORS[s.color].name} · ${S.ip}`],
    ['Türen', `Front ${DOORS[s.doorFront].name}${s.doorRear !== 'none' ? `, Rück ${DOORS[s.doorRear].name}` : ''}${s.doorStyle === 'double' ? ', zweiflügelig' : ''}${s.compartments > 1 ? `, ${s.compartments} Abteile` : ''}`],
    ['Schließsystem', LOCKS[s.lock].name],
    ['Aufstellung', BASES[s.base].name],
    ['Klimatisierung', COOLING[s.cooling].name + (s.containment !== 'none' ? ` + ${s.containment === 'cold' ? 'Kaltgang' : 'Warmgang'}einhausung` : '')],
    ['Stromverteilung', s.pdu.cls === 'none' ? '–' : `${s.pdu.count}× xFlex ${PDU_CLASSES[s.pdu.cls].name}, ${PDU_SUPPLY[s.pdu.supply].name}, ${PDU_OUTLETS[s.pdu.mount][s.pdu.outlets].name}`],
    ['Monitoring', s.rms === 'none' ? '–' : `${RMS_UNITS[s.rms].name} + ${Object.entries(s.sensors).map(([k, n]) => `${n}× ${SENSORS[k].name}`).join(', ') || 'keine Sensoren'}`],
    ['Brandschutz', s.fire ? 'Brandfrüherkennung mit Löschsystem' : '–'],
    ['IT-Last / Kühlleistung', `${fmtKW(m.itW)} / ${s.cooling === 'dlc' ? 'bis 150 kW' : fmtKW(m.coolW)}`],
    ['Gewicht je Schrank', `ca. ${fmtNum(m.totalKg)} kg`],
    ['Lieferzeit (Richtwert)', `${dl.days} (${dl.label})`],
    ['Konfigurationscode', configCode(s)],
  ];
}

function openSummary() {
  const s = state, b = bom(s);
  const img = Scene3D.snapshot('iso', 900, 1200);
  const dev = s.devices.slice().sort((a, b2) => b2.u - a.u);
  openModal('modalSummary', `<div class="modal-card"><div class="modal-head"><div class="grow"><h2 id="sumTitle">Stückliste &amp; Zusammenfassung</h2><p>${esc(configTitle(s))}</p></div><button class="icon-btn" data-act="closeModal" aria-label="Schließen">${I('x')}</button></div>
    <div class="modal-body"><div class="sum-grid"><div><div class="sum-shot"><img src="${img}" alt="3D-Ansicht der Konfiguration"></div>
      <table class="spec-table" style="margin-top:14px">${specRows(s).map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('')}</table></div>
      <div>${bomTable(b)}
      <h3 style="font-size:13px;margin:22px 0 8px">Belegungsplan (je Schrank)</h3>
      <div class="bom-wrap"><table class="bom"><thead><tr><th>HE</th><th>Gerät</th><th class="r">Leistung</th><th class="r">Gewicht</th></tr></thead><tbody>${dev.map(d => { const D = DEVICES[d.type]; return `<tr><td class="num">${d.u}${D.u > 1 ? '–' + (d.u + D.u - 1) : ''}</td><td>${esc(D.name)}${D.system ? ' <small style="display:inline">(System)</small>' : ''}</td><td class="r num">${D.w ? fmtNum(D.w) + ' W' : '–'}</td><td class="r num">${fmtNum(D.kg, 1)} kg</td></tr>`; }).join('') || '<tr><td colspan="4">Keine Geräte bestückt</td></tr>'}</tbody></table></div>
      <p class="note" style="margin-top:14px">Alle Preise sind unverbindliche Netto-Richtpreise zur Budgetierung. Verbindliche Preise, Artikelnummern und Lieferzeiten erhalten Sie mit dem Angebot. Technische Daten nach Herstellerangaben, Stand ${BRAND.dataDate}.</p></div></div></div>
    <div class="modal-foot"><span class="grow">Code: <span class="num">${configCode(s)}</span></span><button class="btn" data-act="exportJson">${I('download')} JSON</button><button class="btn" data-act="copyLink">${I('link')} Link kopieren</button><button class="btn" data-act="print">${I('file')} PDF / Drucken</button><button class="btn primary" data-act="openRequest">${I('send')} Angebot anfragen</button></div></div>`);
}

function openRequest() {
  closeModals();
  const s = state, b = bom(s);
  openModal('modalRequest', `<form class="modal-card narrow" id="reqForm" novalidate><div class="modal-head"><div class="grow"><h2 id="reqTitle">Angebot anfragen</h2><p>${esc(configTitle(s))} · ${metrics(s).racks} Stk. · Richtpreis ${fmtEUR(b.netAfter)} netto</p></div><button type="button" class="icon-btn" data-act="closeModal" aria-label="Schließen">${I('x')}</button></div>
    <div class="modal-body"><div class="form-grid">
      <label>Firma *<input name="company" required autocomplete="organization"></label>
      <label>Ansprechpartner *<input name="name" required autocomplete="name"></label>
      <label>E-Mail *<input name="email" type="email" required autocomplete="email"></label>
      <label>Telefon<input name="phone" type="tel" autocomplete="tel"></label>
      <label>Projekt / Standort<input name="project" placeholder="z. B. Serverraum Neubau, Halle 3"></label>
      <label>Wunschtermin<input name="date" type="month"></label>
      <label class="full">Nachricht<textarea name="msg" placeholder="Besondere Anforderungen, Montage, Einbringung, Schließanlage …"></textarea></label>
      <label class="full consent"><input type="checkbox" name="consent" required> Ich bin einverstanden, dass meine Angaben zur Bearbeitung der Anfrage verwendet werden. *</label>
    </div><p class="note" style="margin-top:12px">${BRAND.email ? `Die Anfrage wird in Ihrem E-Mail-Programm an ${esc(BRAND.email)} vorbereitet – inklusive Konfigurationslink und Stückliste.` : 'Die Anfrage wird mit Konfigurationslink und Stückliste in die Zwischenablage kopiert und die Konfiguration als JSON gespeichert, sodass Sie sie an Ihren Ansprechpartner senden können.'}</p></div>
    <div class="modal-foot"><span class="grow"></span><button type="button" class="btn" data-act="closeModal">Abbrechen</button><button type="submit" class="btn primary">${I(BRAND.email ? 'mail' : 'copy')} ${BRAND.email ? 'E-Mail vorbereiten' : 'Anfrage kopieren'}</button></div></form>`);
  $('#reqForm').addEventListener('submit', ev => {
    ev.preventDefault();
    const f = ev.target;
    const bad = [...f.querySelectorAll('[required]')].find(i => (i.type === 'checkbox' ? !i.checked : !i.value.trim()) || (i.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.value)));
    if (bad) { bad.focus(); bad.style.borderColor = 'var(--err)'; toast('Bitte Pflichtfelder prüfen'); return; }
    const d = Object.fromEntries(new FormData(f));
    const text = requestText(d);
    if (BRAND.email) {
      location.href = `mailto:${encodeURIComponent(BRAND.email)}?subject=${encodeURIComponent('Angebotsanfrage ' + configCode(state))}&body=${encodeURIComponent(text)}`;
    } else {
      navigator.clipboard?.writeText(text).catch(() => {});
      exportJson();
    }
    closeModals(); toast('Anfrage vorbereitet – vielen Dank!');
  });
}
function requestText(d) {
  const s = state, b = bom(s);
  const lines = [
    'ANGEBOTSANFRAGE – RACK-KONFIGURATION', '',
    `Firma: ${d.company}`, `Ansprechpartner: ${d.name}`, `E-Mail: ${d.email}`, d.phone ? `Telefon: ${d.phone}` : null, d.project ? `Projekt/Standort: ${d.project}` : null, d.date ? `Wunschtermin: ${d.date}` : null, '',
    'KONFIGURATION', ...specRows(s).map(([k, v]) => `• ${k}: ${v}`), '',
    'STÜCKLISTE (Richtpreise netto)', ...b.lines.map(l => `• ${l.qty} × ${l.name}${l.detail ? ' (' + l.detail + ')' : ''} – ${fmtEUR(l.total)}`),
    b.discount ? `• Mengenrabatt: −${fmtEUR(b.discount)}` : null,
    `Summe netto: ${fmtEUR(b.netAfter)}${b.onRequest ? ' zzgl. Positionen a. A.' : ''}`, '',
    'BELEGUNG JE SCHRANK', ...s.devices.slice().sort((a, c) => c.u - a.u).map(x => `• HE ${x.u}: ${DEVICES[x.type].name}`), '',
    d.msg ? 'NACHRICHT\n' + d.msg + '\n' : null,
    'Konfiguration öffnen: ' + location.href.split('#')[0] + '#c=' + encodeState(s),
  ];
  return lines.filter(l => l !== null).join('\n');
}

function openInfo() {
  openModal('modalInfo', `<div class="modal-card narrow"><div class="modal-head"><div class="grow"><h2 id="infoTitle">Datengrundlage &amp; Hinweise</h2><p>Stand ${BRAND.dataDate}</p></div><button class="icon-btn" data-act="closeModal" aria-label="Schließen">${I('x')}</button></div>
  <div class="modal-body" style="font-size:13px;line-height:1.6;color:var(--text-2)">
    <p>Die Baureihen, Maße und Optionen basieren auf öffentlich verfügbaren Herstellerangaben der SCHÄFER IT-Systems (Betzdorf/Sieg, Teil der SCHÄFER WERKE Gruppe) sowie auf Datenblättern von Fachhändlern. Dieser Konfigurator ist ein unabhängiges Planungswerkzeug; Produkt- und Markennamen gehören ihren jeweiligen Inhabern.</p>
    <p><b>Kernaussagen:</b> IS-1 mit 25/38/43/47 HE (56 HE projektbezogen), statisch bis 18.000 N, IP20 oder IP54, Türen perforiert mit 81 % freiem Querschnitt, Öffnungswinkel 240° (180° angereiht), Frontrahmenabstand 112 mm, RAL 7035/9005. PX Rack 25/43 HE, 600/800 × 600–1.000 mm, 750 kg, IP20, RAL 7035. NT Box 6–21 HE als Wand- oder Standgehäuse, Öffnungswinkel 110°. Lieferzeiten Standard 5–10, konfiguriert 10–15, projektspezifisch 30–40 Arbeitstage.</p>
    <p><b>Richtwerte & Annahmen:</b> Preise sind aus Händler-Listenpreisen abgeleitete Budgetwerte. Kühlleistungen passiver Lösungen, Leergewichte sowie Leistungs- und Gewichtsangaben der Kundengeräte sind typische Planungswerte und ersetzen keine Fachplanung (Statik, Elektro, Klima, Brandschutz).</p>
    <ul class="src-list">
      <li><a href="https://www.schaefer-it-systems.com/en/offer/rack/server-cabinets/" target="_blank" rel="noopener">Server cabinets – Herstellerseite</a></li>
      <li><a href="https://www.schaefer-it-systems.com/en/offer/rack/server-rack-is-1/" target="_blank" rel="noopener">Server rack IS-1</a> · <a href="https://www.schaefer-it-systems.com/en/offer/rack/enclosure-ip54/" target="_blank" rel="noopener">Enclosure IP54</a></li>
      <li><a href="https://www.schaefer-it-systems.com/en/offer/network-technology/px-rack/" target="_blank" rel="noopener">PX Rack</a> · <a href="https://www.schaefer-it-systems.com/en/offer/network-technology/nt-box/" target="_blank" rel="noopener">NT Box</a></li>
      <li><a href="https://www.schaefer-it-systems.com/en/offer/it-power/xflex-rack-pdu/" target="_blank" rel="noopener">xFlex Rack PDU</a> · <a href="https://www.schaefer-it-systems.com/en/offer/monitoring/rack-and-room-monitoring-system/" target="_blank" rel="noopener">Rack &amp; Room Monitoring</a></li>
      <li><a href="https://www.schaefer-it-systems.com/en/offer/cooling/protectacool-rack/" target="_blank" rel="noopener">ProtectaCool Rack</a> · <a href="https://www.schaefer-it-systems.com/en/offer/cooling/air-cooling/" target="_blank" rel="noopener">Air Cooling</a></li>
      <li><a href="https://www.schaefer-it-systems.com/en/offer/security/intelligent-door-locking-systems/" target="_blank" rel="noopener">iQdata e-lock</a> · <a href="https://www.schaefer-it-systems.com/en/offer/security/early-fire-detection/" target="_blank" rel="noopener">Brandfrüherkennung</a></li>
    </ul></div>
  <div class="modal-foot"><button class="btn" data-act="closeModal">Schließen</button></div></div>`);
}

function exportJson() {
  const o = { generator: 'Rack-Konfigurator 3D', created: new Date().toISOString(), code: configCode(state), title: configTitle(state), config: JSON.parse(JSON.stringify(state)), bom: bom(state), metrics: metrics(state), link: location.href.split('#')[0] + '#c=' + encodeState(state) };
  delete o.config._dropped; delete o.config._sysDropped;
  const blob = new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `rack-konfiguration-${configCode(state)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function copyLink() {
  const url = location.href.split('#')[0] + '#c=' + encodeState(state);
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('Link zur Konfiguration kopiert'), () => { prompt('Link kopieren:', url); });
}
function printSheet() {
  const s = state, b = bom(s), v = validate(s);
  const img = Scene3D.snapshot('iso', 900, 1200);
  const date = new Date().toLocaleDateString('de-DE');
  $('#print').innerHTML = `<div class="p-head"><div><h1>Rack-Konfiguration</h1><div class="muted">${esc(configTitle(s))}</div></div><div style="text-align:right"><b>${esc(BRAND.name)}</b><br><span class="muted">${date} · ${configCode(s)}</span></div></div>
    <div class="p-grid"><div><img src="${img}" alt=""><div class="p-elev" style="margin-top:5mm;color:#333">${elevationSVG(s, { width: 170 })}</div></div>
    <div><h2 style="margin-top:0">Technische Daten</h2><table>${specRows(s).map(([k, v2]) => `<tr><td class="muted" style="width:38%">${k}</td><td>${esc(v2)}</td></tr>`).join('')}</table>
    <h2>Prüfergebnis</h2><table>${v.map(c => `<tr><td style="width:14mm"><b>${{ ok: 'OK', err: 'Fehler', warn: 'Hinweis', info: 'Info' }[c.level]}</b></td><td>${esc(c.text)}</td></tr>`).join('')}</table></div></div>
    <div class="avoid"><h2>Stückliste (Richtpreise netto)</h2><table><thead><tr><th>Position</th><th class="r">Menge</th><th class="r">Einzel</th><th class="r">Gesamt</th></tr></thead><tbody>${b.lines.map(l => `<tr><td>${esc(l.name)}<br><span class="muted">${esc(l.detail || '')}</span></td><td class="r">${l.qty}</td><td class="r">${fmtEUR(l.unit)}</td><td class="r">${fmtEUR(l.total)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="3">Summe netto</td><td class="r">${fmtEUR(b.net)}</td></tr>${b.discount ? `<tr><td colspan="3">Mengenrabatt</td><td class="r">− ${fmtEUR(b.discount)}</td></tr>` : ''}<tr><td colspan="3">MwSt. ${Math.round(BRAND.vat * 100)} %</td><td class="r">${fmtEUR(b.vat)}</td></tr><tr><td colspan="3"><b>Gesamt brutto</b></td><td class="r"><b>${fmtEUR(b.gross)}</b></td></tr></tfoot></table></div>
    <p class="muted" style="margin-top:6mm;font-size:8pt">Unverbindliche Richtpreise zur Budgetplanung. Technische Daten nach öffentlich verfügbaren Herstellerangaben (Stand ${BRAND.dataDate}); Kühl-, Gewichts- und Leistungswerte sind Planungsrichtwerte.</p>
    <p class="muted" style="font-size:7pt;word-break:break-all;margin-top:2mm">Konfiguration online: ${esc(location.href.split('#')[0])}#c=${encodeState(s)}</p>`;
  setTimeout(() => window.print(), 60);
}

let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }

/* ---------- Start ---------- */
function applyTheme() {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  $('#btnTheme').innerHTML = I(dark ? 'sun' : 'moon');
}
$('#btnTheme').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('rk-theme', document.documentElement.dataset.theme); } catch (e) {}
  applyTheme();
});
try { const t = localStorage.getItem('rk-theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) {}
$('#brandName').textContent = BRAND.name;
$('#brandSub').textContent = BRAND.sub;
$('#btnUndo').innerHTML = I('undo'); $('#btnRedo').innerHTML = I('redo');
$('#btnUndo').addEventListener('click', undo); $('#btnRedo').addEventListener('click', redo);
$('#btnShare').innerHTML = I('link') + '<span>Teilen</span>'; $('#btnShare').addEventListener('click', copyLink);
$('#btnPdf').innerHTML = I('file') + '<span>PDF</span>'; $('#btnPdf').addEventListener('click', printSheet);
$('#btnSummary').addEventListener('click', () => ui.view === 'config' ? openRequest() : setView('config'));
applyTheme();
renderToolbar();
renderOverview();
{ const hint = $('#vpHint'); const hide = () => { hint.classList.add('fade'); }; document.querySelector('#viewport canvas').addEventListener('pointerdown', hide, { once: true }); setTimeout(hide, 12000); }
renderAll({ refit: true });
setView(/c=/.test(location.hash) ? 'config' : 'overview', { initial: true });
window.addEventListener('hashchange', () => {
  const m = location.hash.match(/c=([\w-]+)/); if (!m) return;
  const dec = decodeState(m[1]); if (!dec) return;
  const n = normalize(dec);
  if (encodeState(n) !== encodeState(state)) { state = n; renderAll({ refit: true }); }
});

/* ---------- Öffentliche API (Einbettung, CRM-Anbindung, Tests) ---------- */
window.RackConfigurator = {
  get state() { return clone(state); },
  set(patch) { commit(patch, { refit: true }); },
  load(preset) { if (PRESETS[preset]) { state = normalize({ ...clone(PRESETS[preset].state), preset }); renderAll({ refit: true }); } },
  bom: () => bom(state), metrics: () => metrics(state), validate: () => validate(state),
  view: v => Scene3D.setView(v), option: (k, v) => { Scene3D.setOpt(k, v); renderToolbar(); },
  snapshot: (view = 'iso', w = 1200, h = 1200) => Scene3D.snapshot(view, w, h),
  shareUrl: () => location.href.split('#')[0] + '#c=' + encodeState(state),
};
