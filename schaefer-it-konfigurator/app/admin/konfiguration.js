/* Admin – Konfigurationsdetails eines Produkts.
   Inhalt: Version und Entwurf, gemeinsame Eingabefelder, Wenn/Dann, Merkmale, 3D-Teile, Testauswahl.
   Immer die originale produkt.json bearbeiten, damit auch eigene Paketfelder und Artikeldaten erhalten bleiben. */
/* Aufgerufen von: app/admin/admin.js und app/admin/teile.js (konfigurationOeffnen). Speichert über PUT /api/admin/produkte/:id/datei
   (server/produkte.js dateiAendern) als neuen Entwurf. Prüfungen kommen aus gemeinsam/regeln.js und gemeinsam/engine.js. */
import { $, $$, esc, api, dialog, frage, toast, befundeHtml } from './hilfen.js';
import { icon } from './symbole.js';
import { charById, defaultOf, describeCond, describeRule, evaluate, condsHold } from '/gemeinsam/engine.js';
import { achsen, farbmerkmal, materialien, regelnPruefen, regelZiele, wirkungen, zielId } from '/gemeinsam/regeln.js';
import { surfaceOptions } from '/gemeinsam/farben.js';
import { ARTEN, endung, produktErgaenzen } from '/gemeinsam/paket.js';

// Merkmalsart: choice (Auswahl), quantity (Zahl) oder text
const art = c => c.type || 'choice';
// [{ id, name }] → [[id, name]] für Auswahllisten
const paare = liste => liste.map(x => [x.id, x.name || x.id]);
// <option>-Liste mit vorausgewähltem Wert
const optionen = (liste, wert) => liste.map(([id, name]) =>
  `<option value="${esc(id)}" ${String(id) === String(wert) ? 'selected' : ''}>${esc(name)}</option>`).join('');
// Bedingungen und Wirkungen mit deutschen Namen (Schlüssel wie im Regelformat von produkt.json)
const ops = { in: 'ist', notIn: 'ist nicht', filled: 'ist ausgefüllt', min: 'mindestens', max: 'höchstens', bereich: 'zwischen',
  only: 'nur erlauben', not: 'ausschließen', set: 'festlegen', hide: 'ausblenden' };
// Art einer Bedingung oder Wirkung aus ihren Feldern (min+max zusammen = „bereich“)
const operator = x => x.min !== undefined && x.max !== undefined ? 'bereich' : Object.keys(ops).find(k => Object.hasOwn(x, k));
// Welche Bedingungen (dann=false) bzw. Wirkungen (dann=true) zu einer Merkmalsart passen
const erlaubte = (c, dann) => {
  if (art(c) === 'quantity') return dann ? ['min', 'max', 'bereich', 'set', 'hide'] : ['min', 'max', 'bereich', 'in', 'notIn', 'filled'];
  if (art(c) === 'text') return dann ? ['hide'] : ['filled', 'in', 'notIn'];
  if (dann) return ['only', 'not', 'set', 'hide'];
  return c.values.every(v => Number.isFinite(Number(v.id))) ? ['in', 'notIn', 'min', 'max', 'bereich'] : ['in', 'notIn'];
};
// Neue Bedingung bzw. Wirkung mit Standardwerten für Merkmal c
function neu(c, dann, op = erlaubte(c, dann)[0]) {
  const x = { c: c.id };
  if (op === 'bereich') return { ...x, min: c.min ?? 0, max: c.max ?? 1 };
  if (op === 'min' || op === 'max') x[op] = c[op] ?? 0;
  else if (op === 'hide' || op === 'filled') x[op] = true;
  else if (op === 'set') x.set = defaultOf(c);
  else x[op] = [];
  return x;
}

