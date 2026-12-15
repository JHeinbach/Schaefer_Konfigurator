/* Admin – Konfigurationsdetails eines Produkts.
   Inhalt: Version und Entwurf, gemeinsame Eingabefelder, Wenn/Dann, Merkmale, 3D-Teile, Testauswahl.
   Immer die originale produkt.json bearbeiten, damit auch eigene Paketfelder und Artikeldaten erhalten bleiben. */
import { $, $$, esc, api, dialog, frage, toast, befundeHtml } from './hilfen.js';
import { icon } from './symbole.js';
import { charById, defaultOf, describeCond, describeRule, evaluate, condsHold } from '/gemeinsam/engine.js';
import { achsen, farbmerkmal, materialien, regelnPruefen, wirkungen } from '/gemeinsam/regeln.js';
import { surfaceOptions } from '/gemeinsam/farben.js';
import { ARTEN, endung, produktErgaenzen } from '/gemeinsam/paket.js';

const art = c => c.type || 'choice';
const paare = liste => liste.map(x => [x.id, x.name || x.id]);
const optionen = (liste, wert) => liste.map(([id, name]) =>
  `<option value="${esc(id)}" ${String(id) === String(wert) ? 'selected' : ''}>${esc(name)}</option>`).join('');
const ops = { in: 'ist', notIn: 'ist nicht', filled: 'ist ausgefüllt', min: 'mindestens', max: 'höchstens', bereich: 'zwischen',
  only: 'nur erlauben', not: 'ausschließen', set: 'festlegen', hide: 'ausblenden' };
const operator = x => x.min !== undefined && x.max !== undefined ? 'bereich' : Object.keys(ops).find(k => Object.hasOwn(x, k));
const erlaubte = (c, dann) => {
  if (art(c) === 'quantity') return dann ? ['min', 'max', 'bereich', 'set', 'hide'] : ['min', 'max', 'bereich', 'in', 'notIn', 'filled'];
  if (art(c) === 'text') return dann ? ['hide'] : ['filled', 'in', 'notIn'];
  if (dann) return ['only', 'not', 'set', 'hide'];
  return c.values.every(v => Number.isFinite(Number(v.id))) ? ['in', 'notIn', 'min', 'max', 'bereich'] : ['in', 'notIn'];
};
function neu(c, dann, op = erlaubte(c, dann)[0]) {
  const x = { c: c.id };
  if (op === 'bereich') return { ...x, min: c.min ?? 0, max: c.max ?? 1 };
  if (op === 'min' || op === 'max') x[op] = c[op] ?? 0;
  else if (op === 'hide' || op === 'filled') x[op] = true;
  else if (op === 'set') x.set = defaultOf(c);
  else x[op] = [];
  return x;
}

