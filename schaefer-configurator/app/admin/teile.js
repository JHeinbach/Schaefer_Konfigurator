/* Admin – Teileverwaltung eines Produkts.
   Inhalt: Dateibaum, Einzelvorschau und Download, Varianten und Anpassungen, geprüfter Entwurf. */
/* Aufgerufen von: app/admin/admin.js (teileOeffnen) und app/admin/konfiguration.js. Server: server/teile.js (Varianten), server/modell.js (GLB).
   Grenzen beim Hinzufügen (wie im Server): je Datei 150 MB (MAX.datei), zusammen 400 MB (MAX.paket), höchstens 30 neue Varianten auf einmal. */
import { $, $$, esc, api, dialog, frage, arbeitet, toast, befundeHtml } from './hilfen.js';
import { dateienSenden } from './paket.js';
import { konfigurationOeffnen } from './konfiguration.js';
import { icon } from './symbole.js';
import { ARTEN, endung, MAX } from '/gemeinsam/paket.js';

// Art der Datei aus der Endung: modell, bild oder text (ARTEN)
const typ = f => ARTEN[endung(f.pfad)];
// Letzter Teil des Pfads
const dateiname = f => f.pfad.split('/').pop();
// Bytes → „x,y MB“ bzw. „n KB“
const einheit = b => b >= 1048576 ? (b / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
// Für die Suche: klein, Umlaute ausgeschrieben, ohne Leerzeichen/Striche
const normal = s => s.toLowerCase().replaceAll('ä','ae').replaceAll('ö','oe').replaceAll('ü','ue').replaceAll('ß','ss').replace(/[ _-]/g, '');
// Anzeigename aus Datei- oder Knotennamen („tuer-300.glb“ → „Tuer 300“)
const titel = s => s.replace(/\.glb$/i, '').replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
// Anpassung ohne Änderung: Größe 100 %, Versatz x/y/z 0 mm (wie achsen in gemeinsam/regeln.js)
const standard = [100, 0, 0, 0];

// HTML-Gerüst des Teile-Editors (Baum, Vorschau, Varianten, Fuß mit „Entwurf speichern“)
function rahmen(p) {
  return `<header class="teilekopf"><button class="symbolknopf" id="zurueck" aria-label="Zurück zu Produkten">${icon('links')}</button>
    <div><small>Produkte / Teile &amp; Dateien</small><h2 id="produktname">${esc(p.name)}</h2></div><i id="stand"></i>
    <a class="btn" id="entwurf" href="/${esc(p.adresse)}?entwurf=1" target="_blank" rel="noopener"><span></span>${icon('aus')}</a></header>
    <div class="arbeitsplatz">
      <aside class="baum" aria-label="Teile und Dateien">
        <div class="teilefilter"><div class="kopf-mobil"><b>Teile &amp; Dateien</b><button class="symbolknopf" id="baumZu" aria-label="Liste schließen">${icon('schliessen')}</button></div><label class="suche">${icon('suche')}<input type="search" id="finden" placeholder="Teil oder Datei suchen" aria-label="Teil oder Datei suchen"></label>
          <div class="segmente" id="arten"><button data-art="modell">3D-Teile</button><button data-art="bild">Bilder</button><button data-art="text">Code</button></div></div>
        <div id="verzeichnis"></div>
      </aside>
      <section class="arbeitsflaeche">
        <div class="dateikopf"><button class="symbolknopf mobil" id="liste" aria-label="Teileliste öffnen" aria-expanded="false">${icon('ordner')}</button>
          <div><h3 id="teilname"></h3><small id="herkunft"></small></div>
          <button class="btn" id="download" title="Aktuelle Auswahl herunterladen" aria-label="Herunterladen">${icon('laden')}<span>Herunterladen</span></button>
        </div>
        <div class="leinwand">
          <canvas hidden aria-label="3D-Vorschau. Ziehen zum Drehen, scrollen zum Zoomen."></canvas>
          <img hidden id="bild" alt="Bildvorschau">
          <textarea hidden id="quelltext" aria-label="Datei bearbeiten" spellcheck="false"></textarea>
          <div id="warten" role="status"></div>
          <div id="ansichten" hidden>${Object.entries({ iso: '3D', vorne: 'Vorn', seite: 'Seite', oben: 'Oben' }).map(([k, t]) => `<button data-blick="${k}">${t}</button>`).join('')}<button data-blick="iso" title="Ansicht zurücksetzen" aria-label="Ansicht zurücksetzen">${icon('reset')}</button></div>
        </div>
        <div id="messung"></div>
      </section>
      <aside class="inspektor">
        <section id="medien">
          <button class="btn primaer" id="teilregeln">${icon('optionen')}Teileregeln bearbeiten</button>
          <h3>Varianten</h3><p class="leise" id="erklaerung"></p>
          <div id="varianten" role="radiogroup" aria-label="Variante für den Entwurf"></div>
          <button class="ablage" id="upload">${icon('hoch')}<strong>Dateien hinzufügen</strong><small id="format"></small></button>
          <input type="file" id="auswahl" multiple hidden>
          <details id="justieren" hidden><summary>${icon('optionen')} Größe &amp; Position</summary>
            <div class="werte">${['Größe (%)','X (mm)','Y (mm)','Z (mm)'].map((t, i) => `<label class="feld">${t}<input type="number" step="any" min="${i ? -10000 : 1}" max="${i ? 10000 : 1000}" value="${standard[i]}" required></label>`).join('')}</div>
            <button class="link" id="null">Zurücksetzen</button><p class="leise">Die Anpassung wird als weitere Variante gespeichert.</p>
          </details>
          <div id="vergleich" hidden></div><div id="materialien"></div>
        </section>
        <section id="codeinfo" hidden><h3>Datei bearbeiten</h3><p class="leise">Änderungen an Code oder Produktdaten können die Regeln und den 3D-Aufbau verändern. Prüfe den Entwurf vor der Veröffentlichung.</p><button class="btn" id="verwerfen">Text zurücksetzen</button></section>
        <div id="befunde" role="alert"></div>
      </aside>
    </div>
    <footer class="teilefuss"><div id="status" role="status"></div><button class="btn voll" id="speichern" disabled>Entwurf speichern</button></footer>`;
}

/* Editor für die Teile eines Produkts. p: Produkt aus der Admin-Liste, fertig(): nach dem Schließen, wenn gespeichert wurde.
   Jede Speicherung ergibt einen Entwurf (neue Version); live bleibt die veröffentlichte Version. Nebenwirkung: Netz, DOM. */
export async function teileOeffnen(p, fertig) {
  const basis = '/produkte/' + p.id;
  let v = await api(basis + '/teile');
  const d = dialog(rahmen(p), 'teileeditor');
  d.setAttribute('aria-labelledby', 'produktname');
  const el = s => $(s, d), alle = s => $$(s, d);
  const baum = el('#verzeichnis'), canvas = el('canvas'), bild = el('#bild'), text = el('#quelltext');
  let art, f, nr, auswahl, aktiv, optionen, altText, aenderbar, viewer, fehler, url, ladung = 0, busy = false, gespeichert = false;
  let referenz;
  const offen = new Set(), werte = alle('#justieren input');
  const lage = () => werte.map(i => i.valueAsNumber);
  const angepasst = () => aenderbar && lage().some((x, i) => x !== standard[i]);
  const gruppe = () => v.varianten.find(g => g.pfad === f.pfad && g.nr === nr);
  const node = () => f.baum?.find(n => n.nr === nr);
  const entfernt = () => (gruppe()?.liste || []).filter(x => !optionen.includes(x)).map(x => x.sha);
  const geaendert = () => !!f && (typ(f) === 'text' ? altText !== null && text.value !== altText :
    auswahl.sha !== aktiv || optionen.some(x => x.file) || entfernt().length > 0 || angepasst());
  const verlassen = () => !busy && (!geaendert() || frage('Änderungen verwerfen?', 'Die Änderungen an diesem Teil sind noch nicht gespeichert.', 'Verwerfen', true));
  const sperre = e => { if (geaendert() || busy) { e.preventDefault(); e.returnValue = true; } };
  addEventListener('beforeunload', sperre);
  const schliessen = async () => { if (await verlassen()) d.close(); };
  el('#zurueck').onclick = schliessen;
  d.oncancel = e => {
    e.preventDefault();
    if (d.classList.contains('baum-offen')) baumZeigen(false); else schliessen();
  };
  d.addEventListener('close', () => {
    ++ladung; viewer?.ende(); URL.revokeObjectURL(url); removeEventListener('beforeunload', sperre);
    if (gespeichert) fertig();
  });
  // Knöpfe und Statuszeile je nach ungespeicherten Änderungen
  function status() {
    const neu = geaendert();
    el('#entwurf').title = neu ? 'Zeigt den letzten gespeicherten Stand ohne die offenen Änderungen' : 'Gespeicherte Version im Konfigurator ansehen';
    el('#teilregeln').disabled = busy || neu;
    el('#teilregeln').title = neu ? 'Bitte die Änderungen am Teil zuerst speichern.' : 'Skalierung, Anordnung, Farben und Texturen für diese Auswahl';
    el('#download').disabled = angepasst();
    el('#download').title = angepasst() ? 'Vor dem Download die Anpassung als Entwurf speichern' : 'Aktuelle Auswahl herunterladen';
    el('#speichern').disabled = busy || !neu || fehler || (aenderbar && werte.some(i => !i.validity.valid));
    if (!busy) el('#status').textContent = neu ? 'Ungespeicherte Änderungen · Die Live-Version bleibt unverändert.' :
      gespeichert ? 'Entwurf gespeichert. Du kannst weitere Teile bearbeiten.' : 'Änderungen werden zuerst als Entwurf gespeichert.';
  }
  // Knopf im Teilebaum für eine Datei bzw. einen Knoten (index), mit Anzahl der Varianten
  function eintrag(datei, index, name, bildzeichen, klasse = '') {
    const aktiv = datei === f && nr === index;
    const anzahl = v.varianten.find(g => g.pfad === datei.pfad && g.nr === index)?.liste.length;
    return `<button class="eintrag ${klasse}" data-pfad="${esc(datei.pfad)}" data-nr="${index ?? ''}" aria-current="${aktiv}" title="${esc(name)}">${icon(bildzeichen)}<span>${esc(titel(name))}</span>${anzahl ? `<small title="Varianten">${anzahl}</small>` : ''}</button>`;
  }
  // Teilebaum der gewählten Art zeichnen, gefiltert nach dem Suchtext
  function liste() {
    const q = normal(el('#finden').value.trim());
    for (const b of alle('[data-art]')) {
      b.setAttribute('aria-pressed', b.dataset.art === art);
      b.disabled = !v.dateien.some(x => typ(x) === b.dataset.art);
    }
    const l = v.dateien.filter(x => typ(x) === art);
    baum.innerHTML = l.map(x => {
      const passt = normal(x.pfad).includes(q);
      if (art !== 'modell') return passt ? eintrag(x, null, x.pfad, art === 'bild' ? 'bild' : 'code') : '';
      const kinder = x.baum.filter(n => passt || normal(n.name).includes(q));
      if (!passt && !kinder.length) return '';
      return `<details data-gruppe="${esc(x.pfad)}" ${q || offen.has(x.pfad) ? 'open' : ''}>
        <summary>${icon('rechts')}<span>${esc(titel(dateiname(x)))}</span><small>${kinder.length}</small></summary>
        ${eintrag(x, null, 'Gesamtes Modell', 'box', 'komplett')}
        ${kinder.map(n => eintrag(x, n.nr, n.name, 'teile', n.tiefe ? 'kind' : '')).join('')}</details>`;
    }).join('') || '<p class="leise leer">Keine Treffer in dieser Kategorie.</p>';
    for (const item of alle('[data-gruppe]')) item.ontoggle = () => {
      if (!q && item.isConnected) offen[item.open ? 'add' : 'delete'](item.dataset.gruppe);
    };
  }
  el('#finden').oninput = liste;
  // Teileliste auf schmalen Bildschirmen ein- oder ausblenden
  function baumZeigen(an) {
    d.classList.toggle('baum-offen', an);
    el('#liste').setAttribute('aria-expanded', an);
    if (an) el('#finden').focus(); else el('#liste').focus();
  }
  el('#liste').onclick = () => baumZeigen(true);
  el('#baumZu').onclick = () => baumZeigen(false);
  el('.arbeitsplatz').onclick = e => { if (e.target === el('.arbeitsplatz')) baumZeigen(false); };
  el('#arten').onclick = async e => {
    const ziel = e.target.closest('button')?.dataset.art;
    if (ziel && art !== ziel && await verlassen()) {
      el('#finden').value = ''; oeffnen(v.dateien.find(x => typ(x) === ziel), null);
    }
  };
  baum.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (await verlassen()) {
      oeffnen(v.dateien.find(x => x.pfad === b.dataset.pfad), b.dataset.nr === '' ? null : Number(b.dataset.nr));
      if (d.classList.contains('baum-offen')) { baumZeigen(false); el('.arbeitsplatz').scrollTop = 0; }
    }
  };

  // Liste der Varianten des gewählten Teils (aktive markiert, neue und entfernte kenntlich)
  function varianten() {
    el('#varianten').innerHTML = optionen.map((x, i) => `<div class="variante" data-aktiv="${auswahl === x}">
      <label><input type="radio" name="variante" value="${i}" ${auswahl === x ? 'checked' : ''}>
        <span><b>${esc(x.name)}</b><small>${[x.sha === aktiv ? 'In V' + v.version : x.file ? 'Neu' : '', x.groesse ? einheit(x.groesse) : ''].filter(Boolean).join(' · ')}</small></span></label>
      ${x.sha !== aktiv ? `<button data-entfernen="${i}" class="symbolknopf" title="Variante entfernen" aria-label="${esc(x.name)} entfernen">${icon('schliessen')}</button>` : ''}</div>`).join('');
  }
  // Datei bzw. Knoten im Baum auswählen und anzeigen
  function oeffnen(datei, index) {
    f = datei; nr = index; art = typ(f); altText = referenz = null;
    el('#entwurf span').textContent = 'V' + v.version + ' ansehen';
    el('.inspektor').scrollTop = 0;
    if (art === 'modell') offen.add(f.pfad);
    el('#stand').className = p.live === v.version ? 'gut' : 'warten';
    el('#stand').textContent = (p.live === v.version ? (p.sichtbar ? 'Online' : 'Ausgeblendet') : 'Entwurf') + ' · V' + v.version;
    el('#teilname').textContent = titel(node()?.name || dateiname(f));
    el('#herkunft').textContent = f.pfad + (node() ? ' / ' + node().name : ' · ' + einheit(f.groesse));
    el('#teilregeln').hidden = art !== 'modell';
    el('#medien').hidden = art === 'text'; el('#codeinfo').hidden = art !== 'text';
    el('#erklaerung').textContent = nr === null && art === 'modell'
      ? 'Du bearbeitest die ganze Datei. Ein Doppelklick im Modell öffnet ein Einzelteil.'
      : 'Wähle eine Variante für den Entwurf. Die anderen bleiben hier verfügbar.';
    el('#format').textContent = endung(f.pfad).slice(1).toUpperCase() + ' · Mehrfachauswahl möglich';
    el('#auswahl').accept = endung(f.pfad);
    aktiv = gruppe()?.aktiv || '';
    optionen = [...(gruppe()?.liste || [])];
    if (!aktiv) optionen.unshift({ name: gruppe() ? 'Aktueller Stand' : 'Original', sha: '', groesse: nr === null ? f.groesse : 0 });
    auswahl = optionen.find(x => x.sha === aktiv);
    liste(); varianten(); anzeigen();
  }
  // Adresse der gewählten Variante: Paketdatei oder Einzelteil-Abruf über /api/admin/…/teil (download: als Einzelteil)
  function adresse(download = false) {
    if (auswahl.sha === aktiv && (!download || nr === null)) return v.basis + f.pfad;
    const q = new URLSearchParams({ pfad: f.pfad, version: v.version });
    if (nr !== null) q.set('nr', nr);
    if (auswahl.sha !== aktiv) q.set('sha', auswahl.sha);
    return '/api/admin' + basis + '/teil?' + q;
  }
  // Datei mit Admin-Schlüssel laden → ArrayBuffer
  async function abruf(src) {
    const r = await fetch(src);
    if (!r.ok) {
      const e = await r.json().catch(() => ({}));
      throw new Error(e.fehler || 'Die Datei konnte nicht geladen werden.');
    }
    return r;
  }
  // Maße, Dreiecke und Materialrollen der Vorschau anzeigen; Abweichung zur aktiven Variante markieren
  function messen({ masse, dreiecke, rollen, aenderbar: einzeln }) {
    if (auswahl.sha === aktiv && !angepasst()) referenz = masse;
    const anders = referenz && masse.some((m, i) => m !== referenz[i]);
    el('#vergleich').hidden = !anders;
    if (anders) el('#vergleich').textContent = 'Maße in V' + v.version + ' · ' + referenz.join(' × ') + ' mm. Prüfe die Passung am Produkt.';
    el('#messung').innerHTML = `<span title="Breite × Höhe × Tiefe">${masse.join(' × ')} mm</span><span>${dreiecke.toLocaleString('de-DE')} Dreiecke</span>`;
    el('#materialien').innerHTML = rollen.length ? `<h4>Materialien</h4>${rollen.map(x => `<i>${esc(x)}</i>`).join('')}` : '';
    aenderbar = nr !== null && einzeln;
    el('#justieren').hidden = !aenderbar;
  }
  // Vorschau zeigen: 3D (vorschau.js, erst bei Bedarf geladen), Bild oder Text zum Bearbeiten
  async function anzeigen(gleicherBlick = false) {
    const id = ++ladung, src = auswahl.file || adresse();
    fehler = true; aenderbar = false; viewer?.leeren();
    el('#vergleich').hidden = el('#justieren').hidden = true; werte.forEach((i, k) => i.value = standard[k]);
    el('#ansichten').hidden = canvas.hidden = bild.hidden = text.hidden = true;
    el('#warten').hidden = false; el('#warten').textContent = 'Vorschau wird geladen …';
    el('#befunde').textContent = el('#messung').textContent = el('#materialien').textContent = '';
    URL.revokeObjectURL(url); status();
    try {
      if (art === 'text') {
        const wert = await (await abruf(src)).text();
        if (id !== ladung) return;
        text.hidden = false; text.value = wert; text.scrollTop = 0; altText = text.value;
        el('#messung').textContent = 'Quelltext · ' + wert.split('\n').length + ' Zeilen';
      } else if (art === 'bild') {
        bild.src = src instanceof File ? (url = URL.createObjectURL(src)) : src;
        await bild.decode();
        if (id !== ladung) return;
        bild.hidden = false; el('#messung').textContent = bild.naturalWidth + ' × ' + bild.naturalHeight + ' px';
      } else {
        const { vorschau } = await import('./vorschau.js');
        if (id !== ladung) return;
        canvas.hidden = false;
        viewer ||= vorschau(canvas, messen, async n => {
          if (nr === null && auswahl.sha === aktiv && f.baum.some(x => x.nr === n) && await verlassen()) {
            oeffnen(f, n); el('.eintrag[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
          }
        });
        await viewer.laden(src, auswahl.sha === aktiv ? nr : null, async () => src instanceof File ? src.arrayBuffer() : (await abruf(src)).arrayBuffer(), gleicherBlick);
        if (id !== ladung) return;
        el('#ansichten').hidden = false;
        el('#herkunft').title = 'Ziehen zum Drehen, scrollen zum Zoomen';
      }
      el('#warten').hidden = true; fehler = false;
    } catch (e) {
      if (id !== ladung) return;
      canvas.hidden = true;
      el('#warten').textContent = /WebGL/.test(e.message) ? 'Für die Vorschau wird WebGL 2 benötigt. Der Download bleibt verfügbar.' : 'Keine Vorschau möglich. ' + e.message;
    } finally { if (id === ladung) status(); }
  }
  el('#ansichten').onclick = e => {
    const modus = e.target.closest('button')?.dataset.blick;
    if (modus) viewer.ansicht(modus);
  };
  text.oninput = status;
  el('#verwerfen').onclick = () => { if (altText !== null) { text.value = altText; status(); } };
  el('#download').onclick = e => arbeitet(e.currentTarget, async () => {
    const name = node() ? node().name + '.glb' : dateiname(f);
    const datei = art === 'text' && altText !== null && geaendert()
      ? new Blob([text.value], { type: 'text/plain' }) : auswahl.file || await (await abruf(adresse(true))).blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(datei); a.download = name.replace(/[/\\]/g, '-'); a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  // Größe/Versatz live in der Vorschau anwenden
  function justieren() {
    if (werte.every(i => i.validity.valid)) viewer.anpassen(lage());
    status();
  }
  for (const i of werte) i.oninput = justieren;
  el('#null').onclick = () => { werte.forEach((i, k) => i.value = standard[k]); justieren(); };
  // Andere Variante wählen (offene Anpassung erst verwerfen); false = abgebrochen
  async function wechsel(x) {
    if (angepasst() && !await frage('Anpassung verwerfen?', 'Größe und Position wurden noch nicht gespeichert.', 'Verwerfen', true)) { varianten(); return false; }
    auswahl = x; varianten(); anzeigen(true); return true;
  }
  el('#varianten').onchange = async e => {
    await wechsel(optionen[Number(e.target.value)]);
    el('#varianten input:checked')?.focus({ preventScroll: true });
  };
  el('#varianten').onclick = async e => {
    const knopf = e.target.closest('button');
    if (!knopf) return;
    const x = optionen[Number(knopf.dataset.entfernen)];
    if (auswahl === x && !await wechsel(optionen.find(k => k.sha === aktiv))) return;
    optionen = optionen.filter(k => k !== x); varianten(); status();
  };
  // Neue Varianten aus Dateien (gleiche Endung wie das Teil) vormerken; übertragen werden sie erst beim Speichern
  function hinzufuegen(files) {
    if (busy || art === 'text' || !files.length) return;
    if (files.some(x => endung(x.name) !== endung(f.pfad))) return toast('Bitte nur Dateien mit der Endung ' + endung(f.pfad) + ' auswählen.', true);
    if (files.some(x => !x.size || x.size > MAX.datei)) return toast('Die Dateien müssen Inhalt haben und dürfen je höchstens 150 MB groß sein.', true);
    const bisher = optionen.filter(x => x.file);
    if ([...bisher.map(x => x.file), ...files].reduce((n, file) => n + file.size, 0) > MAX.paket) return toast('Höchstens 400 MB pro Upload.', true);
    if (bisher.length + files.length > 30) return toast('Höchstens 30 neue Varianten auf einmal.', true);
    const neu = files.map(file => ({ name: file.name, file, groesse: file.size }));
    optionen.push(...neu); varianten(); status(); wechsel(neu[0]);
  }
  el('#upload').onclick = () => el('#auswahl').click();
  el('#auswahl').onchange = e => { hinzufuegen([...e.target.files]); e.target.value = ''; };
  d.ondragover = e => { e.preventDefault(); el('#upload').classList.add('an'); };
  d.ondragleave = e => { if (!d.contains(e.relatedTarget)) el('#upload').classList.remove('an'); };
  d.ondrop = e => { e.preventDefault(); el('#upload').classList.remove('an'); hinzufuegen([...e.dataTransfer.files]); };

  // fn ausführen, solange der Editor gesperrt ist (Speichern läuft)
  async function gesperrt(fn) {
    busy = el('.arbeitsplatz').inert = true;
    try { await fn(); }
    finally { busy = el('.arbeitsplatz').inert = false; status(); }
  }
  el('#teilregeln').onclick = e => arbeitet(e.currentTarget, () =>
    gesperrt(() => konfigurationOeffnen(p, r => gesperrt(() => aktualisieren(r)), { v, pfad: f.pfad, nr })));
  // Nach dem Speichern: neue Version laden, Auswahl beibehalten
  async function aktualisieren(r) {
    gespeichert = true;
    const vorher = v.version;
    try { v = await api(basis + '/teile'); }
    catch { d.close(); toast('Version ' + r.version + ' gespeichert. Bitte die Teileverwaltung neu öffnen.'); return; }
    if (!d.open) return;
    const wieder = v.dateien.find(x => x.pfad === f.pfad);
    if (r.version !== v.version || !wieder) { d.close(); toast('Inzwischen gibt es eine weitere Version. Bitte erneut öffnen.', true); return; }
    el('#justieren').open = false; oeffnen(wieder, nr);
    toast(v.version === vorher ? 'Die Datei ist unverändert.' : 'Version ' + v.version + ' als Entwurf gespeichert.');
  }
  el('#speichern').onclick = async () => {
    if (busy || !geaendert() || fehler) return;
    busy = true; status(); el('.arbeitsplatz').inert = true;
    el('#befunde').textContent = '';
    const fortschritt = (t, a) => { el('#status').innerHTML = `<span>${esc(t)}</span><progress max="1" value="${a}"></progress>`; };
    const daten = { pfad: f.pfad, version: v.version, stand: v.stand };
    try {
      if (art === 'text') daten.text = text.value;
      else {
        const neu = optionen.filter(x => x.file);
        const sent = await dateienSenden(neu.map(x => [x.name, x.file]), fortschritt);
        daten.nr = nr; daten.entfernen = entfernt();
        daten.neu = sent.map(x => ({ name: x.pfad, sha: x.sha }));
        daten.aktiv = auswahl.file ? sent[neu.indexOf(auswahl)].sha : auswahl.sha;
        if (angepasst()) daten.lage = lage();
      }
      fortschritt('Entwurf wird geprüft …', 1);
      const r = await api(basis + (art === 'text' ? '/datei' : '/teil'), { methode: 'PUT', daten });
      await aktualisieren(r);
    } catch (e) {
      el('#befunde').innerHTML = Array.isArray(e.details) ? befundeHtml(e.details) : `<p class="formfehler">${esc(e.message)} ${esc(e.hinweis)}</p>`;
      el('#befunde').scrollIntoView({ block: 'nearest' });
    } finally { busy = false; el('.arbeitsplatz').inert = false; status(); }
  };
  const erste = v.dateien.filter(x => x.baum?.length).sort((a, b) => b.baum.length - a.baum.length)[0];
  oeffnen(erste || v.dateien.find(x => typ(x) === 'bild') || v.dateien[0], erste?.baum[0].nr ?? null);
}
