/* =====================================================================
   Kleiderspind BA26 – Schritt „Sonderausführung“ (Vertriebsansicht): Standard oder frei einteilen
   ---------------------------------------------------------------------
   Je Abteil: eine oder zwei Türen (jede Tür in eigener Farbe), Fachböden, Kleiderstangen, Trennwand über einen Bereich.
   Für den ganzen Spind: Anzahl der Abteile (auf Anfrage 1–6), Schrägdach, Sonderfarben für Korpus, Türen und Unterbau, Schlossart
   und freie Wünsche für den Vertrieb. Je Abteil zusätzlich die Breite (300/400 mm, auch gemischt). Höhen in der Ansicht des Abteils ziehen
   (Raster 25 mm) oder auf den Millimeter eintragen; die 3D-Bühne folgt sofort. Datenmodell: betriebseinrichtung/gemeinsam/spind-innen.js.
   Zurück auf „Standard“ und wieder „Frei einteilen“ stellt die letzte eigene Einteilung wieder her (merkt app.js).
   Inhalt
     1. Zeichnung des Abteils (SVG)  2. Bedienfeld  3. Ereignisse (Klicks, Eingaben, Ziehen)
   ===================================================================== */
import { INNEN, ARTEN, TUEREN, BREITEN, SCHLOESSER, innenBereinigen, innenHinweise, innenBreiten, tuerenWechseln } from '/betriebseinrichtung/gemeinsam/spind-innen.js';
import { COLORS } from '/shared/surface-library.js';

const KI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z"/><path d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';
const WEG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const SCHLOSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/></svg>';
const SYMBOL = {
  boden: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="10.5" width="18" height="3" rx=".8"/></svg>',
  stange: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16" stroke-width="2.4"/><path d="M12 9v3.5c0 1.6 2.5 1.6 2.5 0"/></svg>',
};
const hex = c => COLORS[c]?.hex || '#C9CDCF';

/**
 * @param {{ esc: (s: any) => string, innen: () => any, anzahl: () => number, breite: () => number, fach: () => string,
 *   farben: () => { korpus: string, tuer: string }, setzen: (innen: any, o?: { still?: boolean }) => void,
 *   standard: () => void, frei: () => void, ki: () => void, kiDa: () => boolean | null, abteile: (n: number) => void,
 *   standardAnzahl: () => number[] }} o
 *   setzen: still = während des Ziehens (nur 3D, kein Neuzeichnen); farben = gewählte Merkmalsfarben (RAL); breite = Abteilbreite laut Merkmal;
 *   abteile = Anzahl ändern (app.js gleicht das Merkmal an, wo es geht); standardAnzahl = ohne Anfrage erlaubte Anzahlen
 */
