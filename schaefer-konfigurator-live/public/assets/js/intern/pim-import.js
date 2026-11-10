/* =====================================================================
   Mitarbeiterbereich IT Systems – ANTEROS-Daten (Einspielen, Produktgruppen, Zubehörgruppen)
   ---------------------------------------------------------------------
   Inhalt
     1. Daten einspielen: eine oder mehrere Dateien (XLSX, CSV, XML) wählen → Prüfen (schreibt nichts) → Übernehmen.
        Art der Datei und Produktreihe werden erkannt; Reihenfolge Reihe → Produkte → Zubehör. Danach gleicht der Server
        die Produkte im Konfigurator selbst ab (neue/entfallene Ausführungen, Preise) – Ergebnis steht in der Meldung.
     2. Produktgruppen: Produktreihe ↔ Produkt im Konfigurator (Grundmodell, automatischer Abgleich, Preise)
     3. Zubehör und Konfigurationsgruppen: je Artikel die Gruppe im Konfigurator (automatisch nach Namen, von Hand änderbar, ausblenden)
     4. SAP-Konfigurationsmöglichkeiten (Merkmal → Werte): Upload wie oben, Übersicht
     5. Importverlauf
   Die Datei geht roh an /api/intern/pim/pruefen bzw. /importieren; der Server prüft alles selbst.
   ===================================================================== */
import { pageHead, helpBox, noteBox, fail, esc, api, toast, $ } from './app.js';
import { fmtDateTime } from '../ui.js';

const TYPEN = { produkte: 'Produkte', relationen: 'Zubehör-Beziehungen', reihe: 'Produktreihe', 'sap-merkmale': 'SAP-Konfigurationsmöglichkeiten' };
const STUFE = { fehler: 'Fehler', warnung: 'Warnung', hinweis: 'Hinweis' };
const FOLGE = { reihe: 0, produkte: 1, relationen: 2, 'sap-merkmale': 3 };
const QUELLE = { regel: 'automatisch', manuell: 'von Hand', ki: 'KI' };
/** Kennung einer neuen Reihe aus ihrem Namen (wie reiheCodeAus auf dem Server) */
const reiheCode = name => String(name).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50);
/** Ankreuzfeld mit Text in einer Zeile (auch in Tabellen, wo Eingabefelder sonst die ganze Breite nehmen) */
const kreuz = (attr, text) => `<label class="small" style="display:flex;gap:8px;align-items:center;padding:3px 0;cursor:pointer"><input type="checkbox" ${attr} style="width:18px;height:18px;min-height:0;flex:none;margin:0;accent-color:var(--brand)"><span>${text}</span></label>`;
const liste = (xs, n = 8) => xs.slice(0, n).map(esc).join(', ') + (xs.length > n ? ` … (${xs.length})` : '');

