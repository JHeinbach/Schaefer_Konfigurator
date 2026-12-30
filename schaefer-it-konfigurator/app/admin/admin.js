/* =====================================================================
   Admin-Bereich
   ---------------------------------------------------------------------
   Inhalt
     1. Anmelden, Einladung einlösen (#einladung=…)
     2. Produkte: hochladen (paket.js), Entwurf ansehen, veröffentlichen, ausblenden, Reihenfolge, Versionen, Konfiguration und Teile bearbeiten
     3. Anfragen: Liste, Einzelansicht (#anfragen/Nummer) mit Kunde, Ausführungen, Sprung in den Konfigurator, Status, Notiz, Verlauf
     4. Team und Einstellungen: Geschäftsbereiche, E-Mail-Versand, Entwicklerpasswort, Konten mit Zugriff (Rolle), Zwei-Faktor, Protokoll
     5. Seitenwechsel per #produkte / #anfragen / #team je nach Rechten des Kontos, Ordner auf die Seite ziehen, Start
   Alle Aufrufe gehen über api() aus hilfen.js an /api/admin/…
   ===================================================================== */
// Geladen von app/admin.html (<script type="module">). Nebenwirkungen: DOM, Netz (/api/admin/…), localStorage „admin-ansicht“ (hell/dunkel), sessionStorage (Tab-Schlüssel, hilfen.js).
import { $, $$, esc, api, toast, dialog, frage, datum, meldeFehler, arbeitet, schluessel, schluesselSetzen, herunterladen } from './hilfen.js';
import { paketDialog, einsammeln, ausEintraegen, alsZip } from './paket.js';

import { konfigurationOeffnen } from './konfiguration.js';
import { teileOeffnen } from './teile.js';
import { icon } from './symbole.js';

const modus = $('#modus');
modus.innerHTML = icon('licht');
// Hell- oder Dunkelansicht des Admin-Bereichs (gemerkt unter admin-ansicht)
function design(hell) {
  document.documentElement.classList.toggle('hell', hell);
  modus.setAttribute('aria-pressed', hell);
}
try { design(localStorage.getItem('admin-ansicht') === 'hell'); } catch { design(false); }
modus.onclick = () => {
  const hell = !document.documentElement.classList.contains('hell');
  design(hell);
  try { localStorage.setItem('admin-ansicht', hell ? 'hell' : 'dunkel'); } catch { /* privates Fenster */ }
};
$$('#kopf nav a').forEach((a, i) => a.insertAdjacentHTML('afterbegin', icon(['box','mail','team'][i])));
const ort = $('#seite'); let ich = null;

/* ---------- 1. Anmelden ---------- */
// Anmeldekarte mittig ohne Kopfleiste; formular() sperrt den Knopf während des Sendens und zeigt Fehler im Formular
const karte = html => { $('#kopf').hidden = true; ort.className = 'mitte'; ort.innerHTML = `<form class="anmelden"><img class="logo-farbig" src="/app/bilder/schaefer-werke-logo.png" alt="SCHÄFER Werke" width="983" height="195"><img class="logo-weiss" src="/app/bilder/schaefer-werke-logo-weiss.png" alt="" aria-hidden="true" width="983" height="195">${html}<p class="formfehler" role="alert" hidden></p></form>`; return $('form', ort); };
// Formular absenden: Knopf sperren, fn(Daten) ausführen, Fehler im Formular zeigen
function formular(f, fn, fokus = true) { f.addEventListener('submit', async e => { e.preventDefault(); const b = $('[type=submit]', f), x = $('.formfehler', f); b.disabled = true; x.hidden = true; try { await fn(Object.fromEntries(new FormData(f))); } catch (err) { x.textContent = [err.message, err.hinweis].filter(Boolean).join(' '); x.hidden = false; } finally { b.disabled = false; } }); if (fokus) $('input', f)?.focus(); }
// Anmeldeformular (E-Mail, Passwort, bei Bedarf Zwei-Faktor-Code)
function anmelden() {
  const f = karte('<h1>Admin-Bereich</h1><label class="feld">E-Mail <input name="email" type="email" autocomplete="username" required></label><label class="feld">Passwort <input name="passwort" type="password" autocomplete="current-password" required></label><label class="feld" id="zwei" hidden>Code aus der App <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7"><small class="leise">Danach fragt dieses Gerät 7 Tage nicht mehr.</small></label><button class="btn voll" type="submit">Anmelden</button>');
  formular(f, async d => { const r = await api('/anmelden', { methode: 'POST', daten: d }); if (r.zweiterSchritt) { $('#zwei').hidden = false; $('#zwei input').focus(); return; } schluesselSetzen(r.schluessel); ich = r.konto; zeigen(); });
}
/** Zwei-Faktor ist für jedes Konto Pflicht: Ohne sie zeigt der Admin-Bereich nur diese Einrichtung */
async function zweiFaktorPflicht() {
  const r = await api('/zweifaktor', { methode: 'POST' });
  const f = karte(`<h1>Zwei-Faktor einrichten</h1><p>Für den Admin-Bereich ist sie Pflicht. QR-Code mit einer Authenticator-App scannen und den angezeigten Code eingeben.</p><div class="qr">${r.qr}</div><p class="leise">Ohne Kamera: <code>${esc(r.geheimnis)}</code></p><label class="feld">Code <input name="code" inputmode="numeric" autocomplete="one-time-code" required></label><button class="btn voll" type="submit">Einschalten</button>`);
  formular(f, async d => { await api('/zweifaktor', { methode: 'PUT', daten: { code: d.code } }); ich.zweiFaktor = true; toast('Zwei-Faktor ist an'); zeigen(); });
}
// Einladungslink einlösen: Konto einrichten (beim ersten Konto mit Name und E-Mail), danach angemeldet
async function einladung(token) {
  let e; try { e = await api('/einladung/' + encodeURIComponent(token)); } catch (x) { history.replaceState(null, '', '/admin'); anmelden(); meldeFehler(x); return; }
  const f = karte(`<h1>${e.erster ? 'Erstes Konto einrichten' : 'Konto einrichten'}</h1>${e.erster ? '<label class="feld">Name <input name="name" autocomplete="name" required></label><label class="feld">E-Mail <input name="email" type="email" autocomplete="username" required></label>' : `<p>${esc(e.name)}<br>${esc(e.email)}</p><input name="email" type="hidden" value="${esc(e.email)}">`}<label class="feld">Passwort (mindestens 12 Zeichen) <input name="passwort" type="password" autocomplete="new-password" minlength="12" required></label><label class="feld">Passwort wiederholen <input name="nochmal" type="password" autocomplete="new-password" required></label><button class="btn voll" type="submit">Konto anlegen</button>`);
  formular(f, async d => { if (d.passwort !== d.nochmal) throw new Error('Die beiden Passwörter sind verschieden.'); const r = await api('/einladung', { methode: 'POST', daten: { token, ...d } }); schluesselSetzen(r.schluessel); ich = r.konto; history.replaceState(null, '', '/admin'); zeigen(); });
}