export function createInnenUI(o) {
  let aktiv = 0, gewaehlt = -1;

  /* 1. Zeichnung: Abteil von vorn, Höhen links, Türen rechts in ihrer Farbe */
  const RAND_L = 150, RAND_O = 30, H = INNEN.hoehe;
  const yVon = h => RAND_O + H - h;
  function svg(abteil, innen) {
    const b = abteil.breite || o.breite(), W = RAND_L + b + 70, x0 = RAND_L, teile = abteil.teile;
    // Rasterzahl weglassen, wo eine Höhenangabe eines Teils steht
    const marken = [0, 400, 800, 1200, 1600].map(h => `<g class="il-raster"><path d="M${x0 - 12} ${yVon(h)}h${b + 24}"/>${teile.some(t => Math.abs(t.h - h) < 45) ? '' : `<text x="${x0 - 22}" y="${yVon(h) + 13}">${h}</text>`}</g>`).join('');
    const tuerStd = innen.tuerfarbe || o.farben().tuer;
    const tueren = (abteil.tuer === 'zwei' ? [[0, INNEN.trenn], [INNEN.trenn, H]] : [[0, H]])
      .map(([v, bis], k) => `<rect class="il-tuerfarbe" x="${x0 + b + 16}" y="${yVon(bis) + 4}" width="22" height="${bis - v - 8}" rx="6" style="fill:${hex(abteil.farben[k] || tuerStd)}"/>`).join('');
    const wand = abteil.wand ? `<path class="il-wand" d="M${x0 + b / 2} ${yVon(abteil.wand.bis)}V${yVon(abteil.wand.von)}"/>` : '';
    const elemente = teile.map((t, k) => {
      const y = yVon(t.h), an = k === gewaehlt ? ' an' : '', fest = t.fest ? ' fest' : '';
      const form = t.art === 'boden'
        ? `<rect x="${x0 + 3}" y="${y - INNEN.dicke / 2}" width="${b - 6}" height="${INNEN.dicke}" rx="3"/>`
        : `<path d="M${x0 + 14} ${y}H${x0 + b - 14}"/>${[-0.2, 0, 0.2].map(f => `<path class="haken" d="M${x0 + b / 2 + f * b} ${y}v26"/>`).join('')}`;
      return `<g class="il-el ${t.art}${an}${fest}" data-il-teil="${k}">${form}<text class="il-mass" x="${x0 - 22}" y="${y + 13}">${Math.round(t.h)}</text>${t.fest ? '' : `<rect class="il-griff" x="${x0 - 120}" y="${y - 24}" width="${b + 130}" height="48"/>`}</g>`;
    }).join('');
    const dach = innen.dach ? `<path class="il-dach" d="M${x0 - 4} ${RAND_O - 4}h${b + 8}"/>` : '';
    return `<svg class="il-svg" viewBox="0 0 ${W} ${H + RAND_O * 2}" data-il-svg role="img" aria-label="Abteil ${aktiv + 1} von vorn: ${teile.map(t => `${t.fest ? 'Trennboden' : ARTEN[t.art]} bei ${Math.round(t.h)} mm`).join(', ') || 'leer'}${abteil.wand ? `, Trennwand ${abteil.wand.von} bis ${abteil.wand.bis} mm` : ''}">
      ${marken}<rect class="il-korpus" x="${x0}" y="${RAND_O}" width="${b}" height="${H}" rx="4"/>${dach}${tueren}${wand}${elemente}</svg>`;
  }

  /* 2. Bedienfeld */
  const farbWahl = (name, wert, leer, beschriftung) => `<label class="il-farbe"><span class="il-punkt" style="--c:${wert ? hex(wert) : 'transparent'}"></span><span class="il-fl">${beschriftung}</span>
    <select data-il-farbe="${name}"><option value="">${leer}</option>${Object.entries(COLORS).map(([c, x]) => `<option value="${c}"${c === wert ? ' selected' : ''}>${x.name} (RAL ${c})</option>`).join('')}</select></label>`;
  const schalter = (name, text, an) => `<button type="button" class="schalter il-schalter" role="switch" aria-checked="${an}" data-il="${name}"><span>${text}</span><i aria-hidden="true"></i></button>`;
  function html() {
    const innen = o.innen(), esc = o.esc;
    // KI nur für angemeldete Mitarbeiter (kostet je Aufruf); sonst ein schlichter Hinweis ohne Verweis
    const kiKarte = o.kiDa() === false ? '<p class="il-text klein">Spind mit KI: nach der Anmeldung im Mitarbeiterbereich verfügbar.</p>' : `<button type="button" class="il-ki" data-il="ki"><span class="il-ki-ic">${KI}</span><span><b>Mit KI erstellen oder ändern</b><small>Skizze, Foto, PDF oder Beschreibung – neuer Spind oder nur die genannten Änderungen am aktuellen.</small></span></button>`;
    const modus = `<div class="seg il-modus" role="group" aria-label="Ausführung" style="--n:2;--i:${innen ? 1 : 0}"><i aria-hidden="true"></i><button type="button" data-il="standard" aria-pressed="${!innen}">Standard</button><button type="button" data-il="frei" aria-pressed="${!!innen}">Frei einteilen</button></div>`;
    if (!innen) {
      const text = o.fach() === 'halb' ? 'Zwei Fächer übereinander, je mit Kleiderstange und Garderobenhaken.' : 'Hutboden oben, darunter Kleiderstange mit drei Garderobenhaken – ganze Höhe für lange Kleidung.';
      return `<div class="il">${modus}<p class="il-text">${esc(text)}</p><p class="il-text klein">„Frei einteilen“: Böden, Stangen und Trennwände je Abteil, jede Tür in eigener Farbe, Schrägdach und Sonderfarben. Sonderausführungen prüft der Vertrieb und bietet sie individuell an.</p>${kiKarte}</div>`;
    }
    aktiv = Math.min(aktiv, innen.abteile.length - 1);
    const a = innen.abteile[aktiv];
    const reiter = `<div class="il-reiter" role="tablist" aria-label="Abteil">${innen.abteile.map((x, i) => `<button type="button" role="tab" data-il-abteil="${i}" aria-selected="${i === aktiv}">Abteil ${i + 1}</button>`).join('')}</div>`;
    const breiteSeg = `<div class="seg il-breite" role="group" aria-label="Breite von Abteil ${aktiv + 1}" style="--n:${BREITEN.length};--i:${Math.max(0, BREITEN.indexOf(a.breite || o.breite()))}"><i aria-hidden="true"></i>${BREITEN.map(bb => `<button type="button" data-il-breite="${bb}" aria-pressed="${(a.breite || o.breite()) === bb}">${bb} mm</button>`).join('')}</div>`;
    const tueren = `<div class="seg il-tuer" role="group" aria-label="Türen in Abteil ${aktiv + 1}" style="--n:2;--i:${a.tuer === 'zwei' ? 1 : 0}"><i aria-hidden="true"></i>${Object.entries(TUEREN).map(([k, t]) => `<button type="button" data-il-tuer="${k}" aria-pressed="${a.tuer === k}">${t}</button>`).join('')}</div>`;
    const tuerFarben = (a.tuer === 'zwei' ? ['Tür oben', 'Tür unten'] : ['Tür']).map((t, j) => { const k = a.tuer === 'zwei' ? 1 - j : 0; return farbWahl(`tuer:${k}`, a.farben[k], 'Wie alle Türen', t); }).join('');
    const zeilen = a.teile.map((t, k) => ({ t, k })).reverse().map(({ t, k }) => t.fest
      ? `<div class="il-zeile fest" data-il-zeile="${k}"><span class="il-sym">${SYMBOL.boden}</span><span class="il-name">Trennboden<small>fest, zwischen den Türen</small></span><span class="il-wert">${Math.round(t.h)} mm</span><span class="il-schloss" title="Gehört zu den zwei Türen">${SCHLOSS}</span></div>`
      : `<div class="il-zeile${k === gewaehlt ? ' an' : ''}" data-il-zeile="${k}"><span class="il-sym">${SYMBOL[t.art]}</span><label class="il-name" for="ilH${k}">${ARTEN[t.art]}</label>
          <span class="il-h"><button type="button" data-il-schritt="-25" aria-label="25 mm tiefer">−</button><input id="ilH${k}" type="number" inputmode="numeric" min="${INNEN.min}" max="${INNEN.max}" step="5" value="${Math.round(t.h)}" data-il-h="${k}"><span>mm</span><button type="button" data-il-schritt="25" aria-label="25 mm höher">+</button></span>
          <button type="button" class="il-weg" data-il-weg="${k}" aria-label="${ARTEN[t.art]} bei ${Math.round(t.h)} mm entfernen">${WEG}</button></div>`).join('');
    const wand = `${schalter('wand', 'Trennwand mittig', !!a.wand)}${a.wand ? `<div class="il-wandmass"><label>von <input type="number" inputmode="numeric" step="5" min="0" max="${INNEN.hoehe}" value="${a.wand.von}" data-il-wand="von"> mm</label><label>bis <input type="number" inputmode="numeric" step="5" min="0" max="${INNEN.hoehe}" value="${a.wand.bis}" data-il-wand="bis"> mm</label></div>` : ''}`;
    const hinweise = innenHinweise({ abteile: [a] }).map(h => `<li>${esc(h.text)}</li>`).join('');
    const alle = innen.abteile.length > 1 ? `<button type="button" class="il-link" data-il="alle">Dieses Abteil auf alle übertragen</button>` : '';
    const f = o.farben(), n = innen.abteile.length, normal = o.standardAnzahl();
    const breiten = innenBreiten(innen, o.breite()), gesamt = breiten.reduce((s2, x) => s2 + x, 0);
    const anfrage = !normal.includes(n) || (normal.includes(n) && new Set(breiten).size > 1) ? ' · auf Anfrage' : '';
    const anzahl = `<div class="il-anzahl"><b>Abteile</b><span class="il-h"><button type="button" data-il="weniger" aria-label="Ein Abteil weniger"${n <= INNEN.abteileMin ? ' disabled' : ''}>−</button><output aria-live="polite">${n}</output><button type="button" data-il="mehr" aria-label="Ein Abteil mehr"${n >= INNEN.abteileMax ? ' disabled' : ''}>+</button></span><small>${gesamt.toLocaleString('de-DE')} mm breit${anfrage}</small></div>`;
    const schloss = `<label class="il-farbe ohne"><span class="il-fl">Schloss</span><select data-il-schloss><option value="">Standard (Drehriegel)</option>${Object.entries(SCHLOESSER).map(([k, t]) => `<option value="${k}"${innen.schloss === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    const wunsch = `<label class="il-wunsch"><b>Weitere Wünsche <small>für den Vertrieb, z. B. Schubladen, Spiegel, Namensschild, andere Höhe</small></b><textarea data-il-wunsch rows="3" maxlength="${INNEN.wunschMax}" class="eingabe" placeholder="Was der Konfigurator nicht zeigt, setzen wir auf Anfrage oft trotzdem um.">${esc(innen.wunsch || '')}</textarea></label>`;
    return `<div class="il">${modus}${reiter}
      <div class="il-feld">
        <div class="il-zeichnung">${svg(a, innen)}<small>Höhe in mm über dem Innenboden · zum Verschieben ziehen</small></div>
        <div class="il-liste">
          <div class="il-l">Breite</div>${breiteSeg}
          <div class="il-l">Türen</div>${tueren}<div class="il-farben">${tuerFarben}</div>
          <div class="il-l">Einbauten <small>von oben nach unten</small></div>
          <div class="il-zeilen">${zeilen || '<p class="il-leer">Noch leer – fügen Sie Böden oder eine Kleiderstange hinzu.</p>'}</div>
          <div class="il-dazu"><button type="button" class="btn rand" data-il-neu="boden">${SYMBOL.boden} Fachboden</button><button type="button" class="btn rand" data-il-neu="stange">${SYMBOL.stange} Kleiderstange</button></div>
          ${wand}
          ${hinweise ? `<ul class="il-hinweise">${hinweise}</ul>` : ''}
          ${alle}
        </div>
      </div>
      <div class="il-ganz"><div class="il-l">Ganzer Spind</div>
        ${anzahl}
        ${schalter('dach', 'Schrägdach aufgesetzt', !!innen.dach)}
        <div class="il-farben">${farbWahl('korpus', innen.korpus, `Wie gewählt (RAL ${f.korpus})`, 'Korpus')}${farbWahl('tuerfarbe', innen.tuerfarbe, `Wie gewählt (RAL ${f.tuer})`, 'Alle Türen')}${farbWahl('sockel', innen.sockel, 'Schwarz (RAL 9005)', 'Sockel, Füße, Bankgestell')}${schloss}</div>
        ${wunsch}
      </div>
      <p class="il-text klein">Sonderausführung: Auf Anfrage geht mehr als im Standardprogramm – der Vertrieb prüft die Einteilung und bietet sie individuell an.</p>
      ${kiKarte}</div>`;
  }

  /* 3. Ereignisse */
  const kopie = () => structuredClone(o.innen());
  function aendern(fn, { still = false } = {}) {
    const innen = kopie(); if (!innen) return;
    fn(innen.abteile[aktiv], innen);
    o.setzen(innenBereinigen(innen, o.anzahl()), { still });
  }
  // freie Höhe für ein neues Teil: Mitte der größten Lücke; Kleiderstange dicht unter den Boden darüber
  function freieHoehe(a, art) {
    const hs = [0, ...a.teile.map(t => t.h), INNEN.hoehe].sort((x, y) => x - y);
    let best = [0, 0];
    for (let k = 1; k < hs.length; k++) if (hs[k] - hs[k - 1] > best[1] - best[0]) best = [hs[k - 1], hs[k]];
    const h = art === 'stange' && best[1] < INNEN.hoehe ? best[1] - (INNEN.stangeAbstand + INNEN.dicke / 2) : (best[0] + best[1]) / 2;
    return Math.round(Math.min(INNEN.max, Math.max(INNEN.min, h)) / 5) * 5;
  }
  function klick(e) {
    const t = e.target.closest('[data-il], [data-il-abteil], [data-il-tuer], [data-il-breite], [data-il-weg], [data-il-neu], [data-il-schritt]'); if (!t) return false;
    const d = t.dataset;
    if (d.il === 'standard') o.standard();
    else if (d.il === 'frei') { gewaehlt = -1; o.frei(); }
    else if (d.il === 'ki') o.ki();
    else if (d.il === 'alle') { const innen = kopie(); innen.abteile = innen.abteile.map(() => structuredClone(innen.abteile[aktiv])); o.setzen(innenBereinigen(innen, o.anzahl())); }
    else if (d.il === 'mehr' || d.il === 'weniger') { const n = o.innen().abteile.length + (d.il === 'mehr' ? 1 : -1); if (d.il === 'mehr') aktiv = n - 1; else aktiv = Math.min(aktiv, n - 1); gewaehlt = -1; o.abteile(n); }
    else if (d.ilBreite) aendern(a => { a.breite = Number(d.ilBreite) === o.breite() ? 0 : Number(d.ilBreite); });
    else if (d.il === 'dach') aendern((a, innen) => { innen.dach = !innen.dach; });
    else if (d.il === 'wand') aendern(a => {
      // Standard: vom Boden bis unter den untersten Boden über 1 m (Schwarz-Weiß-Trennung), sonst 1340 mm
      const b = a.teile.find(x => x.art === 'boden' && x.h > 1000);
      a.wand = a.wand ? null : { von: 0, bis: b ? b.h - INNEN.dicke : 1340 };
    });
    else if (d.ilAbteil !== undefined) { aktiv = Number(d.ilAbteil); gewaehlt = -1; o.setzen(o.innen()); }
    else if (d.ilTuer) aendern(a => { tuerenWechseln(a, d.ilTuer); });
    else if (d.ilWeg !== undefined) { gewaehlt = -1; aendern(a => { a.teile.splice(Number(d.ilWeg), 1); }); }
    else if (d.ilNeu) aendern(a => { a.teile.push({ art: d.ilNeu, h: freieHoehe(a, d.ilNeu) }); gewaehlt = -1; });
    else if (d.ilSchritt) { const k = Number(t.closest('[data-il-zeile]').dataset.ilZeile); aendern(a => { a.teile[k].h += Number(d.ilSchritt); }); }
    else return false;
    return true;
  }
  function eingabe(e) {
    const el = e.target;
    if (el.matches('[data-il-h]')) { const v = Number(el.value); if (Number.isFinite(v)) aendern(a => { a.teile[Number(el.dataset.ilH)].h = v; }); return true; }
    if (el.matches('[data-il-wand]')) { const v = Number(el.value); if (Number.isFinite(v)) aendern(a => { if (a.wand) a.wand[el.dataset.ilWand] = v; }); return true; }
    if (el.matches('[data-il-schloss]')) { aendern((a, innen) => { innen.schloss = el.value; }); return true; }
    if (el.matches('[data-il-wunsch]')) { aendern((a, innen) => { innen.wunsch = el.value; }); return true; }
    if (el.matches('[data-il-farbe]')) {
      const [name, k] = el.dataset.ilFarbe.split(':'), v = el.value;
      aendern((a, innen) => { if (name === 'tuer') { a.farben[Number(k)] = v; } else { innen[name] = v; if (name === 'tuerfarbe') innen.abteile.forEach(x => { x.farben = []; }); } });
      return true;
    }
    return false;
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
    o.setzen(innen, { still: true });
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
