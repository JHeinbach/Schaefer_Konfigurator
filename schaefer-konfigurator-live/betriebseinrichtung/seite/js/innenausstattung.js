/* =====================================================================
   Kleiderspind BA26 – Schritte „Innenausstattung“ (verstellbare Zwischenböden) und „Zubehör“
   ---------------------------------------------------------------------
   Innenausstattung: Fachböden und Kleiderstangen je Abteil in der Höhe verstellen (Raster 25 mm wie die Lochreihe),
   hinzufügen oder entfernen – für alle Abteile gleich (Standard) oder je Abteil einzeln. Ziehen in der Zeichnung oder
   ±25 mm an der Zeile; die 3D-Bühne folgt sofort und zeigt das Abteil von innen. Datenform und Grenzen:
   betriebseinrichtung/gemeinsam/spind-innen.js (Höhe = Mitte über dem Innenboden in mm). Bei zwei Türen übereinander
   bleibt der Trennboden zwischen den Türen fest.
   Zubehör: Karten zum An- und Abwählen (betriebseinrichtung/gemeinsam/spind-zubehoer.js), Schrägdach mit Farbe.
   Inhalt
     1. Zeichnung des Abteils (SVG)  2. Bedienfeld Innenausstattung  3. Bedienfeld Zubehör  4. Ereignisse (Klicks, Ziehen)
   ===================================================================== */
import { INNEN, ARTEN, innenBereinigen, innenHinweise, standardInnen } from '/betriebseinrichtung/gemeinsam/spind-innen.js';
import { ZUBEHOER, DACH_FARBEN, zubehoerSperre } from '/betriebseinrichtung/gemeinsam/spind-zubehoer.js';
import { COLORS } from '/shared/surface-library.js';

const WEG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const SCHLOSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/></svg>';
const HAKEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const SYMBOL = {
  boden: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="10.5" width="18" height="3" rx=".8"/></svg>',
  stange: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16" stroke-width="2.4"/><path d="M12 9v3.5c0 1.6 2.5 1.6 2.5 0"/></svg>',
};
/* Piktogramme des Zubehörs: schlichte Strichzeichnungen wie die übrige Auswahl */
const ZUB_BILD = {
  dach: '<path d="M14 18 32 10l18 8"/><rect x="16" y="18" width="32" height="28" rx="1"/><path d="M32 18v28"/>',
  schuhboden: '<rect x="18" y="6" width="28" height="40" rx="1"/><path d="M20 36h24" stroke-width="2.4"/><path d="M24 44c0-2 1-3 3-3h4l2 3M35 44c0-2 1-3 3-3h3l1 3"/>',
  schuhschale: '<path d="M14 34h36l-3 8H17z"/><path d="M21 34c0-3 2-5 5-5h5l3 5M35 34c0-3 2-5 5-5h3l2 5"/>',
  latschen: '<rect x="20" y="6" width="24" height="40" rx="1"/><path d="M25 30h14M25 38h14"/><path d="M27 30v-5a2.5 2.5 0 0 1 5 0v5M33 38v-5a2.5 2.5 0 0 1 5 0v5"/>',
  handtuch: '<rect x="20" y="6" width="24" height="40" rx="1"/><path d="M24 16h16" stroke-width="2.2"/><path d="M26 16v14l3-2 3 2 3-2 3 2V16"/>',
  trennwand: '<rect x="18" y="6" width="28" height="40" rx="1"/><path d="M18 14h28"/><path d="M32 14v32" stroke-dasharray="3 2.5"/>',
};
const hex = c => COLORS[c]?.hex || '#C9CDCF';
const runden = (v, r = INNEN.raster) => Math.round(v / r) * r;
const GRENZE = { boden: 4, stange: 2 };   // je Abteil (ohne festen Trennboden) – darüber berät der Vertrieb

/**
 * @param {{ esc: (s: any) => string, innen: () => any, anzahl: () => number, breite: () => number, fach: () => string, farben: () => { korpus: string, tuer: string },
 *   setzen: (innen: any, o?: { still?: boolean }) => void, zuruecksetzen: () => void, zub: () => any, zubSetzen: (z: any) => void, farbName: (c: string) => string }} o
 *   innen: aktuelle Einteilung oder null (= Standard laut Fachhöhe); setzen: still = während des Ziehens (nur 3D)
 */
