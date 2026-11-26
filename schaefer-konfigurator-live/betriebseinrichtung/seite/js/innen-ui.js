/* =====================================================================
   Kleiderspind BA26 – Schritt „Sonderausführung“: Standard oder Sonderausführung (Vertrieb; Kunden sehen ihn bei einer Sonderausführung mit Warnung)
   ---------------------------------------------------------------------
   Aufbau in Karten: „Ihr Spind“ (ganzer Spind von vorn, Abteil antippen, Anzahl), „Abteil n“ (Zeichnung, Breite, Türen, Trennwand je Fach,
   Einbauten, Türfarbe), „Ganzer Spind“ (Schrägdach, Farben, Schloss), „Weitere Wünsche“; KI nur in der Vertriebsansicht.
   Je Abteil: eine oder zwei Türen (jede Tür in eigener Farbe), Fachböden, Kleiderstangen, Trennwand in genau einem Fach (bis zum Fachboden).
   Für den ganzen Spind: Anzahl der Abteile (auf Anfrage 1–6), Schrägdach, Sonderfarben für Korpus, Türen und Unterbau, Schlossart
   und freie Wünsche für den Vertrieb. Je Abteil zusätzlich die Breite (300/400 mm, auch gemischt). Höhen in der Ansicht des Abteils ziehen
   (Raster 25 mm) oder auf den Millimeter eintragen; die 3D-Bühne folgt sofort. Datenmodell: betriebseinrichtung/gemeinsam/spind-innen.js.
   Zurück auf „Standard“ und wieder „Sonderausführung“ stellt die letzte eigene Einteilung wieder her (merkt app.js).
   Inhalt
     1. Zeichnung des Abteils (SVG)  2. Bedienfeld  3. Ereignisse (Klicks, Eingaben, Ziehen)
   ===================================================================== */
