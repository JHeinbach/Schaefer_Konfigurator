/* =====================================================================
   Kleiderspind KL26 – Schritt „Sonderwunsch“ (früher „Innenausstattung“): Einteilung und Ausführung je Abteil, dann der ganze Spind
   ---------------------------------------------------------------------
   Oben der Hinweis: Sonderwünsche erst ab einer bestimmten Stückzahl, Machbarkeit wird geprüft.
   Ein Schritt, nach Abteilen geordnet: oben „Alle gleich“ oder Abteil 1, 2, 3 …; je Abteil zuerst die
   Einteilung (Türen, Fachböden, Kleiderstangen, Trennwand), dann die Türfarbe. Darunter, was den ganzen Spind betrifft
   (Schrägdach, Schloss, Wünsche). Alles ist in 3D zu sehen; Zubehör zum Dazukaufen steht in zukauf.js.
   Regeln aus spind-innen.js: Fachböden nur in den 13 Einhängeschlitzen (CAD), eine
   Kleiderstange hängt unter einem Boden oder dem Deckel und wandert mit ihm, die Trennwand hängt an der obersten Stange.
   Ziehen in der Zeichnung springt von Schlitz zu Schlitz; die 3D-Bühne folgt sofort.
   Ausgangspunkt ist die Einteilung der Produktgruppe (o.gruppe): bei KL26-W4FB sind die Abteile verschieden (links Kleidung,
   rechts 4 Fachböden) – dann beginnt der Schritt bei Abteil 1 statt bei „Alle gleich“. Das Zylinderschloss ist ein eigenes
   Merkmal (Schritt „Tür, Schloss & Boden“); hier erscheint es nur noch, wenn ein älterer Link es als Sonderwunsch enthält.
   Inhalt
     1. Zeichnung des Abteils (SVG)  2. Bedienfeld  3. Ereignisse (Klicks, Texteingabe, Ziehen)
   ===================================================================== */
import { INNEN, RASTER, GRENZE_BOEDEN, SCHLOESSER, innenBereinigen, innenHinweise, standardInnen, tuerenWechseln, trennwandBereich,
  freieSchlitze, bodenSetzen, stangeUmschalten, schlitz, farbName } from './spind-innen.js';
import { COLORS } from 'konfigurator/farben';

const WEG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const SCHLOSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/></svg>';
const SYMBOL = {
  boden: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="10.5" width="18" height="3" rx=".8"/></svg>',
  deckel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18" stroke-width="2.4"/><path d="M3 6v4M21 6v4"/></svg>',
  stange: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16" stroke-width="2.2"/><path d="M12 8v4.5c0 1.8 2.8 1.8 2.8 0"/></svg>',
  wand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16" stroke-width="2"/><rect x="10.5" y="5" width="3" height="15" rx=".6"/></svg>',
  dach: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9 12 5l8 4"/><rect x="5" y="9" width="14" height="11" rx="1"/></svg>',
};
const HINWEIS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
// Farbfeld einer RAL-Farbe (unbekannt: Grau). hell(): Helligkeit nach YIQ über 150 von 255 → dunkle Schrift
const hex = c => COLORS[c]?.hex || '#C9CDCF';
// Ist die Farbe hell (YIQ über 150 von 255)? Dann dunkle Schrift
const hell = c => { const h = hex(c).slice(1); return (parseInt(h.slice(0, 2), 16) * 299 + parseInt(h.slice(2, 4), 16) * 587 + parseInt(h.slice(4, 6), 16) * 114) / 1000 > 150; };

/**
 * @param {{ esc: (s: any) => string, innen: () => any, anzahl: () => number, breite: () => number, fach: () => string,
 *   tuerfarbe: () => string, tuerfarben: string[], gruppe: () => string, setzen: (innen: any, o?: { still?: boolean, text?: boolean }) => void, zuruecksetzen: () => void }} o
 *   innen: aktuelle Ausführung oder null (= Standard laut Fachhöhe); tuerfarbe: Türfarbe aus dem Schritt „Farben“; tuerfarben: wählbare RAL-Farben je Tür;
 *   setzen: still = während des Ziehens (nur 3D), text = Texteingabe (nicht neu zeichnen)
 */