/* ---------- 2. Produkte ---------- */
// Kurzer Auftrag zum Einfügen in die KI, zusammen mit der heruntergeladenen Anleitung und den Unterlagen
const AUFTRAG = `Baue nach der beiliegenden Anleitung (SCHAEFER-Produktordner-Anleitung.md) einen Produktordner für den SCHÄFER Konfigurator.
Unterlagen: [3D-Modell, Fotos, Katalogseiten]
Wählbar sein soll: [z. B. Breiten, Farben, Türen, Ausstattung, Zubehör]
Stelle offene Fragen gesammelt in einer Nachricht. Gib am Ende den Ordner als ZIP ab und schreib in zwei Sätzen, was wählbar ist und was du angenommen hast.`;
// Gemeinsame Suche und Statusfilter für Produkte und Anfragen.
// gruppen: [[Name, Prüffunktion]]; je Gruppe wird die Anzahl angezeigt
function filterleiste(l, gruppen, platzhalter) {
  return `<div class="filterleiste"><label class="suche">${icon('suche')}<input type="search" placeholder="${platzhalter}" aria-label="${platzhalter}"></label>
    <div class="segmente">${gruppen.map(([name, test], i) => `<button type="button" aria-pressed="${i === 0}" data-filter="${i}">${name} <small>${l.filter(test).length}</small></button>`).join('')}</div></div>`;
}
// Zeilen nach Gruppe und Suchtext ausblenden; Ziehen zum Sortieren nur ohne Filter
function filtern(l, gruppen, zeilen, index) {
  const feld = $('.filterleiste input', ort), knoepfe = $$('[data-filter]', ort);
  let wert = 0;
  // Filter anwenden: Gruppe und Suchtext
  function anwenden() {
    const q = feld.value.trim().toLowerCase();
    for (const [i, b] of knoepfe.entries()) b.setAttribute('aria-pressed', i === wert);
    let anzahl = 0;
    for (const [i, z] of zeilen.entries()) {
      z.hidden = !gruppen[wert][1](l[i]) || !index(l[i]).toLowerCase().includes(q);
      if (!z.hidden) anzahl++;
      const griff = $('.griff', z);
      if (griff) griff.draggable = wert === 0 && !q;
    }
    $('#keinTreffer').hidden = anzahl > 0;
  }
  feld.oninput = anwenden;
  knoepfe.forEach((b, i) => b.onclick = () => { wert = i; anwenden(); });
}