// Erst beim Übernehmen in die Regel schreiben. Die Suche blendet nur Zeilen aus.
// Dialog: Bauteile (GLB-Knoten) für eine Teileregel wählen; Rückgabe der Auswahl als Promise
function bauteileWaehlen(ziele, auswahl) {
  const aktiv = new Set(auswahl.map(zielId));
  const liste = [...ziele].sort((a, b) => aktiv.has(zielId(b)) - aktiv.has(zielId(a)));
  const dialogTeile = dialog(`<h2 id="wahlTitel">Bauteile auswählen</h2>
    <p class="leise">Die Regel gilt für alle ausgewählten Bauteile.</p>
    <label class="feld">Bauteile suchen<input type="search" placeholder="Name, Modell oder Nummer" autofocus></label>
    <div class="konf-reihe"><b role="status"></b><label class="konf-haken"><input type="checkbox">Nur Auswahl</label>
      <button class="link">Auswahl leeren</button></div>
    <div class="konf-ziele">${liste.map(z => `<label class="konf-haken">
      <input type="checkbox" ${aktiv.has(zielId(z)) ? 'checked' : ''}>
      <span>${z.nr === null ? '<b>Gesamtes Modell</b>' : esc(z.name)}<small>${esc(z.pfad)}${z.nr === null ? '' : ' · #' + z.nr}</small></span>
    </label>`).join('')}<p class="leer" hidden>Keine Bauteile gefunden.</p></div>
    <div class="knoepfe"><button class="btn" data-zu>Abbrechen</button><button class="btn voll">Übernehmen</button></div>`, 'konf-auswahl');
  dialogTeile.setAttribute('aria-labelledby', 'wahlTitel');
  const suche = $('input[type=search]', dialogTeile), nurAuswahl = $('.konf-reihe input', dialogTeile);
  const feld = $('.konf-ziele', dialogTeile), haken = $$('input', feld);
  const leeren = $('.link', dialogTeile), ok = $('.voll', dialogTeile);
  const namen = haken.map(el => el.parentElement.textContent.toLowerCase());
  // Bauteilliste nach Suchbegriffen filtern
  function filtern() {
    const begriffe = suche.value.toLowerCase().trim().split(/\s+/);
    haken.forEach((el, i) => {
      el.parentElement.hidden = (nurAuswahl.checked && !el.checked) || !begriffe.every(w => namen[i].includes(w));
    });
    $('.leer', feld).hidden = haken.some(el => !el.parentElement.hidden);
  }
  suche.oninput = () => { filtern(); feld.scrollTop = 0; };
  nurAuswahl.onchange = () => { suche.value = ''; filtern(); feld.scrollTop = 0; };
  // Anzahl gewählter Bauteile anzeigen
  function anzahl() {
    const n = haken.filter(el => el.checked).length;
    $('[role=status]', dialogTeile).textContent = n + ' ausgewählt';
    ok.disabled = leeren.disabled = nurAuswahl.disabled = !n;
    if (nurAuswahl.checked) {
      if (!n) nurAuswahl.checked = false;
      filtern();
    }
  }
  leeren.onclick = () => { for (const el of haken) el.checked = false; anzahl(); };
  feld.onchange = anzahl;
  anzahl();
  ok.onclick = () => dialogTeile.close('ok');
  return new Promise(fertig => {
    dialogTeile.onclose = () => fertig(dialogTeile.returnValue === 'ok' ? liste.filter((_, i) => haken[i].checked) : null);
  });
}

/* Editor für produkt.json: Regeln, Merkmale und Start, Teileregeln, Testauswahl. teil: direkt mit Teileregeln für dieses Bauteil öffnen.
   Bearbeitet die Originaldatei als Objekt (unbekannte Felder bleiben erhalten). Räume (raeume[].datei) sind keine Ziele für Teileregeln. */