export function createInnenausstattung(o) {
  let aktiv = 0, gewaehlt = -1, gleich = true, tuerWahl = 0;
  /** Ausführung zum Bearbeiten: die aktuelle oder der Standard */
  const arbeit = () => structuredClone(o.innen() || standardInnen(o.anzahl(), o.fach(), o.gruppe()));
  const einteilung = a => JSON.stringify([a.tuer, a.teile, !!a.wand, a.farben]);
  const alleGleich = innen => innen.abteile.every(a => einteilung(a) === einteilung(innen.abteile[0]));

  /* 1. Zeichnung: Abteil von vorn, Einhängeschlitze an der Seite, Böden mit ihrer Stange zum Ziehen */
  const RAND_L = 150, RAND_O = 30, H = INNEN.hoehe;
  const yVon = h => RAND_O + H - h;
  // Zeichnung eines Abteils (Türen, Böden, Stangen, Trennwand) als SVG, Höhen maßstäblich
  function svg(a) {
    const b = a.breite || o.breite(), W = RAND_L + b + 40, x0 = RAND_L, teile = a.teile;
    const schlitze = RASTER.map(h => `<path class="ia-loch" d="M${x0 + 8} ${yVon(h) + 6}v12M${x0 + b - 8} ${yVon(h) + 6}v12"/>`).join('');
    const marken = [0, 400, 800, 1200, 1600].map(h => teile.some(t => Math.abs(t.h - h) < 45) ? '' : `<text class="ia-skala" x="${x0 - 22}" y="${yVon(h) + 13}">${h}</text>`).join('');
    const stangeForm = h => `<path d="M${x0 + 14} ${yVon(h)}H${x0 + b - 14}"/>${[-0.2, 0, 0.2].map(f => `<path class="haken" d="M${x0 + b / 2 + f * b} ${yVon(h)}v26"/>`).join('')}`;
    const wand = a.wand ? `<rect class="ia-wand" x="${x0 + b / 2 - 4}" y="${yVon(a.wand.bis)}" width="8" height="${a.wand.bis - a.wand.von}" rx="2"/>` : '';
    // Stange unter dem Deckel: gehört zu keinem Boden
    const deckel = teile.some(t => t.art === 'stange' && t.h === INNEN.stangeOben) ? `<g class="ia-el stange fest">${stangeForm(INNEN.stangeOben)}</g>` : '';
    const elemente = teile.map((t, k) => {
      if (t.art !== 'boden') return '';
      const y = yVon(t.h), an = k === gewaehlt ? ' an' : '', fest = t.fest ? ' fest' : '';
      const s = teile.find(x => x.art === 'stange' && x.h === t.h - INNEN.stangeUnter);
      const griff = t.fest ? '' : `<rect class="ia-griff" x="${x0 - 130}" y="${y - 26}" width="${b + 140}" height="${s ? 120 : 52}"/><g class="ia-pfeil" transform="translate(${x0 + b + 18} ${y})"><path d="M0 -16l-7 8h14zM0 16l-7 -8h14z"/></g>`;
      return `<g class="ia-el boden${an}${fest}" data-ia-teil="${k}"><rect x="${x0 + 3}" y="${y - INNEN.dicke / 2}" width="${b - 6}" height="${INNEN.dicke}" rx="3"/>${s ? `<g class="stange">${stangeForm(s.h)}</g>` : ''}<text class="ia-mass" x="${x0 - 22}" y="${y + 13}">${Math.round(t.h)}</text>${griff}</g>`;
    }).join('');
    const label = [...teile.map(t => `${t.fest ? 'Trennboden' : t.art === 'boden' ? 'Fachboden' : 'Kleiderstange'} bei ${Math.round(t.h)} mm`), ...(a.wand ? ['Trennwand'] : [])].join(', ') || 'leer';
    return `<svg class="ia-svg" viewBox="0 0 ${W} ${H + RAND_O * 2}" data-ia-svg role="img" aria-label="Abteil von vorn: ${label}">
      <rect class="ia-korpus" x="${x0}" y="${RAND_O}" width="${b}" height="${H}" rx="4"/>${schlitze}${marken}${wand}${deckel}${elemente}</svg>`;
  }

  /* 2. Bedienfeld */
  const schalter = (attr, an, sym, text, aus = '') => `<button type="button" class="ia-wahl" role="switch" ${attr} aria-checked="${an}"${aus ? ' disabled' : ''}><span class="ia-sym">${SYMBOL[sym]}</span><span>${text}${aus ? `<small>${aus}</small>` : ''}</span><i aria-hidden="true"></i></button>`;
  // Inhalt des Schritts „Sonderwunsch“: Hinweis, Abteilwahl, Zeichnung und Bedienfeld, Spind-Optionen
  function html() {
    const esc = o.esc, innen = arbeit(), n = innen.abteile.length;
    gleich = gleich && alleGleich(innen);
    aktiv = gleich ? 0 : Math.min(aktiv, n - 1);
    const a = innen.abteile[aktiv];
    tuerWahl = Math.min(tuerWahl, a.farben.length - 1);
    const reiter = n > 1 ? `<div class="ia-reiter" role="tablist" aria-label="Abteil">${[`<button type="button" role="tab" data-ia="gleich" aria-selected="${gleich}">Alle gleich</button>`,
      ...innen.abteile.map((_, i) => `<button type="button" role="tab" data-ia-abteil="${i}" aria-selected="${!gleich && i === aktiv}">Abteil ${i + 1}</button>`)].join('')}</div>` : '';
    // Türen
    const tueren = `<div class="seg ia-tueren" role="group" aria-label="Türen" style="--n:2;--i:${a.tuer === 'zwei' ? 1 : 0}"><i aria-hidden="true"></i><button type="button" data-ia-tuer="eine" aria-pressed="${a.tuer === 'eine'}">Eine Tür</button><button type="button" data-ia-tuer="zwei" aria-pressed="${a.tuer === 'zwei'}">Zwei Türen</button></div>`;
    // Zeilen von oben: Deckel, dann jeder Boden; je Zeile die Stange darunter zum An- und Abhängen
    const mitStange = h => a.teile.some(t => t.art === 'stange' && t.h === h);
    const haken = (h, name) => `<button type="button" class="ia-haken" data-ia-stange="${h ?? 'deckel'}" aria-pressed="${mitStange(h === null ? INNEN.stangeOben : h - INNEN.stangeUnter)}" aria-label="Kleiderstange unter ${name}" title="Kleiderstange darunter">${SYMBOL.stange}</button>`;
    const frei = k => freieSchlitze(a, k);
    const zeilen = [`<div class="ia-zeile deckel"><span class="ia-sym">${SYMBOL.deckel}</span><span class="ia-name">Deckel</span>${haken(null, 'dem Deckel')}<span></span></div>`,
      ...a.teile.map((t, k) => ({ t, k })).filter(({ t }) => t.art === 'boden').reverse().map(({ t, k }) => {
        if (t.fest) return `<div class="ia-zeile fest"><span class="ia-sym">${SYMBOL.boden}</span><span class="ia-name">Trennboden <span class="ia-wert">${Math.round(t.h)}</span></span>${haken(t.h, 'dem Trennboden')}<span class="ia-fest" title="Gehört zu den zwei Türen">${SCHLOSS}</span></div>`;
        const f = frei(k), hoeher = f.some(r => r > t.h), tiefer = f.some(r => r < t.h);
        return `<div class="ia-zeile${k === gewaehlt ? ' an' : ''}" data-ia-zeile="${k}"><span class="ia-sym" title="Fachboden">${SYMBOL.boden}</span>
          <span class="ia-h" role="group" aria-label="Höhe Fachboden"><button type="button" data-ia-schritt="-1" aria-label="Einen Schlitz tiefer"${tiefer ? '' : ' disabled'}>−</button><output aria-label="${Math.round(t.h)} mm">${Math.round(t.h)}<small>mm</small></output><button type="button" data-ia-schritt="1" aria-label="Einen Schlitz höher"${hoeher ? '' : ' disabled'}>+</button></span>
          ${haken(t.h, `dem Fachboden bei ${Math.round(t.h)} mm`)}<button type="button" class="ia-weg" data-ia-weg="${k}" aria-label="Fachboden bei ${Math.round(t.h)} mm entfernen">${WEG}</button></div>`;
      })].join('');
    const boeden = a.teile.filter(t => t.art === 'boden' && !t.fest).length;
    const wandGeht = !!(a.wand || trennwandBereich(a));
    const hinweise = innenHinweise({ abteile: [a] }).map(h => `<li>${esc(h.text)}</li>`).join('');
    // Türfarbe dieses Abteils (bei zwei Türen unten / oben)
    const grund = o.tuerfarbe(), c = a.farben[tuerWahl] || '';
    const welche = a.farben.length > 1 ? `<div class="so-chips" role="group" aria-label="Tür">${['Untere Tür', 'Obere Tür'].map((x, k) => `<button type="button" class="so-chip" data-ia-tuerwahl="${k}" aria-pressed="${k === tuerWahl}"><i style="--c:${hex(a.farben[k] || grund)}" aria-hidden="true"></i>${x}</button>`).join('')}</div>` : '';
    const palette = [`<button type="button" role="radio" class="so-chip" data-ia-farbe="" aria-checked="${!c}"><i style="--c:${hex(grund)}" aria-hidden="true"></i>Wie gewählt</button>`,
      ...o.tuerfarben.map(r => `<button type="button" role="radio" class="farbe klein" style="--c:${hex(r)};--haken:${hell(r) ? '#1A1A1A' : '#FFFFFF'}" data-ia-farbe="${r}" aria-checked="${c === r}" aria-label="${esc(farbName(r))}"></button>`)].join('');
    const schloss = ['', ...Object.keys(SCHLOESSER).filter(k => k !== 'zylinder' || innen.schloss === k)].map(k => `<button type="button" class="so-chip" data-ia-schloss="${k}" aria-pressed="${innen.schloss === k}">${esc(k ? SCHLOESSER[k] : 'Wie gewählt')}</button>`).join('');
    const titel = gleich && n > 1 ? `Alle ${n} Abteile` : `Abteil ${aktiv + 1}`;
    // Hinweis: Sonderwünsche erst ab Stückzahl, Machbarkeit wird geprüft
    return `<div class="ia">
      <p class="ia-hinweis">${HINWEIS}<span>Sonderwünsche setzen wir ab einer bestimmten Stückzahl um. Ob und wie Ihr Wunsch machbar ist, prüfen wir mit Ihrer Anfrage.</span></p>
      ${reiter}
      <section class="ia-block" aria-label="${titel}">
        <div class="ia-kopf"><b>${titel}</b>${tueren}</div>
        <div class="ia-feld">
          <div class="ia-zeichnung">${svg(a)}<small>Ziehen zum Verstellen</small></div>
          <div class="ia-liste">
            <div class="ia-zeilen">${zeilen}</div>
            <button type="button" class="btn rand ia-neu" data-ia-neu${boeden >= GRENZE_BOEDEN || !frei(-1).length ? ' disabled' : ''}>${SYMBOL.boden} Fachboden</button>
            ${schalter('data-ia="wand"', !!a.wand, 'wand', 'Trennwand zum Einhängen', wandGeht ? '' : 'braucht eine Kleiderstange mit 1210 mm Platz darunter')}
            ${hinweise ? `<ul class="ia-hinweise">${hinweise}</ul>` : ''}
          </div>
        </div>
        <div class="ia-farbe"><div class="so-l">Türfarbe</div>${welche}<div class="farben so-farben" role="radiogroup" aria-label="Türfarbe">${palette}</div>
          <small class="so-name">${esc(c ? farbName(c) : `Wie gewählt · ${farbName(grund)}`)}</small></div>
      </section>
      <section class="ia-block ia-spind" aria-label="Ganzer Spind">
        <div class="ia-kopf"><b>Ganzer Spind</b></div>
        ${schalter('data-ia="dach"', innen.dach, 'dach', 'Schrägdach')}
        <div class="so-gruppe"><div class="so-l">Schloss</div><div class="so-chips" role="group" aria-label="Schloss">${schloss}</div></div>
        <label class="so-gruppe"><span class="so-l">Weitere Wünsche</span><textarea class="so-wunsch" data-ia-wunsch rows="2" maxlength="400" placeholder="Optional">${esc(innen.wunsch)}</textarea></label>
      </section>
      ${o.innen() ? '<button type="button" class="ia-link" data-ia="zurueck">Alles auf Standard</button>' : ''}
    </div>`;
  }

  /* 3. Ereignisse */
  /** Änderung am gezeigten Abteil – bei „Alle gleich“ in jedem Abteil; die Trennwand folgt ihrer Stange */
  function aendern(fn, { still = false } = {}) {
    const innen = arbeit();
    const mit = a => { fn(a); if (a.wand) a.wand = trennwandBereich(a); };
    if (gleich) { mit(innen.abteile[0]); innen.abteile = innen.abteile.map(x => ({ ...structuredClone(innen.abteile[0]), breite: x.breite })); }
    else mit(innen.abteile[aktiv]);
    o.setzen(still ? innen : innenBereinigen(innen, o.anzahl()), { still });
  }
  /** Neuer Fachboden: freier Schlitz mitten in der größten Lücke */
  function neuerBoden(a) {
    const frei = freieSchlitze(a); if (!frei.length) return;
    const hs = [0, ...a.teile.filter(t => t.art === 'boden').map(t => t.h), INNEN.hoehe].sort((x, y) => x - y);
    let best = [0, INNEN.hoehe], gross = -1;
    for (let k = 1; k < hs.length; k++) if (hs[k] - hs[k - 1] > gross && frei.some(r => r > hs[k - 1] && r < hs[k])) { gross = hs[k] - hs[k - 1]; best = [hs[k - 1], hs[k]]; }
    a.teile.push({ art: 'boden', h: schlitz((best[0] + best[1]) / 2, RASTER.filter(r => !frei.includes(r))) });
  }
  // Klicks im Schritt auswerten; true, wenn der Klick hierher gehörte (app.js fragt alle Schritte)
  function klick(e) {
    const t = e.target.closest('[data-ia], [data-ia-abteil], [data-ia-weg], [data-ia-neu], [data-ia-schritt], [data-ia-stange], [data-ia-tuer], [data-ia-tuerwahl], [data-ia-farbe], [data-ia-schloss]'); if (!t) return false;
    if (t.disabled) return true;
    const d = t.dataset;
    if (d.ia === 'gleich') {
      // auf alle übertragen, was im gerade gezeigten Abteil steht
      gleich = true; const innen = arbeit(), q = innen.abteile[aktiv]; innen.abteile = innen.abteile.map(x => ({ ...structuredClone(q), breite: x.breite })); aktiv = 0; gewaehlt = -1;
      o.setzen(innenBereinigen(innen, o.anzahl()));
    } else if (d.iaAbteil !== undefined) { gleich = false; aktiv = Number(d.iaAbteil); gewaehlt = -1; o.setzen(o.innen()); }
    else if (d.ia === 'zurueck') { gleich = true; aktiv = 0; gewaehlt = -1; tuerWahl = 0; o.zuruecksetzen(); }
    else if (d.ia === 'wand') aendern(a => { a.wand = a.wand ? null : trennwandBereich(a); });
    else if (d.ia === 'dach') { const innen = arbeit(); innen.dach = !innen.dach; o.setzen(innen); }
    else if (d.iaSchloss !== undefined) { const innen = arbeit(); innen.schloss = d.iaSchloss; o.setzen(innen); }
    else if (d.iaTuer) { gewaehlt = -1; tuerWahl = 0; aendern(a => { tuerenWechseln(a, d.iaTuer); a.farben = a.tuer === 'zwei' ? [a.farben[0] || '', a.farben[0] || ''] : [a.farben[0] || '']; }); }
    else if (d.iaTuerwahl !== undefined) { tuerWahl = Number(d.iaTuerwahl); o.setzen(o.innen()); }
    else if (d.iaFarbe !== undefined) aendern(a => { a.farben[Math.min(tuerWahl, a.farben.length - 1)] = d.iaFarbe; });
    else if (d.iaWeg !== undefined) { gewaehlt = -1; aendern(a => { const b = a.teile[Number(d.iaWeg)]; a.teile = a.teile.filter(x => x !== b && !(x.art === 'stange' && x.h === b.h - INNEN.stangeUnter)); }); }
    else if (d.iaNeu !== undefined) { gewaehlt = -1; aendern(neuerBoden); }
    else if (d.iaStange) aendern(a => { stangeUmschalten(a, d.iaStange === 'deckel' ? null : Number(d.iaStange)); });
    else if (d.iaSchritt) {
      const k = Number(t.closest('[data-ia-zeile]').dataset.iaZeile); gewaehlt = k;
      aendern(a => { const h = a.teile[k].h, f = freieSchlitze(a, k).filter(r => (d.iaSchritt === '1' ? r > h : r < h)); if (f.length) bodenSetzen(a, k, d.iaSchritt === '1' ? f[0] : f[f.length - 1]); });
    } else return false;
    return true;
  }
  /** Texteingabe „Weitere Wünsche“: speichern, ohne das Feld neu zu zeichnen */
  function eingabe(e) {
    const t = e.target.closest?.('[data-ia-wunsch]'); if (!t) return false;
    const innen = arbeit(); innen.wunsch = t.value; o.setzen(innen, { text: true });
    return true;
  }
  // Ziehen in der Zeichnung: springt von Schlitz zu Schlitz; während des Ziehens nur 3D und Zeichnung, beim Loslassen alles
  let zug = null;
  // Ziehen eines Bodens in der Zeichnung beginnen
  function runter(e) {
    const g = e.target.closest('[data-ia-teil]'), svgEl = e.target.closest('[data-ia-svg]');
    if (!g || !svgEl || g.classList.contains('fest')) return false;
    e.preventDefault();
    const k = Number(g.dataset.iaTeil);
    gewaehlt = k; zug = { k, svgEl, g, id: e.pointerId, h0: arbeit().abteile[aktiv].teile[k].h, h: null };
    svgEl.setPointerCapture?.(e.pointerId); g.classList.add('an', 'zieht');
    return true;
  }
  // Boden beim Ziehen von Schlitz zu Schlitz verschieben (3D folgt still)
  function ziehen(e) {
    if (!zug || e.pointerId !== zug.id) return;
    const m = zug.svgEl.getScreenCTM(); if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const frei = freieSchlitze(arbeit().abteile[aktiv], zug.k);
    const h = schlitz(RAND_O + H - p.y, RASTER.filter(r => !frei.includes(r)));
    if (!Number.isFinite(h) || h === (zug.h ?? zug.h0)) return;
    zug.h = h;
    zug.g.setAttribute('transform', `translate(0 ${yVon(h) - yVon(zug.h0)})`);
    const mass = zug.g.querySelector('.ia-mass'); if (mass) mass.textContent = String(h);
    const k = zug.k; aendern(x => { bodenSetzen(x, k, h); }, { still: true });
  }
  // Ziehen beenden und Ergebnis übernehmen
  function hoch(e) {
    if (!zug || e.pointerId !== zug.id) return false;
    const h = zug.h; zug = null;
    if (h === null) { o.setzen(o.innen()); return true; }   // nur angeklickt: Zeile hervorheben
    const innen = innenBereinigen(arbeit(), o.anzahl());
    gewaehlt = innen.abteile[aktiv].teile.findIndex(t => t.art === 'boden' && !t.fest && t.h === h);
    o.setzen(innen);
    return true;
  }
  // html, klick, eingabe: Schritt „Sonderwunsch“; runter, ziehen, hoch: Ziehen in der Zeichnung (zeiger in aufbau.js)
  return { html, klick, eingabe, runter, ziehen, hoch, zuruecksetzen() { gleich = true; aktiv = 0; gewaehlt = -1; tuerWahl = 0; } };
}