export async function konfigurationOeffnen(p, fertig, teil) {
  const basis = '/produkte/' + p.id, v = teil?.v || await api(basis + '/teile');
  const antwort = await fetch(v.basis + 'produkt.json');
  if (!antwort.ok) throw new Error('Die Produktdaten konnten nicht geladen werden.');
  const d = await antwort.json(), alt = JSON.stringify(d);
  const merkmale = d.characteristics, modelle = v.dateien.filter(f => f.baum && !d.raeume?.some(r => r.datei === f.pfad));
  const bilder = v.dateien.filter(x => ARTEN[endung(x.pfad)] === 'bild').map(x => [x.pfad, x.pfad]);
  const ziele = modelle.flatMap(f => [{ pfad: f.pfad, nr: null }, ...f.baum.map(n => ({ pfad: f.pfad, nr: n.nr, name: n.name }))]);
  const zielName = z => z.nr === null ? z.pfad + ' · alle Teile' : z.name + ' · ' + z.pfad + ' · #' + z.nr;
  const gleich = (a, b) => a.pfad === b.pfad && a.nr === b.nr;
  const tabs = { rules: 'Regeln', merkmale: 'Merkmale & Start', teilregeln: 'Teileregeln', test: 'Auswahl testen' };
  let tab = teil ? 'teilregeln' : 'rules', ziel = teil ? ziele.find(z => gleich(z, teil)) : null;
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
  async function schliessen() {
    if (!busy && (!geaendert() || await frage('Änderungen verwerfen?', 'Die Konfiguration wurde noch nicht gespeichert.', 'Verwerfen', true))) fenster.close();
  }
  fenster.oncancel = e => { e.preventDefault(); schliessen(); };
  $('[data-schliessen]', fenster).onclick = schliessen;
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
  function bedienen(e) {
    const el = e.target.closest('[data-aktion]');
    if (!el || busy) return;
    const direkt = el.matches('input:not([type=checkbox]), textarea');
    if (direkt && tab === 'test' && e.type === 'change') { zeichnen(); return; }
    if (e.type !== (direkt ? 'input' : el.matches('button') ? 'click' : 'change')) return;
    const nr = el.dataset.aktion;
    meldung.textContent = '';
    aktionen[nr](el);
    if (direkt) status();
    else {
      zeichnen();
      $(`[data-aktion="${nr}"]`, inhalt)?.focus({ preventScroll: true });
    }
  }
  inhalt.onclick = inhalt.onchange = inhalt.oninput = bedienen;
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
  function bedingungen(r, key = 'when') {
    const l = r[key] || [];
    return `<div class="konf-block">${l.map((_, i) => zeile(l, i, false)).join('') || '<span class="leise">Gilt immer</span>'}
      ${knopf('+ Bedingung', () => (r[key] ||= []).push(neu(merkmale[0])))}</div>`;
  }
  function regelFuss(r, l, i) {
    return `<div class="konf-reihe">${haken('Regel aktiv', r.enabled !== false, an => r.enabled = an)}${reihenfolge(l, i)}
      ${knopf('Regel löschen', () => { l.splice(i, 1); offen.delete(r); }, 'btn gefahr')}</div>`;
  }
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
  function details() {
    return karte(d, 'Produkt und Schritte', d.name, () =>
      `<div class="konf-felder">${text('Produktname', d, 'name')}${text('Kategorie', d, 'category')}${text('Kurztext', d, 'tagline')}</div>
       ${(d.groups || []).map((g, i) => `<div class="konf-reihe">${text('Schritt ' + (i + 1), g, 'name')}${reihenfolge(d.groups, i)}</div>`).join('')}`) +
      merkmale.map((c, i) => karte(c, c.name, [d.groups?.find(g => g.id === c.group)?.name, c.id].filter(Boolean).join(' · '), () => merkmalFelder(c, i))).join('') +
      (d.startseite || []).map(beispiel).join('');
  }

  /* Teile – Regeln für alle Instanzen des gewählten Knotens, auf Wunsch nur eine Materialrolle. */
  const auswahlZiel = (titel, z, fn, filter = false) => wahl(titel, z ? ziele.findIndex(x => gleich(x, z)) : -1,
    [...(filter ? [[-1, 'Alle Teile']] : []), ...ziele.map((x, i) => [i, zielName(x)])], i => fn(ziele[i]));
  function oberflaeche(r) {
    const o = r.oberflaeche, farben = paare(merkmale.filter(farbmerkmal));
    const stoffe = materialien(modelle.find(f => f.pfad === r.pfad), r.nr);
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
  function teilregel(r, i) {
    const wenn = (r.when || []).map(c => describeCond(d, c)).join(' und ');
    const aenderungen = Object.entries(achsen).filter(([k]) => r[k]).map(([k, a]) => a.titel + ' ' + r[k].join(' / ') + ' ' + a.einheit);
    const o = r.oberflaeche;
    if (o) aenderungen.push(o.wert || o.bild || charById(d, o.merkmal)?.name);
    const achsfelder = () => Object.entries(achsen).map(([k, a]) =>
      `<div class="konf-achsen">${haken(a.titel + ' (' + a.einheit + ')', !!r[k], an => { if (an) r[k] = Array(3).fill(a.start); else delete r[k]; })}
       ${r[k] ? ['X', 'Y', 'Z'].map((ax, j) => feld(ax, r[k][j], x => r[k][j] = x, 'number', `min="${a.min}" max="${a.max}" step="any" required`)).join('') : ''}</div>`).join('');
    return karte(r, (r.name || r.pfad) + ' · ' + (wenn || 'Immer'), aenderungen.join(' · ') || 'Änderung wählen',
      () => auswahlZiel('Modell und Teil', r, z => {
        if (r.oberflaeche) delete r.oberflaeche.material;
        delete r.name; Object.assign(r, z);
      }) + bedingungen(r) + `<h4>Größe und Anordnung</h4>
        <p class="leise">X nach rechts, Y nach oben, Z nach vorn. Skalierung und Drehung um die Mitte des eingebauten Teils.</p>
        ${achsfelder()}${oberflaeche(r)}${regelFuss(r, d.teilregeln, i)}`);
  }
  function betrifft(r) {
    if (!ziel) return true;
    if (ziel.pfad !== r.pfad) return false;
    if (r.nr === null || ziel.nr === null) return true;
    const baum = modelle.find(f => f.pfad === ziel.pfad).baum;
    for (let nr = ziel.nr; nr != null; nr = baum.find(x => x.nr === nr)?.eltern) if (nr === r.nr) return true;
    return false;
  }
  function hinzufuegen() {
    const r = tab === 'rules' ? { when: [neu(merkmale[0], false)], then: neu(merkmale[1] || merkmale[0], true), message: '' }
      : { ...(ziel || ziele[0]), when: [] };
    (d[tab] ||= []).push(r); offen.add(r);
    requestAnimationFrame(() => $$('.konf-karte', inhalt).at(-1)?.scrollIntoView({ block: 'nearest' }));
  }
  function liste() {
    const teile = tab === 'teilregeln';
    if (teile && !ziele.length) return '<p class="leise">Dieses Produkt hat keine 3D-Modelle im Paket.</p>';
    const liste = (d[tab] || []).map((r, i) => teile ? (betrifft(r) ? teilregel(r, i) : '') : regel(r, i)).join('');
    const filter = teile ? `<div class="konf-reihe">${auswahlZiel('Regeln für', ziel, z => ziel = z, true)}</div>` : '';
    const info = teile ? 'Der Aufbaucode gibt die Grundform vor. Danach wirken alle passenden Regeln der Reihe nach, auch die für das Modell und die Baugruppe.' :
      'Alle Bedingungen einer Regel müssen zutreffen. Die Begründung erklärt Kunden, warum sich ihre Auswahl ändert.';
    return filter + `<div class="konf-reihe"><p class="leise">${info}</p>${knopf('+ Regel hinzufügen', hinzufuegen, 'btn primaer')}</div>` +
      (liste || '<p class="leer">Noch keine Regeln für diese Auswahl.</p>');
  }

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
    for (const r of (d.teilregeln || []).filter(aktiv)) regeln.push('3D · ' + zielName(r));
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
