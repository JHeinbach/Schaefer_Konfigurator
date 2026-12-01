/* =====================================================================
   Kleiderspind BA26 – Schritt „Sonderausführung“: Standard oder Sonderausführung (Vertrieb; Kunden sehen ihn bei einer Sonderausführung mit Warnung)
   ---------------------------------------------------------------------
   Aufbau: oben „Ihr Spind“ (ganzer Spind von vorn – Abteil antippen, mehrere wählen und verknüpfen, Anzahl), darunter drei Reiter:
     „Abteil n“      Zeichnung, Aufbau (Breite, Türen), Einbauten, Trennwand je Fach, Türfarbe
     „Ganzer Spind“  Schrägdach, Farben, Schloss, verknüpfte Abteile
     „Wünsche“       freie Wünsche, Hinweise aller Abteile, Klartext für den Vertrieb
   Verknüpfte Abteile (Gruppe A, B …) sind immer genau gleich: Jede Änderung an einem gilt für alle. „+“ setzt ein begonnenes Muster fort
   (A B A → B). Höhen in der Zeichnung ziehen (Raster 25 mm) oder auf den Millimeter eintragen; die 3D-Bühne folgt sofort.
   Auswahlmenüs sind gewöhnliche <select> – /assets/js/auswahl.js macht daraus das einheitliche Menü (mit Farbpunkt über data-farbe).
   Datenmodell: betriebseinrichtung/gemeinsam/spind-innen.js. Zurück auf „Standard“ und wieder „Sonderausführung“ stellt die letzte
   eigene Einteilung wieder her (merkt app.js).
   Inhalt
     1. Zeichnungen (Abteil, ganzer Spind)  2. Bausteine  3. Bedienfeld (Spind, Reiter)  4. Ereignisse (Klicks, Eingaben, Ziehen)
   ===================================================================== */
import { INNEN, ARTEN, TUEREN, BREITEN, SCHLOESSER, innenBereinigen, innenHinweise, innenBreiten, innenText, tuerenWechseln, faecher,
  gruppeAngleichen, gruppeAbteile, gruppeName, musterNaechstes } from '/betriebseinrichtung/gemeinsam/spind-innen.js';
import { COLORS } from '/shared/surface-library.js';

const KI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z"/><path d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';
const WEG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const SCHLOSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/></svg>';
const KETTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
const MEHRERE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="7" height="14" rx="1.5"/><rect x="13.5" y="5" width="7" height="14" rx="1.5"/><path d="m15.5 12 1.5 1.5 2.5-3"/></svg>';
const SYMBOL = {
  boden: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="10.5" width="18" height="3" rx=".8"/></svg>',
  stange: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16" stroke-width="2.4"/><path d="M12 9v3.5c0 1.6 2.5 1.6 2.5 0"/></svg>',
};
// Farben der verknüpften Gruppen (A, B, C …) – ruhig, gut unterscheidbar
const GRUPPEN_FARBE = ['#0077B3', '#6A4FD8', '#0E8A7E', '#B9541A', '#A0368A', '#5C6B12'];
const gFarbe = g => GRUPPEN_FARBE[(g - 1) % GRUPPEN_FARBE.length];
const hex = c => COLORS[c]?.hex || '#C9CDCF';
const mm = v => `${Math.round(v).toLocaleString('de-DE')} mm`;
const liste = nr => (nr.length > 1 ? `${nr.slice(0, -1).join(', ')} und ${nr[nr.length - 1]}` : String(nr[0] ?? ''));

/**
 * @param {{ esc: (s: any) => string, innen: () => any, anzahl: () => number, breite: () => number, fach: () => string,
 *   farben: () => { korpus: string, tuer: string }, setzen: (innen: any, o?: { still?: boolean }) => void, zeichnen: () => void,
 *   standard: () => void, frei: () => void, ki: () => void, kiDa: () => boolean | null, abteile: (n: number) => void,
 *   standardAnzahl: () => number[], vertrieb: () => boolean }} o
 *   setzen: still = während des Ziehens (nur 3D, kein Neuzeichnen); zeichnen = nur das Bedienfeld neu (Reiter, Auswahl);
 *   farben = gewählte Merkmalsfarben (RAL); breite = Abteilbreite laut Merkmal; abteile = Anzahl ändern (app.js gleicht das Merkmal an,
 *   wo es geht); standardAnzahl = ohne Anfrage erlaubte Anzahlen
 */
