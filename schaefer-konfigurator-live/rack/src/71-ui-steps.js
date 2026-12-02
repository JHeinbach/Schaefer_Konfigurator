/* =====================================================================
   UI – Schritte 8–10: Bestückung (HE-Planer), Zubehör, Übersicht
   sowie Optimierungsdialog
   ---------------------------------------------------------------------
   Inhalt
     1. Schritt 8: Bestückung (HE-Planer: Geräte in Höheneinheiten setzen und verschieben)
     2. Schritt 9: Zubehör
     3. Schritt 10: Übersicht
     4. Optimierungsdialog (vorher/nachher aus optimizePlan)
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
      rows += `<div class="he" style="min-height:${D.u * ROW_PX}px"><span class="u">${u}</span><div class="dev${sys ? ' sys' : ''}" style="--c:${c};height:${D.u * ROW_PX - 2}px" data-dev="${d.id}" aria-selected="${App.ui.sel === d.id}" tabindex="0" title="${esc(D.name)} · HE ${d.u}${D.u > 1 ? '–' + (d.u + D.u - 1) : ''}">
        ${sys ? '' : icon('drag', 's')}<span class="nm">${esc(D.short || D.name)}</span><span class="meta">${sys ? 'automatisch' : esc(devMeta(d))}</span>${sys ? '' : `<button class="x" data-act="devDel" data-arg="${d.id}" aria-label="${esc(D.name)} entfernen">${icon('x', 's')}</button>`}</div></div>`;
      u -= D.u - 1;
    } else if (!occ[u]) rows += `<div class="he"><span class="u">${u}</span><div class="slot" data-u="${u}"></div></div>`;
  }
  const sel = s.devices.find(d => d.id === App.ui.sel);
  const selHtml = sel ? (() => { const D = DEVICES[sel.type]; return `<section class="sec"><div class="sec-h"><h3>${esc(D.name)}</h3><span class="val">HE ${sel.u}${D.u > 1 ? '–' + (sel.u + D.u - 1) : ''}</span></div>
    <p class="std-note">${icon('info', 's')}<span>${esc(devMeta(sel))}${D.d ? ` · ${fmtNum(D.d)} mm tief` : ''}${D.art ? ` · Art.-Nr. ${esc(D.art)}` : ''}</span></p>
    <div class="seg" style="margin-top:10px"><button data-act="devMove" data-arg="1">${icon('up', 's')} Höher</button><button data-act="devMove" data-arg="-1">${icon('down', 's')} Tiefer</button><button data-act="devDup">${icon('copy', 's')} Duplizieren</button><button data-act="devDel" data-arg="${sel.id}">${icon('trash', 's')} Entfernen</button></div></section>`; })() : '';
  return `<div class="optimize"><div><div class="t">Automatisch optimieren</div><div class="d">Belegung, Blindplatten, PDU, Tiefe und Kühlung in einem Schritt</div></div><button class="btn sm" data-act="optimize">${icon('wand', 's')} Optimieren</button></div>
    <section class="sec" style="border-top:0;padding-top:18px">${meter('Belegte Höheneinheiten', m.usedU, s.he, 'HE')}<p class="hint">${m.freeU} HE frei${gaps ? ` in ${plural(gaps, 'Lücke', 'Lücken')}` : ''} · IT-Last <b>${fmtKW(m.itW)}</b> · Zuladung <b>${fmtNum(m.devKg)} kg</b></p></section>
    ${selHtml}
    <section class="sec"><div class="sec-h"><h3>19"-Ebene</h3><span class="val">HE ${s.he} oben · HE 1 unten</span></div><div class="rackcol"><div class="he-list" id="heList">${rows}</div></div><p class="hint">Geräte greifen und auf ein anderes Gerät ziehen = Plätze tauschen, auf eine freie HE = verschieben. Ausgewähltes Gerät mit ↑ ↓ verschieben, Entf entfernt.</p></section>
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
  // Umsortieren mit dem Zeiger (Maus, Stift, Finger): Gerät greifen, über ein anderes Gerät = tauschen, über freie HE =
  // verschieben. Ein Abbild folgt dem Zeiger, das Ziel leuchtet auf; danach gleiten alle Geräte an ihren neuen Platz (FLIP).
  let g = null, eatClick = false;
  const flip = fn => {
    const before = new Map($$('#heList .dev').map(el => [el.dataset.dev, el.getBoundingClientRect().top]));
    fn();
    for (const el of $$('#heList .dev')) { const t = before.get(el.dataset.dev); if (t == null) continue; const dy = t - el.getBoundingClientRect().top; if (Math.abs(dy) > 1) el.animate([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.22,1,.36,1)' }); }
  };
  const mark = t => { if (!g || g.target === t) return; g.target && g.target.classList.remove('swap-target', 'drop'); g.target = t; if (t) t.classList.add(t.classList.contains('slot') ? 'drop' : 'swap-target'); };
  box.addEventListener('pointerdown', e => {
    const dev = e.target.closest && e.target.closest('#heList .dev:not(.sys)');
    if (!dev || e.button > 0 || e.target.closest('button')) return;
    g = { dev, id: dev.dataset.dev, x: e.clientX, y: e.clientY, pid: e.pointerId, moving: false, target: null };
  });
  addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.pid) return;
    if (!g.moving) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
      const r = g.dev.getBoundingClientRect(); g.moving = true; g.rect = r;
      g.ghost = g.dev.cloneNode(true); g.ghost.classList.add('dev-ghost'); g.ghost.removeAttribute('data-dev');
      Object.assign(g.ghost.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      document.body.append(g.ghost); g.dev.classList.add('lifted'); document.documentElement.classList.add('dev-dragging');
    }
    e.preventDefault();
    g.ghost.style.transform = `translate3d(0, ${e.clientY - g.y}px, 0) scale(1.02)`;
    const hit = document.elementFromPoint(g.rect.left + g.rect.width / 2, e.clientY);
    const t = hit && hit.closest('#heList .dev:not(.sys), #heList .slot');
    mark(t && t !== g.dev ? t : null);
    const col = g.dev.closest('.rackcol'); if (col) { const cr = col.getBoundingClientRect(); if (e.clientY < cr.top + 36) col.scrollTop -= 10; else if (e.clientY > cr.bottom - 36) col.scrollTop += 10; }
  }, { passive: false });
  const end = (e, ok) => {
    if (!g || e.pointerId !== g.pid) return;
    const cur = g; g = null;
    if (!cur.moving) return;   // nur ein Klick: Auswahl übernimmt der Klick-Handler
    eatClick = true; setTimeout(() => { eatClick = false; }, 0);
    cur.ghost.remove(); cur.dev.classList.remove('lifted'); document.documentElement.classList.remove('dev-dragging');
    const t = cur.target; if (t) t.classList.remove('swap-target', 'drop');
    if (!ok || !t) return;
    flip(() => (t.classList.contains('slot') ? moveDeviceTo(cur.id, +t.dataset.u) : swapDevices(cur.id, t.dataset.dev)));
  };
  addEventListener('pointerup', e => end(e, true));
  addEventListener('pointercancel', e => end(e, false));
  box.addEventListener('click', e => { if (eatClick) { e.stopPropagation(); e.preventDefault(); eatClick = false; } }, true);
  // Zubehörsuche: der Abschnitt wird angepasst, das Eingabefeld bleibt samt Cursor erhalten
  let qT = null;
  box.addEventListener('input', e => { if (e.target.id !== 'accQ') return; App.ui.accQ = e.target.value; clearTimeout(qT); qT = setTimeout(renderBody, 90); });
})();
// Einbauen: das neue Gerät nimmt nur freien Platz (früher wurde es vorn eingereiht und verdrängte vorhandene Geräte).
// Erzeugt es neue Fehler (zu tief, Strom, Traglast), schlägt guardedSet die Anpassung vor, statt still zu überfüllen.
function addDevice(type, top = null) {
  const D = DEVICES[type], id = uid(), cur = App.state, name = D.short || D.name;
  const at = top ? Math.max(1, top - D.u + 1) : 0, occ = occupancy(cur);
  const free = !!at && at + D.u - 1 <= cur.he && !occ.slice(at, at + D.u).some(Boolean);
  const fn = s => { s.devices = free ? [{ id, type, u: at }, ...s.devices] : [...s.devices, { id, type, u: 0 }]; return s; };
  const probe = normalize(fn(clone(cur)));
  if (!probe.devices.some(d => d.id === id) || probe._dropped) { toast(`Kein Platz mehr: ${name} braucht ${D.u} zusammenhängende HE, frei ${metrics(cur).freeU === 1 ? 'ist 1 HE' : `sind ${metrics(cur).freeU} HE`}.`, { kind: 'err', ms: 6000 }); return; }
  guardedSet(fn, `${name} einbauen`, { done: () => { const d = App.state.devices.find(x => x.id === id); if (!d) return; App.ui.sel = id; renderBody(); highlightSelection(); toast(`${name} auf HE ${d.u}${D.u > 1 ? '–' + (d.u + D.u - 1) : ''} eingebaut`); } });
}
function moveDeviceTo(id, top) {
  const d = App.state.devices.find(x => x.id === id); if (!d) return;
  const U = DEVICES[d.type].u, u = Math.max(1, top - U + 1);
  set(s => { const it = s.devices.find(x => x.id === id); s.devices = [{ ...it, u }, ...s.devices.filter(x => x.id !== id)]; return s; });
  App.ui.sel = id; highlightSelection();
}
/* Zwei Geräte tauschen die Plätze: das obere rückt an die Unterkante des unteren, das untere schließt oben bündig ab –
   so bleibt auch bei unterschiedlicher Höhe (z. B. 1 HE ↔ 4 HE) alles lückenlos dort, wo es vorher war. */
