/* =====================================================================
   Admin-Bereich
   ---------------------------------------------------------------------
   Inhalt
     1. Anmelden, Einladung einlösen (#einladung=…)
     2. Produkte: hochladen (paket.js), Entwurf ansehen, veröffentlichen, ausblenden, Reihenfolge, Versionen, Dateien bearbeiten,
        einzelne 3D-Teile herunterladen und ersetzen (bauteile.js)
     3. Anfragen: Liste, Einzelansicht mit Status und interner Notiz
     4. Team und Einstellungen: Geschäftsbereiche, E-Mail-Versand, Entwicklerpasswort, Konten, Zwei-Faktor, Protokoll
     5. Seitenwechsel per #produkte / #anfragen / #team, Ordner auf die Seite ziehen, Start
   Alle Aufrufe gehen über api() aus hilfen.js an /api/admin/…
   ===================================================================== */
import { $, $$, esc, api, toast, dialog, frage, datum, meldeFehler, arbeitet, befundeHtml } from './hilfen.js';
import { paketDialog, einsammeln, ausEintraegen, alsZip } from './paket.js';

const ort = $('#seite'); let ich = null;

/* ---------- 1. Anmelden ---------- */
// Anmeldekarte mittig ohne Kopfleiste; formular() sperrt den Knopf während des Sendens und zeigt Fehler im Formular
const karte = html => { $('#kopf').hidden = true; ort.className = 'mitte'; ort.innerHTML = `<form class="anmelden"><img src="/app/bilder/schaefer-werke-logo.png" alt="SCHÄFER Werke" width="983" height="195">${html}<p class="formfehler" role="alert" hidden></p></form>`; return $('form', ort); };
function formular(f, fn, fokus = true) { f.addEventListener('submit', async e => { e.preventDefault(); const b = $('[type=submit]', f), x = $('.formfehler', f); b.disabled = true; x.hidden = true; try { await fn(Object.fromEntries(new FormData(f))); } catch (err) { x.textContent = [err.message, err.hinweis].filter(Boolean).join(' '); x.hidden = false; } finally { b.disabled = false; } }); if (fokus) $('input', f)?.focus(); }
function anmelden() {
  const f = karte('<h1>Admin-Bereich</h1><label class="feld">E-Mail <input name="email" type="email" autocomplete="username" required></label><label class="feld">Passwort <input name="passwort" type="password" autocomplete="current-password" required></label><label class="feld" id="zwei" hidden>Code aus der App <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7"></label><button class="btn voll" type="submit">Anmelden</button>');
  formular(f, async d => { const r = await api('/anmelden', { methode: 'POST', daten: d }); if (r.zweiterSchritt) { $('#zwei').hidden = false; $('#zwei input').focus(); return; } ich = r.konto; zeigen(); });
}
async function einladung(token) {
  let e; try { e = await api('/einladung/' + encodeURIComponent(token)); } catch (x) { history.replaceState(null, '', '/admin'); anmelden(); meldeFehler(x); return; }
  const f = karte(`<h1>${e.erster ? 'Erstes Konto einrichten' : 'Konto einrichten'}</h1>${e.erster ? '<label class="feld">Name <input name="name" autocomplete="name" required></label><label class="feld">E-Mail <input name="email" type="email" autocomplete="username" required></label>' : `<p>${esc(e.name)}<br>${esc(e.email)}</p><input name="email" type="hidden" value="${esc(e.email)}">`}<label class="feld">Passwort (mindestens 12 Zeichen) <input name="passwort" type="password" autocomplete="new-password" minlength="12" required></label><label class="feld">Passwort wiederholen <input name="nochmal" type="password" autocomplete="new-password" required></label><button class="btn voll" type="submit">Konto anlegen</button>`);
  formular(f, async d => { if (d.passwort !== d.nochmal) throw new Error('Die beiden Passwörter sind verschieden.'); ich = (await api('/einladung', { methode: 'POST', daten: { token, ...d } })).konto; history.replaceState(null, '', '/admin'); zeigen(); });
}