export function createInnenUI(o) {
  let aktiv = 0, gewaehlt = -1, reiter = 'abteil', mehrfach = false;
  const auswahl = new Set();   // mehrere Abteile gewählt (zum Verknüpfen oder Angleichen); enthält immer das aktive

  /* 1. Zeichnungen */
  /** Abteil von vorn: Höhen links, Türen rechts in ihrer Farbe */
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

  /** Ganzer Spind von vorn als Auswahlleiste (Breiten 2,4-fach gestreckt, damit jedes Abteil gut zu treffen ist);
      darunter Nummer und – bei verknüpften Abteilen – die Gruppe als farbige Marke */
  function uebersicht(innen) {
    const breiten = innenBreiten(innen, o.breite()).map(b => b * 2.4), H2 = 1750, W2 = breiten.reduce((x, y) => x + y, 0);
    const tuerStd = innen.tuerfarbe || o.farben().tuer, korpus = hex(innen.korpus || o.farben().korpus);
    let x = 0;
    const abteile = innen.abteile.map((a, i) => {
      const b = breiten[i], x0 = x; x += b;
      const an = i === aktiv, mit = mehrfach && auswahl.has(i);
      const tueren = (a.tuer === 'zwei' ? [[0, 0.5], [0.5, 1]] : [[0, 1]]).map(([v, bis], k) =>
        `<rect class="ue-tuer" x="${x0 + 14}" y="${30 + (1 - bis) * (H2 - 60) + (k ? 0 : 6)}" width="${b - 28}" height="${(bis - v) * (H2 - 60) - 6}" rx="10" style="fill:${hex(a.farben[k] || tuerStd)}"/>`).join('');
      const wand = a.wand ? `<path class="ue-wand" d="M${x0 + b / 2} ${30 + (H2 - 60) * (1 - a.wand.bis / INNEN.hoehe)}V${30 + (H2 - 60) * (1 - a.wand.von / INNEN.hoehe)}"/>` : '';
      // Gruppe: farbige Leiste unter dem Abteil, rechts neben der Nummer die Gruppe als Plakette (A, B …)
      const gruppe = a.gruppe ? `<g class="ue-gruppe" style="--g:${gFarbe(a.gruppe)}"><rect x="${x0 + 18}" y="${H2 + 40}" width="${b - 36}" height="26" rx="13"/><circle cx="${x0 + b / 2 + 95}" cy="${H2 + 192}" r="82"/><text x="${x0 + b / 2 + 95}" y="${H2 + 229}">${gruppeName(a.gruppe)}</text></g>` : '';
      const name = `Abteil ${i + 1}${a.gruppe ? `, Gruppe ${gruppeName(a.gruppe)}` : ''}${an ? ' (in Bearbeitung)' : mit ? ' (gewählt)' : ''}`;
      return `<g class="ue-abteil${an ? ' an' : ''}${mit ? ' mit' : ''}" data-il-abteil="${i}" role="button" tabindex="0" aria-label="${name}"${mehrfach ? ` aria-pressed="${auswahl.has(i)}"` : ''}>
        <rect class="ue-korpus" x="${x0 + 4}" y="0" width="${b - 8}" height="${H2}" rx="14" style="fill:${korpus}"/>${tueren}${wand}
        ${mit ? `<circle class="ue-haken" cx="${x0 + b - 70}" cy="90" r="52"/><path class="ue-haken-l" d="M${x0 + b - 94} 90l18 18 32-34"/>` : ''}
        <text class="ue-nr" x="${x0 + b / 2 - (a.gruppe ? 60 : 0)}" y="${H2 + 235}">${i + 1}</text>${gruppe}</g>`;
    }).join('');
    const dach = innen.dach ? `<path class="ue-dach" d="M0 0L${W2} 0L${W2} -60Z"/>` : '';
    return `<svg class="il-ue${mehrfach ? ' mehrfach' : ''}" viewBox="-20 -90 ${W2 + 40} ${H2 + 390}" role="group" aria-label="Spind von vorn – Abteil wählen">${dach}${abteile}</svg>`;
  }

  /* 2. Bausteine */
  /** Farbwahl als Auswahlmenü mit Farbpunkt (auswahl.js liest data-farbe); leer = geerbte Farbe */
  const farbWahl = (name, wert, leer, beschriftung, grund = '') => `<label class="il-wahl"><span>${beschriftung}</span>
    <select class="block" data-il-farbe="${name}"><option value="" data-farbe="${grund ? hex(grund) : ''}">${leer}</option>${Object.entries(COLORS).map(([c, x]) => `<option value="${c}" data-farbe="${x.hex}"${c === wert ? ' selected' : ''}>${x.name} · RAL ${c}</option>`).join('')}</select></label>`;
  const schalter = (name, text, an) => `<button type="button" class="schalter il-schalter" role="switch" aria-checked="${an}" data-il="${name}"><span>${text}</span><i aria-hidden="true"></i></button>`;
  const seg = (label, werte, aktuell, attr) => `<div class="seg il-seg" role="group" aria-label="${label}" style="--n:${werte.length};--i:${Math.max(0, werte.findIndex(([k]) => String(k) === String(aktuell)))}"><i aria-hidden="true"></i>${werte.map(([k, t]) => `<button type="button" ${attr}="${k}" aria-pressed="${String(k) === String(aktuell)}">${t}</button>`).join('')}</div>`;
  const zeile = (titel, inhalt) => `<div class="il-z"><span class="il-zt">${titel}</span><div class="il-zi">${inhalt}</div></div>`;
  const abschnitt = (titel, inhalt, extra = '') => `<section class="il-ab"><h4>${titel}${extra}</h4>${inhalt}</section>`;
  // Fächer eines Abteils für die Trennwand benennen (von unten nach oben)
  const fachName = (k, n) => (n === 1 ? 'Ganze Höhe' : k === 0 ? 'Unten' : k === n - 1 ? 'Oben' : n === 3 ? 'Mitte' : `Fach ${k + 1}`);
  const gChip = (g, text) => `<span class="il-gchip" style="--g:${gFarbe(g)}">${KETTE}${text}</span>`;
  const kiKnopf = () => (!o.vertrieb() || o.kiDa() === false ? '' : `<button type="button" class="ki-pill" data-il="ki" title="Mit KI erstellen oder ändern – Skizze, Foto, PDF oder Beschreibung">${KI}<span>KI-Assistent</span></button>`);

  /* 3. Bedienfeld */
  function html() {
    const innen = o.innen(), esc = o.esc, vertrieb = o.vertrieb();
    const warnung = vertrieb ? '' : `<div class="il-warnung" role="note"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/></svg><p><b>Sonderausführung</b>Diese Konfiguration weicht vom Standardprogramm ab. Ob sie so gefertigt werden kann, prüft unser Vertrieb mit Ihrer Anfrage.</p></div>`;
    const modus = `<div class="seg il-modus" role="group" aria-label="Ausführung" style="--n:2;--i:${innen ? 1 : 0}"><i aria-hidden="true"></i><button type="button" data-il="standard" aria-pressed="${!innen}">Standard</button><button type="button" data-il="frei" aria-pressed="${!!innen}">Sonderausführung</button></div>`;
    const kopf = `<div class="il-kopf">${modus}${kiKnopf()}</div>`;
    if (!innen) return `<div class="il">${warnung}${kopf}</div>`;

    const n = innen.abteile.length; aktiv = Math.min(aktiv, n - 1);
    for (const i of auswahl) if (i >= n) auswahl.delete(i);
    if (auswahl.size && !auswahl.has(aktiv)) aktiv = [...auswahl][0];
    const a = innen.abteile[aktiv], normal = o.standardAnzahl();
    const breiten = innenBreiten(innen, o.breite()), gesamt = breiten.reduce((x, y) => x + y, 0);
    const aufAnfrage = !normal.includes(n) || new Set(breiten).size > 1;

    /* Ihr Spind: Übersicht, Anzahl, Auswahl mehrerer Abteile */
    const muster = musterNaechstes(innen.abteile), musterNr = innen.abteile.findIndex(x => JSON.stringify({ ...x, gruppe: 0 }) === JSON.stringify({ ...muster, gruppe: 0 }));
    const plusTitel = n >= INNEN.abteileMax ? 'Höchstens sechs Abteile' : `Ein Abteil mehr – wie Abteil ${musterNr + 1}${muster.gruppe ? ` (Gruppe ${gruppeName(muster.gruppe)})` : ''}`;
    const anzahl = `<div class="il-h il-anzahl" role="group" aria-label="Anzahl der Abteile"><button type="button" data-il="weniger" aria-label="Ein Abteil weniger" title="Letztes Abteil entfernen"${n <= INNEN.abteileMin ? ' disabled' : ''}>−</button><output aria-live="polite">${n}</output><button type="button" data-il="mehr" aria-label="${plusTitel}" title="${plusTitel}"${n >= INNEN.abteileMax ? ' disabled' : ''}>+</button></div>`;
    const gewaehlt2 = [...auswahl].sort((x, y) => x - y);
    const leiste = auswahl.size > 1
      ? `<div class="il-aktion" role="group" aria-label="${auswahl.size} Abteile gewählt"><span><b>${auswahl.size} gewählt</b> · Vorlage Abteil ${aktiv + 1}</span>
          <button type="button" class="il-knopf voll" data-il="verknuepfen" title="Abteile ${liste(gewaehlt2.map(i => i + 1))} gleich machen und gemeinsam bearbeiten">${KETTE}Verknüpfen</button>
          <button type="button" class="il-knopf" data-il="angleichen" title="Einmal wie Abteil ${aktiv + 1} machen, danach einzeln bearbeiten">Angleichen</button>
          <button type="button" class="il-x" data-il="auswahl-weg" aria-label="Auswahl aufheben">${WEG}</button></div>`
      : `<div class="il-aktion leise"><span>${!mehrfach ? 'Abteil antippen zum Bearbeiten' : auswahl.size ? `Abteil ${aktiv + 1} ist die Vorlage – weitere antippen` : 'Zuerst die Vorlage antippen, dann die übrigen'}</span>
          <button type="button" class="il-knopf${mehrfach ? ' an' : ''}" data-il="mehrfach" aria-pressed="${mehrfach}">${MEHRERE}${mehrfach ? 'Fertig' : 'Mehrere wählen'}</button></div>`;
    const kSpind = `<section class="il-spind">
        <header class="il-spind-kopf"><div><h3>Ihr Spind</h3><span class="il-meta">${n} ${n === 1 ? 'Abteil' : 'Abteile'} · ${mm(gesamt)}${aufAnfrage ? ' <em class="il-marke">auf Anfrage</em>' : ''}</span></div>${anzahl}</header>
        <div class="il-ue-rahmen">${uebersicht(innen)}</div>${leiste}</section>`;

    /* Reiter */
    const hinweiseAlle = innenHinweise(innen);
    const tabs = [['abteil', `Abteil ${aktiv + 1}`], ['spind', 'Ganzer Spind'], ['wuensche', `Wünsche${hinweiseAlle.length ? `<i class="il-zahl" aria-label="${hinweiseAlle.length} Hinweise">${hinweiseAlle.length}</i>` : ''}`]];
    const reiterLeiste = `<div class="il-reiter" role="tablist" aria-label="Sonderausführung bearbeiten">${tabs.map(([k, t]) => `<button type="button" role="tab" id="ilTab-${k}" data-il-tab="${k}" aria-selected="${reiter === k}" aria-controls="ilTafel" tabindex="${reiter === k ? 0 : -1}">${t}</button>`).join('')}</div>`;
    const tafel = reiter === 'spind' ? tafelSpind(innen, esc) : reiter === 'wuensche' ? tafelWuensche(innen, esc, hinweiseAlle) : tafelAbteil(innen, a, n, esc);
    return `<div class="il">${warnung}${kopf}${kSpind}<div class="il-karte">${reiterLeiste}<div class="il-tafel" id="ilTafel" role="tabpanel" aria-labelledby="ilTab-${reiter}">${tafel}</div></div></div>`;
  }

  /** Reiter „Abteil n“: Zeichnung links, Abschnitte rechts */
  function tafelAbteil(innen, a, n, esc) {
    const mitglieder = gruppeAbteile(innen, a.gruppe), andere = mitglieder.filter(i => i !== aktiv).map(i => i + 1);
    const gruppe = a.gruppe ? `<div class="il-gruppe-zeile">${gChip(a.gruppe, `Gruppe ${gruppeName(a.gruppe)}`)}<span>Gilt auch für Abteil ${liste(andere)}</span><button type="button" class="il-link" data-il="loesen">Lösen</button></div>` : '';
    const navi = n > 1 ? `<span class="il-navi"><button type="button" class="il-pfeil" data-il-abteil="${(aktiv + n - 1) % n}" aria-label="Voriges Abteil">‹</button><button type="button" class="il-pfeil" data-il-abteil="${(aktiv + 1) % n}" aria-label="Nächstes Abteil">›</button></span>` : '';
    const tueren = seg(`Türen in Abteil ${aktiv + 1}`, Object.entries(TUEREN), a.tuer, 'data-il-tuer');
    const breiteSeg = seg(`Breite von Abteil ${aktiv + 1}`, BREITEN.map(b => [b, `${b} mm`]), a.breite || o.breite(), 'data-il-breite');
    const f = faecher(a.teile), fachAktiv = a.wand ? f.findIndex(x => x.von === a.wand.von) : -1;
    const wand = `<div class="il-chips" role="group" aria-label="Trennwand in Abteil ${aktiv + 1}"><button type="button" class="chip-w" data-il-wandfach="-1" aria-pressed="${fachAktiv < 0}">Keine</button>${f.map((x, k) => `<button type="button" class="chip-w" data-il-wandfach="${k}" aria-pressed="${k === fachAktiv}" title="${x.von.toLocaleString('de-DE')}–${x.bis.toLocaleString('de-DE')} mm">${fachName(k, f.length)}</button>`).join('')}</div>`;
    const tuerStd = innen.tuerfarbe || o.farben().tuer;
    const tuerFarben = (a.tuer === 'zwei' ? ['Tür oben', 'Tür unten'] : ['Tür']).map((t, j) => { const k = a.tuer === 'zwei' ? 1 - j : 0; return farbWahl(`tuer:${k}`, a.farben[k], 'Wie alle Türen', t, tuerStd); }).join('');
    const zeilen = a.teile.map((t, k) => ({ t, k })).reverse().map(({ t, k }) => t.fest
      ? `<div class="il-zeile fest" data-il-zeile="${k}"><span class="il-sym">${SYMBOL.boden}</span><span class="il-name">Trennboden<small>zwischen den Türen</small></span><span class="il-wert">${mm(t.h)}</span><span class="il-schloss" title="Gehört zu den zwei Türen">${SCHLOSS}</span></div>`
      : `<div class="il-zeile${k === gewaehlt ? ' an' : ''}" data-il-zeile="${k}"><span class="il-sym">${SYMBOL[t.art]}</span><label class="il-name" for="ilH${k}">${ARTEN[t.art]}</label>
          <span class="il-h"><button type="button" data-il-schritt="-25" aria-label="25 mm tiefer">−</button><input id="ilH${k}" type="number" inputmode="numeric" min="${INNEN.min}" max="${INNEN.max}" step="5" value="${Math.round(t.h)}" data-il-h="${k}"><span>mm</span><button type="button" data-il-schritt="25" aria-label="25 mm höher">+</button></span>
          <button type="button" class="il-weg" data-il-weg="${k}" aria-label="${ARTEN[t.art]} bei ${Math.round(t.h)} mm entfernen">${WEG}</button></div>`).join('');
    const hinweise = innenHinweise({ abteile: [a] }).map(h => `<li>${esc(h.text)}</li>`).join('');
    return `<div class="il-tafel-kopf"><h3>Abteil ${aktiv + 1}</h3>${navi}</div>${gruppe}
      <div class="il-feld">
        <div class="il-zeichnung">${svg(a, innen)}<small>Ziehen zum Verschieben</small></div>
        <div class="il-spalte">
          ${abschnitt('Aufbau', zeile('Breite', breiteSeg) + zeile('Türen', tueren))}
          ${abschnitt('Einbauten', `<div class="il-zeilen">${zeilen || '<p class="il-leer">Noch leer.</p>'}</div>
            <div class="il-dazu"><button type="button" class="il-knopf" data-il-neu="boden">${SYMBOL.boden}Fachboden</button><button type="button" class="il-knopf" data-il-neu="stange">${SYMBOL.stange}Kleiderstange</button></div>`, '<small>von oben nach unten</small>')}
          ${abschnitt('Trennwand', wand, '<small>mittig, in einem Fach</small>')}
          ${abschnitt('Türfarbe', `<div class="il-wahlen${a.tuer === 'zwei' ? ' zwei' : ''}">${tuerFarben}</div>`)}
          ${hinweise ? `<ul class="il-hinweise">${hinweise}</ul>` : ''}
          ${n > 1 ? `<div class="il-fusszeile"><button type="button" class="il-link" data-il="alle">Auf alle Abteile übertragen</button></div>` : ''}
        </div></div>`;
  }

  /** Reiter „Ganzer Spind“: Form, Farben, Schloss, verknüpfte Abteile */
  function tafelSpind(innen, esc) {
    const fb = o.farben();
    const schloss = `<label class="il-wahl"><span>Schlossart</span><select class="block" data-il-schloss><option value="">Standard (Drehriegel)</option>${Object.entries(SCHLOESSER).map(([k, t]) => `<option value="${k}"${innen.schloss === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    const gruppen = [...new Set(innen.abteile.map(a => a.gruppe).filter(Boolean))];
    const gListe = gruppen.length
      ? `<div class="il-gruppen">${gruppen.map(g => `<div class="il-gruppe-zeile">${gChip(g, `Gruppe ${gruppeName(g)}`)}<span>Abteil ${liste(gruppeAbteile(innen, g).map(i => i + 1))}</span><button type="button" class="il-link" data-il="aufloesen" data-il-gruppe="${g}">Auflösen</button></div>`).join('')}</div>`
      : '<p class="il-leer">Keine. Unter „Ihr Spind“ mit „Mehrere wählen“ Abteile verknüpfen – sie bleiben dann immer gleich.</p>';
    return `<div class="il-gitter">
        ${abschnitt('Form', schalter('dach', 'Schrägdach', !!innen.dach))}
        ${abschnitt('Schloss', schloss)}
        ${abschnitt('Farben', `<div class="il-wahlen drei">${farbWahl('korpus', innen.korpus, `Wie gewählt · RAL ${fb.korpus}`, 'Korpus', fb.korpus)}${farbWahl('tuerfarbe', innen.tuerfarbe, `Wie gewählt · RAL ${fb.tuer}`, 'Alle Türen', fb.tuer)}${farbWahl('sockel', innen.sockel, 'Wie Korpus', 'Sockel, Füße, Bank', innen.korpus || fb.korpus)}</div>`)}
        ${abschnitt('Verknüpfte Abteile', gListe)}
      </div>`;
  }

  /** Reiter „Wünsche“: freier Text, Hinweise aller Abteile, Klartext wie in der Anfrage */
  function tafelWuensche(innen, esc, hinweise) {
    const h = hinweise.length
      ? `<ul class="il-hinweise">${hinweise.map(x => `<li><button type="button" class="il-link" data-il-abteil="${x.abteil}">Abteil ${x.abteil + 1}</button> ${esc(x.text)}</li>`).join('')}</ul>`
      : '<p class="il-ok">Keine Auffälligkeiten.</p>';
    return `${abschnitt('Weitere Wünsche', `<textarea data-il-wunsch rows="3" maxlength="${INNEN.wunschMax}" class="eingabe il-wunsch-feld" aria-label="Weitere Wünsche" placeholder="z. B. Schubladen, Spiegel, Namensschilder, andere Höhe">${esc(innen.wunsch || '')}</textarea>`)}
      ${abschnitt('Hinweise', h)}
      ${abschnitt('So steht es in der Anfrage', `<p class="il-klartext">${innenText(innen, o.breite()).split('\n').slice(1).map(esc).join('<br>')}</p>`)}`;
  }

  /* 4. Ereignisse */
  const kopie = () => structuredClone(o.innen());
  /** Änderung am aktiven Abteil (und an allen, die mit ihm verknüpft sind) */
  function aendern(fn, { still = false } = {}) {
    const innen = kopie(); if (!innen) return;
    fn(innen.abteile[aktiv], innen);
    gruppeAngleichen(innen, aktiv);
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
  /** Gewählte Abteile wie das aktive machen; verknuepfen = danach als Gruppe gemeinsam bearbeiten */
  function uebernehmen(verknuepfen) {
    const innen = kopie(), quelle = innen.abteile[aktiv];
    const frei = [1, 2, 3, 4, 5, 6].find(g => !innen.abteile.some(x => x.gruppe === g)) || 1;
    const g = verknuepfen ? quelle.gruppe || frei : 0;
    for (const i of auswahl) if (i !== aktiv) innen.abteile[i] = { ...structuredClone(quelle), gruppe: g };
    if (verknuepfen) quelle.gruppe = g;
    auswahl.clear(); mehrfach = false;
    o.setzen(innenBereinigen(innen, o.anzahl()));
  }
  /** Abteil antippen: einzeln bearbeiten – oder (Mehrfachauswahl bzw. mit Umschalt-/Befehlstaste) zur Auswahl nehmen;
      das zuerst gewählte Abteil ist die Vorlage für Verknüpfen und Angleichen */
  function abteilWaehlen(i, e) {
    const inUebersicht = !!e.target.closest('.il-ue'), zusatz = inUebersicht && (e.shiftKey || e.metaKey || e.ctrlKey);
    if (inUebersicht && (mehrfach || zusatz)) {
      if (!auswahl.size) { if (zusatz && !mehrfach) auswahl.add(aktiv); else aktiv = i; }
      if (auswahl.has(i) && auswahl.size > 1) { auswahl.delete(i); if (i === aktiv) aktiv = [...auswahl][0]; }
      else auswahl.add(i);
      if (zusatz && !mehrfach) mehrfach = true;
    } else { aktiv = i; auswahl.clear(); mehrfach = false; reiter = 'abteil'; }
    gewaehlt = -1; o.zeichnen();
  }
  function klick(e) {
    const t = e.target.closest('[data-il], [data-il-abteil], [data-il-tab], [data-il-tuer], [data-il-breite], [data-il-wandfach], [data-il-weg], [data-il-neu], [data-il-schritt]'); if (!t) return false;
    const d = t.dataset;
    if (d.il === 'standard') o.standard();
    else if (d.il === 'frei') { gewaehlt = -1; o.frei(); }
    else if (d.il === 'ki') o.ki();
    else if (d.ilTab) { reiter = d.ilTab; o.zeichnen(); }
    else if (d.il === 'mehrfach') { mehrfach = !mehrfach; auswahl.clear(); o.zeichnen(); }
    else if (d.il === 'auswahl-weg') { auswahl.clear(); mehrfach = false; o.zeichnen(); }
    else if (d.il === 'verknuepfen') uebernehmen(true);
    else if (d.il === 'angleichen') uebernehmen(false);
    else if (d.il === 'loesen') aendern(a => { a.gruppe = 0; });
    else if (d.il === 'aufloesen') { const innen = kopie(); innen.abteile.forEach(x => { if (x.gruppe === Number(d.ilGruppe)) x.gruppe = 0; }); o.setzen(innenBereinigen(innen, o.anzahl())); }
    else if (d.il === 'alle') { const innen = kopie(), q = innen.abteile[aktiv]; innen.abteile = innen.abteile.map(x => ({ ...structuredClone(q), gruppe: x.gruppe })); o.setzen(innenBereinigen(innen, o.anzahl())); }
    else if (d.il === 'mehr' || d.il === 'weniger') { const n = o.innen().abteile.length + (d.il === 'mehr' ? 1 : -1); aktiv = d.il === 'mehr' ? n - 1 : Math.min(aktiv, n - 1); gewaehlt = -1; auswahl.clear(); o.abteile(n); }
    else if (d.ilBreite) aendern(a => { a.breite = Number(d.ilBreite) === o.breite() ? 0 : Number(d.ilBreite); });
    else if (d.il === 'dach') aendern((a, innen) => { innen.dach = !innen.dach; });
    else if (d.ilWandfach !== undefined) aendern(a => {
      // Trennwand in genau einem Fach: vom Boden bzw. Fachboden bis unter den nächsten Fachboden (bereinigen rastet ein)
      const fach = faecher(a.teile)[Number(d.ilWandfach)];
      a.wand = fach ? { von: fach.von, bis: fach.bis } : null;
    });
    else if (d.ilAbteil !== undefined) abteilWaehlen(Number(d.ilAbteil), e);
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
  /** Pfeiltasten in der Reiterleiste */
  function taste(e) {
    const tab = e.target.closest?.('[data-il-tab]'); if (!tab || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return false;
    const alle = [...tab.parentElement.querySelectorAll('[data-il-tab]')], i = alle.indexOf(tab);
    reiter = alle[(i + (e.key === 'ArrowRight' ? 1 : -1) + alle.length) % alle.length].dataset.ilTab;
    e.preventDefault(); o.zeichnen(); document.querySelector(`[data-il-tab="${reiter}"]`)?.focus();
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
    t.h = h; gruppeAngleichen(innen, aktiv);   // verknüpfte Abteile ziehen in 3D mit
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
  return { html, klick, eingabe, taste, runter, ziehen, hoch, abteil: () => aktiv };
}