// Seite „Produkte“: Liste mit Status (Online, Entwurf, Ausgeblendet), Hochladen, KI-Anleitung, Reihenfolge per Ziehen
async function produkte() {
  const { produkte: l } = await api('/produkte');
  if (!ich || seite() !== 'produkte') return;
  const gruppen = [['Alle', () => true], ['Online', p => p.sichtbar && p.live], ['Entwürfe', p => p.neueste !== p.live], ['Ausgeblendet', p => !p.sichtbar && p.live]];
  ort.innerHTML = `<div class="titelzeile"><h1>Produkte</h1><button class="btn voll" type="button" id="neu">${icon('hoch')}Produkt hochladen</button></div>
    ${l.length ? filterleiste(l, gruppen, 'Produkte suchen') : ''}
    <ul class="produkte">${l.map(p => {
      const entwurf = p.neueste !== p.live, v = p.versionen[0];
      return `<li data-id="${esc(p.id)}"><span class="griff" draggable="true" title="Ziehen, um die Reihenfolge zu ändern" aria-hidden="true">⠿</span>
      <span class="pbild">${p.bild ? `<img src="${esc(p.bild)}" draggable="false" alt="">` : icon('box')}</span>
      <div class="ptext"><span class="marken">${p.live && p.sichtbar ? `<i class="gut">Online · V${p.live}</i>` : p.live ? '<i>Ausgeblendet</i>' : ''}${entwurf ? `<i class="warten">Entwurf · V${p.neueste}</i>` : ''}</span>
        <b>${esc(p.name)}</b><span class="leise"><a href="/${esc(p.adresse)}${p.sichtbar && p.live ? '' : '?entwurf=1'}" target="_blank" rel="noopener">/${esc(p.adresse)} ${icon('aus')}</a> · ${v.dateien} Dateien</span></div>
      <div class="ptun"><button class="btn primaer" type="button" data-konfiguration>${icon('optionen')}Konfiguration</button>
        <button class="btn" type="button" data-teile>${icon('teile')}Teile &amp; Dateien</button>
        <button class="btn" type="button" data-mehr>${icon('zeit')}Verwalten</button></div>
      ${entwurf ? `<div class="freigabe"><span><b>V${v.version}</b> · ${esc(v.notiz || datum(v.am))}</span>
        <a class="btn" href="/${esc(p.adresse)}?entwurf=1" target="_blank" rel="noopener">Entwurf ansehen ${icon('aus')}</a>
        <button class="btn voll" type="button" data-live="${p.neueste}">Veröffentlichen</button></div>` : ''}</li>`;
    }).join('')}</ul>
    ${l.length ? '<p class="leer" id="keinTreffer" hidden>Keine passenden Produkte.</p>' : '<p class="leer">Noch kein Produkt. Lade den ersten Produktordner hoch.</p>'}
    <details class="ki"><summary>Neues Produkt mit KI vorbereiten ${icon('unten')}</summary>
      <p class="leise">Gib deiner KI die Anleitung, den kopierten Auftrag und deine Produktunterlagen. Lade anschließend den fertigen Produktordner oder die ZIP-Datei hoch.</p>
      <div class="knoepfe links"><button class="btn" type="button" id="anleitung">${icon('laden')}Anleitung herunterladen</button><button class="btn" type="button" id="auftrag">Auftrag kopieren</button></div></details>`;
  if (l.length) filtern(l, gruppen, $$('.produkte li', ort), p => [p.name, p.id, p.adresse, p.kategorie].join(' '));
  $('#neu').onclick = () => paketDialog({ fertig: zeigen });
  $('#anleitung').onclick = e => arbeitet(e.currentTarget, () => herunterladen('/ki-anleitung'));
  $('#auftrag').onclick = () => navigator.clipboard.writeText(AUFTRAG).then(() => toast('Auftrag kopiert'), () => toast('Kopieren ging nicht.', true));
  $('.produkte', ort).onclick = async e => {
    const li = e.target.closest('li'), b = e.target.closest('button');
    if (!li || !b) return;
    const p = l.find(x => x.id === li.dataset.id);
    if (b.dataset.live) arbeitet(b, () => freigeben(p, p.neueste));
    else if (b.hasAttribute('data-konfiguration')) arbeitet(b, () => konfigurationOeffnen(p, zeigen));
    else if (b.hasAttribute('data-teile')) arbeitet(b, () => teileOeffnen(p, zeigen));
    else verwalten(p);
  };
  // Reihenfolge per Ziehen am Griff
  const ul = $('.produkte', ort); let zieht = null;
  ul.addEventListener('dragstart', e => { if (!e.target.matches('.griff[draggable=true]')) { e.preventDefault(); return; } zieht = e.target.closest('li'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', zieht.dataset.id); zieht.classList.add('zieht'); });
  ul.addEventListener('dragover', e => { if (!zieht) return; e.preventDefault(); const ziel = e.target.closest('li'); if (ziel && ziel !== zieht) { const r = ziel.getBoundingClientRect(); ziel[e.clientY > r.top + r.height / 2 ? 'after' : 'before'](zieht); } });
  ul.addEventListener('dragend', () => { if (!zieht) return; zieht.classList.remove('zieht'); zieht = null; api('/reihenfolge', { methode: 'POST', daten: { ids: $$('li', ul).map(x => x.dataset.id) } }).then(() => toast('Reihenfolge gespeichert'), meldeFehler); });
}
// Version veröffentlichen nach Rückfrage; Nebenwirkung: Netz, Liste neu
async function freigeben(p, version, fenster) {
  if (!await frage('Version ' + version + ' veröffentlichen?', '„' + p.name + '“ wird in dieser Version für alle Besucher sichtbar.', 'Veröffentlichen')) return;
  await api('/produkte/' + p.id + '/veroeffentlichen', { methode: 'POST', daten: { version } });
  fenster?.close(); toast('Version ' + version + ' ist online'); zeigen();
}
// Dialog „Verwalten“: Versionen, Veröffentlichen, Ausblenden, Löschen, ZIP herunterladen
function verwalten(p) {
  const d = dialog(`<div class="pk-kopf"><h2>${esc(p.name)}</h2><button class="zu" type="button" data-zu aria-label="Schließen">×</button></div>
    <div class="knoepfe links"><button class="btn" type="button" data-t="konfiguration">Konfiguration</button><button class="btn" type="button" data-t="dateien">Teile &amp; Dateien</button><button class="btn" type="button" data-t="zip">Aktuelle ZIP laden</button>${p.live ? `<button class="btn" type="button" data-t="sichtbar">${p.sichtbar ? 'Ausblenden' : 'Einblenden'}</button>` : ''}<button class="btn gefahr" type="button" data-t="weg">Löschen</button></div>
    <h3>Versionen</h3><ul class="versionen">${p.versionen.map(v => `<li><div><b>Version ${v.version}</b>${v.version === p.live ? (p.sichtbar ? '<i class="gut">Online</i>' : '<i>Ausgeblendet</i>') : v.version === p.neueste ? '<i class="warten">Entwurf</i>' : ''}<span>${datum(v.am)} · ${esc(v.von)} · ${v.dateien} Dateien, ${v.mb.toLocaleString('de-DE')} MB${v.notiz ? `<br>${esc(v.notiz)}` : ''}</span></div><button class="btn" data-zip="${v.version}" aria-label="Version ${v.version} herunterladen">ZIP</button>${v.version === p.live ? '' : `<button class="btn" type="button" data-v="${v.version}">Veröffentlichen</button>`}</li>`).join('')}</ul>`, 'breit');
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v) arbeitet(b, () => freigeben(p, Number(b.dataset.v), d));
    if (b.dataset.zip) arbeitet(b, () => alsZip(p, Number(b.dataset.zip)));
    if (b.dataset.t === 'sichtbar') arbeitet(b, async () => { await api(`/produkte/${p.id}/sichtbar`, { methode: 'POST', daten: { an: !p.sichtbar } }); d.close(); zeigen(); });
    if (b.dataset.t === 'weg') arbeitet(b, async () => { if (!(await frage('Produkt löschen?', `„${p.name}“ verschwindet mit allen Versionen und SCHÄFER-Codes. Anfragen bleiben erhalten.`, 'Löschen', true))) return; await api(`/produkte/${p.id}`, { methode: 'DELETE' }); d.close(); toast('Produkt gelöscht'); zeigen(); });
    if (b.dataset.t === 'zip') arbeitet(b, () => alsZip(p));
    if (b.dataset.t === 'konfiguration') { d.close(); konfigurationOeffnen(p, zeigen).catch(meldeFehler); }
    if (b.dataset.t === 'dateien') { d.close(); teileOeffnen(p, zeigen).catch(meldeFehler); }
  });
}
/* ---------- 3. Anfragen ---------- */
const STATUS = { neu: 'Neu', in_arbeit: 'In Arbeit', erledigt: 'Erledigt' };
// Seite „Anfragen“: Tabelle mit Filter nach Status, CSV-Export; #anfragen/Nummer öffnet die Einzelansicht
const statusMarke = s => `<i class="${s === 'neu' ? 'warten' : s === 'erledigt' ? 'gut' : ''}">${STATUS[s]}</i>`;
const nrAusAdresse = () => decodeURIComponent(location.hash.split('/')[1] || '');
let reihe = [];   // Reihenfolge der zuletzt gezeigten Liste, für das Blättern in der Einzelansicht
async function anfragen() {
  const nr = nrAusAdresse(); if (nr) return anfrageSeite(nr);
  const { anfragen: l } = await api('/anfragen');
  if (!ich || seite() !== 'anfragen' || nrAusAdresse()) return;
  const gruppen = [['Alle', () => true], ...Object.entries(STATUS).map(([k, t]) => [t, a => a.status === k])];
  ort.innerHTML = `<div class="titelzeile"><h1>Anfragen</h1>${l.length ? `<button class="btn" type="button" id="tabelle">${icon('laden')}Tabelle laden</button>` : ''}</div>
    ${l.length ? `${filterleiste(l, gruppen, 'Nummer, Kunde oder Produkt')}
    <div class="tabelle"><table><thead><tr><th>Nummer</th><th>Eingang</th><th>Kunde</th><th>Ausführungen</th><th>Status</th></tr></thead>
    <tbody>${l.map(a => `<tr data-nr="${esc(a.nr)}"><td><a class="link" href="#anfragen/${encodeURIComponent(a.nr)}">${esc(a.nr)}</a></td><td>${datum(a.eingang)}</td><td><b>${esc(a.kontakt.unternehmen || a.kontakt.name)}</b>${a.kontakt.unternehmen ? `<small>${esc(a.kontakt.name)}</small>` : ''}${a.kontakt.ort ? `<small>${esc(a.kontakt.plz)} ${esc(a.kontakt.ort)}</small>` : ''}</td><td>${a.positionen.map(p => `${p.menge} × ${esc(p.titel)}`).join('<br>')}<small>${esc([...new Set(a.positionen.map(p => p.bereich).filter(Boolean))].join(' · '))}</small></td><td>${statusMarke(a.status)}</td></tr>`).join('')}</tbody></table>
    <p class="leer" id="keinTreffer" hidden>Keine passenden Anfragen.</p></div>` : '<p class="leer">Noch keine Anfragen.</p>'}`;
  if ($('#tabelle', ort)) $('#tabelle', ort).onclick = e => arbeitet(e.currentTarget, () => herunterladen('/anfragen/tabelle'));
  if (l.length) filtern(l, gruppen, $$('tbody tr', ort), a => [a.nr, a.kontakt.unternehmen, a.kontakt.name, a.kontakt.email, a.kontakt.ort, ...a.positionen.flatMap(p => [p.titel, p.code, p.bereich])].join(' '));
  $('tbody', ort)?.addEventListener('click', e => {
    const tr = e.target.closest('tr'); if (!tr) return;
    reihe = $$('tbody tr:not([hidden])', ort).map(z => z.dataset.nr);
    if (!e.target.closest('a')) location.hash = 'anfragen/' + encodeURIComponent(tr.dataset.nr);
  });
}
/** Einzelansicht: links die Ausführungen (Bild oder Knopf öffnet sie im Konfigurator), rechts Kunde, Bearbeitung und Verlauf */
async function anfrageSeite(nr) {
  const { anfrage: a } = await api('/anfragen/' + encodeURIComponent(nr)), k = a.kontakt;
  if (!ich || seite() !== 'anfragen' || nrAusAdresse() !== nr) return;
  const stueck = a.positionen.reduce((n, p) => n + p.menge, 0), i = reihe.indexOf(nr), vor = i > 0 ? reihe[i - 1] : '', nach = i >= 0 ? reihe[i + 1] || '' : '';
  const blaettern = (ziel, symbol, text) => ziel ? `<a class="btn rund" href="#anfragen/${encodeURIComponent(ziel)}" title="${text}" aria-label="${text}">${icon(symbol)}</a>` : '';
  const mail = `mailto:${esc(k.email)}?subject=${encodeURIComponent(`Ihre Anfrage ${a.nr}`)}`;
  // Eigener Tab ohne Verbindung zurück (noopener): so kopiert der Browser den Admin-Schlüssel nicht in den Tab mit dem Produktcode
  const offen = p => p.konfigurator ? `href="${esc(p.konfigurator)}" target="_blank" rel="noopener"` : '';
  ort.innerHTML = `<a class="zurueck" href="#anfragen">${icon('links')}Alle Anfragen</a>
    <div class="titelzeile"><div><h1>Anfrage ${esc(a.nr)} ${statusMarke(a.status)}</h1><p class="leise">${datum(a.eingang)} · ${a.positionen.length} ${a.positionen.length === 1 ? 'Ausführung' : 'Ausführungen'}, ${stueck} Stück</p></div>
      <div class="knoepfe">${blaettern(vor, 'links', 'Vorherige Anfrage')}${blaettern(nach, 'rechts', 'Nächste Anfrage')}<a class="btn voll" href="${mail}">${icon('mail')}Antworten</a></div></div>
    <div class="anfrage">
      <div class="positionen">${a.positionen.map((p, n) => `<article class="pos">
        <${p.konfigurator ? 'a' : 'span'} class="pos-bild" ${offen(p)}>${p.bild ? `<img src="${esc(p.bild)}" alt="">` : icon('box')}${p.konfigurator ? `<span>${icon('aus')}Im Konfigurator öffnen</span>` : ''}</${p.konfigurator ? 'a' : 'span'}>
        <div class="pos-text"><span class="marken">${p.bereichName ? `<i>${esc(p.bereichName)}</i>` : ''}${a.positionen.length > 1 ? `<i>${esc(a.nr)}-${n + 1}</i>` : ''}</span>
          <h2>${p.menge} × ${esc(p.titel)}</h2>
          <p class="leise">${esc(p.name)}${p.typ ? ` · ${esc(p.typ)}` : ''}</p>
          <p class="code"><span>${p.katalog ? 'Artikelnummer' : 'SCHÄFER-Code'}</span><code>${esc(p.code)}</code><button class="link" type="button" data-kopie="${esc(p.code)}">Kopieren</button></p>
          <dl class="merkmale">${p.merkmale.filter(m => m.valueName !== '' && m.valueName != null).map(m => `<div><dt>${esc(m.name)}</dt><dd>${esc(m.valueName)}</dd></div>`).join('')}</dl>
          ${p.hinweis ? `<p class="zitat">${esc(p.hinweis)}</p>` : ''}
          ${p.stueckliste?.length ? `<details class="stueckliste"><summary>Stückliste · ${p.stueckliste.length} ${p.stueckliste.length === 1 ? 'Teil' : 'Teile'} ${icon('unten')}</summary><table><thead><tr><th>Menge</th><th>Material</th><th>Bezeichnung</th></tr></thead><tbody>${p.stueckliste.map(l => `<tr><td>${l.menge}</td><td><code>${esc(l.sap || l.shop || '–')}</code></td><td>${esc(l.text)}</td></tr>`).join('')}</tbody></table></details>` : ''}
          <div class="knoepfe links">${p.konfigurator ? `<a class="btn primaer" ${offen(p)}>${icon('aus')}Im Konfigurator öffnen</a>` : '<span class="leise">Dieses Produkt gibt es nicht mehr.</span>'}<button class="btn" type="button" data-pdf="${n}">${icon('laden')}Angebotsunterlagen</button></div>
        </div></article>`).join('')}</div>
      <aside class="seitenleiste">
        <section class="karte"><h3>Kunde</h3><p class="kunde"><b>${esc(k.unternehmen || k.name)}</b>${k.unternehmen ? `<span>${esc(k.name)}</span>` : ''}${k.ort ? `<span>${esc(k.plz)} ${esc(k.ort)}</span>` : ''}</p>
          <p class="kontakt"><a href="${mail}">${esc(k.email)}</a>${k.telefon ? `<a href="tel:${esc(k.telefon.replace(/[^\d+]/g, ''))}">${esc(k.telefon)}</a>` : ''}</p>
          ${a.kommentar ? `<p class="zitat">${esc(a.kommentar)}</p>` : ''}
          ${a.mail_kunde === false ? '<p class="hinweis">Die Bestätigung an den Kunden wurde nicht versendet.</p>' : ''}</section>
        <section class="karte"><h3>Bearbeitung</h3><div class="segmente" id="st">${Object.entries(STATUS).map(([v, t]) => `<button type="button" data-status="${v}" aria-pressed="${v === a.status}">${t}</button>`).join('')}</div>
          <label class="feld">Interne Notiz <textarea id="no" rows="4" maxlength="4000" placeholder="Nur im Admin-Bereich sichtbar">${esc(a.notiz)}</textarea></label><div class="knoepfe"><button class="btn" type="button" id="sp" disabled>Notiz speichern</button></div></section>
        <section class="karte"><h3>Verlauf</h3><ul class="verlauf">${a.verlauf.map(v => `<li><b>${esc(v.was)}</b><span>${datum(v.am)} · ${esc(v.wer)}</span></li>`).join('')}<li><b>Eingegangen</b><span>${datum(a.eingang)}</span></li></ul></section>
      </aside>
    </div>`;
  const speichern = daten => api('/anfragen/' + encodeURIComponent(nr), { methode: 'PUT', daten });
  $('#st', ort).onclick = e => { const b = e.target.closest('[data-status]'); if (b && b.getAttribute('aria-pressed') !== 'true') arbeitet(b, async () => { await speichern({ status: b.dataset.status }); toast('Status: ' + STATUS[b.dataset.status]); zeigen(); }); };
  $('#no', ort).oninput = () => { $('#sp', ort).disabled = $('#no', ort).value === a.notiz; };
  $('#sp', ort).onclick = e => arbeitet(e.target, async () => { await speichern({ notiz: $('#no', ort).value }); toast('Notiz gespeichert'); zeigen(); });
  for (const b of $$('[data-pdf]', ort)) b.onclick = () => arbeitet(b, () => herunterladen(`/anfragen/${encodeURIComponent(a.nr)}/pdf/${b.dataset.pdf}`));
  ort.onclick = e => { const b = e.target.closest('[data-kopie]'); if (b) navigator.clipboard.writeText(b.dataset.kopie).then(() => toast('Kopiert'), () => toast('Kopieren ging nicht.', true)); };
}

