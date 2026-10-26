/* =====================================================================
   UI – Ausstattung im Stil des Porsche-Konfigurators (wie Rack-Konfigurator)
   • Jede Option ist anklickbar. Ob sie reibungslos passt, sieht man vorher:
     normal = passt · Hinweis = passt mit automatischer Anpassung ·
     leicht ausgegraut = erfordert Änderungen.
   • Klick auf eine nicht passende Option → Machbarkeitsdialog: welche
     Änderungen nötig sind (über die Regel-Engine), Preiswirkung, Begründung –
     übernehmen oder abbrechen.
   • (i) öffnet ein Info-Panel mit Bild, Beschreibung, Daten und Preis.
   ---------------------------------------------------------------------
   Inhalt
     1. Änderungsliste zwischen zwei Auswahlen
     2. Machbarkeit (passt / mit Anpassung / Konflikt)
     3. Begründung je Option (optionReason) – kommt aus Regeltext oder Lieferprogramm
     4. Machbarkeitsdialog mit „Warum?“ je angepasster Ausstattung
     5. Bausteine: Kacheln, Zeilen, Chips, Farbfelder, Gruppen
     6. Info-Panel
   ===================================================================== */

/* ---------- Änderungsliste zwischen zwei Auswahlen ---------- */
function stateDiff(a, b) {
  const out = [], sb = evalState(b).state;
  for (const ch of DEF.characteristics || []) {
    if (ch.scene || ch.internal) continue;
    const k = ch.id; if (eq(String(a[k]), String(b[k]))) continue;
    if (sb[k] && sb[k].hidden) continue;   // ausgeblendete Merkmale fallen auf ihren neutralen Wert – das zeigen die Positionen
    out.push({ k, label: ch.name, from: nameOfV(ch, a[k]), to: nameOfV(ch, b[k]), w: 1, kind: 'change' });
  }
  const la = bom(a).lines, lb = bom(b).lines, key = l => l.pos + '|' + l.id;
  const ka = new Map(la.map(l => [key(l), l])), kb = new Map(lb.map(l => [key(l), l]));
  for (const [k, l] of kb) if (!ka.has(k) && l.role !== 'main') out.push({ k: 'pos:' + k, label: l.group, from: '–', to: `${l.qty > 1 ? l.qty + ' × ' : ''}${l.name}`, kind: 'add', line: l });
  for (const [k, l] of ka) if (!kb.has(k) && l.role !== 'main') out.push({ k: 'pos:' + k, label: l.group, from: `${l.qty > 1 ? l.qty + ' × ' : ''}${l.name}`, to: 'entfällt', kind: 'remove', line: l });
  return out;
}

