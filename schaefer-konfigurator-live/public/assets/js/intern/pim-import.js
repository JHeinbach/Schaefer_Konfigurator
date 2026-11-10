/* =====================================================================
   Mitarbeiterbereich IT Systems – ANTEROS-Daten (Einspielen, Produktgruppen, Zubehör zuordnen)
   ---------------------------------------------------------------------
   Inhalt
     0. Aufbau: Reiter (Einspielen · Produktgruppen · Zubehör · SAP · Verlauf), gemerkt in der Adresse (?bereich=)
     1. Einspielen: Dateien ablegen oder wählen → Prüfen (schreibt nichts) → Übernehmen. Art der Datei und Produktreihe
        werden erkannt; Reihenfolge Reihe → Produkte → Zubehör. Der Server gleicht danach die Produkte selbst ab.
     2. Produktgruppen: je Produktreihe eine Karte (Stand, Grundmodell, automatischer Abgleich, Preise, Abgleich von Hand)
     3. Zubehör zuordnen: Boxen je Bereich des Konfigurators mit Untergruppen; Artikel per Ziehen verschieben
        (Zeiger: Maus, Stift, Finger), per Klick auswählen und in der Detailspalte verschieben, ausblenden, zurücksetzen.
        Jede Änderung wird sofort gespeichert und lässt sich über die Meldung rückgängig machen.
     4. SAP-Konfigurationsmöglichkeiten (Übersicht) und Importverlauf
   Die Dateien gehen roh an /api/intern/pim/pruefen bzw. /importieren; der Server prüft alles selbst.
   ===================================================================== */
import { pageHead, noteBox, fail, esc, api, toast, $ } from './app.js';
import { fmtDateTime, icon } from '../ui.js';

const TYPEN = { produkte: 'Produkte', relationen: 'Zubehör-Beziehungen', reihe: 'Produktreihe', 'sap-merkmale': 'SAP-Konfigurationsmöglichkeiten' };
const STUFE = { fehler: 'Fehler', warnung: 'Warnung', hinweis: 'Hinweis' };
const FOLGE = { reihe: 0, produkte: 1, relationen: 2, 'sap-merkmale': 3 };
const QUELLE = { regel: 'automatisch nach dem Namen', manuell: 'von Hand', ki: 'per KI' };
const CAT_ICON = { acc: 'settings', inner: 'layers', cable: 'link', power: 'sun', cooling: 'rotate', monitor: 'eye', security: 'lock', contain: 'grid', network: 'table' };
const REITER = [['einspielen', 'Einspielen', 'upload'], ['gruppen', 'Produktgruppen', 'box'], ['zubehoer', 'Zubehör zuordnen', 'layers'], ['sap', 'SAP-Merkmale', 'sap'], ['verlauf', 'Verlauf', 'clock']];
/** Kennung einer neuen Reihe aus ihrem Namen (wie reiheCodeAus auf dem Server) */
const reiheCode = name => String(name).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50);
const liste = (xs, n = 8) => xs.slice(0, n).map(esc).join(', ') + (xs.length > n ? ` … (${xs.length})` : '');
const schalter = (attr, text) => `<label class="sw"><input type="checkbox" ${attr}><span>${text}</span></label>`;
const kopf = (ic, titel, text, acts = '') => `<div class="area-h"><span class="ic">${icon(ic)}</span><div><h2>${titel}</h2>${text ? `<p>${text}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Fläche kurz aufleuchten lassen (gespeichert, abgelegt) */
const leuchte = el => { if (!el) return; el.classList.remove('saved'); void el.offsetWidth; el.classList.add('saved'); };
const abgleichText = a => `${a.artikel} Ausführungen${a.hinzu.length ? ` · neu: ${liste(a.hinzu)}` : ''}${a.entfallen.length ? ` · entfallen: ${liste(a.entfallen)}` : ''}${a.preiseGeaendert ? ` · ${a.preiseGeaendert} Preise geändert` : ''}`;

