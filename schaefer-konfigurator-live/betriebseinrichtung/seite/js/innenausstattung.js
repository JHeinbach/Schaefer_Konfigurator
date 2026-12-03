/* =====================================================================
   Kleiderspind BA26 – Schritt „Innenausstattung“: Fachböden, Kleiderstangen, Schuhboden und Trennwand
   ---------------------------------------------------------------------
   Alles, was das Innere des Spinds verändert und in 3D zu sehen ist. Teile je Abteil in der Höhe verstellen (Raster 25 mm
   wie die Lochreihe), hinzufügen oder entfernen – für alle Abteile gleich (Standard) oder je Abteil einzeln. Ziehen in der
   Zeichnung oder ±25 mm an der Zeile; die 3D-Bühne folgt sofort und zeigt das Abteil von innen. Datenform und Grenzen:
   betriebseinrichtung/gemeinsam/spind-innen.js (Höhe = Mitte über dem Innenboden in mm). Bei zwei Türen übereinander
   bleibt der Trennboden zwischen den Türen fest; die Trennwand (1210 mm unter dem Hutboden) gibt es nur bei einer Tür.
   Farben, Schrägdach, Schloss: sonder.js. Zubehör zum Dazukaufen (ohne 3D): zukauf.js.
   Inhalt
     1. Zeichnung des Abteils (SVG)  2. Bedienfeld  3. Ereignisse (Klicks, Ziehen)
   ===================================================================== */
import { INNEN, ARTEN, SCHUHBODEN_H, innenBereinigen, innenHinweise, standardInnen, trennwandBereich } from '/betriebseinrichtung/gemeinsam/spind-innen.js';

const WEG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const SCHLOSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/></svg>';
const SYMBOL = {
  boden: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="10.5" width="18" height="3" rx=".8"/></svg>',
  stange: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16" stroke-width="2.4"/><path d="M12 9v3.5c0 1.6 2.5 1.6 2.5 0"/></svg>',
  schuhboden: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16h18" stroke-width="2.4"/><path d="M5 14c0-1.6 1-2.6 2.6-2.6H10l1.6 2.6M13 14c0-1.6 1-2.6 2.6-2.6h2.2l1.2 2.6"/></svg>',
  wand: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="1"/><path d="M12 7v14" stroke-dasharray="2.4 2"/></svg>',
};
const runden = (v, r = INNEN.raster) => Math.round(v / r) * r;
const GRENZE = { boden: 4, stange: 2, schuhboden: 1 };   // je Abteil (ohne festen Trennboden) – darüber berät der Vertrieb

/**
 * @param {{ esc: (s: any) => string, innen: () => any, anzahl: () => number, breite: () => number, fach: () => string,
 *   setzen: (innen: any, o?: { still?: boolean }) => void, zuruecksetzen: () => void }} o
 *   innen: aktuelle Einteilung oder null (= Standard laut Fachhöhe); setzen: still = während des Ziehens (nur 3D)
 */