import { INNEN, ARTEN, TUEREN, BREITEN, SCHLOESSER, innenBereinigen, innenHinweise, innenBreiten, tuerenWechseln, faecher } from '/betriebseinrichtung/gemeinsam/spind-innen.js';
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
 *   standardAnzahl: () => number[], vertrieb: () => boolean }} o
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

  /* 2. Bedienfeld – in Karten: Übersicht (ganzer Spind von vorn, Abteil wählen), gewähltes Abteil, ganzer Spind, Wünsche */
  const farbWahl = (name, wert, leer, beschriftung, grund = '') => `<label class="il-farbe"><span class="il-punkt" style="--c:${wert ? hex(wert) : grund ? hex(grund) : 'transparent'}"></span><span class="il-fl">${beschriftung}</span>
    <select data-il-farbe="${name}"><option value="">${leer}</option>${Object.entries(COLORS).map(([c, x]) => `<option value="${c}"${c === wert ? ' selected' : ''}>${x.name} (RAL ${c})</option>`).join('')}</select></label>`;
  const schalter = (name, text, an) => `<button type="button" class="schalter il-schalter" role="switch" aria-checked="${an}" data-il="${name}"><span>${text}</span><i aria-hidden="true"></i></button>`;
  const seg = (label, werte, aktuell, attr) => `<div class="seg il-seg" role="group" aria-label="${label}" style="--n:${werte.length};--i:${Math.max(0, werte.findIndex(([k]) => String(k) === String(aktuell)))}"><i aria-hidden="true"></i>${werte.map(([k, t]) => `<button type="button" ${attr}="${k}" aria-pressed="${String(k) === String(aktuell)}">${t}</button>`).join('')}</div>`;
  const zeile = (titel, inhalt) => `<div class="il-z"><span class="il-zt">${titel}</span><div class="il-zi">${inhalt}</div></div>`;
  const karte = (titel, inhalt, extra = '', klasse = '') => `<section class="il-karte${klasse}"><header class="il-kk"><h3>${titel}</h3>${extra}</header>${inhalt}</section>`;
  // Fächer eines Abteils für die Trennwand benennen (von unten nach oben)
  const fachName = (k, n) => (n === 1 ? 'ganze Höhe' : k === 0 ? 'unten' : k === n - 1 ? 'oben' : n === 3 ? 'Mitte' : `Fach ${k + 1}`);

  /** Übersicht: ganzer Spind von vorn als Auswahlleiste (Breiten 2,4-fach gestreckt, damit jedes Abteil gut zu treffen ist); Klick wählt ein Abteil */
  function uebersicht(innen) {
    const breiten = innenBreiten(innen, o.breite()).map(b => b * 2.4), H2 = 1750, W2 = breiten.reduce((x, y) => x + y, 0), tuerStd = innen.tuerfarbe || o.farben().tuer, korpus = hex(innen.korpus || o.farben().korpus);
    let x = 0;
    const abteile = innen.abteile.map((a, i) => {
      const b = breiten[i], x0 = x; x += b;
      const tueren = (a.tuer === 'zwei' ? [[0, 0.5], [0.5, 1]] : [[0, 1]]).map(([v, bis], k) =>
        `<rect class="ue-tuer" x="${x0 + 14}" y="${30 + (1 - bis) * (H2 - 60) + (k ? 0 : 6)}" width="${b - 28}" height="${(bis - v) * (H2 - 60) - 6}" rx="10" style="fill:${hex(a.farben[a.tuer === 'zwei' ? 1 - k : 0] || tuerStd)}"/>`).join('');
      const wand = a.wand ? `<path class="ue-wand" d="M${x0 + b / 2} ${30 + (H2 - 60) * (1 - a.wand.bis / INNEN.hoehe)}V${30 + (H2 - 60) * (1 - a.wand.von / INNEN.hoehe)}"/>` : '';
      return `<g class="ue-abteil${i === aktiv ? ' an' : ''}" data-il-abteil="${i}" role="button" tabindex="0" aria-label="Abteil ${i + 1}${i === aktiv ? ' (gewählt)' : ''}">
        <rect class="ue-korpus" x="${x0 + 4}" y="0" width="${b - 8}" height="${H2}" rx="14" style="fill:${korpus}"/>${tueren}${wand}
        <text x="${x0 + b / 2}" y="${H2 + 190}">Abteil ${i + 1}</text></g>`;
    }).join('');
    const dach = innen.dach ? `<path class="ue-dach" d="M0 0L${W2} 0L${W2} -60Z"/>` : '';
    return `<svg class="il-ue" viewBox="-20 -90 ${W2 + 40} ${H2 + 290}" role="group" aria-label="Spind von vorn – Abteil wählen">${dach}${abteile}</svg>`;
  }

  function html() {
    const innen = o.innen(), esc = o.esc, vertrieb = o.vertrieb();
    const warnung = vertrieb ? '' : `<div class="il-warnung" role="note"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/></svg><p><b>Sonderausführung</b>Diese Konfiguration weicht vom Standardprogramm ab. Ob sie so gefertigt werden kann, prüft unser Vertrieb mit Ihrer Anfrage.</p></div>`;
    const kiKarte = !vertrieb ? '' : o.kiDa() === false ? '' : `<button type="button" class="il-ki" data-il="ki"><span class="il-ki-ic">${KI}</span><span><b>Mit KI erstellen oder ändern</b><small>Skizze, Foto, PDF oder Beschreibung</small></span></button>`;
    const modus = `<div class="seg il-modus" role="group" aria-label="Ausführung" style="--n:2;--i:${innen ? 1 : 0}"><i aria-hidden="true"></i><button type="button" data-il="standard" aria-pressed="${!innen}">Standard</button><button type="button" data-il="frei" aria-pressed="${!!innen}">Sonderausführung</button></div>`;
    if (!innen) return `<div class="il">${warnung}${modus}${kiKarte}</div>`;

    aktiv = Math.min(aktiv, innen.abteile.length - 1);
    const a = innen.abteile[aktiv], n = innen.abteile.length, normal = o.standardAnzahl();
    const breiten = innenBreiten(innen, o.breite()), gesamt = breiten.reduce((x, y) => x + y, 0);
    const aufAnfrage = !normal.includes(n) || new Set(breiten).size > 1;

    /* Übersicht */
    const anzahl = `<div class="il-anzahl"><span class="il-h"><button type="button" data-il="weniger" aria-label="Ein Abteil weniger"${n <= INNEN.abteileMin ? ' disabled' : ''}>−</button><output aria-live="polite">${n}</output><button type="button" data-il="mehr" aria-label="Ein Abteil mehr"${n >= INNEN.abteileMax ? ' disabled' : ''}>+</button></span><span>${n === 1 ? 'Abteil' : 'Abteile'} · ${gesamt.toLocaleString('de-DE')} mm breit</span>${aufAnfrage ? '<em class="il-marke">auf Anfrage</em>' : ''}</div>`;
    const kUebersicht = karte('Ihr Spind', `<div class="il-ue-rahmen">${uebersicht(innen)}</div>${anzahl}`, `<span class="il-kmeta">Abteil antippen zum Bearbeiten</span>`);

    /* Gewähltes Abteil */
    const tueren = seg(`Türen in Abteil ${aktiv + 1}`, Object.entries(TUEREN), a.tuer, 'data-il-tuer');
    const breiteSeg = seg(`Breite von Abteil ${aktiv + 1}`, BREITEN.map(b => [b, `${b} mm`]), a.breite || o.breite(), 'data-il-breite');
    const f = faecher(a.teile);
    const fachAktiv = a.wand ? f.findIndex(x => x.von === a.wand.von) : -1;
    const wand = `<div class="il-chips" role="group" aria-label="Trennwand in Abteil ${aktiv + 1}"><button type="button" class="chip-w" data-il-wandfach="-1" aria-pressed="${fachAktiv < 0}">Keine</button>${f.map((x, k) => `<button type="button" class="chip-w" data-il-wandfach="${k}" aria-pressed="${k === fachAktiv}" title="${x.von.toLocaleString('de-DE')}–${x.bis.toLocaleString('de-DE')} mm">${fachName(k, f.length)}</button>`).join('')}</div>`;
    const tuerStd = innen.tuerfarbe || o.farben().tuer;
    const tuerFarben = (a.tuer === 'zwei' ? ['Tür oben', 'Tür unten'] : ['Tür']).map((t, j) => { const k = a.tuer === 'zwei' ? 1 - j : 0; return farbWahl(`tuer:${k}`, a.farben[k], 'Wie alle Türen', t, tuerStd); }).join('');
    const zeilen = a.teile.map((t, k) => ({ t, k })).reverse().map(({ t, k }) => t.fest
      ? `<div class="il-zeile fest" data-il-zeile="${k}"><span class="il-sym">${SYMBOL.boden}</span><span class="il-name">Trennboden<small>zwischen den Türen</small></span><span class="il-wert">${Math.round(t.h)} mm</span><span class="il-schloss" title="Gehört zu den zwei Türen">${SCHLOSS}</span></div>`
      : `<div class="il-zeile${k === gewaehlt ? ' an' : ''}" data-il-zeile="${k}"><span class="il-sym">${SYMBOL[t.art]}</span><label class="il-name" for="ilH${k}">${ARTEN[t.art]}</label>
          <span class="il-h"><button type="button" data-il-schritt="-25" aria-label="25 mm tiefer">−</button><input id="ilH${k}" type="number" inputmode="numeric" min="${INNEN.min}" max="${INNEN.max}" step="5" value="${Math.round(t.h)}" data-il-h="${k}"><span>mm</span><button type="button" data-il-schritt="25" aria-label="25 mm höher">+</button></span>
          <button type="button" class="il-weg" data-il-weg="${k}" aria-label="${ARTEN[t.art]} bei ${Math.round(t.h)} mm entfernen">${WEG}</button></div>`).join('');
    const hinweise = innenHinweise({ abteile: [a] }).map(h => `<li>${esc(h.text)}</li>`).join('');
    const navi = n > 1 ? `<span class="il-navi"><button type="button" class="il-pfeil" data-il-abteil="${(aktiv + n - 1) % n}" aria-label="Voriges Abteil">‹</button><button type="button" class="il-pfeil" data-il-abteil="${(aktiv + 1) % n}" aria-label="Nächstes Abteil">›</button></span>` : '';
    const kAbteil = karte(`Abteil ${aktiv + 1}`, `<div class="il-feld">
        <div class="il-zeichnung">${svg(a, innen)}<small>Ziehen zum Verschieben</small></div>
        <div class="il-liste">
          ${zeile('Breite', breiteSeg)}${zeile('Türen', tueren)}${zeile('Trennwand', wand)}
          <div class="il-gruppe"><div class="il-gt">Einbauten <small>von oben nach unten</small></div>
            <div class="il-zeilen">${zeilen || '<p class="il-leer">Noch leer.</p>'}</div>
            <div class="il-dazu"><button type="button" class="btn rand" data-il-neu="boden">${SYMBOL.boden} Fachboden</button><button type="button" class="btn rand" data-il-neu="stange">${SYMBOL.stange} Kleiderstange</button></div></div>
          <div class="il-gruppe"><div class="il-gt">Türfarbe</div><div class="il-farben">${tuerFarben}</div></div>
          ${hinweise ? `<ul class="il-hinweise">${hinweise}</ul>` : ''}
          ${n > 1 ? `<button type="button" class="il-link" data-il="alle">Auf alle Abteile übertragen</button>` : ''}
        </div></div>`, navi, ' il-abteil-karte');

    /* Ganzer Spind und Wünsche */
    const fb = o.farben();
    const schloss = `<label class="il-farbe ohne"><span class="il-fl">Schloss</span><select data-il-schloss><option value="">Standard (Drehriegel)</option>${Object.entries(SCHLOESSER).map(([k, t]) => `<option value="${k}"${innen.schloss === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    const kGanz = karte('Ganzer Spind', `${schalter('dach', 'Schrägdach', !!innen.dach)}
      <div class="il-farben zwei">${farbWahl('korpus', innen.korpus, `Wie gewählt (RAL ${fb.korpus})`, 'Korpus', fb.korpus)}${farbWahl('tuerfarbe', innen.tuerfarbe, `Wie gewählt (RAL ${fb.tuer})`, 'Alle Türen', fb.tuer)}${farbWahl('sockel', innen.sockel, 'Wie Korpus', 'Sockel, Füße, Bank', innen.korpus || fb.korpus)}${schloss}</div>`);
    const kWunsch = karte('Weitere Wünsche', `<textarea data-il-wunsch rows="3" maxlength="${INNEN.wunschMax}" class="eingabe il-wunsch-feld" aria-label="Weitere Wünsche" placeholder="z. B. Schubladen, Spiegel, Namensschilder, andere Höhe">${esc(innen.wunsch || '')}</textarea>`);
    return `<div class="il">${warnung}${modus}${kUebersicht}${kAbteil}${kGanz}${kWunsch}${kiKarte}</div>`;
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
    const t = e.target.closest('[data-il], [data-il-abteil], [data-il-tuer], [data-il-breite], [data-il-wandfach], [data-il-weg], [data-il-neu], [data-il-schritt]'); if (!t) return false;
    const d = t.dataset;
    if (d.il === 'standard') o.standard();
    else if (d.il === 'frei') { gewaehlt = -1; o.frei(); }
    else if (d.il === 'ki') o.ki();
    else if (d.il === 'alle') { const innen = kopie(); innen.abteile = innen.abteile.map(() => structuredClone(innen.abteile[aktiv])); o.setzen(innenBereinigen(innen, o.anzahl())); }
    else if (d.il === 'mehr' || d.il === 'weniger') { const n = o.innen().abteile.length + (d.il === 'mehr' ? 1 : -1); if (d.il === 'mehr') aktiv = n - 1; else aktiv = Math.min(aktiv, n - 1); gewaehlt = -1; o.abteile(n); }
    else if (d.ilBreite) aendern(a => { a.breite = Number(d.ilBreite) === o.breite() ? 0 : Number(d.ilBreite); });
    else if (d.il === 'dach') aendern((a, innen) => { innen.dach = !innen.dach; });
    else if (d.ilWandfach !== undefined) aendern(a => {
      // Trennwand in genau einem Fach: vom Boden bzw. Fachboden bis unter den nächsten Fachboden (bereinigen rastet ein)
      const fach = faecher(a.teile)[Number(d.ilWandfach)];
      a.wand = fach ? { von: fach.von, bis: fach.bis } : null;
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