export async function render(el) {
  el.innerHTML = pageHead({ title: 'ANTEROS-Daten', lead: 'Gepflegt wird nur in ANTEROS. Hier werden die Exporte eingespielt – Ausführungen, Zubehör und Preise im Konfigurator folgen von selbst.' })
    + `<div class="tabs" role="tablist" aria-label="Bereiche">${REITER.map(([id, name, ic]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="false">${icon(ic)}<span>${name}</span><span class="cnt" data-cnt="${id}" hidden></span></button>`).join('')}<span class="thumb" aria-hidden="true"></span></div>
    <div class="tabpanel" data-panel="einspielen" role="tabpanel"><section class="card area">
      ${kopf('upload', 'Daten einspielen', 'Alle Exporte auf einmal: Produkte der Reihe, Zubehör-Beziehungen, optional die Produktreihe.')}
      <div class="area-b">
        <div class="flow" id="flow"><span class="st on" data-st="1"><i>1</i>Dateien wählen</span><span class="ln"></span><span class="st" data-st="2"><i>2</i>Prüfen</span><span class="ln"></span><span class="st" data-st="3"><i>3</i>Übernehmen</span></div>
        <label class="drop" id="dz"><span class="ic">${icon('upload')}</span><b>Exporte hierher ziehen</b><span>oder klicken und auswählen · XLSX, CSV oder XML · mehrere auf einmal</span><input type="file" id="pf" accept=".xlsx,.csv,.xml" multiple aria-label="Dateien aus ANTEROS"></label>
        <div class="files" id="fl"></div>
        <div class="setrow">
          <div class="field"><label for="pg">Produktgruppe</label><select id="pg"><option value="">automatisch erkennen</option></select></div>
          <div class="field" id="pnf" hidden><label for="pn">Name der neuen Produktgruppe</label><input id="pn" placeholder="z. B. IS-1 Netzwerkracks" autocomplete="off" maxlength="120"></div>
          ${schalter('id="pv" checked', 'Vollständiger Stand – was im Export fehlt, verschwindet aus dem Konfigurator')}
        </div>
        <details style="margin-top:14px"><summary class="small muted" style="cursor:pointer">Weitere Angaben (selten nötig)</summary><div class="grid2" style="margin-top:12px">
          <div class="field"><label for="pt">Art der Datei</label><select id="pt"><option value="">automatisch erkennen</option><option value="produkte">Produkte (Stammdaten)</option><option value="relationen">Zubehör-Beziehungen</option><option value="reihe">Produktreihe</option><option value="sap-merkmale">SAP-Konfigurationsmöglichkeiten (Merkmal/Wert)</option></select></div>
          <div class="field"><label for="pmo">Grundmodell (3D und Regeln)</label><select id="pmo"><option value="">automatisch aus den Bestellnummern</option></select></div>
          <div class="field"><label for="pa">Art der Artikel</label><select id="pa"><option value="">wie bisher / Standard</option><option value="schrank">Schränke (Hauptprodukte)</option><option value="zubehoer">Zubehör</option></select></div>
          <div class="field"><label for="pk">Kategorie (optional)</label><input id="pk" placeholder="Betriebseinrichtungen/Serverschränke/IS-1 Racks"></div>
        </div></details>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px"><button class="btn ghost" id="check" disabled>${icon('search')} Prüfen</button><button class="btn primary" id="run" disabled>${icon('check')} Übernehmen</button></div>
        <div id="out" role="status" aria-live="polite" style="margin-top:16px"></div>
      </div></section>
      <p class="small muted" style="margin:14px 4px 0">Gelöscht wird nie: Ein späterer Export bringt Artikel zurück. Zuordnungen von Hand (Zubehörgruppen, 3D-Modelle, Regeln) bleiben bei jedem Einspielen erhalten.</p></div>
    <div class="tabpanel" data-panel="gruppen" role="tabpanel" hidden><div id="grp" class="pg"></div></div>
    <div class="tabpanel" data-panel="zubehoer" role="tabpanel" hidden>
      <div class="zbar"><select id="zr" class="input" aria-label="Produktgruppe"><option value="">alle Produktgruppen</option></select>
        <label class="search">${icon('search')}<input id="zs" class="input" type="search" placeholder="Nummer oder Name suchen" aria-label="Zubehör suchen"></label><span class="sum" id="zsum"></span></div>
      <div class="zwrap"><div id="zub"></div><aside class="inspect" id="zin" aria-live="polite"></aside></div></div>
    <div class="tabpanel" data-panel="sap" role="tabpanel" hidden><section class="card area">${kopf('sap', 'SAP-Konfigurationsmöglichkeiten', 'Merkmale und Werte aus SAP. Die Liste wird wie ein Export unter „Einspielen“ hochgeladen.')}<div class="area-b" id="sap"></div></section></div>
    <div class="tabpanel" data-panel="verlauf" role="tabpanel" hidden><section class="card area">${kopf('clock', 'Importverlauf', 'Jeder Lauf mit Ergebnis – zuletzt eingespielte zuerst.')}<div id="hist"></div></section></div>`;
  const val = id => $(id).value.trim();

  /* ---------- 0. Reiter ---------- */
  const tabs = el.querySelector('.tabs'), thumb = tabs.querySelector('.thumb');
  const marker = () => { const b = tabs.querySelector('[aria-selected="true"]'); if (!b) return; thumb.style.width = `${b.offsetWidth}px`; thumb.style.transform = `translateX(${b.offsetLeft}px)`; };
  const zeigeReiter = (id, merken = true) => {
    if (!REITER.some(r => r[0] === id)) id = 'einspielen';
    for (const b of tabs.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === id));
    for (const p of el.querySelectorAll('[data-panel]')) p.hidden = p.dataset.panel !== id;
    marker();
    tabs.querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    if (merken) { const u = new URL(location.href); u.searchParams.set('bereich', id); history.replaceState(history.state, '', u); }
  };
  for (const b of tabs.querySelectorAll('[data-tab]')) b.onclick = () => zeigeReiter(b.dataset.tab);
  const zaehler = (id, n) => { const c = tabs.querySelector(`[data-cnt="${id}"]`); c.textContent = n || ''; c.hidden = !n; requestAnimationFrame(marker); };
  const beiGroesse = new ResizeObserver(marker); beiGroesse.observe(tabs);
  document.fonts?.ready.then(marker);

  /* ---------- 1. Einspielen ---------- */
  let dateien = [], geprueft = [];   // gewählte Dateien; geprüfte in Einspielreihenfolge [{ datei, typ }]
  const schritt = n => { for (const s of el.querySelectorAll('#flow .st')) { const k = Number(s.dataset.st); s.classList.toggle('on', k === n); s.classList.toggle('done', k < n); s.querySelector('i').innerHTML = k < n ? '✓' : String(k); } };
  const zurueck = () => { geprueft = []; $('#run').disabled = true; $('#check').disabled = !dateien.length; schritt(dateien.length ? 2 : 1); };
  const dateiListe = () => {
    $('#fl').innerHTML = dateien.map((f, i) => `<span class="filechip pop-in">${icon('file', 's')}<span>${esc(f.name)}</span>${f._typ ? `<span class="ty">${esc(TYPEN[f._typ] || f._typ)}</span>` : ''}<button type="button" data-weg="${i}" aria-label="${esc(f.name)} entfernen">${icon('x')}</button></span>`).join('');
    for (const b of $('#fl').querySelectorAll('[data-weg]')) b.onclick = () => { dateien.splice(Number(b.dataset.weg), 1); $('#out').innerHTML = ''; dateiListe(); zurueck(); };
  };
  const dazu = liste2 => {
    for (const f of liste2) { if (!/\.(xlsx|csv|xml|txt)$/i.test(f.name)) { toast(`„${f.name}“ ist keine XLSX-, CSV- oder XML-Datei.`, { kind: 'err' }); continue; } if (!dateien.some(d => d.name === f.name && d.size === f.size)) dateien.push(f); }
    $('#out').innerHTML = ''; dateiListe(); zurueck();
  };
  $('#pf').onchange = e => { dazu([...e.target.files]); e.target.value = ''; };
  const dz = $('#dz');
  for (const t of ['dragenter', 'dragover']) dz.addEventListener(t, e => { e.preventDefault(); dz.classList.add('over'); });
  for (const t of ['dragleave', 'drop']) dz.addEventListener(t, e => { e.preventDefault(); dz.classList.remove('over'); });
  dz.addEventListener('drop', e => dazu([...(e.dataTransfer?.files || [])]));
  const reihe = () => (val('#pg') === '+' ? reiheCode(val('#pn')) : val('#pg'));
  const query = (f, typ) => {
    const neu = val('#pg') === '+', gruppe = !!val('#pg');
    return `name=${encodeURIComponent(f.name)}&typ=${encodeURIComponent(typ || val('#pt'))}&modus=${$('#pv').checked ? 'voll' : 'delta'}&reihe=${encodeURIComponent(reihe())}`
      + `${neu ? `&reiheName=${encodeURIComponent(val('#pn'))}` : ''}${gruppe ? '&gruppe=1' : ''}&modell=${encodeURIComponent(val('#pmo'))}&produktart=${val('#pa')}&kategorie=${encodeURIComponent(val('#pk'))}`;
  };
  const senden = async (weg, f, typ) => api(`/api/intern/pim/${weg}?${query(f, typ)}`, { method: 'POST', raw: await f.arrayBuffer(), headers: { 'Content-Type': 'application/octet-stream' } });
  const block = (name, r) => {
    const z = r.zaehler, ab = (r.abgleich || []).filter(a => a.fehler || !a.unveraendert), ruhe = (r.abgleich || []).filter(a => !a.fehler && a.unveraendert);
    const chip = (n, text, cls = '') => (n ? `<span class="${cls}"><b>${n}</b> ${text}</span>` : '');
    return `<div class="result rise-in"><h3>${icon('file', 's')}${esc(name)} <span class="badge plain blau">${esc(TYPEN[r.typ] || r.typ)}</span>${r.reihe ? `<span class="badge plain grau">${esc(r.reihe)}</span>` : ''}</h3>
      <div class="nums"><span><b>${z.zeilen}</b> Zeilen</span>${chip(z.neu, 'neu')}${chip(z.aktualisiert, 'geändert')}${chip(z.unveraendert, 'unverändert')}${chip(z.deaktiviert, r.vorschau ? 'werden entfernt' : 'entfernt', 'weg')}${chip(z.fehlerhaft, 'fehlerhaft', 'bad')}${chip(z.unvollstaendig, 'nur als Referenz')}${chip(z.doppelt, 'doppelt')}</div>`
      + ab.map(a => (a.fehler ? `<div class="konf" style="background:var(--warn-soft)">${icon('warn')}<div><b>Produkt „${esc(a.name)}“ nicht abgeglichen.</b> ${esc(a.fehler)}</div></div>`
        : `<div class="konf">${icon('ok')}<div><b>Im Konfigurator:</b> „${esc(a.name)}“ ${a.neu ? 'angelegt' : 'aktualisiert'} (Version ${a.version}) – ${abgleichText(a)}</div></div>`)).join('')
      + (!r.vorschau && !ab.length && ruhe.length ? `<p class="small muted" style="margin-top:8px">Im Konfigurator ändert sich nichts – ${ruhe.map(a => `„${esc(a.name)}“`).join(', ')} ${ruhe.length === 1 ? 'ist' : 'sind'} auf dem Stand.</p>` : '')
      + (r.meldungen.length ? `<details${r.meldungen.some(m => m.stufe === 'fehler') ? ' open' : ''}><summary>${r.meldungen.length} ${r.meldungen.length === 1 ? 'Meldung' : 'Meldungen'}</summary><div class="tscroll"><table class="vtable"><thead><tr><th>Stufe</th><th>Zeile</th><th>Code</th><th>Meldung</th></tr></thead><tbody>${r.meldungen.map(m => `<tr><td>${STUFE[m.stufe] || ''}</td><td>${m.zeile || ''}</td><td>${esc(m.code || '')}</td><td>${esc(m.text)}</td></tr>`).join('')}</tbody></table></div></details>` : '') + '</div>';
  };
  const fehlerBlock = (name, e) => `<div class="result err rise-in"><h3>${icon('warn', 's')}${esc(name)}</h3><p>${esc(e.message || 'Die Datei konnte nicht gelesen werden.')}${e.hint || e.hinweis ? ` ${esc(e.hint || e.hinweis)}` : ''}</p></div>`;
  const beschaeftigt = (btn, an) => { btn.disabled = an; btn.dataset.alt ??= btn.innerHTML; btn.innerHTML = an ? `<span class="spinner"></span> ${btn.textContent.trim()}` : btn.dataset.alt; };
  $('#pg').onchange = () => { $('#pnf').hidden = val('#pg') !== '+'; if (val('#pg') === '+') $('#pn').focus(); zurueck(); };
  for (const id of ['#pn', '#pv', '#pt', '#pmo', '#pa', '#pk']) $(id).addEventListener('change', zurueck);
  $('#check').onclick = async () => {
    if (!dateien.length) return;
    if (val('#pg') === '+' && !reiheCode(val('#pn'))) { toast('Bitte der neuen Produktgruppe einen Namen geben.', { kind: 'err' }); $('#pn').focus(); return; }
    geprueft = []; beschaeftigt($('#check'), true);
    let html = ''; const ok = [];
    for (const f of dateien) {
      try { const r = await senden('pruefen', f); f._typ = r.typ; html += block(f.name, r); ok.push({ datei: f, typ: r.typ }); }
      catch (e) { html += fehlerBlock(f.name, e); }
    }
    beschaeftigt($('#check'), false);
    geprueft = ok.sort((a, b) => (FOLGE[a.typ] ?? 9) - (FOLGE[b.typ] ?? 9));
    dateiListe();
    const alles = geprueft.length === dateien.length;
    $('#out').innerHTML = `<p class="small muted" style="margin-bottom:10px">${alles ? 'Vorschau – es wurde noch nichts geändert. Passt alles, dann „Übernehmen“.' : 'Nicht alle Dateien sind lesbar. Bitte die markierte Datei entfernen oder ersetzen.'}</p>${html}`;
    $('#run').disabled = !alles; schritt(alles ? 3 : 2);
  };
  $('#run').onclick = async () => {
    if (!geprueft.length) return;
    beschaeftigt($('#run'), true); $('#check').disabled = true;
    let html = '', fehler = 0;
    for (const g of geprueft) {
      try { html += block(g.datei.name, await senden('importieren', g.datei, g.typ)); }
      catch (e) { fehler++; html += fehlerBlock(g.datei.name, e); }
    }
    beschaeftigt($('#run'), false); $('#run').disabled = true;
    $('#out').innerHTML = html;
    geprueft = []; dateien = []; dateiListe(); schritt(4); $('#check').disabled = true;
    toast(fehler ? 'Nicht alle Dateien konnten übernommen werden.' : 'Daten übernommen – der Konfigurator ist auf dem neuen Stand.', { kind: fehler ? 'err' : 'ok' });
    await Promise.all([verlauf(), sap(), gruppen(), zubehoer()]);
  };

  /* ---------- 2. Produktgruppen ---------- */
  const gruppen = async () => {
    const r = await api('/api/intern/pim/gruppen');
    const wahl = val('#pg'), zwahl = val('#zr');
    const opts = r.items.map(g => `<option value="${esc(g.reihe)}">${esc(g.produktName || g.name || g.reihe)}</option>`).join('');
    $('#pg').innerHTML = `<option value="">automatisch erkennen</option>${opts}<option value="+">Neue Produktgruppe …</option>`;
    $('#pg').value = [...$('#pg').options].some(o => o.value === wahl) ? wahl : '';
    $('#zr').innerHTML = `<option value="">alle Produktgruppen</option>${opts}`;
    $('#zr').value = [...$('#zr').options].some(o => o.value === zwahl) ? zwahl : '';
    $('#pmo').innerHTML = `<option value="">automatisch aus den Bestellnummern</option>${r.modelle.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}`;
    const modellName = id => (r.modelle.find(m => m.id === id) || {}).name || id;
    $('#grp').innerHTML = r.items.length ? r.items.map(g => `<section class="card area" data-reihe="${esc(g.reihe)}">
        ${kopf('box', esc(g.produktName || g.name || g.reihe), `Reihe ${esc(g.reihe)}${g.produkt ? ` · ${esc(modellName(g.produkt.modell))}` : ''}`,
    `${g.produkt?.entwurfOffen ? '<span class="badge gelb">Entwurf offen</span>' : g.produkt ? '<span class="badge gruen">im Konfigurator</span>' : '<span class="badge grau">noch kein Produkt</span>'}<button class="btn ${g.produktId ? 'ghost' : 'primary'}" data-f="ab">${icon('rotate')} ${g.produktId ? 'Jetzt abgleichen' : 'Als Produkt anlegen'}</button>`)}
        <div class="area-b"><div class="stat3">
          <div><div class="n">${g.artikelAktiv}</div><div class="l">Artikel in ANTEROS</div><div class="s">${g.artikelGesamt > g.artikelAktiv ? `${g.artikelGesamt - g.artikelAktiv} entfallen` : 'alle aktiv'}</div></div>
          <div><div class="n">${g.produkt ? g.produkt.ausfuehrungen : '–'}</div><div class="l">Ausführungen im Konfigurator</div><div class="s">${g.produkt ? `Version ${g.produkt.version || '–'}` : 'noch nicht angelegt'}</div></div>
          <div><div class="n">${g.zubehoer}</div><div class="l">Zubehörartikel</div><div class="s">bei ${g.schraenkeMitZubehoer} von ${g.artikelAktiv} Schränken hinterlegt</div></div></div>
          <div class="setrow"><div class="field"><label>Grundmodell (3D und Regeln)</label><select data-f="modell"><option value="">automatisch erkennen</option>${r.modelle.map(m => `<option value="${esc(m.id)}"${m.id === g.modell ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div>
            ${schalter(`data-f="autoAbgleich"${g.autoAbgleich ? ' checked' : ''}`, 'Nach jedem Einspielen abgleichen')}${schalter(`data-f="preise"${g.preise ? ' checked' : ''}`, 'Listenpreise aus ANTEROS übernehmen')}</div>
          <div data-f="out" role="status" aria-live="polite"></div></div></section>`).join('')
      : `<section class="card"><div class="empty-state">${icon('box')}<h3>Noch keine Produktgruppe</h3><p>Unter „Einspielen“ die Exporte wählen und bei „Produktgruppe“ „Neue Produktgruppe …“ einen Namen vergeben.</p></div></section>`;
    for (const karte of $('#grp').querySelectorAll('[data-reihe]')) {
      const code = karte.dataset.reihe, weg = `/api/intern/pim/gruppen/${encodeURIComponent(code)}`;
      const ergebnis = a => `<div class="result rise-in" style="margin-top:16px"><div class="konf" style="margin:0">${icon('ok')}<div>${a.unveraendert ? `Unverändert – Version ${a.version} gilt weiter.` : `<b>${a.neu ? 'Angelegt' : 'Aktualisiert'} und veröffentlicht</b> (Version ${a.version}) – ${abgleichText(a)}`}</div></div>${a.uebersprungen.length ? `<details><summary>${a.uebersprungen.length} Artikel nicht im Konfigurator</summary><p class="small muted" style="margin-top:6px">${a.uebersprungen.map(u => `${esc(u.code)} (${esc(u.grund)})`).join(', ')}</p></details>` : ''}</div>`;
      const setzen = async (body, btn) => {
        if (btn) beschaeftigt(btn, true);
        try {
          const a = await api(weg, { method: 'PUT', body });
          await gruppen();
          const neu = $('#grp').querySelector(`[data-reihe="${CSS.escape(code)}"]`);
          if (neu) { if (a.artikel !== undefined) neu.querySelector('[data-f=out]').innerHTML = ergebnis(a); leuchte(neu); }
          toast('Gespeichert.', { kind: 'ok', ms: 2200 });
        } catch (e) { fail(e); await gruppen(); }
      };
      karte.querySelector('[data-f=modell]').onchange = e => setzen({ modell: e.target.value });
      karte.querySelector('[data-f=autoAbgleich]').onchange = e => setzen({ autoAbgleich: e.target.checked, abgleichen: false });
      karte.querySelector('[data-f=preise]').onchange = e => setzen({ preise: e.target.checked });
      karte.querySelector('[data-f=ab]').onclick = e => setzen({}, e.currentTarget);
    }
  };

  /* ---------- 3. Zubehör zuordnen ---------- */
  let Z = null, gewaehlt = '';
  const artikel = code => Z.items.find(i => i.code === code);
  const zielName = (cat, sub) => `${Z.kategorien[cat] || cat} › ${sub}`;
  const speichern = items => api('/api/intern/pim/zubehoer-gruppen', { method: 'PUT', body: { items } });
  /** Positionen aller Artikel merken und nach dem Neuzeichnen von dort an den neuen Platz gleiten lassen */
  const gleiten = (neuZeichnen, start = {}) => {
    const alt = new Map([...$('#zub').querySelectorAll('.zitem')].map(n => [n.dataset.code, n.getBoundingClientRect()]));
    for (const [k, v] of Object.entries(start)) alt.set(k, v);
    neuZeichnen();
    if (ruhig()) return;
    for (const n of $('#zub').querySelectorAll('.zitem')) {
      const a = alt.get(n.dataset.code), b = n.getBoundingClientRect();
      if (!a) { n.classList.add('pop-in'); continue; }
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: Math.min(520, 240 + Math.hypot(dx, dy) * 0.35), easing: 'cubic-bezier(.22,1,.36,1)' });
    }
  };
  const brett = () => {
    const such = val('#zs').toLowerCase();
    const passt = i => !such || `${i.code} ${i.name}`.toLowerCase().includes(such);
    const pille = i => `<button type="button" class="zitem${passt(i) ? '' : ' matt'}" data-code="${esc(i.code)}" aria-pressed="${i.code === gewaehlt}" title="${esc(i.code)} · zum Verschieben ziehen, zum Ansehen klicken"><i class="grip"></i><span>${esc(i.name || i.code)}</span>${i.quelle !== 'regel' ? `<i class="q${i.quelle === 'ki' ? ' ki' : ''}"></i>` : ''}</button>`;
    const sicht = Z.items.filter(i => !i.ausgeblendet), offen = sicht.filter(i => i.offen), aus = Z.items.filter(i => i.ausgeblendet);
    const box = cat => {
      const eigene = sicht.filter(i => i.cat === cat && !i.offen), subs = Z.untergruppen[cat] || [];
      const belegt = [...new Set(eigene.map(i => i.sub))].sort((a, b) => subs.indexOf(a) - subs.indexOf(b)), frei = subs.filter(u => !belegt.includes(u));
      return `<section class="zbox" data-cat="${esc(cat)}"><div class="zbox-h"><span class="ic">${icon(CAT_ICON[cat] || 'box')}</span><h3>${esc(Z.kategorien[cat])}</h3><span class="n">${eigene.length}</span></div><div class="zbox-b">
        ${belegt.map(sub => { const it = eigene.filter(i => i.sub === sub); return `<div class="lane" data-drop="${esc(cat)}|${esc(sub)}"><div class="lane-h">${esc(sub)} <span class="n">${it.length}</span></div><div class="lane-items">${it.map(pille).join('')}</div></div>`; }).join('')}
        <div class="more">${frei.map(sub => `<button type="button" class="tgt" data-drop="${esc(cat)}|${esc(sub)}" title="Artikel hierher ziehen">${esc(sub)}</button>`).join('')}<button type="button" class="tgt neu" data-drop="${esc(cat)}|+">+ Neue Untergruppe</button></div></div></section>`;
    };
    const cats = Object.keys(Z.kategorien), voll = cats.filter(c => sicht.some(i => i.cat === c && !i.offen)), leer = cats.filter(c => !voll.includes(c));
    $('#zub').innerHTML = Z.items.length ? `<div class="zboard">
        ${offen.length ? `<section class="zbox offen"><div class="zbox-h"><span class="ic">${icon('flag')}</span><h3>Noch ohne passende Gruppe</h3><span class="n">${offen.length}</span></div><div class="zbox-b"><div class="lane"><div class="lane-h">In eine Gruppe ziehen – bis dahin stehen sie unter „Weiteres Zubehör“</div><div class="lane-items">${offen.map(pille).join('')}</div></div></div></section>` : ''}
        ${[...voll, ...leer].map(box).join('')}
        <section class="zbox aus"><div class="zbox-h"><span class="ic">${icon('eyeOff')}</span><h3>Nicht im Konfigurator anbieten</h3><span class="n">${aus.length}</span></div><div class="zbox-b"><div class="lane${aus.length ? '' : ' leer'}" data-drop="aus"><div class="lane-items">${aus.map(pille).join('')}</div></div></div></section></div>`
      : `<section class="card"><div class="empty-state">${icon('layers')}<h3>Noch kein Zubehör</h3><p>Zubehör erscheint, sobald ein Export mit Zubehör-Beziehungen eingespielt wurde.</p></div></section>`;
    const treffer = Z.items.filter(passt).length;
    $('#zsum').innerHTML = `${Z.items.length} Artikel${such ? ` · <b>${treffer}</b> gefunden` : ''}${offen.length ? ` · <b style="color:var(--warn)">${offen.length} ohne Gruppe</b>` : ' · alle eingeordnet'}`;
    zaehler('zubehoer', offen.length);
  };
  const detail = () => {
    const i = gewaehlt ? artikel(gewaehlt) : null;
    if (!i) { $('#zin').innerHTML = `<div class="leer">${icon('layers')}<b>Zubehör zuordnen</b><span>Artikel in die passende Box ziehen. Ein Klick auf einen Artikel zeigt hier die Einzelheiten.</span></div><div class="legend"><span><i></i>automatisch</span><span><i class="m"></i>von Hand</span><span><i class="k"></i>per KI</span></div>`; return; }
    const optionen = Object.entries(Z.kategorien).map(([cat, name]) => `<optgroup label="${esc(name)}">${(Z.untergruppen[cat] || []).map(sub => `<option value="${esc(cat)}|${esc(sub)}"${i.cat === cat && i.sub === sub && !i.offen ? ' selected' : ''}>${esc(sub)}</option>`).join('')}</optgroup>`).join('');
    $('#zin').innerHTML = `<div class="rise-in"><h3>${esc(i.name || i.code)}</h3><div class="code">Art.-Nr. ${esc(i.code)}</div>
      <dl><dt>Gruppe</dt><dd>${i.ausgeblendet ? 'nicht im Konfigurator' : i.offen ? 'noch ohne passende Gruppe' : esc(zielName(i.cat, i.sub))}</dd><dt>Eingeordnet</dt><dd>${esc(QUELLE[i.quelle] || i.quelle)}</dd><dt>Hinterlegt</dt><dd>bei ${i.schraenke} ${i.schraenke === 1 ? 'Schrank' : 'Schränken'}</dd>${i.listenpreisNetto != null ? `<dt>Listenpreis</dt><dd>${esc(String(i.listenpreisNetto).replace('.', ','))} € netto</dd>` : ''}</dl>
      <div class="field"><label for="zmv">Verschieben nach</label><select id="zmv">${i.offen ? '<option value="" selected>bitte wählen …</option>' : ''}${optionen}</select></div>
      <div class="acts">${i.quelle !== 'regel' ? `<button class="btn ghost" id="zrs">${icon('undo')} Wieder automatisch einordnen</button>` : ''}<button class="btn ghost" id="zau">${icon(i.ausgeblendet ? 'eye' : 'eyeOff')} ${i.ausgeblendet ? 'Wieder im Konfigurator anbieten' : 'Nicht im Konfigurator anbieten'}</button></div></div>`;
    $('#zmv').onchange = e => { const [cat, sub] = e.target.value.split('|'); if (cat) bewegen(i.code, { cat, sub }); };
    $('#zau').onclick = () => bewegen(i.code, i.ausgeblendet ? { ausblenden: false } : { aus: true });
    const rs = $('#zrs'); if (rs) rs.onclick = () => bewegen(i.code, { zuruecksetzen: true });
  };
  const waehlen = code => { gewaehlt = gewaehlt === code ? '' : code; for (const n of $('#zub').querySelectorAll('.zitem')) n.setAttribute('aria-pressed', String(n.dataset.code === gewaehlt)); detail(); };
  /** Artikel verschieben, ausblenden oder zurücksetzen: sofort sichtbar, dann speichern; die Meldung bietet „Rückgängig“.
      ziel: { cat, sub } | { aus: true } | { ausblenden: false } | { zuruecksetzen: true }; start: Rechteck, von dem der Artikel gleitet */
  async function bewegen(code, ziel, start = null, alsRueck = false) {
    const i = artikel(code); if (!i) return;
    const vorher = { cat: i.cat, sub: i.sub, quelle: i.quelle, offen: i.offen, ausgeblendet: i.ausgeblendet };
    let auftrag, text;
    if (ziel.zuruecksetzen) { auftrag = [{ code, zuruecksetzen: true }]; text = 'wieder automatisch eingeordnet'; }
    else if (ziel.aus) { if (i.ausgeblendet) return; auftrag = [{ code, ausblenden: true }]; i.ausgeblendet = true; text = 'wird nicht mehr angeboten'; }
    else if (ziel.cat) {
      if (i.cat === ziel.cat && i.sub === ziel.sub && !i.offen && !i.ausgeblendet) return;
      auftrag = [{ code, cat: ziel.cat, sub: ziel.sub, ausblenden: false }];
      Object.assign(i, { cat: ziel.cat, sub: ziel.sub, quelle: 'manuell', offen: false, ausgeblendet: false });
      if (!(Z.untergruppen[ziel.cat] ||= []).includes(ziel.sub)) Z.untergruppen[ziel.cat].push(ziel.sub);
      text = `jetzt in ${zielName(ziel.cat, ziel.sub)}`;
    } else { auftrag = [{ code, ausblenden: false }]; i.ausgeblendet = false; text = 'wird wieder angeboten'; }
    const zeichnen = () => { brett(); detail(); };
    if (!ziel.zuruecksetzen) gleiten(zeichnen, start ? { [code]: start } : {});
    try {
      await speichern(auftrag);
      if (ziel.zuruecksetzen) { Z = await api(`/api/intern/pim/zubehoer-gruppen?reihe=${encodeURIComponent(val('#zr'))}`); gleiten(zeichnen); }
      const n = $('#zub').querySelector(`.zitem[data-code="${CSS.escape(code)}"]`);
      if (n) leuchte(n.closest('.lane') || n);
      if (!alsRueck) toast(`${i.name || code}: ${text}.`, { kind: 'ok', ms: 5200, action: 'Rückgängig', onAction: () => rueck(code, vorher) });
    } catch (e) { fail(e); await zubehoer(); }
  }
  /** Vorigen Zustand wiederherstellen (aus der Meldung) */
  async function rueck(code, v) {
    try {
      if (v.quelle === 'regel') await speichern([{ code, zuruecksetzen: true }, ...(v.ausgeblendet ? [{ code, ausblenden: true }] : [])]);
      else await speichern([{ code, cat: v.cat, sub: v.sub, ausblenden: v.ausgeblendet }]);
      Z = await api(`/api/intern/pim/zubehoer-gruppen?reihe=${encodeURIComponent(val('#zr'))}`);
      gleiten(() => { brett(); detail(); });
      toast('Rückgängig gemacht.', { ms: 2200 });
    } catch (e) { fail(e); await zubehoer(); }
  }
  /** Neue Untergruppe: Der Knopf wird zum Eingabefeld; Eingabetaste legt an und verschiebt den Artikel dorthin */
  const neueUntergruppe = (knopf, cat, code, start) => {
    const ein = document.createElement('input');
    ein.className = 'input'; ein.placeholder = 'Name der Untergruppe'; ein.maxLength = 80; ein.style.cssText = 'min-height:32px;width:200px;padding:4px 10px;font-size:13px';
    ein.setAttribute('aria-label', `Neue Untergruppe in ${Z.kategorien[cat]}`);
    knopf.replaceWith(ein); ein.focus();
    let fertig = false;
    const ende = ok => { if (fertig) return; fertig = true; const sub = ein.value.trim(); if (ok && sub) bewegen(code, { cat, sub }, start); else brett(); };
    ein.onkeydown = e => { if (e.key === 'Enter') ende(true); if (e.key === 'Escape') { e.stopPropagation(); ende(false); } };
    ein.onblur = () => ende(!!ein.value.trim());
  };
  /* Ziehen mit dem Zeiger (Maus, Stift, Finger): erst ab 6 px Bewegung – darunter ist es ein Klick */
  let zug = null;
  const zielUnter = (x, y) => document.elementFromPoint(x, y)?.closest('[data-drop]') || null;
  const zugEnde = () => {
    if (!zug) return;
    cancelAnimationFrame(zug.raf);
    zug.geist?.remove(); zug.quelle.classList.remove('quelle'); zug.ziel?.classList.remove('ziel');
    document.body.classList.remove('zdrag'); zug = null;
  };
  $('#zub').addEventListener('pointerdown', e => {
    const n = e.target.closest('.zitem');
    if (!n || e.button > 0) return;
    zug = { code: n.dataset.code, quelle: n, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, aktiv: false, geist: null, ziel: null, raf: 0, id: e.pointerId };
  });
  const zugBewegung = e => {
    if (!zug || e.pointerId !== zug.id) return;
    zug.x = e.clientX; zug.y = e.clientY;
    if (!zug.aktiv) {
      if (Math.hypot(zug.x - zug.x0, zug.y - zug.y0) < 6) return;
      const r = zug.quelle.getBoundingClientRect();
      zug.aktiv = true; zug.dx = zug.x0 - r.left; zug.dy = zug.y0 - r.top;
      zug.geist = zug.quelle.cloneNode(true); zug.geist.classList.add('zghost'); zug.geist.style.width = `${r.width}px`; zug.geist.removeAttribute('aria-pressed');
      document.body.append(zug.geist); zug.quelle.classList.add('quelle'); document.body.classList.add('zdrag');
      // am Bildschirmrand weiterblättern, solange gezogen wird
      const rand = () => { if (!zug) return; const h = innerHeight, y = zug.y; const v = y < 90 ? -(90 - y) / 6 : y > h - 90 ? (y - (h - 90)) / 6 : 0; if (v) scrollBy(0, v); zug.raf = requestAnimationFrame(rand); };
      zug.raf = requestAnimationFrame(rand);
    }
    e.preventDefault();
    zug.geist.style.transform = `translate(${zug.x - zug.dx}px, ${zug.y - zug.dy}px)`;
    const z = zielUnter(zug.x, zug.y);
    if (z !== zug.ziel) { zug.ziel?.classList.remove('ziel'); zug.ziel = z; z?.classList.add('ziel'); }
  };
  const zugLos = e => {
    if (!zug || e.pointerId !== zug.id) return;
    const { aktiv, code, ziel, geist } = zug, start = geist?.getBoundingClientRect() || null;
    zugEnde();
    if (!aktiv) return;   // Klick: wird vom click-Ereignis behandelt
    unterdrueckeKlick = true; setTimeout(() => { unterdrueckeKlick = false; }, 0);
    if (!ziel) return;
    const d = ziel.dataset.drop;
    if (d === 'aus') return void bewegen(code, { aus: true }, start);
    const [cat, sub] = d.split('|');
    if (sub === '+') return void neueUntergruppe(ziel, cat, code, start);
    bewegen(code, { cat, sub }, start);
  };
  let unterdrueckeKlick = false;
  document.addEventListener('pointermove', zugBewegung, { passive: false });
  document.addEventListener('pointerup', zugLos);
  document.addEventListener('pointercancel', zugEnde);
  const taste = e => { if (e.key === 'Escape' && zug) zugEnde(); };
  document.addEventListener('keydown', taste);
  $('#zub').addEventListener('click', e => {
    if (unterdrueckeKlick) return;
    const n = e.target.closest('.zitem');
    if (n) return waehlen(n.dataset.code);
    // Ohne Ziehen: gewählten Artikel per Klick auf ein Ziel verschieben
    const t = e.target.closest('.tgt, .lane[data-drop]');
    if (!t || !gewaehlt) { if (t?.classList.contains('tgt')) toast('Zuerst einen Artikel anklicken oder ihn direkt hierher ziehen.', { ms: 3200 }); return; }
    const d = t.dataset.drop;
    if (d === 'aus') return void bewegen(gewaehlt, { aus: true });
    const [cat, sub] = d.split('|');
    if (sub === '+') return void neueUntergruppe(t, cat, gewaehlt, null);
    bewegen(gewaehlt, { cat, sub });
  });
  const zubehoer = async () => { Z = await api(`/api/intern/pim/zubehoer-gruppen?reihe=${encodeURIComponent(val('#zr'))}`); if (gewaehlt && !artikel(gewaehlt)) gewaehlt = ''; brett(); detail(); };
  $('#zr').onchange = () => zubehoer().catch(fail);
  $('#zs').oninput = () => brett();

  /* ---------- 4. SAP und Verlauf ---------- */
  const sap = async () => {
    const r = await api('/api/intern/pim/sap-merkmale');
    $('#sap').innerHTML = r.items.length ? `<p class="small muted">${r.items.length} Merkmale mit ${r.items.reduce((n, m) => n + m.werte.length, 0)} Werten.</p><div class="tscroll"><table class="vtable"><thead><tr><th>Klasse</th><th>Merkmal</th><th>Werte</th></tr></thead><tbody>${r.items.map(m => `<tr><td>${esc(m.klasse)}</td><td><b>${esc(m.merkmal)}</b><br><span class="small muted">${esc(m.bezeichnung)}</span></td><td>${m.werte.map(w => esc(w.bezeichnung ? `${w.wert} – ${w.bezeichnung}` : w.wert)).join('<br>')}</td></tr>`).join('')}</tbody></table></div>`
      : noteBox('info', 'Noch keine SAP-Liste', 'Unter „Einspielen“ die Liste aus SAP wählen (XLSX oder CSV mit Spalten wie „Merkmal“, „Merkmalbezeichnung“, „Wert“, „Wertbezeichnung“, optional „Klasse“), dann Prüfen und Übernehmen.');
  };
  const verlauf = async () => {
    const r = await api('/api/intern/pim/importe');
    $('#hist').innerHTML = r.items.length ? `<div class="tscroll"><table class="vtable" style="margin:0"><thead><tr><th style="padding-left:22px">Zeit</th><th>Datei</th><th>Art</th><th>Umfang</th><th>Ergebnis</th><th>Von</th></tr></thead><tbody>${r.items.map(i => `<tr><td style="padding-left:22px;white-space:nowrap">${esc(fmtDateTime(i.am))}</td><td>${esc(i.datei)}</td><td>${esc(TYPEN[i.typ] || i.typ)}</td><td>${i.modus === 'voll' ? 'vollständig' : 'Teilimport'}${i.reihe ? ` · ${esc(i.reihe)}` : ''}</td><td><span class="badge ${i.status === 'abgeschlossen' ? 'gruen' : i.status === 'mit_fehlern' ? 'gelb' : 'rot'}">${esc(i.status.replace('_', ' '))}</span> <span class="small muted">${i.zaehler.neu || 0} neu · ${i.zaehler.aktualisiert || 0} geändert · ${i.zaehler.deaktiviert || 0} entfernt${i.zaehler.fehlerhaft ? ` · ${i.zaehler.fehlerhaft} fehlerhaft` : ''}</span></td><td>${esc(i.von)}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty-state">${icon('clock')}<h3>Noch kein Import</h3><p>Sobald eine Datei eingespielt wurde, erscheint sie hier.</p></div>`;
  };

  zeigeReiter(new URL(location.href).searchParams.get('bereich') || 'einspielen', false);
  // Aufräumen, sobald die Seite verlassen wird (Inhalt ersetzt): keine Zeiger-Ereignisse einer alten Seite
  const weg = new MutationObserver(() => { if (!el.contains(tabs)) { weg.disconnect(); beiGroesse.disconnect(); zugEnde(); document.removeEventListener('pointermove', zugBewegung); document.removeEventListener('pointerup', zugLos); document.removeEventListener('pointercancel', zugEnde); document.removeEventListener('keydown', taste); } });
  weg.observe(el, { childList: true });
  await Promise.all([verlauf(), sap(), gruppen()]);
  await zubehoer();
  marker();
}