function swapDevices(a, b) {
  const s0 = App.state, A = s0.devices.find(x => x.id === a), B = s0.devices.find(x => x.id === b);
  if (!A || !B || A === B || DEVICES[A.type].system || DEVICES[B.type].system) return;
  const [T, L] = A.u > B.u ? [A, B] : [B, A], UT = DEVICES[T.type].u, UL = DEVICES[L.type].u;
  const tNew = L.u, lNew = T.u + UT - UL;
  set(s => { const t = s.devices.find(x => x.id === T.id), l = s.devices.find(x => x.id === L.id); s.devices = [{ ...t, u: tNew }, { ...l, u: lNew }, ...s.devices.filter(x => x.id !== T.id && x.id !== L.id)]; return s; });
  App.ui.sel = a; highlightSelection();
  const nm = d => DEVICES[d.type].short || DEVICES[d.type].name;
  toast(`${nm(A)} und ${nm(B)} getauscht`, { undo: true });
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
  if (!st.ok && !qty) return `<div class="acc off" data-acc="${esc(p.id)}"><span class="pvs" data-pv="${esc(p.id)}">${icon(CAT_ICON[p.cat] || 'cube')}</span><div><div class="t">${esc(p.name)}</div><div class="d"><span class="art">${esc(art)}</span> · <span class="why">${esc(st.reason)}</span></div></div><span class="pill">nicht kombinierbar</span></div>`;
  return `<div class="acc" data-acc="${esc(p.id)}"><span class="pvs" data-pv="${esc(p.id)}">${icon(CAT_ICON[p.cat] || 'cube')}</span><div><div class="t">${esc(p.name)}</div><div class="d"><span class="art">${esc(art)}</span>${key ? ' · ' + esc(key) : ''} · <button class="info" data-prod="${esc(p.id)}">Details</button></div></div>${stepper('acc.' + p.id, qty, 0, 99, 'acc')}</div>`;
}
// Zubehör-Schritt: nur Ergänzungsartikel. Kühlsysteme, Einhausung, PDUs, Monitoring und Schließsysteme wählt man
// in ihren eigenen Schritten (dort mit Regelprüfung und Stückliste) – hier tauchen sie nicht doppelt auf.
// Gruppenschlüssel („acc:Kabelmanagement · Vertikal“) → Kategorie und Untergruppe; der Bearbeiten-Modus legt Zubehör darauf ab
const ACC_GRUPPEN = {};
const COOLING_ARTS = new Set(Object.values(COOLING).map(c => c.art).filter(Boolean));
// Echte Daten: Sockel, Lenkrollen und Anreihsatz stehen als Auswahl unter Aufstellung bzw. Anordnung – nicht doppelt im Zubehör
const ALS_AUSWAHL = new Set(['plinth', 'plinthVent', 'plinth200', 'plinth200Vent', 'castors']);
const accInStep = p => ['acc', 'inner', 'cable', 'network', 'power', 'cooling'].includes(p.cat) && !p.pdu
  && !(p.cat === 'cooling' && (p.sub !== 'Luftkühlung' || COOLING_ARTS.has(p.id)))
  && !(App.state && nurAnteros(App.state) && (ALS_AUSWAHL.has(p.model) || p.id === '506790200'))
  && !inKategorie(p);