export function createInnenausstattung(o) {
  let aktiv = 0, gewaehlt = -1, gleich = true;
  /** Einteilung zum Bearbeiten: die aktuelle oder die Standardeinteilung */
  const arbeit = () => structuredClone(o.innen() || standardInnen(o.anzahl(), o.fach()));
  const alleGleich = innen => innen.abteile.every(a => JSON.stringify(a.teile) === JSON.stringify(innen.abteile[0].teile));

  /* 1. Zeichnung: Abteil von vorn mit Höhenraster, Teile zum Ziehen */
  const RAND_L = 150, RAND_O = 30, H = INNEN.hoehe;
  const yVon = h => RAND_O + H - h;
  function svg(abteil) {
    const b = abteil.breite || o.breite(), W = RAND_L + b + 40, x0 = RAND_L, teile = abteil.teile;
    const raster = Array.from({ length: Math.floor(H / 100) + 1 }, (_, k) => k * 100).map(h => `<path class="ia-loch${h % 400 ? '' : ' grob'}" d="M${x0 + 10} ${yVon(h)}h8M${x0 + b - 18} ${yVon(h)}h8"/>`).join('');
    const marken = [0, 400, 800, 1200, 1600].map(h => teile.some(t => Math.abs(t.h - h) < 45) ? '' : `<text class="ia-skala" x="${x0 - 22}" y="${yVon(h) + 13}">${h}</text>`).join('');
    const elemente = teile.map((t, k) => {
      const y = yVon(t.h), an = k === gewaehlt ? ' an' : '', fest = t.fest ? ' fest' : '';
      const form = t.art === 'boden'
        ? `<rect x="${x0 + 3}" y="${y - INNEN.dicke / 2}" width="${b - 6}" height="${INNEN.dicke}" rx="3"/>`
        : `<path d="M${x0 + 14} ${y}H${x0 + b - 14}"/>${[-0.2, 0, 0.2].map(f => `<path class="haken" d="M${x0 + b / 2 + f * b} ${y}v26"/>`).join('')}`;
      const griff = t.fest ? '' : `<rect class="ia-griff" x="${x0 - 130}" y="${y - 26}" width="${b + 140}" height="52"/><g class="ia-pfeil" transform="translate(${x0 + b + 18} ${y})"><path d="M0 -16l-7 8h14zM0 16l-7 -8h14z"/></g>`;
      return `<g class="ia-el ${t.art}${an}${fest}" data-ia-teil="${k}">${form}<text class="ia-mass" x="${x0 - 22}" y="${y + 13}">${Math.round(t.h)}</text>${griff}</g>`;
    }).join('');
    const label = teile.map(t => `${t.fest ? 'Trennboden' : ARTEN[t.art]} bei ${Math.round(t.h)} mm`).join(', ') || 'leer';
    return `<svg class="ia-svg" viewBox="0 0 ${W} ${H + RAND_O * 2}" data-ia-svg role="img" aria-label="Abteil von vorn: ${label}">
      <rect class="ia-korpus" x="${x0}" y="${RAND_O}" width="${b}" height="${H}" rx="4"/>${raster}${marken}${elemente}</svg>`;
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
          <span class="ia-h" role="group" aria-label="Höhe ${ARTEN[t.art]}"><button type="button" data-ia-schritt="-25" aria-label="25 mm tiefer"${t.h <= INNEN.min ? ' disabled' : ''}>−</button><output>${Math.round(t.h)}<small>mm</small></output><button type="button" data-ia-schritt="25" aria-label="25 mm höher"${t.h >= INNEN.max ? ' disabled' : ''}>+</button></span>
          <button type="button" class="ia-weg" data-ia-weg="${k}" aria-label="${ARTEN[t.art]} bei ${Math.round(t.h)} mm entfernen">${WEG}</button></div>`).join('');
    const zahl = art => a.teile.filter(t => t.art === art && !t.fest).length;
    const dazu = ['boden', 'stange'].map(art => `<button type="button" class="btn rand" data-ia-neu="${art}"${zahl(art) >= GRENZE[art] ? ' disabled' : ''}>${SYMBOL[art]} ${ARTEN[art]}</button>`).join('');
    const hinweise = innenHinweise({ abteile: [a] }).map(h => `<li>${esc(h.text)}</li>`).join('');
    const geaendert = !!o.innen();
    return `<div class="ia">
      ${modus}${reiter}
      <div class="ia-feld">
        <div class="ia-zeichnung">${svg(a)}<small>Ziehen zum Verstellen · Raster 25 mm</small></div>
        <div class="ia-liste">
          <div class="ia-l">${gleich && n > 1 ? `In allen ${n} Abteilen` : `Abteil ${aktiv + 1}`}<small>von oben nach unten</small></div>
          <div class="ia-zeilen">${zeilen || '<p class="ia-leer">Leer – fügen Sie Fachböden oder eine Kleiderstange hinzu.</p>'}</div>
          <div class="ia-dazu">${dazu}</div>
          ${hinweise ? `<ul class="ia-hinweise">${hinweise}</ul>` : ''}
          ${geaendert ? '<button type="button" class="ia-link" data-ia="zurueck">Auf Standard zurücksetzen</button>' : ''}
        </div>
      </div>
    </div>`;
  }

  /* 3. Zubehör */
  function zubehoerHtml() {
    const esc = o.esc, z = o.zub(), fach = o.fach(), n = o.anzahl();
    const karten = ZUBEHOER.map(t => {
      const an = t.id === 'dach' ? !!z.dach : !!z.teile[t.id], sperre = an ? '' : zubehoerSperre(t.id, fach, z);
      const menge = t.wo === 'abteil' ? (n > 1 ? `${n} Stück · je Abteil` : '1 Stück') : '1 Stück';
      const farben = t.id === 'dach' && an ? `<div class="zb-farben" role="radiogroup" aria-label="Farbe des Schrägdachs">${DACH_FARBEN.map(c => `<button type="button" role="radio" class="farbe klein" style="--c:${hex(c)}" data-zb-dach="${c}" aria-checked="${z.dach === c}" aria-label="${esc(o.farbName(c))}"></button>`).join('')}<span>${esc(o.farbName(z.dach))}</span></div>` : '';
      return `<div class="zb${an ? ' an' : ''}${sperre ? ' gesperrt' : ''}">
        <button type="button" class="zb-knopf" role="switch" aria-checked="${an}" data-zb="${t.id}"${sperre ? ' aria-disabled="true"' : ''}>
          <svg class="zb-bild" viewBox="0 0 64 52" aria-hidden="true">${ZUB_BILD[t.id]}</svg>
          <span class="zb-text"><b>${esc(t.name)}</b><small>${esc(sperre || t.text)}</small><span class="zb-mass">${esc(t.masse)}</span></span>
          <span class="zb-wahl"><span class="zb-menge">${an ? esc(menge) : ''}</span><i aria-hidden="true">${HAKEN}</i></span>
        </button>${farben}</div>`;
    }).join('');
    return `<div class="zb-liste">${karten}</div><p class="zb-fuss">Zubehör geben wir mit Ihrer Anfrage an den Vertrieb weiter – er bestätigt die Ausführung für den BA26 im Angebot.</p>`;
  }

  /* 4. Ereignisse */
  /** Änderung am aktiven Abteil – bei „Alle Abteile gleich“ in jedem Abteil */
  function aendern(fn, { still = false } = {}) {
    const innen = arbeit();
    if (gleich) { fn(innen.abteile[0]); innen.abteile = innen.abteile.map(() => structuredClone(innen.abteile[0])); }
    else fn(innen.abteile[aktiv]);
    o.setzen(still ? innen : innenBereinigen(innen, o.anzahl()), { still });
  }
  // freie Höhe für ein neues Teil: Mitte der größten Lücke; Kleiderstange dicht unter den Boden darüber
  function freieHoehe(a, art) {
    const hs = [0, ...a.teile.map(t => t.h), INNEN.hoehe].sort((x, y) => x - y);
    let best = [0, 0];
    for (let k = 1; k < hs.length; k++) if (hs[k] - hs[k - 1] > best[1] - best[0]) best = [hs[k - 1], hs[k]];
    const h = art === 'stange' && best[1] < INNEN.hoehe ? best[1] - (INNEN.stangeAbstand + INNEN.dicke / 2) : (best[0] + best[1]) / 2;
    return runden(Math.min(INNEN.max, Math.max(INNEN.min, h)));
  }
  function klick(e) {
    const t = e.target.closest('[data-ia], [data-ia-abteil], [data-ia-weg], [data-ia-neu], [data-ia-schritt], [data-zb], [data-zb-dach]'); if (!t) return false;
    if (t.disabled || t.getAttribute('aria-disabled') === 'true') return true;
    const d = t.dataset;
    if (d.ia === 'gleich') {
      // auf alle übertragen, was im gerade gezeigten Abteil steht
      gleich = true; const innen = arbeit(), q = innen.abteile[aktiv]; innen.abteile = innen.abteile.map(() => structuredClone(q)); aktiv = 0; gewaehlt = -1;
      o.setzen(innenBereinigen(innen, o.anzahl()));
    } else if (d.ia === 'einzeln') { gleich = false; gewaehlt = -1; o.setzen(o.innen()); }
    else if (d.ia === 'zurueck') { gleich = true; aktiv = 0; gewaehlt = -1; o.zuruecksetzen(); }
    else if (d.iaAbteil !== undefined) { aktiv = Number(d.iaAbteil); gewaehlt = -1; o.setzen(o.innen()); }
    else if (d.iaWeg !== undefined) { gewaehlt = -1; aendern(a => { a.teile.splice(Number(d.iaWeg), 1); }); }
    else if (d.iaNeu) { gewaehlt = -1; aendern(a => { a.teile.push({ art: d.iaNeu, h: freieHoehe(a, d.iaNeu) }); }); }
    else if (d.iaSchritt) { const k = Number(t.closest('[data-ia-zeile]').dataset.iaZeile); gewaehlt = k; aendern(a => { a.teile[k].h += Number(d.iaSchritt); }); }
    else if (d.zb) {
      const z = structuredClone(o.zub());
      if (d.zb === 'dach') z.dach = z.dach ? '' : DACH_FARBEN.includes(o.farben().korpus) ? o.farben().korpus : DACH_FARBEN[0];
      else z.teile[d.zb] = z.teile[d.zb] ? 0 : 1;
      o.zubSetzen(z);
    } else if (d.zbDach) { const z = structuredClone(o.zub()); z.dach = d.zbDach; o.zubSetzen(z); }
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
  return { html, zubehoerHtml, klick, runter, ziehen, hoch, abteil: () => (gleich ? -1 : aktiv), zuruecksetzen() { gleich = true; aktiv = 0; gewaehlt = -1; } };
}
