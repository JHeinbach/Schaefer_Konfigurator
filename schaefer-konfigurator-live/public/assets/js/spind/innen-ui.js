/* =====================================================================
   Kleiderspind BA26 – Schritt „Innenleben“: Standard oder frei einteilen (Sonderanfrage)
   ---------------------------------------------------------------------
   Je Abteil: eine oder zwei Türen, Fachböden und Kleiderstangen. Höhen in der Ansicht des Abteils ziehen
   (Raster 25 mm) oder auf den Millimeter eintragen; die 3D-Bühne folgt sofort. Datenmodell: /shared/spind-innen.js.
   Inhalt
     1. Zeichnung des Abteils (SVG)  2. Bedienfeld  3. Ereignisse (Klicks, Eingaben, Ziehen)
   ===================================================================== */
import { INNEN, ARTEN, TUEREN, standardInnen, innenBereinigen, innenHinweise } from '/shared/spind-innen.js';

const KI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z"/><path d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';
const WEG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const SCHLOSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/></svg>';
const SYMBOL = {
  boden: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="10.5" width="18" height="3" rx=".8"/></svg>',
  stange: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16" stroke-width="2.4"/><path d="M12 9v3.5c0 1.6 2.5 1.6 2.5 0"/></svg>',
};

/**
 * @param {{ esc: (s: any) => string, innen: () => any, anzahl: () => number, breite: () => number, fach: () => string,
 *   setzen: (innen: any, { still?: boolean }?) => void, ki: () => void, kiDa: () => boolean | null }} o
 *   setzen(null) = Standard; still = während des Ziehens (nur 3D, kein Neuzeichnen)
 */
