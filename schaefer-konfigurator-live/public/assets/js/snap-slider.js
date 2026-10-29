/* =====================================================================
   Einrastender Schieberegler für Maßwerte (beide Konfiguratoren)
   ---------------------------------------------------------------------
   Inhalt
     1. snapSliderHtml(): Schiene mit Rastpunkten (nur gültige Werte), Griff mit Wertanzeige, Skala
     2. Bedienung (einmal für die Seite): Ziehen rastet am nächsten Wert ein und zeigt ihn sofort im 3D
        (Ereignis „snap:live“, die Seite übernimmt passende Werte live), Loslassen wählt ihn endgültig,
        Pfeiltasten springen zum Nachbarwert. Gewählt wird über den vorhandenen Klick auf [data-set] –
        Machbarkeitsprüfung, Anpassungsdialog und Verlauf (Rückgängig) bleiben dieselben wie bei Knöpfen.
   Statt einer Knopfreihe (112 · 137 · 162 …) ein ruhiges Bedienelement wie bei Porsche/IKEA-Planern.
   ===================================================================== */

/* ---------- 1. Markup ----------
   items: [{ t: '112', attrs: 'data-set=… aria-checked=… tabindex=…', st: 'ok' | 'adjust' | 'conflict', on: boolean }] */
export function snapSliderHtml({ items, unit = '', label = '', labels = 'auto' }) {
  if (!items.length) return '';
  const n = items.length, at = i => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const cur = Math.max(0, items.findIndex(it => it.on));
  const showAll = labels === 'all' || (labels === 'auto' && n <= 9);
  const u = unit ? ` ${unit}` : '';
  return `<div class="snap" role="radiogroup" aria-label="${label}" style="--pos:${at(cur)}%">
    <div class="snap-rail"><span class="snap-track"></span><i class="snap-fill"></i>
      ${items.map((it, i) => `<span class="snap-tick ${it.on ? 'on' : ''} ${it.st || 'ok'}" role="radio" ${it.attrs} data-snap-i="${i}" data-snap-t="${it.t}" style="--x:${at(i)}%" title="${it.t}${u}"><i></i>${showAll || i === 0 || i === n - 1 ? `<small>${it.t}</small>` : ''}</span>`).join('')}
      <span class="snap-thumb" aria-hidden="true"><b>${items[cur].t}<small>${u}</small></b></span>
    </div>
  </div>`;
}

/* ---------- 2. Bedienung ---------- */
let drag = null, dragNo = 0;
// Live-Vorschau: die Seite entscheidet, ob sie den Wert sofort übernimmt (nur Werte, die ohne Anpassung passen)
const live = (el, tick) => el.dispatchEvent(new CustomEvent('snap:live', { bubbles: true, detail: { tick, drag: dragNo } }));
const ticks = el => [...el.querySelectorAll('.snap-tick')];
function nearest(el, clientX) {
  const r = el.querySelector('.snap-rail').getBoundingClientRect(), list = ticks(el);
  const p = Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
  let best = list[0], d = Infinity;
  for (const t of list) { const x = parseFloat(t.style.getPropertyValue('--x')) / 100, dd = Math.abs(x - p); if (dd < d) { d = dd; best = t; } }
  return best;
}
function show(el, tick) {
  el.style.setProperty('--pos', tick.style.getPropertyValue('--x'));
  const b = el.querySelector('.snap-thumb b'); if (b) b.firstChild.nodeValue = tick.dataset.snapT;
  ticks(el).forEach(t => t.classList.toggle('hover', t === tick));
}
// Nach dem Wählen: steht ein Anpassungsdialog offen oder wurde abgebrochen, springt der Griff zurück auf den gültigen Wert
function settle(el) { requestAnimationFrame(() => { if (!el.isConnected) return; const on = el.querySelector('.snap-tick[aria-checked="true"]'); if (on) show(el, on); ticks(el).forEach(t => t.classList.remove('hover')); }); }
function choose(el, tick) { if (tick.getAttribute('aria-checked') !== 'true') tick.click(); settle(el); }
export function initSnapSliders(root = document) {
  if (root.__snapInit) return; root.__snapInit = true;
  root.addEventListener('pointerdown', e => {
    const el = e.target.closest && e.target.closest('.snap'); if (!el || e.button > 0) return;
    e.preventDefault();
    drag = { el, id: e.pointerId, tick: nearest(el, e.clientX) }; dragNo++;
    el.classList.add('drag'); show(el, drag.tick); live(el, drag.tick);
    try { el.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
  });
  root.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const t = nearest(drag.el, e.clientX); if (t === drag.tick) return;
    drag.tick = t; show(drag.el, t); live(drag.el, t);
    drag.el.classList.add('drag');   // die Seite zeichnet beim Live-Übernehmen neu – Ziehen bleibt flink
  });
  const end = e => { if (!drag || e.pointerId !== drag.id) return; const { el, tick } = drag; drag = null; el.classList.remove('drag'); choose(el, tick); };
  root.addEventListener('pointerup', end); root.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) { const el = drag.el; drag = null; el.classList.remove('drag'); settle(el); } });
  // Klicks auf die Rastpunkte selbst laufen über pointerdown/up – den doppelten Klick des Browsers abfangen
  root.addEventListener('click', e => { const t = e.target.closest && e.target.closest('.snap-tick'); if (t && e.isTrusted) { e.stopPropagation(); e.preventDefault(); } }, true);
  root.addEventListener('keydown', e => {
    const t = e.target.closest && e.target.closest('.snap-tick'); if (!t) return;
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -99, End: 99 }[e.key]; if (!step) return;
    e.preventDefault();
    const el = t.closest('.snap'), list = ticks(el), i = Math.max(0, Math.min(list.length - 1, list.indexOf(t) + step)), next = list[i];
    show(el, next); next.focus({ preventScroll: true }); choose(el, next);
  });
}