export async function render(el) {
  el.innerHTML = pageHead({ title: 'ANTEROS-Daten', lead: 'Exporte aus ANTEROS einspielen. Der Konfigurator übernimmt Ausführungen, Zubehör und Preise von selbst – gepflegt wird nur in ANTEROS.' })
    + helpBox('So geht es', '1. In ANTEROS die Exporte erzeugen (Produkte der Reihe, Zubehör-Beziehungen, optional die Produktreihe). 2. Alle Dateien auf einmal wählen und „Prüfen“. 3. „Übernehmen“. Fehlt ein Artikel im neuen Export, verschwindet er aus dem Konfigurator; neue Artikel und geänderte Preise gelten sofort. Gelöscht wird nie – ein späterer Export bringt Artikel zurück. Zuordnungen von Hand (Zubehörgruppen, 3D-Modelle, Regeln) bleiben erhalten.')
    + `<section class="card box"><h2>Daten einspielen</h2><div class="grid2">
        <div class="field"><label for="pf">Dateien aus ANTEROS</label><input type="file" id="pf" accept=".xlsx,.csv,.xml" multiple></div>
        <div class="field"><label for="pg">Produktgruppe</label><select id="pg"><option value="">automatisch erkennen</option></select></div>
        <div class="field" id="pnf" hidden><label for="pn">Name der neuen Produktgruppe</label><input id="pn" placeholder="z. B. IS-1 Netzwerkracks" autocomplete="off" maxlength="120"></div>
      </div>
      <label class="check"><input type="checkbox" id="pv" checked> <span>Die Dateien enthalten den vollständigen Stand – was fehlt, wird aus dem Konfigurator entfernt</span></label>
      <details><summary>Weitere Angaben (selten nötig)</summary><div class="grid2">
        <div class="field"><label for="pt">Art der Datei</label><select id="pt"><option value="">automatisch erkennen</option><option value="produkte">Produkte (Stammdaten)</option><option value="relationen">Zubehör-Beziehungen</option><option value="reihe">Produktreihe</option><option value="sap-merkmale">SAP-Konfigurationsmöglichkeiten (Merkmal/Wert)</option></select></div>
        <div class="field"><label for="pmo">Grundmodell (3D und Regeln)</label><select id="pmo"><option value="">automatisch aus den Bestellnummern</option></select></div>
        <div class="field"><label for="pa">Art der Artikel</label><select id="pa"><option value="">wie bisher / Standard</option><option value="schrank">Schränke (Hauptprodukte)</option><option value="zubehoer">Zubehör</option></select></div>
        <div class="field"><label for="pk">Kategorie (optional)</label><input id="pk" placeholder="Betriebseinrichtungen/Serverschränke/IS-1 Racks"></div>
      </div></details>
      <div class="acts"><button class="btn ghost" id="check">Prüfen</button><button class="btn primary" id="run" disabled>Übernehmen</button></div>
      <div id="out" role="status" aria-live="polite"></div></section>
    <section class="card box"><h2>Produktgruppen</h2><p class="small muted">Jede Produktreihe aus ANTEROS kann ein Produkt im Konfigurator sein. Wählbar sind dort genau die Ausführungen, die es als Artikel gibt.</p><div id="grp"><p class="small muted">Wird geladen …</p></div></section>
    <section class="card box"><h2>Zubehör und Konfigurationsgruppen</h2><p class="small muted">In welcher Gruppe des Konfigurators ein Zubehörartikel angeboten wird (z. B. Fachböden, Steckdosenleisten). Neue Artikel werden nach ihrem Namen eingeordnet; hier lässt sich das ändern.</p>
      <div class="toolbar"><select id="zr" aria-label="Produktgruppe"><option value="">alle Produktgruppen</option></select><input id="zs" class="input" type="search" placeholder="Nummer oder Name suchen" aria-label="Suchen">${kreuz('id="zo"', 'nur Artikel ohne passende Gruppe')}</div>
      <div id="zub"><p class="small muted">Wird geladen …</p></div></section>
    <section class="card box"><h2>SAP-Konfigurationsmöglichkeiten</h2><div id="sap"><p class="small muted">Wird geladen …</p></div></section>
    <h2>Importverlauf</h2><div class="card" id="hist"></div>`;
  const val = id => $(id).value.trim();
  /* ---------- 1. Einspielen ---------- */
  let geprueft = [];   // [{ datei, typ }] in Einspielreihenfolge
  const reihe = () => (val('#pg') === '+' ? reiheCode(val('#pn')) : val('#pg'));
  const query = (f, typ) => {
    const neu = val('#pg') === '+', gruppe = !!val('#pg');
    return `name=${encodeURIComponent(f.name)}&typ=${encodeURIComponent(typ || val('#pt'))}&modus=${$('#pv').checked ? 'voll' : 'delta'}&reihe=${encodeURIComponent(reihe())}`
      + `${neu ? `&reiheName=${encodeURIComponent(val('#pn'))}` : ''}${gruppe ? '&gruppe=1' : ''}&modell=${encodeURIComponent(val('#pmo'))}&produktart=${val('#pa')}&kategorie=${encodeURIComponent(val('#pk'))}`;
  };
  const dateien = () => {
    const fs = [...$('#pf').files];
    if (!fs.length) { toast('Bitte zuerst eine oder mehrere Dateien wählen.', { kind: 'err' }); return null; }
    if (val('#pg') === '+' && !reiheCode(val('#pn'))) { toast('Bitte der neuen Produktgruppe einen Namen geben.', { kind: 'err' }); return null; }
    return fs;
  };
  const senden = async (weg, f, typ) => api(`/api/intern/pim/${weg}?${query(f, typ)}`, { method: 'POST', raw: await f.arrayBuffer(), headers: { 'Content-Type': 'application/octet-stream' } });
  const block = (name, r) => {
    const z = r.zaehler, ab = (r.abgleich || []).filter(a => a.fehler || !a.unveraendert);
    return `<h3>${esc(name)}: ${esc(TYPEN[r.typ] || r.typ)}${r.reihe ? ` · ${esc(r.reihe)}` : ''}</h3>
      <p>${z.zeilen} Zeilen · <b>${z.neu}</b> neu · <b>${z.aktualisiert}</b> geändert · <b>${z.unveraendert}</b> unverändert · <b>${z.fehlerhaft}</b> fehlerhaft${z.deaktiviert ? ` · <b>${z.deaktiviert}</b> ${r.vorschau ? 'werden entfernt' : 'entfernt'}` : ''}${z.unvollstaendig ? ` · <b>${z.unvollstaendig}</b> nur als Referenz` : ''}${z.doppelt ? ` · ${z.doppelt} doppelt` : ''}</p>`
      + ab.map(a => (a.fehler ? noteBox('warn', `Produkt „${esc(a.name)}“ nicht abgeglichen`, esc(a.fehler))
        : `<p><b>Konfigurator:</b> Produkt „${esc(a.name)}“ ${a.neu ? 'angelegt' : 'aktualisiert'} (Version ${a.version}) – ${a.artikel} Ausführungen${a.hinzu.length ? ` · neu: ${liste(a.hinzu)}` : ''}${a.entfallen.length ? ` · entfallen: ${liste(a.entfallen)}` : ''}${a.preiseGeaendert ? ` · ${a.preiseGeaendert} Preise geändert` : ''}</p>`)).join('')
      + (r.meldungen.length ? `<details${r.meldungen.some(m => m.stufe === 'fehler') ? ' open' : ''}><summary>${r.meldungen.length} Meldungen</summary><table class="vtable"><thead><tr><th>Stufe</th><th>Zeile</th><th>Code</th><th>Meldung</th></tr></thead><tbody>${r.meldungen.map(m => `<tr><td>${STUFE[m.stufe] || ''}</td><td>${m.zeile || ''}</td><td>${esc(m.code || '')}</td><td>${esc(m.text)}</td></tr>`).join('')}</tbody></table></details>` : '');
  };
  const fehlerBlock = (name, e) => noteBox('err', esc(name), `${esc(e.message || 'Die Datei konnte nicht gelesen werden.')}${e.hint || e.hinweis ? ` ${esc(e.hint || e.hinweis)}` : ''}`);
  const verlauf = async () => {
    const r = await api('/api/intern/pim/importe');
    $('#hist').innerHTML = r.items.length ? `<table class="vtable" style="margin:0"><thead><tr><th style="padding-left:18px">Zeit</th><th>Datei</th><th>Art</th><th>Umfang</th><th>Ergebnis</th><th>Von</th></tr></thead><tbody>${r.items.map(i => `<tr><td style="padding-left:18px">${esc(fmtDateTime(i.am))}</td><td>${esc(i.datei)}</td><td>${esc(TYPEN[i.typ] || i.typ)}</td><td>${i.modus === 'voll' ? 'vollständig' : 'Teilimport'}${i.reihe ? ` · ${esc(i.reihe)}` : ''}</td><td>${esc(i.status.replace('_', ' '))}: ${i.zaehler.neu || 0} neu, ${i.zaehler.aktualisiert || 0} geändert, ${i.zaehler.deaktiviert || 0} entfernt, ${i.zaehler.fehlerhaft || 0} fehlerhaft</td><td>${esc(i.von)}</td></tr>`).join('')}</tbody></table>`
      : noteBox('info', 'Noch kein Import', 'Sobald eine Datei importiert wurde, erscheint sie hier.');
  };
  const zurueck = () => { $('#run').disabled = true; geprueft = []; };
  $('#pf').onchange = () => { zurueck(); $('#out').innerHTML = ''; };
  $('#pg').onchange = () => { $('#pnf').hidden = val('#pg') !== '+'; zurueck(); };
  for (const id of ['#pn', '#pv', '#pt', '#pmo', '#pa', '#pk']) $(id).addEventListener('change', zurueck);
  $('#check').onclick = async () => {
    const fs = dateien(); if (!fs) return;
    zurueck();
    let html = '', ok = [];
    for (const f of fs) {
      try { const r = await senden('pruefen', f); html += block(f.name, r); ok.push({ datei: f, typ: r.typ }); }
      catch (e) { html += fehlerBlock(f.name, e); }
    }
    geprueft = ok.sort((a, b) => (FOLGE[a.typ] ?? 9) - (FOLGE[b.typ] ?? 9));
    $('#out').innerHTML = `<p class="small muted">Vorschau – es wurde noch nichts geändert.</p>${html}`;
    $('#run').disabled = !geprueft.length || geprueft.length !== fs.length;
  };
  $('#run').onclick = async () => {
    if (!geprueft.length) return;
    $('#run').disabled = true;
    let html = '', fehler = 0;
    for (const g of geprueft) {
      try { html += block(g.datei.name, await senden('importieren', g.datei, g.typ)); }
      catch (e) { fehler++; html += fehlerBlock(g.datei.name, e); }
    }
    $('#out').innerHTML = html;
    geprueft = [];
    toast(fehler ? 'Nicht alle Dateien konnten übernommen werden.' : 'Daten übernommen.', { kind: fehler ? 'err' : 'ok' });
    await Promise.all([verlauf(), sap(), gruppen(), zubehoer()]);
  };
  /* ---------- 2. Produktgruppen ---------- */
  const gruppen = async () => {
    const r = await api('/api/intern/pim/gruppen');
    const wahl = val('#pg'), zwahl = val('#zr');
    $('#pg').innerHTML = `<option value="">automatisch erkennen</option>${r.items.map(g => `<option value="${esc(g.reihe)}">${esc(g.produktName || g.name || g.reihe)}</option>`).join('')}<option value="+">Neue Produktgruppe …</option>`;
    $('#pg').value = [...$('#pg').options].some(o => o.value === wahl) ? wahl : '';
    $('#zr').innerHTML = `<option value="">alle Produktgruppen</option>${r.items.map(g => `<option value="${esc(g.reihe)}">${esc(g.produktName || g.name || g.reihe)}</option>`).join('')}`;
    $('#zr').value = [...$('#zr').options].some(o => o.value === zwahl) ? zwahl : '';
    $('#pmo').innerHTML = `<option value="">automatisch aus den Bestellnummern</option>${r.modelle.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}`;
    const modellName = id => (r.modelle.find(m => m.id === id) || {}).name || id;
    $('#grp').innerHTML = r.items.length ? `<div class="tscroll"><table class="vtable"><thead><tr><th>Produktgruppe</th><th>Artikel in ANTEROS</th><th>Im Konfigurator</th><th>Zubehör</th><th>Grundmodell</th><th>Einstellungen</th><th></th></tr></thead><tbody>${r.items.map(g => `<tr data-reihe="${esc(g.reihe)}">
        <td><b>${esc(g.produktName || g.name || g.reihe)}</b><br><span class="small muted">Reihe ${esc(g.reihe)}</span></td>
        <td>${g.artikelAktiv} aktiv${g.artikelGesamt > g.artikelAktiv ? `<br><span class="small muted">${g.artikelGesamt - g.artikelAktiv} entfallen</span>` : ''}</td>
        <td>${g.produkt ? `${g.produkt.ausfuehrungen} Ausführungen<br><span class="small muted">Version ${g.produkt.version || '–'}${g.produkt.entwurfOffen ? ' · Entwurf offen' : ''}</span>` : '<span class="muted">noch kein Produkt</span>'}</td>
        <td>${g.zubehoer} Artikel<br><span class="small muted">bei ${g.schraenkeMitZubehoer} von ${g.artikelAktiv} Schränken</span></td>
        <td><select data-f="modell" aria-label="Grundmodell" style="min-width:190px"><option value="">automatisch${g.produkt && !g.modell ? ` (${esc(modellName(g.produkt.modell))})` : ''}</option>${r.modelle.map(m => `<option value="${esc(m.id)}"${m.id === g.modell ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></td>
        <td style="min-width:250px">${kreuz(`data-f="autoAbgleich"${g.autoAbgleich ? ' checked' : ''}`, 'nach jedem Import abgleichen')}${kreuz(`data-f="preise"${g.preise ? ' checked' : ''}`, 'Listenpreise aus ANTEROS übernehmen')}</td>
        <td style="white-space:nowrap"><button class="btn ghost" data-f="ab">${g.produktId ? 'Jetzt abgleichen' : 'Als Produkt anlegen'}</button></td></tr>`).join('')}</tbody></table></div><div id="gout" role="status" aria-live="polite"></div>`
      : noteBox('info', 'Noch keine Produktgruppe', 'Oben die Exporte wählen, bei „Produktgruppe“ „Neue Produktgruppe …“ wählen und einen Namen vergeben.');
    for (const tr of $('#grp').querySelectorAll('tr[data-reihe]')) {
      const code = tr.dataset.reihe, weg = `/api/intern/pim/gruppen/${encodeURIComponent(code)}`;
      const zeigen = a => { $('#gout').innerHTML = a.unveraendert ? `<p>„${esc(a.name)}“: unverändert – Version ${a.version} gilt weiter.</p>` : `<p>„${esc(a.name)}“ ${a.neu ? 'angelegt' : 'aktualisiert'} und veröffentlicht (Version ${a.version}): ${a.artikel} Ausführungen${a.hinzu.length ? ` · neu: ${liste(a.hinzu)}` : ''}${a.entfallen.length ? ` · entfallen: ${liste(a.entfallen)}` : ''}${a.preiseGeaendert ? ` · ${a.preiseGeaendert} Preise geändert` : ''}</p>${a.uebersprungen.length ? `<p class="small muted">Nicht im Konfigurator: ${a.uebersprungen.map(u => `${esc(u.code)} (${esc(u.grund)})`).join(', ')}</p>` : ''}`; };
      const setzen = async body => { try { const a = await api(weg, { method: 'PUT', body }); await gruppen(); if (a.artikel !== undefined) zeigen(a); toast('Gespeichert.', { kind: 'ok' }); } catch (e) { fail(e); await gruppen(); } };
      tr.querySelector('[data-f=modell]').onchange = e => setzen({ modell: e.target.value });
      tr.querySelector('[data-f=autoAbgleich]').onchange = e => setzen({ autoAbgleich: e.target.checked, abgleichen: false });
      tr.querySelector('[data-f=preise]').onchange = e => setzen({ preise: e.target.checked });
      tr.querySelector('[data-f=ab]').onclick = () => setzen({});
    }
  };
  /* ---------- 3. Zubehörgruppen ---------- */
  let zdaten = null;
  const zubehoerZeigen = () => {
    const r = zdaten, such = val('#zs').toLowerCase();
    const items = r.items.filter(i => (!$('#zo').checked || i.offen) && (!such || `${i.code} ${i.name}`.toLowerCase().includes(such)));
    const optionen = i => Object.entries(r.kategorien).map(([cat, name]) => `<optgroup label="${esc(name)}">${(r.untergruppen[cat] || []).map(sub => `<option value="${esc(cat)}|${esc(sub)}"${i.cat === cat && i.sub === sub ? ' selected' : ''}>${esc(name)} › ${esc(sub)}</option>`).join('')}<option value="${esc(cat)}|+">${esc(name)} › neue Untergruppe …</option></optgroup>`).join('');
    $('#zub').innerHTML = r.items.length ? `<p class="small muted">${r.anzahl} Artikel${r.offen ? ` · <b>${r.offen}</b> ohne passende Gruppe (stehen unter „Weiteres Zubehör“)` : ' · alle eingeordnet'}${items.length !== r.items.length ? ` · ${items.length} angezeigt` : ''}</p>
      <div class="tscroll" style="max-height:520px;overflow:auto"><table class="vtable"><thead><tr><th>Artikel</th><th>Gruppe im Konfigurator</th><th>Eingeordnet</th><th>Anbieten</th></tr></thead><tbody>${items.map(i => `<tr data-code="${esc(i.code)}">
        <td><b>${esc(i.name || i.code)}</b><br><span class="small muted">${esc(i.code)} · bei ${i.schraenke} ${i.schraenke === 1 ? 'Schrank' : 'Schränken'}</span></td>
        <td><select data-f="g" aria-label="Gruppe" style="min-width:260px">${optionen(i)}</select></td>
        <td>${i.offen ? '<b>offen</b>' : esc(QUELLE[i.quelle] || i.quelle)}${i.quelle !== 'regel' ? ' <button class="btn ghost" data-f="r" title="Wieder automatisch einordnen">zurücksetzen</button>' : ''}</td>
        <td style="min-width:150px">${kreuz(`data-f="a"${i.ausgeblendet ? '' : ' checked'}`, 'im Konfigurator')}</td></tr>`).join('')}</tbody></table></div>`
      : noteBox('info', 'Noch kein Zubehör', 'Zubehör erscheint, sobald ein Export mit Zubehör-Beziehungen eingespielt wurde.');
    for (const tr of $('#zub').querySelectorAll('tr[data-code]')) {
      const code = tr.dataset.code;
      const setzen = async item => { try { await api('/api/intern/pim/zubehoer-gruppen', { method: 'PUT', body: { items: [{ code, ...item }] } }); toast('Gespeichert.', { kind: 'ok' }); } catch (e) { fail(e); } await zubehoer(); };
      tr.querySelector('[data-f=g]').onchange = e => {
        let [cat, sub] = e.target.value.split('|');
        if (sub === '+') { sub = (window.prompt('Name der neuen Untergruppe (z. B. Steckdosenleisten):') || '').trim(); if (!sub) { zubehoerZeigen(); return; } }
        setzen({ cat, sub });
      };
      tr.querySelector('[data-f=a]').onchange = e => setzen({ ausblenden: !e.target.checked });
      const rb = tr.querySelector('[data-f=r]'); if (rb) rb.onclick = () => setzen({ zuruecksetzen: true });
    }
  };
  const zubehoer = async () => { zdaten = await api(`/api/intern/pim/zubehoer-gruppen?reihe=${encodeURIComponent(val('#zr'))}`); zubehoerZeigen(); };
  $('#zr').onchange = () => zubehoer().catch(fail);
  $('#zo').onchange = zubehoerZeigen; $('#zs').oninput = zubehoerZeigen;
  const sap = async () => {
    const r = await api('/api/intern/pim/sap-merkmale');
    $('#sap').innerHTML = r.items.length ? `<p class="small muted">${r.items.length} Merkmale mit ${r.items.reduce((n, m) => n + m.werte.length, 0)} Werten.</p><div class="tscroll"><table class="vtable"><thead><tr><th>Klasse</th><th>Merkmal</th><th>Werte</th></tr></thead><tbody>${r.items.map(m => `<tr><td>${esc(m.klasse)}</td><td><b>${esc(m.merkmal)}</b><br><span class="small muted">${esc(m.bezeichnung)}</span></td><td>${m.werte.map(w => esc(w.bezeichnung ? `${w.wert} – ${w.bezeichnung}` : w.wert)).join('<br>')}</td></tr>`).join('')}</tbody></table></div>`
      : noteBox('info', 'Noch keine SAP-Liste', 'Oben die Liste aus SAP wählen (XLSX oder CSV mit Spalten wie „Merkmal“, „Merkmalbezeichnung“, „Wert“, „Wertbezeichnung“, optional „Klasse“), dann Prüfen und Übernehmen.');
  };
  await Promise.all([verlauf(), sap(), gruppen()]);
  await zubehoer();
}