/* ---------- 4. Team und Einstellungen ---------- */
/** Die Kennung steht in produkt.json („bereich“) und bleibt deshalb fest, sobald der Bereich gespeichert ist */
const bereichZeile = b => `<div class="bereich"><label class="feld">Name <input name="name" value="${esc(b.name)}" placeholder="SCHÄFER …" maxlength="80" required></label><label class="feld">Anfragen an <input name="email" type="email" value="${esc(b.email)}" placeholder="vertrieb@…"></label><label class="feld">Beratung <input name="telefon" value="${esc(b.telefon)}" placeholder="+49 …" required></label><label class="feld">Kennung <input name="id" value="${esc(b.id)}" placeholder="z. B. it" pattern="[a-z0-9][a-z0-9\\-]{1,29}" ${b.id ? 'readonly' : 'required'}></label><button class="btn" type="button" data-ab aria-label="${esc(b.name || 'Bereich')} entfernen">Entfernen</button>${b.id && !b.email ? '<p class="hinweis">Ohne Empfänger stehen Anfragen an diesen Bereich nur hier im Admin-Bereich.</p>' : ''}</div>`;
let bereich = 'Geschäftsbereiche';
/* Seite „Team & Einstellungen“: Geschäftsbereiche, E-Mail-Versand (Ports 587/465/2525 wie PORTS in server/mail.js),
   Entwicklerpasswort (nur mit ZUGANG_PASSWORT), Konten und Einladungen, Protokoll (letzte 60 Einträge, server/api.js). */