/* ---------- 2. Produkte ---------- */
// Kurzer Auftrag zum Einfügen in die KI, zusammen mit der heruntergeladenen Anleitung und den Unterlagen
const AUFTRAG = `Baue nach der beiliegenden Anleitung (SCHAEFER-Produktordner-Anleitung.md) einen Produktordner für den SCHÄFER Konfigurator.
Unterlagen: [3D-Modell, Fotos, Katalogseiten]
Wählbar sein soll: [z. B. Breiten, Farben, Türen, Ausstattung, Zubehör]
Stelle offene Fragen gesammelt in einer Nachricht. Gib am Ende den Ordner als ZIP ab und schreib in zwei Sätzen, was wählbar ist und was du angenommen hast.`;
async function produkte() {
  const { produkte: l } = await api('/produkte');
  ort.innerHTML = `<div class="titelzeile"><h1>Produkte</h1><button class="btn voll" type="button" id="neu">Produkt hochladen</button></div>
    <ul class="produkte">${l.map(p => { const entwurf = p.neueste !== p.live; return `<li data-id="${esc(p.id)}"><span class="griff" draggable="true" title="Ziehen, um die Reihenfolge zu ändern" aria-hidden="true">⠿</span><span class="pbild">${p.bild ? `<img src="${esc(p.bild)}" alt="">` : ''}</span>
      <div class="ptext"><b>${esc(p.name)}</b><span><a href="/${esc(p.adresse)}" target="_blank" rel="noopener">/${esc(p.adresse)}</a></span>
        <span class="marken">${p.live && p.sichtbar ? `<i class="gut">Online · Version ${p.live}</i>` : p.live ? '<i>Ausgeblendet</i>' : '<i>Noch nicht veröffentlicht</i>'}${entwurf ? `<i class="warten">Entwurf · Version ${p.neueste}</i>` : ''}</span></div>
      <div class="ptun">${entwurf ? `<a class="btn" href="/${esc(p.adresse)}?entwurf=1" target="_blank" rel="noopener">Entwurf ansehen</a><button class="btn voll" type="button" data-live="${p.neueste}">Veröffentlichen</button>` : ''}<button class="btn" type="button" data-mehr>Verwalten</button></div></li>`; }).join('')}</ul>
    ${l.length ? '' : '<p class="leer">Noch kein Produkt. Lade den ersten Produktordner hoch.</p>'}
    <section class="ki"><h2>Produktordner mit einer KI bauen</h2>
      <p class="leise">Die Anleitung enthält alles, was eine KI-Entwicklungsumgebung wie Claude Code, Codex oder Antigravity dafür braucht: was am Ende abgegeben wird, wie der Konfigurator für Kunden aussieht, worauf sie achten muss (Piktogramme, Fotos, Vorschaubilder, wenig Text), das Dateiformat und vollständige Vorlagen.</p>
      <p class="leise">Hier hochgeladen wird der fertige Ordner oder ein ZIP mit <code>produkt.json</code>, <code>aufbau.js</code>, <code>modelle/</code> und <code>bilder/</code>.</p>
      <div class="knoepfe links"><a class="btn" href="/api/admin/ki-anleitung" download>Anleitung herunterladen</a><button class="btn" type="button" id="auftrag">Auftrag kopieren</button></div></section>`;
  $('#neu').onclick = () => paketDialog({ fertig: zeigen });
  $('#auftrag').onclick = () => navigator.clipboard.writeText(AUFTRAG).then(() => toast('Auftrag kopiert'), () => toast('Kopieren ging nicht.', true));
  ort.querySelector('.produkte').onclick = async e => {
    const li = e.target.closest('li'), b = e.target.closest('button'); if (!li || !b) return; const p = l.find(x => x.id === li.dataset.id);
    if (b.dataset.live) arbeitet(b, async () => { await api(`/produkte/${p.id}/veroeffentlichen`, { methode: 'POST', daten: { version: Number(b.dataset.live) } }); toast(`${p.name} ist online`); zeigen(); });
    else verwalten(p);
  };
  // Reihenfolge per Ziehen am Griff
  const ul = $('.produkte', ort); let zieht = null;
  ul.addEventListener('dragstart', e => { zieht = e.target.closest('li'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', zieht.dataset.id); zieht.classList.add('zieht'); });
  ul.addEventListener('dragover', e => { if (!zieht) return; e.preventDefault(); const ziel = e.target.closest('li'); if (ziel && ziel !== zieht) { const r = ziel.getBoundingClientRect(); ziel[e.clientY > r.top + r.height / 2 ? 'after' : 'before'](zieht); } });
  ul.addEventListener('dragend', () => { if (!zieht) return; zieht.classList.remove('zieht'); zieht = null; api('/reihenfolge', { methode: 'POST', daten: { ids: $$('li', ul).map(x => x.dataset.id) } }).then(() => toast('Reihenfolge gespeichert'), meldeFehler); });
}
function verwalten(p) {
  const d = dialog(`<div class="pk-kopf"><h2>${esc(p.name)}</h2><button class="zu" type="button" data-zu aria-label="Schließen">×</button></div>
    <div class="knoepfe links"><button class="btn" type="button" data-t="bauteile">Bauteile</button><button class="btn" type="button" data-t="dateien">Dateien bearbeiten</button><button class="btn" type="button" data-t="zip">Ordner als ZIP laden</button>${p.live ? `<button class="btn" type="button" data-t="sichtbar">${p.sichtbar ? 'Ausblenden' : 'Einblenden'}</button>` : ''}<button class="btn gefahr" type="button" data-t="weg">Löschen</button></div>
    <h3>Versionen</h3><ul class="versionen">${p.versionen.map(v => `<li><div><b>Version ${v.version}</b>${v.version === p.live ? '<i class="gut">Online</i>' : ''}<span>${datum(v.am)} · ${esc(v.von)} · ${v.dateien} Dateien, ${v.mb.toLocaleString('de-DE')} MB${v.notiz ? `<br>${esc(v.notiz)}` : ''}</span></div>${v.version === p.live ? '' : `<button class="btn" type="button" data-v="${v.version}">Veröffentlichen</button>`}</li>`).join('')}</ul>`, 'breit');
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v) arbeitet(b, async () => { await api(`/produkte/${p.id}/veroeffentlichen`, { methode: 'POST', daten: { version: Number(b.dataset.v) } }); toast(`Version ${b.dataset.v} ist online`); d.close(); zeigen(); });
    if (b.dataset.t === 'sichtbar') arbeitet(b, async () => { await api(`/produkte/${p.id}/sichtbar`, { methode: 'POST', daten: { an: !p.sichtbar } }); d.close(); zeigen(); });
    if (b.dataset.t === 'weg') arbeitet(b, async () => { if (!(await frage('Produkt löschen?', `„${p.name}“ verschwindet mit allen Versionen und SCHÄFER-Codes. Anfragen bleiben erhalten.`, 'Löschen', true))) return; await api(`/produkte/${p.id}`, { methode: 'DELETE' }); toast('Produkt gelöscht'); d.close(); zeigen(); });
    if (b.dataset.t === 'zip') arbeitet(b, () => alsZip(p));
    if (b.dataset.t === 'bauteile') arbeitet(b, async () => { const { bauteileDialog } = await import('./bauteile.js'); d.close(); await bauteileDialog({ produkt: p, fertig: zeigen }); });
    if (b.dataset.t === 'dateien') { d.close(); dateien(p).catch(meldeFehler); }
  });
}
async function dateien(p) {
  const r = await api(`/produkte/${p.id}/dateien`), text = /\.(json|js|css|md|txt)$/;
  const d = dialog(`<div class="pk-kopf"><h2>${esc(p.name)} · Version ${r.version}</h2><button class="zu" type="button" data-zu aria-label="Schließen">×</button></div><div class="editor"><ul>${r.dateien.map(f => `<li>${text.test(f.pfad) ? `<button type="button" class="link" data-f="${esc(f.pfad)}">${esc(f.pfad)}</button>` : `<a href="${esc(r.basis + f.pfad)}" target="_blank" rel="noopener">${esc(f.pfad)}</a>`}<small>${Math.max(1, Math.round(f.groesse / 1024)).toLocaleString('de-DE')} KB</small></li>`).join('')}</ul><div><label class="feld"><span id="edName"></span><textarea id="edText" spellcheck="false"></textarea></label><div id="edBefunde"></div><div class="knoepfe"><button class="btn voll" type="button" id="edSpeichern">Als neuen Entwurf speichern</button></div></div></div>`, 'gross');
  let pfad = '', alt = '';
  const oeffnen = async f => { if ($('#edText', d).value !== alt && !(await frage('Änderungen verwerfen?', `${pfad} ist noch nicht gespeichert.`, 'Verwerfen', true))) return; pfad = f; alt = await (await fetch(r.basis + f)).text(); $('#edName', d).textContent = f; $('#edText', d).value = alt; $('#edBefunde', d).innerHTML = ''; $$('[data-f]', d).forEach(b => b.setAttribute('aria-current', String(b.dataset.f === f))); };
  d.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) oeffnen(b.dataset.f).catch(meldeFehler); });
  $('#edSpeichern', d).onclick = e => arbeitet(e.target, async () => {
    try { const n = await api(`/produkte/${p.id}/datei`, { methode: 'PUT', daten: { pfad, text: $('#edText', d).value } }); toast(`Entwurf Version ${n.version} gespeichert`); d.close(); zeigen(); }
    catch (x) { if (!Array.isArray(x.details)) throw x; $('#edBefunde', d).innerHTML = befundeHtml(x.details); }
  });
  await oeffnen('produkt.json');
}

