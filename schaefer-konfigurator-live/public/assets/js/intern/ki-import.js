/* =====================================================================
   Mitarbeiterbereich – KI-Import (Produktdaten mit ChatGPT, Claude, Gemini … erstellen)
   ---------------------------------------------------------------------
   Inhalt
     1. Schritt 1: fertigen Prompt holen (immer passend zu den aktuellen 3D-Baukästen) – kopieren oder speichern
     2. Schritt 2: Antwort der KI einfügen oder Datei ablegen (.json, .txt, .md)
     3. Schritt 3: Prüfbericht – sofort im Browser (shared/ai-import.js), verbindlich auf dem Server;
        Korrektur-Prompt für die KI; als Entwurf übernehmen (neues Produkt oder Entwurf ersetzen)

   Übernommen wird immer nur ein ENTWURF. Für Kunden sichtbar wird das Produkt erst nach Prüfung und
   „Veröffentlichen“ im Produkt-Assistenten.
   ===================================================================== */
import { go, pageHead, helpBox, fail, esc, icon, api, toast, $, $$ } from './app.js';
import { confirmDialog, fmtNum } from '../ui.js';
import { extractJson, normalizeImport, analyzeImport } from '/shared/ai-import.js';

const LEVEL = { fehler: ['rot', 'Fehler'], warnung: ['gelb', 'Warnung'], hinweis: ['grau', 'Hinweis'] };
const AREAS_STEP = { 'Grunddaten': 'grunddaten', 'Darstellung': 'darstellung', 'Auswahlmöglichkeiten': 'auswahl', 'Regeln': 'regeln', 'Artikelnummern & Preise': 'artikel' };