/* ---------- Machbarkeit ---------- */
const Feas = (() => {
  let memo = new Map(), memoFor = '';
  // Ist der Wert nach Regeln und Artikeltabelle frei wählbar?
  function allowedNow(k, v) {
    const s = App.ev.state[k]; if (!s) return true;
    if (s.allowed) return s.allowed.includes(String(v));
    const n = Number(v); return !(s.max != null && n > s.max) && !(s.min != null && n < s.min);
  }
  function evalPatch(patch) {
    const cur = App.state, sk = JSON.stringify(cur);
    if (sk !== memoFor) { memo = new Map(); memoFor = sk; }
    const pk = JSON.stringify(patch); if (memo.has(pk)) return memo.get(pk);
    const keys = Object.keys(patch);
    const n = evalState(Object.assign(clone(cur), patch), keys).values;
    const kept = keys.every(k => String(n[k]) === String(patch[k]));
    let res;
    if (!kept) res = { st: 'conflict', state: null };
    else {
      const ch = stateDiff(cur, n).filter(c => !(c.k in patch));
      const nb = bom(n), cb = App.bom;
      const free = keys.every(k => allowedNow(k, patch[k]));
      res = { st: !free ? 'conflict' : ch.length ? 'adjust' : 'ok', state: n, changes: ch, delta: nb.complete && cb.complete ? nb.netAfter - cb.netAfter : null };
    }
    memo.set(pk, res); return res;
  }
  // Alternativen je geändertem Merkmal (Porsche: „Erforderliche Auswahl – bitte wählen Sie zwischen möglichen Ausstattungen“)
  function alternatives(patch, next) {
    const cur = App.state, out = [], keys = Object.keys(patch);
    for (const c of stateDiff(cur, next)) {
      if (c.kind !== 'change' || c.k in patch) continue;
      const ch = charById(c.k); if (!ch || ch.type === 'quantity' || ch.type === 'text') continue;
      const opts = [];
      for (const v of ch.values || []) {
        const n = String(next[c.k]) === String(v.id) ? next : evalState(Object.assign(clone(next), { [c.k]: v.id }), [...keys, c.k]).values;
        if (keys.every(k => String(n[k]) === String(patch[k])) && String(n[c.k]) === String(v.id) && String(cur[c.k]) !== String(v.id)) opts.push({ v: v.id, n });
      }
      if (opts.length > 1) out.push({ k: c.k, label: c.label, fmt: v => nameOfV(ch, v), opts });
    }
    return out;
  }
  return { eval: evalPatch, alternatives, allowedNow };
})();
// Begründung, warum eine Auswahl Änderungen erfordert (Regeltext bzw. Artikeltabelle)
function optionReason(s, patch) {
  const [k, v] = Object.entries(patch)[0] || []; const st = App.ev && App.ev.state[k];
  return st && st.reasons ? (st.reasons[String(v)] || (st.allowed ? '' : (Number(v) > st.max ? st.reasons.max : st.reasons.min)) || '') : '';
}