/* ---------- 3. Anfragen ---------- */
const STATUS = { neu: 'Neu', in_arbeit: 'In Arbeit', erledigt: 'Erledigt' };
async function anfragen() {
  const { anfragen: l } = await api('/anfragen');
  ort.innerHTML = `<div class="titelzeile"><h1>Anfragen</h1>${l.length ? '<a class="btn" href="/api/admin/anfragen/tabelle">Als Tabelle laden</a>' : ''}</div>${l.length ? `<div class="tabelle"><table><thead><tr><th>Nummer</th><th>Eingang</th><th>Kunde</th><th>Ausführungen</th><th>Status</th></tr></thead><tbody>${l.map(a => `<tr data-nr="${esc(a.nr)}"><td><button type="button" class="link">${esc(a.nr)}</button></td><td>${datum(a.eingang)}</td><td>${esc(a.kontakt.unternehmen || a.kontakt.name)}</td><td>${a.positionen.map(p => `${p.menge} × ${esc(p.titel)}`).join('<br>')}</td><td><i class="${a.status === 'neu' ? 'warten' : a.status === 'erledigt' ? 'gut' : ''}">${STATUS[a.status]}</i></td></tr>`).join('')}</tbody></table></div>` : '<p class="leer">Noch keine Anfragen.</p>'}`;
  $('tbody', ort)?.addEventListener('click', e => { const tr = e.target.closest('tr'); if (tr) anfrage(tr.dataset.nr).catch(meldeFehler); });
}
async function anfrage(nr) {
  const { anfrage: a } = await api('/anfragen/' + encodeURIComponent(nr)), k = a.kontakt;
  const d = dialog(`<div class="pk-kopf"><h2>Anfrage ${esc(a.nr)}</h2><button class="zu" type="button" data-zu aria-label="Schließen">×</button></div>
    <p class="leise">${datum(a.eingang)}${a.mail_kunde === false ? ' · Bestätigung an den Kunden wurde nicht versendet' : ''}</p><p><b>${esc(k.name)}</b>${k.unternehmen ? `, ${esc(k.unternehmen)}` : ''}<br><a href="mailto:${esc(k.email)}">${esc(k.email)}</a>${k.telefon ? `<br>${esc(k.telefon)}` : ''}${k.ort ? `<br>${esc(k.plz)} ${esc(k.ort)}` : ''}</p>${a.kommentar ? `<p class="zitat">${esc(a.kommentar)}</p>` : ''}
    ${a.positionen.map((p, i) => `<section class="position">${p.bild ? `<img src="${esc(p.bild)}" alt="">` : ''}<div><b>${p.menge} × ${esc(p.titel)}</b><span class="leise">${esc(p.typ)}${p.typ ? ' · ' : ''}${esc(p.code)}</span><dl>${p.merkmale.map(m => `<div><dt>${esc(m.name)}</dt><dd>${esc(m.valueName)}</dd></div>`).join('')}</dl>${p.hinweis ? `<p class="zitat">${esc(p.hinweis)}</p>` : ''}<a href="/api/admin/anfragen/${esc(a.nr)}/pdf/${i}">Angebotsunterlagen (PDF)</a></div></section>`).join('')}
    <div class="zwei"><label class="feld">Status <select id="st">${Object.entries(STATUS).map(([v, t]) => `<option value="${v}"${v === a.status ? ' selected' : ''}>${t}</option>`).join('')}</select></label><label class="feld">Interne Notiz <textarea id="no" rows="3" maxlength="4000">${esc(a.notiz)}</textarea></label></div><div class="knoepfe"><button class="btn voll" type="button" id="sp">Speichern</button></div>`, 'breit');
  $('#sp', d).onclick = e => arbeitet(e.target, async () => { await api('/anfragen/' + encodeURIComponent(nr), { methode: 'PUT', daten: { status: $('#st', d).value, notiz: $('#no', d).value } }); d.close(); zeigen(); });
}