export async function konfigurationOeffnen(p, fertig, teil) {
  const basis = '/produkte/' + p.id, v = teil?.v || await api(basis + '/teile');
  const antwort = await fetch(v.basis + 'produkt.json');
  if (!antwort.ok) throw new Error('Die Produktdaten konnten nicht geladen werden.');
  const d = await antwort.json(), alt = JSON.stringify(d);
  const merkmale = d.characteristics, modelle = v.dateien.filter(f => f.baum && !d.raeume?.some(r => r.datei === f.pfad));
  const bilder = v.dateien.filter(x => ARTEN[endung(x.pfad)] === 'bild').map(x => [x.pfad, x.pfad]);
  const ziele = modelle.flatMap(f => [{ pfad: f.pfad, nr: null }, ...f.baum.map(n => ({ pfad: f.pfad, nr: n.nr, name: n.name }))]);
  const zielName = z => z.nr === null ? z.pfad + ' · alle Teile' : z.name + ' · ' + z.pfad + ' · #' + z.nr;
  const tabs = { rules: 'Regeln', merkmale: 'Merkmale & Start', teilregeln: 'Teileregeln', test: 'Auswahl testen' };
  let tab = teil ? 'teilregeln' : 'rules', ziel = teil ? ziele.find(z => zielId(z) === zielId(teil)) : null;
  if (teil && !ziel) throw new Error('Teileregeln gelten nur für das Produkt. Dieses Modell ist eine Raumumgebung.');
  let busy = false, aktionen = [], testwerte = d.start || {};
  const offen = new Set();
  const fenster = dialog(`<header><div><small>${esc(d.name)} · V${v.version}</small><h2 id="konfTitel">Konfiguration</h2></div>
    <button class="symbolknopf" aria-label="Schließen" data-schliessen>${icon('schliessen')}</button></header>
    <div class="segmente" aria-label="Konfigurationsdetails"></div>
    <section class="konf-inhalt"></section>
    <div class="konf-fehler" role="alert"></div>
    <footer><small role="status"></small><button class="btn voll" disabled>Entwurf speichern</button></footer>`, 'konfiguration');
  fenster.setAttribute('aria-labelledby', 'konfTitel');
  const inhalt = $('.konf-inhalt', fenster), meldung = $('.konf-fehler', fenster), speichern = $('footer button', fenster);
  const geaendert = () => alt !== JSON.stringify(d);
  const sperre = e => { if (geaendert() || busy) { e.preventDefault(); e.returnValue = true; } };
  addEventListener('beforeunload', sperre);
  fenster.addEventListener('close', () => removeEventListener('beforeunload', sperre));
  // Editor schließen; bei ungespeicherten Änderungen erst nachfragen
  async function schliessen() {
    if (!busy && (!geaendert() || await frage('Änderungen verwerfen?', 'Die Konfiguration wurde noch nicht gespeichert.', 'Verwerfen', true))) fenster.close();
  }
  fenster.oncancel = e => { e.preventDefault(); schliessen(); };
  $('[data-schliessen]', fenster).onclick = schliessen;
  // Speichern-Knopf und Statuszeile je nach Änderungen
  function status() {
    const neu = geaendert();
    speichern.disabled = !neu || busy;
    $('footer small', fenster).textContent = busy ? 'Paket wird geprüft …' : neu ? 'Ungespeicherte Änderungen · Die Live-Version bleibt unverändert.' : 'Änderungen werden zuerst als Entwurf gespeichert.';
  }
  speichern.onclick = async () => {
    const fehler = [];
    regelnPruefen(produktErgaenzen(d), text => fehler.push({ art: 'fehler', text }));
    if (fehler.length) { meldung.innerHTML = befundeHtml(fehler); return; }
    busy = inhalt.inert = true; status();
    try {
      const daten = { pfad: 'produkt.json', version: v.version, stand: v.stand, text: JSON.stringify(d, null, 2) + '\n' };
      const r = await api(basis + '/datei', { methode: 'PUT', daten });
      fenster.close();
      if (!teil) toast('Version ' + r.version + ' als Entwurf gespeichert.');
      await fertig(r);
    } catch (e) {
      meldung.innerHTML = Array.isArray(e.details) ? befundeHtml(e.details) : `<p class="formfehler">${esc(e.message)} ${esc(e.hinweis)}</p>`;
    } finally { busy = inhalt.inert = false; status(); }
  };

  /* Bedienelemente schreiben nur an das gebundene Objekt. Produktkennungen werden nie als Pfad ausgewertet. */
  const binde = fn => `data-aktion="${aktionen.push(fn) - 1}"`;
  const knopf = (text, fn, klasse = 'link') => `<button class="${klasse}" ${binde(fn)}>${esc(text)}</button>`;
  const wahl = (titel, wert, liste, fn) => `<label class="feld">${esc(titel)}<select ${binde(el => fn(el.value))}>${optionen(liste, wert)}</select></label>`;
  const haken = (titel, an, fn) => `<label class="konf-haken"><input type="checkbox" ${an ? 'checked' : ''} ${binde(el => fn(el.checked))}>${esc(titel)}</label>`;
  const feld = (titel, wert, fn, typ = 'text', extra = '') => `<label class="feld">${esc(titel)}<input type="${typ}" ${extra} value="${esc(wert)}"
    ${binde(el => fn(typ === 'number' ? (el.value === '' ? null : el.valueAsNumber) : el.value))}></label>`;
  const text = (titel, o, k) => feld(titel, o[k], x => o[k] = x);
  // Große Pakete können tausende Knoten enthalten. Auswahlfelder nur für offene Karten aufbauen.
  const karte = (obj, titel, info, formular) => `<details class="konf-karte" ${offen.has(obj) ? 'open' : ''} ${binde(el => {
    if (el.open === offen.has(obj)) return;
    const i = $$('.konf-karte', inhalt).indexOf(el);
    offen[el.open ? 'add' : 'delete'](obj);
    zeichnen();
    $$('.konf-karte summary', inhalt)[i]?.focus({ preventScroll: true });
  })}>
    <summary>${icon('rechts')}<span><b>${esc(titel)}</b><small>${esc(info)}</small></span>${obj.enabled === false ? '<i>Inaktiv</i>' : ''}</summary>
    ${offen.has(obj) ? `<div class="konf-form">${formular()}</div>` : ''}</details>`;
  // Klick auf ein Element mit data-aktion: die gemerkte Aktion ausführen, danach neu zeichnen
  async function bedienen(e) {
    const el = e.target.closest('[data-aktion]');
    if (!el || busy) return;
    const direkt = el.matches('input:not([type=checkbox]), textarea');
    if (direkt && tab === 'test' && e.type === 'change') { zeichnen(); return; }
    if (e.type !== (direkt ? 'input' : el.matches('button') ? 'click' : 'change')) return;
    const nr = el.dataset.aktion;
    meldung.textContent = '';
    await aktionen[nr](el);
    if (direkt) status();
    else {
      zeichnen();
      $(`[data-aktion="${nr}"]`, inhalt)?.focus({ preventScroll: true });
    }
  }
  inhalt.onclick = inhalt.onchange = inhalt.oninput = bedienen;
  // Knöpfe „Nach oben/unten“ für Eintrag i der Liste l
  function reihenfolge(l, i) {
    const bewegen = j => { [l[i], l[j]] = [l[j], l[i]]; };
    return `<div class="konf-reihe">${i ? knopf('Nach oben', () => bewegen(i - 1)) : ''}${i < l.length - 1 ? knopf('Nach unten', () => bewegen(i + 1)) : ''}</div>`;
  }

  /* Bedingungen und Wirkungen verwenden dieselben Merkmale und Werte wie die Engine. */
  function zeile(l, i, dann, ersetzen = x => l[i] = x) {
    const x = l[i], c = charById(d, x.c), op = operator(x);
    const wechseln = wahl(dann ? 'Dann' : i ? 'Und' : 'Wenn', c.id, paare(merkmale), id => ersetzen(neu(charById(d, id), dann)));
    const auswahl = erlaubte(c, dann);
    if (op && !auswahl.includes(op)) auswahl.push(op);
    const typ = wahl(dann ? 'Wirkung' : 'Vergleich', op, auswahl.map(k => [k, ops[k]]), k => ersetzen(neu(c, dann, k)));
    let wert = '';
    if (['min', 'max', 'bereich'].includes(op)) {
      wert = (op === 'bereich' ? ['min', 'max'] : [op]).map(k => feld(k === 'min' ? 'Untergrenze' : 'Obergrenze', x[k], v => x[k] = v, 'number', 'step="any"')).join('');
    } else if (op === 'set') {
      wert = art(c) === 'choice' ? wahl('Wert', x.set, paare(c.values), v => x.set = v) : feld('Wert', x.set, v => x.set = v, 'number', 'step="any"');
    } else if (Array.isArray(x[op])) {
      if (art(c) === 'choice') {
        wert = `<div class="konf-chips">${c.values.map(v => {
          const an = x[op].some(id => String(id) === String(v.id));
          return `<button aria-pressed="${an}" ${binde(() => x[op] = an ? x[op].filter(id => String(id) !== String(v.id)) : [...x[op], v.id])}>${esc(v.name || v.id)}</button>`;
        }).join('')}</div>`;
      } else wert = feld('Werte, durch Komma getrennt', x[op].join(', '), v => x[op] = v.split(',').map(s => s.trim()).filter(Boolean));
    }
    const entfernen = !dann || l.length > 1 ? knopf(dann ? 'Wirkung entfernen' : 'Bedingung entfernen', () => l.splice(i, 1)) : '';
    return `<div class="konf-zeile">${wechseln}${typ}${wert}${entfernen}</div>`;
  }
  // Bedingungen einer Regel (key 'when') bearbeiten; leer = gilt immer
  function bedingungen(r, key = 'when') {
    const l = r[key] || [];
    return `<div class="konf-block">${l.map((_, i) => zeile(l, i, false)).join('') || '<span class="leise">Gilt immer</span>'}
      ${knopf('+ Bedingung', () => (r[key] ||= []).push(neu(merkmale[0])))}</div>`;
  }
  // Fuß einer Regel: aktiv, Reihenfolge, löschen
  function regelFuss(r, l, i) {
    return `<div class="konf-reihe">${haken('Regel aktiv', r.enabled !== false, an => r.enabled = an)}${reihenfolge(l, i)}
      ${knopf('Regel löschen', () => { l.splice(i, 1); offen.delete(r); }, 'btn gefahr')}</div>`;
  }
  // Karte einer Wenn/Dann-Regel mit Begründung für Kunden
  function regel(r, i) {
    const eff = wirkungen(r);
    const unvollstaendig = [...r.when || [], ...eff].some(x => Array.isArray(x[operator(x)]) && !x[operator(x)].length);
    return karte(r, 'Regel ' + (i + 1) + ' · ' + (unvollstaendig ? 'Bitte Werte wählen' : describeRule(d, r)), r.message || 'Begründung fehlt',
      () => bedingungen(r) + `<div class="konf-block">${eff.map((_, j) => zeile(eff, j, true, x => { if (Array.isArray(r.then)) eff[j] = x; else r.then = x; })).join('')}
        ${knopf('+ Wirkung', () => r.then = [...eff, neu(merkmale[0], true)])}</div>
        <label class="feld">Begründung für Kunden *<textarea rows="2" required ${binde(el => r.message = el.value)}>${esc(r.message)}</textarea></label>
        ${regelFuss(r, d.rules, i)}`);
  }

  /* Merkmale, Vorauswahl und Sichtbarkeit. Kennungen bleiben für Aufbau, Artikel und Codes stabil. */
  function wertfeld(c, titel, wert, fn) {
    if (art(c) === 'choice') return wahl(titel, wert, paare(c.values), fn);
    return feld(titel, wert, fn, c.type === 'quantity' ? 'number' : 'text', 'step="any"');
  }
  // Felder eines Merkmals: Schritt (Gruppe), Startwert, Sichtbarkeit
  function merkmalFelder(c, i) {
    const start = d.start?.[c.id], vorgabe = defaultOf(c);
    const gruppe = wahl('Schritt', c.group || '', [['', 'Ohne Gruppe'], ...paare(d.groups || [])], id => c.group = id);
    const werte = (c.values || []).map((v, j) => `<div class="konf-wert"><code>${esc(v.id)}</code>${text('Anzeigename', v, 'name')}${text('Zusatz', v, 'zusatz')}${text('Hilfetext', v, 'hilfe')}${reihenfolge(c.values, j)}</div>`).join('');
    return `<div class="konf-felder">${text('Name', c, 'name')}${gruppe}${text('Hilfetext', c, 'hilfe')}
        ${wertfeld(c, 'Standardwert', vorgabe, x => c.default = x)}
        ${wertfeld(c, 'Beim Öffnen', start ?? vorgabe, x => (d.start ||= {})[c.id] = x)}
        ${start !== undefined ? knopf('Standard übernehmen', () => delete d.start[c.id]) : ''}
        ${art(c) === 'quantity' ? ['min', 'max', 'step'].map((k, n) => feld(['Minimum', 'Maximum', 'Schrittweite'][n], c[k], x => { if (x === null) delete c[k]; else c[k] = x; }, 'number', 'step="any"')).join('') : ''}</div>
        <h4>Sichtbar, wenn</h4>${bedingungen(c, 'showIf')}
        ${c.showIf?.length ? wertfeld(c, 'Wert bei ausgeblendetem Merkmal', c.neutral ?? vorgabe, x => c.neutral = x) : ''}
        ${werte ? '<h4>Werte</h4>' + werte : ''}${reihenfolge(merkmale, i)}`;
  }
  // Karte eines Startseiten-Beispiels (Bild, Text, Werte)
  function beispiel(s, i) {
    return karte(s, 'Startseite · Beispiel ' + (i + 1), s.text || s.bild, () => {
      const felder = merkmale.map(c => {
        const wert = s.werte?.[c.id];
        const setzen = x => {
          if (x === '' || x === null) { if (s.werte) delete s.werte[c.id]; }
          else (s.werte ||= {})[c.id] = x;
        };
        return art(c) === 'choice' ? wahl(c.name, wert ?? '', [['', 'Keine Vorgabe'], ...paare(c.values)], setzen) : wertfeld(c, c.name, wert, setzen);
      });
      return `<div class="konf-reihe"><img class="konf-bild" alt="" src="${esc(v.basis + s.bild)}">${text('Bildtext', s, 'text')}</div>
        <p class="leise">Die Vorgaben bestimmen, welche Ausführung sich beim Klick auf das Bild öffnet.</p><div class="konf-felder">${felder.join('')}</div>`;
    });
  }
  // Karte „Produkt und Schritte“: Name, Kategorie, Kurztext, Gruppen
  function details() {
    return karte(d, 'Produkt und Schritte', d.name, () =>
      `<div class="konf-felder">${text('Produktname', d, 'name')}${text('Kategorie', d, 'category')}${text('Kurztext', d, 'tagline')}</div>
       ${(d.groups || []).map((g, i) => `<div class="konf-reihe">${text('Schritt ' + (i + 1), g, 'name')}${reihenfolge(d.groups, i)}</div>`).join('')}`) +
      merkmale.map((c, i) => karte(c, c.name, [d.groups?.find(g => g.id === c.group)?.name, c.id].filter(Boolean).join(' · '), () => merkmalFelder(c, i))).join('') +
      (d.startseite || []).map(beispiel).join('');
  }

  /* Teile – eine gemeinsame Regel für alle Instanzen der ausgewählten Bauteile. */
  function gemeinsameMaterialien(auswahl) {
    const rollen = auswahl.map(z => materialien(modelle.find(f => f.pfad === z.pfad), z.nr));
    return rollen[0].filter(name => rollen.every(l => l.includes(name)));
  }
  // Bauteile einer Teileregel neu wählen; false = abgebrochen
  async function bauteileAendern(r, bisher) {
    const neu = await bauteileWaehlen(ziele, bisher ?? (ziel ? [ziel] : []));
    if (!neu) return false;
    if (bisher && neu.length === bisher.length) {
      const alt = new Set(bisher.map(zielId));
      if (neu.every(z => alt.has(zielId(z)))) return true;
    }
    const material = r.oberflaeche?.material;
    if (material && !gemeinsameMaterialien(neu).includes(material)) {
      if (!await frage('Auf alle Materialien anwenden?', '„' + material + '“ fehlt an einem der gewählten Bauteile. Die Oberfläche würde für alle Materialien der Auswahl gelten.', 'Auf alle anwenden')) return false;
      delete r.oberflaeche.material;
    }
    delete r.pfad; delete r.nr; delete r.name; delete r.ziele;
    if (neu.length === 1) Object.assign(r, neu[0]);
    else r.ziele = neu;
    if (!betrifft(r)) ziel = null;
    return true;
  }
  // Felder der Oberfläche einer Teileregel: Farbe/Textur, Farbmerkmal oder Bild; Material optional
  function oberflaeche(r) {
    const o = r.oberflaeche, farben = paare(merkmale.filter(farbmerkmal));
    const stoffe = o ? gemeinsameMaterialien(regelZiele(r)) : [];
    const modus = !o ? '' : o.merkmal ? 'merkmal' : o.bild ? 'bild' : o.wert.startsWith('#') ? 'hex' : 'wert';
    const formen = [['', 'Wie im Aufbau'], ['wert', 'RAL-Farbe oder Holz'], ['hex', 'Eigene Farbe']];
    if (farben.length) formen.push(['merkmal', 'Aus Farbmerkmal']);
    if (bilder.length) formen.push(['bild', 'Texturbild im Paket']);
    const quelle = wahl('Farbe / Textur', modus, formen, k => {
      if (!k) delete r.oberflaeche;
      else r.oberflaeche = k === 'hex' ? { wert: '#808080' } : { [k]: (k === 'bild' ? bilder : k === 'merkmal' ? farben : surfaceOptions())[0][0] };
    });
    let aus = '';
    if (modus === 'hex') aus = feld('Farbe', o.wert, x => o.wert = x, 'color');
    if (modus === 'wert') aus = wahl('Oberfläche', o.wert, surfaceOptions(o.wert), x => o.wert = x);
    if (modus === 'merkmal') aus = wahl('Farbmerkmal', o.merkmal, farben, x => o.merkmal = x);
    if (modus === 'bild') aus = wahl('Texturbild', o.bild, bilder, x => o.bild = x) + `<img class="konf-bild" alt="Textur" src="${esc(v.basis + o.bild)}">`;
    if (o && stoffe.length) aus += wahl('Material im Modell', o.material || '', [['', 'Alle Materialien'], ...stoffe.map(s => [s, s])],
      x => { if (x) o.material = x; else delete o.material; });
    return `<div class="konf-felder">${quelle}${aus}</div>`;
  }
  // Karte einer Teileregel (Bauteile, Bedingungen, Achsen, Oberfläche)
  function teilregel(r, i) {
    const auswahl = regelZiele(r), namen = auswahl.map(z => z.name || z.pfad);
    const titel = auswahl.length === 1 ? namen[0] : auswahl.length + ' Bauteile';
    const wenn = (r.when || []).map(c => describeCond(d, c)).join(' und ');
    const aenderungen = Object.entries(achsen).filter(([k]) => r[k]).map(([k, a]) => a.titel + ' ' + r[k].join(' / ') + ' ' + a.einheit);
    const o = r.oberflaeche;
    if (o) aenderungen.push(o.wert || o.bild || charById(d, o.merkmal)?.name);
    const achsfelder = () => Object.entries(achsen).map(([k, a]) =>
      `<div class="konf-achsen">${haken(a.titel + ' (' + a.einheit + ')', !!r[k], an => { if (an) r[k] = Array(3).fill(a.start); else delete r[k]; })}
       ${r[k] ? ['X', 'Y', 'Z'].map((ax, j) => feld(ax, r[k][j], x => r[k][j] = x, 'number', `min="${a.min}" max="${a.max}" step="any" required`)).join('') : ''}</div>`).join('');
    const info = aenderungen.join(' · ') || 'Änderung wählen';
    const kurz = namen.slice(0, 3).join(', ') + (namen.length > 3 ? ' …' : '');
    return karte(r, titel + ' · ' + (wenn || 'Immer'), auswahl.length > 1 ? kurz + ' · ' + info : info,
      () => `<div class="konf-reihe"><h4>Bauteile</h4>${knopf('Auswahl ändern', () => bauteileAendern(r, auswahl), 'btn primaer')}</div>
        <ul class="konf-gewaehlt">${auswahl.map(z => `<li>${esc(zielName(z))}</li>`).join('')}</ul>
        ${bedingungen(r)}<h4>Größe und Anordnung</h4>
        <p class="leise">X nach rechts, Y nach oben, Z nach vorn. Skalierung und Drehung um die Mitte des eingebauten Teils.</p>
        ${achsfelder()}${oberflaeche(r)}${regelFuss(r, d.teilregeln, i)}`);
  }
  // Gehört die Teileregel zum gerade gewählten Bauteil (beim Öffnen aus der Teileverwaltung)?
  function betrifft(r) {
    if (!ziel) return true;
    const auswahl = regelZiele(r).filter(z => z.pfad === ziel.pfad);
    if (ziel.nr === null) return auswahl.length > 0;
    if (auswahl.some(z => z.nr === null)) return true;
    const baum = modelle.find(f => f.pfad === ziel.pfad).baum;
    for (let nr = ziel.nr; nr != null; nr = baum.find(x => x.nr === nr)?.eltern) if (auswahl.some(z => z.nr === nr)) return true;
    return false;
  }
  // Neue Regel bzw. Teileregel im aktuellen Reiter anlegen
  async function hinzufuegen() {
    const r = tab === 'rules' ? { when: [neu(merkmale[0], false)], then: neu(merkmale[1] || merkmale[0], true), message: '' }
      : { when: [] };
    if (tab === 'teilregeln' && !await bauteileAendern(r)) return;
    (d[tab] ||= []).push(r); offen.add(r);
    requestAnimationFrame(() => $$('.konf-karte', inhalt).at(-1)?.scrollIntoView({ block: 'nearest' }));
  }
  // Liste des aktuellen Reiters (Regeln oder Teileregeln)
  function liste() {
    const teile = tab === 'teilregeln';
    if (teile && !ziele.length) return '<p class="leise">Dieses Produkt hat keine 3D-Modelle im Paket.</p>';
    const liste = (d[tab] || []).map((r, i) => teile ? (betrifft(r) ? teilregel(r, i) : '') : regel(r, i)).join('');
    const filter = teile ? `<div class="konf-reihe">${wahl('Regeln anzeigen für', ziel ? ziele.indexOf(ziel) : -1,
      [[-1, 'Alle Teile'], ...ziele.map((x, i) => [i, zielName(x)])], i => ziel = ziele[i])}</div>` : '';
    const info = teile ? 'Eine Regel kann für mehrere Bauteile gelten. Nach dem Aufbau wirken alle passenden Regeln der Reihe nach, auch die für das Modell und die Baugruppe.' :
      'Alle Bedingungen einer Regel müssen zutreffen. Die Begründung erklärt Kunden, warum sich ihre Auswahl ändert.';
    return filter + `<div class="konf-reihe"><p class="leise">${info}</p>${knopf('+ Regel hinzufügen', hinzufuegen, 'btn primaer')}</div>` +
      (liste || '<p class="leer">Noch keine Regeln für diese Auswahl.</p>');
  }

  // Testauswahl ohne 3D: Engine rechnen, Konflikte und geltende Regeln anzeigen (nichts wird gespeichert)
  /* Nur lokal mit der echten Engine durchspielen. Die Startwerte bleiben unverändert. */
  function testen() {
    const probleme = [], def = produktErgaenzen(d);
    regelnPruefen(def, t => probleme.push({ art: 'fehler', text: t }));
    if (probleme.length) return befundeHtml(probleme);
    const e = evaluate(def, testwerte);
    for (const c of merkmale) {
      const st = e.state[c.id];
      if (st.allowed?.length === 0 || st.min > st.max)
        probleme.push({ art: 'fehler', text: c.name + ' – für diese Kombination bleibt kein zulässiger Wert.' });
    }
    const aktiv = r => r.enabled !== false && condsHold(r.when, e.values);
    const regeln = def.rules.filter(aktiv).map(r => r.message);
    for (const c of merkmale) if (c.showIf?.length && !condsHold(c.showIf, e.values)) regeln.push(c.name + ' ist ausgeblendet.');
    for (const r of (d.teilregeln || []).filter(aktiv)) regeln.push('3D · ' + regelZiele(r).map(zielName).join(', '));
    return `<div class="konf-reihe"><p class="leise">Die Testauswahl wird nicht gespeichert. Für die 3D-Ansicht öffne den gespeicherten Entwurf.</p>
      ${knopf('Zur Startausführung', () => testwerte = d.start || {})}</div>
      <div class="konf-felder">${merkmale.map(c => {
        const st = e.state[c.id];
        const name = c.name + (st.hidden ? ' · ausgeblendet' : st.locked ? ' · festgelegt' : '');
        return wertfeld(c, name, e.values[c.id], x => testwerte = { ...e.values, [c.id]: x });
      }).join('')}</div>
      ${befundeHtml(probleme)}<h4>Geltende Regeln</h4>${regeln.map(t => `<p>${esc(t)}</p>`).join('') || '<p class="leise">Keine zutreffende Regel.</p>'}
      ${e.adjustments.map(a => `<p>${esc(charById(d, a.c).name)} angepasst · ${esc(a.reason)}</p>`).join('')}`;
  }
  // Ganzen Editor neu zeichnen (Reiter, Inhalt, Status)
  function zeichnen() {
    aktionen = [];
    const nav = $('.segmente', fenster);
    nav.innerHTML = Object.entries(tabs).map(([k, t]) => `<button data-tab="${k}" aria-pressed="${tab === k}">${esc(t)}</button>`).join('');
    inhalt.innerHTML = tab === 'merkmale' ? details() : tab === 'test' ? testen() : liste();
    for (const el of $$('details', inhalt)) el.ontoggle = () => { if (el.isConnected) aktionen[el.dataset.aktion](el); };
    status();
  }
  $('.segmente', fenster).onclick = e => {
    const k = e.target.closest('button')?.dataset.tab;
    if (!k || busy) return;
    tab = k; meldung.textContent = ''; inhalt.scrollTop = 0;
    if (tab === 'test') testwerte = d.start || {};
    zeichnen(); $(`[data-tab="${k}"]`, fenster).focus();
  };
  zeichnen();
}