/** Was ein Konto darf; die Rechte selbst prüft der Server (konten.js, ROLLEN) */
const ROLLEN = { admin: 'Alles', produkte: 'Produkte & Anfragen', anfragen: 'Nur Anfragen', planung: 'Nur IT-Planer' };
const rollenwahl = (wert, attr = '') => `<select ${attr}>${Object.entries(ROLLEN).map(([v, t]) => `<option value="${v}"${v === wert ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
const kontoText = k => `${esc(k.email)} · ${k.aktiv ? (k.zuletzt ? `zuletzt ${datum(k.zuletzt)}` : 'aktiv') : 'eingeladen'}${k.zweiFaktor ? ' · Zwei-Faktor an' : ''}`;
async function team() {
  const r = await api('/team');
  if (!ich || seite() !== 'team') return;
  if (!ich.rechte.includes('team')) {
    const k = r.team[0];
    ort.innerHTML = `<div class="titelzeile"><h1>Mein Konto</h1></div><section class="block"><ul class="versionen"><li><div><b>${esc(k.name)}</b><span>${kontoText(k)}</span></div>${k.zweiFaktor ? '' : '<button class="btn" type="button" data-2fa>Zwei-Faktor einrichten</button>'}</li></ul>
      <p class="leise">Zugriff: ${ROLLEN[ich.rolle]}. Mehr Rechte vergibt jemand mit vollem Zugriff.</p>${ich.rolle === 'planung' ? '<div class="knoepfe links"><a class="btn voll" href="/planer">IT-Planer öffnen</a></div>' : ''}</section>`;
    ort.onclick = e => { const b = e.target.closest('[data-2fa]'); if (b) arbeitet(b, zweiFaktor); };
    return;
  }
  ort.innerHTML = `<div class="titelzeile"><h1>Team &amp; Einstellungen</h1></div>
    <div class="segmente" id="einstellungen"></div><section class="block"><h2>Geschäftsbereiche</h2><p class="leise">Jedes Produkt gehört zu einem Bereich. Dorthin gehen seine Anfragen, von dort kommt die Beratungsnummer.</p>
      <form id="be"><div id="bl">${r.bereiche.map(bereichZeile).join('')}</div><p class="formfehler" role="alert" hidden></p><div class="knoepfe links"><button class="btn voll" type="submit">Speichern</button><button class="btn" type="button" id="bn">Bereich hinzufügen</button></div></form></section>
    <section class="block"><h2>E-Mail-Versand ${r.mail.bereit ? '<i class="gut">Eingerichtet</i>' : '<i class="warten">Noch nicht eingerichtet</i>'}</h2>
      ${r.mail.bereit ? '' : '<p class="leise">Login und Schlüssel stehen in Brevo unter <a href="https://app.brevo.com/settings/keys/smtp" target="_blank" rel="noopener">SMTP &amp; API</a>. Gebraucht wird der SMTP-Schlüssel, nicht der API-Schlüssel.</p>'}
      <form id="ml" autocomplete="off"><div class="raster"><label class="feld">SMTP-Login <input name="benutzer" value="${esc(r.mail.benutzer)}" placeholder="…@smtp-brevo.com" autocomplete="off" required></label><label class="feld">SMTP-Schlüssel <input name="passwort" type="password" autocomplete="new-password" placeholder="${r.mail.passwortDa ? 'gespeichert – leer lassen, um ihn zu behalten' : 'xsmtpsib-…'}"${r.mail.passwortDa ? '' : ' required'}></label>
        <label class="feld">Absendername <input name="name" value="${esc(r.mail.name)}" maxlength="80" required></label><label class="feld">Absenderadresse <input name="adresse" type="email" value="${esc(/localhost$/.test(r.mail.adresse) ? '' : r.mail.adresse)}" required></label>
        <label class="feld">Server <input name="host" value="${esc(r.mail.host || 'smtp-relay.brevo.com')}" required></label><label class="feld">Port <select name="port">${[587, 465, 2525].map(p => `<option${p === r.mail.port ? ' selected' : ''}>${p}</option>`).join('')}</select></label></div>
        <p class="formfehler" role="alert" hidden></p><div class="knoepfe links"><button class="btn voll" type="submit">Prüfen und speichern</button><button class="btn" type="button" id="mt"${r.mail.bereit ? '' : ' disabled'}>Testmail an mich</button></div></form></section>
    ${r.vorschau ? '<section class="block"><h2>Entwicklerpasswort</h2><form id="vp" class="zeile"><label class="feld">Neues Passwort für die Zugangsseite <input name="passwort" type="text" minlength="8" autocomplete="off" spellcheck="false" required></label><button class="btn" type="submit">Ändern</button></form><p class="leise">Gilt sofort. Alle anderen Geräte müssen es neu eingeben.</p></section>' : ''}
    <section class="block"><h2>Konten</h2><p class="leise">Alles: auch Team und Einstellungen. Produkte &amp; Anfragen: hochladen, bearbeiten, veröffentlichen. Nur Anfragen: Anfragen ansehen und bearbeiten. Nur IT-Planer: Projekte im IT-Planer, sonst nichts. Den IT-Planer dürfen alle Konten benutzen.</p>
      <ul class="versionen konten">${r.team.map(k => `<li><div><b>${esc(k.name)}</b><span>${kontoText(k)}</span></div>${k.id === ich.id ? `<span class="leise">${ROLLEN[k.rolle]} · du</span>${k.zweiFaktor ? '' : '<button class="btn" type="button" data-2fa>Zwei-Faktor einrichten</button>'}` : `<label class="rolle"><span class="unsichtbar">Zugriff für ${esc(k.name)}</span>${rollenwahl(k.rolle, `data-rolle="${esc(k.id)}" data-name="${esc(k.name)}"`)}</label><button class="btn" type="button" data-neu="${esc(k.email)}" data-name="${esc(k.name)}">Neuer Link</button><button class="btn gefahr" type="button" data-weg="${esc(k.id)}" data-name="${esc(k.name)}">Entfernen</button>`}</li>`).join('')}</ul>
      <form id="ein" class="zeile"><label class="feld">Name <input name="name" required></label><label class="feld">E-Mail <input name="email" type="email" required></label><label class="feld">Zugriff ${rollenwahl('anfragen', 'name="rolle"')}</label><button class="btn" type="submit">Einladen</button></form></section>
    <section class="block"><h2>Protokoll</h2><ul class="protokoll">${r.protokoll.map(p => `<li><time>${datum(p.am)}</time><span>${esc(p.was)}${p.objekt ? `: ${esc(p.objekt)}` : ''}</span><small>${esc(p.wer)}</small></li>`).join('')}</ul></section>`;
  const tabs = $('#einstellungen'), bloecke = $$('.block', ort);
  const titel = b => $('h2', b).firstChild.textContent.trim();
  if (!bloecke.some(b => titel(b) === bereich)) bereich = titel(bloecke[0]);
  const wechseln = name => {
    bereich = name;
    for (const b of bloecke) b.hidden = titel(b) !== name;
    for (const b of tabs.children) b.setAttribute('aria-pressed', b.textContent === name);
  };
  for (const b of bloecke) {
    const knopf = document.createElement('button'); knopf.textContent = titel(b);
    knopf.onclick = () => wechseln(titel(b)); tabs.append(knopf);
  }
  wechseln(bereich);
  const link = async daten => { const { link: l } = await api('/team', { methode: 'POST', daten }); const d = dialog(`<h2>Einladungslink</h2><p>Diesen Link persönlich weitergeben. Er gilt 7 Tage und genau einmal.</p><label class="feld">Link <input readonly value="${esc(l)}"></label><div class="knoepfe"><button class="btn voll" type="button" id="kp">Kopieren</button><button class="btn" type="button" data-zu>Fertig</button></div>`); $('#kp', d).onclick = () => navigator.clipboard.writeText(l).then(() => toast('Link kopiert')); d.addEventListener('close', zeigen); };
  $('#bn').onclick = () => { $('#bl').insertAdjacentHTML('beforeend', bereichZeile({ id: '', name: '', telefon: '', email: '' })); $('#bl .bereich:last-child input').focus(); };
  $('#bl').onclick = e => { if (e.target.closest('[data-ab]')) e.target.closest('.bereich').replaceWith(); };
  formular($('#be'), async () => { await api('/bereiche', { methode: 'PUT', daten: { bereiche: $$('#bl .bereich').map(z => Object.fromEntries($$('input', z).map(i => [i.name, i.value]))) } }); toast('Gespeichert'); zeigen(); }, false);
  formular($('#ml'), async d => { await api('/mail', { methode: 'PUT', daten: { ...d, port: Number(d.port) } }); toast('Verbindung geprüft und gespeichert'); zeigen(); }, false);
  $('#mt').onclick = e => arbeitet(e.target, async () => toast(`Testmail ist unterwegs an ${(await api('/mail/test', { methode: 'POST' })).an}`));
  if ($('#vp')) $('#vp').onsubmit = e => { e.preventDefault(); arbeitet(e.submitter, async () => { await api('/vorschaupasswort', { methode: 'PUT', daten: { passwort: e.target.passwort.value } }); toast('Entwicklerpasswort geändert'); zeigen(); }); };
  $('#ein').onsubmit = e => { e.preventDefault(); arbeitet(e.submitter, () => link({ name: e.target.elements.name.value, email: e.target.elements.email.value, rolle: e.target.elements.rolle.value })); };
  ort.onchange = e => {
    const s = e.target.closest('[data-rolle]'); if (!s) return;
    s.disabled = true;
    api('/team/' + s.dataset.rolle, { methode: 'PUT', daten: { rolle: s.value } }).then(() => toast(`${s.dataset.name}: ${ROLLEN[s.value]}`), x => { meldeFehler(x); zeigen(); }).finally(() => { s.disabled = false; });
  };
  ort.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.neu) arbeitet(b, async () => { if (await frage('Neuen Link erstellen?', `${b.dataset.name} setzt damit Passwort und Zwei-Faktor neu.`, 'Link erstellen')) await link({ email: b.dataset.neu, name: b.dataset.name }); });
    if (b.dataset.weg) arbeitet(b, async () => { if (!(await frage('Konto entfernen?', `${b.dataset.name} kann sich danach nicht mehr anmelden.`, 'Entfernen', true))) return; await api('/team/' + b.dataset.weg, { methode: 'DELETE' }); zeigen(); });
    if (b.dataset['2fa'] !== undefined) arbeitet(b, zweiFaktor);
  };
}
// Zwei-Faktor für das eigene Konto einrichten (Dialog mit QR-Code)
async function zweiFaktor() {
  const r = await api('/zweifaktor', { methode: 'POST' });
  const d = dialog(`<h2>Zwei-Faktor einrichten</h2><p>QR-Code mit einer Authenticator-App scannen und den angezeigten Code eingeben.</p><div class="qr">${r.qr}</div><p class="leise">Ohne Kamera: <code>${esc(r.geheimnis)}</code></p><form id="zf"><label class="feld">Code <input name="code" inputmode="numeric" autocomplete="one-time-code" required></label><div class="knoepfe"><button class="btn" type="button" data-zu>Abbrechen</button><button class="btn voll" type="submit">Einschalten</button></div></form>`);
  $('#zf', d).onsubmit = e => { e.preventDefault(); arbeitet(e.submitter, async () => { await api('/zweifaktor', { methode: 'PUT', daten: { code: e.target.code.value } }); toast('Zwei-Faktor ist an'); d.close(); zeigen(); }); };
}