/* ---------- 4. Team und Einstellungen ---------- */
/** Die Kennung steht in produkt.json („bereich“) und bleibt deshalb fest, sobald der Bereich gespeichert ist */
const bereichZeile = b => `<div class="bereich"><label class="feld">Name <input name="name" value="${esc(b.name)}" placeholder="SCHÄFER …" maxlength="80" required></label><label class="feld">Anfragen an <input name="email" type="email" value="${esc(b.email)}" placeholder="vertrieb@…"></label><label class="feld">Beratung <input name="telefon" value="${esc(b.telefon)}" placeholder="+49 …" required></label><label class="feld">Kennung <input name="id" value="${esc(b.id)}" placeholder="z. B. it" pattern="[a-z0-9][a-z0-9\\-]{1,29}" ${b.id ? 'readonly' : 'required'}></label><button class="btn" type="button" data-ab aria-label="${esc(b.name || 'Bereich')} entfernen">Entfernen</button>${b.id && !b.email ? '<p class="hinweis">Ohne Empfänger stehen Anfragen an diesen Bereich nur hier im Admin-Bereich.</p>' : ''}</div>`;
async function team() {
  const r = await api('/team');
  ort.innerHTML = `<div class="titelzeile"><h1>Team &amp; Einstellungen</h1></div>
    <section class="block"><h2>Geschäftsbereiche</h2><p class="leise">Jedes Produkt gehört zu einem Bereich. Dorthin gehen seine Anfragen, von dort kommt die Beratungsnummer.</p>
      <form id="be"><div id="bl">${r.bereiche.map(bereichZeile).join('')}</div><p class="formfehler" role="alert" hidden></p><div class="knoepfe links"><button class="btn voll" type="submit">Speichern</button><button class="btn" type="button" id="bn">Bereich hinzufügen</button></div></form></section>
    <section class="block"><h2>E-Mail-Versand ${r.mail.bereit ? '<i class="gut">Eingerichtet</i>' : '<i class="warten">Noch nicht eingerichtet</i>'}</h2>
      ${r.mail.bereit ? '' : '<p class="leise">Login und Schlüssel stehen in Brevo unter <a href="https://app.brevo.com/settings/keys/smtp" target="_blank" rel="noopener">SMTP &amp; API</a>. Gebraucht wird der SMTP-Schlüssel, nicht der API-Schlüssel.</p>'}
      <form id="ml" autocomplete="off"><div class="raster"><label class="feld">SMTP-Login <input name="benutzer" value="${esc(r.mail.benutzer)}" placeholder="…@smtp-brevo.com" autocomplete="off" required></label><label class="feld">SMTP-Schlüssel <input name="passwort" type="password" autocomplete="new-password" placeholder="${r.mail.passwortDa ? 'gespeichert – leer lassen, um ihn zu behalten' : 'xsmtpsib-…'}"${r.mail.passwortDa ? '' : ' required'}></label>
        <label class="feld">Absendername <input name="name" value="${esc(r.mail.name)}" maxlength="80" required></label><label class="feld">Absenderadresse <input name="adresse" type="email" value="${esc(/localhost$/.test(r.mail.adresse) ? '' : r.mail.adresse)}" required></label>
        <label class="feld">Server <input name="host" value="${esc(r.mail.host || 'smtp-relay.brevo.com')}" required></label><label class="feld">Port <select name="port">${[587, 465, 2525].map(p => `<option${p === r.mail.port ? ' selected' : ''}>${p}</option>`).join('')}</select></label></div>
        <p class="formfehler" role="alert" hidden></p><div class="knoepfe links"><button class="btn voll" type="submit">Prüfen und speichern</button><button class="btn" type="button" id="mt"${r.mail.bereit ? '' : ' disabled'}>Testmail an mich</button></div></form></section>
    ${r.vorschau ? '<section class="block"><h2>Entwicklerpasswort</h2><form id="vp" class="zeile"><label class="feld">Neues Passwort für die Zugangsseite <input name="passwort" type="text" minlength="8" autocomplete="off" spellcheck="false" required></label><button class="btn" type="submit">Ändern</button></form><p class="leise">Gilt sofort. Alle anderen Geräte müssen es neu eingeben.</p></section>' : ''}
    <section class="block"><h2>Konten</h2><ul class="versionen">${r.team.map(k => `<li><div><b>${esc(k.name)}</b><span>${esc(k.email)} · ${k.aktiv ? (k.zuletzt ? `zuletzt ${datum(k.zuletzt)}` : 'aktiv') : 'eingeladen'}${k.zweiFaktor ? ' · Zwei-Faktor an' : ''}</span></div>${k.id === ich.id ? (k.zweiFaktor ? '' : '<button class="btn" type="button" data-2fa>Zwei-Faktor einrichten</button>') : `<button class="btn" type="button" data-neu="${esc(k.email)}" data-name="${esc(k.name)}">Neuer Link</button><button class="btn gefahr" type="button" data-weg="${esc(k.id)}" data-name="${esc(k.name)}">Entfernen</button>`}</li>`).join('')}</ul>
      <form id="ein" class="zeile"><label class="feld">Name <input name="name" required></label><label class="feld">E-Mail <input name="email" type="email" required></label><button class="btn" type="submit">Einladen</button></form></section>
    <section class="block"><h2>Protokoll</h2><ul class="protokoll">${r.protokoll.map(p => `<li><time>${datum(p.am)}</time><span>${esc(p.was)}${p.objekt ? `: ${esc(p.objekt)}` : ''}</span><small>${esc(p.wer)}</small></li>`).join('')}</ul></section>`;
  const link = async daten => { const { link: l } = await api('/team', { methode: 'POST', daten }); const d = dialog(`<h2>Einladungslink</h2><p>Diesen Link persönlich weitergeben. Er gilt 7 Tage und genau einmal.</p><label class="feld">Link <input readonly value="${esc(l)}"></label><div class="knoepfe"><button class="btn voll" type="button" id="kp">Kopieren</button><button class="btn" type="button" data-zu>Fertig</button></div>`); $('#kp', d).onclick = () => navigator.clipboard.writeText(l).then(() => toast('Link kopiert')); d.addEventListener('close', zeigen); };
  $('#bn').onclick = () => { $('#bl').insertAdjacentHTML('beforeend', bereichZeile({ id: '', name: '', telefon: '', email: '' })); $('#bl .bereich:last-child input').focus(); };
  $('#bl').onclick = e => { if (e.target.closest('[data-ab]')) e.target.closest('.bereich').replaceWith(); };
  formular($('#be'), async () => { await api('/bereiche', { methode: 'PUT', daten: { bereiche: $$('#bl .bereich').map(z => Object.fromEntries($$('input', z).map(i => [i.name, i.value]))) } }); toast('Gespeichert'); zeigen(); }, false);
  formular($('#ml'), async d => { await api('/mail', { methode: 'PUT', daten: { ...d, port: Number(d.port) } }); toast('Verbindung geprüft und gespeichert'); zeigen(); }, false);
  $('#mt').onclick = e => arbeitet(e.target, async () => toast(`Testmail ist unterwegs an ${(await api('/mail/test', { methode: 'POST' })).an}`));
  if ($('#vp')) $('#vp').onsubmit = e => { e.preventDefault(); arbeitet(e.submitter, async () => { await api('/vorschaupasswort', { methode: 'PUT', daten: { passwort: e.target.passwort.value } }); toast('Entwicklerpasswort geändert'); zeigen(); }); };
  $('#ein').onsubmit = e => { e.preventDefault(); arbeitet(e.submitter, () => link({ name: e.target.elements.name.value, email: e.target.elements.email.value })); };
  ort.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.neu) arbeitet(b, async () => { if (await frage('Neuen Link erstellen?', `${b.dataset.name} setzt damit Passwort und Zwei-Faktor neu.`, 'Link erstellen')) await link({ email: b.dataset.neu, name: b.dataset.name }); });
    if (b.dataset.weg) arbeitet(b, async () => { if (!(await frage('Konto entfernen?', `${b.dataset.name} kann sich danach nicht mehr anmelden.`, 'Entfernen', true))) return; await api('/team/' + b.dataset.weg, { methode: 'DELETE' }); zeigen(); });
    if (b.dataset['2fa'] !== undefined) arbeitet(b, zweiFaktor);
  };
}
async function zweiFaktor() {
  const r = await api('/zweifaktor', { methode: 'POST' });
  const d = dialog(`<h2>Zwei-Faktor einrichten</h2><p>QR-Code mit einer Authenticator-App scannen und den angezeigten Code eingeben.</p><div class="qr">${r.qr}</div><p class="leise">Ohne Kamera: <code>${esc(r.geheimnis)}</code></p><form id="zf"><label class="feld">Code <input name="code" inputmode="numeric" autocomplete="one-time-code" required></label><div class="knoepfe"><button class="btn" type="button" data-zu>Abbrechen</button><button class="btn voll" type="submit">Einschalten</button></div></form>`);
  $('#zf', d).onsubmit = e => { e.preventDefault(); arbeitet(e.submitter, async () => { await api('/zweifaktor', { methode: 'PUT', daten: { code: e.target.code.value } }); toast('Zwei-Faktor ist an'); d.close(); zeigen(); }); };
}