/* ---------- Auswahl anwenden (mit Machbarkeitsdialog) ---------- */
function openFly(html) { closeOverlays(true); const f = $('#feasFly'); f.innerHTML = html; $('#scrim').classList.add('on'); lockScroll(true); f.classList.add('on'); const b = f.querySelector('.btn.primary, .xbtn'); b && b.focus({ preventScroll: true }); }
async function trySet(patch, label) {
  const r = Feas.eval(patch);
  if (r.st === 'ok') { set(patch); return; }
  openFeas(patch, r.state, label);
}
// Bild einer gewählten Option (für „Ihre Auswahl“)
function patchVisual(patch, next) {
  const [k, v] = Object.entries(patch)[0] || []; const ch = charById(k); if (!ch) return {};
  if (ch.display === 'swatches') return { swatch: swatchBg(ch, v), info: `${k}:${v}` };
  if (ch.display === 'cards' && next) return { pv: Previews.keyFor(next, k), info: `${k}:${v}`, cut: true };
  return { info: ch.type === 'choice' || !ch.type ? `${k}:${v}` : '' };
}
function openFeas(patch, next, label) {
  const cur = App.state, reason = optionReason(cur, patch) || '', f = priceFactor();
  App.feasCtx = { patch, label };
  if (!next) {
    openFly(`<button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button><div class="fly-b"><h2>In dieser Form nicht lieferbar.</h2><p class="sub">${esc(label || 'Diese Auswahl')} lässt sich mit keiner lieferbaren Kombination erreichen.</p><div class="fly-rule">${icon('info', 's')}<div><b>Warum nicht?</b><br>${esc(reason || 'Mit Ihrer übrigen Auswahl gibt es dafür keinen Artikel im Lieferprogramm.')}</div></div><p class="sub">Sonderanfertigungen sind oft möglich – das SCHÄFER-Beratungsteam prüft Ihren Wunsch individuell.</p></div>
      <div class="fly-f"><button class="btn primary" data-act="request">Beratung anfragen</button><button class="btn grey" data-act="close">Auswahl verwerfen</button><span class="grow"></span></div>`);
    return;
  }
  App.feasNext = next;
  const alts = Feas.alternatives(patch, next), altKeys = new Set(alts.map(a => a.k));
  const changes = stateDiff(cur, next).filter(c => !(c.k in patch) && !altKeys.has(c.k));
  const adds = changes.filter(c => c.kind === 'add'), rems = changes.filter(c => c.kind === 'remove'), chg = changes.filter(c => c.kind === 'change');
  const money = v => (v == null ? '' : fmtDelta(v));
  const linePrice = c => (c.line && c.line.total != null ? c.line.total * f : null);
  const nb = bom(next), known = (x, y) => x.complete && y.complete, delta = known(nb, App.bom) ? (nb.netAfter - App.bom.netAfter) * f : null;
  const vis = patchVisual(patch, next);
  // Begründung je angepasstem Merkmal (Regeltext oder Lieferprogramm) – Kunden sehen immer, WARUM sich etwas ändert
  const why = new Map((evalState(Object.assign(clone(cur), patch), Object.keys(patch)).adjustments || []).map(a => [a.c, a.reason]));
  const whyHtml = k => why.get(k) ? `<span class="why">${icon('info', 's')} ${esc(why.get(k))}</span>` : '';
  // Preis der gewählten Ausstattung selbst: angepasste Konfiguration mit und ohne diese Auswahl
  const selDelta = (() => { const back = {}; for (const k of Object.keys(patch)) back[k] = cur[k]; const n0 = evalState(Object.assign(clone(next), back), Object.keys(back)).values, b0 = bom(n0); return known(nb, b0) ? (nb.netAfter - b0.netAfter) * f : null; })();
  const sumOf = list => { const v = list.map(linePrice); return v.every(x => x != null) ? v.reduce((a, x) => a + x, 0) : null; };
  const card = (t, sub, chip, body) => `<section class="fcard"><div class="fcard-h"><div><b>${t}</b><span>${sub}</span></div>${chip != null ? `<span class="fchip num">${chip}</span>` : ''}</div>${body}</section>`;
  const media = vis.pv ? `<span class="im" data-pv="${esc(vis.pv)}"></span>` : vis.swatch ? `<span class="im"><span style="display:block;width:100%;height:100%;background:${vis.swatch}"></span></span>` : '<span hidden></span>';
  openFly(`<button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button>
    <div class="fly-b">
      <h2>Ihre Konfiguration wird angepasst.</h2>
      <p class="sub">Die gewählte Ausstattung erfordert eine Anpassung Ihrer bestehenden Konfiguration.</p>
      <h3 class="fly-h">Ihre Auswahl</h3>
      <div class="fly-sel"${vis.pv || vis.swatch ? '' : ' style="grid-template-columns:minmax(0,1fr)"'}>${media}<div><div class="t">${esc(label || 'Ihre Auswahl')}${vis.info ? `<button class="ib" data-info="${esc(vis.info)}" aria-label="Mehr Informationen">${icon('info', 's')}</button>` : ''}</div><div class="p num">${selDelta == null ? 'Preis auf Anfrage' : Math.abs(selDelta) > 0.004 ? money(selDelta) : 'ohne Aufpreis'}</div>${reason ? `<p class="sub" style="margin:8px 0 0">${esc(reason)}</p>` : ''}</div></div>
      ${alts.length ? card('Erforderliche Auswahl', 'Bitte wählen Sie zwischen möglichen Ausstattungen:', null, alts.map((g, gi) => `<div class="fsub">${esc(g.label)}</div>${g.opts.map((o, oi) => { const on = String(next[g.k]) === String(o.v), ob = bom(o.n), d = known(ob, App.bom) ? (ob.netAfter - App.bom.netAfter) * f : null; return `<div class="frow pick ${on ? 'on' : ''}" role="radio" aria-checked="${on}" tabindex="0" data-act="feasPick" data-arg="${gi}|${oi}"><span class="rw-c"></span><span>${esc(g.fmt(o.v))}</span><span class="pr num">${money(d)}</span></div>`; }).join('')}`).join('')) : ''}
      ${chg.length ? card('Angepasst', 'Diese Ausstattungen werden passend geändert.', null, chg.map(c => `<div class="frow"><span><span class="lab">${esc(c.label)}</span><s>${esc(c.from)}</s> ${esc(c.to)}${whyHtml(c.k)}</span><span></span></div>`).join('')) : ''}
      ${adds.length ? card('Neu hinzugefügt', 'Diese Ausstattungen werden zusätzlich hinzugefügt.', sumOf(adds) != null ? money(sumOf(adds)) : null, adds.map(c => `<div class="frow"><span>${esc(c.to)}</span><span class="pr num">${linePrice(c) != null ? fmtPrice(linePrice(c)) : ''}</span></div>`).join('')) : ''}
      ${rems.length ? card('Entfernt', 'Diese Ausstattungen sind nicht mit Ihrer Auswahl kombinierbar und werden entfernt.', sumOf(rems) != null ? money(-sumOf(rems)) : null, rems.map(c => `<div class="frow"><span>${esc(c.from)}${whyHtml(c.k)}</span><span class="pr num">${linePrice(c) != null ? fmtPrice(linePrice(c)) : ''}</span></div>`).join('')) : ''}
    </div>
    <div class="fly-f"><button class="btn primary" data-act="feasApply">Änderungen übernehmen</button><button class="btn grey" data-act="close">Auswahl verwerfen</button><span class="grow"></span>${delta != null ? `<div class="pc"><small>Preisänderung</small><b class="num">${money(delta)}</b></div>` : ''}</div>`);
  App.feasAlts = alts;
  Previews.observe($('#feasFly'));
}