export function createInnenUI(o) {
  let aktiv = 0, gewaehlt = -1;

  /* 1. Zeichnung: Abteil von vorn, Höhen links */
  const RAND_L = 150, RAND_O = 30, H = INNEN.hoehe;
  const yVon = h => RAND_O + H - h;
  function svg(abteil) {
    const b = o.breite(), W = RAND_L + b + 40, x0 = RAND_L, teile = abteil.teile;
    const marken = [0, 400, 800, 1200, 1600].map(h => `<g class="il-raster"><path d="M${x0 - 12} ${yVon(h)}h${b + 24}"/><text x="${x0 - 22}" y="${yVon(h) + 13}">${h}</text></g>`).join('');
    const tuer = abteil.tuer === 'zwei' ? `<path class="il-teilung" d="M${x0 + b + 10} ${yVon(INNEN.trenn)}h22"/>` : '';
    const elemente = teile.map((t, k) => {
      const y = yVon(t.h), an = k === gewaehlt ? ' an' : '', fest = t.fest ? ' fest' : '';
      const form = t.art === 'boden'
        ? `<rect x="${x0 + 3}" y="${y - INNEN.dicke / 2}" width="${b - 6}" height="${INNEN.dicke}" rx="3"/>`
        : `<path d="M${x0 + 14} ${y}H${x0 + b - 14}"/>${[-0.2, 0, 0.2].map(f => `<path class="haken" d="M${x0 + b / 2 + f * b} ${y}v26"/>`).join('')}`;
      return `<g class="il-el ${t.art}${an}${fest}" data-il-teil="${k}"${t.fest ? '' : ' tabindex="-1"'}>${form}<text class="il-mass" x="${x0 - 22}" y="${y + 13}">${Math.round(t.h)}</text>${t.fest ? '' : `<rect class="il-griff" x="${x0 - 120}" y="${y - 24}" width="${b + 130}" height="48"/>`}</g>`;
    }).join('');
    return `<svg class="il-svg" viewBox="0 0 ${W} ${H + RAND_O * 2}" data-il-svg role="img" aria-label="Abteil ${aktiv + 1} von vorn: ${teile.map(t => `${t.fest ? 'Trennboden' : ARTEN[t.art]} bei ${Math.round(t.h)} mm`).join(', ') || 'leer'}">
      ${marken}<rect class="il-korpus" x="${x0}" y="${RAND_O}" width="${b}" height="${H}" rx="4"/>${tuer}${elemente}</svg>`;
  }

  /* 2. Bedienfeld */
  function html() {
    const innen = o.innen(), esc = o.esc;
    const kiKarte = `<button type="button" class="il-ki" data-il="ki"${o.kiDa() === false ? ' hidden' : ''}><span class="il-ki-ic">${KI}</span><span><b>Mit KI erstellen</b><small>Skizze, Foto, PDF oder Beschreibung hochladen – die KI baut daraus Ihren Spind, Sie passen ihn danach an.</small></span></button>`;
    const modus = `<div class="seg il-modus" role="group" aria-label="Innenleben" style="--n:2;--i:${innen ? 1 : 0}"><i aria-hidden="true"></i><button type="button" data-il="standard" aria-pressed="${!innen}">Standard</button><button type="button" data-il="frei" aria-pressed="${!!innen}">Frei einteilen</button></div>`;
    if (!innen) {
      const text = o.fach() === 'halb' ? 'Zwei Fächer übereinander, je mit Kleiderstange und Garderobenhaken.' : 'Hutboden oben, darunter Kleiderstange mit drei Garderobenhaken – ganze Höhe für lange Kleidung.';
      return `<div class="il">${modus}<p class="il-text">${esc(text)}</p><p class="il-text klein">Mehr Böden, andere Höhen, Fächer nur in einzelnen Abteilen? Mit „Frei einteilen“ legen Sie jedes Abteil selbst fest. Solche Sonderausführungen prüft unser Vertrieb und bietet sie Ihnen individuell an.</p>${kiKarte}</div>`;
    }
    aktiv = Math.min(aktiv, innen.abteile.length - 1);
    const a = innen.abteile[aktiv];
    const reiter = `<div class="il-reiter" role="tablist" aria-label="Abteil">${innen.abteile.map((x, i) => `<button type="button" role="tab" data-il-abteil="${i}" aria-selected="${i === aktiv}">Abteil ${i + 1}</button>`).join('')}</div>`;
    const tueren = `<div class="seg il-tuer" role="group" aria-label="Türen in Abteil ${aktiv + 1}" style="--n:2;--i:${a.tuer === 'zwei' ? 1 : 0}"><i aria-hidden="true"></i>${Object.entries(TUEREN).map(([k, t]) => `<button type="button" data-il-tuer="${k}" aria-pressed="${a.tuer === k}">${t}</button>`).join('')}</div>`;
    const zeilen = a.teile.map((t, k) => ({ t, k })).reverse().map(({ t, k }) => t.fest
      ? `<div class="il-zeile fest" data-il-zeile="${k}"><span class="il-sym">${SYMBOL.boden}</span><span class="il-name">Trennboden<small>fest, zwischen den Türen</small></span><span class="il-wert">${Math.round(t.h)} mm</span><span class="il-schloss" title="Gehört zu den zwei Türen">${SCHLOSS}</span></div>`
      : `<div class="il-zeile${k === gewaehlt ? ' an' : ''}" data-il-zeile="${k}"><span class="il-sym">${SYMBOL[t.art]}</span><label class="il-name" for="ilH${k}">${ARTEN[t.art]}</label>
          <span class="il-h"><button type="button" data-il-schritt="-25" aria-label="25 mm tiefer">−</button><input id="ilH${k}" type="number" inputmode="numeric" min="${INNEN.min}" max="${INNEN.max}" step="5" value="${Math.round(t.h)}" data-il-h="${k}"><span>mm</span><button type="button" data-il-schritt="25" aria-label="25 mm höher">+</button></span>
          <button type="button" class="il-weg" data-il-weg="${k}" aria-label="${ARTEN[t.art]} bei ${Math.round(t.h)} mm entfernen">${WEG}</button></div>`).join('');
    const hinweise = innenHinweise({ abteile: [a] }).map(h => `<li>${esc(h.text)}</li>`).join('');
    const alle = innen.abteile.length > 1 ? `<button type="button" class="il-link" data-il="alle">Diese Einteilung für alle Abteile übernehmen</button>` : '';
    return `<div class="il">${modus}${reiter}
      <div class="il-feld">
        <div class="il-zeichnung">${svg(a)}<small>Höhe in mm über dem Innenboden · zum Verschieben ziehen</small></div>
        <div class="il-liste">
          <div class="il-l">Türen</div>${tueren}
          <div class="il-l">Einbauten <small>von oben nach unten</small></div>
          <div class="il-zeilen">${zeilen || '<p class="il-leer">Noch leer – fügen Sie Böden oder eine Kleiderstange hinzu.</p>'}</div>
          <div class="il-dazu"><button type="button" class="btn rand" data-il-neu="boden">${SYMBOL.boden} Fachboden</button><button type="button" class="btn rand" data-il-neu="stange">${SYMBOL.stange} Kleiderstange</button></div>
          ${hinweise ? `<ul class="il-hinweise">${hinweise}</ul>` : ''}
          ${alle}
        </div>
      </div>
      <p class="il-text klein">Sonderausführung: Unser Vertrieb prüft die Einteilung und bietet sie Ihnen individuell an.</p>
      ${kiKarte}</div>`;
  }

  /* 3. Ereignisse */
  const kopie = () => structuredClone(o.innen());
  function aendern(fn, { still = false } = {}) {
    const innen = kopie(); if (!innen) return;
    fn(innen.abteile[aktiv], innen);
    o.setzen(innenBereinigen(innen, o.anzahl()), { still });
  }
  // freie Höhe für ein neues Teil: Mitte der größten Lücke
  function freieHoehe(a, art) {
    const hs = [0, ...a.teile.map(t => t.h), INNEN.hoehe].sort((x, y) => x - y);
    let best = [0, 0];
    for (let k = 1; k < hs.length; k++) if (hs[k] - hs[k - 1] > best[1] - best[0]) best = [hs[k - 1], hs[k]];
    // Kleiderstange dicht unter den Boden darüber, Boden in die Mitte
    const h = art === 'stange' && best[1] < INNEN.hoehe ? best[1] - (INNEN.stangeAbstand + INNEN.dicke / 2) : (best[0] + best[1]) / 2;
    return Math.round(Math.min(INNEN.max, Math.max(INNEN.min, h)) / 5) * 5;
  }
  function klick(e) {
    const t = e.target.closest('[data-il], [data-il-abteil], [data-il-tuer], [data-il-weg], [data-il-neu], [data-il-schritt], [data-il-zeile]'); if (!t) return false;
    const d = t.dataset;
    if (d.il === 'standard') o.setzen(null);
    else if (d.il === 'frei') { aktiv = 0; gewaehlt = -1; o.setzen(innenBereinigen(standardInnen(o.anzahl(), o.fach()), o.anzahl())); }
    else if (d.il === 'ki') o.ki();
    else if (d.il === 'alle') { const innen = kopie(); innen.abteile = innen.abteile.map(() => structuredClone(innen.abteile[aktiv])); o.setzen(innenBereinigen(innen, o.anzahl())); }
    else if (d.ilAbteil !== undefined) { aktiv = Number(d.ilAbteil); gewaehlt = -1; o.setzen(o.innen()); }
    else if (d.ilTuer) aendern(a => { a.tuer = d.ilTuer; });
    else if (d.ilWeg !== undefined) { gewaehlt = -1; aendern(a => { a.teile.splice(Number(d.ilWeg), 1); }); }
    else if (d.ilNeu) aendern(a => { const h = freieHoehe(a, d.ilNeu); a.teile.push({ art: d.ilNeu, h }); gewaehlt = -1; });
    else if (d.ilSchritt) {
      const k = Number(t.closest('[data-il-zeile]').dataset.ilZeile);
      aendern(a => { a.teile[k].h += Number(d.ilSchritt); });
    } else return false;
    return true;
  }
  function eingabe(e) {
    const inp = e.target.closest('[data-il-h]'); if (!inp) return false;
    const k = Number(inp.dataset.ilH), v = Number(inp.value);
    if (!Number.isFinite(v)) return true;
    aendern(a => { a.teile[k].h = v; });
    return true;
  }
  // Ziehen in der Zeichnung: Raster 25 mm (mit Umschalttaste 5 mm); während des Ziehens nur 3D und Zeichnung, danach alles
  let zug = null;
  function runter(e) {
    const g = e.target.closest('[data-il-teil]'), svgEl = e.target.closest('[data-il-svg]');
    if (!g || !svgEl || g.classList.contains('fest')) return false;
    e.preventDefault();
    const k = Number(g.dataset.ilTeil);
    gewaehlt = k; zug = { k, svgEl, g, id: e.pointerId, h0: o.innen().abteile[aktiv].teile[k].h };
    svgEl.setPointerCapture?.(e.pointerId); g.classList.add('an');
    return true;
  }
  function ziehen(e) {
    if (!zug || e.pointerId !== zug.id) return;
    const m = zug.svgEl.getScreenCTM(); if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), r = e.shiftKey ? 5 : 25;
    const h = Math.min(INNEN.max, Math.max(INNEN.min, Math.round((RAND_O + H - p.y) / r) * r));
    const innen = kopie(), t = innen.abteile[aktiv].teile[zug.k]; if (!t || t.h === h) return;
    t.h = h;
    // Zeichnung direkt mitführen; Reihenfolge erst beim Loslassen neu sortieren
    zug.g.setAttribute('transform', `translate(0 ${yVon(h) - yVon(zug.h0)})`);
    const mass = zug.g.querySelector('.il-mass'); if (mass) mass.textContent = String(h);
    const inp = document.querySelector(`[data-il-h="${zug.k}"]`); if (inp) inp.value = String(h);
    o.setzen({ abteile: innen.abteile }, { still: true });
  }
  function hoch(e) {
    if (!zug || e.pointerId !== zug.id) return;
    const h = o.innen().abteile[aktiv].teile[zug.k]?.h; zug = null;
    const innen = innenBereinigen(o.innen(), o.anzahl());
    gewaehlt = innen.abteile[aktiv].teile.findIndex(t => !t.fest && t.h === h);
    o.setzen(innen);
  }
  return { html, klick, eingabe, runter, ziehen, hoch, abteil: () => aktiv };
}