// Artikel, die einer Möglichkeit einer eigenen Kategorie zugeordnet sind (Bearbeiten-Modus), stehen dort – nicht doppelt im Zubehör
function inKategorie(p) {
  const pos = (App.state && productOf(App.state)?.definition.positions) || [];
  return pos.some(x => { const c = String(x.sap || ''); return c === p.id || c === 'B' + p.id || (p.pimCode && c === p.pimCode); });
}
STEP_RENDER.acc = () => {
  const s = App.state, u = App.ui;
  const all = productsFor(s).filter(accInStep);
  const inCfg = Object.keys(s.accessories).map(productById).filter(Boolean);
  const cats = [...new Set(all.map(p => p.cat))];
  const q = u.accQ.trim().toLowerCase();
  let items = u.accCat === 'in' ? inCfg : u.accCat === 'fit' ? all : all.filter(p => p.cat === u.accCat);
  // wortweise suchen (alle Begriffe müssen vorkommen, Reihenfolge egal) – wie die Ausstattungssuche
  if (q) { const words = q.split(/\s+/).filter(Boolean); items = items.filter(p => { const t = (p.name + ' ' + p.id + ' ' + (p.sub || '') + ' ' + Object.values(p.specs || {}).join(' ')).toLowerCase(); return words.every(w => t.includes(w)); }); }
  const groups = new Map(); items.forEach(p => { const k = `${CATS[p.cat].name} · ${p.sub || 'Allgemein'}`; if (!groups.has(k)) { groups.set(k, []); ACC_GRUPPEN['acc:' + k] = { cat: p.cat, sub: p.sub || 'Allgemein', name: k }; } groups.get(k).push(p); });
  // Feste Reihenfolge der Gruppen: nach Bereich, darin nach Name – unabhängig davon, welcher Artikel zuerst kommt
  const catOrder = Object.keys(CATS), sorted = [...groups].sort((a, b) => catOrder.indexOf(a[1][0].cat) - catOrder.indexOf(b[1][0].cat) || a[0].localeCompare(b[0], 'de'));
  groups.clear(); for (const [k, list] of sorted) groups.set(k, list);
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