/* ---------- Bausteine: Kacheln, Zeilen, Chips, Farbfelder, Gruppen ---------- */
function priceTag(r, checked) {
  if (checked) return '<span class="pr on">Ausgewählt</span>';
  if (r.st === 'conflict') return '<span class="pr off">Erfordert Änderungen</span>';
  if (r.delta == null) return r.st === 'adjust' ? '<span class="pr adj">mit Anpassung</span>' : '<span class="pr"></span>';
  const d = Math.round(r.delta * priceFactor() * 100) / 100;
  return `<span class="pr${r.st === 'adjust' ? ' adj' : ''}">${Math.abs(d) < 0.005 ? 'ohne Aufpreis' : fmtDelta(d)}</span>`;
}
function feasAttr(patch, label, checked) {
  const r = checked ? { st: 'ok', delta: 0 } : Feas.eval(patch);
  return { r, attrs: `data-set="${attr(patch)}" data-label="${esc(label)}" data-feas="${r.st}" aria-checked="${!!checked}" tabindex="0"` };
}
// Optionskarte mit Bild (zwei Spalten): (i) oben links auf dem Bild, Name, Preis, Auswahlfeld unten links
function tiles(items, cls = '', { multi = false } = {}) {
  return `<div class="tiles ${cls}">${items.map(it => {
    const { r, attrs } = feasAttr(it.patch, it.label || it.t, it.checked);
    const pv = it.pv || (r.state ? Previews.keyFor(r.state, Object.keys(it.patch)[0]) : it.checked ? Previews.keyFor(App.state, Object.keys(it.patch)[0]) : null);
    return `<div class="tl ${it.checked ? 'on' : ''} ${r.st}" role="${multi ? 'checkbox' : 'radio'}" ${attrs}>
      <span class="tl-img cut"${pv ? ` data-pv="${esc(pv)}"` : ''}>${it.img ? `<img src="${it.img}" alt="" loading="lazy" onerror="this.parentNode.classList.add('none');this.remove()">` : ''}</span>
      ${it.info ? `<button class="ib" data-info="${esc(it.info)}" aria-label="Mehr Informationen über ${esc(String(it.t).replace(/<[^>]+>/g, ''))}">${icon('info', 's')}</button>` : ''}
      <span class="tl-b"><span class="tl-t">${it.t}</span>${it.d ? `<span class="tl-d">${it.d}</span>` : ''}${priceTag(r, it.checked)}</span>
      <span class="tl-ck">${icon('check', 's')}</span></div>`;
  }).join('')}</div>`;
}
// Ausstattungszeile (Porsche-Liste: Auswahlfeld · Name · Info · Preis)
function rows(items, { multi = false } = {}) {
  return `<div class="rws">${items.map(it => {
    const { r, attrs } = feasAttr(it.patch, it.label || it.t, it.checked);
    return `<div class="rw ${it.checked ? 'on' : ''} ${r.st}${multi ? ' multi' : ''}${it.img ? '' : ' noimg'}" role="${multi ? 'checkbox' : 'radio'}" ${attrs}>
      <span class="rw-c"></span>${it.img ? `<span class="rw-img"><img src="${it.img}" alt="" loading="lazy" onerror="this.parentNode.remove()"></span>` : ''}
      <span class="rw-b"><span class="rw-t">${it.t}</span>${it.d ? `<span class="rw-d">${it.d}</span>` : ''}</span>
      ${it.info ? `<button class="ib" data-info="${esc(it.info)}" aria-label="Mehr Informationen über ${esc(it.t)}">${icon('info', 's')}</button>` : '<span></span>'}
      ${it.price !== undefined ? `<span class="pr">${it.price}</span>` : priceTag(r, it.checked)}</div>`;
  }).join('')}</div>`;
}
// Maßwahl als Chips (ausgegraut = erfordert Änderungen, trotzdem wählbar)
function chips(items) {
  return `<div class="chs">${items.map(it => { const { r, attrs } = feasAttr(it.patch, it.label || it.t, it.on); return `<div class="chp ${it.on ? 'on' : ''} ${r.st}" role="radio" ${attrs} title="${r.st === 'conflict' ? 'Erfordert Änderungen – anklicken für Details' : r.st === 'adjust' ? 'Passt mit automatischer Anpassung' : ''}">${it.t}${it.s ? `<small>${it.s}</small>` : ''}</div>`; }).join('')}</div>`;
}
// Untergruppe (aufklappbar wie bei Porsche)
function grp(title, val, inner, id) {
  // Kennwerte (Nummern, Typenschlüssel, Quelle) zunächst eingeklappt: erst wenig zeigen, Details auf Wunsch
  const key = id || title, closed = App.ui.grpClosed && App.ui.grpClosed[key] !== undefined ? App.ui.grpClosed[key] : key === 'kennwerte';
  return `<details class="grp" ${closed ? '' : 'open'} data-grp="${esc(key)}"><summary><span class="gt">${title}</span><span class="gv">${val || ''}</span><span class="gchev">${icon('down', 's')}</span></summary><div class="gb">${inner}</div></details>`;
}
// Farbfeld: einfarbig oder Korpus/Front als Diagonale
function ralHexOf(code) { const c = RAL_COLORS[String(code || '').replace(/^RAL\s*/i, '')]; return c ? c.hex : null; }
function swatchBg(ch, id) {
  const v = valueOfC(ch, id) || {};
  const a = ralHexOf(v.korpus || v.ral || v.id), b = ralHexOf(v.front || v.door || v.tuer);
  if (a && b && a !== b) return `linear-gradient(135deg, ${a} 0 50%, ${b} 50% 100%)`;
  const texture = TEXTURES[String(v.ral || v.id)];
  if (texture?.type === 'image') return `url("${texture.imageUrl}") center/cover`;
  if (texture) return `repeating-linear-gradient(4deg, rgb(${texture.early.join(',')}) 0 5px, rgb(${texture.late.join(',')}) 6px, rgb(${texture.early.join(',')}) 9px 16px)`;
  return a || b || '#C8CBC8';
}
const neutralWords = /^(ohne|nein|keine?|0|kein[e]?\s.*|none)$/i;
function isToggle(ch) {
  const vs = ch.values || []; if (ch.display === 'toggle') return true;
  return vs.length === 2 && vs.some(v => neutralWords.test(String(v.id)) || neutralWords.test(String(v.name))) && ch.display !== 'cards' && ch.display !== 'swatches';
}
function splitUnit(name) { const m = /^([\d.,]+(?:\s*[×x]\s*[\d.,]+)*)\s*(mm|kg|OH|HE|l|cm|m)$/.exec(String(name)); return m ? { t: m[1], s: m[2] } : { t: esc(name), s: '' }; }