export function createInnenausstattung(o) {
  let aktiv = 0, gewaehlt = -1, gleich = true;
  /** Einteilung zum Bearbeiten: die aktuelle oder die Standardeinteilung */
  const arbeit = () => structuredClone(o.innen() || standardInnen(o.anzahl(), o.fach()));
  const alleGleich = innen => innen.abteile.every(a => JSON.stringify([a.teile, a.wand]) === JSON.stringify([innen.abteile[0].teile, innen.abteile[0].wand]));

  /* 1. Zeichnung: Abteil von vorn mit Höhenraster, Teile zum Ziehen */
  const RAND_L = 150, RAND_O = 30, H = INNEN.hoehe;
  const yVon = h => RAND_O + H - h;
  function svg(abteil) {
    const b = abteil.breite || o.breite(), W = RAND_L + b + 40, x0 = RAND_L, teile = abteil.teile;
    const raster = Array.from({ length: Math.floor(H / 100) + 1 }, (_, k) => k * 100).map(h => `<path class="ia-loch${h % 400 ? '' : ' grob'}" d="M${x0 + 10} ${yVon(h)}h8M${x0 + b - 18} ${yVon(h)}h8"/>`).join('');
    const marken = [0, 400, 800, 1200, 1600].map(h => teile.some(t => Math.abs(t.h - h) < 45) ? '' : `<text class="ia-skala" x="${x0 - 22}" y="${yVon(h) + 13}">${h}</text>`).join('');
    const elemente = teile.map((t, k) => {
      const y = yVon(t.h), an = k === gewaehlt ? ' an' : '', fest = t.fest ? ' fest' : '';
      const form = t.art !== 'stange'
        ? `<rect x="${x0 + 3}" y="${y - INNEN.dicke / 2}" width="${b - 6}" height="${INNEN.dicke}" rx="3"/>`
        : `<path d="M${x0 + 14} ${y}H${x0 + b - 14}"/>${[-0.2, 0, 0.2].map(f => `<path class="haken" d="M${x0 + b / 2 + f * b} ${y}v26"/>`).join('')}`;
      const griff = t.fest ? '' : `<rect class="ia-griff" x="${x0 - 130}" y="${y - 26}" width="${b + 140}" height="52"/><g class="ia-pfeil" transform="translate(${x0 + b + 18} ${y})"><path d="M0 -16l-7 8h14zM0 16l-7 -8h14z"/></g>`;
      return `<g class="ia-el ${t.art}${an}${fest}" data-ia-teil="${k}">${form}<text class="ia-mass" x="${x0 - 22}" y="${y + 13}">${Math.round(t.h)}</text>${griff}</g>`;
    }).join('');
    const w = abteil.wand ? `<rect class="ia-wand" x="${x0 + b / 2 - 4}" y="${yVon(abteil.wand.bis)}" width="8" height="${abteil.wand.bis - abteil.wand.von}" rx="2"/>` : '';
    const label = [...teile.map(t => `${t.fest ? 'Trennboden' : ARTEN[t.art]} bei ${Math.round(t.h)} mm`), ...(abteil.wand ? ['Trennwand'] : [])].join(', ') || 'leer';
    return `<svg class="ia-svg" viewBox="0 0 ${W} ${H + RAND_O * 2}" data-ia-svg role="img" aria-label="Abteil von vorn: ${label}">
      <rect class="ia-korpus" x="${x0}" y="${RAND_O}" width="${b}" height="${H}" rx="4"/>${raster}${marken}${w}${elemente}</svg>`;
  }

  /* 2. Innenausstattung */
  function html() {
    const esc = o.esc, innen = arbeit(), n = innen.abteile.length;
    if (o.innen()) gleich = gleich && alleGleich(innen);
    aktiv = gleich ? 0 : Math.min(aktiv, n - 1);
    const a = innen.abteile[aktiv];
    const modus = n > 1 ? `<div class="seg ia-modus" role="group" aria-label="Einteilung" style="--n:2;--i:${gleich ? 0 : 1}"><i aria-hidden="true"></i><button type="button" data-ia="gleich" aria-pressed="${gleich}">Alle Abteile gleich</button><button type="button" data-ia="einzeln" aria-pressed="${!gleich}">Je Abteil einzeln</button></div>` : '';
    const reiter = !gleich && n > 1 ? `<div class="ia-reiter" role="tablist" aria-label="Abteil">${innen.abteile.map((x, i) => `<button type="button" role="tab" data-ia-abteil="${i}" aria-selected="${i === aktiv}">Abteil ${i + 1}</button>`).join('')}</div>` : '';
    const zeilen = a.teile.map((t, k) => ({ t, k })).reverse().map(({ t, k }) => t.fest
      ? `<div class="ia-zeile fest" data-ia-zeile="${k}"><span class="ia-sym">${SYMBOL.boden}</span><span class="ia-name">Trennboden<small>fest zwischen den Türen</small></span><span class="ia-wert">${Math.round(t.h)} mm</span><span class="ia-fest" title="Gehört zu den zwei Türen">${SCHLOSS}</span></div>`
      : `<div class="ia-zeile${k === gewaehlt ? ' an' : ''}" data-ia-zeile="${k}"><span class="ia-sym">${SYMBOL[t.art]}</span><span class="ia-name">${ARTEN[t.art]}</span>
          <span class="ia-h" role="group" aria-label="Höhe ${ARTEN[t.art]}"><button type="button" data-ia-schritt="-25" aria-label="25 mm tiefer"${t.h <= INNEN.min ? ' disabled' : ''}>−</button><output aria-label="${Math.round(t.h)} mm">${Math.round(t.h)}</output><button type="button" data-ia-schritt="25" aria-label="25 mm höher"${t.h >= INNEN.max ? ' disabled' : ''}>+</button></span>
          <button type="button" class="ia-weg" data-ia-weg="${k}" aria-label="${ARTEN[t.art]} bei ${Math.round(t.h)} mm entfernen">${WEG}</button></div>`).join('');
    const zahl = art => a.teile.filter(t => t.art === art && !t.fest).length;
    const dazu = ['boden', 'stange', 'schuhboden'].map(art => `<button type="button" class="btn rand" data-ia-neu="${art}"${zahl(art) >= GRENZE[art] ? ' disabled' : ''}>${SYMBOL[art]} ${ARTEN[art]}</button>`).join('');
    const wandGeht = a.tuer !== 'zwei';
    const wand = `<button type="button" class="ia-wahl" role="switch" data-ia="wand" aria-checked="${!!a.wand}"${wandGeht ? '' : ' disabled'}><span class="ia-sym">${SYMBOL.wand}</span><span>Trennwand transluzent${wandGeht ? '' : '<small>nur bei einer Tür</small>'}</span><i aria-hidden="true"></i></button>`;
    const hinweise = innenHinweise({ abteile: [a] }).map(h => `<li>${esc(h.text)}</li>`).join('');
    const geaendert = !!o.innen();
    return `<div class="ia">
      ${modus}${reiter}
      <div class="ia-feld">
        <div class="ia-zeichnung">${svg(a)}<small>Ziehen zum Verstellen</small></div>
        <div class="ia-liste">
          <div class="ia-l">${gleich && n > 1 ? `Alle ${n} Abteile` : `Abteil ${aktiv + 1}`}</div>
          <div class="ia-zeilen">${zeilen || '<p class="ia-leer">Leer</p>'}</div>
          <div class="ia-dazu">${dazu}</div>
          ${wand}
          ${hinweise ? `<ul class="ia-hinweise">${hinweise}</ul>` : ''}
          ${geaendert ? '<button type="button" class="ia-link" data-ia="zurueck">Auf Standard zurücksetzen</button>' : ''}
        </div>
      </div>
    </div>`;
  }

  /* 3. Ereignisse */
  /** Änderung am aktiven Abteil – bei „Alle Abteile gleich“ in jedem Abteil */
  function aendern(fn, { still = false } = {}) {
    const innen = arbeit();
    const mit = a => { fn(a); if (a.wand) a.wand = trennwandBereich(a); };
    if (gleich) { mit(innen.abteile[0]); innen.abteile = innen.abteile.map(x => ({ ...structuredClone(innen.abteile[0]), farben: x.farben, tuer: x.tuer, breite: x.breite })); }
    else mit(innen.abteile[aktiv]);
    o.setzen(still ? innen : innenBereinigen(innen, o.anzahl()), { still });
  }
  // freie Höhe für ein neues Teil: Mitte der größten Lücke; Kleiderstange dicht unter den Boden darüber
  function freieHoehe(a, art) {
    const hs = [0, ...a.teile.map(t => t.h), INNEN.hoehe].sort((x, y) => x - y);
    let best = [0, 0];
    for (let k = 1; k < hs.length; k++) if (hs[k] - hs[k - 1] > best[1] - best[0]) best = [hs[k - 1], hs[k]];
    if (art === 'schuhboden' && !a.teile.some(t => Math.abs(t.h - SCHUHBODEN_H) < 60)) return SCHUHBODEN_H;
    const h = art === 'stange' && best[1] < INNEN.hoehe ? best[1] - (INNEN.stangeAbstand + INNEN.dicke / 2) : (best[0] + best[1]) / 2;
    return runden(Math.min(INNEN.max, Math.max(INNEN.min, h)));
  }
  function klick(e) {
    const t = e.target.closest('[data-ia], [data-ia-abteil], [data-ia-weg], [data-ia-neu], [data-ia-schritt]'); if (!t) return false;
    if (t.disabled || t.getAttribute('aria-disabled') === 'true') return true;
    const d = t.dataset;
    if (d.ia === 'gleich') {
      // auf alle übertragen, was im gerade gezeigten Abteil steht
      gleich = true; const innen = arbeit(), q = innen.abteile[aktiv]; innen.abteile = innen.abteile.map(x => ({ ...structuredClone(q), farben: x.farben, tuer: x.tuer, breite: x.breite })); aktiv = 0; gewaehlt = -1;
      o.setzen(innenBereinigen(innen, o.anzahl()));
    } else if (d.ia === 'einzeln') { gleich = false; gewaehlt = -1; o.setzen(o.innen()); }
    else if (d.ia === 'zurueck') { gleich = true; aktiv = 0; gewaehlt = -1; o.zuruecksetzen(); }
    else if (d.ia === 'wand') { gewaehlt = -1; aendern(a => { a.wand = a.wand ? null : trennwandBereich(a); }); }
    else if (d.iaAbteil !== undefined) { aktiv = Number(d.iaAbteil); gewaehlt = -1; o.setzen(o.innen()); }
    else if (d.iaWeg !== undefined) { gewaehlt = -1; aendern(a => { a.teile.splice(Number(d.iaWeg), 1); }); }
    else if (d.iaNeu) { gewaehlt = -1; aendern(a => { a.teile.push({ art: d.iaNeu, h: freieHoehe(a, d.iaNeu) }); }); }
    else if (d.iaSchritt) { const k = Number(t.closest('[data-ia-zeile]').dataset.iaZeile); gewaehlt = k; aendern(a => { a.teile[k].h += Number(d.iaSchritt); }); }
    else return false;
    return true;
  }
  // Ziehen in der Zeichnung: Raster 25 mm; während des Ziehens nur 3D und Zeichnung, beim Loslassen alles
  let zug = null;
  function runter(e) {
    const g = e.target.closest('[data-ia-teil]'), svgEl = e.target.closest('[data-ia-svg]');
    if (!g || !svgEl || g.classList.contains('fest')) return false;
    e.preventDefault();
    const k = Number(g.dataset.iaTeil);
    gewaehlt = k; zug = { k, svgEl, g, id: e.pointerId, h0: arbeit().abteile[aktiv].teile[k].h, h: null };
    svgEl.setPointerCapture?.(e.pointerId); g.classList.add('an', 'zieht');
    return true;
  }
  function ziehen(e) {
    if (!zug || e.pointerId !== zug.id) return;
    const m = zug.svgEl.getScreenCTM(); if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const h = Math.min(INNEN.max, Math.max(INNEN.min, runden(RAND_O + H - p.y)));
    if (h === (zug.h ?? zug.h0)) return;
    zug.h = h;
    zug.g.setAttribute('transform', `translate(0 ${yVon(h) - yVon(zug.h0)})`);
    const mass = zug.g.querySelector('.ia-mass'); if (mass) mass.textContent = String(h);
    const k = zug.k; aendern(a => { a.teile[k].h = h; }, { still: true });
  }
  function hoch(e) {
    if (!zug || e.pointerId !== zug.id) return false;
    const h = zug.h; zug = null;
    if (h === null) { o.setzen(o.innen()); return true; }   // nur angeklickt: Zeile hervorheben
    const innen = innenBereinigen(arbeit(), o.anzahl());
    gewaehlt = innen.abteile[aktiv].teile.findIndex(t => !t.fest && t.h === h);
    o.setzen(innen);
    return true;
  }
  return { html, klick, runter, ziehen, hoch, abteil: () => (gleich ? -1 : aktiv), zuruecksetzen() { gleich = true; aktiv = 0; gewaehlt = -1; } };
}