/* ---------- 5. Seiten ---------- */
const SEITEN = { produkte, anfragen, team };
async function zeigen() {
  const s = location.hash.slice(1) in SEITEN ? location.hash.slice(1) : 'produkte';
  $('#kopf').hidden = false; ort.className = ''; ort.onclick = null;
  $$('#kopf nav a').forEach(a => (a.hash === '#' + s ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  try { await SEITEN[s](); } catch (e) { if (e.code !== 'anmelden') ort.innerHTML = `<p class="leer">${esc(e.message)} ${esc(e.hinweis)}</p>`; }
}
addEventListener('hashchange', () => { const t = /^#einladung=(.+)$/.exec(location.hash); if (t) einladung(t[1]); else if (ich) zeigen(); });
addEventListener('abgemeldet', () => { if (ich) toast('Bitte erneut anmelden.', true); ich = null; anmelden(); });
$('#abmelden').onclick = async () => { await api('/abmelden', { methode: 'POST' }).catch(() => {}); ich = null; anmelden(); };
// Ordner direkt auf die Produktseite ziehen
addEventListener('dragover', e => { if (ich && e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', async e => {
  if (!ich || !e.dataTransfer?.types.includes('Files') || document.querySelector('dialog[open]')) return; e.preventDefault();
  const eintraege = [...e.dataTransfer.items].map(x => x.webkitGetAsEntry?.()).filter(Boolean);
  try { const m = await einsammeln(await ausEintraegen(eintraege)); if (m.size) paketDialog({ fertig: zeigen, start: m }); } catch (x) { meldeFehler(x); }
});
const t = /^#einladung=(.+)$/.exec(location.hash);
if (t) einladung(t[1]); else fetch('/api/admin/ich').then(async r => { if (r.ok) { ich = (await r.json()).konto; zeigen(); } else anmelden(); }, () => anmelden());