/* ---------- Eine Auswahlmöglichkeit als Untergruppe ---------- */
function renderChar(ch) {
  const s = App.state, st = (App.ev.state || {})[ch.id] || {};
  if (st.hidden || ch.internal) return '';
  const val = s[ch.id], cur = nameOfV(ch, val), type = ch.type || 'choice';
  const help = ch.help ? `<p class="hint">${esc(ch.help)}</p>` : '';
  if (type === 'quantity') {
    const min = st.min ?? ch.min ?? 0, max = st.max ?? ch.max ?? 99, limited = ch.max != null && max < ch.max && st.reasons && st.reasons.max;
    return grp(esc(ch.name), cur, `<div class="row"><div class="l"><div class="t">${esc(ch.name)}</div>${ch.help ? `<div class="d">${esc(ch.help)}</div>` : ''}</div>${stepper(ch.id, Number(val), min, max)}</div>${limited ? `<p class="hint">${esc(st.reasons.max)}</p>` : ''}`, ch.id);
  }
  if (type === 'text') return grp(esc(ch.name), val ? esc(val) : '', `<input class="fld-txt" data-txt="${esc(ch.id)}" value="${esc(val)}" maxlength="${ch.maxLength || 200}" placeholder="${esc(ch.placeholder || '')}" aria-label="${esc(ch.name)}">${help}`, ch.id);
  const vals = (ch.values || []).filter(v => !v.hidden);
  if (isToggle(ch)) {
    const off = vals.find(v => neutralWords.test(String(v.id)) || neutralWords.test(String(v.name))) || vals[0], on = vals.find(v => v !== off) || vals[1];
    const isOn = String(val) === String(on.id);
    return grp(esc(ch.name), cur, rows([{ patch: { [ch.id]: isOn ? off.id : on.id }, label: `${ch.name}: ${isOn ? off.name : on.name}`, t: esc(ch.name), d: esc(on.description || ch.help || on.name), info: on.description ? `${ch.id}:${on.id}` : '', checked: isOn }], { multi: true }), ch.id);
  }
  const disp = ch.display || (vals.length <= 6 ? 'buttons' : 'select');
  let inner;
  if (disp === 'swatches') {
    inner = `<div class="swatches">${vals.map(v => { const on = String(val) === String(v.id), { r, attrs } = feasAttr({ [ch.id]: v.id }, `${ch.name}: ${v.name}`, on); const code = String(v.korpus || v.ral || v.id); const sub = v.korpus && v.front && v.korpus !== v.front ? `${v.korpus}/${v.front}` : RAL_COLORS[code] ? `RAL ${code}` : ''; return `<div class="swatch ${r.st}" role="radio" ${attrs} aria-pressed="${on}" title="${esc(v.name)}"><i style="background:${swatchBg(ch, v.id)}"></i><span>${esc(v.name)}</span><small>${esc(sub)}</small></div>`; }).join('')}</div>`;
  } else if (disp === 'cards') {
    inner = tiles(vals.map(v => ({ patch: { [ch.id]: v.id }, label: `${ch.name}: ${v.name}`, t: esc(v.name), d: esc(v.description || ''), img: v.image || '', info: `${ch.id}:${v.id}`, checked: String(val) === String(v.id) })));
  } else if (disp === 'select' || vals.length > 8) {
    inner = rows(vals.map(v => ({ patch: { [ch.id]: v.id }, label: `${ch.name}: ${v.name}`, t: esc(v.name), d: esc(v.description || ''), info: v.description ? `${ch.id}:${v.id}` : '', checked: String(val) === String(v.id) })));
  } else {
    inner = chips(vals.map(v => { const u = splitUnit(v.name); return { patch: { [ch.id]: v.id }, label: `${ch.name}: ${v.name}`, t: u.t, s: u.s, on: String(val) === String(v.id) }; }));
  }
  return grp(esc(ch.name), cur, inner + help, ch.id);
}
// Kategorie: alle sichtbaren Auswahlmöglichkeiten, in der ersten zusätzlich die Kennwerte
function renderSection(id) {
  let html = charsOfSec(id).map(renderChar).join('');
  if (ACC[0] && id === ACC[0].id) {
    const a = articleStatus(), ml = mainLine(), dims = nominalDims();
    html += grp('Nummern und Kennwerte', '', `<dl class="kv"><dt>Endproduktnummer</dt><dd class="num">${esc(a.art)}</dd>${ml && ml.sap ? `<dt>SAP-Material</dt><dd class="num">${esc(ml.sap)}</dd>` : ''}${ml && ml.shop ? `<dt>Shop-Artikelnummer</dt><dd class="num">${esc(ml.shop)}</dd>` : ''}<dt>Typenschlüssel</dt><dd class="num">${esc(a.typeKey)}</dd>${dims ? `<dt>Maße B × H × T</dt><dd class="num">${esc(fmtDims(dims))}</dd>` : ''}${(DEF.facts || []).slice(0, 4).map(f => `<dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd>`).join('')}<dt>Quelle</dt><dd>${esc(a.src)}</dd></dl>`, 'kennwerte');
  }
  return html;
}