async function copyText(text, what) {
  try { await navigator.clipboard.writeText(text); toast(`${what} kopiert – jetzt im KI-Werkzeug einfügen.`, { kind: 'ok' }); }
  catch {
    const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
    try { document.execCommand('copy'); toast(`${what} kopiert.`, { kind: 'ok' }); } catch { toast('Kopieren nicht möglich – bitte „Als Datei speichern“ nutzen.', { kind: 'err' }); }
    t.remove();
  }
}
function saveFile(text, name, type = 'text/markdown') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` })); a.download = name;
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

export async function render(el) {
  const products = (await api('/api/intern/produkte')).items || [];
  el.innerHTML = pageHead({ title: 'Produkt mit KI importieren', crumbs: '<a href="/intern/produkte">Produkte</a> ›',
    lead: 'Kataloge, Preislisten, Excel-Tabellen oder Fotos in ein KI-Werkzeug geben – die KI erstellt daraus alle Auswahlmöglichkeiten, Regeln, Artikelnummern, Preise und die 3D-Einstellungen. Hier wird das Ergebnis geprüft und als Entwurf übernommen.' })
    + helpBox('So geht es', '1. Prompt kopieren und im KI-Werkzeug (ChatGPT, Claude, Gemini, Copilot …) einfügen. 2. Dort Ihre Unterlagen anhängen. 3. Die Antwort hier einfügen und prüfen. 4. Gefundene Punkte mit dem Korrektur-Prompt von der KI beheben lassen. 5. Als Entwurf übernehmen – veröffentlicht wird erst nach Ihrer Freigabe im Produkt-Assistenten.')
    + `<div class="ki-steps">
      <section class="card box"><h2><span class="ki-n">1</span> Prompt für Ihr KI-Werkzeug</h2>
        <div class="grid2"><div class="field"><label for="kn">Produktname (optional)</label><input id="kn" placeholder="z. B. Werkstattschrank FS Serie 2"></div>
          <div class="field"><label for="kh">Hinweise an die KI (optional)</label><input id="kh" placeholder="z. B. nur Breiten 545 und 1.055 mm, Preise aus Liste 2027"></div></div>
        <div class="ki-acts"><button class="btn primary" id="cp">${icon('copy', 's')} Prompt kopieren</button><button class="btn ghost" id="dl">${icon('download', 's')} Als Datei speichern</button><span class="small muted" id="pinfo"></span></div>
      </section>
      <section class="card box"><h2><span class="ki-n">2</span> Antwort der KI einfügen</h2>
        <div class="field"><label for="ans">Komplette Antwort oder JSON-Datei</label><textarea id="ans" class="mono ki-ans" spellcheck="false" placeholder="Hier die vollständige Antwort der KI einfügen – oder eine .json-Datei hierher ziehen."></textarea>
          <div class="help">Text vor oder nach dem JSON-Block stört nicht. <label class="lnk"><input type="file" id="file" accept=".json,.txt,.md,application/json,text/plain" hidden>Datei auswählen …</label></div></div>
        <div class="ki-acts"><button class="btn primary" id="chk">${icon('check', 's')} Prüfen</button></div>
      </section>
      <section class="card box" id="rep" hidden></section>
    </div>`;

  /* 1. Prompt */
  const promptUrl = () => `/api/intern/ki-import/vorlage?produktname=${encodeURIComponent($('#kn').value.trim())}&hinweise=${encodeURIComponent($('#kh').value.trim())}`;
  const getPrompt = async () => (await api(promptUrl())).prompt;
  $('#cp').onclick = async () => { try { const p = await getPrompt(); await copyText(p, 'Prompt'); $('#pinfo').textContent = `${fmtNum(p.length)} Zeichen · aktuell zu allen 3D-Baukästen`; } catch (e) { fail(e); } };
  $('#dl').onclick = async () => { try { saveFile(await getPrompt(), `SCHAEFER_Produkt-Prompt_${new Date().toISOString().slice(0, 10)}.md`); } catch (e) { fail(e); } };

  /* 2. Antwort */
  const ans = $('#ans');
  const loadFile = async f => { if (!f) return; if (f.size > 5 * 1024 * 1024) { toast('Die Datei ist größer als 5 MB.', { kind: 'err' }); return; } ans.value = await f.text(); check(); };
  $('#file').onchange = e => loadFile(e.target.files[0]);
  ans.addEventListener('dragover', e => { e.preventDefault(); ans.classList.add('drop'); });
  ans.addEventListener('dragleave', () => ans.classList.remove('drop'));
  ans.addEventListener('drop', e => { e.preventDefault(); ans.classList.remove('drop'); loadFile(e.dataTransfer.files[0]); });
  $('#chk').onclick = () => check();

  /* 3. Prüfen – zuerst sofort im Browser, dann verbindlich auf dem Server */
  async function check() {
    const rep = $('#rep'); rep.hidden = false;
    let local;
    try { const n = normalizeImport(extractJson(ans.value)); local = { definition: n.definition, notes: n.notes, offeneFragen: n.openQuestions, bericht: analyzeImport(n.definition) }; }
    catch (e) { rep.innerHTML = `<h2><span class="ki-n">3</span> Prüfbericht</h2><div class="note err">${icon('warn')}<div><b>${esc(e.message)}</b>${e.hint ? `<br>${esc(e.hint)}` : ''}</div></div>`; rep.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    paint(local, true);
    try { paint(await api('/api/intern/ki-import/pruefen', { method: 'POST', body: { text: ans.value } }), false); } catch (e) { fail(e); }
  }

  function paint(x, preliminary) {
    const rep = $('#rep'), b = x.bericht, s = b.stats, d = x.definition;
    const groups = ['fehler', 'warnung', 'hinweis'].map(l => [l, b.issues.filter(i => i.level === l)]).filter(([, l]) => l.length);
    rep.innerHTML = `<h2><span class="ki-n">3</span> Prüfbericht ${preliminary ? '<span class="small muted">(vorläufig – Server prüft …)</span>' : ''}</h2>
      <div class="ki-head"><div><b class="ki-title">${esc(d.name || '(ohne Namen)')}</b><br><span class="small muted mono">${esc(d.id || '')}</span> · <span class="small">${esc(d.category || '')}</span></div>
        <div class="ki-badges">${b.ok ? `<span class="badge gruen">${icon('check', 's')} keine Fehler</span>` : `<span class="badge rot">${b.counts.fehler} Fehler</span>`}${b.counts.warnungen ? `<span class="badge gelb">${b.counts.warnungen} Warnungen</span>` : ''}${b.counts.hinweise ? `<span class="badge grau">${b.counts.hinweise} Hinweise</span>` : ''}</div></div>
      <div class="ki-stats">${[['Merkmale', s.merkmale], ['Werte', s.werte], ['Regeln', s.regeln], ['Positionen', s.positionen], ['Tabellenzeilen', s.tabellenzeilen], ['Kombinationen', s.kombinationen], ['Vorlagen', s.vorlagen], ['Stichprobe ohne Artikel', `${s.ohneArtikel} von 200`]].map(([k, v]) => `<div><b>${esc(typeof v === 'number' ? fmtNum(v) : v)}</b><span>${k}</span></div>`).join('')}</div>
      <div class="small muted" style="margin:6px 0 14px">3D: ${esc(d.model ? (d.model.type === 'builder' ? `Baukasten „${d.model.builder}“` : d.model.type === 'glb' ? 'eigenes GLB-Modell' : d.model.type) : 'keine')}</div>
      ${x.offeneFragen && x.offeneFragen.length ? `<div class="note warn">${icon('info')}<div><b>Offene Fragen der KI</b><ul>${x.offeneFragen.map(q => `<li>${esc(q)}</li>`).join('')}</ul></div></div>` : ''}
      ${x.notes && x.notes.length ? `<details class="ki-notes"><summary>${x.notes.length} automatische Vereinheitlichung(en)</summary><ul>${x.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></details>` : ''}
      ${groups.map(([l, list]) => `<h3 class="ki-h3">${LEVEL[l][1]}${list.length > 1 ? (l === 'hinweis' ? 'e' : '') : ''} (${list.length})</h3><ul class="ki-issues">${list.map(i => `<li><span class="badge ${LEVEL[l][0]}">${esc(i.area || '')}</span><div><b>${esc(i.message)}</b>${i.hint ? `<br><span class="small">${esc(i.hint)}</span>` : ''}${i.path ? `<br><span class="small muted mono">${esc(i.path)}</span>` : ''}</div></li>`).join('')}</ul>`).join('')}
      <div class="ki-final">
        ${b.counts.fehler || b.counts.warnungen ? `<button class="btn ghost" id="fix">${icon('copy', 's')} Korrektur-Prompt kopieren</button>` : ''}
        <div class="field" style="margin:0"><label for="ziel">Übernehmen als</label><select id="ziel"><option value="neu">Neues Produkt (Entwurf)</option>${products.map(p => `<option value="${esc(p.id)}" data-rev="${p.revision}">Entwurf von „${esc(p.name)}“ ersetzen</option>`).join('')}</select></div>
        <button class="btn primary" id="take" ${preliminary ? 'disabled' : ''}>${icon('wand', 's')} Als Entwurf anlegen</button>
      </div>`;
    if (preliminary) return;
    $('#fix') && ($('#fix').onclick = () => copyText(x.korrekturPrompt, 'Korrektur-Prompt'));
    $('#take').onclick = async () => {
      const sel = $('#ziel'), ziel = sel.value, rev = sel.selectedOptions[0].dataset.rev;
      if (ziel !== 'neu' && !(await confirmDialog({ title: 'Entwurf ersetzen?', text: `Der aktuelle Entwurf von „${sel.selectedOptions[0].textContent.replace(/^Entwurf von „|“ ersetzen$/g, '')}“ wird durch die importierten Daten ersetzt. Die veröffentlichte Version bleibt unverändert, frühere Versionen lassen sich zurückholen.`, ok: 'Ersetzen', danger: true }))) return;
      let trotz = false;
      if (!b.ok) { trotz = await confirmDialog({ title: `Trotz ${b.counts.fehler} Fehler anlegen?`, text: 'Der Entwurf wird angelegt, kann aber erst veröffentlicht werden, wenn alle Fehler behoben sind. Besser: Korrektur-Prompt an die KI geben und neu prüfen.', ok: 'Trotzdem anlegen' }); if (!trotz) return; }
      try {
        const r = await api('/api/intern/ki-import/uebernehmen', { method: 'POST', body: { text: ans.value, ziel, expectedRevision: ziel === 'neu' ? undefined : Number(rev), trotzFehlern: trotz } });
        toast(`Entwurf ${r.neu ? 'angelegt' : 'ersetzt'}: ${r.id}. Jetzt im Produkt-Assistenten prüfen und veröffentlichen.`, { kind: 'ok', ms: 7000 });
        go(`/intern/produkte/${encodeURIComponent(r.id)}`);
      } catch (e) { fail(e); }
    };
    // Klick auf einen Befund: Bereich im Assistenten nach der Übernahme
    $$('.ki-issues li', rep).forEach(li => li.title = AREAS_STEP[li.querySelector('.badge').textContent] ? 'Nach der Übernahme im Produkt-Assistenten im passenden Schritt korrigierbar' : '');
  }
}