/* ---------- 5. Seiten ---------- */
// Seite → [nötiges Recht, Aufbau]; #anfragen/A26-00012 ist die Einzelansicht einer Anfrage
const SEITEN = { produkte: ['produkte', produkte], anfragen: ['anfragen', anfragen], team: [null, team] };
const darf = s => !SEITEN[s][0] || !!ich?.rechte?.includes(SEITEN[s][0]);
/** Erste Seite, die dieses Konto sehen darf; „Mein Konto“ (team) steht allen offen */
const startseite = () => ['produkte', 'anfragen', 'team'].find(darf);
function seite() { const s = location.hash.slice(1).split('/')[0]; return Object.hasOwn(SEITEN, s) && darf(s) ? s : startseite(); }
// Aktuelle Seite zeigen; ohne Zwei-Faktor nur deren Einrichtung
async function zeigen() {
  if (!ich) return;
  if (!ich.zweiFaktor) { $$('dialog[open]').forEach(d => d.close()); await zweiFaktorPflicht().catch(meldeFehler); return; }
  const s = seite();
  $('#kopf').hidden = false; ort.className = ''; ort.onclick = null; ort.onchange = null;
  const [zuProdukte, zuAnfragen, zuTeam] = $$('#kopf nav a');
  zuProdukte.hidden = !darf('produkte'); zuAnfragen.hidden = !darf('anfragen'); $('#kopf .logo').hash = startseite();
  zuTeam.lastChild.textContent = ich.rechte.includes('team') ? 'Team & Einstellungen' : 'Mein Konto';
  $$('#kopf nav a').forEach(a => (a.hash === '#' + s ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  try { await SEITEN[s][1](); } catch (e) { if (ich && seite() === s && e.code !== 'anmelden') ort.innerHTML = `<p class="leer">${esc(e.message)} ${esc(e.hinweis)}</p>`; }
}
addEventListener('hashchange', () => { const t = /^#einladung=(.+)$/.exec(location.hash); if (t) einladung(t[1]); else if (ich) zeigen(); });
addEventListener('zweifaktor', () => { if (ich) { ich.zweiFaktor = false; zeigen(); } });
addEventListener('abgemeldet', () => { if (ich) toast('Bitte erneut anmelden.', true); ich = null; $$('dialog[open]').forEach(d => d.close()); anmelden(); });
$('#abmelden').onclick = async () => { await api('/abmelden', { methode: 'POST' }).catch(() => {}); schluesselSetzen(''); ich = null; anmelden(); };
// Ordner direkt auf die Produktseite ziehen
addEventListener('dragover', e => { if (ich && darf('produkte') && e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', async e => {
  if (!ich || !darf('produkte') || !e.dataTransfer?.types.includes('Files') || document.querySelector('dialog[open]')) return; e.preventDefault();
  const eintraege = [...e.dataTransfer.items].map(x => x.webkitGetAsEntry?.()).filter(Boolean);
  try { const m = await einsammeln(await ausEintraegen(eintraege)); if (m.size) paketDialog({ fertig: zeigen, start: m }); } catch (x) { meldeFehler(x); }
});
const t = /^#einladung=(.+)$/.exec(location.hash);
// Ohne Schlüssel in diesem Tab (neuer Tab, Fenster geschlossen) gleich zur Anmeldung – Admin-Aufrufe gingen ohnehin nicht
if (t) einladung(t[1]); else if (!schluessel()) anmelden(); else api('/ich').then(r => { ich = r.konto; zeigen(); }, () => anmelden());