/* ---------- Info-Panel ---------- */
function infoData(key, value) {
  const ch = charById(key), v = valueOfC(ch, value) || {};
  const spec = [];
  if (v.code !== undefined && v.code !== '') spec.push(['Code im Typenschlüssel', v.code]);
  if (v.sap) spec.push(['SAP-Merkmalswert', `${ch.sapName ? ch.sapName + ' = ' : ''}${v.sap}`]);
  const ral = ralHexOf(v.korpus || v.ral || v.id); if (ral && ch.display === 'swatches') spec.push(['Farbe', v.korpus && v.front && v.korpus !== v.front ? `Korpus RAL ${v.korpus} · Türen RAL ${v.front}` : `RAL ${v.korpus || v.ral || v.id}`]);
  return { t: v.name || String(value), sub: ch.name, d: v.description || ch.help || '', spec, ch, v };
}
const infoMedia = m => m.swatch ? `<span class="is-sw" style="background:${m.swatch}"></span>` : m.pv ? `<span class="is-pv" data-pv="${esc(m.pv)}"></span>` : `<img src="${m.u}" alt="" onerror="this.remove()">`;
function openInfo(spec) {
  const i = spec.indexOf(':'), key = spec.slice(0, i), value = spec.slice(i + 1);
  const s = App.state, patch = { [key]: value }, cur = String(s[key]) === String(value);
  const r = cur ? { st: 'ok', delta: 0, state: s } : Feas.eval(patch), info = infoData(key, value);
  const why = r.st === 'conflict' ? optionReason(s, patch) : '';
  const imgs = [];
  if (info.ch.display === 'swatches') imgs.push({ swatch: swatchBg(info.ch, value) });
  if (r.state) imgs.push({ pv: Previews.keyFor(r.state, key), cut: true });
  if (info.v.image) imgs.push({ u: info.v.image });
  if (cur) for (const vId of [featureView(info.ch, Stage.shots, SEC_VIEW[info.ch.group])].filter((x, k, a) => a.indexOf(x) === k)) { const u = Shell.views.thumbFull(vId); if (u) imgs.push({ u, cut: false }); }
  if (!imgs.length) imgs.push({ pv: Previews.keyFor(s), cut: true });
  App.infoImgs = imgs;
  const sh = $('#infoSheet');
  sh.innerHTML = `<button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button>
    <div class="is-gal"><div class="is-main${imgs[0].cut ? ' cut' : ''}" id="isMain">${infoMedia(imgs[0])}</div>${imgs.length > 1 ? `<div class="is-th" role="tablist">${imgs.map((m, k) => `<button role="tab" data-act="infoImg" data-arg="${k}" aria-selected="${k === 0}">${infoMedia(m)}</button>`).join('')}</div>` : ''}</div>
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
  Previews.observe(sh);
}
