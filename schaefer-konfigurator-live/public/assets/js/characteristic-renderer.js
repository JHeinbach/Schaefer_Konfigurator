/* =====================================================================
   Gemeinsame Merkmalsdarstellung für beide Produktbereiche
   Inhalt: Auswahl, Menge, Text, Farbfelder, Kacheln und Regelbegründungen.
   ===================================================================== */
export function createCharacteristicRenderer({ getState, getEvaluation, nameOfV, esc, grp, stepper, rows, tiles, chips, snap, feasAttr, swatchBg, RAL_COLORS }) {
const neutralWords = /^(ohne|nein|keine?|0|kein[e]?\s.*|none)$/i;
function isToggle(ch) {
  const vs = ch.values || []; if (ch.display === 'toggle') return true;
  return vs.length === 2 && vs.some(v => neutralWords.test(String(v.id)) || neutralWords.test(String(v.name))) && ch.display !== 'cards' && ch.display !== 'swatches';
}
function splitUnit(name) { const m = /^([\d.,]+(?:\s*[×x]\s*[\d.,]+)*)\s*(mm|kg|OH|HE|l|cm|m)$/.exec(String(name)); return m ? { t: m[1], s: m[2] } : { t: esc(name), s: '' }; }

/* ---------- Eine Auswahlmöglichkeit als Untergruppe ---------- */
return function renderChar(ch) {
  const s = getState(), st = (getEvaluation().state || {})[ch.id] || {};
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
    return grp(esc(ch.name), cur, rows([{ img: on.image || '', patch: { [ch.id]: isOn ? off.id : on.id }, label: `${ch.name}: ${isOn ? off.name : on.name}`, t: esc(ch.name), d: esc(on.description || ch.help || on.name), info: on.description ? `${ch.id}:${on.id}` : '', checked: isOn }], { multi: true }), ch.id);
  }
  const disp = ch.display || (vals.length <= 6 ? 'buttons' : 'select');
  let inner;
  if (disp === 'swatches') {
    inner = `<div class="swatches">${vals.map(v => { const on = String(val) === String(v.id), { r, attrs } = feasAttr({ [ch.id]: v.id }, `${ch.name}: ${v.name}`, on); const code = String(v.korpus || v.ral || v.id); const sub = v.korpus && v.front && v.korpus !== v.front ? `${v.korpus}/${v.front}` : RAL_COLORS[code] ? `RAL ${code}` : ''; return `<div class="swatch ${r.st}" role="radio" ${attrs} aria-pressed="${on}" title="${esc(v.name)}"><i style="background:${swatchBg(ch, v.id)}"></i><span>${esc(v.name)}</span><small>${esc(sub)}</small></div>`; }).join('')}</div>`;
  } else if (disp === 'cards') {
    inner = tiles(vals.map(v => ({ patch: { [ch.id]: v.id }, label: `${ch.name}: ${v.name}`, t: esc(v.name), d: esc(v.description || ''), img: v.image || '', info: `${ch.id}:${v.id}`, checked: String(val) === String(v.id) })));
  } else if (disp === 'select' || vals.length > 8) {
    inner = rows(vals.map(v => ({ img: v.image || '', patch: { [ch.id]: v.id }, label: `${ch.name}: ${v.name}`, t: esc(v.name), d: esc(v.description || ''), info: v.description ? `${ch.id}:${v.id}` : '', checked: String(val) === String(v.id) })));
  } else {
    const us = vals.map(v => splitUnit(v.name));
    // Viele Maßwerte mit gleicher Einheit (z. B. Breiten in 50-mm-Schritten): einrastender Schieberegler statt Knopfreihe
    if (snap && vals.length >= 5 && us.every(u => u.s && u.s === us[0].s)) inner = snap(vals.map((v, i) => ({ patch: { [ch.id]: v.id }, label: `${ch.name}: ${v.name}`, t: us[i].t, on: String(val) === String(v.id) })), us[0].s, esc(ch.name));
    else inner = chips(vals.map((v, i) => ({ patch: { [ch.id]: v.id }, label: `${ch.name}: ${v.name}`, t: us[i].t, s: us[i].s, on: String(val) === String(v.id) })));
  }
  return grp(esc(ch.name), cur, inner + help, ch.id);
};
}
